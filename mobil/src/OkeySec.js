// Okeyin yerini seçme kartı: okey masaya bırakılınca oradaki perler büyür, girebileceği uçlar parlar; oyuncu istediği uca dokunur.
// Perler masadaki yerleşimleriyle durur (soldaki solda, üstteki üstte). Istaka ve süre kararmaz: oyuncu elindeki taşlara bakarak seçer.
import React, { useEffect, useRef } from 'react';
import { View, Pressable, Animated, Easing } from 'react-native';
import { Text } from './Yazi';
import { RENK } from './renk';
import { DOKU } from './media';
import TileFace from './Tile';
import { Sheet, Frame9, KapatX, Baslik, Nabiz, PEN } from './ui';
const OY = require('./okeyYer');

const ORAN = 6.5 / 4.7;   // masadaki taşla aynı biçim

function Per({ u, a, w, h, notH, sec }) {
  const lo = a.uc.find(o => o.side === 'lo'), hi = a.uc.find(o => o.side !== 'lo'), pay = 1.2 * u, bos = 0.9 * u, ara = 0.3 * u;
  const yer = o => <View style={{ marginLeft: o === lo ? 0 : bos, marginRight: o === lo ? bos : 0 }}><TileFace tile={o} beyaz w={w} h={h} fs={w * 0.787} /><Nabiz u={u} r={0.8} pay={0.35} /></View>;
  const not = (o, yan) => { const t = o && OY.notYaz(o); return t ? (
    <View pointerEvents="none" style={{ position: 'absolute', bottom: 0.5 * u, [yan]: pay * 0.6, height: 3.2 * u, paddingHorizontal: 1 * u, borderRadius: 1.6 * u, justifyContent: 'center', backgroundColor: o.biter ? RENK.yesil : 'transparent' }}>
      <Text allowFontScaling={false} numberOfLines={1} style={{ color: o.biter ? RENK.koyuYazi : RENK.yesil, fontWeight: '900', fontSize: 2.4 * u }}>{t}</Text>
    </View>) : null; };
  // dokunma alanı parlayan yerden büyük: yanındaki taş da sayılır; tek yer varsa perin tamamı
  const alan = pay + w + bos + ara + Math.min(w, a.m.items.length * w / 2);
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: pay, paddingTop: pay, paddingBottom: pay + notH, borderRadius: 1.8 * u, backgroundColor: 'rgba(0,0,0,0.38)', borderWidth: 1, borderColor: 'rgba(255,215,122,0.4)' }}>
      <View style={{ flexDirection: 'row', gap: ara }}>
        {lo ? yer(lo) : null}
        {a.m.items.map((it, k) => <TileFace key={k} tile={it.t} w={w} h={h} fs={w * 0.787} />)}
        {hi ? yer(hi) : null}
      </View>
      {not(lo, 'left')}{not(hi, 'right')}
      {a.uc.map(o => <Pressable key={o.side} accessibilityLabel={'Okey ' + o.n + ' olsun'} onPress={() => sec(a.id, o.side)}
        style={({ pressed }) => [{ position: 'absolute', top: 0, bottom: 0, borderRadius: 1.8 * u, backgroundColor: pressed ? 'rgba(255,235,110,0.3)' : 'transparent' }, lo && hi ? { width: alan, [o === lo ? 'left' : 'right']: 0 } : { left: 0, right: 0 }]} />)}
    </View>
  );
}

// l: okeyYer.liste · nokta: okeyin bırakıldığı yer (kart oradan büyür) · ust / raf: üst şeridin altı ve ıstakanın üstü (kart ikisinin arasında durur)
export default function OkeySec({ u, W, ust, raf, l, nokta, onSec, onKapat }) {
  const a = useRef(new Animated.Value(0)).current, t0 = useRef(Date.now()).current;
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  const sec = (id, side) => { if (Date.now() - t0 > 200) onSec(id, side); };   // bırakan parmak yanlışlıkla seçmesin
  const sut = [];
  for (const p of l.slice().sort((p, q) => p.x - q.x)) { const s = sut.find(z => Math.abs(z.x - p.x) < 2 * u); if (s) s.l.push(p); else sut.push({ x: p.x, l: [p] }); }
  sut.forEach(s => s.l.sort((p, q) => p.y - q.y));
  const satir = Math.max(...sut.map(s => s.l.length)), notH = l.some(p => p.uc.some(OY.notYaz)) ? 3.4 * u : 0;
  // taş boyu: boşluğa sığan en büyük boy (tek perde kocaman, dört perde yine parmak kadar)
  const boyH = (raf - ust - 19 * u - (satir - 1) * 1.2 * u) / satir - 2.4 * u - notH;
  const tas = sut.reduce((t, s) => t + Math.max(...s.l.map(p => p.m.items.length + p.uc.length)), 0), boyW = (W * 0.92 - 10 * u - sut.length * 6.4 * u) / tas - 0.3 * u;
  const w = Math.min(10.5 * u, boyH / ORAN, boyW), h = w * ORAN;
  const oy = (ust + raf) / 2, git = (v, b) => a.interpolate({ inputRange: [0, 1], outputRange: [v, b] });
  return (
    <Sheet visible zemin="transparent">
      <Pressable style={{ flex: 1 }} onPress={onKapat}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: ust, height: raf - ust, backgroundColor: 'rgba(0,0,0,0.6)' }} />
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: ust, height: raf - ust, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={{ transform: [{ translateX: git((nokta.x - W / 2) * 0.8, 0) }, { translateY: git((nokta.y - oy) * 0.8, 0) }, { scale: git(0.35, 1) }] }}>
            <Pressable onPress={() => {}} style={{ ...PEN(u, 2.6), alignItems: 'center' }}><Frame9 src={DOKU.panel} k={5.5 * u} />
              <KapatX u={u} onPress={onKapat} />
              <Baslik u={u} style={{ marginBottom: 0.2 * u }}>{l.length > 1 ? 'Okey nereye girsin?' : 'Okey hangi uca girsin?'}</Baslik>
              <Text allowFontScaling={false} style={{ color: RENK.metin, fontWeight: '800', fontSize: 2.4 * u, marginBottom: 1.2 * u }}>Parlayan yere dokun</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 * u }}>
                {sut.map((s, k) => <View key={k} style={{ gap: 1.2 * u }}>{s.l.map(p => <Per key={p.id} u={u} a={p} w={w} h={h} notH={notH} sec={sec} />)}</View>)}
              </View>
            </Pressable>
          </Animated.View>
        </View>
      </Pressable>
    </Sheet>
  );
}
