const { allowMethods, handleError, readJsonBody, sendJson, HttpError } = require("../../server-lib/http");
const { authenticate, createAnonymousClient } = require("../../server-lib/supabase");

module.exports = async function logout(req, res) {
  if (!allowMethods(req, res, ["POST"])) return;

  try {
    const { refresh_token: refreshToken } = readJsonBody(req);
    if (typeof refreshToken !== "string") throw new HttpError(400, "Sesi tidak valid.");
    const { accessToken } = await authenticate(req);
    const client = createAnonymousClient(accessToken);
    const { error: sessionError } = await client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken
    });
    if (sessionError) throw new HttpError(401, "Sesi sudah berakhir.");
    const { error } = await client.auth.signOut({ scope: "global" });
    if (error) throw error;

    sendJson(res, 200, { message: "Berhasil keluar." });
  } catch (error) {
    handleError(res, error);
  }
};
