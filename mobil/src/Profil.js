// Ortak profil parçaları: yuvarlak resim (Av), ahşap-altın düğme (ArkBtn), profil kartı (ArkKart)
import { RENK } from './renk';
import React from 'react';
import { View, Pressable, Image } from 'react-native';
import { Text } from './Yazi';
import { C, NUM_FONT, Skin } from './ui';
import { DOKU } from './media';
import { FotoBas } from './FotoBuyuk';
import { HazirAvatar, avatarNo } from './Avatar';
const GOLD = RENK.altin;
export function Av({ u, name, size, sm, foto }) {
  const s = size * u, no = avatarNo(foto);
  if (no) return <HazirAvatar no={no} s={s} />;
  return (
    <View style={{ width: s, height: s, borderRadius: s, backgroundColor: sm ? '#e0a03a' : '#f7a624', alignItems: 'center', justifyContent: 'center', borderWidth: 0.4 * u, borderColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
      {foto ? <Image source={{ uri: foto }} style={{ width: s, height: s }} />
        : <Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: s * 0.5, color: C.amberInk }}>{(name || '?')[0].toLocaleUpperCase('tr-TR')}</Text>}
    </View>
  );
}
export function ArkBtn({ u, tur = 2, label, onPress, sm, w, icon }) {   // icon: yazının solunda küçük simge
  const h = (sm ? 5.4 : 6.4) * u;
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => ({ height: h, minWidth: w || (sm ? 13 * u : 20 * u), paddingHorizontal: 2.4 * u, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1, transform: [{ translateY: pressed ? 1 : 0 }] })}>
      <Skin src={tur === 1 ? DOKU.ark.btn1 : tur === 3 ? DOKU.ark.btn3 : DOKU.ark.btn2} cr={0.53} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 0.7 * u, maxWidth: '100%', flexShrink: 1 }}>
        {icon ? <Image source={icon} resizeMode="contain" style={{ width: (sm ? 3.4 : 4) * u, height: (sm ? 3.4 : 4) * u, marginLeft: -0.6 * u }} /> : null}
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ flexShrink: 1, color: tur === 1 ? RENK.koyuYazi : RENK.krem, fontWeight: '900', fontSize: (sm ? 2.4 : 2.8) * u, textShadowColor: tur === 1 ? 'transparent' : 'rgba(0,0,0,0.5)', textShadowRadius: 2 }}>{label}</Text>
      </View>
    </Pressable>
  );
}
export function ArkKart({ u, a, lv, istat }) {
  const kh = 40 * u, kw = kh * 605 / 366;
  const kutular = [[0.079, 0.182], [0.299, 0.18], [0.519, 0.18], [0.737, 0.183]];
  return (
    <View style={{ width: kw, height: kh }}>
      <Image source={DOKU.ark.kart} resizeMode="stretch" style={{ position: 'absolute', width: kw, height: kh }} />
      <View style={{ position: 'absolute', left: kw * 0.089, top: kh * 0.194, width: kw * 0.225, height: kh * 0.366, alignItems: 'center', justifyContent: 'center' }}>
        <FotoBas uri={a.foto}><Av u={u} name={a.ad} foto={a.foto} size={kh * 0.31 / u} /></FotoBas>
      </View>
      <View style={{ position: 'absolute', left: kw * 0.35, right: kw * 0.05, top: kh * 0.2, height: kh * 0.36, justifyContent: 'center' }}>
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ color: RENK.krem, fontWeight: '900', fontSize: 4.4 * u, textShadowColor: RENK.siyah, textShadowRadius: 3 }}>{a.ad}</Text>
        <Text allowFontScaling={false} style={{ color: GOLD, fontWeight: '900', fontSize: 2.8 * u }}>Seviye {lv}</Text>
      </View>
      {istat.map(([k, v], j) => (
        <View key={k} style={{ position: 'absolute', left: kw * kutular[j][0], width: kw * kutular[j][1], top: kh * 0.691, height: kh * 0.167, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0.4 * u }}>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ color: RENK.altin, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 2.8 * u }}>{v}</Text>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: RENK.sonuk, fontWeight: '700', fontSize: 2.2 * u }}>{k}</Text>
        </View>
      ))}
    </View>
  );
}
