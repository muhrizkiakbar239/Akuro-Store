const { allowMethods, handleError, readJsonBody, sendJson, HttpError } = require("../server-lib/http");
const { authenticate, createServiceClient } = require("../server-lib/supabase");
const { normalizeOrderItems } = require("../server-lib/validation");

module.exports = async function orders(req, res) {
  if (!allowMethods(req, res, ["GET", "POST"])) return;

  try {
    const { client, profile, user } = await authenticate(req);
    if (req.method === "GET") {
      const query = profile.role === "admin"
        ? createServiceClient().from("orders").select("id, user_id, status, total_amount, created_at, order_items(id, product_id, quantity, unit_price, products(name, image_url))").order("created_at", { ascending: false })
        : client.from("orders").select("id, status, total_amount, created_at, order_items(id, product_id, quantity, unit_price, products(name, image_url))").eq("user_id", user.id).order("created_at", { ascending: false });

      const { data, error } = await query;
      if (error) throw error;
      sendJson(res, 200, { orders: data });
      return;
    }

    if (profile.role !== "buyer" && profile.role !== "admin") {
      throw new HttpError(403, "Role akun tidak diizinkan membuat pesanan.");
    }

    const body = readJsonBody(req);
    let items;
    try {
      items = normalizeOrderItems(body.items);
    } catch (error) {
      throw new HttpError(400, error.message);
    }

    const { data, error } = await createServiceClient().rpc("create_order", {
      p_user_id: user.id,
      p_items: items
    });
    if (error) {
      if (error.code === "P0001") {
        throw new HttpError(409, "Pesanan tidak bisa dibuat. Periksa ketersediaan produk.");
      }
      throw error;
    }
    sendJson(res, 201, { order: data[0] });
  } catch (error) {
    handleError(res, error);
  }
};
