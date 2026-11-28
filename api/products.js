const { allowMethods, handleError, sendJson } = require("../server-lib/http");
const { createAnonymousClient } = require("../server-lib/supabase");

module.exports = async function products(req, res) {
  if (!allowMethods(req, res, ["GET"])) return;

  try {
    const { data, error } = await createAnonymousClient()
      .from("products")
      .select("id, slug, name, category, price, image_url, featured")
      .eq("active", true)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) throw error;
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    sendJson(res, 200, {
      products: data.map((product) => ({ ...product, image: product.image_url }))
    });
  } catch (error) {
    handleError(res, error);
  }
};
