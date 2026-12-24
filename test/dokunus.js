// Süre kuralı: masayı bırakanın süresi 45-45-10-5 olur ve atılır; oynamaya çalışan (taş çeken) oyuncunun süresi kısalmaz, atılmaz.
const E = require('../mobil/src/engine'), GM = require('../mobil/src/game'); GM.H.wait = () => new Promise(() => {}); let hata = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  HATA ') + m + (c || x === undefined ? '' : ' → ' + JSON.stringify(x))); if (!c) hata++; };
const kaydet = () => GM.importState(GM.exportState()); let yazi = []; GM.H.toast = m => { yazi.push(m && m.b !== undefined ? m.a : m); };
E.setRng(E.mulberry(77)); GM.newGame({ humans: [true, true, true, true], names: ['Acemi', 'Kaçak', 'Can', 'Cem'], mode: 'katlamali', team: false, hands: 4, hard: true, pen: { yanAc: true } });
const sn = { 0: [], 1: [] }; let atilan = [];
for (let n = 0; n < 60 && GM.getG().handNo === 0 && GM.getG().phase !== 'over'; n++) { kaydet(); const G = GM.getG(), i = G.turn, P = G.players[i];
  if (i === 0 && !P.bot) { sn[0].push(GM.sureSn(45)); GM.setMe(0); if (G.phase === 'draw') { const r = GM.hDraw(G.players[3].discards.length ? 'side' : 'deck'); if (!r.ok) GM.hDraw('deck'); const once = GM.exportState(), r2 = GM.hDiscard((GM.getG().players[0].slots || []).filter(Boolean)[0].id); if (!r2 || r2.ok === false) GM.importState(once); } kaydet(); const a = GM.otoHamle(); if (a) atilan.push([0, n]); }   // yandan aldı, atmayı denedi (olmayan hamleyi sunucu kaydetmez), süre doldu
  else if (i === 1 && !P.bot) { sn[1].push(GM.sureSn(45)); const a = GM.otoHamle(); if (a) atilan.push([1, n]); }   // hiç dokunmadı
  else if (P.bot) { if (G.phase === 'draw') GM.drawFromDeck(i); const h = GM.handOf(P); GM.doDiscard(i, h.find(t => !t.wild) || h[0]); G.phase = 'draw'; G.turn = (i + 1) % 4; G.turnNo++; }
  else { GM.setMe(i); if (G.phase === 'draw') GM.hDraw('deck'); const el = GM.handOf(P); for (const t of [GM.otoSec(el), ...el]) { const r = GM.hDiscard(t.id); if (r && r.ok !== false) break; } } }
console.log('   oynayanın süreleri', sn[0].join(' '), '· kaçanın', sn[1].join(' '), '· atılan', JSON.stringify(atilan));
ok(sn[0].length >= 4 && sn[0].every(x => x === 45), 'oynamaya çalışan oyuncuya hep 45 sn'); ok(!atilan.some(([k]) => k === 0), 'oynamaya çalışan atılmadı'); ok(sn[1].slice(0, 4).join() === '45,45,10,5', 'hiç dokunmayan: 45, 45, 10, 5', sn[1]); ok(atilan.some(([k]) => k === 1), 'hiç dokunmayan 4. seferde atıldı');
ok(yazi.some(x => /Geri Bırak/.test(String(x))), 'yandan aldığı taşla kalana ne yapacağı yazıldı', yazi.slice(0, 3));
console.log(hata ? 'HATA ' + hata : 'SÜRE KURALI TESTİ SORUNSUZ'); process.exit(hata ? 1 : 0);
