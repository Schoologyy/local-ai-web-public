const themeKey = 'local-studio-theme';
const toggle = document.querySelector('.theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  toggle?.setAttribute('aria-pressed', String(isDark));
  toggle?.setAttribute('aria-label', `Switch to ${isDark ? 'light' : 'dark'} mode`);
  toggle?.setAttribute('title', `Switch to ${isDark ? 'light' : 'dark'} mode`);
  if (themeColor) themeColor.content = isDark ? '#131d28' : '#f1f5f8';
}

applyTheme(localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light');

toggle?.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem(themeKey, nextTheme);
  applyTheme(nextTheme);
});
