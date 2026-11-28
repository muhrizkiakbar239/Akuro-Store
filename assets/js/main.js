const products = AKURO_PRODUCTS;
const hasProducts = products.length > 0;

const productGrid = document.querySelector("#product-grid");
const emptyState = document.querySelector("#empty-state");
const categoryList = document.querySelector("#category-list");
const searchPanel = document.querySelector("#search-panel");
const searchInput = document.querySelector("#product-search");
const sortSelect = document.querySelector("#sort-select");
const cartDrawer = document.querySelector("#cart-drawer");
const drawerBackdrop = document.querySelector("#drawer-backdrop");
const cartItems = document.querySelector("#cart-items");
const cartEmpty = document.querySelector("#cart-empty");
const cartFooter = document.querySelector("#cart-footer");
const toast = document.querySelector("#toast");

document.querySelector(".collection-toolbar").hidden = !hasProducts;
document.querySelector("#search-toggle").hidden = !hasProducts;

let activeCategory = "Semua";
let searchTerm = "";
let cart = [];
let favorites = new Set();
let toastTimeout;

const rupiah = (amount) => new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
}).format(amount);

function getVisibleProducts() {
  const filtered = products.filter((product) => {
    const matchesCategory = activeCategory === "Semua" || product.category === activeCategory;
    const matchesSearch = product.name.toLowerCase().includes(searchTerm);
    return matchesCategory && matchesSearch;
  });

  if (sortSelect.value === "low") filtered.sort((a, b) => a.price - b.price);
  if (sortSelect.value === "high") filtered.sort((a, b) => b.price - a.price);
  return filtered;
}

function renderProducts() {
  const visibleProducts = getVisibleProducts();
  productGrid.innerHTML = visibleProducts.map((product) => `
    <article class="product-card">
      <div class="product-image-wrap">
        ${product.badge ? `<span class="product-badge">${product.badge}</span>` : ""}
        <img class="product-image" src="${product.image}" alt="${product.name}" loading="lazy">
        ${product.artwork ? `<span class="product-print" aria-hidden="true"><span>✳</span>${product.artwork}</span>` : ""}
        <button class="wishlist-button${favorites.has(product.id) ? " is-favorite" : ""}" data-favorite="${product.id}" aria-label="${favorites.has(product.id) ? "Hapus dari" : "Tambahkan ke"} favorit">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z"></path></svg>
        </button>
        <button class="quick-add" data-add="${product.id}">Tambah ke tas <span aria-hidden="true">＋</span></button>
      </div>
      <div class="product-info">
        <p class="product-category">${product.category}</p>
        <div class="product-title-row"><h3 class="product-title">${product.name}</h3><p class="product-price">${rupiah(product.price)}</p></div>
        <div class="product-variants" aria-label="${product.colorCount} pilihan warna">
          ${product.colors.map((color) => `<span class="color-dot" style="background:${color}"></span>`).join("")}
          <span class="variant-more">+${product.colorCount} warna</span>
        </div>
      </div>
    </article>
  `).join("");
  productGrid.hidden = visibleProducts.length === 0;
  emptyState.hidden = visibleProducts.length > 0;
  if (hasProducts && visibleProducts.length === 0) {
    emptyState.innerHTML = "Belum ada produk yang cocok. Coba kata pencarian lain, ya.";
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

function updateCart() {
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce((total, item) => total + item.product.price * item.quantity, 0);
  document.querySelector("#cart-count").textContent = itemCount;
  document.querySelector("#cart-open").setAttribute("aria-label", `Buka keranjang, ${itemCount} produk`);
  document.querySelector("#drawer-item-count").textContent = `(${itemCount})`;
  document.querySelector("#cart-subtotal").textContent = rupiah(subtotal);
  cartEmpty.hidden = itemCount > 0;
  cartFooter.hidden = itemCount === 0;
  cartItems.innerHTML = cart.map(({ product, quantity }) => `
    <article class="cart-item">
      <img src="${product.image}" alt="${product.name}">
      <div class="cart-item-details">
        <p>${product.name}</p><span>${product.category}</span>
        <div class="quantity-control" aria-label="Jumlah ${product.name}">
          <button data-quantity="-1" data-id="${product.id}" aria-label="Kurangi jumlah">−</button>
          <span>${quantity}</span>
          <button data-quantity="1" data-id="${product.id}" aria-label="Tambah jumlah">+</button>
        </div>
      </div>
      <div class="cart-item-price"><span>${rupiah(product.price * quantity)}</span><button class="remove-item" data-remove="${product.id}">Hapus</button></div>
    </article>
  `).join("");
}

function addToCart(productId) {
  const product = products.find((item) => item.id === productId);
  if (!product) return;
  const existingItem = cart.find((item) => item.product.id === productId);
  if (existingItem) existingItem.quantity += 1;
  else cart.push({ product, quantity: 1 });
  updateCart();
  showToast(`${product.name} ditambahkan ke tas`);
}

function setCartOpen(isOpen) {
  cartDrawer.classList.toggle("is-open", isOpen);
  drawerBackdrop.classList.toggle("is-open", isOpen);
  cartDrawer.setAttribute("aria-hidden", String(!isOpen));
  document.body.classList.toggle("drawer-open", isOpen);
  if (isOpen) document.querySelector("#cart-close").focus();
}

productGrid.addEventListener("click", (event) => {
  const addButton = event.target.closest("[data-add]");
  const favoriteButton = event.target.closest("[data-favorite]");
  if (addButton) addToCart(addButton.dataset.add);
  if (favoriteButton) {
    const productId = favoriteButton.dataset.favorite;
    if (favorites.has(productId)) {
      favorites.delete(productId);
      showToast("Dihapus dari favorit");
    } else {
      favorites.add(productId);
      showToast("Disimpan ke favorit");
    }
    renderProducts();
  }
});

categoryList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  activeCategory = button.dataset.category;
  categoryList.querySelectorAll(".category-chip").forEach((chip) => {
    chip.classList.toggle("active", chip === button);
  });
  renderProducts();
});

