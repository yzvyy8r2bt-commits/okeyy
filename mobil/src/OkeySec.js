// Okeyin yerini seçme kartı: okey masaya bırakılınca oradaki perler büyür, okeyin girebileceği uçlar parlar; oyuncu istediği uca dokunur.
// En yakın per ilk sırada. Istaka ve süre kararmaz: oyuncu elindeki taşlara bakarak seçer. ✕, kartın dışı ve Android geri tuşu vazgeçirir, okey ıstakada kalır.
import React, { useEffect, useRef } from 'react';
import { View, Pressable, Animated, Easing } from 'react-native';
import { Text, boySigar } from './Yazi';
import { RENK } from './renk';
import { DOKU } from './media';
import TileFace from './Tile';
import { Sheet, Frame9, KapatX, Baslik, Nabiz, PEN } from './ui';
const OY = require('./okeyYer');
const { OL } = OY;

function Per({ u, a, w, notlu, sec }) {
  const h = w * OL.oran, pay = OL.pay * u, bos = OL.bos * u, ara = OL.ara * u, lo = a.uc.find(o => o.side === 'lo'), hi = a.uc.find(o => o.side !== 'lo');
  const yer = o => <View style={{ marginLeft: o === lo ? 0 : bos, marginRight: o === lo ? bos : 0 }}><TileFace tile={o} beyaz w={w} h={h} /><Nabiz u={u} r={0.8} pay={0.35} /></View>;
  const en = OY.kutuEn(a, w / u) * u * (lo && hi ? 0.5 : 0.96) - 3 * u;   // nota kalan genişlik (iki uç da notluysa birbirine değmez)
  const not = (o, yan) => { const t = o && OY.notYaz(o); return t ? (
    <View pointerEvents="none" style={{ position: 'absolute', bottom: 0.6 * u, [yan]: pay * 0.5, height: 3.9 * u, paddingHorizontal: 1.1 * u, borderRadius: 2 * u, justifyContent: 'center', backgroundColor: o.biter ? RENK.yesil : 'transparent' }}>
      <Text allowFontScaling={false} numberOfLines={1} style={{ color: o.biter ? RENK.koyuYazi : RENK.yesil, fontWeight: '900', fontSize: boySigar(t, 2.9 * u, en) }}>{t}</Text>
    </View>) : null; };
  const alan = pay + w + bos + ara + Math.min(w, a.m.items.length * w / 2);   // dokunma alanı parlayan yerden büyük: yanındaki taş da sayılır (tek yer varsa perin tamamı)
  return (
    <View style={{ paddingHorizontal: pay, paddingTop: pay, paddingBottom: pay + (notlu ? OL.not * u : 0), borderRadius: 1.8 * u, backgroundColor: 'rgba(0,0,0,0.38)', borderWidth: 1, borderColor: 'rgba(255,215,122,0.4)' }}>
      <View style={{ flexDirection: 'row', gap: ara }}>
        {lo ? yer(lo) : null}
        {a.m.items.map((it, k) => <TileFace key={k} tile={it.t} w={w} h={h} />)}
        {hi ? yer(hi) : null}
      </View>
      {not(lo, 'left')}{not(hi, 'right')}
      {a.uc.map(o => <Pressable key={o.side} accessibilityLabel={'Okey ' + o.n + ' olsun'} onPress={() => sec(a.id, o.side)}
        style={({ pressed }) => [{ position: 'absolute', top: 0, bottom: 0, borderRadius: 1.8 * u, backgroundColor: pressed ? 'rgba(255,235,110,0.3)' : 'transparent' }, lo && hi ? { width: alan, [o === lo ? 'left' : 'right']: 0 } : { left: 0, right: 0 }]} />)}
    </View>
  );
}

// l: okeyYer.liste · nokta: okeyin bırakıldığı yer (kart oradan büyür) · W: ekranın güvenli genişliği · ust / raf: üst şeridin altı ve ıstakanın üstü (kart ikisinin arasında durur)
export default function OkeySec({ u, W, ust, raf, l, nokta, onSec, onKapat }) {
  const a = useRef(new Animated.Value(0)).current, t0 = useRef(Date.now()).current;
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  const sec = (id, side) => { if (Date.now() - t0 > 200) onSec(id, side); };   // taşı bırakan parmak yanlışlıkla seçmesin
  const yuk = raf - ust, d = OY.dizilis(l, W / u * 0.95 - 11.2, yuk / u - 19.4), w = d.w * u;   // pencerenin kendi payları, başlık ve ✕ düşülür
  const git = (v, b) => a.interpolate({ inputRange: [0, 1], outputRange: [v, b] });
  return (
    <Sheet visible zemin="transparent">
      <Pressable style={{ flex: 1 }} onPress={onKapat}>
        <View pointerEvents="none" style={{ position: 'absolute', left: -100, right: -100, top: ust, height: yuk, backgroundColor: 'rgba(0,0,0,0.6)' }} />
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: ust, height: yuk, paddingTop: 2.6 * u, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={{ transform: [{ translateX: git((nokta.x - nokta.orta) * 0.8, 0) }, { translateY: git((nokta.y - ust - yuk / 2) * 0.8, 0) }, { scale: git(0.35, 1) }] }}>
            <Pressable onPress={() => {}} style={{ ...PEN(u, 2.6), alignItems: 'center' }}><Frame9 src={DOKU.panel} k={5.5 * u} />
              <KapatX u={u} onPress={onKapat} />
              <Baslik u={u} style={{ marginBottom: 0.2 * u }}>{l.length > 1 ? 'Okey nereye girsin?' : l[0].uc.length > 1 ? 'Okey hangi uca girsin?' : 'Okey buraya girsin mi?'}</Baslik>
              <Text allowFontScaling={false} style={{ color: RENK.metin, fontWeight: '800', fontSize: 2.7 * u, lineHeight: 3.6 * u, marginBottom: 1.2 * u }}>{l[0].uc[0].hepsi ? 'Parlayan yere dokun, ' + (l.length > 1 || l[0].uc.length > 1 ? 'hepsinde bitersin!' : 'bitersin!') : 'Parlayan yere dokun'}</Text>
              <View style={{ gap: OL.satirAra * u, alignItems: 'center' }}>
                {d.satir.map((s, k) => <View key={k} style={{ flexDirection: 'row', gap: OL.kutuAra * u }}>{s.map(p => <Per key={p.id} u={u} a={p} w={w} notlu={d.not[k]} sec={sec} />)}</View>)}
              </View>
            </Pressable>
          </Animated.View>
        </View>
      </Pressable>
    </Sheet>
  );
}
