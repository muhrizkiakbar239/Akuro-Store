(() => {
  const viewer = document.querySelector('#best-figure-model');
  const stage = document.querySelector('.best-figure-viewer');
  const loadingMessage = document.querySelector('.best-figure-loading span:last-child');
  const authorLink = document.querySelector('#best-figure-author');
  const sourceLink = document.querySelector('#best-figure-source');
  const numberLabel = document.querySelector('#best-figure-number');
  const titleLabel = document.querySelector('#best-figure-selected-title');
  const descriptionLabel = document.querySelector('#best-figure-selected-description');
  const previewButtons = [...document.querySelectorAll('.best-figure-neighbor')];

  if (!viewer || !stage || !loadingMessage || !authorLink || !sourceLink || !numberLabel || !titleLabel || !descriptionLabel || previewButtons.length !== 2) return;

  const figures = [
    {
      key: 'furina',
      number: '01',
      name: 'Furina',
      title: 'Genshin impact - Furina',
      description: 'Genshin Impact',
      src: '/images/models/genshin_impact_-_furina.glb',
      preview: '/images/models/previews/furina.jpg',
      author: 'X9_YT',
      authorUrl: 'https://sketchfab.com/X9_YT',
      sourceUrl: 'https://sketchfab.com/3d-models/genshin-impact-furina-8270f6dcb8c34f77b586d6c7c39afc27'
    },
    {
      key: 'anya',
      number: '02',
      name: 'Anya Forger',
      title: 'Anya Forger Spy x Family',
      description: 'Spy × Family',
      src: '/images/models/anya_forger_spy_x_family.glb',
      preview: '/images/models/previews/anya.jpg',
      author: 'hiko9',
      authorUrl: 'https://sketchfab.com/hiko9',
      sourceUrl: 'https://sketchfab.com/3d-models/anya-forger-spy-x-family-61d7e6f03318492982c4a8d42f4aff1c'
    },
    {
      key: 'alisa',
      number: '03',
      name: 'Alisa Mikhailovna Kujou',
      title: 'Alisa Mikhailovna Kujou',
      description: 'Alya Sometimes Hides Her Feelings in Russian',
      src: '/images/models/alisa_mikhailovna_kujou.glb',
      preview: '/images/models/previews/alisa.jpg',
      author: 'NotGamerMx',
      authorUrl: 'https://sketchfab.com/notgamermx',
      sourceUrl: 'https://sketchfab.com/3d-models/alisa-mikhailovna-kujou-ffbfa4ababfb471db9a1d075923db6b7'
    }
  ];

  const licenseLink = document.querySelector('#best-figure-license');
  let activeIndex = 0;

  const renderPreviews = () => {
    const leftIndex = (activeIndex + figures.length - 1) % figures.length;
    const rightIndex = (activeIndex + 1) % figures.length;

    [leftIndex, rightIndex].forEach((figureIndex, sideIndex) => {
      const button = previewButtons[sideIndex];
      const figure = figures[figureIndex];
      button.dataset.figure = figure.key;
      button.setAttribute('aria-label', `Pilih ${figure.name}`);
      button.querySelector('img').src = figure.preview;
      button.querySelector('img').alt = '';
      button.querySelector('span').textContent = figure.name;
    });
  };

  viewer.addEventListener('load', () => {
    stage.classList.remove('is-loading', 'is-error');
  });

  viewer.addEventListener('error', () => {
    stage.classList.remove('is-loading');
    stage.classList.add('is-error');
    loadingMessage.textContent = 'Model belum bisa dimuat. Coba pilih figure lain.';
  });

  previewButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const nextIndex = figures.findIndex((figure) => figure.key === button.dataset.figure);
      if (nextIndex < 0 || nextIndex === activeIndex) return;

      const figure = figures[nextIndex];
      activeIndex = nextIndex;
      stage.classList.remove('is-error');
      stage.classList.add('is-loading');
      loadingMessage.textContent = `Memuat ${figure.name}…`;
      viewer.alt = `Figure 3D ${figure.title}`;
      viewer.src = figure.src;
      numberLabel.textContent = figure.number;
      titleLabel.textContent = figure.name;
      descriptionLabel.textContent = figure.description;
      authorLink.textContent = figure.author;
      authorLink.href = figure.authorUrl;
      sourceLink.href = figure.sourceUrl;
      if (licenseLink) licenseLink.href = 'https://creativecommons.org/licenses/by/4.0/';
      renderPreviews();
    });
  });

  renderPreviews();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    viewer.removeAttribute('auto-rotate');
  }
})();
