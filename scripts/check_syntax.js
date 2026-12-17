// node scripts/check_syntax.js  -> fails if src/content.js + src/app.js do not parse
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync('src/content.js', 'utf8') + '\n' + fs.readFileSync('src/app.js', 'utf8');
try { new vm.Script(src, { filename: 'content.js+app.js' }); console.log('syntax ok'); }
catch (e) { console.error(e.stack); process.exit(1); }
