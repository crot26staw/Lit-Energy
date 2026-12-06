import './styles.css';
import './homepage-sections.css';
import './site-menu.js';
import './heading-fill.js';
import './text-roll.js';
import './footer-game.js';
import './inner-page.css';

const header = document.querySelector('[data-header]');
const hero = document.querySelector('[data-dark-hero]');
const footer = document.getElementById('footer-game');

function updateHeader() {
  const height = header.offsetHeight;
  header.classList.toggle('is-on-light', hero.getBoundingClientRect().bottom <= height / 2);
  header.classList.toggle('is-at-game', footer.getBoundingClientRect().top < height);
}

for (const link of header.querySelectorAll('a[href]')) {
  if (link.pathname === location.pathname && link.origin === location.origin && !link.hash) {
    link.setAttribute('aria-current', 'page');
  }
}
window.addEventListener('resize', updateHeader);
window.addEventListener('scroll', updateHeader, { passive: true });
updateHeader();
