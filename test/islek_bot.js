// Bot işlek: atanın 101'i hiçbir zaman silinmez; eli açık bot işlek taşı alıp pere işleyebilir.
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
GM.H.wait = () => Promise.resolve();
const PENS = ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge', 'islek'];
let atilan = 0, olay = 0, hata = 0;
(async () => {
  for (let k = 0; k < +(process.argv[2] || 600); k++) {
    const pen = Object.fromEntries(PENS.map((p, j) => [p, p === 'islek' ? true : ((k >> j) & 1) === 0]));
    E.setRng(E.mulberry(7 * k + 5));
    const lines = [];
    GM.H.log = l => lines.push(l);
    const G = GM.newGame({ mode: 'klasik', hands: 1, pen, _ileriYok: [true, true, true, true], _islekAt: [k % 4 === 0, k % 4 === 1, k % 4 === 2, k % 4 === 3] }, { allBots: true });
    let s = 0; while (G.phase !== 'over' && s++ < 30000) await new Promise(r => setImmediate(r));
    atilan += lines.filter(l => /YANLIŞA ATTI/.test(l)).length;
    olay += lines.filter(l => /işlek taşı pere işledi/.test(l)).length;
    const sil = lines.filter(l => /cezası silindi/.test(l));
    if (sil.length) { hata += sil.length; console.log('CEZA SİLİNDİ:', sil[0]); }
  }
  console.log('atılan işlek', atilan, '· bot işlek alıp işledi', olay, '· silinen ceza', hata);
  if (hata || !olay) process.exit(1);
})();
