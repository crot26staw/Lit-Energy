import videoUrl from './assets/history/ascent-mobile.mp4?url';

const clamp = value => Math.max(0, Math.min(1, value));

export function initBrandHistory(track) {
  const scene = track.querySelector('.brand-history');
  const video = scene.querySelector('video');
  const intro = scene.querySelector('.brand-history-intro');
  const opening = intro.querySelector('.brand-history-opening');
  const template = scene.querySelector('template');
  const copy = scene.querySelector('.brand-history-copy');
  const introTitle = copy.querySelector('h2');
  const ruler = scene.querySelector('.brand-history-ruler');
  const marks = [...ruler.children].reverse();
  const digits = [...scene.querySelectorAll('.brand-history-reading span')].slice(0, -1);
  const reading = scene.querySelector('.brand-history-counter .visually-hidden');
  const mobile = matchMedia('(max-width: 600px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let unmount;

  function mount() {
    const reduced = reducedMotion.matches;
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
    let lastAltitude = -1;
    let activeTitle = introTitle;
    scene.append(content);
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
      if (!video.hidden) {
        const bounds = intro.getBoundingClientRect();
        const travel = bounds.height - opening.offsetHeight;
        const time = clamp(-bounds.top / Math.max(1, travel)) * (video.duration - 1 / 48);
        if (!video.seeking && Math.abs(time - video.currentTime) > 1 / 48) video.currentTime = time;
      }

      let meters = 0;
      let climb = 0;
      let rulerOpacity = 1;
      let nextTitle = introTitle;
      let titleOpacity = 1;
      const viewportHeight = opening.getBoundingClientRect().height;
      // Hold the exact reading while a photo fills the screen.
      const hold = viewportHeight * 0.1;
      slides.forEach(({ layer, altitude, mark, title }) => {
        const bounds = layer.getBoundingClientRect();
        const distanceToCenter = bounds.top - viewportHeight / 2;
        if (distanceToCenter <= 0) nextTitle = title;
        if (!reduced) titleOpacity = Math.min(titleOpacity, Math.abs(distanceToCenter) / (viewportHeight * 0.12));
        const progress = clamp((viewportHeight - bounds.top - hold) / (bounds.height - 2 * hold));
        meters += (altitude - meters) * progress;
        const tick = 1 - mark.offsetTop / ruler.clientHeight;
        climb += (tick - climb) * progress;
        const targetOpacity = layer.hasAttribute('data-hide-ruler') ? 0 : 1;
        rulerOpacity += (targetOpacity - rulerOpacity) * progress;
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
      controller.abort();
      cancelAnimationFrame(frame);
      slides.forEach(({ layer, title }) => {
        layer.remove();
        title?.remove();
      });
      introTitle.hidden = false;
      copy.style.removeProperty('opacity');
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
      video.hidden = true;
      showAltitude(0);
      ruler.style.removeProperty('--climb');
      ruler.style.removeProperty('opacity');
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
