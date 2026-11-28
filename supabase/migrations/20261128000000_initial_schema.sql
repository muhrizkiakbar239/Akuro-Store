create extension if not exists pgcrypto;

do $$
begin
  create type public.user_role as enum ('admin', 'buyer');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  role public.user_role not null default 'buyer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 120),
  category text not null check (category in ('Figure & Model Kit', 'Goods & Merchandise')),
  price bigint not null check (price between 0 and 1000000000),
  image_url text not null check (char_length(image_url) between 1 and 500),
  active boolean not null default true,
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_active_featured_created_idx
  on public.products (active, featured desc, created_at desc);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'fulfilled', 'cancelled')),
  total_amount bigint not null check (total_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_user_created_idx on public.orders (user_id, created_at desc);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  quantity integer not null check (quantity between 1 and 99),
  unit_price bigint not null check (unit_price between 0 and 1000000000),
  unique (order_id, product_id)
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1)),
    'buyer'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function public.current_user_is_admin() from public, anon;
grant execute on function public.current_user_is_admin() to authenticated, service_role;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Profiles visible to owner and admins" on public.profiles;
create policy "Profiles visible to owner and admins"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.current_user_is_admin()));

drop policy if exists "Active products are public" on public.products;
create policy "Active products are public"
on public.products for select to anon, authenticated
using (active);

drop policy if exists "Admins can read inactive products" on public.products;
create policy "Admins can read inactive products"
on public.products for select to authenticated
using ((select public.current_user_is_admin()));

drop policy if exists "Orders visible to owner and admins" on public.orders;
create policy "Orders visible to owner and admins"
on public.orders for select to authenticated
using (user_id = (select auth.uid()) or (select public.current_user_is_admin()));

drop policy if exists "Order items visible to order owner and admins" on public.order_items;
create policy "Order items visible to order owner and admins"
on public.order_items for select to authenticated
using (
  exists (
    select 1
    from public.orders
    where public.orders.id = order_items.order_id
      and (public.orders.user_id = (select auth.uid()) or (select public.current_user_is_admin()))
  )
);

grant usage on schema public to anon, authenticated, service_role;
grant select on public.products to anon, authenticated;
grant select on public.profiles, public.orders, public.order_items to authenticated;
grant all on public.profiles, public.products, public.orders, public.order_items to service_role;

create or replace function public.create_order(p_user_id uuid, p_items jsonb)
returns table (id uuid, total_amount bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_requested_count integer;
  v_matched_count integer;
  v_total bigint;
begin
  if p_user_id is null
    or p_items is null
    or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) < 1
    or jsonb_array_length(p_items) > 50
  then
    raise exception 'Invalid order input';
  end if;

  if not exists (
    select 1 from public.profiles
    where profiles.id = p_user_id and profiles.role in ('admin', 'buyer')
  ) then
    raise exception 'Invalid order owner';
  end if;

  select count(*) into v_requested_count
  from jsonb_to_recordset(p_items) as item(product_id uuid, quantity integer)
  where item.product_id is not null and item.quantity between 1 and 99;

  if v_requested_count <> jsonb_array_length(p_items) then
    raise exception 'Invalid order item';
  end if;

  select count(*), coalesce(sum(product.price * item.quantity), 0)
  into v_matched_count, v_total
  from jsonb_to_recordset(p_items) as item(product_id uuid, quantity integer)
  join public.products as product on product.id = item.product_id and product.active;

  if v_matched_count <> v_requested_count then
    raise exception 'Product unavailable';
  end if;

  insert into public.orders (id, user_id, total_amount)
  values (v_order_id, p_user_id, v_total);

  insert into public.order_items (order_id, product_id, quantity, unit_price)
  select v_order_id, product.id, item.quantity, product.price
  from jsonb_to_recordset(p_items) as item(product_id uuid, quantity integer)
  join public.products as product on product.id = item.product_id and product.active;

  return query select v_order_id, v_total;
end;
$$;

revoke all on function public.create_order(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.create_order(uuid, jsonb) to service_role;
