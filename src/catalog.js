import './inner-page.js';
import './catalog.css';
import './retail-networks.js';
import { createSlideTransition } from './slide-transition.js';

const hero = document.querySelector('.catalog-hero');
const picker = hero.querySelector('.catalog-picker');
const list = picker.querySelector('.catalog-picker-list');
const buttons = [...list.querySelectorAll('[data-flavor]')];
const panels = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
const status = hero.querySelector('[data-flavor-status]');
const switchProduct = createSlideTransition({ getLayer: panel => panel.querySelector('.catalog-can img') });
let activeIndex = 0;
let requestedIndex = 0;

const compact = window.matchMedia('(max-width: 1023px)');
function updateDetails() {
  for (const details of hero.querySelectorAll('details')) details.open = !compact.matches;
}
compact.addEventListener('change', updateDetails);
updateDetails();

function revealButton(button) {
  const viewport = list.getBoundingClientRect();
  const rect = button.getBoundingClientRect();
  list.scrollBy({
    left: Math.min(0, rect.left - viewport.left) + Math.max(0, rect.right - viewport.right),
    top: Math.min(0, rect.top - viewport.top) + Math.max(0, rect.bottom - viewport.bottom),
  });
}

async function selectFlavor(index) {
  requestedIndex = index;
  if (index === activeIndex) return;

  const next = panels[index];
  const art = [next.querySelector('.catalog-can img'), next.querySelector('.catalog-backdrop')];
  const button = buttons[index];
  const name = button.getAttribute('aria-label');
  try {
    await Promise.all(art.map(img => {
      img.loading = 'eager';
      return img.decode();
    }));
  } catch {
    if (index === requestedIndex) status.textContent = 'Не удалось загрузить изображение. Выберите вкус ещё раз.';
    return;
  }
  if (requestedIndex !== index || activeIndex === index) return;

  switchProduct(panels[activeIndex], next, Math.sign(index - activeIndex));
  buttons[activeIndex].setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
  activeIndex = index;
  revealButton(button);
  status.textContent = name + '. ' + next.querySelector('h2').textContent;
  const url = new URL(location.href);
  url.searchParams.set('flavor', button.dataset.flavor);
  history.replaceState(history.state, '', url);
}

list.addEventListener('click', event => {
  const button = event.target.closest('[data-flavor]');
  if (button) selectFlavor(buttons.indexOf(button));
});

list.addEventListener('keydown', event => {
  const index = buttons.indexOf(event.target);
  if (index < 0) return;
  const columns = getComputedStyle(list).gridAutoFlow === 'column' ? 1 : 4;
  const offsets = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns };
  let next;
  if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = buttons.length - 1;
  else if (Object.hasOwn(offsets, event.key)) next = Math.max(0, Math.min(buttons.length - 1, index + offsets[event.key]));
  else return;
  event.preventDefault();
  buttons[next].focus({ preventScroll: true });
  revealButton(buttons[next]);
  selectFlavor(next);
});

function updateScrollIndicator() {
  const overflow = list.scrollHeight - list.clientHeight;
  const progress = overflow > 0 ? list.scrollTop / overflow : 0;
  picker.classList.toggle('has-overflow', overflow > 1);
  picker.classList.toggle('is-at-end', progress > .95);
  picker.style.setProperty('--track-thumb', (list.clientHeight / list.scrollHeight * 100) + '%');
  picker.style.setProperty('--picker-progress', String(progress));
}
list.addEventListener('scroll', updateScrollIndicator, { passive: true });
new ResizeObserver(updateScrollIndicator).observe(list);

const initialFlavor = new URLSearchParams(location.search).get('flavor');
const initialIndex = buttons.findIndex(button => button.dataset.flavor === initialFlavor);
if (initialIndex > 0) selectFlavor(initialIndex);
