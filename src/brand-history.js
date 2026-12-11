import { createAscentFrames } from './ascent-frames.js';

const clamp = value => Math.max(0, Math.min(1, value));
const catchUpTimeMs = 80;
const maxFramesPerMs = 4 * 24 / 1000;

function advanceStory(position, target, elapsed, videoTravel, lastFrame) {
  const gap = target - position;
  const easedStep = Math.abs(gap) * (1 - Math.exp(-elapsed / catchUpTimeMs));
  const inFilm = position < videoTravel || (position === videoTravel && gap < 0);
  const filmSpeed = target > videoTravel ? maxFramesPerMs * 2 : maxFramesPerMs;
  const limit = inFilm ? elapsed * filmSpeed * videoTravel / lastFrame : Infinity;
  const next = Math.abs(gap) <= 1 ? target : position + Math.sign(gap) * Math.min(easedStep, limit);
  // Present the full field when crossing the join in either direction.
  if ((position < videoTravel && next > videoTravel) || (position > videoTravel && next < videoTravel)) return videoTravel;
  return next;
}

export function initBrandHistory(track) {
  const scene = track.querySelector('.brand-history');
  const anchor = scene.parentElement;
  const instruments = scene.querySelector('.brand-history-instruments');
  const canvas = scene.querySelector('canvas');
  const strip = scene.querySelector('.brand-history-strip');
  const opening = strip.querySelector('.brand-history-opening');
  const poster = opening.querySelector('img');
  const openingAlt = poster.alt;
  const template = scene.querySelector('template');
  const copy = scene.querySelector('.brand-history-copy');
  const introTitle = copy.querySelector('#brand-history-title');
  const fieldTitle = copy.querySelector('[data-field-title]');
  const ruler = scene.querySelector('.brand-history-ruler');
  const fieldMark = ruler.querySelector('[data-meters="2000"]');
  const marks = [...ruler.children].reverse();
  const digits = [...scene.querySelectorAll('.brand-history-reading span')].slice(0, -1);
  const reading = scene.querySelector('.brand-history-counter .visually-hidden');
  const mobile = matchMedia('(max-width: 600px)');
  const portrait = matchMedia('(orientation: portrait)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let unmount;

  function mount() {
    const narrow = mobile.matches;
    const fieldPoster = opening.querySelector(narrow ? '[data-field-poster="mobile"]' : '[data-field-poster="wide"]');
    const fieldPosterMedia = fieldPoster.media;
    const fieldPosterUrl = new URL(fieldPoster.srcset, document.baseURI).href;
    // The camera clears the can later in the landscape edit.
    const fieldRevealStart = narrow ? 169 : 172;
    const fieldRevealEnd = narrow ? 177 : 184;
    const controller = new AbortController();
    const events = { signal: controller.signal };
    let frame = 0;
    const film = reducedMotion.matches ? null : createAscentFrames(canvas, narrow, schedulePaint, controller.signal);
    const reduced = !film;
    if (reduced) {
      fieldPoster.media = 'all';
      poster.alt = 'Футбольное поле с игроками в небе';
    }
    const content = template.content.cloneNode(true);
    const slides = [...content.children].map(layer => {
      const altitude = Number(layer.dataset.meters);
      const mark = marks.findLast(mark => Number(mark.dataset.meters) <= altitude);
      const title = layer.querySelector('h2');
      if (title) {
        title.hidden = true;
        copy.append(title);
      }
      return { layer, altitude, mark, title, image: layer.querySelector('img') };
    });
    let nearby = false;
    let position = null;
    let lastPaint = 0;
    let wasPortrait = portrait.matches;
    let pinnedVideoProgress = null;
    let pinnedPhotoProgress = 0;
    let fieldProgress = reduced ? 1 : 0;
    let lastAltitude = -1;
    let activeTitle = introTitle;
    let needsMeasure = true;
    let viewportHeight, topInset, photoDistance, videoTravel, fieldTick;
    strip.append(content);
    track.classList.add('is-scroll-story');
    track.classList.toggle('has-still-opening', reduced);

    function showAltitude(meters) {
      if (meters === lastAltitude) return;
      lastAltitude = meters;
      const value = String(meters).padStart(digits.length, '0');
      digits.forEach((digit, i) => {
        digit.textContent = value[i];
        digit.classList.toggle('is-significant', Number(value.slice(0, i + 1)) > 0);
      });
      reading.textContent = `Высота в метрах — ${meters}`;
      marks.forEach(mark => mark.classList.toggle('is-reached', meters >= Number(mark.dataset.meters)));
    }

    function measure() {
      viewportHeight = instruments.getBoundingClientRect().height;
      topInset = instruments.offsetTop;
      const stripHeight = strip.getBoundingClientRect().height;
      const stripSize = `${stripHeight}px`;
      if (track.style.getPropertyValue('--history-strip-height') !== stripSize) {
        track.style.setProperty('--history-strip-height', stripSize);
      }
      const sceneHeight = scene.getBoundingClientRect().height;
      photoDistance = stripHeight - sceneHeight;
      videoTravel = Math.max(0, track.getBoundingClientRect().height - anchor.getBoundingClientRect().height - photoDistance);
      const rulerHeight = ruler.clientHeight;
      fieldTick = 1 - fieldMark.offsetTop / rulerHeight;
      for (const slide of slides) {
        slide.height = slide.layer.getBoundingClientRect().height;
        slide.tick = 1 - slide.mark.offsetTop / rulerHeight;
      }
    }

    function drawFilm(distance) {
      const requested = Math.round(clamp(distance / Math.max(1, videoTravel)) * film.lastFrame);
      const { shown, waiting } = film.draw(requested);
      const useFieldPoster = requested === film.lastFrame && !waiting && shown !== requested;
      const media = useFieldPoster ? 'all' : fieldPosterMedia;
      if (fieldPoster.media !== media) fieldPoster.media = media;
      const posterReady = useFieldPoster && poster.currentSrc === fieldPosterUrl && poster.naturalWidth > 0;
      const usePoster = shown === 0 || posterReady;
      if (canvas.hidden !== usePoster) canvas.hidden = usePoster;
      fieldProgress = posterReady ? 1 : clamp((shown - fieldRevealStart) / (fieldRevealEnd - fieldRevealStart));
      return { waiting, fieldReady: shown === film.lastFrame || posterReady };
    }

    function paint(now = performance.now()) {
      frame = 0;
      const rotated = !narrow && wasPortrait !== portrait.matches;
      wasPortrait = portrait.matches;
      if (needsMeasure || rotated) {
        measure();
        needsMeasure = false;
      }
      let trackTop = track.getBoundingClientRect().top;
      // Rotating a tablet also reflows every section above this one.
      if (rotated && pinnedVideoProgress !== null) {
        const distance = pinnedVideoProgress * videoTravel + pinnedPhotoProgress * photoDistance;
        window.scrollBy({ top: trackTop + distance, behavior: 'instant' });
        trackTop = track.getBoundingClientRect().top;
      }
      const scrolled = Math.max(0, -trackTop);
      const target = Math.min(scrolled, videoTravel + photoDistance);
      if (!narrow) {
        const pinned = trackTop <= 1 && scrolled <= videoTravel + photoDistance + 1;
        pinnedVideoProgress = pinned ? clamp(scrolled / Math.max(1, videoTravel)) : null;
        pinnedPhotoProgress = Math.max(0, target - videoTravel) / Math.max(1, photoDistance);
      }
      let next = target;
      let waitingForMedia = false;
      let fieldReady = reduced;
      if (film && nearby) {
        if (position !== null && !rotated && trackTop < viewportHeight && scrolled < videoTravel + photoDistance + viewportHeight) {
          const elapsed = Math.max(0, Math.min(32, now - lastPaint));
          next = advanceStory(position, target, elapsed, videoTravel, film.lastFrame);
        }
        const filmState = drawFilm(next);
        fieldReady = filmState.fieldReady;
        if (next < videoTravel && filmState.waiting && position !== null) {
          next = position;
          waitingForMedia = true;
        }
      }
      if (next >= videoTravel && next < videoTravel + slides[0].height && !fieldReady) {
        next = Math.min(position ?? videoTravel, videoTravel);
        waitingForMedia = true;
      }
      let photoTravel = Math.max(0, next - videoTravel);
      let slideStart = 0;
      for (const { height, image, layer } of slides) {
        if (photoTravel > slideStart && !image.complete && !layer.style.backgroundImage) {
          photoTravel = slideStart;
          next = videoTravel + photoTravel;
          waitingForMedia = true;
          break;
        }
        slideStart += height;
      }
      strip.style.transform = `translateY(${photoTravel}px)`;
      position = nearby ? next : null;
      if (!waitingForMedia) lastPaint = now;
      if (nearby && next !== target && !waitingForMedia) schedulePaint();
      opening.style.setProperty('--field-progress', fieldProgress);

      let meters = Number(fieldMark.dataset.meters) * fieldProgress;
      let climb = fieldTick * fieldProgress;
      let nextTitle = fieldProgress >= 0.5 ? fieldTitle : introTitle;
      let titleOpacity = Math.abs(1 - 2 * fieldProgress);
      // Hold the exact reading while a photo fills the screen.
      const hold = viewportHeight * 0.1;
      let entered = photoTravel - topInset;
      slides.forEach(({ altitude, height, tick, title }) => {
        const distanceToCenter = viewportHeight / 2 - entered;
        if (distanceToCenter <= 0) nextTitle = title;
        if (!reduced) titleOpacity = Math.min(titleOpacity, Math.abs(distanceToCenter) / (viewportHeight * 0.12));
        const progress = clamp((entered - hold) / (viewportHeight - 2 * hold));
        meters += (altitude - meters) * progress;
        climb += (tick - climb) * progress;
        entered -= height;
      });
      if (activeTitle !== nextTitle) {
        if (activeTitle) activeTitle.hidden = true;
        if (nextTitle) nextTitle.hidden = false;
        activeTitle = nextTitle;
      }
      copy.style.opacity = titleOpacity;
      showAltitude(Math.round(meters));
      ruler.style.setProperty('--climb', climb);
    }

    function schedulePaint() {
      if (!frame) frame = requestAnimationFrame(paint);
    }

    const layout = new ResizeObserver(() => {
      needsMeasure = true;
      schedulePaint();
    });
    paint();
    layout.observe(strip);
    layout.observe(instruments);
    poster.addEventListener('load', schedulePaint, events);
    for (const { image, layer } of slides) {
      image.addEventListener('load', () => {
        // Keep the previous composition visible while <picture> changes source on rotation.
        layer.style.backgroundImage = `url("${image.currentSrc}")`;
        schedulePaint();
      }, events);
      image.addEventListener('error', schedulePaint, events);
    }
    const observer = new IntersectionObserver(entries => {
      nearby = entries[entries.length - 1].isIntersecting;
      if (nearby) {
        for (const { image } of slides) {
          if (image.loading === 'eager') continue;
          image.loading = 'eager';
          image.decode().catch(() => {});
        }
        window.addEventListener('scroll', schedulePaint, { ...events, passive: true });
      } else {
        film?.suspend();
        position = null;
        window.removeEventListener('scroll', schedulePaint);
      }
      schedulePaint();
    }, { rootMargin: '1600px 0px' });
    observer.observe(track);
    window.addEventListener('resize', () => {
      needsMeasure = true;
      schedulePaint();
    }, events);

    return () => {
      observer.disconnect();
      layout.disconnect();
      controller.abort();
      cancelAnimationFrame(frame);
      slides.forEach(({ layer, title }) => {
        layer.remove();
        title?.remove();
      });
      introTitle.hidden = false;
      fieldTitle.hidden = true;
      fieldPoster.media = fieldPosterMedia;
      poster.alt = openingAlt;
      copy.style.removeProperty('opacity');
      showAltitude(0);
      ruler.style.removeProperty('--climb');
      strip.style.removeProperty('transform');
      opening.style.removeProperty('--field-progress');
      track.style.removeProperty('--history-strip-height');
      track.classList.remove('is-scroll-story', 'has-still-opening');
    };
  }

  function updateLayout() {
    unmount?.();
    unmount = mount();
  }
  mobile.addEventListener('change', updateLayout);
  reducedMotion.addEventListener('change', updateLayout);
  updateLayout();
}
