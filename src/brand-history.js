import videoUrl from './assets/history/ascent-mobile.mp4?url';

const clamp = value => Math.max(0, Math.min(1, value));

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
    strip.append(content);
    track.classList.add('is-scroll-story');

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

    function paint() {
      frame = 0;
      const viewportHeight = instruments.clientHeight;
      const sceneHeight = scene.getBoundingClientRect().height;
      const stripHeight = strip.getBoundingClientRect().height;
      const stripSize = `${stripHeight}px`;
      if (track.style.getPropertyValue('--history-strip-height') !== stripSize) {
        track.style.setProperty('--history-strip-height', stripSize);
      }
      const bounds = track.getBoundingClientRect();
      const sceneTravel = bounds.height - viewportHeight;
      const photoDistance = stripHeight - sceneHeight;
      const videoTravel = Math.max(0, sceneTravel - photoDistance);
      const scrolled = Math.max(0, -bounds.top);
      // Keep the frame in place without a viewport-attached layer that Safari tints.
      scene.style.transform = `translateY(${Math.min(scrolled, sceneTravel)}px)`;
      // Photos sit above the video. Move the strip down as the page scrolls down.
      const photoTravel = Math.min(photoDistance, Math.max(0, scrolled - videoTravel));
      strip.style.transform = `translateY(${photoTravel}px)`;

      if (!video.hidden && !video.seeking) {
        // Sync the clouds and instruments to the settled frame before the next seek.
        // The edit dissolves into the football field between 6.75 and 7.25 seconds.
        fieldProgress = clamp((video.currentTime - 6.75) / 0.5);
        const time = clamp(scrolled / Math.max(1, videoTravel)) * (video.duration - 1 / 48);
        if (Math.abs(time - video.currentTime) > 1 / 48) video.currentTime = time;
      }
      opening.style.setProperty('--field-progress', fieldProgress);

      let meters = Number(fieldMark.dataset.meters) * fieldProgress;
      let climb = (1 - fieldMark.offsetTop / ruler.clientHeight) * fieldProgress;
      let rulerOpacity = 1;
      let nextTitle = fieldProgress >= 0.5 ? fieldTitle : introTitle;
      let titleOpacity = Math.abs(1 - 2 * fieldProgress);
      // Hold the exact reading while a photo fills the screen.
      const hold = viewportHeight * 0.1;
      let entered = photoTravel - instruments.offsetTop;
      slides.forEach(({ layer, altitude, mark, title }) => {
        const distanceToCenter = viewportHeight / 2 - entered;
        if (distanceToCenter <= 0) nextTitle = title;
        if (!reduced) titleOpacity = Math.min(titleOpacity, Math.abs(distanceToCenter) / (viewportHeight * 0.12));
        const progress = clamp((entered - hold) / (viewportHeight - 2 * hold));
        meters += (altitude - meters) * progress;
        const tick = 1 - mark.offsetTop / ruler.clientHeight;
        climb += (tick - climb) * progress;
        const targetOpacity = layer.hasAttribute('data-hide-ruler') ? 0 : 1;
        rulerOpacity += (targetOpacity - rulerOpacity) * progress;
        entered -= layer.getBoundingClientRect().height;
      });
      if (activeTitle !== nextTitle) {
        if (activeTitle) activeTitle.hidden = true;
        if (nextTitle) nextTitle.hidden = false;
        activeTitle = nextTitle;
      }
      copy.style.opacity = titleOpacity;
      showAltitude(Math.round(meters));
      ruler.style.setProperty('--climb', climb);
      ruler.style.opacity = rulerOpacity;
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

    const layout = new ResizeObserver(schedulePaint);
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
    window.addEventListener('resize', schedulePaint, events);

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
      ruler.style.removeProperty('opacity');
      strip.style.removeProperty('transform');
      scene.style.removeProperty('transform');
      opening.style.removeProperty('--field-progress');
      track.style.removeProperty('--history-strip-height');
      track.classList.remove('is-scroll-story');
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
