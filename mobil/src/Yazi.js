// Oyunun tüm yazıları tek yazı tipiyle: Alfa Slab One (tek kalınlık; fontWeight/fontStyle yok sayılır)
import React, { useSyncExternalStore } from 'react';
import { Text as RNText, StyleSheet, Platform, AppState, Dimensions } from 'react-native';

export const YAZI = { ad: 'AlfaSlabOne', hazir: false };
export const yaziDosya = { AlfaSlabOne: require('../assets/font/AlfaSlabOne-Regular.ttf') };

// Android: kutusuna sığsın diye küçülen yazı (adjustsFontSizeToFit), pencere bir an daralınca küçülüyor ve bir daha büyümüyordu
// (tablette ana ekrana gidip dönünce "Ödülü Al", oyuncu adı ve masa kuralları minicik kalıyordu). Dönüşte bu yazılar baştan ölçülür.
const OLCU = { v: 0, d: new Set() };
if (Platform.OS === 'android') {
  let z = null;
  const yenile = () => { clearTimeout(z); z = setTimeout(() => { OLCU.v++; OLCU.d.forEach(f => f()); }, 400); };
  AppState.addEventListener('change', s => { if (s === 'active') yenile(); });
  Dimensions.addEventListener('change', yenile);
}
const abone = f => { OLCU.d.add(f); return () => { OLCU.d.delete(f); }; }, surum = () => OLCU.v;
const Sigan = React.forwardRef(function Sigan(p, ref) { const v = useSyncExternalStore(abone, surum, surum); return <RNText key={v} ref={ref} {...p} />; });

// Yazının genişliği (em): AlfaSlabOne'ın gerçek harf genişlikleri. boySigar: verilen genişliğe sığan en büyük boy (yazı hiç kesilmez)
const EN = {};
[['.,:;\'·', 0.24], [' j', 0.31], ['ıil!()f', 0.36], ['-Iİ/', 0.42], ['tsş1r', 0.52], ['cçz+ea3', 0.61], ['oöyF?xgğqvL257bdpJSŞkuüZ469', 0.68], ['hn8ECÇ0P', 0.73], ['BGĞTUÜYOÖVDRXAQK', 0.82], ['H%Nw', 0.94], ['mMW', 1.15]].forEach(([h, e]) => [...h].forEach(c => { EN[c] = e; }));
export const yaziEn = t => [...String(t)].reduce((a, c) => a + (EN[c] || 0.75), 0);
export const boySigar = (t, enCok, gen) => Math.min(enCok, gen / Math.max(0.1, yaziEn(t)));

// En küçük yazı: 9 punto. Bundan küçük istenen yazı 9'a çıkar (satır aralığı da aynı oranda). Kutusuna sığması gereken yazılar
// (adjustsFontSizeToFit) yine sığana kadar küçülür. "ufak" verilen yazı (resmin içindeki süs gibi) olduğu gibi kalır.
export const EN_AZ = 9;
const buyut = st => { const f = st.fontSize; if (!f || f >= EN_AZ) return st; return { ...st, fontSize: EN_AZ, ...(st.lineHeight ? { lineHeight: st.lineHeight * EN_AZ / f } : {}) }; };
// yazı kutusu (TextInput) için ortak yazı tipi
export const kutuYazi = () => (YAZI.hazir ? { fontFamily: YAZI.ad, fontWeight: 'normal', ...(Platform.OS === 'android' ? { includeFontPadding: false } : {}) } : null);
export const Text = React.forwardRef(function Text({ ufak, ...p }, ref) {
  const Y = Platform.OS === 'android' && p.adjustsFontSizeToFit ? Sigan : RNText;
  if (!YAZI.hazir) return <Y ref={ref} {...p} style={ufak ? p.style : buyut(StyleSheet.flatten(p.style) || {})} />;   // includeFontPadding: Android yazının üstüne altına pay ekliyor; dar kutuda yazının altı kesiliyordu (iPhone'da yok)
  const st = ufak ? StyleSheet.flatten(p.style) || {} : buyut(StyleSheet.flatten(p.style) || {});
  const { fontWeight, fontFamily, fontStyle, ...rest } = st;
  return <Y ref={ref} {...p} style={[rest, { fontFamily: YAZI.ad, includeFontPadding: false }]} />;
});
