// "Fotoğraf Değiştir" penceresi: önce "Avatar Seç / Galeriden Seç", avatarda sekmeli resim listesi.
import { RENK } from './renk';
import React, { useEffect, useState } from 'react';
import { View, Image, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { Text } from './Yazi';
import { C, Btn, Sheet, Frame9, KapatX, PEN, Baslik, Sekmeler } from './ui';
import { DOKU, SIMGE } from './media';
import { Av } from './Profil';
import { useGeri } from './geri';
import { AVATARLAR, avatarAdres, avatarKucuk, avatarNo } from './yuzler';

const SUTUN = 7;
export default function AvatarSec({ u, visible, ad, foto, mesgul, onGaleri, onAvatar, onKaldir, onClose }) {
  const [liste, setListe] = useState(false), [sek, setSek] = useState(0);
  useEffect(() => { if (visible) { setListe(false); const b = avatarNo(foto), k = AVATARLAR.findIndex(([, l]) => l.includes(b)); setSek(k < 0 ? 0 : k); } }, [visible]);
  useGeri(visible, () => (liste ? setListe(false) : onClose()));
  const secili = avatarNo(foto), grup = AVATARLAR[sek] || ['', []], g = 1.4 * u, ic = 128 * u - 2 * 3 * u, s = (ic - g * (SUTUN - 1) - 1 * u) / SUTUN;
  const buyuk = (src, yazi, alt, fn, pri) => (
    <Pressable onPress={fn} disabled={mesgul} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 0.9 * u, paddingVertical: 2 * u, paddingHorizontal: 1.4 * u, borderRadius: 2.4 * u, borderWidth: 0.45 * u,
      borderColor: pri ? RENK.altin : RENK.cerceve, backgroundColor: 'rgba(0,0,0,0.32)', opacity: mesgul ? 0.6 : pressed ? 0.8 : 1 })}>
      {src}
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: C.amber, fontWeight: '900', fontSize: 3.4 * u }}>{yazi}</Text>
      <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '700', fontSize: 2.2 * u, textAlign: 'center' }}>{alt}</Text>
    </Pressable>
  );
  const ornek = AVATARLAR.map(([, l]) => l[0]).filter(Boolean).slice(0, 3);
  return (
    <Sheet visible={visible}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: (liste ? 128 : 96) * u, maxWidth: '92%', height: liste ? '92%' : undefined, maxHeight: '92%', ...PEN(u, 3) }}><Frame9 src={DOKU.panel} k={5.5 * u} />
          <KapatX u={u} onPress={onClose} />
          <Baslik u={u}>{liste ? 'Avatar Seç' : 'Profil Resmi'}</Baslik>
          {liste ? <>
            <Sekmeler u={u} list={AVATARLAR.map(([t], k) => [k, t])} sec={sek} onSec={setSek} h={6.2} fs={2.5} gap={0.9} style={{ marginBottom: 1.4 * u }} />
            <ScrollView key={sek} style={{ flex: 1 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: g, justifyContent: 'center', paddingVertical: 0.6 * u }}>
              {grup[1].map(no => (
                <Pressable key={no} disabled={mesgul} onPress={() => onAvatar(avatarAdres(no))} style={({ pressed }) => ({ width: s, height: s, borderRadius: s, backgroundColor: '#e0a03a', overflow: 'hidden',
                  borderWidth: (no === secili ? 0.9 : 0.45) * u, borderColor: no === secili ? RENK.yesil : RENK.cerceve, transform: [{ scale: pressed ? 0.93 : 1 }] })}>
                  <Image source={{ uri: avatarKucuk(no) }} style={{ width: '100%', height: '100%' }} />
                </Pressable>
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 1.4 * u, marginTop: 1.2 * u }}>
              <Btn u={u} label="‹ Geri" onPress={() => setListe(false)} style={{ minWidth: 24 * u }} />
              {mesgul ? <ActivityIndicator color={C.amber} /> : null}
            </View>
          </> : <>
            <View style={{ flexDirection: 'row', gap: 2 * u, marginTop: 0.6 * u }}>
              {buyuk(<View style={{ flexDirection: 'row', height: 12 * u, alignItems: 'center' }}>{ornek.map((no, k) => <View key={no} style={{ marginLeft: k ? -3 * u : 0 }}><Av u={u} name=" " foto={avatarKucuk(no)} size={11} /></View>)}</View>,
                'Avatar Seç', 'Hazır resimlerden birini seç', () => setListe(true), true)}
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
