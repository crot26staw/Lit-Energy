import './heading-fill.css';

// Each run keeps its original type and line wrapping. All runs in a heading
// share one reading position, including the hover copy of a linked heading.
const headings = Array.from(document.querySelectorAll('[data-heading-fill]'), element => {
  let length = 0;
  for (const run of element.querySelectorAll('.fill-text')) {
    const characters = run.textContent.trim().length;
    run.style.setProperty('--run-start', length);
    run.style.setProperty('--run-length', characters);
    length += characters;
  }
  return { element, length };
});

const motion = matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)');
let frame = 0;

function paint() {
  frame = 0;
  const viewport = document.documentElement.clientHeight;
  const progress = headings.map(({ element }) => {
    const { top, height } = element.getBoundingClientRect();
    // Fill from the top of the heading crossing 92vh to its bottom crossing 12vh.
    return Math.max(0, Math.min(1, (viewport * .92 - top) / (viewport * .80 + height)));
  });
  headings.forEach(({ element, length }, i) => {
    const value = progress[i];
    const state = value === 0 ? 'waiting' : value === 1 ? 'done' : 'filling';
    if (element.dataset.fillState !== state) element.dataset.fillState = state;
    // Let the three-character turquoise band clear the last letter.
    if (state === 'filling') element.style.setProperty('--fill-position', (value * (length + 3)).toFixed(3));
  });
}

function schedulePaint() {
  if (!frame && motion.matches) frame = requestAnimationFrame(paint);
}

const layout = new ResizeObserver(schedulePaint);
function updateMotion() {
  if (motion.matches) {
    paint();
    layout.observe(document.body);
    window.addEventListener('scroll', schedulePaint, { passive: true });
    window.addEventListener('resize', schedulePaint);
  } else {
    cancelAnimationFrame(frame);
    frame = 0;
    layout.disconnect();
    window.removeEventListener('scroll', schedulePaint);
    window.removeEventListener('resize', schedulePaint);
  }
}

motion.addEventListener('change', updateMotion);
updateMotion();
