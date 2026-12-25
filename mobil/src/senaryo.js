// Ceza/ödül eğitimleri: gerçek oyun masasında, gerçek oyun kurallarıyla hazırlanmış kısa senaryolar.
// Her derste el önceden dizilir; botlar sadece o derste gereken hamleyi yapar (game.js: cfg.kur / cfg.botOyna).
const E = require('./engine');
const GM = require('./game');

const K = 0, S = 1, M = 2, Y = 3;   // kırmızı, siyah, mavi, sarı
let _id = 5000;
const T = (c, n, x) => Object.assign({ id: _id++, c, n, fake: false, wild: false }, x || {});
const meld = ts => E.analyzeMeld(ts);
const sum = ms => ms.reduce((a, m) => a + meld(m).value, 0);
const KAPALI = { gosterge: false, rekor: false, okeyCal: false, yanAc: false, herTas: false, yanlisAcma: false };
const bekle = ms => GM.H.wait(ms);
const benim = G => G.players[0];
const fmt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
// dersten çıkılır ya da ders baştan başlarsa, eski dersin beklemedeki botu yeni masaya karışmasın
const suruyor = G => GM.getG() === G;
// ıstakada verilen taşın hemen sağındaki göz (taşın bırakılacağı yer parlasın diye)
const sagi = t => G => { const k = benim(G).slots.indexOf(t); return k >= 0 && k % 15 < 14 ? k + 1 : null; };
const puan = G => E.rackAnalysis(benim(G).slots).points;
const ciftSay = G => E.rackAnalysis(benim(G).slots).pairs.length;

// ADIM: { poz, metin, bitti(G), hedef, tas, goz, izin }
//  hedef: parlayan yer ('deste' | 'at' | 'yan' | 'seri' | 'cift'), tas: parlayan taşlar, goz: taşın bırakılacağı ıstaka gözü
//  izin(G, hamle, args): null ise hamle yapılır; yazı dönerse hamle yapılmaz, ceza yazılmaz, dayı o ipucunu söyler

// ıstakayı kur: iki sıra, her sıra 15 göz; null = boş göz
function istaka(ust, alt) {
  const s = new Array(30).fill(null);
  ust.forEach((t, k) => { s[k] = t; });
  alt.forEach((t, k) => { s[15 + k] = t; });
  return s;
}
// masada önceden açmış oyuncu
function acmis(G, i, perler) {
  const P = G.players[i];
  for (const ts of perler) {
    const a = meld(ts);
    G.table.push({ id: G.meldSeq++, owner: i, kind: 'series', type: a.type, items: a.items.map(x => Object.assign({ by: i }, x)) });
  }
  P.opened = true; P.openKind = 'seri'; P.openVal = sum(perler);
  if (P.openVal > G.maxSeries) { G.maxSeries = P.openVal; G.maxSeriesBy = P.name; }
}
// ortak kurulum
function hazirla(G, o) {
  G.gosterge = o.gosterge; G.okey = { c: o.gosterge.c, n: o.gosterge.n === 13 ? 1 : o.gosterge.n + 1 };
  G.table = []; G.meldSeq = 1;
  const dolgu = []; for (let k = 0; k < 24; k++) dolgu.push(T(k % 4, 1 + (k * 5) % 13));
  G.deck = dolgu.concat(o.deste || []);   // son eleman destenin üstü
  G.players.forEach(P => { P.hand = []; P.discards = []; P.penLog = []; P.penalty = 0; P.opened = false; P.acted = false; });
  benim(G).slots = o.ben;
  for (const k of Object.keys(o.botlar || {})) G.players[k].hand = o.botlar[k];
  G.starter = 0; G.turn = 0; G.turnNo = 5; G.phase = o.faz || 'discard';
  benim(G).acted = G.phase === 'discard';
}

