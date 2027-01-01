// Smoky — Regression: /api/delete-file und /api/open-folder dürfen nur im
// Download-Ordner arbeiten (vorher konnte jede Datei auf dem PC gelöscht werden).
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
process.env.SMOKY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'smoky-paths-data-'));
const { startServer, settings, server } = require('../server.js');

let failed = 0;
const check = (name, ok, extra) => { console.log((ok ? '✅' : '❌') + ' ' + name + (extra ? ' — ' + extra : '')); if (!ok) failed += 1; };

(async () => {
  const dl = fs.mkdtempSync(path.join(os.tmpdir(), 'smoky-paths-dl-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'smoky-paths-out-'));
  settings.folder = dl;
  const inFile = path.join(dl, 'a.mp3');
  const outFile = path.join(outside, 'keep.txt');
  fs.writeFileSync(inFile, 'x');
  fs.writeFileSync(outFile, 'x');
  const port = await new Promise((r) => { startServer(0, true); const t = setInterval(() => { const a = server.address(); if (a) { clearInterval(t); r(a.port); } }, 20); });
  const post = (p, body) => fetch(`http://127.0.0.1:${port}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  let r = await post('/api/delete-file', { path: outFile });
  check('delete-file außerhalb → 403', r.status === 403, String(r.status));
  check('Datei außerhalb blieb erhalten', fs.existsSync(outFile));
  r = await post('/api/delete-file', { path: path.join(dl, '..', path.basename(outside), 'keep.txt') });
  check('delete-file mit ../ → 403', r.status === 403 && fs.existsSync(outFile), String(r.status));
  r = await post('/api/delete-file', { path: inFile });
  check('delete-file im Download-Ordner funktioniert', r.status === 200 && !fs.existsSync(inFile), String(r.status));
  r = await post('/api/open-folder', { path: outside });
  check('open-folder außerhalb → 403', r.status === 403, String(r.status));

  server.close();
  console.log(failed ? `\n${failed} Test(s) fehlgeschlagen` : '\nAlle Pfad-Tests bestanden ✅');
  process.exit(failed ? 1 : 0);
})();
