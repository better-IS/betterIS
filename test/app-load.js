// Puts the real app.html on this page (so markup and styles are the shipped ones), then data.js, app.js and the tests.
(async () => {
  for (const k of Object.keys(localStorage)) if (k.startsWith('betteris-')) localStorage.removeItem(k);
  const page = new DOMParser().parseFromString(await (await realFetch('../app.html', { cache: 'no-store' })).text(), 'text/html');
  page.querySelectorAll('script').forEach(s => s.remove());
  document.head.append(...page.head.querySelectorAll('style'));
  document.body.innerHTML = page.body.innerHTML + '<pre id="out">Běží…</pre>';
  await import('../boot.js');
  await import('../app.js');
  await import('./app-tests.js');
})().catch(finish);
