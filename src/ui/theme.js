// Motyw kolorów (ciemny / jasny). Zwykły skrypt (nie moduł) wczytywany w <head>,
// żeby motyw był ustawiony, zanim strona się narysuje (bez mignięcia jasnego tła).
// Kolejność: ?theme=light|dark w adresie → zapamiętany wybór → ciemny (domyślny).
(function () {
  var KEY = 'atlas.theme';
  var theme = 'dark';
  try {
    var saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') theme = saved;
  } catch (e) { /* brak dostępu do localStorage – zostaje domyślny */ }
  var q = new URLSearchParams(location.search).get('theme');
  if (q === 'light' || q === 'dark') theme = q;
  document.documentElement.dataset.theme = theme;
})();
