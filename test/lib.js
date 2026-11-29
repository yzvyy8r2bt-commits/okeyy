// ortak kontroller
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
function allTiles(G) {
  const out = [];
  const add = (t, where) => { if (t) out.push([t, where]); };
  G.deck.forEach(t => add(t, 'deste'));
  add(G.gosterge, 'gösterge');
  G.players.forEach((P, i) => {
    GM.handOf(P).forEach(t => add(t, 'el' + i));
    P.discards.forEach(t => add(t, 'atılan' + i));
  });
  G.table.forEach(m => m.items.forEach(x => add(x.t, 'masa')));
  return out;
}
function check(G, ctx) {
  const all = allTiles(G);
  const seen = new Map();
  for (const [t, w] of all) {
    if (seen.has(t.id)) return 'taş iki yerde: id ' + t.id + ' (' + seen.get(t.id) + ' ve ' + w + ')';
    seen.set(t.id, w);
  }
  if (seen.size !== 106) return 'taş sayısı ' + seen.size + ' (106 olmalı)';
  for (const m of G.table) {
    const ts = m.items.map(x => x.t);
    if (m.kind === 'series' && !E.analyzeMeld(ts)) return 'masada geçersiz per: ' + ts.map(E.tileName).join(' ');
    if (m.kind === 'pair' && !(ts.length === 2 && E.isPair(ts[0], ts[1]))) return 'masada geçersiz çift: ' + ts.map(E.tileName).join(' ');
  }
  for (const P of G.players) {
    const n = GM.handOf(P).length;
    if (n > 23) return P.name + ' elinde ' + n + ' taş';
    if (!Number.isFinite(P.penalty || 0)) return 'ceza sayı değil';
  }
  if (G.totals.some(x => !Number.isFinite(x))) return 'toplam puan sayı değil: ' + G.totals;
  return null;
}
module.exports = { check, allTiles };
