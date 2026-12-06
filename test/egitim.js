// Eğitimdeki doğru cevaplar oyunun kural işlevleriyle tutarlı mı?
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
let id = 1; const T = (c, n, x) => Object.assign({ id: id++, c, n, fake: false, wild: false }, x || {});
const v = ts => { const m = E.analyzeMeld(ts); return m ? m.value : 0; };
const eq = (a, b, m) => { if (a !== b) { console.log('HATA', m, a, '!=', b); process.exitCode = 1; } };
eq(GM.recordReward('seri', 155), -101, 'rekor 155'); eq(GM.recordReward('seri', 173), -202, 'rekor 173'); eq(GM.recordReward('seri', 150), 0, 'rekor 150');
eq(GM.recordReward('cift', 7), -101, 'rekor 7 çift'); eq(GM.recordReward('cift', 8), -202, 'rekor 8 çift');
eq(GM.sidePenalty(7, 'seri'), 70, 'yandan 7'); eq(GM.sidePenalty(7, 'cift'), 140, 'yandan 7 çift'); eq(GM.sidePenalty(5, 'cift'), 100, 'her taş 5 çift');
eq(GM.gostReward(4, 4), -40, 'gösterge 4'); eq(GM.gostReward(4, 1), 0, 'gösterge tek el');
eq(GM.needOf('klasik', 'seri', 0), 101, 'katlamasız seri'); eq(GM.needOf('klasik', 'cift', 0), 5, 'katlamasız çift');
eq(GM.needOf('katlamali', 'seri', 110), 111, 'katlamalı 110'); eq(GM.needOf('katlamali', 'cift', 6), 7, 'katlamalı 6 çift');
const takim = [{ i: 0 }, { i: 1, opened: true, openKind: 'seri', openVal: 105 }, { i: 2, opened: true, openKind: 'seri', openVal: 120 }, { i: 3 }];
eq(GM.needOf('katlamali', 'seri', GM.topOpenOf(takim, 'seri', 0, true).v), 106, 'eşli katlama');
eq(GM.needOf('katlamali', 'seri', GM.topOpenOf(takim, 'seri', 0, false).v), 121, 'tekli katlama');
// ders taşları
eq(v([T(1, 10), T(1, 11), T(1, 12), T(1, 13)]) + v([T(2, 9), T(2, 10), T(2, 11), T(2, 12), T(2, 13)]) + v([T(0, 13), T(1, 13), T(3, 13)]), 140, 'rekor masa');
eq(v([T(3, 4), T(3, 5), T(3, 6)]), 15, 'sarı 4-5-6'); eq(v([T(0, 10), T(0, 11), T(0, 12)]), 33, 'kırmızı 10-11-12');
eq(v([T(0, 8), T(3, 10, { wild: true }), T(0, 10)]), 27, 'okeyli per');
eq(E.isPair(T(2, 4, { gost: true }), T(3, 12)), true, 'gösterge çift');
eq(v([T(3, 6), T(3, 7), T(3, 8)]) + v([T(0, 11), T(1, 11), T(2, 11)]), 54, 'yardımsız el');
const kA = v([T(1, 10), T(1, 11), T(1, 12), T(1, 13)]) + v([T(0, 12), T(1, 12), T(2, 12)]) + v([T(2, 5), T(2, 6), T(2, 7), T(2, 8)]);
const kB = v([T(3, 11), T(3, 12), T(3, 13)]) + v([T(0, 13), T(2, 13), T(3, 13)]) + v([T(1, 8), T(1, 9), T(1, 10), T(1, 11)]);
console.log('A eli', kA, 'B eli', kB); if (!((kA >= 111) !== (kB >= 111))) { console.log('HATA katlama elleri tek doğru olmalı'); process.exitCode = 1; }
const s145 = v([T(1, 9), T(1, 10), T(1, 11), T(1, 12), T(1, 13)]) + v([T(0, 13), T(2, 13), T(3, 13)]) + v([T(2, 10), T(2, 11), T(2, 12), T(2, 13)]);
console.log('sınav masası', s145, '+6 =', s145 + 6, '+12 =', s145 + 12, '+36 =', s145 + 36);
if (!(s145 + 12 >= 151 && s145 + 12 <= 160 && s145 + 6 < 151 && s145 + 36 > 160)) { console.log('HATA sınav rekor sorusu'); process.exitCode = 1; }
if (!process.exitCode) console.log('EĞİTİM KURALLARI TUTARLI');
