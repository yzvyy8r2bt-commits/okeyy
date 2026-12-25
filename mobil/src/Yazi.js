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

export const Text = React.forwardRef(function Text(p, ref) {
  const Y = Platform.OS === 'android' && p.adjustsFontSizeToFit ? Sigan : RNText;
  if (!YAZI.hazir) return <Y ref={ref} {...p} />;   // includeFontPadding: Android yazının üstüne altına pay ekliyor; dar kutuda yazının altı kesiliyordu (iPhone'da yok)
  const st = StyleSheet.flatten(p.style) || {};
  const { fontWeight, fontFamily, fontStyle, ...rest } = st;
  return <Y ref={ref} {...p} style={[rest, { fontFamily: YAZI.ad, includeFontPadding: false }]} />;
});
