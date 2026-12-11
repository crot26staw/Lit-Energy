import { createAscentFrames, lastAscentFrame } from './ascent-frames.js';

const clamp = value => Math.max(0, Math.min(1, value));
// The can reveals the football field between frames 169 and 177 of the mobile edit.
const fieldRevealStart = 169;
const fieldRevealEnd = 177;
const catchUpTimeMs = 80;
const maxFramesPerMs = 4 * 24 / 1000;

export function initBrandHistory(track) {
  const scene = track.querySelector('.brand-history');
  const anchor = scene.parentElement;
  const instruments = scene.querySelector('.brand-history-instruments');
  const canvas = scene.querySelector('canvas');
  const strip = scene.querySelector('.brand-history-strip');
  const opening = strip.querySelector('.brand-history-opening');
  const poster = opening.querySelector('img');
  const openingAlt = poster.alt;
  const fieldPoster = opening.querySelector('[data-field-poster]');
  const fieldPosterMedia = fieldPoster.media;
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
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const nativePin = CSS.supports('position-anchor', '--history-pin') && CSS.supports('top', 'anchor(top)');
  const nativePhotos = CSS.supports('view-timeline', '--history block')
    && CSS.supports('view-timeline-inset', '0px')
    && CSS.supports('animation-timeline', '--history')
    && CSS.supports('animation-range', 'contain 0px contain 1px');
  let unmount;

  function mount() {
    const controller = new AbortController();
    const events = { signal: controller.signal };
    let frame = 0;
    const film = reducedMotion.matches ? null : createAscentFrames(canvas, schedulePaint, controller.signal);
    const reduced = !film;
    if (reduced) {
      fieldPoster.media = mobile.media;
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
    let fieldProgress = reduced ? 1 : 0;
    let lastAltitude = -1;
    let activeTitle = introTitle;
    let needsMeasure = true;
    let viewportHeight, topInset, photoDistance, videoTravel, fieldTick;
    strip.append(content);
    track.classList.add('is-scroll-story');
    track.classList.toggle('has-still-opening', reduced);
    track.classList.toggle('has-native-pin', nativePin);
    track.classList.toggle('has-scroll-timeline', nativePhotos);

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
      const screenHeight = screen.width === document.documentElement.clientWidth ? `${screen.height}px` : '';
      if (track.style.getPropertyValue('--history-screen-height') !== screenHeight) {
        track.style.setProperty('--history-screen-height', screenHeight);
      }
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

    function paint() {
      const now = performance.now();
      frame = 0;
      if (needsMeasure) {
        measure();
        needsMeasure = false;
      }
      const trackTop = track.getBoundingClientRect().top;
      const scrolled = Math.max(0, -trackTop);
      const photoTravel = Math.min(photoDistance, Math.max(0, scrolled - videoTravel));
      if (!nativePhotos) strip.style.transform = `translateY(${photoTravel}px)`;

      if (film && nearby) {
        const target = clamp(scrolled / Math.max(1, videoTravel)) * lastAscentFrame;
        let nextPosition = target;
        if (position !== null && trackTop < viewportHeight && photoTravel < viewportHeight + topInset) {
          // A swipe sets a destination. Finish the movement between scroll events
          // using elapsed time so a 120 Hz screen moves at the same speed as 60 Hz.
          const elapsed = Math.min(32, now - lastPaint);
          const gap = target - position;
          const step = Math.min(Math.abs(gap) * (1 - Math.exp(-elapsed / catchUpTimeMs)), elapsed * maxFramesPerMs);
          if (Math.abs(gap) >= 0.5) nextPosition = position + Math.sign(gap) * step;
        }
        lastPaint = now;
        const requested = Math.round(nextPosition);
        const { shown, waiting } = film.draw(requested);
        const useFieldPoster = requested >= fieldRevealEnd && shown < fieldRevealStart;
        const media = useFieldPoster ? mobile.media : fieldPosterMedia;
        if (fieldPoster.media !== media) fieldPoster.media = media;
        const usePoster = shown === 0 || useFieldPoster;
        if (canvas.hidden !== usePoster) canvas.hidden = usePoster;
        fieldProgress = useFieldPoster ? 1 : clamp((shown - fieldRevealStart) / (fieldRevealEnd - fieldRevealStart));
        if (!waiting) {
          position = nextPosition;
          if (position !== target) schedulePaint();
        }
      }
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

    function onScroll() {
      if (nativePhotos) return schedulePaint();
      cancelAnimationFrame(frame);
      paint();
    }

    const layout = new ResizeObserver(() => {
      needsMeasure = true;
      schedulePaint();
    });
    paint();
    layout.observe(strip);
    layout.observe(instruments);
    const observer = new IntersectionObserver(entries => {
      nearby = entries[entries.length - 1].isIntersecting;
      if (nearby) {
        for (const { image } of slides) {
          if (image.loading === 'eager') continue;
          image.loading = 'eager';
          image.decode().catch(() => {});
        }
        window.addEventListener('scroll', onScroll, { ...events, passive: true });
      } else {
        film?.suspend();
        position = null;
        window.removeEventListener('scroll', onScroll);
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
      track.style.removeProperty('--history-screen-height');
      track.classList.remove('is-scroll-story', 'has-native-pin', 'has-scroll-timeline', 'has-still-opening');
    };
  }

  function updateLayout() {
    unmount?.();
    unmount = mobile.matches ? mount() : undefined;
  }
  mobile.addEventListener('change', updateLayout);
  reducedMotion.addEventListener('change', updateLayout);
  updateLayout();
}
