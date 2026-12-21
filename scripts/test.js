// Runs the test files at the same time. Each one's output is printed when it finishes.
//   npm test                 all of them
//   npm test -- popup smoke  only those whose name contains a given word (quick check)
const { spawn } = require('child_process');
const all = ['tests/smoke.js', 'tests/api.test.mjs', 'tests/features.test.js', 'tests/popup.test.js', 'tests/extension.test.js', 'tests/seo.test.js'];
const want = process.argv.slice(2), files = want.length ? all.filter(f => want.some(w => f.includes(w))) : all;
if (!files.length) { console.error('No test matches: ' + want.join(' ')); process.exit(1); }
const t0 = Date.now(), secs = () => Math.round((Date.now() - t0) / 1000) + 's';
Promise.all(files.map(f => new Promise(done => {
  let out = '';
  const p = spawn(process.execPath, [f]);
  p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  p.on('close', code => { console.log(`\n===== ${f} (${code ? 'FAILED' : 'passed'}, ${secs()})`); console.log(code ? out : out.split('\n').filter(l => l.startsWith('FAIL')).join('\n')); done(code ? f : null); });
}))).then(r => { const bad = r.filter(Boolean); console.log(bad.length ? 'FAILED: ' + bad.join(', ') : `ALL ${files.length} TEST FILES PASSED in ${secs()}`); process.exit(bad.length ? 1 : 0); });
