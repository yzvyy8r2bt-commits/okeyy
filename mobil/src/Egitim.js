// İlk açılış eğitimi: kahvehane amcası 7 kuralı çok kısa, tek dokunuşluk hamlelerle anlatır.
// Puan ve ceza tutarları oyunun kendi kural işlevlerinden gelir (engine.js / game.js).
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Pressable, Animated, Modal, useWindowDimensions } from 'react-native';
import { Btn, NUM_FONT } from './ui';
import TileFace, { TileBack } from './Tile';
import { DOKU, AMCA } from './media';
import * as L from './lobby';
const E = require('./engine');
const GM = require('./game');

const K = 0, S = 1, M = 2, Y = 3;   // kırmızı, siyah, mavi, sarı
let _id = 9000;
const T = (c, n, x) => Object.assign({ id: _id++, c, n, fake: false, wild: false }, x || {});
const val = ts => { const m = E.analyzeMeld(ts); return m ? m.value : 0; };
const sum = ps => ps.reduce((a, p) => a + val(p), 0);
const fmt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);

// her adım: bir hamle (cek / indir / at / gost) ya da sonuç gösterimi (anlat)
function adimlar() {
  const masa = [[T(S, 10), T(S, 11), T(S, 12), T(S, 13)], [T(M, 9), T(M, 10), T(M, 11), T(M, 12), T(M, 13)], [T(K, 13), T(S, 13), T(Y, 13)]];
  const m0 = sum(masa), cekilen = T(Y, 6), per = [T(Y, 4), T(Y, 5), cekilen], top = m0 + val(per);
  const k7 = T(K, 7), m5 = T(M, 5), okey = T(Y, 10, { wild: true }), okPer = [T(K, 8), okey, T(K, 10)], g4 = T(M, 4), ikiz = T(M, 4);
  const yPer = [T(K, 3), T(K, 4), T(K, 5)], kat = [[T(Y, 11), T(Y, 12), T(Y, 13)], [T(K, 13), T(M, 13), T(Y, 13)], [T(S, 8), T(S, 9), T(S, 10), T(S, 11)]];
  const need = GM.needOf('katlamali', 'seri', 110);
  return [
    { baslik: 'Hoş geldin evlat!', poz: 'selam', t: 'anlat', metin: 'Bizim masalarda 101 cezalı oynanır. Ceza modlarını hemen, oynayarak öğretiyorum. Hadi başlayalım!' },

    { baslik: 'Rekorlu', poz: 'rekor', t: 'cek', metin: 'Masada ' + m0 + ' puanlık perlerin var. Desteden bir taş çek.', masa, masaAd: 'Senin perlerin · ' + m0, el: [T(Y, 4), T(Y, 5), T(S, 2)], cekilen },
    { baslik: 'Rekorlu', poz: 'rekor', t: 'indir', metin: 'Sarı 6 geldi! Sarı 4–5–6 perini indir.', masa, masaAd: 'Senin perlerin · ' + m0, el: [per[0], per[1], cekilen, T(S, 2)], sec: per.map(t => t.id) },
    { baslik: 'Rekor!', poz: 'rekor', t: 'anlat', metin: 'Toplam ' + top + ' oldu, 151\'i geçtin: ödül ' + fmt(GM.recordReward('seri', top)) + ' senin! 161 ve üstü olsaydı ' + fmt(GM.recordReward('seri', 161)) + ' olurdu. 7 çiftle açana ' + fmt(GM.recordReward('cift', 7)) + ', 8 çifte ' + fmt(GM.recordReward('cift', 8)) + '. Senden yüksek açan çıkarsa ödül ona geçer.', masa: [...masa, per], masaAd: 'Senin perlerin · ' + top, ceza: { tutar: GM.recordReward('seri', top), kime: 'Sana ödül' } },

    { baslik: 'Yandan açma cezalı', poz: 'yandan', t: 'at', metin: 'Kırmızı 7\'yi at.', rakip: 'Ayşe', el: [k7, T(M, 2), T(S, 11)], hedef: k7.id },
    { baslik: 'Yandan açma cezalı', poz: 'yandan', t: 'anlat', metin: 'Ayşe senin 7\'ni aldı, onunla elini açtı. Sana taşın 10 katı ceza: ' + fmt(GM.sidePenalty(7, 'seri')) + '. Çift açsaydı 20 katı, ' + fmt(GM.sidePenalty(7, 'cift')) + ' olurdu.', rakip: 'Ayşe', rakipNot: 'Elini açtı', masa: [[T(K, 5), T(K, 6), T(K, 7)]], masaAd: 'Ayşe açtı', ceza: { tutar: GM.sidePenalty(7, 'seri'), kime: 'Sana ceza' } },

    { baslik: 'Her taş cezalı', poz: 'hertas', t: 'at', metin: 'Mehmet\'in eli açık. Mavi 5\'i at.', rakip: 'Mehmet', rakipNot: 'Eli açık', el: [m5, T(K, 12), T(S, 3)], hedef: m5.id },
    { baslik: 'Her taş cezalı', poz: 'hertas', t: 'anlat', metin: 'Mehmet eli açıkken senin 5\'inle yeni per indirdi. Bu modda yine ceza: ' + fmt(GM.sidePenalty(5, 'seri')) + '. Çift indirseydi ' + fmt(GM.sidePenalty(5, 'cift')) + ' olurdu. Bu mod açıkken yandan açma cezası da açıktır.', rakip: 'Mehmet', rakipNot: 'Yeni per indirdi', masa: [[T(M, 3), T(M, 4), T(M, 5)]], masaAd: 'Mehmet indirdi', ceza: { tutar: GM.sidePenalty(5, 'seri'), kime: 'Sana ceza' } },

    { baslik: 'Okey çalma cezası', poz: 'okey', t: 'indir', metin: 'Gösterge sarı 9, okey sarı 10. Okeyli perini indir.', gosterge: T(Y, 9), el: [okPer[0], okey, okPer[2], T(S, 4)], sec: okPer.map(t => t.id) },
    { baslik: 'Okey çalma cezası', poz: 'okey', t: 'anlat', metin: 'Ali gerçek kırmızı 9\'u koyup okeyini aldı: sana ' + fmt(GM.OKEY_STEAL) + ' ceza! Okeyi sen ya da eşin alsaydı ceza olmazdı. Okeyli per indirirken iki kez düşün.', gosterge: T(Y, 9), rakip: 'Ali', rakipNot: 'Okeyini aldı', masa: [[T(K, 8), T(K, 9), T(K, 10)]], masaAd: 'Senin perin', ceza: { tutar: GM.OKEY_STEAL, kime: 'Sana ceza' } },

    { baslik: 'Gösterge', poz: 'gosterge', t: 'gost', metin: 'Gösterge mavi 4, eşi sende! Taş çekmeden o taşa basılı tut.', gosterge: g4, el: [T(K, 9), ikiz, T(S, 1)], hedef: ikiz.id },
    { baslik: 'Gösterge bende!', poz: 'gosterge', t: 'anlat', metin: 'Aferin! Gösterge artık çiftte joker gibi. 4 el ve üstü oyunlarda göstergenin 10 katı puanından silinir: ' + fmt(GM.gostReward(4, 4)) + '.', gosterge: g4, ceza: { tutar: GM.gostReward(4, 4), kime: 'Puanından silinir' } },

    { baslik: 'Yardımlı – Yardımsız', poz: 'yardim', t: 'indir', yardim: true, metin: 'Yardımlı masada perler yeşil çizgiyle görünür. Çizgili peri indir.', el: [...yPer, T(M, 12), T(Y, 1)], sec: yPer.map(t => t.id) },
    { baslik: 'Yardımlı – Yardımsız', poz: 'yardim', t: 'anlat', metin: 'Yardımsız masada çizgi, açış puanı ve "Tümünü İşle" yok; hepsini sen hesaplarsın. Yeni başlıyorsan yardımlı otur.' },

    { baslik: 'Katlamalı – Katlamasız', poz: 'katla', t: 'indir', metin: 'Katlamalı masa: Mehmet 110 ile açtı. Senin elin ' + sum(kat) + ', geçiyorsun. Elini aç!', rakip: 'Mehmet', rakipNot: '110 ile açtı', el: kat.flat(), sec: kat.flat().map(t => t.id), dugme: 'Aç' },
    { baslik: 'Katlamalı – Katlamasız', poz: 'katla', t: 'anlat', metin: 'Katlamalıda masadaki en yüksek açılışı geçmelisin: en az ' + need + '. Çiftle açıldıysa daha fazla çift lazım. Katlamasızda 101 puan ya da 5 çift yeter. Eşli oyunda eşinin açılışı sayılmaz.' },

    { baslik: 'Hepsi bu kadar!', poz: 'bitis', t: 'anlat', son: true, metin: 'Unutursan lobideki "Ceza Modları Bilgisi"ne bak. Hadi, çayını al da masaya otur!' },
  ];
}

