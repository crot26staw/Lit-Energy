import './inner-page.js';
import './catalog.css';
import './retail-networks.js';
import { createSlideTransition } from './slide-transition.js';

const picker = document.querySelector('.catalog-picker');
const list = picker.querySelector('.catalog-picker-list');
const buttons = [...list.querySelectorAll('[data-flavor]')];
const canStage = document.querySelector('.catalog-can');
const cans = new Map([['1', canStage.querySelector('picture')]]);
const switchCan = createSlideTransition({ exitOffsetPercent: 150 });
let activeFlavor = '1';
let requestedFlavor = activeFlavor;
const title = document.getElementById('catalog-title');
const benefits = document.querySelector('.catalog-benefits');
const infoTitle = document.querySelector('.catalog-info h2');
const ingredients = document.querySelector('.catalog-info details');
const volume = document.querySelector('.catalog-volume');
const compact = window.matchMedia('(max-width: 1023px)');
const tablet = window.matchMedia('(min-width: 601px) and (max-width: 1023px)');

// The tablet strip repeats the four featured cans before the remaining flavors.
const tabletFlavors = ['1', '2', '1', '3', '4', '1', '3', '4', '1', '3', '4', '5', '6', '7', '8'];
const tabletButtons = tabletFlavors.map(flavor =>
  buttons.find(button => button.dataset.flavor === flavor).cloneNode(true)
);

for (const button of buttons) {
  const { flavor } = button.dataset;
  if (cans.has(flavor)) continue;
  const image = button.querySelector('img').cloneNode();
  image.className = 'is-thumbnail';
  image.alt = `Банка Lit Energy «${button.getAttribute('aria-label')}»`;
  image.hidden = true;
  canStage.append(image);
  cans.set(flavor, image);
}

function updatePickerLayout() {
  const focusedFlavor = list.contains(document.activeElement) && document.activeElement.dataset.flavor;
  list.replaceChildren(...(tablet.matches ? tabletButtons : buttons));
  list.scrollTo(0, 0);
  if (focusedFlavor) list.querySelector(`[data-flavor="${focusedFlavor}"]`).focus({ preventScroll: true });
}

tablet.addEventListener('change', updatePickerLayout);
updatePickerLayout();

function setIngredientsOpen() {
  ingredients.open = !compact.matches;
}

compact.addEventListener('change', setIngredientsOpen);
setIngredientsOpen();

async function selectFlavor(button) {
  const flavor = button.dataset.flavor;
  const isClassic = flavor === '1';
  const name = button.getAttribute('aria-label');
  requestedFlavor = flavor;

  if (flavor !== activeFlavor) {
    const incoming = cans.get(flavor);
    const image = isClassic ? incoming.querySelector('img') : incoming;
    if (!image.complete || !image.naturalWidth) {
      try {
        await image.decode();
      } catch {
        return;
      }
      if (requestedFlavor !== flavor || activeFlavor === flavor) return;
    }
    switchCan(cans.get(activeFlavor), incoming, Number(flavor) > Number(activeFlavor) ? 1 : -1);
    activeFlavor = flavor;
  }

  picker.classList.add('has-selection');
  for (const option of [...buttons, ...tabletButtons]) {
    option.setAttribute('aria-pressed', String(option.dataset.flavor === flavor));
  }

  title.textContent = name;
  title.classList.toggle('is-flavor', !isClassic);
  infoTitle.textContent = isClassic ? 'Классический заряд' : name;
  ingredients.hidden = !isClassic;
  volume.hidden = !isClassic;
  benefits.hidden = !isClassic;
}

list.addEventListener('click', (event) => {
  const button = event.target.closest('[data-flavor]');
  if (button) selectFlavor(button);
});

function updateScrollIndicator() {
  const available = list.scrollHeight - list.clientHeight;
  const progress = available > 0 ? Math.max(0, Math.min(1, list.scrollTop / available)) : 0;
  picker.style.setProperty('--picker-progress', String(progress));
  picker.classList.toggle('is-at-end', progress > 0.8);
}

list.addEventListener('scroll', updateScrollIndicator, { passive: true });
new ResizeObserver(updateScrollIndicator).observe(list);
