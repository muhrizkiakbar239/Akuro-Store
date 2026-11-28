(() => {
  const viewer = document.querySelector('.best-figure-viewer');
  const frame = viewer?.querySelector('iframe');
  const poster = viewer?.querySelector('.best-figure-poster');
  const toggle = viewer?.querySelector('.best-figure-interaction-toggle');
  const credit = document.querySelector('.best-figure-credit span');
  const choices = document.querySelectorAll('.best-figure-choice');

  if (!viewer || !frame || !poster || !toggle || !credit || window.location.protocol === 'file:') return;

  const embedOptions = 'autostart=1&autospin=0.15&ui_hint=2&ui_infos=0&ui_controls=1&ui_theme=light&transparent=1&ui_watermark=1&ui_annotations=0&ui_help=0&ui_settings=0&ui_stop=0&ui_vr=0&ui_fullscreen=1';
  const figures = {
    'low-poly-doll': {
      id: '3c560f70c7e842e6ae126d8bc3586c9e',
      title: 'Low poly Doll (Disco Ballad)',
      poster: 'images/best-figure-poster.png',
      credit: 'Low poly Doll (Disco Ballad) · horsewave'
    },
    frieren: {
      id: '84263ccad50e4ade8e56f2aeed7b7966',
      title: 'Frieren Arcane Casting Action Figure',
      poster: 'https://media.sketchfab.com/models/84263ccad50e4ade8e56f2aeed7b7966/thumbnails/be0c3ef24e494444a1ea5915d401ee3d/c290808d5277482d8d130818ff8f6fe8.jpeg',
      credit: 'Frieren Arcane Casting Action Figure · PixForge'
    }
  };

  toggle.addEventListener('click', () => {
    const isInteractive = viewer.classList.toggle('is-interactive');
    toggle.setAttribute('aria-pressed', String(isInteractive));
    toggle.textContent = isInteractive ? 'Matikan interaksi 3D' : 'Aktifkan interaksi 3D';
  });

  frame.addEventListener('load', () => {
    viewer.classList.remove('is-fallback');
    viewer.classList.add('is-ready');
  });

  choices.forEach((choice) => {
    choice.addEventListener('click', () => {
      const figure = figures[choice.dataset.figure];
      if (!figure || frame.src.includes(`/models/${figure.id}/embed`)) return;

      viewer.classList.remove('is-ready', 'is-interactive');
      viewer.classList.add('is-fallback');
      toggle.setAttribute('aria-pressed', 'false');
      toggle.textContent = 'Aktifkan interaksi 3D';
      poster.src = figure.poster;
      poster.alt = `Pratinjau figure 3D ${figure.title}`;
      frame.title = `Model 3D ${figure.title}`;
      credit.textContent = figure.credit;
      choices.forEach((item) => {
        const isSelected = item === choice;
        item.classList.toggle('is-active', isSelected);
        item.setAttribute('aria-pressed', String(isSelected));
      });

      frame.src = `https://sketchfab.com/models/${figure.id}/embed?${embedOptions}`;
    });
  });
})();
