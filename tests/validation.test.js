const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeOrderItems, normalizeProduct } = require("../server-lib/validation");

test("normalizes products and derives a safe slug", () => {
  const product = normalizeProduct({
    name: "Nendoroid Sakura",
    category: "Figure & Model Kit",
    price: 250000,
    image: "images/categories/scale-figure-user.png"
  });

  assert.equal(product.slug, "nendoroid-sakura");
  assert.equal(product.active, true);
  assert.equal(product.featured, false);
});

test("rejects unsafe images and categories", () => {
  assert.throws(() => normalizeProduct({
    name: "Figure A",
    category: "Other",
    price: 250000,
    image: "images/item.jpg"
  }), /Kategori/);

  assert.throws(() => normalizeProduct({
    name: "Figure A",
    category: "Figure & Model Kit",
    price: 250000,
    image: "images/../../secret"
  }), /HTTPS/);
});

test("combines duplicate order rows and limits total quantity", () => {
  const productId = "2db938b0-b255-4cb0-91a6-31f68baeb9c4";
  assert.deepEqual(normalizeOrderItems([
    { productId, quantity: 2 },
    { productId, quantity: 3 }
  ]), [{ product_id: productId, quantity: 5 }]);

  assert.throws(() => normalizeOrderItems([
    { productId, quantity: 99 },
    { productId, quantity: 1 }
  ]), /Maksimal/);
});
