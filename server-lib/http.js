class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, data) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json(data);
}

function allowMethods(req, res, allowed) {
  if (allowed.includes(req.method)) return true;
  res.setHeader("Allow", allowed.join(", "));
  sendJson(res, 405, { error: "Metode tidak diizinkan." });
  return false;
}

function readJsonBody(req) {
  if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) {
    return req.body;
  }

  if (typeof req.body === "string") {
    try {
      const body = JSON.parse(req.body);
      if (body && typeof body === "object" && !Array.isArray(body)) return body;
    } catch (error) {
      throw new HttpError(400, "Format JSON tidak valid.");
    }
  }

  throw new HttpError(400, "Body JSON wajib diisi.");
}

function handleError(res, error) {
  if (error instanceof HttpError) {
    sendJson(res, error.status, { error: error.message });
    return;
  }

  console.error("API request failed:", error);
  sendJson(res, 500, { error: "Terjadi kesalahan server. Coba lagi nanti." });
}

module.exports = { HttpError, allowMethods, handleError, readJsonBody, sendJson };
