const { allowMethods, handleError, readJsonBody, sendJson, HttpError } = require("../../server-lib/http");
const { requireAdmin } = require("../../server-lib/supabase");
const { normalizeProduct, UUID_PATTERN } = require("../../server-lib/validation");

function validate(body, options) {
  try {
    return normalizeProduct(body, options);
  } catch (error) {
    throw new HttpError(400, error.message);
  }
}

module.exports = async function adminProducts(req, res) {
  if (!allowMethods(req, res, ["GET", "POST", "PUT", "DELETE"])) return;

  try {
    const { serviceClient } = await requireAdmin(req);
    if (req.method === "GET") {
      const { data, error } = await serviceClient
        .from("products")
        .select("id, slug, name, category, price, image_url, active, featured, created_at, updated_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      sendJson(res, 200, { products: data.map((product) => ({ ...product, image: product.image_url })) });
      return;
    }

    const body = readJsonBody(req);
    if (req.method === "POST") {
      const product = validate(body);
      const { data, error } = await serviceClient.from("products").insert(product).select().single();
      if (error) {
        if (error.code === "23505") throw new HttpError(409, "Slug produk sudah digunakan.");
        throw error;
      }
      sendJson(res, 201, { product: { ...data, image: data.image_url } });
      return;
    }

    if (typeof body.id !== "string" || !UUID_PATTERN.test(body.id)) {
      throw new HttpError(400, "ID produk tidak valid.");
    }

    if (req.method === "PUT") {
      const updates = validate(body, { partial: true });
      const { data, error } = await serviceClient
        .from("products")
        .update(updates)
        .eq("id", body.id)
        .select()
        .single();
      if (error) {
        if (error.code === "23505") throw new HttpError(409, "Slug produk sudah digunakan.");
        if (error.code === "PGRST116") throw new HttpError(404, "Produk tidak ditemukan.");
        throw error;
      }
      sendJson(res, 200, { product: { ...data, image: data.image_url } });
      return;
    }

    const { data, error } = await serviceClient
      .from("products")
      .delete()
      .eq("id", body.id)
      .select("id")
      .single();
    if (error) {
      if (error.code === "PGRST116") throw new HttpError(404, "Produk tidak ditemukan.");
      if (error.code === "23503") throw new HttpError(409, "Produk sudah dipakai pada pesanan dan tidak bisa dihapus.");
      throw error;
    }
    sendJson(res, 200, { deleted: data.id });
  } catch (error) {
    handleError(res, error);
  }
};
