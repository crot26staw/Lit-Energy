import videoUrl from './assets/history/ascent-mobile.mp4?url';

const clamp = value => Math.max(0, Math.min(1, value));
const frameDuration = 1 / 24;
// The can reveals the football field between frames 169 and 177 of the mobile edit.
const fieldRevealStart = 169 * frameDuration;
const fieldRevealEnd = 177 * frameDuration;

export function initBrandHistory(track) {
  const scene = track.querySelector('.brand-history');
  const instruments = scene.querySelector('.brand-history-instruments');
  const video = scene.querySelector('video');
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
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const nativeTimeline = CSS.supports('view-timeline', '--history block')
    && CSS.supports('animation-timeline', '--history')
    && CSS.supports('animation-range', 'contain 0px contain 1px');
  let unmount;

  function mount() {
    const reduced = reducedMotion.matches;
    if (reduced) poster.alt = 'Футбольное поле с игроками в небе';
    const controller = new AbortController();
    const events = { signal: controller.signal };
    const content = template.content.cloneNode(true);
    const slides = [...content.children].map(layer => {
      const altitude = Number(layer.dataset.meters);
      const mark = marks.findLast(mark => Number(mark.dataset.meters) <= altitude);
      const title = layer.querySelector('h2');
      if (title) {
        title.hidden = true;
        copy.append(title);
      }
      return { layer, altitude, mark, title };
    });
    let frame = 0;
    let fieldProgress = reduced ? 1 : 0;
    let lastAltitude = -1;
    let activeTitle = introTitle;
    let needsMeasure = true;
    let viewportHeight, topInset, photoDistance, videoTravel, fieldTick;
    strip.append(content);
    track.classList.add('is-scroll-story');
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
      // Safari's layout viewport can exclude both system bars, even at 100lvh.
      // Use the screen bounds only for a full-width phone window.
      if (screen.width === document.documentElement.clientWidth) {
        track.style.setProperty('--history-screen-height', `${screen.height}px`);
      } else {
        track.style.removeProperty('--history-screen-height');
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
      videoTravel = Math.max(0, track.getBoundingClientRect().height - sceneHeight - photoDistance);
      const rulerHeight = ruler.clientHeight;
      fieldTick = 1 - fieldMark.offsetTop / rulerHeight;
      for (const slide of slides) {
        slide.height = slide.layer.getBoundingClientRect().height;
        slide.tick = 1 - slide.mark.offsetTop / rulerHeight;
      }
    }

    function paint() {
      frame = 0;
      if (needsMeasure) {
        measure();
        needsMeasure = false;
      }
      const scrolled = Math.max(0, -track.getBoundingClientRect().top - topInset);
      const photoTravel = Math.min(photoDistance, Math.max(0, scrolled - videoTravel));
      if (!nativeTimeline) strip.style.transform = `translateY(${photoTravel}px)`;

      if (!video.hidden && !video.seeking) {
        // Sync the clouds and instruments to the settled frame before the next seek.
        fieldProgress = clamp((video.currentTime - fieldRevealStart) / (fieldRevealEnd - fieldRevealStart));
        const time = clamp(scrolled / Math.max(1, videoTravel)) * (video.duration - frameDuration / 2);
        if (Math.abs(time - video.currentTime) > frameDuration / 2) video.currentTime = time;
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

    function loadVideo() {
      video.addEventListener('loadeddata', () => {
        video.hidden = false;
        schedulePaint();
      }, events);
      video.addEventListener('seeked', schedulePaint, events);
      video.preload = 'auto';
      video.src = videoUrl;
      video.load();
    }

    const layout = new ResizeObserver(() => {
      needsMeasure = true;
      schedulePaint();
    });
    paint();
    layout.observe(strip);
    layout.observe(instruments);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        if (!reduced && !video.hasAttribute('src')) loadVideo();
        window.addEventListener('scroll', schedulePaint, { ...events, passive: true });
      } else {
        window.removeEventListener('scroll', schedulePaint);
      }
      schedulePaint();
    }, { rootMargin: '100% 0px' });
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
      poster.alt = openingAlt;
      copy.style.removeProperty('opacity');
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
      video.hidden = true;
      showAltitude(0);
      ruler.style.removeProperty('--climb');
      strip.style.removeProperty('transform');
      opening.style.removeProperty('--field-progress');
      track.style.removeProperty('--history-strip-height');
      track.style.removeProperty('--history-screen-height');
      track.classList.remove('is-scroll-story', 'has-scroll-timeline');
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
