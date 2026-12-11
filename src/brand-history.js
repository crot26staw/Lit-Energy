import { createAscentFrames } from './ascent-frames.js';

const clamp = value => Math.max(0, Math.min(1, value));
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
  const nativeTimeline = CSS.supports('view-timeline', '--history block')
    && CSS.supports('animation-timeline', '--history')
    && CSS.supports('animation-range', 'contain 0px contain 1px');
  let unmount;

  function mount() {
    const narrow = mobile.matches;
    const fieldPoster = opening.querySelector(narrow ? '[data-field-poster="mobile"]' : '[data-field-poster="wide"]');
    const fieldPosterMedia = fieldPoster.media;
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
    track.classList.toggle('has-scroll-timeline', nativeTimeline);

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
      const photoTravel = Math.min(photoDistance, Math.max(0, scrolled - videoTravel));
      if (!narrow) {
        const pinned = trackTop <= 1 && scrolled <= videoTravel + photoDistance + 1;
        pinnedVideoProgress = pinned ? clamp(scrolled / Math.max(1, videoTravel)) : null;
        pinnedPhotoProgress = photoTravel / Math.max(1, photoDistance);
      }
      if (!nativeTimeline) strip.style.transform = `translateY(${photoTravel}px)`;

      if (film && nearby) {
        const target = clamp(scrolled / Math.max(1, videoTravel)) * film.lastFrame;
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
        const media = useFieldPoster ? 'all' : fieldPosterMedia;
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
      track.classList.remove('is-scroll-story', 'has-scroll-timeline', 'has-still-opening');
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
