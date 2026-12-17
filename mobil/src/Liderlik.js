// Liderlik tablosu (çevrimiçi): çipe ya da seviyeye göre ilk 5 + benim sıram; oyuncuya dokununca profili
import React, { useEffect, useState } from 'react';
import { View, Pressable, ScrollView, Image, ActivityIndicator } from 'react-native';
import { Text } from './Yazi';
import { C, Coin, NUM_FONT, Sheet, Frame9, Skin, KapatX } from './ui';
import * as L from './lobby';
import * as N from './net';
import { DOKU } from './media';
import { Av, ArkBtn, ArkKart } from './Profil';

const fmt = n => L.chipFmt(n || 0);
const GOLD2 = '#ffe39a';
const gold = { textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } };

function Sekme({ u, on, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ width: 24 * u, height: 6.2 * u, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
      <Skin src={on ? DOKU.lid.sekmeSec : DOKU.lid.sekme} cr={0.55} />
      <Text allowFontScaling={false} style={[{ color: on ? '#3a1d00' : '#f3e2c0', fontWeight: '900', fontSize: 2.8 * u, letterSpacing: 0.15 * u }, on ? null : gold]}>{label}</Text>
    </Pressable>
  );
}

function Satir({ u, r, tur, onPress }) {
  const lv = L.levelInfo(r.xp || 0).lv;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ height: 9.4 * u, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2.4 * u, gap: 1.6 * u, opacity: pressed ? 0.85 : 1 })}>
      <Skin src={r.ben ? DOKU.lid.satirBen : DOKU.lid.satir} cr={0.6} />
      <View style={{ width: 6 * u, alignItems: 'center', justifyContent: 'center' }}>
        {r.sira <= 3
          ? <Image source={DOKU.lid.madalya[r.sira - 1]} resizeMode="contain" style={{ width: 7 * u, height: 8 * u, marginVertical: -0.6 * u }} />
          : <Text allowFontScaling={false} style={[{ color: '#f3e2c0', fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.6 * u }, gold]}>{r.sira}</Text>}
      </View>
      <Av u={u} name={r.ad} foto={r.foto} size={6.4} sm />
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={[{ flex: 1, color: r.ben ? '#fff6d8' : '#f3e2c0', fontWeight: '900', fontSize: 3.6 * u }, gold]}>
        {r.ad}{r.ben ? '  (Sen)' : ''}
      </Text>
      {r.sira === 1 ? <Image source={DOKU.lid.tac} resizeMode="contain" style={{ width: 6.4 * u, height: 4.4 * u }} /> : null}
      {tur === 'cip'
        ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.8 * u, minWidth: 22 * u, justifyContent: 'flex-end' }}><Coin s={3.6 * u} /><Text allowFontScaling={false} style={[{ color: C.amber, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.8 * u }, gold]}>{fmt(r.cip)}</Text></View>
        : <Text allowFontScaling={false} style={[{ minWidth: 22 * u, textAlign: 'right', color: C.amber, fontWeight: '900', fontSize: 3.8 * u }, gold]}>Seviye {lv}</Text>}
    </Pressable>
  );
}