searchInput.addEventListener("input", () => {
  searchTerm = searchInput.value.trim().toLowerCase();
  renderProducts();
});

sortSelect.addEventListener("change", renderProducts);

document.querySelector("#search-toggle").addEventListener("click", () => {
  searchPanel.hidden = !searchPanel.hidden;
  if (!searchPanel.hidden) {
    searchPanel.scrollIntoView({ behavior: "smooth", block: "center" });
    searchInput.focus({ preventScroll: true });
  }
  else {
    searchInput.value = "";
    searchTerm = "";
    renderProducts();
  }
});

document.querySelector("#search-close").addEventListener("click", () => {
  searchPanel.hidden = true;
  searchInput.value = "";
  searchTerm = "";
  renderProducts();
});

document.querySelector("#cart-open").addEventListener("click", () => setCartOpen(true));
document.querySelector("#cart-close").addEventListener("click", () => setCartOpen(false));
drawerBackdrop.addEventListener("click", () => setCartOpen(false));
document.querySelector("#continue-shopping").addEventListener("click", () => setCartOpen(false));

cartItems.addEventListener("click", (event) => {
  const quantityButton = event.target.closest("[data-quantity]");
  const removeButton = event.target.closest("[data-remove]");
  if (quantityButton) {
    const item = cart.find((cartItem) => cartItem.product.id === quantityButton.dataset.id);
    if (!item) return;
    item.quantity += Number(quantityButton.dataset.quantity);
    if (item.quantity <= 0) cart = cart.filter((cartItem) => cartItem !== item);
    updateCart();
  }
  if (removeButton) {
    cart = cart.filter((item) => item.product.id !== removeButton.dataset.remove);
    updateCart();
  }
});

document.querySelector("#checkout-button").addEventListener("click", () => {
  showToast("Pembayaran online akan segera tersedia. Terima kasih!");
});

document.querySelector("#newsletter-form").addEventListener("submit", (event) => {
  event.preventDefault();
  event.currentTarget.reset();
  showToast("Terima kasih! Kabar baik segera mampir ke emailmu.");
});

document.querySelector(".account-button").addEventListener("click", () => {
  showToast("Fitur akun akan segera hadir.");
});

const mobileMenuButton = document.querySelector("#mobile-menu-button");
const mainNav = document.querySelector("#main-nav");
mobileMenuButton.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("is-open");
  mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
});

mainNav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    mainNav.classList.remove("is-open");
    mobileMenuButton.setAttribute("aria-expanded", "false");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setCartOpen(false);
});

renderProducts();
updateCart();