export const egitimTamam = () => !!L.wallet().egitim;

export default function Egitim({ visible, onClose }) {
  const { width: W, height: H } = useWindowDimensions();
  const u = Math.min(H / 100, W / 188);
  const A = useRef(null); if (!A.current) A.current = adimlar();
  const [i, setI] = useState(0);
  const [ipucu, setIpucu] = useState('');
  const [bitti, setBitti] = useState(false);   // cek adımında taş geldi mi
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => { if (visible) setI(egitimTamam() ? 0 : Math.min(L.wallet().egtAdim || 0, A.current.length - 1)); }, [visible]);
  useEffect(() => { setIpucu(''); setBitti(false); fade.setValue(0); Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }).start(); }, [i, visible]);
  if (!visible) return null;

  const N = A.current.length, a = A.current[i];
  const kapat = () => { const w = L.wallet(); w.egitim = true; w.egtAdim = 0; L.saveWallet(); onClose && onClose(); };
  const ileri = () => { if (i + 1 >= N) return kapat(); const w = L.wallet(); if (!w.egitim) { w.egtAdim = i + 1; L.saveWallet(); } setI(i + 1); };

  const tw = 8.4 * u, th = 10.6 * u, tfs = 6 * u;
  const Tas = ({ t, s = 1, hedef, onPress, onLongPress, line }) => (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={400} disabled={!onPress && !onLongPress}>
      <TileFace tile={t} w={tw * s} h={th * s} fs={tfs * s} glow={hedef} mark={line ? 'meld' : null} />
      {t.wild ? <Text allowFontScaling={false} style={{ position: 'absolute', bottom: -2.4 * u * s, alignSelf: 'center', color: '#ffd36b', fontWeight: '900', fontSize: 1.8 * u * s }}>OKEY</Text> : null}
    </Pressable>
  );
  const Grup = ({ ts, s = 0.8 }) => <View style={{ flexDirection: 'row', gap: 0.3 * u, padding: 0.5 * u, borderRadius: u, backgroundColor: 'rgba(0,0,0,0.18)' }}>{ts.map(t => <Tas key={t.id} t={t} s={s} />)}</View>;
  const Etiket = ({ children }) => <Text allowFontScaling={false} style={{ color: '#f3dcb0', fontWeight: '800', fontSize: 1.8 * u, marginTop: 0.6 * u }}>{children}</Text>;

  // hamleler: yanlışta sadece kısa bir ipucu, ceza yok
  const cek = () => {
    if (a.t === 'cek' && !bitti) { setBitti(true); setTimeout(ileri, 700); }
    else if (a.t === 'gost') setIpucu('Önce göstergeyi söyle! Taş çekince söyleyemezsin.');
  };
  const tasBas = t => {
    if (a.t === 'at') return t.id === a.hedef ? ileri() : setIpucu('Parlayan taşı at.');
    if (a.t === 'gost') return setIpucu('Dokunma, parmağını parlayan taşın üstünde biraz tut.');
    if (a.t === 'cek') return setIpucu('Önce desteden taş çek.');
    if (a.t === 'indir') return setIpucu('Parlayan taşlar hazır, "' + (a.dugme || 'İndir') + '" düğmesine bas.');
  };
  const tasTut = t => { if (a.t === 'gost') { if (t.id === a.hedef) ileri(); else setIpucu('Bu değil, parlayan mavi 4\'e basılı tut.'); } };

  const el = a.el ? (a.t === 'cek' && bitti ? [...a.el, a.cekilen] : a.el) : null;
  const hedefMi = t => (a.t === 'at' || a.t === 'gost') ? t.id === a.hedef : a.t === 'indir' ? a.sec.includes(t.id) : (a.t === 'cek' && bitti && t.id === a.cekilen.id);
  const amcaH = H * 0.66;

  return (
    <Modal visible transparent animationType="fade" supportedOrientations={['landscape', 'landscape-left', 'landscape-right']} onRequestClose={kapat}>
      <View style={{ flex: 1, backgroundColor: '#1a0c06' }}>
        <Image source={DOKU.acilis} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: W, height: H }} />
        <View style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, backgroundColor: 'rgba(10,4,0,0.6)' }} />
        <Animated.View style={{ position: 'absolute', right: W * 0.02, bottom: 0, height: amcaH, width: amcaH * 0.8, opacity: fade }}>
          <Image source={AMCA[ipucu ? 'yardim' : a.poz]} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
        </Animated.View>

        <View style={{ position: 'absolute', left: W * 0.04, top: H * 0.04, bottom: H * 0.04, width: W * 0.68 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.4 * u }}>
            <Text allowFontScaling={false} style={{ color: '#ffc93c', fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.6 * u }}>{a.baslik}</Text>
            <View style={{ flex: 1, height: 1.2 * u, borderRadius: u, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
              <View style={{ width: ((i + 1) / N) * 100 + '%', height: '100%', backgroundColor: '#ffc93c' }} />
            </View>
            {!a.son ? <Btn u={u} sm label="Geç" onPress={kapat} /> : null}
          </View>
          <Animated.View style={{ marginTop: 1.4 * u, opacity: fade }}>
            <View style={{ backgroundColor: ipucu ? '#fff0ec' : '#fffaf0', borderRadius: 3 * u, paddingVertical: 1.6 * u, paddingHorizontal: 2.6 * u, borderWidth: 0.5 * u, borderColor: ipucu ? '#e5402a' : '#e2b55a' }}>
              <Text allowFontScaling={false} style={{ color: '#2b1a10', fontWeight: '800', fontSize: 2.9 * u, lineHeight: 3.9 * u }}>{ipucu || a.metin}</Text>
            </View>
            <View style={{ position: 'absolute', right: -2.6 * u, top: 2.4 * u, width: 0, height: 0, borderTopWidth: 2 * u, borderBottomWidth: 2 * u, borderLeftWidth: 3 * u, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: ipucu ? '#fff0ec' : '#fffaf0' }} />
          </Animated.View>
          <View style={{ flex: 1, marginTop: 1.4 * u, padding: 1.6 * u, borderRadius: 2.4 * u, backgroundColor: 'rgba(9,72,40,0.85)', borderWidth: 0.4 * u, borderColor: '#d9a441', gap: 1.2 * u }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 2 * u, flexWrap: 'wrap' }}>
              {a.gosterge ? <View style={{ alignItems: 'center' }}><Tas t={a.gosterge} s={0.85} /><Etiket>GÖSTERGE</Etiket></View> : null}
              {a.t === 'cek' || a.t === 'gost' ? (
                <Pressable onPress={cek} style={({ pressed }) => ({ alignItems: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                  <View style={a.t === 'cek' && !bitti ? { borderRadius: 1.4 * u, borderWidth: 0.5 * u, borderColor: '#ffc93c', padding: 0.3 * u } : null}>
                    <TileBack w={tw * 0.85} h={th * 0.85} fs={tfs * 0.85} count={47} hot={a.t === 'cek' && !bitti} />
                  </View>
                  <Etiket>{a.t === 'cek' ? 'DOKUN, ÇEK' : 'DESTE'}</Etiket>
                </Pressable>
              ) : null}
              {a.rakip ? (
                <View style={{ paddingHorizontal: 2 * u, paddingVertical: 1.2 * u, borderRadius: 2 * u, backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 0.3 * u, borderColor: '#d9a441' }}>
                  <Text allowFontScaling={false} style={{ color: '#fff3dc', fontWeight: '900', fontSize: 2.8 * u }}>{a.rakip}</Text>
                  {a.rakipNot ? <Text allowFontScaling={false} style={{ color: '#ffc93c', fontWeight: '800', fontSize: 2 * u }}>{a.rakipNot}</Text> : null}
                </View>
              ) : null}
              {a.ceza ? (
                <View style={{ paddingHorizontal: 2.4 * u, paddingVertical: 1 * u, borderRadius: 2 * u, backgroundColor: a.ceza.tutar > 0 ? '#b3261e' : '#1f8a4c', borderWidth: 0.4 * u, borderColor: '#ffd36b' }}>
                  <Text allowFontScaling={false} style={{ color: '#fff', fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.6 * u }}>{fmt(a.ceza.tutar)}</Text>
                  <Text allowFontScaling={false} style={{ color: '#ffe9c2', fontWeight: '800', fontSize: 1.9 * u }}>{a.ceza.kime}</Text>
                </View>
              ) : null}
            </View>
            {a.masa ? (
              <View>
                {a.masaAd ? <Text allowFontScaling={false} style={{ color: '#f3dcb0', fontWeight: '800', fontSize: 2 * u, marginBottom: 0.6 * u }}>{a.masaAd}</Text> : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 1 * u }}>{a.masa.map((g, k) => <Grup key={k} ts={g} />)}</View>
              </View>
            ) : null}
          </View>
          <View style={{ marginTop: 1.2 * u, flexDirection: 'row', alignItems: 'center', gap: 1.4 * u, minHeight: th + 2.4 * u }}>
            {el ? (
              <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 0.5 * u, padding: 1.2 * u, borderRadius: 1.6 * u }}>
                <Image source={DOKU.istaka} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', borderRadius: 1.6 * u }} />
                {el.map(t => <Tas key={t.id} t={t} hedef={hedefMi(t)} line={a.yardim && a.sec.includes(t.id)} onPress={() => tasBas(t)} onLongPress={() => tasTut(t)} />)}
              </View>
            ) : <View style={{ flex: 1 }} />}
            {a.t === 'indir' ? <Btn u={u} pri label={a.dugme || 'İndir'} onPress={ileri} style={{ minWidth: 18 * u }} /> : null}
            {a.t === 'anlat' ? <Btn u={u} pri label={a.son ? 'Hadi oyuna!' : 'Devam'} onPress={ileri} style={{ minWidth: 20 * u }} /> : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}
