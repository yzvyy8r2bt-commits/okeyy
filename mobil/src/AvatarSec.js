// "Fotoğraf Değiştir" penceresi: önce "Avatar Seç / Galeriden Seç", avatarda sekmeli resim listesi.
import { RENK } from './renk';
import React, { useEffect, useState } from 'react';
import { View, Image, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { Text } from './Yazi';
import { C, Btn, Sheet, Frame9, KapatX, PEN, Baslik, Sekmeler } from './ui';
import { DOKU, SIMGE } from './media';
import { Av } from './Profil';
import { useGeri } from './geri';
import { AVATARLAR, HazirAvatar, avatarAdres, avatarNo } from './Avatar';

const SUTUN = 9;
export default function AvatarSec({ u, visible, ad, foto, mesgul, onGaleri, onAvatar, onKaldir, onClose }) {
  const [liste, setListe] = useState(false), [sek, setSek] = useState(0);
  useEffect(() => { if (visible) { setListe(false); const b = avatarNo(foto), k = AVATARLAR.findIndex(([, l]) => l.includes(b)); setSek(k < 0 ? 0 : k); } }, [visible]);
  useGeri(visible, () => (liste ? setListe(false) : onClose()));
  const secili = avatarNo(foto), grup = AVATARLAR[sek] || ['', []], g = 1.4 * u, s = (148 * u - g * (SUTUN - 1)) / SUTUN;
  const buyuk = (src, yazi, alt, fn, pri) => (
    <Pressable onPress={fn} disabled={mesgul} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 0.9 * u, paddingVertical: 2 * u, paddingHorizontal: 1.4 * u, borderRadius: 2.4 * u, borderWidth: 0.45 * u,
      borderColor: pri ? RENK.altin : RENK.cerceve, backgroundColor: 'rgba(0,0,0,0.32)', opacity: mesgul ? 0.6 : pressed ? 0.8 : 1 })}>
      {src}
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: C.amber, fontWeight: '900', fontSize: 3.4 * u }}>{yazi}</Text>
      <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '700', fontSize: 2.2 * u, textAlign: 'center' }}>{alt}</Text>
    </Pressable>
  );
  return (
    <Sheet visible={visible}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: (liste ? 160 : 96) * u, maxWidth: '92%', height: liste ? '92%' : undefined, maxHeight: '92%', ...PEN(u, 3) }}><Frame9 src={DOKU.panel} k={5.5 * u} />
          <KapatX u={u} onPress={onClose} />
          <Baslik u={u}>{liste ? 'Avatar Seç' : 'Profil Resmi'}</Baslik>
          {liste ? <>
            <Sekmeler u={u} list={AVATARLAR.map(([t], k) => [k, t])} sec={sek} onSec={setSek} h={6.2} fs={2.5} gap={0.9} style={{ marginBottom: 1.4 * u }} />
            <ScrollView key={sek} style={{ flex: 1 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: g, justifyContent: 'center', alignContent: 'center', flexGrow: 1, rowGap: 3 * u, paddingVertical: 0.6 * u }}>
              {grup[1].map(no => (
                <Pressable key={no} disabled={mesgul} onPress={() => onAvatar(avatarAdres(no))} style={({ pressed }) => ({ width: s, height: s * 1.3, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: s * 0.08, borderRadius: 2 * u,
                  borderWidth: 0.4 * u, borderColor: no === secili ? RENK.yesil : 'transparent', backgroundColor: no === secili ? 'rgba(79,224,163,0.16)' : 'transparent', transform: [{ scale: pressed ? 0.93 : 1 }] })}>
                  <HazirAvatar no={no} s={s * 0.92} />
                </Pressable>
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 1.4 * u, marginTop: 1.2 * u }}>
              <Btn u={u} label="‹ Geri" onPress={() => setListe(false)} style={{ minWidth: 24 * u }} />
              {mesgul ? <ActivityIndicator color={C.amber} /> : null}
            </View>
          </> : <>
            <View style={{ flexDirection: 'row', gap: 2 * u, marginTop: 0.6 * u }}>
              {buyuk(<View style={{ flexDirection: 'row', height: 12 * u, alignItems: 'center' }}>{['e01', 'k01'].map((no, k) => <HazirAvatar key={no} no={no} s={9.4 * u} style={{ marginLeft: k ? 0.6 * u : 0, marginTop: 2.4 * u }} />)}</View>,
                'Avatar Seç', 'Hazır resimlerden seç', () => setListe(true), true)}
              {buyuk(<View style={{ height: 12 * u, justifyContent: 'center' }}><Image source={SIMGE.kamera} resizeMode="contain" style={{ width: 11 * u, height: 11 * u }} /></View>,
                mesgul ? 'Yükleniyor' : 'Galeriden Seç', 'Telefonundaki bir fotoğrafı koy', onGaleri)}
            </View>
            {foto ? <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 1.6 * u, marginTop: 1.8 * u }}>
              <Av u={u} name={ad} foto={foto} size={7} />
              <Btn u={u} label="Resmi Kaldır" disabled={mesgul} onPress={onKaldir} style={{ minWidth: 28 * u }} />
            </View> : null}
          </>}
        </View>
      </View>
    </Sheet>
  );
}
