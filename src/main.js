import './styles.css';
import './inner-page.css';
import './homepage-sections.css';
import './home-responsive.css';
import './hero-mobile.css';
import { initBrandHistory } from './brand-history.js';
import './section-carousels.js';
import './footer-game.js';
import './site-menu.js';
import './heading-fill.js';
import './text-roll.js';
import './retail-networks.js';

const header = document.querySelector('[data-header]');
const carousel = document.querySelector('[data-carousel]');
const slideTrack = carousel.querySelector('.hero-slides');
const brandHistory = document.getElementById('brand-history');
initBrandHistory(brandHistory);
const retailMap = document.getElementById('retail-map');
const retailGlobe = retailMap.querySelector('.retail-globe');
const gameFooter = document.getElementById('footer-game');
const allSlides = [...carousel.querySelectorAll('[data-slide]')];
const mobileBanners = window.matchMedia('(max-width: 600px)');
const availableSlides = () => allSlides.filter(slide => mobileBanners.matches || !slide.hasAttribute('data-mobile-only'));
let slides = availableSlides();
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
const compactLayout = window.matchMedia('(max-width: 1023px)');
let currentSlide = 0;
slides.forEach((slide, index) => {
  slide.hidden = index !== currentSlide;
  if (slide.hidden) indicators[index].removeAttribute('aria-current');
  else indicators[index].setAttribute('aria-current', 'true');
});
indicators[currentSlide].append(progressFill);
let finishTransition;
let carouselVisible = false;
let mouseStart;

function prepareSlide(index, priority) {
  const slide = slides[(index + slides.length) % slides.length];
  for (const image of slide.querySelectorAll('img[loading]')) {
    if (image.complete && image.naturalWidth) continue;
    if (image.classList.contains('hero-background') && !image.classList.contains('is-loading')) {
      image.classList.add('is-loading');
      image.addEventListener('load', () => image.classList.remove('is-loading'), { once: true });
    }
    image.fetchPriority = priority;
    image.loading = 'eager';
  }
}

function preloadNeighbors() {
  prepareSlide(currentSlide + 1, 'low');
  prepareSlide(currentSlide - 1, 'low');
}

function canAutoplay() {
  return carouselVisible && !mouseStart && !document.hidden && !reducedMotion.matches && !carousel.querySelector(':focus-visible');
}

autoplayProgress.onfinish = () => {
  if (canAutoplay()) showSlide(currentSlide + 1, true);
};

function scheduleAutoplay() {
  autoplayProgress.cancel();
  if (canAutoplay()) autoplayProgress.play();
}

mobileBanners.addEventListener('change', () => {
  finishTransition?.();
  slides = availableSlides();
  if (currentSlide >= slides.length) {
    allSlides[currentSlide].hidden = true;
    indicators[currentSlide].removeAttribute('aria-current');
    currentSlide = 0;
    slides[0].hidden = false;
    indicators[0].setAttribute('aria-current', 'true');
    indicators[0].append(progressFill);
    status.textContent = '';
  }
  if (carouselVisible) preloadNeighbors();
  scheduleAutoplay();
});

function showSlide(index, automatic = false) {
  const nextSlide = (index + slides.length) % slides.length;
  if (nextSlide === currentSlide) {
    scheduleAutoplay();
    return;
  }

  const direction = index > currentSlide ? 1 : -1;
  const incoming = slides[nextSlide];
  finishTransition?.();
  prepareSlide(nextSlide, 'high');
  const outgoing = slides[currentSlide];
  indicators[currentSlide].removeAttribute('aria-current');
  currentSlide = nextSlide;
  incoming.hidden = false;
  indicators[currentSlide].setAttribute('aria-current', 'true');
  indicators[currentSlide].append(progressFill);
  if (!automatic) {
    status.textContent = `Слайд ${currentSlide + 1} из ${slides.length}. ${incoming.getAttribute('aria-label')}`;
  }
  preloadNeighbors();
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
  ], { duration: automatic ? 380 : 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });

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
  if (carouselVisible) {
    prepareSlide(currentSlide, 'high');
    preloadNeighbors();
  }
  scheduleAutoplay();
}).observe(carousel);

