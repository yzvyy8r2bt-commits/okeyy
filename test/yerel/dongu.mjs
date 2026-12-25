// yükleme uzarsa film sakin sonunu mu tekrarlıyor (başa mı dönüyor)
import { ac, kapat } from './h2.mjs';
const p = await ac('i15', { acilis: true }); await p.waitForTimeout(400); await p.evaluate(() => window.__R.upd({ mb: 3.4 })); const z = [];
for (let i = 0; i < 40; i++) { z.push(await p.evaluate(() => { const v = document.querySelector('video'); return v ? +v.currentTime.toFixed(1) : null; })); await p.waitForTimeout(400); }
console.log(z.join(' ')); await kapat();
