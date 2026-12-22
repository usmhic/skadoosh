// Applies the saved or system theme before first paint, so there's no flash of the wrong theme.
try {
  var t = localStorage.getItem('skaddosh.play.theme');
  if (t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches))
    document.documentElement.classList.add('dark');
} catch {
  // Storage or matchMedia unavailable: keep the light theme.
}
