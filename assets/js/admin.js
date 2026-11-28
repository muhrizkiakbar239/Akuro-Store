(() => {
  const body = document.querySelector('[data-products-body]');
  const orders = document.querySelector('[data-orders-list]');
  const status = document.querySelector('[data-admin-status]');
  const dialog = document.querySelector('[data-product-dialog]');
  const form = document.querySelector('[data-product-form]');
  let products = [];

  const money = (value) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
  const request = (url, options) => window.AkuroAuth.request(url, options);
  const showError = (message) => { status.textContent = message; status.className = 'admin-status is-error'; };

  async function load() {
    try {
      const [productResponse, orderResponse] = await Promise.all([request('/api/admin/products'), request('/api/admin/orders')]);
      if (productResponse.status === 403 || orderResponse.status === 403) throw new Error('Akun ini belum memiliki akses admin.');
      const productData = await productResponse.json();
      const orderData = await orderResponse.json();
      products = productData.products || [];
      body.innerHTML = products.map((product) => `<tr><td><strong>${product.name}</strong></td><td>${product.category}</td><td>${money(product.price)}</td><td><span class="admin-pill ${product.active ? 'is-active' : ''}">${product.active ? 'Aktif' : 'Nonaktif'}</span></td><td><button class="admin-text-button" data-edit="${product.id}">Edit</button><button class="admin-text-button is-danger" data-delete="${product.id}">Hapus</button></td></tr>`).join('') || '<tr><td colspan="5">Belum ada produk.</td></tr>';
      orders.innerHTML = (orderData.orders || []).slice(0, 8).map((order) => `<div class="admin-order"><div><strong>${order.profiles?.display_name || 'Pelanggan'}</strong><small>${new Date(order.created_at).toLocaleDateString('id-ID')}</small></div><div><b>${money(order.total_amount)}</b><select data-order-status="${order.id}"><option value="pending" ${order.status === 'pending' ? 'selected' : ''}>Pending</option><option value="confirmed" ${order.status === 'confirmed' ? 'selected' : ''}>Dikonfirmasi</option><option value="fulfilled" ${order.status === 'fulfilled' ? 'selected' : ''}>Selesai</option><option value="cancelled" ${order.status === 'cancelled' ? 'selected' : ''}>Dibatalkan</option></select></div></div>`).join('') || '<p>Belum ada pesanan.</p>';
      status.textContent = '';
    } catch (error) { showError(error.message || 'Panel admin belum bisa dimuat.'); }
  }

  document.addEventListener('click', async (event) => {
    const edit = event.target.closest('[data-edit]');
    const remove = event.target.closest('[data-delete]');
    if (edit) {
      const product = products.find((item) => item.id === edit.dataset.edit);
      if (!product) return;
      Object.entries({ id: product.id, name: product.name, category: product.category, price: product.price, image: product.image_url || product.image, active: product.active }).forEach(([key, value]) => { const field = form.elements[key]; if (field) field.type === 'checkbox' ? field.checked = value : field.value = value; });
      dialog.querySelector('[data-product-dialog-title]').textContent = 'Edit produk'; dialog.showModal();
    }
    if (remove && confirm('Hapus produk ini?')) { await request('/api/admin/products', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: remove.dataset.delete }) }); load(); }
  });
  document.querySelector('[data-product-add]').addEventListener('click', () => { form.reset(); form.elements.id.value = ''; form.elements.active.checked = true; dialog.querySelector('[data-product-dialog-title]').textContent = 'Tambah produk'; dialog.showModal(); });
  form.addEventListener('submit', async (event) => { event.preventDefault(); const data = Object.fromEntries(new FormData(form)); data.price = Number(data.price); data.active = form.elements.active.checked; const id = data.id; delete data.id; try { await request('/api/admin/products', { method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(id ? { ...data, id } : data) }); dialog.close(); load(); } catch (error) { showError(error.message); } });
  document.addEventListener('change', async (event) => { const select = event.target.closest('[data-order-status]'); if (!select) return; await request('/api/admin/orders', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: select.dataset.orderStatus, status: select.value }) }); });
  document.querySelector('[data-admin-logout]').addEventListener('click', () => { window.AkuroAuth.clearSession(); window.location.assign('login.html'); });
  load();
})();
