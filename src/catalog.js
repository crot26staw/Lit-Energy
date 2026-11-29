import './inner-page.js';
import './catalog.css';

const picker = document.querySelector('.catalog-picker');
const list = picker.querySelector('.catalog-picker-list');
const buttons = [...list.querySelectorAll('[data-flavor]')];
const heroCan = document.querySelector('.catalog-can img');
const compactCan = document.querySelector('.catalog-can source');
const compactClassic = compactCan.srcset;
const classicCan = heroCan.getAttribute('src');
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

function selectFlavor(button) {
  const flavor = button.dataset.flavor;
  const isClassic = flavor === '1';
  const name = button.getAttribute('aria-label');

  picker.classList.add('has-selection');
  for (const option of [...buttons, ...tabletButtons]) {
    option.setAttribute('aria-pressed', String(option.dataset.flavor === flavor));
  }

  title.textContent = name;
  title.classList.toggle('is-flavor', !isClassic);
  heroCan.src = isClassic ? classicCan : button.querySelector('img').src;
  compactCan.srcset = isClassic ? compactClassic : heroCan.src;
  heroCan.alt = `Банка Lit Energy «${name}»`;
  heroCan.classList.toggle('is-thumbnail', !isClassic);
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

const retailers = document.querySelector('.catalog-retailer-list');
const lowerRow = retailers.cloneNode(false);
lowerRow.classList.add('catalog-retailer-list--second');
lowerRow.setAttribute('aria-hidden', 'true');
for (const brand of ['lavka', 'five', 'perekrestok', 'samokat', 'magnit', 'dixy']) {
  lowerRow.append(retailers.querySelector(`.retailer--${brand}`).cloneNode(true));
}
retailers.after(lowerRow);
