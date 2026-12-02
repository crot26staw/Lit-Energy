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
  new IntersectionObserver(([entry]) => {
    networks.classList.toggle('is-visible', entry.isIntersecting);
  }).observe(networks);
}
