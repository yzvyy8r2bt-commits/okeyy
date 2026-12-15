// Bot işlek kuralı: eli açık bot işlek taşı alıp sadece işlerse (101 silinir) bu ancak
// eli bitirirken ya da her taş cezalıda 8+ taşta olmalı.
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
GM.H.wait = () => Promise.resolve();
const PENS = ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge', 'islek'];
let atilan = 0, olay = 0, hata = 0, bitis = 0, buyuk = 0;
(async () => {
  for (let k = 0; k < +(process.argv[2] || 600); k++) {
    const pen = Object.fromEntries(PENS.map((p, j) => [p, p === 'islek' ? true : ((k >> j) & 1) === 0]));
    E.setRng(E.mulberry(7 * k + 5));
    const lines = [];
    GM.H.log = l => lines.push(l);
    const G = GM.newGame({ mode: 'klasik', hands: 1, pen, _ileriYok: [true, true, true, true], _islekAt: [k % 4 === 0, k % 4 === 1, k % 4 === 2, k % 4 === 3] }, { allBots: true });
    let s = 0; while (G.phase !== 'over' && s++ < 30000) await new Promise(r => setImmediate(r));
    const rec = G.hands[G.hands.length - 1]; if (!rec) continue;
    atilan += lines.filter(l => /YANLIŞA ATTI/.test(l)).length;
    for (let j = 0; j < lines.length; j++) {
      if (!/işlek attı, taş pere işlendi/.test(lines[j])) continue;
      olay++;
      const ad = lines[j].split(':')[0], i = G.players.findIndex(p => p.name === ad);
      let n = null; for (let q = j - 1; q >= 0; q--) { const m = new RegExp('^' + ad + ': yandan aldı: (.*)$').exec(lines[q]); if (m) { n = m[1] === 'Sahte Okey' ? G.okey.n : +(/(\d+)\s*$/.exec(m[1]) || [])[1]; break; } }
      const bitti = rec.winner === i && !lines.slice(j + 1).some(l => l.startsWith(ad + ': yandan aldı') || l.startsWith(ad + ': yerden'));
      if (bitti) bitis++; else if (pen.herTas && n >= 8) buyuk++; else { hata++; console.log('KURAL DIŞI:', lines.slice(Math.max(0, j - 3), j + 1).join(' | '), 'herTas', pen.herTas); }
    }
  }
  console.log('atılan işlek', atilan, '· işlek alıp işleme', olay, '· bitirirken', bitis, '· her taş + 8 ve üstü', buyuk, '· kural dışı', hata);
  if (hata) process.exit(1);
})();
