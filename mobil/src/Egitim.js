// Zorunlu, uygulamalı eğitim: kahvehane amcası 7 kuralı taşlarla öğretir, sonunda sınav var.
// Puan ve ceza hesapları oyunun kendi kural işlevleriyle yapılır (engine.js / game.js).
// İlerleme cüzdana kaydedilir; eğitim bitmeden masaya oturulamaz (LobbyScreen'deki kilit).
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Pressable, Animated, Modal, ScrollView, useWindowDimensions } from 'react-native';
import { Btn, NUM_FONT } from './ui';
import TileFace, { TileBack } from './Tile';
import { DOKU, AMCA } from './media';
import * as L from './lobby';
const E = require('./engine');
const GM = require('./game');

// ---------- taşlar ----------
const K = 0, S = 1, M = 2, Y = 3;   // kırmızı, siyah, mavi, sarı
let _id = 9000;
const T = (c, n, x) => Object.assign({ id: _id++, c, n, fake: false, wild: false }, x || {});
const RENK = ['kırmızı', 'siyah', 'mavi', 'sarı'];
const meldVal = ts => { const m = E.analyzeMeld(ts); return m ? m.value : 0; };
const sum = ps => ps.reduce((a, p) => a + meldVal(p), 0);
const fmt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);

// seçilen taşlar geçerli bir per mi? (sıra önemli değil; oyundaki gibi sıralayıp bakar)
function perOf(sel) {
  if (sel.length < 3) return null;
  return E.analyzeMeld(sel) || E.analyzeMeld(E.sortTiles ? E.sortTiles(sel.slice()) : sel);
}