export default function Liderlik({ u, visible, onClose }) {
  const [tur, setTur] = useState('cip');
  const [res, setRes] = useState(null);
  const [prof, setProf] = useState(null);   // dokunulan oyuncunun profili
  useEffect(() => {
    if (!visible) return;
    let ok = true; setRes(null); setProf(null);
    N.liderlik(tur).then(r => { if (ok) setRes(r); });
    return () => { ok = false; };
  }, [visible, tur]);
  const list = res && res.ok ? res.list : [];
  const ilk = list.filter(r => r.sira <= 5), ben = list.find(r => r.ben && r.sira > 5);   // sadece ilk 5 (büyük satırlar) + benim sıram
  return (
    <Sheet visible={visible}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.62)', alignItems: 'center', justifyContent: 'center' }}>
        <Pressable onPress={() => {}} style={{ width: '78%', height: '86%', marginTop: 6 * u, paddingTop: 8 * u, paddingBottom: 3 * u, paddingHorizontal: 4 * u }}>
          <Frame9 src={DOKU.lid.panel} k={6.5 * u} />
          <Image source={DOKU.lid.serit} resizeMode="contain" style={{ position: 'absolute', alignSelf: 'center', top: -9 * u, width: 56 * u, height: 56 * u * 235 / 926 }} />
          <Pressable onPress={onClose} hitSlop={10} style={{ position: 'absolute', top: -1.4 * u, right: -1.4 * u, width: 6.4 * u, height: 6.4 * u, zIndex: 5 }}>
            <Image source={DOKU.kapat} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
          </Pressable>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 2 * u, marginBottom: 1.4 * u }}>
            <Sekme u={u} on={tur === 'cip'} label="ÇİP" onPress={() => setTur('cip')} />
            <Sekme u={u} on={tur === 'xp'} label="SEVİYE" onPress={() => setTur('xp')} />
          </View>
          {!res ? <ActivityIndicator color={C.amber} style={{ marginTop: 6 * u }} />
            : !res.ok ? <Text allowFontScaling={false} style={{ color: C.bad, textAlign: 'center', marginTop: 5 * u, fontSize: 2.6 * u }}>{res.msg}</Text>
            : prof ? (() => {
              const a = prof, oy = a.oyun || 0, gal = a.galibiyet || 0;
              const ne = t => { if (!t) return '—'; const dk = Math.floor((Date.now() - new Date(t).getTime()) / 60000); return dk < 3 ? 'Çevrimiçi' : dk < 60 ? dk + ' dk önce' : dk < 1440 ? Math.floor(dk / 60) + ' saat önce' : Math.floor(dk / 1440) + ' gün önce'; };
              return (
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 * u }}>
                  <ArkKart u={u} a={a} lv={L.levelInfo(a.xp || 0).lv} istat={[['Çip', fmt(a.cip)], ['Oyun', fmt(oy)], ['Galibiyet', fmt(gal)], ['Kazanma', '%' + (oy ? Math.round(100 * gal / oy) : 0)]]} />
                  <View style={{ gap: 1.4 * u, alignItems: 'center', width: 30 * u }}>
                    <Text allowFontScaling={false} style={[{ color: GOLD2, fontWeight: '900', fontSize: 3.2 * u }, gold]}>{a.sira}. sırada</Text>
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: a.cevrimici ? '#7ef0a0' : '#e8cfa0', fontWeight: '800', fontSize: 2.4 * u }}>{a.cevrimici ? '● Çevrimiçi' : 'Son görülme: ' + ne(a.son)}</Text>
                    {a.uye ? <Text allowFontScaling={false} style={{ color: '#c9b089', fontSize: 2.2 * u, fontWeight: '700' }}>Üyelik: {new Date(a.uye).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</Text> : null}
                    <ArkBtn u={u} tur={2} label="‹ Geri" onPress={() => setProf(null)} />
                  </View>
                </View>
              );
            })() : (
              <>
                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 0.9 * u, paddingBottom: u }} showsVerticalScrollIndicator={false}>
                  {ilk.length ? ilk.map(r => <Satir key={r.sira} u={u} r={r} tur={tur} onPress={() => setProf(r)} />)
                    : <Text allowFontScaling={false} style={{ color: '#f3e2c0', textAlign: 'center', marginTop: 4 * u, fontSize: 2.6 * u }}>Henüz kimse oynamadı.</Text>}
                </ScrollView>
                {ben ? <View style={{ marginTop: 0.8 * u }}><Satir u={u} r={ben} tur={tur} onPress={() => setProf(ben)} /></View> : null}
              </>
            )}
        </Pressable>
      </Pressable>
    </Sheet>
  );
}
