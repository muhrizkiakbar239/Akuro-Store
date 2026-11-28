const cartPageList = document.querySelector("#cart-page-list");
const cartPageEmpty = document.querySelector("#cart-page-empty");
const cartPageItemCount = document.querySelector("#cart-page-item-count");
const cartPageSubtotal = document.querySelector("#cart-page-subtotal");
const cartPageError = document.querySelector("#cart-page-error");
const cartCheckout = document.querySelector("#cart-checkout");
const cartCheckoutStatus = document.querySelector("#cart-checkout-status");

const formatCartPrice = (amount) => new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
}).format(amount);

const escapeCartHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
})[character]);

function renderCartPage() {
  try {
    const cart = window.AkuroCart.read();
    const totalCount = window.AkuroCart.count(cart);
    const subtotal = cart.reduce((total, item) => total + item.product.price * item.quantity, 0);

    cartPageError.hidden = true;
    cartPageItemCount.textContent = `${totalCount} item`;
    cartPageSubtotal.textContent = formatCartPrice(subtotal);
    cartPageEmpty.hidden = cart.length > 0;
    cartPageList.hidden = cart.length === 0;
    cartCheckout.disabled = cart.length === 0;
    cartPageList.innerHTML = cart.map(({ product, quantity }) => `
      <article class="cart-page-item">
        <img src="${/^https:\/\//i.test(product.image) ? escapeCartHtml(product.image) : `../${escapeCartHtml(product.image.replace(/^\/+/, ""))}`}" alt="${escapeCartHtml(product.name)}" loading="lazy">
        <div class="cart-page-product">
          <p>${escapeCartHtml(product.category)}</p>
          <h3>${escapeCartHtml(product.name)}</h3>
          <strong>${formatCartPrice(product.price)}</strong>
          <div class="cart-page-quantity" aria-label="Jumlah ${escapeCartHtml(product.name)}">
            <button type="button" data-quantity="-1" data-id="${escapeCartHtml(product.id)}" aria-label="Kurangi jumlah ${escapeCartHtml(product.name)}">−</button>
            <span>${quantity}</span>
            <button type="button" data-quantity="1" data-id="${escapeCartHtml(product.id)}" aria-label="Tambah jumlah ${escapeCartHtml(product.name)}">+</button>
          </div>
        </div>
        <button class="cart-page-remove" type="button" data-remove="${escapeCartHtml(product.id)}" aria-label="Hapus ${escapeCartHtml(product.name)}">Hapus</button>
      </article>
    `).join("");
  } catch (error) {
    cartPageError.textContent = "Keranjang tidak dapat dimuat. Coba muat ulang halaman.";
    cartPageError.hidden = false;
    cartPageList.hidden = true;
    cartPageEmpty.hidden = true;
    cartPageItemCount.textContent = "—";
    cartPageSubtotal.textContent = "—";
    console.error("Gagal memuat keranjang AKURO:", error);
  }
}

cartPageList.addEventListener("click", (event) => {
  const quantityButton = event.target.closest("[data-quantity]");
  const removeButton = event.target.closest("[data-remove]");
  try {
    if (quantityButton) {
      window.AkuroCart.updateQuantity(quantityButton.dataset.id, Number(quantityButton.dataset.quantity));
    }
    if (removeButton) {
      window.AkuroCart.remove(removeButton.dataset.remove);
    }
    renderCartPage();
  } catch (error) {
    cartPageError.textContent = "Perubahan keranjang gagal disimpan. Coba lagi.";
    cartPageError.hidden = false;
    console.error("Gagal memperbarui keranjang AKURO:", error);
  }
});

cartCheckout.addEventListener("click", async () => {
  if (cartCheckout.disabled) return;

  let cart;
  try {
    cart = window.AkuroCart.read();
  } catch (error) {
    cartCheckoutStatus.textContent = "Keranjang tidak dapat dibaca. Muat ulang halaman lalu coba lagi.";
    console.error("Gagal membaca keranjang sebelum checkout:", error);
    return;
  }
  if (!window.AkuroAuth.getSession()) {
    window.location.assign("login.html?next=cart");
    return;
  }

  cartCheckout.disabled = true;
  cartCheckoutStatus.textContent = "Pesanan sedang diproses...";
  try {
    const response = await window.AkuroAuth.request("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: cart.map(({ product, quantity }) => ({ productId: product.id, quantity }))
      })
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result || !result.order) {
      throw new Error((result && result.error) || "Pesanan tidak berhasil dibuat.");
    }

    cartCheckoutStatus.textContent = `Pesanan ${result.order.id.slice(0, 8)} berhasil dibuat. Total ${formatCartPrice(result.order.total_amount)}.`;
    window.AkuroCart.write([]);
  } catch (error) {
    cartCheckoutStatus.textContent = error.message || "Pesanan gagal diproses. Coba lagi.";
    console.error("Gagal membuat pesanan AKURO:", error);
    if (!window.AkuroAuth.getSession()) {
      window.location.assign("login.html?next=cart");
    }
  } finally {
    try {
      cartCheckout.disabled = window.AkuroCart.read().length === 0;
    } catch (error) {
      cartCheckout.disabled = true;
      console.error("Gagal memuat ulang keranjang setelah checkout:", error);
    }
  }
});

window.addEventListener("akuro:cart-updated", renderCartPage);
window.addEventListener("storage", (event) => {
  if (event.key === "akuro-cart") renderCartPage();
});
renderCartPage();