// ---------- dersler ----------
// adım türleri: anlat (gösterim), sec (taş seçip indir), at (taş at), soru (seçenek), gost (göstergeyi basılı tut)
function dersler() {
  // 1) REKORLU
  const r1 = [T(S, 10), T(S, 11), T(S, 12), T(S, 13)], r2 = [T(M, 9), T(M, 10), T(M, 11), T(M, 12), T(M, 13)], r3 = [T(K, 13), T(S, 13), T(Y, 13)];
  const rekorMasa = [r1, r2, r3], rekorTop = sum(rekorMasa);   // 140
  const rekor = {
    id: 'rekor', ad: 'Rekorlu', poz: 'rekor',
    adimlar: [
      { t: 'anlat', metin: 'Rekorlu masada büyük açana ödül var. Masada ' + rekorTop + ' puanlık perlerin duruyor. Hadi biraz daha büyütelim!', masa: rekorMasa, masaAd: 'Senin perlerin · ' + rekorTop },
      {
        t: 'sec', metin: 'Elinden bir per daha seç ve indir. Toplamın 151 ile 160 arasında olsun.', masa: rekorMasa, masaAd: 'Senin perlerin · ' + rekorTop,
        el: [T(Y, 4), T(Y, 5), T(Y, 6), T(K, 10), T(K, 11), T(K, 12), T(S, 2), T(M, 7)],
        kontrol: sel => {
          const m = perOf(sel); if (!m) return 'Dur bakalım evlat, bu taşlar per olmuyor. Aynı renkte sıralı ya da aynı sayıda farklı renk olmalı.';
          const top = rekorTop + m.value, od = GM.recordReward('seri', top);
          if (top < 151) return 'Toplam ' + top + ' oldu, 151\'e yetmez.';
          if (top > 160) return 'Toplam ' + top + ' oldu. Bu 161 ve üstü; ödül ' + fmt(od) + ' olurdu. Şimdi 151–160 arasını bul.';
          return true;
        },
        dogru: sel => 'Aferin! Toplam ' + (rekorTop + perOf(sel).value) + ' oldu. 151–160 arası açana ödül ' + fmt(GM.recordReward('seri', rekorTop + perOf(sel).value)) + '!',
      },
      { t: 'soru', metin: 'Peki kırmızı 10–11–12\'yi indirseydin toplam 173 olurdu. Ödül ne olurdu?', secenek: opts([fmt(GM.recordReward('seri', 173)), '−101', '0']), aciklama: '161 ve üstü açan ' + fmt(GM.recordReward('seri', 173)) + ' kazanır.' },
      { t: 'soru', metin: 'Çiftle de rekor var. 7 çiftle açarsan ödül ne olur?', secenek: opts([fmt(GM.recordReward('cift', 7)), '−202', '0']), aciklama: '7 çift ' + fmt(GM.recordReward('cift', 7)) + ', 8 ve üstü çift ' + fmt(GM.recordReward('cift', 8)) + '.' },
      { t: 'soru', metin: 'Ya 8 çiftle açarsan?', secenek: opts([fmt(GM.recordReward('cift', 8)), '−101', '0']), aciklama: '8 ve üstü çift ' + fmt(GM.recordReward('cift', 8)) + '.' },
      {
        t: 'soru', metin: 'Sen 155 ile açtın, ödül sendeydi. Sonra Mehmet 165 ile açtı. Ödül şimdi kimde?',
        secenek: opts(['Mehmet\'e geçti (' + fmt(GM.recordReward('seri', 165)) + ')', 'Bende kaldı (−101)', 'İkimizde de']),
        aciklama: 'Senden yüksek açan çıkınca ödül ona geçer, seninki silinir.',
      },
      { t: 'anlat', poz: 'bitis', metin: 'Güzel! Artık Rekorlu kuralını biliyorsun.' },
    ],
  };

  // 2) YANDAN AÇMA
  const y7 = T(K, 7);
  const yandan = {
    id: 'yandan', ad: 'Yandan açma', poz: 'yandan',
    adimlar: [
      { t: 'anlat', metin: 'Attığın taşı sağındaki oyuncu alır da o taşla elini açarsa, ceza SANA yazılır. Hadi görelim.', rakip: 'Ayşe' },
      { t: 'at', metin: 'Elindeki kırmızı 7\'yi at.', rakip: 'Ayşe', el: [y7, T(M, 2), T(S, 11), T(Y, 5), T(S, 4)], kontrol: t => (t.n === 7 && t.c === K) || 'Bu değil evlat, kırmızı 7\'yi at.' },
      { t: 'anlat', metin: 'Ayşe senin 7\'ni aldı, kırmızı 5–6–7 ile elini açtı!', rakip: 'Ayşe', rakipNot: 'Elini açtı', masa: [[T(K, 5), T(K, 6), T(K, 7)]], masaAd: 'Ayşe açtı', ceza: { kime: 'Sana', tutar: GM.sidePenalty(7, 'seri') } },
      { t: 'soru', metin: 'Ayşe o 7 ile seri değil de çift açsaydı ceza kaç olurdu?', secenek: opts([fmt(GM.sidePenalty(7, 'cift')), fmt(GM.sidePenalty(7, 'seri')), '0']), aciklama: 'Çift açarsa taşın 20 katı: 7 × 20 = ' + GM.sidePenalty(7, 'cift') + '.' },
      { t: 'soru', metin: '9 attın, rakip onunla seri açtı. Ceza?', secenek: opts([fmt(GM.sidePenalty(9, 'seri')), fmt(GM.sidePenalty(9, 'cift')), '+9']), aciklama: 'Seri açarsa taşın 10 katı: 9 × 10 = ' + GM.sidePenalty(9, 'seri') + '.' },
      { t: 'soru', metin: 'Masada işlemeyen bir 9 attın. Rakip aldı ama elini açmadı, sadece eline koydu. Ceza?', secenek: opts(['0', '+90', '+180']), aciklama: 'Ceza, o taşla el açılırsa yazılır. Açmadıysa ceza yok.' },
      { t: 'anlat', poz: 'bitis', metin: 'Aferin! Yandan açma cezasını öğrendin.' },
    ],
  };

  // 3) HER TAŞ CEZALI
  const hertas = {
    id: 'hertas', ad: 'Her taş cezalı', poz: 'hertas',
    adimlar: [
      { t: 'anlat', metin: 'Bu modda rakip elini çoktan açmış olsa bile, attığın taşla yeni per ya da çift indirirse ceza yine sana yazılır.', rakip: 'Mehmet', rakipNot: 'Eli açık' },
      { t: 'at', metin: 'Mehmet\'in eli açık. Elindeki mavi 5\'i at.', rakip: 'Mehmet', rakipNot: 'Eli açık', el: [T(M, 5), T(K, 12), T(S, 3), T(Y, 9)], kontrol: t => (t.n === 5 && t.c === M) || 'Bu değil, mavi 5\'i at.' },
      { t: 'anlat', metin: 'Mehmet senin 5\'ini aldı, mavi 3–4–5 diye yeni bir per indirdi.', rakip: 'Mehmet', rakipNot: 'Yeni per indirdi', masa: [[T(M, 3), T(M, 4), T(M, 5)]], masaAd: 'Mehmet indirdi', ceza: { kime: 'Sana', tutar: GM.sidePenalty(5, 'seri') } },
      { t: 'soru', metin: 'Aynı 5 ile çift indirseydi ceza kaç olurdu?', secenek: opts([fmt(GM.sidePenalty(5, 'cift')), fmt(GM.sidePenalty(5, 'seri')), '0']), aciklama: 'Çiftte 20 katı: 5 × 20 = ' + GM.sidePenalty(5, 'cift') + '.' },
      {
        t: 'soru', metin: 'Yandan açma cezasıyla farkı ne?',
        secenek: opts(['Her taşta, eli açık oyuncu yeni per/çift indirse de ceza yazılır', 'İkisi tamamen aynı', 'Her taş cezalıda hiç ceza yok']),
        aciklama: 'Yandan açma sadece o taşla el açılınca; her taş cezalıda eli açık oyuncunun yeni indirdiği her per/çift için de ceza var. Bu mod açıkken yandan açma da açıktır.',
      },
      { t: 'anlat', poz: 'bitis', metin: 'İşte bu! Her taş cezalı da tamam.' },
    ],
  };

  // 4) OKEY ÇALMA
  const gOk = T(Y, 9), okey = T(Y, 10, { wild: true });
  const okeyD = {
    id: 'okey', ad: 'Okey çalma', poz: 'okey',
    adimlar: [
      { t: 'anlat', metin: 'Gösterge sarı 9, yani okey sarı 10. Okey her taşın yerine geçer.', gosterge: gOk },
      {
        t: 'sec', metin: 'Okeyi kullanarak kırmızı 8 – (okey) – 10 perini seç ve indir.', gosterge: gOk,
        el: [T(K, 8), okey, T(K, 10), T(S, 4), T(M, 12)],
        kontrol: sel => {
          const m = perOf(sel); if (!m) return 'Bu taşlar per olmuyor. Kırmızı 8, okey ve kırmızı 10\'u seç.';
          if (!sel.some(t => t.wild)) return 'Okeyi de kullanmalısın.';
          return true;
        },
        dogru: () => 'Aferin! Okey burada kırmızı 9 yerine geçti.',
      },
      { t: 'anlat', metin: 'Dikkat! Ali gerçek kırmızı 9\'u koyup okeyini aldı.', gosterge: gOk, rakip: 'Ali', rakipNot: 'Okeyini aldı', masa: [[T(K, 8), T(K, 9), T(K, 10)]], masaAd: 'Senin perin', ceza: { kime: 'Sana', tutar: GM.OKEY_STEAL } },
      { t: 'soru', metin: 'Okeyini eşin alsaydı ceza kaç olurdu?', secenek: opts(['0', '+' + GM.OKEY_STEAL, '−101']), aciklama: 'Eşin alırsa ceza yok.' },
      { t: 'soru', metin: 'Kendi okeyini sen geri alırsan?', secenek: opts(['0', '+' + GM.OKEY_STEAL, '+202']), aciklama: 'Kendi okeyini alırsan ceza yok.' },
      { t: 'anlat', poz: 'bitis', metin: 'Okeyli per indirirken iki kez düşün!' },
    ],
  };

  // 5) GÖSTERGE
  const g4 = T(M, 4), ikiz = T(M, 4);
  const gost = {
    id: 'gosterge', ad: 'Gösterge', poz: 'gosterge',
    adimlar: [
      { t: 'anlat', metin: 'Ortadaki taş gösterge: mavi 4. Eşi sende varsa el başında, taş çekmeden söylersin.', gosterge: g4 },
      { t: 'gost', metin: 'İlk taşı çekmeden, elindeki göstergenin eşine basılı tut.', gosterge: g4, el: [T(K, 9), ikiz, T(S, 1), T(Y, 12), T(M, 8)], ikiz: ikiz },
      {
        t: 'sec', adet: 2, metin: 'Gösterge artık çiftte joker gibi. Göstergeyi kullanarak bir çift seç.', gosterge: g4,
        el: [T(Y, 12), Object.assign({}, ikiz, { id: _id++, gost: true }), T(S, 1), T(K, 9)],
        kontrol: sel => {
          if (sel.length !== 2) return 'Çift iki taştır, iki taş seç.';
          if (!E.isPair(sel[0], sel[1])) return 'Bu ikisi çift olmuyor.';
          if (!sel.some(t => t.gost)) return 'Göstergeyi kullanmalısın.';
          return true;
        },
        dogru: () => 'Aferin! Gösterge yanındaki taşla çift oldu.',
      },
      { t: 'soru', metin: '4 el oynanan masada gösterge mavi 4. Puanından kaç silinir?', gosterge: g4, secenek: opts([fmt(GM.gostReward(4, 4)), '−4', '−400']), aciklama: '4 el ve üstü oyunlarda göstergenin 10 katı silinir: ' + fmt(GM.gostReward(4, 4)) + '.' },
      { t: 'soru', metin: 'Gösterge 9 olsaydı (yine 4 el)?', secenek: opts([fmt(GM.gostReward(9, 4)), '−9', '−101']), aciklama: '9 × 10 = 90 silinir.' },
      { t: 'anlat', poz: 'bitis', metin: 'Göstergeyi kaçırma evlat, puan getirir!' },
    ],
  };

  // 6) YARDIMLI – YARDIMSIZ
  const yel = [T(K, 3), T(K, 4), T(K, 5), T(S, 9), T(M, 9), T(Y, 9), T(K, 12), T(M, 1)];
  const yz = [[T(Y, 6), T(Y, 7), T(Y, 8)], [T(K, 11), T(S, 11), T(M, 11)]];
  const yzEl = [T(S, 2), ...yz[0], T(M, 13), ...yz[1]], yzTop = sum(yz);
  const yardim = {
    id: 'yardim', ad: 'Yardımlı – Yardımsız', poz: 'yardim',
    adimlar: [
      { t: 'anlat', metin: 'Yardımlı masada perler yeşil çizgiyle gösterilir, açış puanın yazar; "Tümünü İşle" düğmesi de vardır.' },
      {
        t: 'sec', yardim: true, metin: 'Yeşil çizgili taşlardan bir per seç ve indir.', el: yel,
        kontrol: sel => perOf(sel) ? true : 'Bu taşlar per olmuyor. Altında yeşil çizgi olanlara bak.',
        dogru: sel => 'Aferin! Bu per ' + perOf(sel).value + ' puan.',
      },
      { t: 'soru', metin: 'Şimdi yardımsız masa: çizgi de puan da yok. Bu elden kaç puan açabilirsin?', el: yzEl, secenek: opts(['' + yzTop, '' + (yzTop - 6), '' + (yzTop + 12)]), aciklama: 'Sarı 6–7–8 = ' + meldVal(yz[0]) + ', üç tane 11 = ' + meldVal(yz[1]) + '. Toplam ' + yzTop + '.' },
      { t: 'anlat', poz: 'bitis', metin: 'Yeni başlıyorsan yardımlı masaya otur.' },
    ],
  };

  // 7) KATLAMALI – KATLAMASIZ
  const kA = [[T(S, 10), T(S, 11), T(S, 12), T(S, 13)], [T(K, 12), T(S, 12), T(M, 12)], [T(M, 5), T(M, 6), T(M, 7), T(M, 8)]];
  const kB = [[T(Y, 11), T(Y, 12), T(Y, 13)], [T(K, 13), T(M, 13), T(Y, 13)], [T(S, 8), T(S, 9), T(S, 10), T(S, 11)]];
  const need110 = GM.needOf('katlamali', 'seri', 110);
  const okA = sum(kA) >= need110, okB = sum(kB) >= need110;
  const takim = [{ i: 0, opened: false }, { i: 1, opened: true, openKind: 'seri', openVal: 105, name: 'Rakip' }, { i: 2, opened: true, openKind: 'seri', openVal: 120, name: 'Eşin' }, { i: 3, opened: false }];
  const takimNeed = GM.needOf('katlamali', 'seri', GM.topOpenOf(takim, 'seri', 0, true).v);
  const katla = {
    id: 'katla', ad: 'Katlamalı – Katlamasız', poz: 'katla',
    adimlar: [
      { t: 'anlat', metin: 'Katlamasızda elini açmak için ' + GM.needOf('klasik', 'seri', 0) + ' puan ya da ' + GM.needOf('klasik', 'cift', 0) + ' çift yeter.' },
      { t: 'soru', metin: 'Katlamasız masa: elinde 105 puanlık seri var. Açabilir misin?', secenek: opts(['Evet', 'Hayır']), aciklama: '101 ve üstü yeter.' },
      { t: 'soru', metin: 'Katlamasız masa: 4 çiftin var. Açabilir misin?', secenek: opts(['Hayır', 'Evet']), aciklama: 'Çiftle açmak için en az 5 çift lazım.' },
      {
        t: 'soru', metin: 'Katlamalı masa: Mehmet 110 ile açtı. Hangi elinle açabilirsin?', rakip: 'Mehmet', rakipNot: '110 ile açtı',
        secenek: [{ y: 'A elim (' + sum(kA) + ')', ok: okA, taslar: kA }, { y: 'B elim (' + sum(kB) + ')', ok: okB, taslar: kB }],
        aciklama: 'Katlamalıda masadaki en yüksek açılışı geçmelisin: en az ' + need110 + '.',
      },
      { t: 'soru', metin: 'Ayşe 6 çiftle açtı. Katlamalıda en az kaç çiftle açabilirsin?', secenek: opts(['' + GM.needOf('katlamali', 'cift', 6), '6', '5']), aciklama: 'Çiftle açıldıysa daha fazla çift lazım: en az ' + GM.needOf('katlamali', 'cift', 6) + '.' },
      { t: 'soru', metin: 'Eşli masa: eşin 120, rakibin 105 ile açtı. Katlamalıda en az kaç puanla açarsın?', secenek: opts(['' + takimNeed, '121', '101']), aciklama: 'Eşinin açılışı sayılmaz; rakibin 105\'ini geçmen yeter: ' + takimNeed + '.' },
      { t: 'anlat', poz: 'bitis', metin: 'Harika! Katlama işini de çözdün.' },
    ],
  };
  return [rekor, yandan, hertas, okeyD, gost, yardim, katla];
}

