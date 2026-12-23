// Light or dark is set before anything is drawn: the rest starts only after the page is read, and a dark page would flash white.
document.documentElement.dataset.theme = localStorage.getItem('betteris-theme') || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
