const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html', 'utf8');

const targets = [
  'id="actionHierarchyBar"',
  "const tabs = [",
  "switch (t) {",
  "function setSigTab(t)",
  'id="agFilterView"'
];

targets.forEach(t => {
  console.log(t, '=>', html.includes(t));
});
