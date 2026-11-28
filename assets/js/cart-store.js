(function () {
  const storageKey = "akuro-cart";

  function read() {
    const stored = window.localStorage.getItem(storageKey);
    if (!stored) return [];

    const cart = JSON.parse(stored);
    if (!Array.isArray(cart) || cart.some((item) => (
      !item
      || !item.product
      || typeof item.product.id !== "string"
      || typeof item.product.name !== "string"
      || typeof item.product.category !== "string"
      || !Number.isSafeInteger(item.product.price)
      || item.product.price < 0
      || typeof item.product.image !== "string"
      || !Number.isInteger(item.quantity)
      || item.quantity < 1
    ))) {
      throw new Error("Data keranjang AKURO tidak valid.");
    }

    return cart;
  }

  function write(cart) {
    window.localStorage.setItem(storageKey, JSON.stringify(cart));
    window.dispatchEvent(new CustomEvent("akuro:cart-updated"));
  }

  function count(cart) {
    return cart.reduce((total, item) => total + item.quantity, 0);
  }

  function add(product) {
    if (!product || !product.id || !product.name || !product.category
      || !Number.isFinite(product.price) || product.price < 0 || !product.image) {
      throw new Error("Informasi produk tidak lengkap untuk ditambahkan ke keranjang.");
    }

    const cart = read();
    const existing = cart.find((item) => item.product.id === product.id);
    if (existing) {
      existing.quantity += 1;
    } else {
      cart.push({
        product: {
          id: product.id,
          name: product.name,
          category: product.category,
          price: product.price,
          image: product.image
        },
        quantity: 1
      });
    }
    write(cart);
  }

  function updateQuantity(productId, amount) {
    const cart = read();
    const item = cart.find((entry) => entry.product.id === productId);
    if (!item) return;

    item.quantity += amount;
    write(cart.filter((entry) => entry.quantity > 0));
  }

  function remove(productId) {
    write(read().filter((item) => item.product.id !== productId));
  }

  function updateBadges() {
    const cart = read();
    const itemCount = count(cart);
    document.querySelectorAll("[data-cart-count]").forEach((badge) => {
      badge.textContent = itemCount;
    });
    document.querySelectorAll(".cart-shortcut").forEach((link) => {
      link.setAttribute("aria-label", `Keranjang, ${itemCount} produk`);
    });
  }

  window.AkuroCart = { read, write, count, add, updateQuantity, remove, updateBadges };
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey) updateBadges();
  });
  window.addEventListener("akuro:cart-updated", updateBadges);
  document.addEventListener("DOMContentLoaded", updateBadges);
})();
