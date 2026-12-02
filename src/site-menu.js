const header = document.querySelector('[data-header]');
const menuToggle = header.querySelector('[data-menu-toggle]');
const menu = document.getElementById(menuToggle.getAttribute('aria-controls'));
const scrollThreshold = 8;
let lastScrollY = window.scrollY;

window.addEventListener('scroll', () => {
  const root = document.documentElement;
  const y = Math.max(0, Math.min(window.scrollY, root.scrollHeight - root.clientHeight));
  const distance = y - lastScrollY;
  if (menu.hidden && y > 0 && Math.abs(distance) < scrollThreshold) return;

  header.classList.toggle('is-scrolled-down', menu.hidden && y > 0 && distance > 0);
  lastScrollY = y;
}, { passive: true });

function setMenuOpen(open) {
  menu.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
  if (open) header.classList.remove('is-scrolled-down');
}

menuToggle.addEventListener('click', () => setMenuOpen(menu.hidden));
menu.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenuOpen(false);
});
document.addEventListener('click', (event) => {
  if (!menu.hidden && !menu.contains(event.target) && !menuToggle.contains(event.target)) setMenuOpen(false);
});
document.addEventListener('keydown', (event) => {
  if (!menu.hidden && event.key === 'Escape') {
    setMenuOpen(false);
    menuToggle.focus();
  }
});
