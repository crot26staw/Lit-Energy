import { createSlideTransition } from './slide-transition.js';

function bindControls(section, step) {
  section.querySelector('[data-section-previous]').addEventListener('click', () => step(-1));
  section.querySelector('[data-section-next]').addEventListener('click', () => step(1));
  section.addEventListener('keydown', (event) => {
    if (!event.target.closest('button, .deeds-track, .records-photos') || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
}

function wrap(index, count) {
  return (index + count) % count;
}

const people = document.querySelector('[data-people-carousel]');
const choices = [...people.querySelectorAll('[data-person-choice]')];
const profiles = choices.map(choice => document.getElementById(choice.getAttribute('aria-controls')));
const portraits = profiles.map(profile => profile.querySelector('.people-portrait img'));
const peopleStatus = people.querySelector('[data-section-status]');
const switchPortrait = createSlideTransition({
  getLayer: profile => profile.querySelector('.people-portrait-motion'),
});
let activeProfile = 0;

function showPortrait(index) {
  const portrait = portraits[index];
  portrait.loading = 'eager';
  if (portrait.hidden || (portrait.complete && portrait.naturalWidth)) return;

  // The thumbnail uses the same photograph, so it can fill the portrait's crop immediately.
  const preview = new Image();
  preview.alt = '';
  preview.src = choices[index].querySelector('img').src;
  portrait.closest('.people-portrait').append(preview);
  portrait.hidden = true;

  async function revealFullSize() {
    try {
      await portrait.decode();
    } catch {
      return; // Keep the preview if the request fails or the picture source changes.
    }
    portrait.hidden = false;
    preview.remove();
    portrait.removeEventListener('load', revealFullSize);
  }
  portrait.addEventListener('load', revealFullSize);
}

function selectProfile(index, direction) {
  const next = wrap(index, profiles.length);
  if (next === activeProfile) return;

  showPortrait(next);
  switchPortrait(profiles[activeProfile], profiles[next], direction);
  choices[activeProfile].setAttribute('aria-pressed', 'false');
  activeProfile = next;
  choices[activeProfile].setAttribute('aria-pressed', 'true');
  peopleStatus.textContent = choices[activeProfile].getAttribute('aria-label');
}

for (const [index, choice] of choices.entries()) {
  const preload = () => { portraits[index].loading = 'eager'; };
  choice.addEventListener('pointerenter', preload, { once: true });
  choice.addEventListener('focus', preload, { once: true });
  choice.addEventListener('click', () => {
    const forward = wrap(index - activeProfile, profiles.length);
    selectProfile(index, forward <= profiles.length / 2 ? 1 : -1);
  });
}
bindControls(people, direction => selectProfile(activeProfile + direction, direction));

function bindDrag(track, step) {
  let start;

  track.addEventListener('dragstart', event => event.preventDefault());
  track.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    start = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      limit: track.querySelector('.is-featured').offsetWidth,
    };
    track.setPointerCapture(event.pointerId);
    track.classList.add('carousel-ready');
  });

  track.addEventListener('pointermove', event => {
    if (event.pointerId !== start?.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!track.classList.contains('is-dragging')) {
      if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy)) return;
      track.classList.add('is-dragging');
    }
    track.style.setProperty('--drag', Math.max(-start.limit, Math.min(start.limit, dx)) + 'px');
  });

  function release(event) {
    if (event.pointerId !== start?.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start = undefined;
    track.classList.remove('is-dragging');
    track.style.removeProperty('--drag');
    if (event.type === 'pointerup' && Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
      step(dx < 0 ? 1 : -1);
    }
  }

  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);
  track.addEventListener('lostpointercapture', release);
}

function bindLoop(track, visibleSlots, caption) {
  const section = track.closest('section');
  const status = section.querySelector('[data-section-status]');
  const originals = [...track.children];
  if (originals.length < 2) {
    section.querySelector('.section-slider-controls').hidden = true;
    originals[0]?.classList.add('is-featured');
    originals[0]?.style.setProperty('--slot', 0);
    return;
  }
  let active = Math.max(0, originals.findIndex(slide => slide.classList.contains('is-featured')));

  // Keep a copy beyond either edge so the wrap happens outside the viewport.
  while (track.childElementCount < visibleSlots + 2) {
    track.append(...originals.map(slide => slide.cloneNode(true)));
  }
  const slides = [...track.children];
  const middle = Math.floor(slides.length / 2);

  function positionSlides() {
    slides.forEach((slide, index) => {
      const slot = wrap(index - active + middle, slides.length) - middle;
      const previousSlot = Number(slide.style.getPropertyValue('--slot'));
      slide.classList.toggle('is-recycled', Math.abs(slot - previousSlot) > 1);
      slide.classList.toggle('is-featured', slot === 0);
      slide.classList.toggle('is-preview', Math.abs(slot) >= 2);
      slide.style.setProperty('--slot', slot);
      slide.setAttribute('aria-hidden', String(slot !== 0));
    });
  }

  function step(direction) {
    track.classList.add('carousel-ready');
    active = wrap(active + direction, slides.length);
    positionSlides();
    const index = active % originals.length;
    status.textContent = `${index + 1} из ${originals.length}. ${caption(index)}`;
  }

  positionSlides();
  bindControls(section, step);
  bindDrag(track, step);
}

const deedTrack = document.querySelector('[data-deeds-carousel] .deeds-track');
bindLoop(deedTrack, 5, index => deedTrack.children[index].querySelector('h3').textContent);

const records = document.querySelector('[data-records-carousel]');
const recordCopies = [...records.querySelectorAll('[data-record-copy]')];
const recordPhotos = records.querySelector('.records-photos');
[...recordPhotos.children].forEach((photo, index) => {
  const caption = document.createElement('figcaption');
  caption.className = 'record-copy';
  caption.append(...[...recordCopies[index].children].map(element => element.cloneNode(true)));
  photo.append(caption);
});
bindLoop(recordPhotos, 3, index => {
  recordCopies.forEach((copy, i) => copy.setAttribute('aria-hidden', String(i !== index)));
  return recordCopies[index].querySelector('h3').textContent;
});
