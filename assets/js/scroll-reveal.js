(() => {
  if (!('IntersectionObserver' in window)
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const selector = [
    '.hero-copy',
    '.hero-image-wrap',
    '.best-figure-copy > *',
    '.best-figure-neighbor',
    '.best-figure-stage-kicker',
    '.best-figure-viewer',
    '.best-figure-caption',
    '.best-figure-credit > *',
    '.collection-heading',
    '.collection-row-label',
    '.collection-item',
    '.product-filter-toolbar',
    '.product-category-filter',
    '.product-results-meta',
    '.filtered-product-card',
    '.products-coming-soon',
    '.home-about > .eyebrow',
    '.home-about > h2',
    '.about-intro',
    '.about-card'
  ].join(',');
  const groupIndexes = new WeakMap();
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle('is-revealed', entry.isIntersecting);
    });
  }, {
    threshold: 0.12,
    rootMargin: '0px 0px -32px 0px'
  });

  function prepareReveal(element) {
    if (element.classList.contains('scroll-reveal')) return;

    const parent = element.parentElement;
    const index = groupIndexes.get(parent) || 0;
    groupIndexes.set(parent, index + 1);
    element.style.setProperty('--reveal-delay', `${(index % 5) * 70}ms`);
    element.classList.add('scroll-reveal');
    revealObserver.observe(element);
  }

  function prepareTree(node) {
    if (!(node instanceof Element)) return;
    if (node.matches(selector)) prepareReveal(node);
    node.querySelectorAll(selector).forEach(prepareReveal);
  }

  document.querySelectorAll(selector).forEach(prepareReveal);

  const contentObserver = new MutationObserver((records) => {
    records.forEach((record) => {
      record.addedNodes.forEach(prepareTree);
    });
  });
  contentObserver.observe(document.querySelector('main'), {
    childList: true,
    subtree: true
  });
})();