// ---------------- dersler ----------------
function rekorlu() {
  const y5 = T(Y, 5), y6 = T(Y, 6), hazir = G => puan(G) >= 151;
  return {
    ad: 'Rekorlu', cfg: { mode: 'klasik', pen: { ...KAPALI, rekor: true } },
    kur: G => hazirla(G, {
      gosterge: T(S, 1), faz: 'draw', deste: [y6],
      ben: istaka([T(S, 10), T(S, 11), T(S, 12), T(S, 13), null, T(M, 9), T(M, 10), T(M, 11), T(M, 12), T(M, 13), null, T(K, 13), T(S, 13), T(Y, 13)], [T(K, 3), T(M, 5), null, T(Y, 4), y5]),
    }),
    adimlar: [
      { poz: 'rekor', metin: 'Rekorlu masada büyük açana ödül var. Perlerin 140 puan. Parlayan desteye dokun, bir taş çek.', hedef: 'deste',
        izin: (G, h, a) => (h === 'hDraw' && a[0] === 'deck' ? null : 'Önce parlayan desteye dokunup bir taş çek.'), bitti: G => G.phase === 'discard' },
      { poz: 'rekor', metin: 'Sarı 6 geldi! Onu tut, sarı 5\'in hemen sağına bırak.', tas: [y6], goz: sagi(y5),
        izin: () => 'Önce sarı 6\'yı sarı 5\'in hemen sağına koy.', bitti: hazir },
      { poz: 'rekor', metin: 'Perlerin 155 puan oldu. Şimdi "Seri Aç"a bas!', hedef: 'seri',
        izin: (G, h, a) => (h !== 'hOpen' || a[0] !== 'seri' ? 'Şimdi "Seri Aç"a bas.' : hazir(G) ? null : 'Perin bozuldu. Sarı 6\'yı yine sarı 5\'in sağına koy.'), bitti: G => benim(G).opened },
      { poz: 'bitis', son: true, metin: 'Rekor! 155 ile açtın, ödülün ' + fmt(GM.recordReward('seri', 155)) + ': bu kadar puan hesabından silinir. 161 ve üstüyle açsaydın ' + fmt(GM.recordReward('seri', 161)) + ' olurdu. 7 çift ' + fmt(GM.recordReward('cift', 7)) + ', 8 çift ' + fmt(GM.recordReward('cift', 8)) + ' kazandırır. Senden yüksek açan çıkarsa ödül ona geçer.' },
    ],
  };
}

function yandan() {
  const s7 = T(S, 7);
  const ayse = { 10: [T(K, 10), T(K, 11), T(K, 12), T(K, 13)], 20: [T(M, 10), T(M, 11), T(M, 12), T(M, 13)], 30: [T(S, 5), T(S, 6)] };
  return {
    ad: 'Yandan açma cezalı', cfg: { mode: 'klasik', pen: { ...KAPALI, yanAc: true }, names: ['Sen', 'Ayşe', 'Mehmet', 'Ali'] },
    kur: G => hazirla(G, {
      gosterge: T(Y, 2),
      ben: istaka([T(M, 2), T(S, 3), null, s7, null, T(Y, 9), T(M, 12)], [T(K, 11), T(Y, 1)]),
      botlar: { 1: [...ayse[10], ...ayse[20], ...ayse[30], T(Y, 1), T(M, 4)] },
    }),
    botOyna: async (i, G) => {
      const P = G.players[i], ben = benim(G), ust = ben.discards[ben.discards.length - 1];
      await bekle(1200); if (!suruyor(G)) return;
      if (i !== 1 || !ust || ust.id !== s7.id) { G.dur = true; GM.H.render(); return; }
      GM.takeSide(1); GM.H.sfx('draw'); GM.H.render();
      await bekle(900); if (!suruyor(G)) return;
      GM.openSeries(1, [meld(ayse[10]), meld(ayse[20]), meld([...ayse[30], s7])]);
      GM.H.sfx('open'); G.dur = true; GM.H.render();
    },
    adimlar: [
      { poz: 'yandan', metin: 'Sıra sende. Siyah 7\'yi tut, sağdaki parlayan yere bırak.', tas: [s7], hedef: 'at',
        izin: (G, h, a) => (h === 'hDiscard' && a[0] === s7.id ? null : 'Bu derste siyah 7\'yi at: tut, sağdaki parlayan yere bırak.'), bitti: G => G.turn !== 0 },
      { poz: 'yandan', metin: 'Bakalım Ayşe ne yapacak…', bitti: G => benim(G).penLog.some(e => e.k === 'side') },
      { poz: 'yardim', son: true, metin: 'Ayşe attığın 7\'yi yandan alıp elini açtı. Sana taşın 10 katı ceza yazıldı: ' + fmt(GM.sidePenalty(7, 'seri')) + '. O taşla çift açsaydı 20 katı, ' + fmt(GM.sidePenalty(7, 'cift')) + ' olurdu. Rakibin işine yarayacak taşı atma!' },
    ],
  };
}

