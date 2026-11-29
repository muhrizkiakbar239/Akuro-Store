(() => {
  const viewSections = Array.from(document.querySelectorAll('[data-view]'));
  const navLinks = Array.from(document.querySelectorAll('[data-nav]'));
  const productsList = document.querySelector('[data-products-list]');
  const productsStatus = document.querySelector('[data-products-status]');
  const searchInput = document.querySelector('#product-search');
  const dialog = document.querySelector('[data-product-dialog]');
  const form = document.querySelector('[data-product-form]');
  const dialogTitle = document.querySelector('[data-product-dialog-title]');
  const formStatus = document.querySelector('[data-product-form-status]');
  const saveButton = document.querySelector('[data-save-product]');
  const refreshButton = document.querySelector('[data-refresh-products]');
  const currency = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  });

  let products = [];
  let productsLoaded = false;
  let loading = false;
  let adminVerified = false;

  function setProductsStatus(message, isError = false) {
    productsStatus.textContent = message;
    productsStatus.classList.toggle('is-error', isError);
  }

  function setFormStatus(message) {
    formStatus.textContent = message;
  }

  async function requestJson(url, options = {}) {
    const response = await window.AkuroAuth.request(url, options);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error((payload && payload.error) || `Permintaan gagal (${response.status}).`);
    }
    if (!payload) throw new Error('Respons server tidak dapat dibaca.');
    return payload;
  }

  async function verifyAdmin() {
    if (adminVerified) return;
    const payload = await requestJson('/api/auth/me');
    if (!payload.user || payload.user.role !== 'admin') {
      throw new Error('Akun ini tidak memiliki akses admin.');
    }
    adminVerified = true;
  }

  function appendEmptyRow(message) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.className = 'empty-cell';
    cell.colSpan = 6;
    cell.textContent = message;
    row.append(cell);
    productsList.replaceChildren(row);
  }

  function makeCell(text, className = '') {
    const cell = document.createElement('td');
    if (className) cell.className = className;
    cell.textContent = text;
    return cell;
  }

  function makePill(label, className) {
    const pill = document.createElement('span');
    pill.className = `pill ${className}`;
    pill.textContent = label;
    return pill;
  }

  function renderProducts() {
    const query = searchInput.value.trim().toLocaleLowerCase('id-ID');
    const filteredProducts = products.filter((product) => (
      `${product.name} ${product.category} ${product.slug}`.toLocaleLowerCase('id-ID').includes(query)
    ));

    if (!filteredProducts.length) {
      appendEmptyRow(products.length ? 'Tidak ada produk yang cocok dengan pencarian.' : 'Belum ada produk. Tambahkan produk pertama.');
      return;
    }

    const rows = filteredProducts.map((product) => {
      const row = document.createElement('tr');
      const productCell = document.createElement('td');
      const productInfo = document.createElement('div');
      const image = document.createElement('img');
      const details = document.createElement('div');
      const name = document.createElement('strong');
      const slug = document.createElement('small');
      const actionsCell = document.createElement('td');
      const actions = document.createElement('div');
      const editButton = document.createElement('button');
      const deleteButton = document.createElement('button');

      productInfo.className = 'product-cell';
      image.className = 'product-thumb';
      image.alt = '';
      image.src = /^https:\/\//i.test(product.image_url)
        ? product.image_url
        : `../${String(product.image_url || '').replace(/^\/+/, '')}`;
      image.addEventListener('error', () => { image.hidden = true; }, { once: true });

      details.className = 'product-info';
      name.textContent = product.name;
      slug.textContent = product.slug;
      details.append(name, slug);
      productInfo.append(image, details);
      productCell.append(productInfo);
      row.append(productCell);
      row.append(makeCell(product.category));
      row.append(makeCell(currency.format(Number(product.price)), 'price-cell'));

      const statusCell = document.createElement('td');
      statusCell.append(makePill(product.active ? 'Aktif' : 'Nonaktif', product.active ? 'active' : 'inactive'));
      row.append(statusCell);

      const featuredCell = document.createElement('td');
      featuredCell.append(makePill(product.featured ? 'Unggulan' : '—', product.featured ? 'featured' : 'plain'));
      row.append(featuredCell);

      actions.className = 'table-actions';
      editButton.type = 'button';
      editButton.textContent = 'Edit';
      editButton.dataset.productAction = 'edit';
      editButton.dataset.productId = product.id;
      deleteButton.type = 'button';
      deleteButton.className = 'danger';
      deleteButton.textContent = 'Hapus';
      deleteButton.dataset.productAction = 'delete';
      deleteButton.dataset.productId = product.id;
      actions.append(editButton, deleteButton);
      actionsCell.append(actions);
      row.append(actionsCell);
      return row;
    });

    productsList.replaceChildren(...rows);
  }

  async function loadProducts() {
    if (loading) return;
    loading = true;
    refreshButton.disabled = true;
    setProductsStatus('');
    appendEmptyRow('Memuat produk…');

    try {
      await verifyAdmin();
      const payload = await requestJson('/api/admin/products');
      if (!Array.isArray(payload.products)) throw new Error('Data produk dari server tidak valid.');
      products = payload.products;
      productsLoaded = true;
      renderProducts();
    } catch (error) {
      setProductsStatus(error.message || 'Produk gagal dimuat.', true);
      appendEmptyRow('Produk tidak dapat dimuat.');
    } finally {
      loading = false;
      refreshButton.disabled = false;
    }
  }

  function updateView() {
    const requestedView = window.location.hash.slice(1);
    const view = requestedView === 'catalog' ? 'catalog' : 'overview';

    viewSections.forEach((section) => {
      section.hidden = section.dataset.view !== view;
    });
    navLinks.forEach((link) => {
      const active = link.dataset.nav === view;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    if (view === 'catalog' && !productsLoaded) loadProducts();
  }

  function openProductDialog(product = null) {
    form.reset();
    setFormStatus('');
    form.querySelector('[name="id"]').value = product ? product.id : '';
    form.querySelector('[name="name"]').value = product ? product.name : '';
    form.querySelector('[name="category"]').value = product ? product.category : 'Figure & Model Kit';
    form.querySelector('[name="price"]').value = product ? product.price : '';
    form.querySelector('[name="image"]').value = product ? product.image_url : '';
    form.querySelector('[name="active"]').checked = product ? product.active : true;
    form.querySelector('[name="featured"]').checked = product ? product.featured : false;
    dialogTitle.textContent = product ? 'Edit produk' : 'Tambah produk';
    saveButton.textContent = product ? 'Simpan perubahan' : 'Simpan produk';
    dialog.showModal();
  }

  async function saveProduct(event) {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const id = String(formData.get('id') || '');
    const product = {
      name: String(formData.get('name')).trim(),
      category: String(formData.get('category')),
      price: Number(formData.get('price')),
      image: String(formData.get('image')).trim(),
      active: formData.get('active') === 'on',
      featured: formData.get('featured') === 'on'
    };
    if (id) product.id = id;

    saveButton.disabled = true;
    setFormStatus('');
    try {
      const payload = await requestJson('/api/admin/products', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product)
      });
      if (!payload.product) throw new Error('Server tidak mengembalikan data produk.');

      if (id) {
        products = products.map((item) => item.id === id ? payload.product : item);
      } else {
        products = [payload.product, ...products];
        productsLoaded = true;
      }
      renderProducts();
      dialog.close();
      setProductsStatus(id ? 'Perubahan produk berhasil disimpan.' : 'Produk berhasil ditambahkan.');
    } catch (error) {
      setFormStatus(error.message || 'Produk gagal disimpan.');
    } finally {
      saveButton.disabled = false;
    }
  }

  async function deleteProduct(product) {
    if (!window.confirm(`Hapus produk "${product.name}"?`)) return;
    setProductsStatus('');
    try {
      await requestJson('/api/admin/products', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: product.id })
      });
      products = products.filter((item) => item.id !== product.id);
      renderProducts();
      setProductsStatus('Produk berhasil dihapus.');
    } catch (error) {
      setProductsStatus(error.message || 'Produk gagal dihapus.', true);
    }
  }

  document.querySelector('[data-add-product]').addEventListener('click', () => openProductDialog());
  document.querySelector('[data-close-product-dialog]').addEventListener('click', () => dialog.close());
  document.querySelector('[data-cancel-product]').addEventListener('click', () => dialog.close());
  document.querySelector('[data-refresh-products]').addEventListener('click', loadProducts);
  searchInput.addEventListener('input', renderProducts);
  form.addEventListener('submit', saveProduct);

  productsList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-product-action]');
    if (!button) return;
    const product = products.find((item) => item.id === button.dataset.productId);
    if (!product) return;
    if (button.dataset.productAction === 'edit') openProductDialog(product);
    if (button.dataset.productAction === 'delete') deleteProduct(product);
  });

  window.addEventListener('hashchange', updateView);
  updateView();
})();
