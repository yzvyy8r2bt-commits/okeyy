// Bot zayıflık analizi: botlu tek elleri oynatır, bir botun el başına puan kaybını kaynaklarına ayırır.
// node test/zayif.js N   ·   env MOD=katlamali|klasik, TEAM=1, PEN=herTas|yanAc|yok, DENEY=0,2 (A/B), BAS=seed başı
globalThis.BOT_ENV = process.env;
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
GM.H.wait = () => Promise.resolve();
Math.random = () => E.rand();
const N = +process.argv[2] || 100;
const deneyK = (process.env.DENEY || '').split(',').filter(Boolean).map(Number);
const PEN = process.env.PEN || 'herTas';
const pen = { rekor: true, okeyCal: true, gosterge: true, herTas: PEN === 'herTas', yanAc: PEN !== 'yok' };
const yeni = () => ({ el: 0, toplam: 0, acamadi: 0, acamadiPuan: 0, kalan: 0, eldeOkey: 0, bitirdi: 0, bitPuan: 0, side: 0, wrong: 0, okeyAt: 0, okey: 0, badopen: 0, odul: 0, birinci: 0, ikinci: 0, yazdirdi: 0 });
const S = [yeni(), yeni()];
let say = 0, ber = 0; const farklar = [];
(async () => {
  const bas = +(process.env.BAS || 0);
  for (let k = bas; k < bas + N; k++) {
    const rot = k % 2;   // her dağıtım iki kez: deney 0,2'de sonra 1,3'te (eşleştirilmiş karşılaştırma)
    const deney = [0, 1, 2, 3].map(i => deneyK.length ? deneyK.includes((i + rot) % 4) : false);
    const cfg = { mode: process.env.MOD || ((k >> 1) % 2 ? 'katlamali' : 'klasik'), team: !!process.env.TEAM, hands: +(process.env.HANDS || 1), hard: false, pen, _deney: deney };
    E.setRng(E.mulberry(7919 * (deneyK.length ? k >> 1 : k) + 3));
    const G = GM.newGame(cfg, { allBots: true });
    let spins = 0;
    while (G.phase !== 'over' && spins++ < 40000) await new Promise(r => setImmediate(r));
    if (G.phase !== 'over' || !G.hands.length) continue;
    const rec = G.hands[G.hands.length - 1];
    if (rec.void) continue;
    say++; if (rec.draw) ber++;
    // sıralama (eşlide takım toplamı)
    const tot = [0, 1, 2, 3].map(i => cfg.team ? rec.per[i].total + rec.per[(i + 2) % 4].total : rec.per[i].total);
    if (deneyK.length) { let d = 0, c = 0; for (let i = 0; i < 4; i++) { if (deney[i]) d += rec.per[i].total; else c += rec.per[i].total; } farklar.push(d / 2 - c / 2); }
    for (let i = 0; i < 4; i++) {
      const s = S[deney[i] ? 1 : 0], P = G.players[i], r = rec.per[i];
      s.el++; s.toplam += r.total;
      const sira = tot.filter(v => v < tot[i]).length;
      if (sira === 0) s.birinci++; else if (sira === 1 && !cfg.team) s.ikinci++;
      s.yazdirdi += (G.cezaYaz || [0, 0, 0, 0])[i];
      if (rec.winner === i) { s.bitirdi++; s.bitPuan += r.base; }
      else if (!P.opened) { s.acamadi++; s.acamadiPuan += r.base; }
      else { s.kalan += r.base; if (P.hand.some(t => t.wild)) s.eldeOkey++; }
      for (const e of P.penLog || []) {
        if (e.amt < 0) { s.odul += e.amt; continue; }
        if (e.k === 'wrong') { if (/Okey/.test(e.label)) s.okeyAt += e.amt; else s.wrong += e.amt; }
        else if (s[e.k] !== undefined) s[e.k] += e.amt;
      }
    }
  }
  const f = s => {
    const o = {}; const d = x => +(x / Math.max(1, s.el)).toFixed(1);
    o['ort. el puanı'] = d(s.toplam); o['birinci %'] = +(100 * s.birinci / s.el).toFixed(1); o['ikinci %'] = +(100 * s.ikinci / s.el).toFixed(1);
    o['bitirme %'] = +(100 * s.bitirdi / s.el).toFixed(1); o['açamama %'] = +(100 * s.acamadi / s.el).toFixed(1);
    o['açamama puanı'] = d(s.acamadiPuan); o['eldeki taş puanı'] = d(s.kalan); o['elde okey kaldı (adet)'] = s.eldeOkey;
    o['yan/her taş cezası'] = d(s.side); o['işlek atma'] = d(s.wrong); o['okey atma'] = d(s.okeyAt); o['okeyi çalındı'] = d(s.okey); o['yanlış açma'] = d(s.badopen);
    o['ödüller'] = d(s.odul); o['bitirince kazandığı'] = d(s.bitPuan); o['yazdırdığı ceza'] = d(s.yazdirdi);
    return o;
  };
  let fark = null;
  if (farklar.length) { const m = farklar.reduce((a, b) => a + b, 0) / farklar.length; const v = farklar.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, farklar.length - 1); fark = { 'deney-mevcut (el başı, eksi iyi)': +m.toFixed(1), 'hata ±': +(Math.sqrt(v / farklar.length)).toFixed(1) }; }
  console.log(JSON.stringify({ el: say, fark, 'taş bitti %': +(100 * ber / Math.max(1, say)).toFixed(1), MEVCUT: f(S[0]), ...(deneyK.length ? { DENEY: f(S[1]) } : {}) }, null, 1));
})();
