(() => {
  const $ = (selector) => document.querySelector(selector);
  const productBody = $('[data-products-body]');
  const ordersList = $('[data-orders-list]');
  const recentOrders = $('[data-recent-orders]');
  const statusMessage = $('[data-admin-status]');
  const syncState = $('[data-sync-state]');
  const dialog = $('[data-product-dialog]');
  const form = $('[data-product-form]');
  const saveButton = $('[data-save-product]');
  const productSearch = $('[data-product-search]');
  const productFilter = $('[data-product-filter]');
  const categoryFilter = $('[data-category-filter]');
  const orderSearch = $('[data-order-search]');
  const orderFilter = $('[data-order-filter]');
  const refreshInterval = 15000;
  const orderLabels = { pending: 'Menunggu', confirmed: 'Dikonfirmasi', fulfilled: 'Selesai', cancelled: 'Dibatalkan' };
  const pageCopy = {
    overview: ['Ringkasan toko', 'Pantau performa toko dan kelola aktivitas terbaru.'],
    catalog: ['Katalog produk', 'Atur inventaris, harga, dan visibilitas produk.'],
    orders: ['Pesanan toko', 'Kelola transaksi dan pantau status pesanan pelanggan.']
  };
  let products = [];
  let allOrders = [];
  let refreshInProgress = false;
  let refreshTimer;

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const money = (value) => new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', maximumFractionDigits: 0
  }).format(Number(value) || 0);
  const productImageSource = (image) => /^images\//.test(image) ? `../${image}` : image;

  function setMessage(message, isError = false) {
    statusMessage.textContent = message;
    statusMessage.classList.toggle('is-error', isError);
  }

  function setSyncState(label, isError = false) {
    syncState.textContent = label;
    syncState.closest('.live-indicator').classList.toggle('is-error', isError);
  }

  async function request(url, options) {
    const response = await window.AkuroAuth.request(url, options);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error(payload?.error || 'Sesi tidak valid atau akun ini belum memiliki akses admin.');
      }
      throw new Error(payload?.error || 'Permintaan gagal. Silakan coba lagi.');
    }
    return payload || {};
  }

  function activeView() {
    const requested = window.location.hash.slice(1);
    return Object.prototype.hasOwnProperty.call(pageCopy, requested) ? requested : 'overview';
  }

  function updateView() {
    const view = activeView();
    document.querySelectorAll('[data-view]').forEach((section) => {
      section.hidden = section.dataset.view !== view;
    });
    document.querySelectorAll('[data-nav]').forEach((link) => {
      const active = link.dataset.nav === view;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    $('[data-page-title]').textContent = pageCopy[view][0];
    $('[data-page-subtitle]').textContent = pageCopy[view][1];
  }

  function updateMetrics() {
    const pending = allOrders.filter((order) => order.status === 'pending').length;
    $('[data-metric-products]').textContent = String(products.length);
    $('[data-metric-active]').textContent = String(products.filter((product) => product.active).length);
    $('[data-metric-orders]').textContent = String(allOrders.length);
    $('[data-metric-pending]').textContent = String(pending);
    $('[data-metric-revenue]').textContent = money(allOrders.reduce((sum, order) => sum + Number(order.total_amount || 0), 0));
    $('[data-nav-products]').textContent = String(products.length);
    $('[data-nav-orders]').textContent = String(allOrders.length);
  }

  function productRows() {
    const query = productSearch.value.trim().toLocaleLowerCase('id');
    const activeFilter = productFilter.value;
    const category = categoryFilter.value;
    const filtered = products.filter((product) => {
      const matchesQuery = !query || `${product.name} ${product.category} ${product.slug}`.toLocaleLowerCase('id').includes(query);
      const matchesStatus = activeFilter === 'all' || (activeFilter === 'active' ? product.active : !product.active);
      return matchesQuery && matchesStatus && (category === 'all' || product.category === category);
    });

    productBody.innerHTML = filtered.map((product) => {
      const image = product.image_url || product.image || '';
      return `<tr>
        <td><div class="product-cell">${image
          ? `<img class="product-thumb" src="${escapeHtml(productImageSource(image))}" alt="" loading="lazy">`
          : '<span class="product-thumb product-thumb-empty" aria-hidden="true">✦</span>'}
          <span class="product-info"><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.slug || '')}</small></span></div></td>
        <td>${escapeHtml(product.category)}</td>
        <td class="price-cell">${money(product.price)}</td>
        <td><span class="pill ${product.active ? 'active' : 'inactive'}"><span></span>${product.active ? 'Aktif' : 'Nonaktif'}</span></td>
        <td><span class="pill ${product.featured ? 'featured' : 'plain'}">${product.featured ? '✦ Unggulan' : '—'}</span></td>
        <td><div class="table-actions"><button type="button" data-edit="${escapeHtml(product.id)}">Edit</button><button type="button" class="danger" data-delete="${escapeHtml(product.id)}">Hapus</button></div></td>
      </tr>`;
    }).join('') || '<tr><td class="empty-cell" colspan="6">Tidak ada produk yang cocok dengan pencarian ini.</td></tr>';

    $('[data-product-count]').textContent = `${filtered.length} dari ${products.length} produk`;
    $('[data-product-pagination]').textContent = `Menampilkan ${filtered.length} produk`;
  }

  function statusPill(status) {
    return `<span class="pill order-${escapeHtml(status)}"><span></span>${escapeHtml(orderLabels[status] || status)}</span>`;
  }

  function formatDate(date) {
    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime()) ? 'Tanggal tidak tersedia' : new Intl.DateTimeFormat('id-ID', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    }).format(parsed);
  }

  function customerName(order) {
    return order.profiles?.display_name || 'Pelanggan';
  }

  function orderRow(order) {
    return `<tr>
      <td><span class="customer-name"><span class="order-avatar">${escapeHtml(customerName(order).slice(0, 1).toLocaleUpperCase('id'))}</span>${escapeHtml(customerName(order))}</span></td>
      <td><span class="order-id">#${escapeHtml(order.id.slice(0, 8).toLocaleUpperCase())}</span></td>
      <td>${escapeHtml(formatDate(order.created_at))}</td>
      <td class="price-cell">${money(order.total_amount)}</td>
      <td>${statusPill(order.status)}</td>
    </tr>`;
  }

  function renderRecentOrders() {
    recentOrders.innerHTML = allOrders.slice(0, 5).map(orderRow).join('')
      || '<tr><td colspan="5" class="empty-cell">Belum ada pesanan masuk.</td></tr>';
  }

  function renderOrders() {
    const query = orderSearch.value.trim().toLocaleLowerCase('id');
    const filtered = allOrders.filter((order) => {
      const matchesStatus = orderFilter.value === 'all' || order.status === orderFilter.value;
      const matchesQuery = !query || `${order.id} ${customerName(order)}`.toLocaleLowerCase('id').includes(query);
      return matchesStatus && matchesQuery;
    });
    ordersList.innerHTML = filtered.map((order) => {
      const items = (order.order_items || []).map((item) =>
        `${item.products?.name || 'Produk'} × ${item.quantity}`
      ).join(', ');
      return `<article class="order-card">
        <div class="order-card-top"><div class="order-customer"><span class="order-avatar">${escapeHtml(customerName(order).slice(0, 1).toLocaleUpperCase('id'))}</span><span><b>${escapeHtml(customerName(order))}</b><small>#${escapeHtml(order.id.slice(0, 8).toLocaleUpperCase())} · ${escapeHtml(formatDate(order.created_at))}</small></span></div><strong class="order-total">${money(order.total_amount)}</strong></div>
        <p class="order-items">${escapeHtml(items || 'Detail item tidak tersedia')}</p>
        <div class="order-card-bottom">${statusPill(order.status)}<label class="status-control"><span>Ubah status</span><select data-order-status="${escapeHtml(order.id)}" aria-label="Ubah status pesanan ${escapeHtml(order.id.slice(0, 8))}">${Object.entries(orderLabels).map(([value, label]) => `<option value="${value}"${order.status === value ? ' selected' : ''}>${label}</option>`).join('')}</select></label></div>
      </article>`;
    }).join('') || '<div class="empty-orders">Belum ada pesanan yang cocok.</div>';
    $('[data-orders-summary]').textContent = `${filtered.length} dari ${allOrders.length} pesanan`;
  }

  function renderData() {
    updateMetrics();
    productRows();
    renderRecentOrders();
    renderOrders();
  }

  async function refreshData({ silent = false } = {}) {
    if (refreshInProgress || document.hidden) return;
    refreshInProgress = true;
    if (!silent) setSyncState('Memperbarui…');
    try {
      const [productData, orderData] = await Promise.all([
        request('/api/admin/products'),
        request('/api/admin/orders')
      ]);
      if (!Array.isArray(productData.products) || !Array.isArray(orderData.orders)) {
        throw new Error('Format data dari server tidak sesuai.');
      }
      products = productData.products;
      allOrders = orderData.orders;
      renderData();
      const time = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(new Date());
      setSyncState(`Diperbarui ${time}`);
      setMessage('');
    } catch (error) {
      setSyncState('Koneksi bermasalah', true);
      setMessage(error.message || 'Data dashboard gagal dimuat.', true);
    } finally {
      refreshInProgress = false;
    }
  }

  function exportCsv(filename, rows) {
    const content = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob(['\ufeff', content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function resetProductForm() {
    form.reset();
    form.elements.id.value = '';
    form.elements.active.checked = true;
    $('[data-product-dialog-title]').textContent = 'Tambah produk';
  }

  function openProductEditor(product) {
    resetProductForm();
    if (product) {
      form.elements.id.value = product.id;
      form.elements.name.value = product.name;
      form.elements.category.value = product.category;
      form.elements.price.value = product.price;
      form.elements.image.value = product.image_url || product.image || '';
      form.elements.active.checked = Boolean(product.active);
      form.elements.featured.checked = Boolean(product.featured);
      $('[data-product-dialog-title]').textContent = 'Edit produk';
    }
    dialog.showModal();
  }

  async function saveProduct(event) {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    data.price = Number(data.price);
    data.active = form.elements.active.checked;
    data.featured = form.elements.featured.checked;
    const id = data.id;
    delete data.id;
    saveButton.disabled = true;
    saveButton.textContent = 'Menyimpan…';
    try {
      await request('/api/admin/products', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { ...data, id } : data)
      });
      dialog.close();
      setMessage('Produk berhasil disimpan.');
      await refreshData();
    } catch (error) {
      setMessage(error.message || 'Produk gagal disimpan.', true);
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = 'Simpan produk';
    }
  }

  async function deleteProduct(button) {
    if (!window.confirm('Hapus produk ini? Tindakan ini tidak dapat dibatalkan.')) return;
    button.disabled = true;
    try {
      await request('/api/admin/products', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: button.dataset.delete })
      });
      setMessage('Produk berhasil dihapus.');
      await refreshData();
    } catch (error) {
      setMessage(error.message || 'Produk gagal dihapus.', true);
    } finally {
      button.disabled = false;
    }
  }

  async function updateOrderStatus(select) {
    const order = allOrders.find((item) => item.id === select.dataset.orderStatus);
    if (!order) return;
    const previousStatus = order.status;
    const nextStatus = select.value;
    select.disabled = true;
    order.status = nextStatus;
    renderData();
    try {
      await request('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: order.id, status: nextStatus })
      });
      setMessage('Status pesanan berhasil diperbarui.');
      await refreshData();
    } catch (error) {
      order.status = previousStatus;
      renderData();
      setMessage(error.message || 'Status pesanan gagal diperbarui.', true);
    } finally {
      select.disabled = false;
    }
  }

  document.addEventListener('click', (event) => {
    const target = event.target;
    const editButton = target.closest('[data-edit]');
    const deleteButton = target.closest('[data-delete]');
    if (editButton) {
      const product = products.find((item) => item.id === editButton.dataset.edit);
      if (product) openProductEditor(product);
    } else if (deleteButton) {
      deleteProduct(deleteButton);
    } else if (target.closest('[data-product-add]')) {
      openProductEditor();
    } else if (target.closest('[data-dialog-close]')) {
      dialog.close();
    } else if (target.closest('[data-refresh]')) {
      refreshData();
    } else if (target.closest('[data-export-products]')) {
      exportCsv('akuro-produk.csv', [
        ['Nama', 'Slug', 'Kategori', 'Harga', 'Aktif', 'Unggulan', 'Gambar'],
        ...products.map((product) => [product.name, product.slug, product.category, product.price, product.active, product.featured, product.image_url || product.image])
      ]);
    } else if (target.closest('[data-export-orders]')) {
      exportCsv('akuro-pesanan.csv', [
        ['ID', 'Pelanggan', 'Tanggal', 'Status', 'Total', 'Produk'],
        ...allOrders.map((order) => [
          order.id, customerName(order), order.created_at, order.status, order.total_amount,
          (order.order_items || []).map((item) => `${item.products?.name || 'Produk'} x${item.quantity}`).join('; ')
        ])
      ]);
    } else if (target.closest('[data-admin-logout]')) {
      window.AkuroAuth.clearSession();
      window.location.assign('login.html');
    }
  });

  document.addEventListener('change', (event) => {
    const select = event.target.closest('[data-order-status]');
    if (select) updateOrderStatus(select);
  });
  [productSearch, productFilter, categoryFilter].forEach((element) => {
    element.addEventListener(element.tagName === 'INPUT' ? 'input' : 'change', productRows);
  });
  [orderSearch, orderFilter].forEach((element) => {
    element.addEventListener(element.tagName === 'INPUT' ? 'input' : 'change', renderOrders);
  });
  form.addEventListener('submit', saveProduct);
  window.addEventListener('hashchange', updateView);
  window.addEventListener('focus', () => refreshData({ silent: true }));
  document.addEventListener('visibilitychange', () => {
    window.clearInterval(refreshTimer);
    if (!document.hidden) {
      refreshData({ silent: true });
      refreshTimer = window.setInterval(() => refreshData({ silent: true }), refreshInterval);
    }
  });

  $('[data-current-date]').textContent = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(new Date());
  updateView();
  refreshData();
  refreshTimer = window.setInterval(() => refreshData({ silent: true }), refreshInterval);
})();
