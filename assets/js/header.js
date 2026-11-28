const siteHeader = document.querySelector(".site-header");

if (siteHeader) {
  const updateHeaderState = () => {
    siteHeader.classList.toggle("is-scrolled", window.scrollY > 40);
  };

  updateHeaderState();
  window.addEventListener("scroll", updateHeaderState, { passive: true });
}

const homeLink = document.querySelector('.main-nav a[href="#beranda"]');
const homeSection = document.querySelector("#beranda");

if (homeLink && homeSection) {
  homeLink.addEventListener("click", (event) => {
    event.preventDefault();
    homeSection.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start"
    });
    if (window.location.hash !== "#beranda") {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#beranda`);
    }
  });
}
