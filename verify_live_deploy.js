const https = require('https');

https.get('https://nepse-viewer.pages.dev', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('HTTP Status:', res.statusCode);
    console.log('Live length:', data.length);
    console.log('Contains table-layout auto:', data.includes('table-layout: auto !important;'));
    console.log('Contains popover z-index 999999:', data.includes('z-index: 999999 !important;'));
    console.log('Contains remixTopBar z-index 1001:', data.includes('#remixTopBar {\n  position: sticky;\n  top: 0;\n  z-index: 1001 !important;'));
  });
}).on('error', err => console.error(err));
