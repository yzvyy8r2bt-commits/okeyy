// Ceza eğitimleri: gerçek oyun masasında, gerçek oyun kurallarıyla hazırlanmış kısa senaryolar.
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
  const y6 = T(Y, 6);
  return {
    ad: 'Rekorlu', cfg: { mode: 'klasik', pen: { ...KAPALI, rekor: true } },
    kur: G => hazirla(G, {
      gosterge: T(S, 1), faz: 'draw', deste: [y6],
      ben: istaka([T(S, 10), T(S, 11), T(S, 12), T(S, 13), null, T(M, 9), T(M, 10), T(M, 11), T(M, 12), T(M, 13), null, T(K, 13), T(S, 13), T(Y, 13)], [T(K, 3), T(M, 5), null, T(Y, 4), T(Y, 5)]),
    }),
    adimlar: [
      { poz: 'rekor', metin: 'Rekorlu masada büyük açana ödül var! Perlerin 140 puan. Önce desteye dokunup bir taş çek.', bitti: G => G.phase === 'discard' },
      { poz: 'rekor', metin: 'Sarı 6 geldi! Onu tutup sarı 4–5\'in hemen sağına sürükle.', bitti: G => E.rackAnalysis(benim(G).slots).points >= 151, kontrol: G => benim(G).opened && 'Önce sarı 6\'yı perin yanına koymalıydın.' },
      { poz: 'rekor', metin: 'Perlerin 155 oldu. Şimdi "Seri Aç"a bas!', bitti: G => benim(G).opened },
      { poz: 'bitis', son: true, metin: 'Rekor! 155 açtın, ödül ' + GM.recordReward('seri', 155) + ' senin. 161 ve üstü açsaydın ' + GM.recordReward('seri', 161) + ' olurdu. 7 çifte ' + GM.recordReward('cift', 7) + ', 8 çifte ' + GM.recordReward('cift', 8) + '. Senden yüksek açan çıkarsa ödül ona geçer.' },
    ],
  };
}

function yandan() {
  const k7 = T(K, 7);
  const ayse = { 10: [T(S, 10), T(S, 11), T(S, 12), T(S, 13)], 20: [T(M, 10), T(M, 11), T(M, 12), T(M, 13)], 30: [T(K, 5), T(K, 6)] };
  return {
    ad: 'Yandan açma cezalı', cfg: { mode: 'klasik', pen: { ...KAPALI, yanAc: true }, names: ['Sen', 'Ayşe', 'Mehmet', 'Ali'] },
    kur: G => hazirla(G, {
      gosterge: T(Y, 2),
      ben: istaka([T(M, 2), T(S, 4), null, k7, null, T(Y, 9), T(M, 12)], [T(K, 11), T(S, 1)]),
      botlar: { 1: [...ayse[10], ...ayse[20], ...ayse[30], T(Y, 1), T(M, 4)] },
    }),
    botOyna: async (i, G) => {
      const P = G.players[i], ben = benim(G), ust = ben.discards[ben.discards.length - 1];
      await bekle(1200);
      if (i !== 1 || !ust || ust.id !== k7.id) { G.dur = true; GM.H.render(); return; }
      GM.takeSide(1); GM.H.sfx('draw'); GM.H.render(); await bekle(900);
      GM.openSeries(1, [meld(ayse[10]), meld(ayse[20]), meld([...ayse[30], k7])]);
      GM.H.sfx('open'); GM.H.banner('AYŞE EL AÇTI', 'senin 7\'nle', 'info');
      G.dur = true; GM.H.render();
    },
    adimlar: [
      { poz: 'yandan', metin: 'Sıra sende. Parmağınla kırmızı 7\'yi tut ve ıstakanın sağındaki atma yerine sürükle.', bitti: G => benim(G).discards.length > 0, kontrol: G => { const d = benim(G).discards; return d.length && d[d.length - 1].id !== k7.id && 'Kırmızı 7\'yi atmalıydın.'; } },
      { poz: 'yandan', metin: 'Bakalım Ayşe ne yapacak…', bitti: G => benim(G).penLog.some(e => e.k === 'side') },
      { poz: 'bitis', son: true, metin: 'Ayşe senin attığın 7 ile elini açtı: sana ' + GM.sidePenalty(7, 'seri') + ' ceza (taşın 10 katı)! O taşla çift açsaydı 20 katı, ' + GM.sidePenalty(7, 'cift') + ' olurdu.' },
    ],
  };
}

