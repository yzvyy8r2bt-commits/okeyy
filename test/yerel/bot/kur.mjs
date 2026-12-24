// 24 Aralık 02.56 masasının 4. eli: botun taş attığı üç an, herkesin gördüğü bilgilerle yeniden kurulur
let kim = 200; export const R = ['kır', 'siy', 'mav', 'sar'];
export const T = s => { if (s === 'SAHTE') return { c: 2, n: 12, id: kim++, fake: true, wild: false }; const c = R.indexOf(s.slice(0, 3)), n = +s.slice(3); return { c, n, id: kim++, fake: false, wild: c === 2 && n === 12 }; };
export const ad = t => t.fake ? 'SAHTE' : t.wild ? 'OKEY' : R[t.c] + t.n;
const cift = (...a) => a.map((s, i) => ({ id: i + 1, kind: 'pair', type: 'pair', owner: 1, items: [T(s), T(s)].map(t => ({ c: t.c, n: t.n, t })) }));
const TUM = () => { const a = []; for (const r of R) for (let n = 1; n <= 13; n++) a.push(r + n, r + n); a.push('SAHTE', 'SAHTE'); return a; };
// an: {bot: [eldeki], at: [[ismail],[bot],[hakan],[bot2]], almadi, boy: [21, , 21, 21], deste, tur, seriMax, acan}
export function kur(an) {
  const kalan = TUM(), cik = s => { const i = kalan.indexOf(s); if (i < 0) throw new Error('fazla taş ' + s); kalan.splice(i, 1); };
  cik('mav11'); for (const s of ['sar2', 'mav8', 'mav7', 'siy11', 'kır10']) { cik(s); cik(s); }
  an.bot.forEach(cik); an.at.flat().forEach(cik); (an.masa || []).forEach(m => m.t.forEach(cik));
  let z = 12345; const rnd = () => ((z = (z * 1664525 + 1013904223) >>> 0) / 4294967296); for (let i = kalan.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kalan[i], kalan[j]] = [kalan[j], kalan[i]]; }
  const cek = n => kalan.splice(0, n).map(T);
  const oyuncu = (i, name, human, o) => ({ i, name, human, bot: !human, hand: [], slots: null, opened: false, openKind: null, openVal: 0, penalty: 0, penLog: [], sideTile: null, sideUsed: false, sideRef: null, sideReturned: false, acted: true, gostSaid: false, pairsThisTurn: 0, swapThisTurn: false, openSnap: null, regathered: false, discards: an.at[i].map(T), openedThisTurn: false, almadi: (an.almadi[i] || []).map(s => { const t = T(s); return { c: t.c, n: t.n }; }), ...o });
  const pl = [oyuncu(0, 'ismail', true, { slots: [...cek(an.boy[0]), ...Array(9).fill(null)], penalty: 40, ...(an.acan && an.acan[0] || {}) }), oyuncu(1, 'Bot1', false, { hand: an.bot.map(T), opened: true, openKind: 'cift', openVal: 5, yanAldi: [{ c: 3, n: 2 }], openedThisTurn: an.tur === 7 }), oyuncu(2, 'hakan', true, { slots: [...cek(an.boy[2]), ...Array(9).fill(null)] }), oyuncu(3, 'Bot2', false, { hand: cek(an.boy[3]) })];
  const deck = cek(an.deste); if (kalan.length) throw new Error('kalan ' + kalan.length);
  const masa = cift('sar2', 'mav8', 'mav7', 'siy11', 'kır10'); (an.masa || []).forEach((m, k) => masa.push({ id: 6 + k, kind: 'series', type: m.tip, owner: m.sahip, items: m.t.map((s, j) => { const t = T(s); const y = m.yer && m.yer[j] ? T(m.yer[j]) : t; return { c: y.c, n: y.n, t, by: m.sahip }; }) }));
  const g = T('mav11');
  return JSON.stringify({ epoch: 1, cfg: { pen: { rekor: true, yanAc: true, herTas: true, okeyCal: true, gosterge: false }, hard: true, mode: 'katlamali', team: false, hands: 4, names: ['ismail', 'Bot1', 'hakan', 'Bot2'], speed: 'normal', humans: [true, false, true, false] }, handNo: 3, startOff: 0, hands: [{}, {}, {}], totals: [101, 159, 453, 528], allBots: false, phase: 'discard', finished: false, players: pl, table: masa, deck, log: [], freshId: null, gosterge: g, okey: { c: 2, n: 12 }, meldSeq: 20, cezaYaz: [0, 40, 0, 0], maxSeries: an.seriMax || 0, maxSeriesBy: an.seriMax ? 'ismail' : '', maxPairs: 5, maxPairsBy: 'Bot1', rec: { seri: null, cift: null }, starter: 3, turn: 1, turnNo: an.tur, clkTurn: an.tur, clk: 1, eSeq: 5 });
}
export const S = ['mav6', 'sar4', 'siy3', 'kır5', 'sar5', 'kır6', 'sar9', 'siy13', 'siy8', 'sar8', 'kır12', 'SAHTE', 'mav10', 'mav11'];
export const an7 = bot => ({ tur: 7, bot, at: [['mav1'], ['siy2'], ['siy2'], ['kır2', 'mav5']], almadi: { 0: ['kır2', 'mav5'], 1: ['mav1'], 2: ['siy2'], 3: ['siy2'] }, boy: [21, 0, 21, 21], deste: 15 });
export const an11 = bot => ({ tur: 11, bot, at: [['mav1', 'sar3'], ['siy2', 'mav11'], ['siy2', 'kır4'], ['kır2', 'mav5', 'siy6']], almadi: { 0: ['kır2', 'mav5', 'siy6'], 1: ['mav1', 'sar3'], 2: ['siy2', 'mav11'], 3: ['siy2', 'kır4'] }, boy: [21, 0, 21, 21], deste: 11 });
