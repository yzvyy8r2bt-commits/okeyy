// Açılış ekranı: kahvehanede dayı çayını tabaktan alır, yudumlar, geri koyar ve ekrana göz kırpar.
// Hareketin tamamı kodla (resim parçaları döndürülüp kaydırılarak) yapılır; video yok.
import React, { useEffect, useMemo, useRef } from 'react';
import { View, Image, Animated, Easing } from 'react-native';
import { DOKU } from './media';

const SW = 1672, SH = 941;                       // sahne resmi ölçüsü
const P = {                                       // parçaların döndürme noktaları (resim pikseli)
  onkol: { w: 274, h: 215, px: 69.7, py: 90 }, el: { w: 229, h: 225, px: 63.5, py: 195 },
  elbos: { w: 229, h: 186, px: 63.5, py: 156 }, bardak: { w: 74, h: 192, px: 37, py: 132 },
  kirp: { x: 560, y: 0, w: 470, h: 420 },
};
const LF = 185.91, OFF = [97.5, -63];             // önkol boyu, bilekten bardağa
const T = 4.6, ADIM = 30;                         // döngü süresi (sn), saniyedeki örnek
const G_TABAK = [336, 600], G_AGIZ = [830, 350], E_TABAK = [470, 660], E_AGIZ = [650, 585];
const G_GIZLI = [650, 610], E_GIZLI = [780, 630];
const yum = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const ara = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

function poz(t) {
  // 0.30-0.75 el gelir · 0.75-1.40 kaldırır · 1.40-2.00 yudum · 2.00-2.65 indirir · 2.65-3.10 el çekilir · 3.25-3.65 göz kırpar
  if (t < 0.3 || t >= 3.1) return null;
  if (t < 0.75) { const k = yum((t - 0.3) / 0.45); return { G: ara(G_GIZLI, G_TABAK, k), E: ara(E_GIZLI, E_TABAK, k), tilt: 0, dolu: false }; }
  if (t >= 2.65) { const k = yum((t - 2.65) / 0.45); return { G: ara(G_TABAK, G_GIZLI, k), E: ara(E_TABAK, E_GIZLI, k), tilt: 0, dolu: false }; }
  let k = 1;
  if (t < 1.4) k = yum((t - 0.75) / 0.65); else if (t >= 2.0) k = 1 - yum((t - 2.0) / 0.65);
  const G = ara(G_TABAK, G_AGIZ, k); G[1] -= Math.sin(k * Math.PI) * 90;
  const tilt = t >= 1.4 && t < 2.0 ? -0.28 * Math.sin((t - 1.4) / 0.6 * Math.PI) : 0;
  return { G, E: ara(E_TABAK, E_AGIZ, k), tilt, dolu: true };
}

function izler() {
  const n = Math.round(T * ADIM), inp = [], o = { ex: [], ey: [], er: [], es: [], wx: [], wy: [], wr: [], kol: [], dolu: [], bos: [], tabak: [], kirp: [] };
  let son = null;
  for (let i = 0; i <= n; i++) {
    const t = i / ADIM; inp.push(t);
    const p = poz(t) || son || poz(0.3);
    if (poz(t)) son = poz(t);
    const c = Math.cos(p.tilt), s = Math.sin(p.tilt);
    const W = [p.G[0] - (c * OFF[0] - s * OFF[1]), p.G[1] - (s * OFF[0] + c * OFF[1])];
    const v = [W[0] - p.E[0], W[1] - p.E[1]];
    o.ex.push(p.E[0]); o.ey.push(p.E[1]); o.er.push(Math.atan2(v[1], v[0]) * 180 / Math.PI + 'deg'); o.es.push(Math.hypot(v[0], v[1]) / LF);
    o.wx.push(W[0]); o.wy.push(W[1]); o.wr.push(p.tilt * 180 / Math.PI + 'deg');
    const gor = poz(t) ? Math.max(0, Math.min(1, (t - 0.3) / 0.15, (3.1 - t) / 0.15)) : 0;
    const d = poz(t) ? (poz(t).dolu ? 1 : 0) : 0;
    o.kol.push(gor); o.dolu.push(d); o.bos.push(1 - d); o.tabak.push(d ? 0 : 1);
    o.kirp.push(t >= 3.25 && t < 3.65 ? 1 : 0);
  }
  return { inp, o };
}

export default function DayiAcilis({ width, height }) {
  const t = useRef(new Animated.Value(0)).current;
  const iz = useMemo(izler, []);
  useEffect(() => {
    const a = Animated.loop(Animated.timing(t, { toValue: T, duration: T * 1000, easing: Easing.linear, useNativeDriver: true }));
    a.start(); return () => a.stop();
  }, []);
  const ip = (k) => t.interpolate({ inputRange: iz.inp, outputRange: iz.o[k], extrapolate: 'clamp' });
  const sc = Math.max(width / SW, height / SH);
  const parca = (src, p, tr, op) => (
    <Animated.Image source={src} style={{ position: 'absolute', left: -p.px, top: -p.py, width: p.w, height: p.h, opacity: op, transformOrigin: `${p.px}px ${p.py}px`, transform: tr }} />
  );
  const sahne = <Image source={DOKU.dayi.sahne} style={{ position: 'absolute', left: 0, top: 0, width: SW, height: SH }} />;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden', backgroundColor: '#1a0c06' }}>
      <View style={{ position: 'absolute', left: (width - SW) / 2, top: (SH * sc - SH) / 2, width: SW, height: SH, transform: [{ scale: sc }] }}>
        {sahne}
        <Animated.Image source={DOKU.dayi.kirp} style={{ position: 'absolute', left: P.kirp.x, top: P.kirp.y, width: P.kirp.w, height: P.kirp.h, opacity: ip('kirp') }} />
        {parca(DOKU.dayi.bardak, P.bardak, [{ translateX: G_TABAK[0] }, { translateY: G_TABAK[1] }], ip('tabak'))}
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, opacity: ip('kol') }}>
          {parca(DOKU.dayi.onkol, P.onkol, [{ translateX: ip('ex') }, { translateY: ip('ey') }, { rotate: ip('er') }, { scaleX: ip('es') }])}
          {parca(DOKU.dayi.el, P.el, [{ translateX: ip('wx') }, { translateY: ip('wy') }, { rotate: ip('wr') }], ip('dolu'))}
          {parca(DOKU.dayi.elbos, P.elbos, [{ translateX: ip('wx') }, { translateY: ip('wy') }, { rotate: ip('wr') }], ip('bos'))}
        </Animated.View>
        {/* ıstaka ve önü: kol bunun arkasında kalır */}
        <View style={{ position: 'absolute', left: 428, top: 550, width: 816, height: SH - 550, overflow: 'hidden' }}>
          <Image source={DOKU.dayi.sahne} style={{ position: 'absolute', left: -428, top: -550, width: SW, height: SH }} />
        </View>
      </View>
    </View>
  );
}
