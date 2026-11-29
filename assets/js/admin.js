(() => {
  const pageCopy = {
    overview: ['Homepage', 'Ruang kerja admin AKURO Store.'],
    catalog: ['Produk', 'Modul produk akan dibuat pada tahap berikutnya.'],
    orders: ['Pesanan', 'Modul pesanan akan dibuat pada tahap berikutnya.']
  };

  function updateView() {
    const requested = window.location.hash.slice(1);
    const view = Object.prototype.hasOwnProperty.call(pageCopy, requested) ? requested : 'overview';

    document.querySelectorAll('[data-view]').forEach((section) => {
      section.hidden = section.dataset.view !== view;
    });
    document.querySelectorAll('[data-nav]').forEach((link) => {
      const active = link.dataset.nav === view;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    document.querySelector('[data-page-title]').textContent = pageCopy[view][0];
    document.querySelector('[data-page-subtitle]').textContent = pageCopy[view][1];
  }

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-admin-logout]')) {
      window.AkuroAuth.clearSession();
      window.location.assign('login.html');
    }
  });

  window.addEventListener('hashchange', updateView);
  document.querySelector('[data-current-date]').textContent = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date());
  updateView();
})();
