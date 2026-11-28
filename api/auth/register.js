const { allowMethods, handleError, readJsonBody, sendJson, HttpError } = require("../../server-lib/http");
const { createAnonymousClient } = require("../../server-lib/supabase");

module.exports = async function register(req, res) {
  if (!allowMethods(req, res, ["POST"])) return;

  try {
    const body = readJsonBody(req);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (name.length < 2 || name.length > 100) throw new HttpError(400, "Nama harus 2–100 karakter.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      throw new HttpError(400, "Alamat email tidak valid.");
    }
    if (password.length < 8 || password.length > 128) {
      throw new HttpError(400, "Kata sandi harus 8–128 karakter.");
    }

    const client = createAnonymousClient();
    const siteUrl = process.env.SITE_URL;
    const options = { data: { display_name: name } };
    if (siteUrl) options.emailRedirectTo = `${siteUrl.replace(/\/+$/, "")}/public/login.html`;

    const { data, error } = await client.auth.signUp({ email, password, options });
    if (error) {
      if (error.status === 429) throw new HttpError(429, "Terlalu banyak percobaan. Coba lagi beberapa saat.");
      if (!error.status || error.status >= 500) throw error;
      throw new HttpError(400, "Pendaftaran gagal. Periksa email dan kata sandi, lalu coba lagi.");
    }

    sendJson(res, 201, {
      message: data.session
        ? "Akun berhasil dibuat."
        : "Akun dibuat. Periksa email untuk mengonfirmasi pendaftaran.",
      session: data.session ? {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
        expires_in: data.session.expires_in,
        token_type: data.session.token_type
      } : null
    });
  } catch (error) {
    handleError(res, error);
  }
};
