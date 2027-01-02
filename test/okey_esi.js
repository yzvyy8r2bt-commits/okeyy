// OKEYİN EŞİ: bot çift açarken okeyi hangi taşın yanına koyuyor (2 Ocak: okeyini işlek olan kırmızı 12'ye koymuştu)
// Sıra: eşi çıkmış + işlek değil → eşi çıkmış işlek → eşi çıkmamış, işlek değil → işlek. Oyuncunun "Çift Diz"i değişmez.
globalThis.BOT_BUTCE = 1e9;
const GM = require('../mobil/src/game'), E = require('../mobil/src/engine');
for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'handEnd', 'gameEnd', 'handStart', 'discarded', 'ev', 'turn']) GM.H[k] = () => {}; GM.H.wait = () => Promise.resolve();
const K = 0, S = 1, M = 2, Y = 3, RENK = ['kırmızı', 'siyah', 'mavi', 'sarı']; let hata = 0, kalan, G;
const ok = (b, ad, ek) => { console.log((b ? '  ✓ ' : '  HATA ') + ad, b ? '' : JSON.stringify(ek)); if (!b) hata++; };
// bütün taşlar tek tek: her yüzden 2 tane + 2 sahte okey; okey = siyah 9
const OC = S, ON = 9; let id = 0;
function torba() { kalan = []; for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) for (let q = 0; q < 2; q++) kalan.push({ id: id++, c, n, fake: false, wild: c === OC && n === ON }); for (let q = 0; q < 2; q++) kalan.push({ id: id++, c: OC, n: ON, fake: true, wild: false }); }
function al(c, n) { const i = kalan.findIndex(t => (c === 'okey' ? t.wild : !t.wild && !t.fake && t.c === c && t.n === n)); if (i < 0) throw new Error('taş kalmadı ' + c + ' ' + n); return kalan.splice(i, 1)[0]; }
const T = x => (x === 'okey' ? al('okey') : al(x[0], x[1])), L = a => a.map(T);
// el: 1. koltuktaki botun eli · yan: soldakinden (0. koltuk) az önce aldığı taş · masa: [sahip, taşlar] · yer: [4 oyuncunun yere attıkları]
function kur({ el, yan, masa = [], yer = [[], [], [], []], mod = 'katlamali', herTas = true, yanAc = true, deste = 30, acik, okeyCal = true, esli = false, el4 = 0, puan, ceza }) {   // el4: 4 ellik oyunda biten el · puan: yazboz toplamı · ceza: bu eldeki cezalar (koltuk sırası)
  GM.newGame({ mode: mod, hands: puan ? 4 : 1, team: esli, speed: 'fast', hard: true, names: ['A', 'Bot', 'C', 'D'], humans: [true, true, true, true], pen: { gosterge: false, rekor: false, okeyCal, yanAc, herTas } }, {});
  G = GM.getG(); torba(); G.epoch++; G.turn = 1; G.turnNo = 9; G.starter = 0; G.phase = 'discard'; G.table = []; G.meldSeq = 1; G.maxSeries = 0; G.maxPairs = 0; G.gosterge = al(S, 8); G.okey = { c: OC, n: ON };
  G.players.forEach((p, k) => { Object.assign(p, { human: false, bot: true, slots: null, hand: [], discards: [], penLog: [], penalty: 0, opened: false, openKind: null, openVal: 0, acted: true, sideTile: null, sideUsed: false, sideRef: null, yanAldi: [], almadi: [] }); });
  const B = G.players[1]; B.hand = L(el); if (yan) { const t = T(yan); B.hand.push(t); B.sideTile = t; B.sideUsed = false; B.acted = true; }
  for (const [o, ts] of masa) { const a = E.analyzeMeld(L(ts)), P = G.players[o]; G.table.push({ id: G.meldSeq++, owner: o, kind: 'series', type: a.type, items: a.items.map(x => ({ ...x, by: o })) }); P.opened = true; P.openKind = 'seri'; P.openVal = 101; }
  yer.forEach((a, k) => { G.players[k].discards = L(a); });
  if (acik) { for (const pr of acik) G.table.push({ id: G.meldSeq++, owner: 1, kind: 'pair', type: 'pair', items: L(pr).map(t => ({ t, c: t.c, n: t.n })) }); Object.assign(B, { opened: true, openKind: 'cift', openVal: acik.length }); G.maxPairs = acik.length; }
  let z = 77; const rnd = () => ((z = (z * 1664525 + 1013904223) >>> 0) / 4294967296); for (let i = kalan.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kalan[i], kalan[j]] = [kalan[j], kalan[i]]; }
  if (puan) { G.totals = puan.slice(); G.hands = Array.from({ length: el4 }, () => ({})); } if (ceza) G.players.forEach((p, k) => { p.penalty = ceza[k]; });
  for (const k of [0, 2, 3]) G.players[k].hand = kalan.splice(0, G.players[k].opened ? 8 : 21); G.deck = kalan.splice(0, deste);
}
// botun sırasını oynatır; okeyin yanındaki taşı döndürür
async function oyna() { const B = G.players[1]; for (const k of [0, 2, 3]) { G.players[k].bot = false; } await GM.botTurn(1); for (const m of G.table) if (m.kind === 'pair' && m.owner === 1) { const w = m.items.find(x => x.t.wild), o = m.items.find(x => x !== w); if (w) return o.t; } return B.opened ? 'okey elde' : 'açmadı'; }
const ad = t => (typeof t === 'string' ? t : RENK[t.c] + ' ' + t.n);
async function bak(ne, o, bekle) { kur(o); const t = await oyna(), a = ad(t); ok(a === bekle, ne + ': okey → ' + a, 'beklenen ' + bekle); }
// fotoğraftaki masa
const MASA = [[0, [[Y, 1], [Y, 2], [Y, 3]]], [0, [[K, 4], [S, 4], [M, 4], [Y, 4]]], [2, ['okey', [S, 12], [M, 12]]], [0, [[S, 1], [M, 1], [Y, 1]]], [0, [[Y, 10], [Y, 11], [Y, 12], [Y, 13]]]];
const CIFT = [[Y, 6], [Y, 6], [K, 6], [K, 6], [S, 13], [S, 13]];
(async () => {
  console.log('fotoğraftaki masa (yandan kırmızı 2 ile açış)');
  const YER = [[[M, 6]], [], [[S, 6]], [[M, 2]]];   // yerde: mavi 6, siyah 6, mavi 2
  await bak('işlek olmayan, eşi yerde mavi 6 varken', { el: [[K, 2], ...CIFT, 'okey', [K, 12], [M, 6], [K, 9], [Y, 8], [M, 10], [S, 3]], yan: [K, 2], masa: MASA, yer: YER }, 'mavi 6');
  await bak('eşi çıkmış iki taştan büyüğü', { el: [[K, 2], ...CIFT, 'okey', [K, 12], [M, 6], [K, 9], [Y, 8], [M, 10], [S, 3]], yan: [K, 2], masa: MASA, yer: [[[M, 6], [K, 9]], [], [[S, 6]], [[M, 2]]] }, 'kırmızı 9');
  await bak('garanti yalnız işlek kırmızı 12 (eşi yerde)', { el: [[K, 2], ...CIFT, 'okey', [K, 12], [M, 5], [K, 9], [Y, 8], [M, 10], [S, 3]], yan: [K, 2], masa: MASA, yer: [[[K, 12]], [], [[S, 6]], [[M, 2]]] }, 'kırmızı 12');
  await bak('garanti taş yokken işlek 12 yerine işlek olmayan', { el: [[K, 2], ...CIFT, 'okey', [K, 12], [M, 5], [K, 9], [Y, 8], [M, 10], [S, 3]], yan: [K, 2], masa: MASA, yer: [[], [], [[S, 6]], [[M, 2]]] }, 'mavi 10');
  console.log('her ayarda aynı sıra');
  const EL = [[K, 2], ...CIFT, 'okey'], YE = [[], [], [[S, 5]], [[M, 2]]], BOS = [[S, 3], [Y, 8], [M, 11], [K, 10], [S, 5], [K, 12]];   // garanti: yalnız siyah 5 (eşi yerde)
  for (const [mod, herTas, yanAc] of [['katlamali', true, true], ['katlamali', false, true], ['katlamali', false, false], ['klasik', true, true], ['klasik', false, true], ['klasik', false, false]]) for (const deste of [18, 3]) await bak(mod + (herTas ? ', her taş cezalı' : yanAc ? ', yandan cezalı' : ', cezasız') + ', destede ' + deste, { el: [...EL, ...BOS], yan: [K, 2], masa: MASA, yer: YE, mod, herTas, yanAc, deste }, 'siyah 5');
  await bak('kendi çektiği taşla açarken', { el: [[K, 2], ...EL, ...BOS], masa: MASA, yer: YE, deste: 3 }, 'siyah 5');
  await bak('okey çaldırma cezası kapalıyken', { el: [...EL, ...BOS], yan: [K, 2], masa: MASA, yer: YE, okeyCal: false }, 'siyah 5');
  await bak('eşi masadaki perde olan taş da garanti', { el: [...EL, [S, 3], [Y, 8], [M, 11], [K, 10], [Y, 11], [K, 12]], yan: [K, 2], masa: MASA, yer: [[], [], [], [[M, 2]]] }, 'sarı 11');
  await bak('eşi gösterge olan taş da garanti', { el: [...EL, [S, 3], [Y, 8], [M, 11], [K, 10], [S, 8], [K, 12]], yan: [K, 2], masa: MASA, yer: [[], [], [], [[M, 2]]] }, 'siyah 8');
  await bak('masadaki okeyi alabilecek taş harcanmaz', { el: [...EL, [S, 3], [Y, 8], [M, 11], [K, 10], [K, 7]], yan: [K, 2], masa: [[2, [[M, 7], [S, 7], [Y, 7], 'okey']]], yer: [[[K, 7]], [], [], [[M, 2]]] }, 'mavi 11');
  console.log('yandaki taşı okeyle çift yapıp açmak');
  const yandan = async (ne, y, yer0, al, es, ek) => { kur({ deste: 16, ...ek, el: [[K, 2], ...EL, [S, 3], [Y, 8], [M, 11], [K, 10], [S, 5], [K, 12], [M, 1], [Y, 2], [S, 10], [Y, 13], [K, 8], [M, 4]], masa: MASA, yer: [[[M, 2], ...yer0, y], [], [[S, 5]], [[M, 2]]] }); G.phase = 'draw'; const ust = G.players[0].discards.slice(-1)[0], t = await oyna(), aldi = !G.players[0].discards.includes(ust); ok(aldi === al && es.includes(ad(t)), ne + ': ' + (aldi ? 'aldı' : 'almadı, desteden çekti') + ', okey → ' + ad(t), [al, es]); };
  for (const y of [[M, 7], [M, 9], [K, 11], [Y, 5]]) { await yandan('soldan ' + RENK[y[0]] + ' ' + y[1] + ' (eşi çıkmamış)', y, [], false, ['sarı 13', 'açmadı']); await yandan('soldan ' + RENK[y[0]] + ' ' + y[1] + ' (eşi çıkmış)', y, [y], true, [RENK[y[0]] + ' ' + y[1]]); }
  await yandan('ceza yazılmayan masada soldan mavi 9 (eşi çıkmış)', [M, 9], [[M, 9]], false, ['sarı 13', 'açmadı'], { herTas: false, yanAc: false });
  console.log('yazboza göre okeyle ceza yazdırmak (koltuklar: soldaki, bot, sağdaki, karşıdaki)');
  const YOK = ['sarı 13', 'açmadı'];
  await yandan('son el, solundakiyle başa baş, diğerleri geride: 7', [M, 7], [], true, ['mavi 7'], { el4: 3, puan: [560, 500, 900, 950] });
  await yandan('son el, solundakiyle 2.lik yarışı, biri çok önde: 5', [Y, 5], [], true, ['sarı 5'], { el4: 3, puan: [700, 640, 250, 1000] });
  await yandan('yarış var ama taş 3', [M, 3], [], false, YOK, { el4: 3, puan: [560, 500, 900, 950] }); await yandan('yarış var, deste bitiyor ama taş 3', [M, 3], [], false, YOK, { el4: 3, puan: [560, 500, 900, 950], deste: 4 });
  await yandan('yarış var ama cezasız oyun: 7', [M, 7], [], false, YOK, { el4: 3, puan: [560, 500, 900, 950], herTas: false, yanAc: false });
  await yandan('yalnız yandan cezalı oyunda yarış: 7', [M, 7], [], true, ['mavi 7'], { el4: 3, puan: [560, 500, 900, 950], herTas: false });
  await yandan('asıl rakip sağdaki: 7', [M, 7], [], false, YOK, { el4: 3, puan: [560, 500, 520, 950] });
  await yandan('8 puan önde ama diğerleri de yakın (150): 7', [M, 7], [], false, YOK, { el4: 3, puan: [508, 500, 650, 660] });
  await yandan('daha 3 el var, diğerleri 300 geride: 7 (erken)', [M, 7], [], false, YOK, { el4: 1, puan: [150, 100, 400, 420] });
  await yandan('soldaki çok geride: 7', [M, 7], [], false, YOK, { el4: 3, puan: [1200, 500, 900, 950] });
  await yandan('yazboz boş (ilk el): 7', [M, 7], [], false, YOK, { el4: 0, puan: [0, 0, 0, 0] });
  await yandan('yazboz eşit, diğer ikisi bu elde çok ceza yemiş: 7', [M, 7], [], true, ['mavi 7'], { el4: 3, puan: [500, 500, 500, 500], ceza: [0, 0, 400, 400] });
  for (const [m, ad1] of [['katlamali', 'katlamalı'], ['klasik', 'katlamasız']]) { for (const y of [[Y, 5], [M, 7], [K, 11]]) await yandan('eşli, cezalı, ' + ad1 + ': ' + y[1], y, [], true, [RENK[y[0]] + ' ' + y[1]], { esli: true, mod: m }); await yandan('eşli, cezalı, ' + ad1 + ': 3', [M, 3], [], false, YOK, { esli: true, mod: m }); await yandan('eşli, cezasız, ' + ad1 + ': 7', [M, 7], [], false, YOK, { esli: true, mod: m, herTas: false, yanAc: false }); }
  const ACIK = [[[K, 2], [K, 2]], [[Y, 6], [Y, 6]], [[K, 6], [K, 6]], [[S, 13], [S, 13]], [[M, 9], [M, 9]]];
  for (const [y, cikti, al, ek, ne] of [[[M, 8], 0, 0], [[M, 8], 1, 1], [[K, 11], 0, 0], [[K, 11], 1, 1], [[M, 8], 0, 1, { esli: true }, 'eşli'], [[K, 11], 0, 1, { esli: true }, 'eşli'], [[M, 8], 0, 0, { esli: true, herTas: false }, 'eşli, her taş cezasız'], [[M, 8], 0, 1, { el4: 3, puan: [560, 500, 900, 950] }, 'solundakiyle yarışta'], [[M, 8], 0, 0, { el4: 3, puan: [560, 500, 520, 950] }, 'asıl rakip sağdaki']]) { kur({ ...ek, el: ['okey', [K, 13], [S, 5], [Y, 8], [M, 11], [S, 3], [K, 1], [Y, 2], [K, 4], [S, 10]], acik: ACIK, yer: [[...(cikti ? [y] : []), y], [], [[S, 5]], [[M, 2]]], deste: 12 }); G.phase = 'draw'; const ust = G.players[0].discards.slice(-1)[0], t = await oyna(), aldi = !G.players[0].discards.includes(ust);
    ok(aldi === !!al && (al ? ad(t) === RENK[y[0]] + ' ' + y[1] : ad(t) !== RENK[y[0]] + ' ' + y[1]), 'çift açmış bot' + (ne ? ', ' + ne : '') + ', soldan ' + RENK[y[0]] + ' ' + y[1] + (cikti ? ' (eşi çıkmış)' : ' (eşi çıkmamış)') + (al ? ': okeyle çift yaptı' : ': almadı'), [aldi, ad(t)]); }
  console.log('açtıktan sonra okeyi bırakırken');
  await bak('deste azalınca çift işlerken', { el: ['okey', [K, 13], [S, 5], [Y, 8], [M, 11], [S, 3], [K, 1]], acik: [[[K, 2], [K, 2]], [[Y, 6], [Y, 6]], [[K, 6], [K, 6]], [[S, 13], [S, 13]], [[M, 9], [M, 9]]], yer: [[], [], [[S, 5]], [[M, 2]]], herTas: false, deste: 8 }, 'siyah 5');
  await bak('her taş cezalıda son sırada', { el: ['okey', [K, 13], [S, 5], [Y, 8], [M, 11], [S, 3], [K, 1]], acik: [[[K, 2], [K, 2]], [[Y, 6], [Y, 6]], [[K, 6], [K, 6]], [[S, 13], [S, 13]], [[M, 9], [M, 9]]], yer: [[], [], [[S, 5]], [[M, 2]]], deste: 3 }, 'siyah 5');
  console.log('hile yok: kapalı taşlar karışınca seçim değişmez');
  { let fark = 0; for (let q = 0; q < 40; q++) { kur({ el: [...EL, ...BOS], yan: [K, 2], masa: MASA, yer: YE, deste: 20 }); const g = [0, 2, 3].map(k => G.players[k].hand), h = g.flat().concat(G.deck), r = E.mulberry(q + 1); for (let i = h.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [h[i], h[j]] = [h[j], h[i]]; } for (const k of [0, 2, 3]) G.players[k].hand = h.splice(0, G.players[k].hand.length); G.deck = h; if (ad(await oyna()) !== 'siyah 5') fark++; } ok(!fark, '40 farklı kapalı dağılımda aynı taş', fark); }
  console.log('oyuncunun "Çift Diz"i eskisi gibi');
  { torba(); const el = L([...EL, [K, 12], [S, 5], [K, 10]]), pr = E.bestPairs(el).pairs.find(p => p.some(t => t.wild)); ok(pr.some(t => t.c === K && t.n === 12), 'okey en yüksek taşın yanında', pr.map(ad)); }
  console.log(hata ? 'HATA ' + hata : 'OKEYİN EŞİ TESTİ SORUNSUZ'); process.exit(hata ? 1 : 0);
})();
