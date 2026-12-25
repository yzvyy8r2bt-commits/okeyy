// Oyunun tüm yazıları tek yazı tipiyle: Alfa Slab One (tek kalınlık; fontWeight/fontStyle yok sayılır)
import React from 'react';
import { Text as RNText, StyleSheet } from 'react-native';

export const YAZI = { ad: 'AlfaSlabOne', hazir: false };
export const yaziDosya = { AlfaSlabOne: require('../assets/font/AlfaSlabOne-Regular.ttf') };

export const Text = React.forwardRef(function Text(p, ref) {
  if (!YAZI.hazir) return <RNText ref={ref} {...p} />;   // includeFontPadding: Android yazının üstüne altına pay ekliyor; dar kutuda yazının altı kesiliyordu (iPhone'da yok)
  const st = StyleSheet.flatten(p.style) || {};
  const { fontWeight, fontFamily, fontStyle, ...rest } = st;
  return <RNText ref={ref} {...p} style={[rest, { fontFamily: YAZI.ad, includeFontPadding: false }]} />;
});
