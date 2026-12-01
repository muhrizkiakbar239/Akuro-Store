(() => {
  const ordersList = document.querySelector('[data-orders-list]');
  const ordersStatus = document.querySelector('[data-orders-status]');
  const searchInput = document.querySelector('#order-search');
  const statusFilter = document.querySelector('#order-status-filter');
  const refreshButton = document.querySelector('[data-refresh-orders]');
  const statusLabels = {
    pending: 'Menunggu',
    confirmed: 'Dikonfirmasi',
    fulfilled: 'Selesai',
    cancelled: 'Dibatalkan'
  };
  const currency = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  });
  const dateFormatter = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  let orders = [];
  let loading = false;
  let hasLoaded = false;
  const updatingOrders = new Set();

  function setStatus(message, isError = false) {
    ordersStatus.textContent = message;
    ordersStatus.classList.toggle('is-error', isError);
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

  function appendEmptyRow(message) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.className = 'empty-cell';
    cell.colSpan = 5;
    cell.textContent = message;
    row.append(cell);
    ordersList.replaceChildren(row);
  }

  function makeCell(text, className = '') {
    const cell = document.createElement('td');
    if (className) cell.className = className;
    cell.textContent = text;
    return cell;
  }

  function getOrderItems(order) {
    return Array.isArray(order.order_items) ? order.order_items : [];
  }

  function formatOrderDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Tanggal tidak tersedia' : dateFormatter.format(date);
  }

  function renderOrders() {
    const query = searchInput.value.trim().toLocaleLowerCase('id-ID');
    const selectedStatus = statusFilter.value;
    const filteredOrders = orders.filter((order) => {
      if (selectedStatus && order.status !== selectedStatus) return false;
      const itemNames = getOrderItems(order)
        .map((item) => item.products && item.products.name ? item.products.name : '')
        .join(' ');
      const customerName = order.profiles && order.profiles.display_name
        ? order.profiles.display_name
        : '';
      return `${order.id} ${customerName} ${itemNames}`.toLocaleLowerCase('id-ID').includes(query);
    });

    if (!filteredOrders.length) {
      appendEmptyRow(orders.length ? 'Tidak ada pesanan yang cocok dengan filter.' : 'Belum ada pesanan masuk.');
      return;
    }

    const rows = filteredOrders.map((order) => {
      const row = document.createElement('tr');
      const referenceCell = document.createElement('td');
      const reference = document.createElement('div');
      const orderId = document.createElement('strong');
      const orderDate = document.createElement('small');
      const customerName = order.profiles && order.profiles.display_name
        ? order.profiles.display_name
        : 'Pelanggan';
      const items = getOrderItems(order);
      const itemSummary = items.length
        ? items.map((item) => `${item.products && item.products.name ? item.products.name : 'Produk'} × ${item.quantity}`).join(', ')
        : 'Detail item tidak tersedia';
      const statusCell = document.createElement('td');
      const statusSelect = document.createElement('select');

      reference.className = 'order-reference';
      orderId.textContent = `#${String(order.id).slice(0, 8).toUpperCase()}`;
      orderDate.textContent = formatOrderDate(order.created_at);
      reference.append(orderId, orderDate);
      referenceCell.append(reference);
      row.append(referenceCell);
      row.append(makeCell(customerName, 'order-customer-name'));
      row.append(makeCell(itemSummary, 'order-item-summary'));
      row.append(makeCell(currency.format(Number(order.total_amount) || 0), 'price-cell'));

      Object.entries(statusLabels).forEach(([value, label]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        statusSelect.append(option);
      });
      statusSelect.className = `order-status-select status-${order.status}`;
      statusSelect.value = order.status;
      statusSelect.dataset.orderId = order.id;
      statusSelect.setAttribute('aria-label', `Ubah status pesanan ${orderId.textContent}`);
      statusSelect.disabled = updatingOrders.has(order.id);
      statusCell.append(statusSelect);
      row.append(statusCell);
      return row;
    });

    ordersList.replaceChildren(...rows);
  }

  async function loadOrders() {
    if (loading) return;
    loading = true;
    refreshButton.disabled = true;
    setStatus('');
    if (!hasLoaded) appendEmptyRow('Memuat pesanan…');

    try {
      const payload = await requestJson('/api/admin/orders');
      if (!Array.isArray(payload.orders)) throw new Error('Data pesanan dari server tidak valid.');
      orders = payload.orders;
      hasLoaded = true;
      renderOrders();
    } catch (error) {
      setStatus(error.message || 'Pesanan gagal dimuat.', true);
      if (!hasLoaded) appendEmptyRow('Pesanan tidak dapat dimuat.');
    } finally {
      loading = false;
      refreshButton.disabled = false;
    }
  }

  async function updateOrderStatus(select) {
    const orderId = select.dataset.orderId;
    const order = orders.find((item) => item.id === orderId);
    if (!order || !statusLabels[select.value] || updatingOrders.has(orderId)) return;

    const nextStatus = select.value;
    const previousStatus = order.status;
    updatingOrders.add(orderId);
    renderOrders();
    setStatus('');

    try {
      const payload = await requestJson('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, status: nextStatus })
      });
      if (!payload.order) throw new Error('Server tidak mengembalikan data pesanan.');
      orders = orders.map((item) => item.id === orderId
        ? { ...item, status: payload.order.status }
        : item);
      setStatus(`Status pesanan #${orderId.slice(0, 8).toUpperCase()} berhasil diperbarui.`);
    } catch (error) {
      setStatus(error.message || 'Status pesanan gagal diperbarui.', true);
      orders = orders.map((item) => item.id === orderId ? { ...item, status: previousStatus } : item);
    } finally {
      updatingOrders.delete(orderId);
      renderOrders();
    }
  }

  searchInput.addEventListener('input', renderOrders);
  statusFilter.addEventListener('change', renderOrders);
  refreshButton.addEventListener('click', loadOrders);
  ordersList.addEventListener('change', (event) => {
    const select = event.target.closest('select[data-order-id]');
    if (select) updateOrderStatus(select);
  });

  loadOrders();
})();
