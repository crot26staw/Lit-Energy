import videoUrl from './assets/history/ascent-mobile.mp4?url';

const clamp = value => Math.max(0, Math.min(1, value));

export function initBrandHistory(track) {
  const scene = track.querySelector('.brand-history');
  const video = scene.querySelector('video');
  const introTitle = scene.querySelector('#brand-history-title');
  const template = scene.querySelector('template');
  const ruler = scene.querySelector('.brand-history-ruler');
  const marks = [...ruler.children].reverse();
  const digits = [...scene.querySelectorAll('.brand-history-reading span')].slice(0, -1);
  const reading = scene.querySelector('.brand-history-counter .visually-hidden');
  const mobile = matchMedia('(max-width: 600px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let unmount;

  function mount() {
    const reduced = reducedMotion.matches;
    const videoSteps = reduced ? 0.6 : 2.5;
    // One step is one viewport of scrolling. Each photo fades in, then holds.
    const steps = videoSteps + template.content.childElementCount;
    const controller = new AbortController();
    const events = { signal: controller.signal };
    let slides = [];
    let frame = 0;
    let lastAltitude = -1;
    track.style.setProperty('--history-steps', steps);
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
      const rect = track.getBoundingClientRect();
      const position = steps * clamp(-rect.top / (rect.height - scene.offsetHeight));
      if (!video.hidden) {
        const time = clamp(position / videoSteps) * (video.duration - 1 / 48);
        if (!video.seeking && Math.abs(time - video.currentTime) > 1 / 48) video.currentTime = time;
      }

      let meters = 0;
      let climb = 0;
      let previousTitle = introTitle;
      introTitle.style.opacity = 1;
      slides.forEach(({ layer, image, title, mark }, i) => {
        const progress = clamp((position - videoSteps - i) / 0.55);
        const opacity = reduced ? Number(progress >= 0.5) : progress * progress * (3 - 2 * progress);
        if (!opacity || !image.complete || !image.naturalWidth) {
          layer.style.opacity = 0;
          return;
        }
        layer.style.opacity = opacity;
        previousTitle.style.opacity = clamp(1 - 2 * opacity);
        title.style.opacity = clamp(2 * opacity - 1);
        previousTitle = title;
        meters += (Number(mark.dataset.meters) - meters) * opacity;
        const tick = i === 0 ? 0 : 1 - mark.offsetTop / ruler.clientHeight;
        climb += (tick - climb) * opacity;
      });
      showAltitude(Math.round(meters));
      ruler.style.setProperty('--climb', climb);
    }

    function schedulePaint() {
      if (!frame) frame = requestAnimationFrame(paint);
    }

    function loadMedia() {
      const content = template.content.cloneNode(true);
      slides = [...content.children].map(layer => {
        const image = layer.querySelector('img');
        image.addEventListener('load', schedulePaint, events);
        const title = layer.querySelector('.brand-history-title');
        const mark = marks.find(mark => mark.dataset.meters === layer.dataset.meters);
        return { layer, image, title, mark };
      });
      scene.append(content);
      if (reduced) return;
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
        if (!slides.length) loadMedia();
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
      slides.forEach(({ layer }) => layer.remove());
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
      video.hidden = true;
      introTitle.style.removeProperty('opacity');
      showAltitude(0);
      ruler.style.removeProperty('--climb');
      track.style.removeProperty('--history-steps');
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
