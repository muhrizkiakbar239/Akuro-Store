const { allowMethods, handleError, readJsonBody, sendJson, HttpError } = require("../../server-lib/http");
const { createAnonymousClient } = require("../../server-lib/supabase");

module.exports = async function login(req, res) {
  if (!allowMethods(req, res, ["POST"])) return;

  try {
    const body = readJsonBody(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 1 || password.length > 128) {
      throw new HttpError(400, "Email atau kata sandi tidak valid.");
    }

    const { data, error } = await createAnonymousClient().auth.signInWithPassword({ email, password });
    if (error && error.status === 429) throw new HttpError(429, "Terlalu banyak percobaan. Coba lagi beberapa saat.");
    if (error && (!error.status || error.status >= 500)) throw error;
    if (error || !data.session) {
      throw new HttpError(401, "Email atau kata sandi salah, atau email belum dikonfirmasi.");
    }

    sendJson(res, 200, {
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
        expires_in: data.session.expires_in,
        token_type: data.session.token_type
      }
    });
  } catch (error) {
    handleError(res, error);
  }
};
