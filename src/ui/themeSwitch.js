// Przełączanie motywu (ciemny / jasny) i zapamiętanie wyboru w przeglądarce.
// Początkowy motyw ustawia src/ui/theme.js (w <head>).
const KEY = 'atlas.theme';

export const currentTheme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

export function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(KEY, theme); } catch { /* bez zapamiętania */ }
  document.dispatchEvent(new CustomEvent('atlas-theme', { detail: { theme } }));
}

export const toggleTheme = () => setTheme(currentTheme() === 'dark' ? 'light' : 'dark');

// Wywołuje fn(theme) teraz i po każdej zmianie motywu
export function onTheme(fn) {
  fn(currentTheme());
  document.addEventListener('atlas-theme', (e) => fn(e.detail.theme));
}
