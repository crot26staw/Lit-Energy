import './inner-page.js';
import './records.css';

const hero = document.querySelector('.records-hero');
const photo = hero.querySelector('img');
const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
const parallax = new IntersectionObserver(entries => {
  const { top, height } = entries[entries.length - 1].boundingClientRect;
  const progress = Math.max(0, Math.min(1, -top / height));
  photo.style.setProperty('--parallax-progress', progress);
}, { threshold: Array.from({ length: 201 }, (_, step) => step / 200) });

function updateParallax() {
  if (motion.matches) parallax.observe(hero);
  else parallax.disconnect();
}

motion.addEventListener('change', updateParallax);
updateParallax();
