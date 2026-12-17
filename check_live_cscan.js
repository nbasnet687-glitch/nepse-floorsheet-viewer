fetch('https://nepse-viewer.pages.dev')
  .then(r => r.text())
  .then(html => {
    const idx = html.indexOf('id="cscan"');
    console.log(html.substring(idx - 50, idx + 300));
  });
