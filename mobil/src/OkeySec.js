// Okeyin ucunu seçme kartı: okey 3-4-5 gibi sıralı bir pere bırakılınca o per büyür, iki ucu parlar; oyuncu istediği uca dokunur.
// Aynı sayı perinde (13-13-13) ya da tek ucu boş seride açılmaz, okey doğrudan girer. ✕, kartın dışı ve Android geri tuşu vazgeçirir, okey ıstakada kalır.
import React, { useEffect, useRef } from 'react';
import { View, Pressable, Animated, Easing } from 'react-native';
import { Text, boySigar } from './Yazi';
import { RENK } from './renk';
import { DOKU } from './media';
import TileFace from './Tile';
import { Sheet, Frame9, KapatX, Baslik, Nabiz, PEN } from './ui';
const OY = require('./okeyYer');

const ORAN = 6.5 / 4.7, PAY = 1.5, ARA = 0.3, BOS = 0.9;   // taşın biçimi (masadakiyle aynı), kutunun payı, taşların arası, parlayan yerin pere uzaklığı (u)

// a: okeyYer.secim · nokta: okeyin bırakıldığı yer (kart oradan büyür) · W: ekranın güvenli genişliği · ust / raf: üst şeridin altı ve ıstakanın üstü (kart ikisinin arasında durur)
export default function OkeySec({ u, W, ust, raf, a, nokta, onSec, onKapat }) {
  const op = useRef(new Animated.Value(0)).current, t0 = useRef(Date.now()).current;
  useEffect(() => { Animated.timing(op, { toValue: 1, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  const git = (v, b) => op.interpolate({ inputRange: [0, 1], outputRange: [v, b] });
  const [lo, hi] = a.uc, n = a.m.items.length + 2, sabit = 2 * PAY + (n - 1) * ARA + 2 * BOS, yuk = raf - ust;
  const w = Math.min(12.5, (W / u * 0.95 - 11.2 - sabit) / n) * u, h = w * ORAN, notlu = a.uc.some(OY.notYaz);   // uzun perde taşlar ekrana sığacak kadar küçülür
  const yer = o => <View style={{ marginLeft: o === lo ? 0 : BOS * u, marginRight: o === lo ? BOS * u : 0 }}><TileFace tile={o} beyaz w={w} h={h} /><Nabiz u={u} r={0.8} pay={0.35} /></View>;
  const en = (sabit * u + n * w) / 2 - 3 * u;   // bir nota kalan genişlik: iki uç da notluysa birbirine değmez
  const not = (o, yan) => { const t = OY.notYaz(o); return t ? (
    <View pointerEvents="none" style={{ position: 'absolute', bottom: 0.6 * u, [yan]: PAY * 0.5 * u, height: 3.9 * u, paddingHorizontal: 1.1 * u, borderRadius: 2 * u, justifyContent: 'center', backgroundColor: o.biter ? RENK.yesil : 'transparent' }}>
      <Text allowFontScaling={false} numberOfLines={1} style={{ color: o.biter ? RENK.koyuYazi : RENK.yesil, fontWeight: '900', fontSize: boySigar(t, 2.9 * u, en) }}>{t}</Text>
    </View>) : null; };
  const alan = (PAY + BOS + ARA) * u + 2 * w;   // dokunma alanı parlayan yerden büyük: yanındaki taş da sayılır, ortadaki taş sayılmaz
  const sec = side => { if (Date.now() - t0 > 200) onSec(a.id, side); };   // taşı bırakan parmak yanlışlıkla seçmesin
  return (
    <Sheet visible zemin="transparent">
      <Pressable style={{ flex: 1 }} onPress={onKapat}>
        <View pointerEvents="none" style={{ position: 'absolute', left: -100, right: -100, top: ust, height: yuk, backgroundColor: 'rgba(0,0,0,0.6)' }} />
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: ust, height: yuk, paddingTop: 2.6 * u, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={{ transform: [{ translateX: git((nokta.x - nokta.orta) * 0.8, 0) }, { translateY: git((nokta.y - ust - yuk / 2) * 0.8, 0) }, { scale: git(0.35, 1) }] }}>
            <Pressable onPress={() => {}} style={{ ...PEN(u, 2.6), alignItems: 'center' }}><Frame9 src={DOKU.panel} k={5.5 * u} />
              <KapatX u={u} onPress={onKapat} />
              <Baslik u={u} style={{ marginBottom: 0.2 * u }}>Okey hangi uca girsin?</Baslik>
              <Text allowFontScaling={false} style={{ color: RENK.metin, fontWeight: '800', fontSize: 2.7 * u, lineHeight: 3.6 * u, marginBottom: 1.2 * u }}>{lo.hepsi ? 'Parlayan yere dokun, ikisinde de bitersin!' : 'Parlayan yere dokun'}</Text>
              <View style={{ paddingHorizontal: PAY * u, paddingTop: PAY * u, paddingBottom: (PAY + (notlu ? 4.2 : 0)) * u, borderRadius: 1.8 * u, backgroundColor: 'rgba(0,0,0,0.38)', borderWidth: 1, borderColor: 'rgba(255,215,122,0.4)' }}>
                <View style={{ flexDirection: 'row', gap: ARA * u }}>
                  {yer(lo)}
                  {a.m.items.map((it, k) => <TileFace key={k} tile={it.t} w={w} h={h} />)}
                  {yer(hi)}
                </View>
                {not(lo, 'left')}{not(hi, 'right')}
                {a.uc.map(o => <Pressable key={o.side} accessibilityLabel={'Okey ' + o.n + ' olsun'} onPress={() => sec(o.side)}
                  style={({ pressed }) => ({ position: 'absolute', top: 0, bottom: 0, width: alan, [o === lo ? 'left' : 'right']: 0, borderRadius: 1.8 * u, backgroundColor: pressed ? 'rgba(255,235,110,0.3)' : 'transparent' })} />)}
              </View>
            </Pressable>
          </Animated.View>
        </View>
      </Pressable>
    </Sheet>
  );
}
