let productCatalog = window.AKURO_PRODUCTS || [];

const searchInput = document.querySelector("#product-filter-search");
const sortSelect = document.querySelector("#product-sort");
const categoryFilter = document.querySelector("#product-category-filter");
const resultsCount = document.querySelector("#product-results-count");
const resetButton = document.querySelector("#product-reset-filter");
const productGrid = document.querySelector("#product-filter-grid");
const emptyState = document.querySelector("#products-empty-state");
const emptyLabel = document.querySelector("#products-empty-label");
const emptyTitle = document.querySelector("#products-empty-title");
const emptyDescription = document.querySelector("#products-empty-description");
const cartFeedback = document.querySelector("#product-cart-feedback");

let activeCategory = "Semua";
let catalogLoaded = false;
let catalogError = false;

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
})[character]);

function getFilteredProducts() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const filtered = productCatalog.filter((product) => {
    const matchesCategory = activeCategory === "Semua" || product.category === activeCategory;
    const matchesSearch = !searchTerm
      || `${product.name} ${product.category}`.toLowerCase().includes(searchTerm);
    return matchesCategory && matchesSearch;
  });

  if (sortSelect.value === "az") {
    filtered.sort((a, b) => a.name.localeCompare(b.name, "id"));
  }
  if (sortSelect.value === "za") {
    filtered.sort((a, b) => b.name.localeCompare(a.name, "id"));
  }
  return filtered;
}

function renderProducts() {
  const filtered = getFilteredProducts();
  const hasFilters = activeCategory !== "Semua"
    || searchInput.value.trim() !== ""
    || sortSelect.value !== "featured";

  resetButton.hidden = !hasFilters;
  resultsCount.textContent = `${filtered.length} produk`;

  productGrid.hidden = filtered.length === 0;
  emptyState.hidden = filtered.length > 0;
  productGrid.innerHTML = filtered.map((product) => `
    <article class="filtered-product-card">
      <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy">
      <p>${escapeHtml(product.category)}</p>
      <h3>${escapeHtml(product.name)}</h3>
      <button class="product-add-to-cart" type="button" data-add-to-cart="${escapeHtml(product.id)}">
        Tambah ke keranjang <span>${new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(product.price)}</span>
      </button>
    </article>
  `).join("");

  if (catalogError) {
    emptyLabel.textContent = "KATALOG";
    emptyTitle.textContent = "Katalog belum dapat dimuat.";
    emptyDescription.textContent = "Coba muat ulang halaman atau hubungi AKURO jika masalah berlanjut.";
  } else if (!catalogLoaded) {
    emptyLabel.textContent = "MEMUAT";
    emptyTitle.textContent = "Memuat koleksi...";
    emptyDescription.textContent = "Sebentar, koleksi AKURO sedang dimuat.";
  } else if (filtered.length === 0 && hasFilters) {
    emptyLabel.textContent = "TIDAK DITEMUKAN";
    emptyTitle.textContent = "Belum ada produk yang cocok.";
    emptyDescription.textContent = "Coba kata pencarian atau kategori yang lain.";
  } else {
    emptyLabel.textContent = "SEGERA HADIR";
    emptyTitle.textContent = "Produk akan tampil di sini.";
    emptyDescription.textContent = "Koleksi merchandise AKURO sedang disiapkan.";
  }
}

categoryFilter.addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;

  activeCategory = button.dataset.category;
  categoryFilter.querySelectorAll("[data-category]").forEach((chip) => {
    const isActive = chip === button;
    chip.classList.toggle("is-active", isActive);
    chip.setAttribute("aria-pressed", String(isActive));
  });
  renderProducts();
});

productGrid.addEventListener("click", (event) => {
  const addButton = event.target.closest("[data-add-to-cart]");
  if (!addButton) return;

  const product = productCatalog.find((item) => item.id === addButton.dataset.addToCart);
  if (!product) return;

  try {
    window.AkuroCart.add(product);
    cartFeedback.textContent = `${product.name} ditambahkan ke keranjang.`;
  } catch (error) {
    cartFeedback.textContent = "Produk tidak dapat ditambahkan. Coba muat ulang halaman.";
    console.error("Gagal menambahkan produk ke keranjang AKURO:", error);
  }
});

searchInput.addEventListener("input", renderProducts);
sortSelect.addEventListener("change", renderProducts);

resetButton.addEventListener("click", () => {
  activeCategory = "Semua";
  searchInput.value = "";
  sortSelect.value = "featured";
  categoryFilter.querySelectorAll("[data-category]").forEach((chip) => {
    const isActive = chip.dataset.category === "Semua";
    chip.classList.toggle("is-active", isActive);
    chip.setAttribute("aria-pressed", String(isActive));
  });
  renderProducts();
});

async function loadProducts() {
  try {
    const response = await fetch("/api/products");
    const result = await response.json().catch(() => null);
    if (!response.ok || !result || !Array.isArray(result.products)) {
      throw new Error((result && result.error) || "Katalog produk tidak dapat dimuat.");
    }
    productCatalog = result.products;
    catalogLoaded = true;
    renderProducts();
  } catch (error) {
    catalogLoaded = true;
    catalogError = true;
    renderProducts();
    console.error("Gagal memuat katalog AKURO:", error);
  }
}

renderProducts();
loadProducts();