function hertas() {
  const m5 = T(M, 5), m3 = T(M, 3), m4 = T(M, 4);
  return {
    ad: 'Her taş cezalı', cfg: { mode: 'klasik', pen: { ...KAPALI, herTas: true }, names: ['Sen', 'Mehmet', 'Ayşe', 'Ali'] },
    kur: G => {
      hazirla(G, {
        gosterge: T(Y, 2),
        ben: istaka([T(K, 2), T(S, 6), null, m5, null, T(Y, 8), T(K, 11)], [T(S, 1), T(Y, 12)]),
        botlar: { 1: [m3, m4, T(Y, 1), T(K, 4)] },
      });
      acmis(G, 1, [[T(K, 10), T(K, 11), T(K, 12), T(K, 13)], [T(Y, 10), T(Y, 11), T(Y, 12), T(Y, 13)], [T(S, 9), T(M, 9), T(Y, 9)]]);
    },
    botOyna: async (i, G) => {
      const ben = benim(G), ust = ben.discards[ben.discards.length - 1];
      await bekle(1200);
      if (i !== 1 || !ust || ust.id !== m5.id) { G.dur = true; GM.H.render(); return; }
      GM.takeSide(1); GM.H.sfx('draw'); GM.H.render(); await bekle(900);
      GM.layMelds(1, [meld([m3, m4, m5])]);
      GM.H.sfx('open'); GM.H.banner('MEHMET PER İNDİRDİ', 'senin 5\'inle', 'info');
      G.dur = true; GM.H.render();
    },
    adimlar: [
      { poz: 'hertas', metin: 'Mehmet elini çoktan açmış. Sen mavi 5\'i tut ve atma yerine sürükle.', bitti: G => benim(G).discards.length > 0, kontrol: G => { const d = benim(G).discards; return d.length && d[d.length - 1].id !== m5.id && 'Mavi 5\'i atmalıydın.'; } },
      { poz: 'hertas', metin: 'Bakalım Mehmet ne yapacak…', bitti: G => benim(G).penLog.some(e => e.k === 'side') },
      { poz: 'bitis', son: true, metin: 'Mehmet eli açıkken senin 5\'inle yeni per indirdi: sana ' + GM.sidePenalty(5, 'seri') + ' ceza! Çift indirseydi ' + GM.sidePenalty(5, 'cift') + ' olurdu. Bu mod açıkken yandan açma cezası da yazılır.' },
    ],
  };
}

