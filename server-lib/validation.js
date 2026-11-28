const PRODUCT_CATEGORIES = ["Figure & Model Kit", "Goods & Merchandise"];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizeProduct(body, { partial = false } = {}) {
  const product = {};
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);

  if (!partial || has("name")) {
    if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 120) {
      throw new TypeError("Nama produk harus 2–120 karakter.");
    }
    product.name = body.name.trim();
  }

  if (!partial || has("category")) {
    if (!PRODUCT_CATEGORIES.includes(body.category)) {
      throw new TypeError("Kategori produk tidak valid.");
    }
    product.category = body.category;
  }

  if (!partial || has("price")) {
    if (!Number.isSafeInteger(body.price) || body.price < 0 || body.price > 1000000000) {
      throw new TypeError("Harga produk harus berupa angka bulat yang valid.");
    }
    product.price = body.price;
  }

  if (!partial || has("image")) {
    if (typeof body.image !== "string" || body.image.length > 500) {
      throw new TypeError("Gambar produk wajib diisi.");
    }
    const image = body.image.trim();
    const localImage = /^images\/[A-Za-z0-9._/-]+$/.test(image)
      && !image.split("/").includes("..");
    let remoteImage = false;
    try {
      remoteImage = new URL(image).protocol === "https:";
    } catch (error) {
      remoteImage = false;
    }
    if (!localImage && !remoteImage) {
      throw new TypeError("Gambar harus memakai path images/ atau URL HTTPS.");
    }
    product.image_url = image;
  }

  if (has("active")) {
    if (typeof body.active !== "boolean") throw new TypeError("Status aktif produk tidak valid.");
    product.active = body.active;
  } else if (!partial) {
    product.active = true;
  }

  if (has("featured")) {
    if (typeof body.featured !== "boolean") throw new TypeError("Status unggulan produk tidak valid.");
    product.featured = body.featured;
  } else if (!partial) {
    product.featured = false;
  }

  if (!partial || has("slug")) {
    const slug = typeof body.slug === "string"
      ? body.slug.trim().toLowerCase()
      : product.name
        ? product.name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
        : "";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 140) {
      throw new TypeError("Slug produk tidak valid.");
    }
    product.slug = slug;
  }

  if (partial && Object.keys(product).length === 0) {
    throw new TypeError("Tidak ada perubahan produk yang dikirim.");
  }
  return product;
}

function normalizeOrderItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    throw new TypeError("Pesanan harus berisi 1–50 produk.");
  }

  const quantities = new Map();
  for (const item of items) {
    if (!item || typeof item !== "object" || !UUID_PATTERN.test(item.productId)
      || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
      throw new TypeError("Produk atau jumlah pesanan tidak valid.");
    }
    const quantity = (quantities.get(item.productId) || 0) + item.quantity;
    if (quantity > 99) throw new TypeError("Maksimal 99 unit untuk setiap produk.");
    quantities.set(item.productId, quantity);
  }

  return Array.from(quantities, ([product_id, quantity]) => ({ product_id, quantity }));
}

module.exports = { normalizeOrderItems, normalizeProduct, PRODUCT_CATEGORIES, UUID_PATTERN };
