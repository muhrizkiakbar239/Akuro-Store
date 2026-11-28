const { allowMethods, handleError, readJsonBody, sendJson, HttpError } = require("../../server-lib/http");
const { createAnonymousClient } = require("../../server-lib/supabase");

module.exports = async function resetPassword(req, res) {
  if (!allowMethods(req, res, ["POST"])) return;

  try {
    const body = readJsonBody(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      throw new HttpError(400, "Alamat email tidak valid.");
    }

    const siteUrl = process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || "https://akuro-store.vercel.app";
    const redirectTo = siteUrl
      ? `${siteUrl.startsWith("http") ? siteUrl : `https://${siteUrl}`}/public/login.html`
      : undefined;
    const { error } = await createAnonymousClient().auth.resetPasswordForEmail(email, {
      redirectTo
    });
    if (error && (!error.status || error.status >= 500)) throw error;
    if (error) throw new HttpError(400, "Email reset password belum bisa dikirim.");

    sendJson(res, 200, { message: "Jika email terdaftar, tautan reset password sudah dikirim." });
  } catch (error) {
    handleError(res, error);
  }
};