function okeyCalma() {
  const okey = T(Y, 10, { wild: true }), k9 = T(K, 9);
  return {
    ad: 'Okey çalma cezası', cfg: { mode: 'klasik', pen: { ...KAPALI, okeyCal: true }, names: ['Sen', 'Ali', 'Ayşe', 'Mehmet'] },
    kur: G => {
      hazirla(G, {
        gosterge: T(Y, 9),
        ben: istaka([T(S, 10), T(S, 11), T(S, 12), T(S, 13), null, T(M, 10), T(M, 11), T(M, 12), T(M, 13), null, T(K, 8), okey, T(K, 10)], [T(K, 4), T(S, 6)]),
        botlar: { 1: [k9, T(S, 2), T(M, 6)] },
      });
      acmis(G, 1, [[T(Y, 3), T(Y, 4), T(Y, 5), T(Y, 6), T(Y, 7)], [T(K, 12), T(S, 12), T(M, 12)], [T(K, 1), T(S, 1), T(M, 1), T(Y, 1)]]);
    },
    botOyna: async (i, G) => {
      await bekle(1200);
      const m = G.table.find(x => x.owner === 0 && x.items.some(it => it.t === okey));
      if (i !== 1 || !m) { G.dur = true; GM.H.render(); return; }
      const P = G.players[1];
      GM.drawFromDeck(1); GM.H.render(); await bekle(800);
      const joker = GM.swapOkey(1, m, m.items.findIndex(it => it.t === okey), k9);
      P.hand.splice(P.hand.indexOf(k9), 1); P.hand.push(joker);
      GM.H.banner('ALİ OKEYİNİ ALDI', 'yerine kırmızı 9 koydu', 'bad');
      G.dur = true; GM.H.render();
    },
    adimlar: [
      { poz: 'okey', metin: 'Gösterge sarı 9, yani okey sarı 10. Okeyli perin hazır: kırmızı 8 – okey – kırmızı 10. "Seri Aç"a bas!', bitti: G => benim(G).opened },
      { poz: 'okey', metin: 'Elini açtın. Şimdi elindeki bir taşı atma yerine sürükle.', bitti: G => benim(G).discards.length > 0 },
      { poz: 'okey', metin: 'Bakalım Ali ne yapacak…', bitti: G => benim(G).penLog.some(e => e.k === 'okey') },
      { poz: 'bitis', son: true, metin: 'Ali gerçek kırmızı 9\'u koyup okeyini aldı: sana +' + GM.OKEY_STEAL + ' ceza! Okeyi sen ya da eşin alsaydı ceza olmazdı. Okeyli per indirirken iki kez düşün.' },
    ],
  };
}

function gosterge() {
  const y12 = T(Y, 12);
  return {
    ad: 'Gösterge', cfg: { mode: 'klasik', hands: 4, pen: { ...KAPALI, gosterge: true, yanAc: true }, names: ['Sen', 'Ahmet', 'Mehmet', 'Ali'] },
    kur: G => {
      hazirla(G, {
        gosterge: T(M, 4), faz: 'draw',
        ben: istaka([T(K, 9), T(K, 9), null, T(S, 2), T(S, 2), null, T(Y, 6), T(Y, 6), null, T(M, 4), T(S, 1), null, T(Y, 12)], [T(K, 13)]),
      });
      G.players[3].discards = [y12];
    },
    adimlar: [
      { poz: 'gosterge', metin: 'Ortadaki gösterge mavi 4. Eşi sende! Taş çekmeden önce mavi 4\'e parmağını basılı tut.', bitti: G => benim(G).gostSaid, kontrol: G => benim(G).acted && !benim(G).gostSaid && 'Taş çektin; gösterge sadece taş çekmeden söylenebilir.' },
      { poz: 'gosterge', metin: 'Gösterge bende! Mavi 4 artık çiftte joker: kırmızı 1 ile çift oldu. Ama gösterge sadece ELİNDEKİ taşlarla çift olur, yandan alınan taşla olmaz. Soldaki Ali\'nin attığı sarı 12\'yi tut, ıstakandaki sarı 12\'nin hemen yanına bırak.', bitti: G => benim(G).sideTile && E.rackAnalysis(benim(G).slots).pairs.length >= 5, kontrol: G => benim(G).acted && !benim(G).sideTile && 'Desteden çektin; sarı 12\'yi yandan almalıydın.' },
      { poz: 'gosterge', metin: 'Sarı 12\'ler çift oldu, gösterge + kırmızı 1 ile birlikte 5 çiftin var. "Çift Aç"a bas!', bitti: G => benim(G).opened },
      { poz: 'bitis', son: true, metin: 'Çift açtın! Yandan aldığın sarı 12\'yi göstergeyle değil kendi eşiyle çift yaptın; yandan alınan taş göstergeyle çift yapılamaz. Ali\'ye yandan açma cezası yazıldı: 12×20 = 240. 4 el ve üstü oyunlarda göstergenin 10 katı puanından da silinir: ' + GM.gostReward(4, 4) + '.' },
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