// sınav: karışık, uygulamalı; her soru bir derse bağlı
function sinav() {
  const m145 = [[T(S, 9), T(S, 10), T(S, 11), T(S, 12), T(S, 13)], [T(K, 13), T(M, 13), T(Y, 13)], [T(M, 10), T(M, 11), T(M, 12), T(M, 13)]];
  const top = sum(m145);
  const g7 = T(S, 7), ikiz = T(S, 7);
  return [
    {
      konu: 'rekor', t: 'sec', metin: 'Perlerin ' + top + ' puan. Toplamı 151–160 arası yapacak peri indir.', masa: m145, masaAd: 'Senin perlerin · ' + top,
      el: [T(Y, 11), T(Y, 12), T(Y, 13), T(K, 1), T(K, 2), T(K, 3), T(Y, 3), T(Y, 4), T(Y, 5), T(S, 6)],
      kontrol: sel => { const m = perOf(sel); if (!m) return 'Bu taşlar per olmuyor.'; const t = top + m.value; return (t >= 151 && t <= 160) || ('Toplam ' + t + '; 151–160 arası olmalı.'); },
      dogru: sel => 'Doğru! ' + (top + perOf(sel).value) + ' → ' + fmt(GM.recordReward('seri', top + perOf(sel).value)) + '.',
    },
    { konu: 'yandan', t: 'soru', metin: '8 attın, yandaki oyuncu onunla çift açtı. Ceza?', secenek: opts([fmt(GM.sidePenalty(8, 'cift')), fmt(GM.sidePenalty(8, 'seri')), '0']), aciklama: 'Çift açarsa taşın 20 katı.' },
    { konu: 'gosterge', t: 'gost', metin: 'Gösterge siyah 7. Taş çekmeden göstergeyi bildir.', gosterge: g7, el: [T(K, 2), T(Y, 7), ikiz, T(M, 11)], ikiz },
    { konu: 'katla', t: 'soru', metin: 'Katlamalı masa: rakip 125 ile açtı. En az kaç puanla açarsın?', secenek: opts(['' + GM.needOf('katlamali', 'seri', 125), '125', '101']), aciklama: 'En yüksek açılışı geçmelisin.' },
    { konu: 'okey', t: 'soru', metin: 'Perdeki okeyini rakip gerçek taşı koyup aldı. Sana ceza?', secenek: opts(['+' + GM.OKEY_STEAL, '0', '+10']), aciklama: 'Okeyin rakibe giderse +101.' },
    { konu: 'hertas', t: 'soru', metin: 'Her taş cezalı masa: eli açık rakip attığın 6\'yı alıp yeni per indirdi. Ceza?', secenek: opts([fmt(GM.sidePenalty(6, 'seri')), '0', fmt(GM.sidePenalty(6, 'cift'))]), aciklama: 'Yeni per: taşın 10 katı.' },
    { konu: 'yardim', t: 'soru', metin: 'Yardımsız masada açış puanını kim hesaplar?', secenek: opts(['Ben hesaplarım', 'Oyun gösterir']), aciklama: 'Yardımsızda çizgi de puan da yok.' },
  ];
}
// ilk seçenek doğrudur; karıştırılır
function opts(list) {
  const a = list.map((y, k) => ({ y, ok: k === 0 }));
  for (let i = a.length - 1; i > 0; i--) { const j = (i * 7 + list.join('').length) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const GECME = 0.8;   // sınav başarı oranı

// ---------- ilerleme (cüzdanda kalıcı) ----------
function ilerleme() {
  const w = L.wallet();
  if (!w.egt) w.egt = { bitti: [], ders: null, adim: 0 };
  return w.egt;
}
const kaydet = () => L.saveWallet();
export const egitimTamam = () => !!L.wallet().egitim;

// ---------- görünüm ----------
export default function Egitim({ visible, onClose, onDone }) {
  const { width: W, height: H } = useWindowDimensions();
  const u = Math.min(H / 100, W / 188);
  const D = useRef(null); if (!D.current) D.current = dersler();
  const SN = useRef(null); if (!SN.current) SN.current = sinav();
  const [, re] = useState(0); const refresh = () => re(x => x + 1);
  const P = ilerleme();
  const [hub, setHub] = useState(true);
  const [sel, setSel] = useState([]);
  const [msg, setMsg] = useState(null);      // { ok, t }
  const [atilan, setAtilan] = useState(null);
  const [cozuldu, setCozuldu] = useState(false);
  const [sonuc, setSonuc] = useState(null);  // sınav sonucu
  const fade = useRef(new Animated.Value(1)).current;
  const sinavHata = useRef({});

  useEffect(() => { if (visible) { setHub(P.ders == null); resetStep(); } }, [visible]);
  const resetStep = () => { setSel([]); setMsg(null); setAtilan(null); setCozuldu(false); fade.setValue(0); Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }).start(); };
  if (!visible) return null;

  const isSinav = P.ders === 'sinav';
  const ders = isSinav ? { id: 'sinav', ad: 'Final sınavı', poz: 'selam', adimlar: SN.current } : D.current.find(d => d.id === P.ders);
  const adim = ders && ders.adimlar[Math.min(P.adim, ders.adimlar.length - 1)];
  const tamamSay = P.bitti.length;

  const basla = id => { P.ders = id; P.adim = 0; if (id === 'sinav') sinavHata.current = {}; kaydet(); setHub(false); setSonuc(null); resetStep(); refresh(); };
  const ileri = () => {
    if (P.adim + 1 < ders.adimlar.length) { P.adim++; kaydet(); resetStep(); refresh(); return; }
    if (isSinav) return sinavBitir();
    if (!P.bitti.includes(ders.id)) P.bitti.push(ders.id);
    P.ders = null; P.adim = 0; kaydet(); setHub(true); resetStep(); refresh();
  };
  const yanlis = t => { setMsg({ ok: false, t }); if (isSinav && adim.konu) sinavHata.current[adim.konu] = true; };
  const dogru = t => { setMsg({ ok: true, t }); setCozuldu(true); };
  const sinavBitir = () => {
    const n = SN.current.length, hatali = Object.keys(sinavHata.current), oran = (n - hatali.length) / n;
    if (oran >= GECME) {
      const w = L.wallet(); w.egitim = true; P.ders = null; P.adim = 0; kaydet(); setSonuc({ ok: true, oran }); setHub(true); refresh();
    } else {
      // yanlış yapılan konuların dersleri tekrar açılır
      P.bitti = P.bitti.filter(id => !hatali.includes(id)); P.ders = null; P.adim = 0; kaydet();
      setSonuc({ ok: false, oran, hatali }); setHub(true); refresh();
    }
  };

  const tw = 7.6 * u, th = 9.6 * u, tfs = 5.4 * u;
  const Tas = ({ t, s = 1, on, onPress, onLongPress, line }) => (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={450} disabled={!onPress && !onLongPress} style={{ transform: [{ translateY: on ? -1.6 * u : 0 }] }}>
      <TileFace tile={t} w={tw * s} h={th * s} fs={tfs * s} glow={on} mark={line ? 'meld' : null} gb={t.gost} />
      {t.wild ? <Text allowFontScaling={false} style={{ position: 'absolute', bottom: -2.4 * u * s, alignSelf: 'center', color: '#ffd36b', fontWeight: '900', fontSize: 1.7 * u * s }}>OKEY</Text> : null}
    </Pressable>
  );
  const Grup = ({ ts, s = 0.8 }) => <View style={{ flexDirection: 'row', gap: 0.3 * u, padding: 0.5 * u, borderRadius: u, backgroundColor: 'rgba(0,0,0,0.18)' }}>{ts.map(t => <Tas key={t.id} t={t} s={s} />)}</View>;

  // yardımlı masada per çizgileri: oyunun kendi analiziyle
  const cizgili = (el) => { const ids = new Set(); const groups = [el.slice(0, 3), el.slice(3, 6)]; groups.forEach(g => { if (E.analyzeMeld(g)) g.forEach(t => ids.add(t.id)); }); return ids; };

  const poz = msg ? (msg.ok ? 'bitis' : 'yardim') : (adim && adim.poz) || (ders && ders.poz) || 'selam';

  // ----- merkez (masa) -----
  const Sahne = () => {
    if (!adim) return null;
    const ceza = adim.ceza;
    return (
      <View style={{ flex: 1, gap: 1.2 * u }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 1.6 * u, flexWrap: 'wrap' }}>
          {adim.gosterge ? (
            <View style={{ alignItems: 'center' }}>
              <Tas t={adim.gosterge} s={0.85} />
              <Text allowFontScaling={false} style={{ color: '#f3dcb0', fontWeight: '800', fontSize: 1.8 * u, marginTop: 0.6 * u }}>GÖSTERGE</Text>
            </View>
          ) : null}
          {adim.t === 'gost' ? (
            <Pressable onPress={() => yanlis('Dur! Önce göstergeyi söyle; taş çektikten sonra söyleyemezsin.')} style={{ alignItems: 'center' }}>
              <TileBack w={tw * 0.85} h={th * 0.85} fs={tfs * 0.85} count={48} />
              <Text allowFontScaling={false} style={{ color: '#f3dcb0', fontWeight: '800', fontSize: 1.8 * u, marginTop: 0.6 * u }}>DESTE (ÇEK)</Text>
            </Pressable>
          ) : null}
          {adim.rakip ? (
            <View style={{ paddingHorizontal: 2 * u, paddingVertical: 1.2 * u, borderRadius: 2 * u, backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 0.3 * u, borderColor: '#d9a441' }}>
              <Text allowFontScaling={false} style={{ color: '#fff3dc', fontWeight: '900', fontSize: 2.8 * u }}>{adim.rakip}</Text>
              {adim.rakipNot ? <Text allowFontScaling={false} style={{ color: '#ffc93c', fontWeight: '800', fontSize: 2 * u }}>{adim.rakipNot}</Text> : null}
            </View>
          ) : null}
          {atilan ? (
            <View style={{ alignItems: 'center' }}>
              <Tas t={atilan} s={0.85} />
              <Text allowFontScaling={false} style={{ color: '#f3dcb0', fontWeight: '800', fontSize: 1.8 * u, marginTop: 0.6 * u }}>ATTIĞIN</Text>
            </View>
          ) : null}
          {ceza ? (
            <View style={{ paddingHorizontal: 2.4 * u, paddingVertical: 1 * u, borderRadius: 2 * u, backgroundColor: ceza.tutar > 0 ? '#b3261e' : '#1f8a4c', borderWidth: 0.4 * u, borderColor: '#ffd36b' }}>
              <Text allowFontScaling={false} style={{ color: '#fff', fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.4 * u }}>{fmt(ceza.tutar)}</Text>
              <Text allowFontScaling={false} style={{ color: '#ffe9c2', fontWeight: '800', fontSize: 1.9 * u }}>{ceza.kime} ceza</Text>
            </View>
          ) : null}
        </View>
        {adim.masa ? (
          <View>
            {adim.masaAd ? <Text allowFontScaling={false} style={{ color: '#f3dcb0', fontWeight: '800', fontSize: 2 * u, marginBottom: 0.6 * u }}>{adim.masaAd}</Text> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 1 * u }}>{adim.masa.map((g, k) => <Grup key={k} ts={g} />)}</View>
          </View>
        ) : null}
        {cozuldu && adim.t === 'sec' && sel.length ? (
          <View>
            <Text allowFontScaling={false} style={{ color: '#7ef0c8', fontWeight: '800', fontSize: 2 * u, marginBottom: 0.6 * u }}>İndirdiğin</Text>
            <Grup ts={sel} />
          </View>
        ) : null}
        {adim.t === 'soru' && adim.el ? <View style={{ flexDirection: 'row', gap: 0.4 * u }}>{adim.el.map(t => <Tas key={t.id} t={t} s={0.85} />)}</View> : null}
        {adim.t === 'soru' ? (
          <View style={{ gap: 1 * u, marginTop: 'auto' }}>
            {adim.secenek.map((o, k) => (
              <Pressable key={k} disabled={cozuldu} onPress={() => (o.ok ? dogru('Doğru! ' + (adim.aciklama || '')) : yanlis('Olmadı evlat. ' + (adim.aciklama || '')))}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 1.4 * u, paddingVertical: 1.1 * u, paddingHorizontal: 2 * u, borderRadius: 2 * u, backgroundColor: cozuldu && o.ok ? 'rgba(47,191,91,0.35)' : pressed ? 'rgba(255,201,60,0.25)' : 'rgba(0,0,0,0.3)', borderWidth: 0.3 * u, borderColor: cozuldu && o.ok ? '#7ef0c8' : '#d9a441' })}>
                <Text allowFontScaling={false} style={{ color: '#fff3dc', fontWeight: '900', fontSize: 2.8 * u }}>{o.y}</Text>
                {o.taslar ? <View style={{ flexDirection: 'row', gap: 0.6 * u }}>{o.taslar.map((g, j) => <Grup key={j} ts={g} s={0.55} />)}</View> : null}
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  // ----- el (ıstaka) -----
  const El = () => {
    if (!adim || !adim.el || adim.t === 'soru') return null;
    const lines = adim.yardim ? cizgili(adim.el) : new Set();
    const el = adim.el.filter(t => !(atilan && t.id === atilan.id) && !(cozuldu && adim.t === 'sec' && sel.includes(t)));
    const tap = t => {
      if (cozuldu) return;
      if (adim.t === 'at') { const r = adim.kontrol(t); if (r === true) { setAtilan(t); dogru('Tamam, attın. Bakalım ne olacak…'); } else yanlis(r); return; }
      if (adim.t === 'gost') { yanlis('Basılı tutman lazım. Göstergenin eşini bul ve parmağını üstünde tut.'); return; }
      if (adim.t === 'sec') { setMsg(null); setSel(s => (s.includes(t) ? s.filter(x => x !== t) : [...s, t])); }
    };
    const uzun = t => {
      if (adim.t !== 'gost' || cozuldu) return;
      if (t.id === adim.ikiz.id) dogru('"Gösterge bende!" Aferin, tam zamanında söyledin.');
      else yanlis('Bu taş göstergenin eşi değil. Gösterge ' + RENK[adim.gosterge.c] + ' ' + adim.gosterge.n + '.');
    };
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.6 * u }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 0.5 * u, padding: 1.2 * u, borderRadius: 1.6 * u, minHeight: th + 2.6 * u }}>
          <Image source={DOKU.istaka} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', borderRadius: 1.6 * u }} />
          {el.map(t => <Tas key={t.id} t={t} on={sel.includes(t)} line={lines.has(t.id)} onPress={() => tap(t)} onLongPress={() => uzun(t)} />)}
        </View>
        {adim.t === 'sec' && !cozuldu ? (
          <Btn u={u} pri label="İndir" disabled={!sel.length} onPress={() => {
            if (adim.adet && sel.length !== adim.adet) return yanlis(adim.adet === 2 ? 'Çift iki taştır, iki taş seç.' : 'Doğru sayıda taş seç.');
            const r = adim.kontrol(sel); if (r === true) dogru(adim.dogru ? adim.dogru(sel) : 'Aferin!'); else { yanlis(r); }
          }} style={{ minWidth: 16 * u }} />
        ) : null}
        {adim.yardim ? <Text allowFontScaling={false} style={{ color: '#7ef0c8', fontWeight: '900', fontSize: 2.4 * u }}>Açış puanın: {yardimPuan(adim.el)}</Text> : null}
      </View>
    );
  };
  const yardimPuan = el => [el.slice(0, 3), el.slice(3, 6)].reduce((a, g) => a + meldVal(g), 0);

  // anlat adımlarında doğrudan devam; diğerlerinde doğru yapınca
  const devamOn = adim && (adim.t === 'anlat' || cozuldu);
  const metin = msg ? msg.t : adim ? adim.metin : '';

  const amcaH = H * 0.62;
  return (
    <Modal visible transparent animationType="fade" supportedOrientations={['landscape', 'landscape-left', 'landscape-right']} onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#1a0c06' }}>
        <Image source={DOKU.acilis} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: W, height: H }} />
        <View style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, backgroundColor: 'rgba(10,4,0,0.6)' }} />
        <Animated.View style={{ position: 'absolute', right: W * 0.02, bottom: 0, height: amcaH, width: amcaH * 0.8, opacity: fade }}>
          <Image source={AMCA[hub ? (sonuc ? (sonuc.ok ? 'bitis' : 'yardim') : 'selam') : poz]} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
        </Animated.View>

        {hub ? (
          // ----- ders listesi -----
          <View style={{ position: 'absolute', left: W * 0.05, top: H * 0.06, bottom: H * 0.05, width: W * 0.64 }}>
            <View style={{ backgroundColor: '#fffaf0', borderRadius: 3 * u, padding: 2.2 * u, borderWidth: 0.5 * u, borderColor: '#e2b55a' }}>
              <Text allowFontScaling={false} style={{ color: '#7a2e0e', fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4 * u }}>
                {sonuc ? (sonuc.ok ? 'Eğitim tamamlandı!' : 'Biraz daha çalışalım') : egitimTamam() ? 'Kahvehane dersleri' : 'Hoş geldin evlat!'}
              </Text>
              <Text allowFontScaling={false} style={{ color: '#2b1a10', fontWeight: '700', fontSize: 2.5 * u, lineHeight: 3.4 * u, marginTop: 0.6 * u }}>
                {sonuc ? (sonuc.ok ? 'Tebrikler, artık 101 Okey oynamaya hazırsın! Sınavı %' + Math.round(sonuc.oran * 100) + ' ile geçtin.' : 'Sınavda %' + Math.round(sonuc.oran * 100) + ' yaptın, %' + Math.round(GECME * 100) + ' lazım. Yanlış yaptığın dersleri tekrar et, sonra sınava yeniden gir.')
                  : egitimTamam() ? 'İstediğin dersi tekrar edebilirsin.' : 'Masaya oturmadan önce 7 kısa dersi bitir, sonra sınava gir. Taşlarla uygulayarak öğreneceksin.'}
              </Text>
              <View style={{ height: 1.4 * u, borderRadius: u, backgroundColor: 'rgba(0,0,0,0.12)', marginTop: 1.2 * u, overflow: 'hidden' }}>
                <View style={{ width: (egitimTamam() ? 100 : (tamamSay / (D.current.length + 1)) * 100) + '%', height: '100%', backgroundColor: '#2fbf5b' }} />
              </View>
            </View>
            <ScrollView style={{ marginTop: 1.4 * u }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 1.2 * u }}>
              {D.current.map((d, k) => {
                const ok = P.bitti.includes(d.id);
                return (
                  <Pressable key={d.id} onPress={() => basla(d.id)} style={({ pressed }) => ({ width: '31.5%', flexDirection: 'row', alignItems: 'center', gap: 1 * u, paddingVertical: 1.2 * u, paddingHorizontal: 1.4 * u, borderRadius: 2 * u, backgroundColor: ok ? 'rgba(47,191,91,0.3)' : 'rgba(0,0,0,0.45)', borderWidth: 0.3 * u, borderColor: ok ? '#7ef0c8' : '#d9a441', opacity: pressed ? 0.8 : 1 })}>
                    <Image source={AMCA[d.poz]} resizeMode="contain" style={{ width: 6 * u, height: 7 * u }} />
                    <View style={{ flex: 1 }}>
                      <Text allowFontScaling={false} style={{ color: '#ffc93c', fontWeight: '900', fontSize: 1.8 * u }}>{(k + 1) + '. DERS'}</Text>
                      <Text allowFontScaling={false} numberOfLines={2} style={{ color: '#fff3dc', fontWeight: '900', fontSize: 2.3 * u }}>{d.ad}</Text>
                    </View>
                    <Text allowFontScaling={false} style={{ color: ok ? '#7ef0c8' : '#f3dcb0', fontWeight: '900', fontSize: 3 * u }}>{ok ? '✓' : '›'}</Text>
                  </Pressable>
                );
              })}
              {(() => {
                const acik = P.bitti.length >= D.current.length;
                return (
                  <Pressable disabled={!acik} onPress={() => basla('sinav')} style={({ pressed }) => ({ width: '31.5%', alignItems: 'center', justifyContent: 'center', paddingVertical: 1.2 * u, borderRadius: 2 * u, backgroundColor: acik ? '#e9a20c' : 'rgba(0,0,0,0.45)', borderWidth: 0.3 * u, borderColor: '#ffd36b', opacity: acik ? (pressed ? 0.8 : 1) : 0.55 })}>
                    <Text allowFontScaling={false} style={{ color: acik ? '#3a1d00' : '#f3dcb0', fontWeight: '900', fontSize: 2.6 * u }}>FİNAL SINAVI</Text>
                    <Text allowFontScaling={false} style={{ color: acik ? '#3a1d00' : '#f3dcb0', fontWeight: '800', fontSize: 1.8 * u }}>{egitimTamam() ? 'Geçtin ✓' : acik ? 'Hazırsın!' : 'Önce 7 dersi bitir'}</Text>
                  </Pressable>
                );
              })()}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 1.2 * u, marginTop: 1.2 * u }}>
              {P.ders ? <Btn u={u} pri label="Kaldığın yerden devam" onPress={() => { setHub(false); resetStep(); }} /> : null}
              {egitimTamam() ? <Btn u={u} pri label={sonuc && sonuc.ok ? 'Oyuna Başla' : 'Lobiye dön'} onPress={() => { setSonuc(null); (sonuc && sonuc.ok && onDone ? onDone : onClose)(); }} style={{ minWidth: 26 * u }} />
                : <Btn u={u} label="Sonra devam ederim" onPress={onClose} />}
            </View>
          </View>
        ) : (
          // ----- ders ekranı -----
          <View style={{ position: 'absolute', left: W * 0.04, top: H * 0.04, bottom: H * 0.04, width: W * 0.68 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.4 * u }}>
              <Btn u={u} sm label="‹ Dersler" onPress={() => { setHub(true); refresh(); }} />
              <Text allowFontScaling={false} style={{ color: '#ffc93c', fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.4 * u }}>{ders.ad}</Text>
              <View style={{ flex: 1, height: 1.2 * u, borderRadius: u, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
                <View style={{ width: ((P.adim + (devamOn ? 1 : 0)) / ders.adimlar.length) * 100 + '%', height: '100%', backgroundColor: '#ffc93c' }} />
              </View>
            </View>
            {/* amcanın sözü */}
            <Animated.View style={{ marginTop: 1.4 * u, opacity: fade }}>
              <View style={{ backgroundColor: msg ? (msg.ok ? '#eafff1' : '#fff0ec') : '#fffaf0', borderRadius: 3 * u, paddingVertical: 1.6 * u, paddingHorizontal: 2.6 * u, borderWidth: 0.5 * u, borderColor: msg ? (msg.ok ? '#2fbf5b' : '#e5402a') : '#e2b55a' }}>
                <Text allowFontScaling={false} style={{ color: '#2b1a10', fontWeight: '800', fontSize: 2.8 * u, lineHeight: 3.8 * u }}>{metin}</Text>
              </View>
              <View style={{ position: 'absolute', right: -2.6 * u, top: 2.4 * u, width: 0, height: 0, borderTopWidth: 2 * u, borderBottomWidth: 2 * u, borderLeftWidth: 3 * u, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: msg ? (msg.ok ? '#eafff1' : '#fff0ec') : '#fffaf0' }} />
            </Animated.View>
            {/* masa */}
            <View style={{ flex: 1, marginTop: 1.4 * u, padding: 1.6 * u, borderRadius: 2.4 * u, backgroundColor: 'rgba(9,72,40,0.85)', borderWidth: 0.4 * u, borderColor: '#d9a441' }}>
              <Sahne />
            </View>
            <View style={{ marginTop: 1.2 * u, flexDirection: 'row', alignItems: 'center', gap: 1.4 * u }}>
              <View style={{ flex: 1 }}><El /></View>
              {devamOn ? <Btn u={u} pri label={P.adim + 1 >= ders.adimlar.length ? (isSinav ? 'Sınavı bitir' : 'Dersi bitir ✓') : 'Devam'} onPress={ileri} style={{ minWidth: 20 * u }} /> : null}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}
