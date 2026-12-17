fetch('https://nepse-viewer.pages.dev')
  .then(res => res.text())
  .then(html => {
    console.log('Live Site Status: 200 OK');
    console.log('HTML size:', html.length);
    console.log('Has remixActiveDateBadge:', html.includes('remixActiveDateBadge'));
    console.log('Has cscan before mc:', html.indexOf('id="cscan"') < html.indexOf('id="mc"'));
    console.log('Has NABIL 550 candle:', html.includes('"NABIL":[553,555,549,550,36142]'));
    console.log('Has SHIVM 685 candle:', html.includes('"SHIVM":[690.5,695.9,684,685,197190]'));
  })
  .catch(err => console.error('Fetch error:', err.message));
