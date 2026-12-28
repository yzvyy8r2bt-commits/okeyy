// Çip kazanınca lobide: ortada "+25.000 çip" çıkar, altın çipler sağ üstteki sayaca uçar, sayaç sayarak artar.
// cipKutla(n) her yerden çağrılır; lobi açık değilse ya da önünde pencere varsa bekler, lobi görününce oynar.
import React, { useEffect, useRef, useState } from 'react';
import { View, Image, Animated, Easing } from 'react-native';
import { Text } from './Yazi';
import { NUM_FONT } from './ui';
import { DOKU } from './media';
import { sfx } from './sound';
import { buzz } from './feel';
import * as L from './lobby';

let bekleyen = 0, haber = null;   // gösterilmeyi bekleyen çip; ekrandaki sayaç bunu henüz saymaz
export function cipKutla(n) { if (!(n > 0)) return; bekleyen += n; haber && haber(); }

// lobinin üst şeridindeki sayı
export function CipSayi({ kutu, style }) {
  const [, setT] = useState(0), sayan = useRef(null), a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let id = null;
    kutu.current = { ...(kutu.current || {}), yenile: () => setT(t => t + 1), say: n => {   // uçan çipler varınca: n kadar sayarak artar
      clearInterval(id); const t0 = Date.now();
      Animated.sequence([0, 1, 2].flatMap(() => [Animated.timing(a, { toValue: 1, duration: 110, useNativeDriver: true }), Animated.timing(a, { toValue: 0, duration: 130, useNativeDriver: true })])).start();
      id = setInterval(() => { const t = Math.min(1, (Date.now() - t0) / 900); sayan.current = Math.round(n * (1 - t) * (1 - t)); if (t >= 1) { clearInterval(id); sayan.current = null; } setT(x => x + 1); }, 33);
    } };
    return () => clearInterval(id);
  }, []);
  const v = Math.max(0, L.cips() - bekleyen - (sayan.current || 0));
  return <Animated.View style={{ transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) }] }}><Text allowFontScaling={false} style={style}>{L.chipFmt(v)}</Text></Animated.View>;
}

const ADET = 14;
function Cip({ i, s, x0, y0, x1, y1 }) {
  const a = useRef(new Animated.Value(0)).current, b = useRef(new Animated.Value(0)).current;
  const aci = (i / ADET) * Math.PI * 2 + (i % 2) * 0.3, r = s * (1.8 + (i % 3) * 0.7), dx = Math.cos(aci) * r * 1.7, dy = Math.sin(aci) * r;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 320, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
      Animated.delay(180 + i * 40),
      Animated.timing(b, { toValue: 1, duration: 560, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, []);
  const yol = (d, k) => Animated.add(Animated.multiply(a, d), b.interpolate({ inputRange: [0, 1], outputRange: [0, k - d] }));
  return (
    <Animated.View style={{ position: 'absolute', left: x0 - s / 2, top: y0 - s / 2, width: s, height: s, opacity: Animated.multiply(a.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }), b.interpolate({ inputRange: [0, 0.94, 1], outputRange: [1, 1, 0] })), transform: [{ translateX: yol(dx, x1 - x0) }, { translateY: yol(dy, y1 - y0) }, { scale: b.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }) }] }}>
      <Image source={DOKU.ik.cip} resizeMode="contain" style={{ width: s, height: s }} />
    </Animated.View>
  );
}
// lobinin en üstünde duran, dokunmayı engellemeyen katman. uygun: önünde pencere yok
export function CipUcus({ u, uygun, kutu }) {
  const kok = useRef(null), [is, setIs] = useState(null), [, setT] = useState(0), yazi = useRef(new Animated.Value(0)).current;
  useEffect(() => { haber = () => { setT(t => t + 1); kutu.current && kutu.current.yenile && kutu.current.yenile(); }; return () => { haber = null; }; }, []);
  const hazir = uygun && !is && bekleyen > 0;
  useEffect(() => {
    if (!hazir) return undefined;
    const t = setTimeout(() => {
      const hedef = kutu.current && kutu.current.ikon, k = kok.current;
      if (!hedef || !k) { bekleyen = 0; haber && haber(); return; }
      k.measureInWindow((kx, ky, kw, kh) => hedef.measureInWindow((x, y, w, h) => {
        if (!kw || !w) { bekleyen = 0; haber && haber(); return; }
        setIs({ n: bekleyen, x0: kw / 2, y0: kh * 0.47, x1: x - kx + w / 2, y1: y - ky + h / 2, no: Date.now() });
      }));
    }, 450);
    return () => clearTimeout(t);
  }, [hazir]);
  useEffect(() => {
    if (!is) return undefined;
    yazi.setValue(0); sfx('win'); buzz();
    Animated.sequence([Animated.timing(yazi, { toValue: 1, duration: 300, easing: Easing.out(Easing.back(1.7)), useNativeDriver: true }), Animated.delay(1250), Animated.timing(yazi, { toValue: 2, duration: 350, useNativeDriver: true })]).start();
    const t1 = setTimeout(() => { bekleyen = Math.max(0, bekleyen - is.n); kutu.current && kutu.current.say && kutu.current.say(is.n); }, 1080), t2 = setTimeout(() => setIs(null), 2050);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [is]);
  return (
    <View ref={kok} collapsable={false} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 60 }}>
      {is ? <React.Fragment key={is.no}>
        {Array.from({ length: ADET }, (_, i) => <Cip key={i} i={i} s={8 * u} x0={is.x0} y0={is.y0} x1={is.x1} y1={is.y1} />)}
        <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: is.y0 - 6 * u, height: 12 * u, alignItems: 'center', justifyContent: 'center', opacity: yazi.interpolate({ inputRange: [0, 0.4, 1, 2], outputRange: [0, 1, 1, 0] }), transform: [{ scale: yazi.interpolate({ inputRange: [0, 1, 2], outputRange: [0.4, 1, 1.08] }) }] }}>
          <View style={{ paddingHorizontal: 4 * u, paddingVertical: 1 * u, borderRadius: 6 * u, backgroundColor: 'rgba(24,10,4,0.86)', borderWidth: 0.45 * u, borderColor: '#ffd76a' }}>
            <Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '900', fontSize: 7 * u, lineHeight: 8.6 * u, color: '#ffe14d' }}>+{L.chipFmt(is.n)} çip</Text>
          </View>
        </Animated.View>
      </React.Fragment> : null}
    </View>
  );
}
