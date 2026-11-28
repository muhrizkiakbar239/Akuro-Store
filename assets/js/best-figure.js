(() => {
  const viewer = document.querySelector('.best-figure-viewer');
  const frame = viewer?.querySelector('iframe');
  const toggle = viewer?.querySelector('.best-figure-interaction-toggle');

  if (!viewer || !frame || !toggle || window.location.protocol === 'file:') return;

  toggle.addEventListener('click', () => {
    const isInteractive = viewer.classList.toggle('is-interactive');
    toggle.setAttribute('aria-pressed', String(isInteractive));
    toggle.textContent = isInteractive ? 'Matikan interaksi 3D' : 'Aktifkan interaksi 3D';
  });

  frame.addEventListener('load', () => {
    viewer.classList.add('is-ready');
  }, { once: true });
})();
