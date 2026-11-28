const { allowMethods, handleError, sendJson } = require("../../server-lib/http");
const { authenticate } = require("../../server-lib/supabase");

module.exports = async function me(req, res) {
  if (!allowMethods(req, res, ["GET"])) return;

  try {
    const { user, profile } = await authenticate(req);
    sendJson(res, 200, {
      user: {
        id: user.id,
        email: user.email,
        display_name: profile.display_name,
        role: profile.role
      }
    });
  } catch (error) {
    handleError(res, error);
  }
};
