const { allowMethods, handleError, readJsonBody, sendJson, HttpError } = require("../../server-lib/http");
const { requireAdmin } = require("../../server-lib/supabase");
const { UUID_PATTERN } = require("../../server-lib/validation");

const ORDER_STATUSES = ["pending", "confirmed", "fulfilled", "cancelled"];

module.exports = async function adminOrders(req, res) {
  if (!allowMethods(req, res, ["GET", "PATCH"])) return;

  try {
    const { serviceClient } = await requireAdmin(req);
    if (req.method === "GET") {
      const { data, error } = await serviceClient
        .from("orders")
        .select("id, user_id, status, total_amount, created_at, profiles(display_name), order_items(id, product_id, quantity, unit_price, products(name, image_url))")
        .order("created_at", { ascending: false });
      if (error) throw error;
      sendJson(res, 200, { orders: data });
      return;
    }

    const body = readJsonBody(req);
    if (typeof body.id !== "string" || !UUID_PATTERN.test(body.id)
      || !ORDER_STATUSES.includes(body.status)) {
      throw new HttpError(400, "ID atau status pesanan tidak valid.");
    }

    const { data, error } = await serviceClient
      .from("orders")
      .update({ status: body.status })
      .eq("id", body.id)
      .select("id, user_id, status, total_amount, created_at")
      .single();
    if (error) {
      if (error.code === "PGRST116") throw new HttpError(404, "Pesanan tidak ditemukan.");
      throw error;
    }
    sendJson(res, 200, { order: data });
  } catch (error) {
    handleError(res, error);
  }
};
