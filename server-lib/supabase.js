const { createClient } = require("@supabase/supabase-js");
const { HttpError } = require("./http");

function getSupabaseConfig() {
  const { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Supabase server environment variables are not configured.");
  }
  return { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY };
}

function createAnonymousClient(accessToken) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getSupabaseConfig();
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: accessToken
      ? { headers: { Authorization: `Bearer ${accessToken}` } }
      : undefined
  });
}

function createServiceClient() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = getSupabaseConfig();
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

async function authenticate(req) {
  const authorization = req.headers.authorization || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new HttpError(401, "Silakan masuk terlebih dahulu.");

  const accessToken = match[1];
  const client = createAnonymousClient(accessToken);
  const { data: userData, error: authError } = await client.auth.getUser(accessToken);
  if (authError && (!authError.status || authError.status >= 500)) throw authError;
  if (authError || !userData.user) {
    throw new HttpError(401, "Sesi tidak valid atau sudah berakhir. Silakan masuk kembali.");
  }

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("id, display_name, role")
    .eq("id", userData.user.id)
    .single();

  if (profileError && profileError.code !== "PGRST116") throw profileError;
  if (!profile) {
    throw new HttpError(403, "Profil akun belum tersedia. Hubungi administrator.");
  }

  if (!["admin", "buyer"].includes(profile.role)) {
    throw new HttpError(403, "Role akun tidak valid.");
  }

  return { accessToken, client, user: userData.user, profile };
}

async function requireAdmin(req) {
  const auth = await authenticate(req);
  if (auth.profile.role !== "admin") {
    throw new HttpError(403, "Akses khusus admin.");
  }
  return { ...auth, serviceClient: createServiceClient() };
}

module.exports = {
  authenticate,
  createAnonymousClient,
  createServiceClient,
  requireAdmin
};
