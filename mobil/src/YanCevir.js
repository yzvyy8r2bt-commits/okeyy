// Yeni Android tabletlerde ve katlanır telefonlarda (Android 16+) "yalnız yatay" kilidi her pakette geçerli olmuyor:
// cihaz dik tutulunca oyun dik açılıyor, ıstakanın yarısı ekrandan taşıyordu. Ekran dik kalırsa oyuncuya söylenir; yan çevirince kendiliğinden kaybolur.
import { RENK } from './renk';
import React, { useEffect, useState } from 'react';
import { View, Image, Platform, useWindowDimensions } from 'react-native';
import { Text } from './Yazi';
import { AMCA } from './media';

export function YanCevir() {
  const { width: W, height: H } = useWindowDimensions(), dik = Platform.OS !== 'ios' && H > W * 1.02;
  const [ac, setAc] = useState(false);
  useEffect(() => {   // açılışta telefon bir an dik görünür: hemen yazma
    if (!dik) { setAc(false); return undefined; }
    const z = setTimeout(() => setAc(true), 1500);
    return () => clearTimeout(z);
  }, [dik]);
  if (!dik || !ac) return null;
  const u = Math.min(W / 100, H / 130);
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, zIndex: 9999, elevation: 9999, backgroundColor: RENK.zemin, alignItems: 'center', justifyContent: 'center', padding: 6 * u }}>
      <Image source={AMCA.isaret} resizeMode="contain" style={{ width: 52 * u, height: 62 * u }} />
      <Text allowFontScaling={false} style={{ color: RENK.altinBaslik, fontSize: 7 * u, textAlign: 'center', marginTop: 4 * u }}>Ekranını yan çevir</Text>
      <Text allowFontScaling={false} style={{ color: RENK.krem, fontSize: 4 * u, lineHeight: 5.6 * u, textAlign: 'center', marginTop: 2.4 * u, maxWidth: 84 * u }}>Oyun yatay oynanır. Ekran dönmüyorsa cihazının "Otomatik döndür" ayarını aç.</Text>
    </View>
  );
}
