import './styles.css';
import './homepage-sections.css';
import './section-carousels.js';
import './footer-game.js';

const header = document.querySelector('[data-header]');
const menuToggle = header.querySelector('[data-menu-toggle]');
const menu = document.getElementById(menuToggle.getAttribute('aria-controls'));
const carousel = document.querySelector('[data-carousel]');
const brandHistory = document.getElementById('brand-history');
const retailMap = document.getElementById('retail-map');
const retailGlobe = retailMap.querySelector('.retail-globe');
const gameFooter = document.getElementById('footer-game');
const slides = [...carousel.querySelectorAll('[data-slide]')];
const indicators = [...carousel.querySelectorAll('[data-slide-index]')];
const status = carousel.querySelector('[data-carousel-status]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const compactViewport = window.matchMedia('(max-width: 767px)');
const autoplayDelay = 4000;
const slideImages = new WeakMap();
let currentSlide = 0;
let requestedSlide = { index: 0 };
let finishTransition;
let carouselVisible = false;
let autoplayTimer;

function loadSlideImages(slide, preload = false) {
  if (!slideImages.has(slide)) {
    const imagesReady = Promise.all([...slide.querySelectorAll('img')].map((image) => {
      if (image.loading === 'lazy') {
        if (preload) image.fetchPriority = 'low';
        image.loading = 'eager';
      }
      return image.decode().catch(() => {});
    }));
    slideImages.set(slide, imagesReady);
  }
  return slideImages.get(slide);
}

function canAutoplay() {
  return carouselVisible && !document.hidden && !reducedMotion.matches && !carousel.querySelector(':focus-visible');
}

function scheduleAutoplay() {
  window.clearTimeout(autoplayTimer);
  if (!canAutoplay()) {
    if (requestedSlide.automatic) requestedSlide = { index: currentSlide };
    return;
  }
  if (requestedSlide.index !== currentSlide) return;

  const nextIndex = currentSlide + 1;
  loadSlideImages(slides[nextIndex % slides.length], true);
  autoplayTimer = window.setTimeout(() => {
    if (canAutoplay()) showSlide(nextIndex, true);
  }, autoplayDelay);
}

async function showSlide(index, automatic = false) {
  const nextSlide = (index + slides.length) % slides.length;
  if (nextSlide === requestedSlide.index && !requestedSlide.automatic) {
    scheduleAutoplay();
    return;
  }

  const previousIndex = requestedSlide.automatic ? currentSlide : requestedSlide.index;
  const direction = index > previousIndex ? 1 : -1;
  const request = { index: nextSlide, automatic };
  requestedSlide = request;
  scheduleAutoplay();
  if (nextSlide === currentSlide) return;

  const incoming = slides[nextSlide];
  // Keep the current artwork visible while the selected slide's lazy images load.
  await loadSlideImages(incoming);
  if (request !== requestedSlide) return;

  finishTransition?.();
  const outgoing = slides[currentSlide];
  indicators[currentSlide].removeAttribute('aria-current');
  currentSlide = nextSlide;
  requestedSlide = { index: currentSlide };
  incoming.hidden = false;
  indicators[currentSlide].setAttribute('aria-current', 'true');
  if (!automatic) {
    status.textContent = `Слайд ${currentSlide + 1} из ${slides.length}. ${incoming.getAttribute('aria-label')}`;
  }
  scheduleAutoplay();

  if (reducedMotion.matches) {
    outgoing.hidden = true;
    return;
  }

  outgoing.inert = true;
  incoming.classList.add('is-entering');
  const animation = incoming.animate([
    { opacity: 0, transform: `translateX(${2.8 * direction}%)` },
    { opacity: 1, transform: 'translateX(0)' },
  ], { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });

  finishTransition = () => {
    animation.removeEventListener('finish', finishTransition);
    outgoing.hidden = true;
    outgoing.inert = false;
    incoming.classList.remove('is-entering');
    animation.cancel();
    finishTransition = undefined;
  };
  animation.addEventListener('finish', finishTransition, { once: true });
}

reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) finishTransition?.();
  scheduleAutoplay();
});

carousel.addEventListener('focusin', scheduleAutoplay);
carousel.addEventListener('focusout', () => queueMicrotask(scheduleAutoplay));
document.addEventListener('visibilitychange', scheduleAutoplay);
new IntersectionObserver(([entry]) => {
  carouselVisible = entry.isIntersecting;
  scheduleAutoplay();
}).observe(carousel);

function stepSlide(direction) {
  const index = requestedSlide.automatic ? currentSlide : requestedSlide.index;
  showSlide(index + direction);
}

carousel.querySelector('[data-previous]').addEventListener('click', () => stepSlide(-1));
carousel.querySelector('[data-next]').addEventListener('click', () => stepSlide(1));
for (const indicator of indicators) {
  indicator.addEventListener('click', () => showSlide(Number(indicator.dataset.slideIndex)));
}

carousel.addEventListener('keydown', (event) => {
  if (!event.target.closest('[data-previous], [data-next], [data-slide-index]') || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    stepSlide(event.key === 'ArrowLeft' ? -1 : 1);
  }
});

function setMenuOpen(open) {
  menu.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
}

menuToggle.addEventListener('click', () => setMenuOpen(menu.hidden));
menu.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenuOpen(false);
});
document.addEventListener('click', (event) => {
  if (!menu.hidden && !menu.contains(event.target) && !menuToggle.contains(event.target)) setMenuOpen(false);
});
document.addEventListener('keydown', (event) => {
  if (!menu.hidden && event.key === 'Escape') {
    setMenuOpen(false);
    menuToggle.focus();
  }
});

function updateHeaderTheme() {
  const headerMidpoint = header.offsetHeight / 2;
  header.classList.toggle('is-at-game', gameFooter.getBoundingClientRect().top < header.offsetHeight);
  const heroBottom = carousel.getBoundingClientRect().bottom;
  const history = brandHistory.getBoundingClientRect();
  const overHistory = history.top <= headerMidpoint && history.bottom > headerMidpoint;

  const globe = retailGlobe.getBoundingClientRect();
  // The globe reaches the centered logo at different points in the two crops.
  const globeEdge = globe.top + globe.height * (compactViewport.matches ? .321 : .199);
  const overDarkMap = retailMap.getBoundingClientRect().top <= headerMidpoint && headerMidpoint < globeEdge;
  header.classList.toggle('is-on-light', heroBottom <= headerMidpoint && !overHistory && !overDarkMap);
}

window.addEventListener('scroll', updateHeaderTheme, { passive: true });
window.addEventListener('resize', updateHeaderTheme);
updateHeaderTheme();