function hertas() {
  const k5 = T(K, 5), k3 = T(K, 3), k4 = T(K, 4);
  return {
    ad: 'Her taş cezalı', cfg: { mode: 'klasik', pen: { ...KAPALI, herTas: true }, names: ['Sen', 'Mehmet', 'Ayşe', 'Ali'] },
    kur: G => {
      hazirla(G, {
        gosterge: T(Y, 2),
        ben: istaka([T(M, 2), T(S, 6), null, k5, null, T(Y, 8), T(K, 11)], [T(S, 1), T(Y, 12)]),
        botlar: { 1: [k3, k4, T(Y, 1), T(M, 4)] },
      });
      acmis(G, 1, [[T(K, 10), T(K, 11), T(K, 12), T(K, 13)], [T(Y, 10), T(Y, 11), T(Y, 12), T(Y, 13)], [T(S, 9), T(M, 9), T(Y, 9)]]);
    },
    botOyna: async (i, G) => {
      const ben = benim(G), ust = ben.discards[ben.discards.length - 1];
      await bekle(1200); if (!suruyor(G)) return;
      if (i !== 1 || !ust || ust.id !== k5.id) { G.dur = true; GM.H.render(); return; }
      GM.takeSide(1); GM.H.sfx('draw'); GM.H.render();
      await bekle(900); if (!suruyor(G)) return;
      GM.layMelds(1, [meld([k3, k4, k5])]);
      GM.H.sfx('open'); G.dur = true; GM.H.render();
    },
    adimlar: [
      { poz: 'hertas', metin: 'Mehmet elini açmış. Kırmızı 5\'i tut, sağdaki parlayan yere at.', tas: [k5], hedef: 'at',
        izin: (G, h, a) => (h === 'hDiscard' && a[0] === k5.id ? null : 'Bu derste kırmızı 5\'i at: tut, sağdaki parlayan yere bırak.'), bitti: G => G.turn !== 0 },
      { poz: 'hertas', metin: 'Bakalım Mehmet ne yapacak…', bitti: G => benim(G).penLog.some(e => e.k === 'side') },
      { poz: 'yardim', son: true, metin: 'Mehmet\'in eli zaten açıktı, senin 5\'inle yeni per indirdi. Sana ' + fmt(GM.sidePenalty(5, 'seri')) + ' ceza! Çift indirseydi ' + fmt(GM.sidePenalty(5, 'cift')) + ' olurdu. Bu mod açıkken yandan açma cezası da yazılır.' },
    ],
  };
}

