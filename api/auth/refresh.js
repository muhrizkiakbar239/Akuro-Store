const { allowMethods, handleError, readJsonBody, sendJson, HttpError } = require("../../server-lib/http");
const { createAnonymousClient } = require("../../server-lib/supabase");

module.exports = async function refresh(req, res) {
  if (!allowMethods(req, res, ["POST"])) return;

  try {
    const { refresh_token: refreshToken } = readJsonBody(req);
    if (typeof refreshToken !== "string" || refreshToken.length < 20) {
      throw new HttpError(401, "Sesi tidak valid. Silakan masuk kembali.");
    }

    const { data, error } = await createAnonymousClient().auth.refreshSession({ refresh_token: refreshToken });
    if (error && (!error.status || error.status >= 500)) throw error;
    if (error || !data.session) {
      throw new HttpError(401, "Sesi sudah berakhir. Silakan masuk kembali.");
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