function stepSlide(direction) {
  showSlide(currentSlide + direction);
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

const appSection = document.getElementById('app');
const appPhone = appSection.querySelector('.app-phone');
const features = appSection.querySelector('.app-features');
const featureCards = [...features.querySelectorAll('.feature-card')];
const mobileFeatures = window.matchMedia('(max-width: 600px)');
const featureRevealStart = 2 / 3;
const featureRevealEnd = 4 / 3;
let appFrame = 0;

function paintAppSection() {
  appFrame = 0;
  const viewportHeight = document.documentElement.clientHeight;
  const section = appSection.getBoundingClientRect();
  const sectionProgress = Math.max(0, Math.min(1, (viewportHeight - section.top) / (viewportHeight + section.height)));
  const strip = features.getBoundingClientRect();
  const opacity = featureCards.map(element => {
    const card = element.getBoundingClientRect();
    const travel = (viewportHeight - card.top) / Math.min(card.height, viewportHeight);
    const progress = Math.max(0, Math.min(1, (travel - featureRevealStart) / (featureRevealEnd - featureRevealStart)));
    const vertical = progress * progress * (3 - 2 * progress);
    if (mobileFeatures.matches) return vertical;
    const visibleWidth = Math.max(0, Math.min(card.right, strip.right) - Math.max(card.left, strip.left));
    return vertical * visibleWidth / card.width;
  });
  appPhone.style.setProperty('--app-scroll-progress', sectionProgress);
  featureCards.forEach((card, i) => card.style.setProperty('--feature-opacity', opacity[i]));
}

function scheduleAppPaint() {
  if (!appFrame && !reducedMotion.matches) appFrame = requestAnimationFrame(paintAppSection);
}

new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) window.addEventListener('scroll', scheduleAppPaint, { passive: true });
  else window.removeEventListener('scroll', scheduleAppPaint);
  scheduleAppPaint();
}).observe(appSection);
features.addEventListener('scroll', scheduleAppPaint, { passive: true });
window.addEventListener('resize', scheduleAppPaint);
const appLayout = new ResizeObserver(scheduleAppPaint);
appLayout.observe(appSection);
appLayout.observe(features);
reducedMotion.addEventListener('change', scheduleAppPaint);

mobileFeatures.addEventListener('change', () => {
  features.scrollLeft = 0;
});

function swipeDirection(start, end, threshold) {
  const dx = end.clientX - start.clientX;
  const dy = end.clientY - start.clientY;
  if (Math.abs(dx) <= threshold || Math.abs(dx) <= Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}

let ignoreDragClick = false;
slideTrack.addEventListener('pointerdown', event => {
  ignoreDragClick = false;
  if (event.pointerType !== 'mouse' || event.button !== 0) return;
  mouseStart = event;
  // Keep ordinary link clicks native. Capture on the persistent track once a drag wins.
  if (!event.target.closest('a')) slideTrack.setPointerCapture(event.pointerId);
  scheduleAutoplay();
});
slideTrack.addEventListener('dragstart', event => {
  if (mouseStart) event.preventDefault();
});
function advanceMouseDrag(event) {
  if (ignoreDragClick) return;
  const direction = swipeDirection(mouseStart, event, 24);
  if (!direction) return;
  ignoreDragClick = true;
  if (event.buttons & 1) slideTrack.setPointerCapture(event.pointerId);
  stepSlide(direction);
}
window.addEventListener('pointermove', event => {
  if (event.pointerId !== mouseStart?.pointerId) return;
  if (event.buttons & 1) advanceMouseDrag(event);
  else endMouseDrag();
});
window.addEventListener('pointerup', event => {
  if (event.pointerId !== mouseStart?.pointerId) return;
  advanceMouseDrag(event);
  endMouseDrag();
});
slideTrack.addEventListener('click', event => {
  if (ignoreDragClick && event.detail > 0) event.preventDefault();
});
function endMouseDrag() {
  if (!mouseStart) return;
  mouseStart = undefined;
  scheduleAutoplay();
}
function cancelPointer(event) {
  if (event.pointerId === mouseStart?.pointerId) endMouseDrag();
}
slideTrack.addEventListener('lostpointercapture', cancelPointer);
window.addEventListener('pointercancel', cancelPointer);
window.addEventListener('blur', endMouseDrag);

let swipeStart;
carousel.addEventListener('touchstart', event => {
  swipeStart = event.touches.length === 1 ? event.touches[0] : undefined;
}, { passive: true });
carousel.addEventListener('touchend', event => {
  if (!swipeStart) return;
  const direction = swipeDirection(swipeStart, event.changedTouches[0], 45);
  swipeStart = undefined;
  if (direction) stepSlide(direction);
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
  const globeEdge = globe.top + globe.height * (compactLayout.matches ? .34 : .065);
  const overDarkMap = retailMap.getBoundingClientRect().top <= headerMidpoint && headerMidpoint < globeEdge;
  header.classList.toggle('is-on-light', heroBottom <= headerMidpoint && !overHistory && !overDarkMap);
}

window.addEventListener('scroll', updateHeaderTheme, { passive: true });
window.addEventListener('resize', updateHeaderTheme);
updateHeaderTheme();
