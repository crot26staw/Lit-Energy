import './styles.css';
import './inner-page.css';
import './homepage-sections.css';
import './home-responsive.css';
import './section-carousels.js';
import './footer-game.js';
import './site-menu.js';

const header = document.querySelector('[data-header]');
const carousel = document.querySelector('[data-carousel]');
const brandHistory = document.getElementById('brand-history');
const retailMap = document.getElementById('retail-map');
const retailGlobe = retailMap.querySelector('.retail-globe');
const gameFooter = document.getElementById('footer-game');
const slides = [...carousel.querySelectorAll('[data-slide]')];
const indicators = [...carousel.querySelectorAll('[data-slide-index]')];
const status = carousel.querySelector('[data-carousel-status]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const autoplayDelay = 4000;
const progressFill = document.createElement('span');
progressFill.className = 'hero-progress';
const autoplayProgress = new Animation(new KeyframeEffect(progressFill, [
  { transform: 'scaleX(0)' },
  { transform: 'scaleX(1)' },
], autoplayDelay), document.timeline);
const slideImages = new WeakMap();
const compactLayout = window.matchMedia('(max-width: 1023px)');
let currentSlide = compactLayout.matches ? slides.findIndex(slide => slide.classList.contains('pickles')) : 0;
slides.forEach((slide, index) => {
  slide.hidden = index !== currentSlide;
  if (slide.hidden) indicators[index].removeAttribute('aria-current');
  else indicators[index].setAttribute('aria-current', 'true');
});
indicators[currentSlide].append(progressFill);
let requestedSlide = { index: currentSlide };
let finishTransition;
let carouselVisible = false;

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

autoplayProgress.onfinish = () => {
  if (canAutoplay() && requestedSlide.index === currentSlide) showSlide(currentSlide + 1, true);
};

function scheduleAutoplay() {
  autoplayProgress.cancel();
  if (!canAutoplay()) {
    if (requestedSlide.automatic) requestedSlide = { index: currentSlide };
    return;
  }
  if (requestedSlide.index !== currentSlide) return;

  loadSlideImages(slides[(currentSlide + 1) % slides.length], true);
  autoplayProgress.play();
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
  indicators[currentSlide].append(progressFill);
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

const networks = retailMap.querySelector('.retail-networks');
const firstRow = networks.querySelector('.retail-networks-row');
const secondRow = firstRow.cloneNode(true);
secondRow.classList.add('retail-networks-second-row');
secondRow.setAttribute('aria-hidden', 'true');
const secondList = secondRow.querySelector('ul');
const lavka = secondList.querySelector('.retailer--lavka');
while (lavka && secondList.firstElementChild !== lavka) {
  secondList.append(secondList.firstElementChild);
}
networks.append(secondRow);

for (const row of [firstRow, secondRow]) {
  const list = row.querySelector('ul');
  const repeat = list.cloneNode(true);
  repeat.setAttribute('aria-hidden', 'true');
  // A full cycle is slightly narrower than the desktop viewport.
  row.append(repeat, repeat.cloneNode(true));
}
new IntersectionObserver(([entry]) => {
  networks.classList.toggle('is-visible', entry.isIntersecting);
}).observe(networks);

const features = document.querySelector('.app-features');
const mobileLayout = window.matchMedia('(max-width: 600px)');

function positionFeatures() {
  const dailyTasks = features.querySelector('.feature-column:nth-child(2) li:nth-child(2)');
  features.scrollLeft = mobileLayout.matches
    ? dailyTasks.offsetLeft - (features.clientWidth - dailyTasks.offsetWidth) / 2
    : 0;
}
// Position the strip when it enters view, once its cards have their final width.
const initialFeaturesLayout = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  positionFeatures();
  initialFeaturesLayout.disconnect();
}, { rootMargin: '80px' });
initialFeaturesLayout.observe(features);
mobileLayout.addEventListener('change', positionFeatures);

let swipeStart;
carousel.addEventListener('touchstart', event => {
  swipeStart = event.touches.length === 1 ? event.touches[0] : undefined;
}, { passive: true });
carousel.addEventListener('touchend', event => {
  if (!swipeStart) return;
  const dx = event.changedTouches[0].clientX - swipeStart.clientX;
  const dy = event.changedTouches[0].clientY - swipeStart.clientY;
  swipeStart = undefined;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) stepSlide(dx < 0 ? 1 : -1);
}, { passive: true });
carousel.addEventListener('touchcancel', () => { swipeStart = undefined; });

function updateHeaderTheme() {
  const headerMidpoint = header.offsetHeight / 2;
  header.classList.toggle('is-at-game', gameFooter.getBoundingClientRect().top < header.offsetHeight);
  const heroBottom = carousel.getBoundingClientRect().bottom;
  const history = brandHistory.getBoundingClientRect();
  const overHistory = history.top <= headerMidpoint && history.bottom > headerMidpoint;

  const globe = retailGlobe.getBoundingClientRect();
  // The globe reaches the centered logo at different points in the two crops.
  const globeEdge = globe.top + globe.height * (compactLayout.matches ? .34 : .199);
  const overDarkMap = retailMap.getBoundingClientRect().top <= headerMidpoint && headerMidpoint < globeEdge;
  header.classList.toggle('is-on-light', heroBottom <= headerMidpoint && !overHistory && !overDarkMap);
}

window.addEventListener('scroll', updateHeaderTheme, { passive: true });
window.addEventListener('resize', updateHeaderTheme);
updateHeaderTheme();
