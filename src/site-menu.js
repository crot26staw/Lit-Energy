const header = document.querySelector('[data-header]');
const menuToggle = header.querySelector('[data-menu-toggle]');
const menu = document.getElementById(menuToggle.getAttribute('aria-controls'));

function setMenuOpen(open) {
  menu.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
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
