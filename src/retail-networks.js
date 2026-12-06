const desktopLayout = window.matchMedia('(min-width: 1024px)');

function bindMarqueeDrag(networks, list) {
  let offset = 0;
  let drag;

  function moveTo(clientX) {
    const position = drag.offset + (drag.x - clientX) / drag.width;
    offset = position - Math.floor(position);
    networks.style.setProperty('--retail-drag-offset', offset);
  }

  function release() {
    if (!drag) return;
    const { id } = drag;
    drag = undefined;
    networks.classList.remove('is-dragging');
    if (networks.hasPointerCapture(id)) networks.releasePointerCapture(id);
  }

  networks.addEventListener('pointerdown', event => {
    if (!desktopLayout.matches || event.pointerType !== 'mouse' || event.button !== 0) return;
    event.preventDefault();
    drag = { id: event.pointerId, x: event.clientX, width: list.getBoundingClientRect().width, offset };
    networks.setPointerCapture(event.pointerId);
    networks.classList.add('is-dragging');
  });
  networks.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    if (event.buttons & 1) moveTo(event.clientX);
    else release();
  });
  networks.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    moveTo(event.clientX);
    release();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    networks.addEventListener(type, event => {
      if (event.pointerId === drag?.id) release();
    });
  }
  window.addEventListener('blur', release);
  desktopLayout.addEventListener('change', release);
}

for (const networks of document.querySelectorAll('.retail-networks')) {
  const firstRow = networks.querySelector('.retail-networks-row');
  const secondRow = firstRow.cloneNode(true);
  secondRow.classList.add('retail-networks-second-row');
  secondRow.setAttribute('aria-hidden', 'true');
  const secondList = secondRow.querySelector('ul');
  const lavka = secondList.querySelector('.retailer--lavka');
  while (lavka && secondList.firstElementChild !== lavka) {
    secondList.append(secondList.firstElementChild);
  }
  networks.append(secondRow);

  for (const row of [firstRow, secondRow]) {
    const list = row.querySelector('ul');
    const repeat = list.cloneNode(true);
    repeat.setAttribute('aria-hidden', 'true');
    // A full cycle is slightly narrower than the desktop viewport.
    row.append(repeat, repeat.cloneNode(true));
  }
  bindMarqueeDrag(networks, firstRow.querySelector('ul'));
  new IntersectionObserver(([entry]) => {
    networks.classList.toggle('is-visible', entry.isIntersecting);
  }).observe(networks);
}
