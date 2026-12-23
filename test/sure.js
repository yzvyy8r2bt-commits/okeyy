globalThis.BOT_ENV = { ILERI_SEYREK: 1 };
// Süre / atılma / masadan kalkma denemesi (sunucu gibi): insanların süresi rastgele dolar, 4. kez dolan atılır ve yerine kukla bot geçer,
// bazıları masadan kalkar ve yerine normal bot geçer. Aranan: sırası geçmeyen koltuk, takılma, taş kaybı, elini açmadan "kazanan" kukla.
// node test/sure.js OYUN TOHUM   ·   env ESKI=1: motor /home/claude/okeyy'den (karşılaştırma)
const KOK = process.env.MOTOR || '../mobil/src';
const E = require(KOK + '/engine'), GM = require(KOK + '/game'), { check } = KOK === '../mobil/src' ? require('./lib') : require(KOK + '/../../test/lib');
for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'handEnd', 'gameEnd', 'handStart', 'discarded', 'ev', 'turn']) GM.H[k] = () => {};
const ASLA = () => new Promise(() => {}); GM.H.wait = ASLA;   // sunucudaki gibi: motor botları kendi kendine oynatmaz, sırayı biz çağırırız
const N = +process.argv[2] || 200, SEED = +process.argv[3] || 5, PENS = ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge'];
let R = E.mulberry(1); const pick = a => a[Math.floor(R() * a.length)], G = () => GM.getG(), fails = [];
const S = { oyun: 0, el: 0, dolan: 0, atilan: 0, kalkan: 0, kuklaTur: 0, kuklaKazandi: 0, bot: 0, insan: 0 };
const kaydet = () => GM.importState(GM.exportState());
function insan(i) {   // basit insan: çek, bazen diz-aç-işle, bir taş at
  const c = (n, ...a) => { kaydet(); GM.setMe(i); return GM[n](...a); }, P = () => G().players[i], el = () => P().slots.filter(Boolean); S.insan++;
  if (G().phase === 'draw') { c('hDraw', R() < 0.2 ? 'side' : 'deck'); if (G().phase !== 'discard') return; }
  if (R() < 0.7) { const k = P().opened ? P().openKind : pick(['seri', 'seri', 'cift']); c('hArrange', k); if (!P().opened) { const r = c('hOpen', k, false); if (r && r.ok === false && P().pend) c('hRegather'); } else { c('hProcessAll'); } }
  if (R() < 0.15) return;   // hamlesini yarıda bırakır (süre dolacak)
  if (P().sideTile && !P().sideUsed) { c('hReturnSide'); if (G().phase === 'draw') c('hDraw', 'deck'); }
  for (let k = 0; k < 8 && G().turn === i && G().phase === 'discard'; k++) c('hDiscard', pick(el()).id);
}
function kalk(k) {
  const P0 = G().players[k], botAd = P0.name + ' (Bot)'; kaydet(); const g = G(), P = g.players[k]; S.kalkan++;
  if (g.turn === k && g.phase !== 'over') { GM.setMe(k); if (P.pend || (P.sideTile && !P.sideUsed)) GM.hRegather(); if (P.sideTile && !P.sideUsed) GM.hReturnSide(); }
  if (P.human) { P.hand = (P.slots || []).filter(Boolean); P.slots = null; } P.human = false; P.bot = true; P.name = botAd;
  g.cfg.humans = (g.cfg.humans || [true, true, true, true]).slice(); g.cfg.humans[k] = false;
}
async function oyna(k) {
  const hum = [0, 1, 2, 3].map(() => R() < 0.6); if (!hum.some(Boolean)) hum[0] = true; const pDol = pick([0.05, 0.3, 0.7]), pKalk = pick([0, 0, 0.01]);
  const cfg = { humans: hum, names: ['Ali', 'Veli', 'Can', 'Cem'], mode: k % 2 ? 'katlamali' : 'klasik', team: k % 3 === 0, hands: [1, 2, 4][k % 3], hard: false, pen: Object.fromEntries(PENS.map((p, j) => [p, ((k >> j) & 1) === 0])) };
  GM.newGame(cfg); S.oyun++; const iz = [];
  const hata = m => { fails.push(m + ` · oyun ${k} el ${G().handNo + 1} tur ${G().turnNo} son: ${iz.slice(-8).join(' ')}`); };
  for (let adim = 0; adim < 6000 && !G().finished; adim++) {
    if (G().phase === 'over') { const r = G().hands[G().hands.length - 1]; S.el++; if (r && typeof r.winner === 'number' && r.winner >= 0 && G().players[r.winner].kukla && !G().players[r.winner].opened) { S.kuklaKazandi++; hata('elini hiç açmayan kukla kazandı'); } kaydet(); GM.otoHamle(); continue; }
    const i = G().turn, P = G().players[i], t0 = G().turnNo, h0 = G().hands.length;
    if (P.bot) {
      kaydet(); const kk = G().players[i].kukla; iz.push(i + (kk ? 'k' : 'b')); if (kk) S.kuklaTur++; else S.bot++;
      GM.H.wait = () => Promise.resolve(); await GM.botTurn(i); GM.H.wait = ASLA;
      if (G().phase !== 'over' && G().turnNo === t0) { hata((kk ? 'kukla' : 'bot') + ' sırayı geçirmedi'); if (fails.length > 40) return; if (kk && process.env.DEVAM) continue; return; }
    } else if (R() < pDol) {
      kaydet(); iz.push(i + 'süre'); S.dolan++; const a = GM.otoHamle(); if (a && a.atildi !== undefined) S.atilan++;
      if (G().phase !== 'over' && G().turnNo === t0) { hata('süre doldu ama sıra geçmedi'); return; }
    } else if (R() < pKalk) { iz.push(i + 'kalk'); kalk(i); } else { iz.push(i + 'i'); insan(i); }
    const b = check(G()); if (b) { hata('KONTROL ' + b); return; }
    if (adim === 5999) hata('oyun bitmedi');
  }
}
(async () => {
  for (let k = 0; k < N; k++) { E.setRng(E.mulberry(SEED * 7919 + k)); R = E.mulberry(SEED * 31 + k); try { await oyna(k); } catch (e) { fails.push('HATA ' + e.message + ' ' + (e.stack || '').split('\n')[1]); } }
  console.log(JSON.stringify(S));
  const c = {}; for (const f of fails) { const u = f.split(' · ')[0]; c[u] = (c[u] || 0) + 1; }
  console.log(fails.length ? 'SORUN ' + JSON.stringify(c) : 'SÜRE/ATILMA/KALKMA TESTİ SORUNSUZ'); fails.slice(0, 5).forEach(f => console.log(' - ' + f.slice(0, 400)));
  process.exit(fails.length ? 1 : 0);
})();