function okeyCalma() {
  const okey = T(S, 13, { wild: true }), k9 = T(K, 9), k8 = T(K, 8), k10 = T(K, 10);
  const yerinde = G => { const S0 = benim(G).slots, k = S0.indexOf(okey); return k > 0 && k % 15 > 0 && k % 15 < 14 && S0[k - 1] === k8 && S0[k + 1] === k10; };
  return {
    ad: 'Okey çalma cezası', cfg: { mode: 'klasik', pen: { ...KAPALI, okeyCal: true }, names: ['Sen', 'Ali', 'Ayşe', 'Mehmet'] },
    kur: G => {
      hazirla(G, {
        gosterge: T(S, 12),
        ben: istaka([T(Y, 10), T(Y, 11), T(Y, 12), T(Y, 13), null, T(M, 10), T(M, 11), T(M, 12), T(M, 13), null, k8, okey, k10], [T(K, 4), T(S, 6)]),
        botlar: { 1: [k9, T(S, 2), T(M, 6)] },
      });
      acmis(G, 1, [[T(S, 8), T(S, 9), T(S, 10), T(S, 11)], [T(K, 9), T(S, 9), T(M, 9), T(Y, 9)], [T(K, 7), T(S, 7), T(M, 7), T(Y, 7)]]);
    },
    botOyna: async (i, G) => {
      await bekle(1200); if (!suruyor(G)) return;
      const m = G.table.find(x => x.owner === 0 && x.items.some(it => it.t === okey));
      if (i !== 1 || !m) { G.dur = true; GM.H.render(); return; }
      const P = G.players[1];
      GM.drawFromDeck(1); GM.H.render();
      await bekle(800); if (!suruyor(G)) return;
      const joker = GM.swapOkey(1, m, m.items.findIndex(it => it.t === okey), k9);
      P.hand.splice(P.hand.indexOf(k9), 1); P.hand.push(joker);
      G.dur = true; GM.H.render();
    },
    adimlar: [
      { poz: 'okey', metin: 'Okey siyah 13: ters duran beyaz taş o. Kırmızı 8 ile 10\'un arasında 9 yerine geçiyor. "Seri Aç"a bas!', hedef: 'seri',
        izin: (G, h, a) => (h !== 'hOpen' || a[0] !== 'seri' ? 'Şimdi "Seri Aç"a bas.' : !yerinde(G) ? 'Okeyi (beyaz taş) kırmızı 8 ile kırmızı 10\'un arasına koy.' : puan(G) < 101 ? 'Perlerin bozuldu, taşları yan yana diz.' : null), bitti: G => benim(G).opened },
      { poz: 'okey', metin: 'Elini açtın. Şimdi bir taşını tut, sağdaki parlayan yere at.', hedef: 'at',
        izin: (G, h) => (h === 'hDiscard' ? null : 'Elini açtın. Şimdi bir taşını sağdaki parlayan yere at.'), bitti: G => G.turn !== 0 },
      { poz: 'okey', metin: 'Bakalım Ali ne yapacak…', bitti: G => benim(G).penLog.some(e => e.k === 'okey') },
      { poz: 'yardim', son: true, metin: 'Ali gerçek kırmızı 9\'u koyup okeyini aldı. Sana ' + fmt(GM.OKEY_STEAL) + ' ceza! Okeyi sen ya da eşin alsaydı ceza olmazdı. Okeyli per indirirken iki kez düşün.' },
    ],
  };
}

function gosterge() {
  const y12 = T(Y, 12), benY12 = T(Y, 12), ikiz = T(K, 11), aldi = G => !!benim(G).sideTile;
  return {
    ad: 'Gösterge', cfg: { mode: 'klasik', hands: 4, pen: { ...KAPALI, gosterge: true, yanAc: true }, names: ['Sen', 'Ahmet', 'Mehmet', 'Ali'] },
    kur: G => {
      hazirla(G, {
        gosterge: T(K, 11), faz: 'draw',
        ben: istaka([T(K, 9), T(K, 9), null, T(S, 2), T(S, 2), null, T(Y, 6), T(Y, 6), null, ikiz, T(S, 1), null, benY12], [T(M, 13)]),
      });
      G.players[3].discards = [y12];
    },
    adimlar: [
      { poz: 'gosterge', metin: 'Ortadaki gösterge kırmızı 11 ve eşi sende! Taş çekmeden önce parlayan kırmızı 11\'e parmağını basılı tut.', tas: [ikiz],
        izin: (G, h) => (h === 'announceGost' ? null : 'Önce parlayan kırmızı 11\'e basılı tut. Taş çekince gösterge söylenemez.'), bitti: G => benim(G).gostSaid },
      { poz: 'gosterge', metin: G => (aldi(G) ? 'Sarı 12 geldi. Onu tut, öbür sarı 12\'nin hemen yanına bırak.' : 'Kırmızı 11 artık çiftte joker: siyah 1 ile çift oldu. Soldaki parlayan sarı 12\'yi tut, ıstakandaki sarı 12\'nin yanına bırak.'),
        hedef: G => (aldi(G) ? null : 'yan'), tas: G => (aldi(G) ? [y12] : []), goz: sagi(benY12),
        izin: (G, h, a) => (h === 'hDraw' && a[0] === 'side' && !aldi(G) ? null : aldi(G) ? 'Sarı 12\'yi öbür sarı 12\'nin hemen yanına koy.' : 'Desteden çekme. Soldaki parlayan sarı 12\'yi al.'), bitti: G => aldi(G) && ciftSay(G) >= 5 },
      { poz: 'gosterge', metin: '5 çiftin hazır. "Çift Aç"a bas!', hedef: 'cift',
        izin: (G, h, a) => (h !== 'hOpen' || a[0] !== 'cift' ? 'Şimdi "Çift Aç"a bas.' : ciftSay(G) >= 5 ? null : 'Çiftlerin bozuldu, eş taşları yan yana koy.'), bitti: G => benim(G).opened },
      { poz: 'bitis', son: true, metin: 'Çift açtın! Göstergenin 10 katı puanından silindi: ' + fmt(GM.gostReward(11, 4)) + ' (4 el ve üstü oyunlarda). Attığı taşla açtığın Ali\'ye 12×20 = ' + fmt(GM.sidePenalty(12, 'cift')) + ' ceza. Yandan aldığın taşı göstergeyle çift yapsaydın ceza yazılmazdı.' },
    ],
  };
}

