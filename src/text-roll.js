for (const label of document.querySelectorAll('[data-roll]')) {
  const mask = document.createElement('span');
  mask.className = 'text-roll';
  const text = document.createElement('span');
  text.append(...label.childNodes);

  const copy = text.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  mask.append(text, copy);
  label.append(mask);
}
