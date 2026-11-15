const themeButton = document.querySelector('#themeToggle');
const savedTheme = localStorage.getItem('theme');

if (savedTheme === 'dark') {
  document.body.classList.add('dark');
}

function updateThemeButton() {
  const isDark = document.body.classList.contains('dark');
  themeButton.textContent = isDark ? 'Light mode' : 'Dark mode';
  themeButton.setAttribute('aria-pressed', isDark);
}

updateThemeButton();

themeButton.addEventListener('click', function () {
  document.body.classList.toggle('dark');

  const isDark = document.body.classList.contains('dark');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
  updateThemeButton();
});