function yardimli() {
  return {
    ad: 'Yardımlı – Yardımsız', cfg: { mode: 'klasik', hard: false, pen: { ...KAPALI } },
    kur: G => hazirla(G, {
      gosterge: T(Y, 1),
      ben: istaka([T(K, 9), T(K, 10), T(K, 11), T(K, 12), null, T(S, 13), T(M, 13), T(Y, 13), null, T(M, 7), T(M, 8), T(M, 9)], [T(S, 3), T(Y, 6)]),
    }),
    adimlar: [
      { poz: 'yardim', metin: 'Yardımlı masada perlerin altında yeşil çizgi olur, açış puanın da "Seri Aç"ta yazar. "Seri Aç"a bas!', bitti: G => benim(G).opened },
      { poz: 'bitis', son: true, metin: 'Aferin! Yardımsız masada çizgi, puan ve "Tümünü İşle" yok; hepsini sen hesaplarsın. Yeni başlıyorsan yardımlı otur.' },
    ],
  };
}

function katlamali() {
  return {
    ad: 'Katlamalı – Katlamasız', cfg: { mode: 'katlamali', pen: { ...KAPALI }, names: ['Sen', 'Mehmet', 'Ayşe', 'Ali'] },
    kur: G => {
      hazirla(G, {
        gosterge: T(Y, 1),
        ben: istaka([T(S, 8), T(S, 9), T(S, 10), T(S, 11), null, T(K, 12), T(M, 12), T(Y, 12), null, T(M, 7), T(M, 8), T(M, 9), T(M, 10)], [T(K, 3), T(M, 11), null, T(Y, 6)]),
      });
      acmis(G, 1, [[T(K, 10), T(K, 11), T(K, 12), T(K, 13)], [T(S, 10), T(S, 11), T(S, 12), T(S, 13)], [T(Y, 5), T(Y, 6), T(Y, 7)]]);
    },
    adimlar: [
      { poz: 'katla', metin: 'Katlamalı masa: Mehmet 110 ile açtı, sen en az ' + GM.needOf('katlamali', 'seri', 110) + ' açmalısın. Perlerin 108. Mavi 11\'i mavi 7–10\'un sağına sürükle.', bitti: G => E.rackAnalysis(benim(G).slots).points >= 111, kontrol: G => benim(G).pend && 'Önce mavi 11\'i ekle! Sağdaki "Geri Topla"ya basıp taşlarını geri al, sonra tekrar dene.' },
      { poz: 'katla', metin: 'Perlerin 119 oldu. Şimdi "Seri Aç"a bas!', bitti: G => benim(G).opened },
      { poz: 'bitis', son: true, metin: 'Açtın! Katlamasızda 101 puan ya da 5 çift yeterdi. Katlamalıda en yüksek açılışı geçmelisin; çiftle açıldıysa daha fazla çift lazım. Eşli oyunda eşinin açılışı sayılmaz.' },
    ],
  };
}

const YAPICI = [rekorlu, yandan, hertas, okeyCalma, gosterge];
const DERS_SAYISI = YAPICI.length;

// k. dersi başlatmak için masa ve oyun ayarı
function dersKur(k) {
  const d = YAPICI[k]();
  const cfg = Object.assign({ mode: 'klasik', hands: 1, team: false, speed: 'normal', hard: false, names: ['Sen', 'Ahmet', 'Mehmet', 'Ayşe'] }, d.cfg, { egitim: { k, ad: d.ad, adimlar: d.adimlar }, kur: d.kur, botOyna: d.botOyna || (async (i, G) => { G.dur = true; }) });
  const table = { id: 'egitim' + k + '_' + Date.now(), salon: 0, bet: 0, hands: cfg.hands, team: false, mode: cfg.mode, hard: !!cfg.hard, pen: cfg.pen, egitim: true };
  return { table, cfg };
}

module.exports = { dersKur, DERS_SAYISI };
