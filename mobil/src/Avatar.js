// Hazır avatarlar: oyuncu "Fotoğraf Değiştir → Avatar Seç" ile seçer. Hesapta sitedeki adresi yazar (eski sürümler oradan gösterir),
// bu sürüm aynı resmin telefondaki kesilmiş halini çizer: altın halka, saçlar halkanın üstünden taşar.
import React from 'react';
import { View, Image } from 'react-native';

const RESIM = {
  e01: require('../assets/avatar/e01.webp'), e02: require('../assets/avatar/e02.webp'), e03: require('../assets/avatar/e03.webp'),
  e04: require('../assets/avatar/e04.webp'), e05: require('../assets/avatar/e05.webp'), e06: require('../assets/avatar/e06.webp'),
  e07: require('../assets/avatar/e07.webp'), e08: require('../assets/avatar/e08.webp'), e09: require('../assets/avatar/e09.webp'),
  e10: require('../assets/avatar/e10.webp'), e11: require('../assets/avatar/e11.webp'), e12: require('../assets/avatar/e12.webp'),
  e13: require('../assets/avatar/e13.webp'), k01: require('../assets/avatar/k01.webp'), k02: require('../assets/avatar/k02.webp'),
  k03: require('../assets/avatar/k03.webp'), k04: require('../assets/avatar/k04.webp'), k05: require('../assets/avatar/k05.webp'),
  k06: require('../assets/avatar/k06.webp'), k07: require('../assets/avatar/k07.webp'), k08: require('../assets/avatar/k08.webp'),
  k09: require('../assets/avatar/k09.webp'), k10: require('../assets/avatar/k10.webp'), k11: require('../assets/avatar/k11.webp'),
  k12: require('../assets/avatar/k12.webp'), k13: require('../assets/avatar/k13.webp'), k14: require('../assets/avatar/k14.webp'),
  k15: require('../assets/avatar/k15.webp'), k16: require('../assets/avatar/k16.webp'), k17: require('../assets/avatar/k17.webp'),
};
export const AVATARLAR = [['Erkek', ['e01', 'e02', 'e03', 'e04', 'e05', 'e06', 'e07', 'e08', 'e09', 'e10', 'e11', 'e12', 'e13']], ['Kadın', ['k01', 'k02', 'k03', 'k04', 'k05', 'k06', 'k07', 'k08', 'k09', 'k10', 'k11', 'k12', 'k13', 'k14', 'k15', 'k16', 'k17']]];
const KOK = 'https://kahveusulu101.com/avatar/';
export const avatarAdres = no => KOK + no + '.jpg';
export const avatarNo = adres => { const n = adres && String(adres).startsWith(KOK) ? String(adres).slice(KOK.length).replace('.jpg', '') : null; return n && RESIM[n] ? n : null; };

// s: dairenin çapı (öteki profil resimleriyle aynı yer kaplar); baş üstten biraz taşar
const EN = 336, BOY = 448;
export function HazirAvatar({ no, s, style }) {
  const w = s * 1.06, h = w * BOY / EN;
  return (
    <View pointerEvents="none" style={[{ width: s, height: s }, style]}>
      <Image source={RESIM[no]} resizeMode="contain" fadeDuration={0} style={{ position: 'absolute', left: (s - w) / 2, bottom: -0.07 * s, width: w, height: h }} />
    </View>
  );
}
