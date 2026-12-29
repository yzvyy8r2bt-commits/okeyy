// Istaka: 2 sıra x 15 yuva. Dokunmayı telefonun yerel jest sistemi (gesture-handler)
// yakalar; taşın konumu React'i yeniden çizmeden doğrudan güncellenir.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Animated, Easing, Image } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { tick } from './feel';
import TileFace, { TileBack } from './Tile';
import { DOKU } from './media';
import { Nabiz } from './ui';

export const COLS = 15;
export const ROWS = 2;

// Web'deki .rackbox / .rrow ölçüleri (u = ekran yüksekliği / 100)
export function rackGeom(width, u) {
  const bw = 0.35 * u, padX = 1 * u, padY = 0.9 * u;   // çerçeve ve iç boşluk
  const rowH = 12.8 * u, rowGap = 0.8 * u, rpx = 0.4 * u, rpy = 0.5 * u, gap = 0.25 * u;
  const inner = width - 2 * (bw + padX);
  const cellW = (inner - 2 * rpx - gap * (COLS - 1)) / COLS;
  const tileH = rowH - 2 * rpy - 0.6 * u;
  const ox = padX, oy = padY;   // çocuklar çerçevenin içinden konumlanır
  const height = 2 * (bw + padY) + ROWS * rowH + rowGap;
  return { u, width, height, cellW, tileH, gap, rowH, rowGap, rpx, rpy, ox, oy, fs: 6.8 * u };
}

function slotXY(g, slot) {
  const r = Math.floor(slot / COLS), c = slot % COLS;
  return { x: g.ox + g.rpx + c * (g.cellW + g.gap), y: g.oy + r * (g.rowH + g.rowGap) + g.rpy };
}

// Bırakılan noktaya göre hedef yuva (ıstaka içi koordinat); dışarıdaysa null
export function slotAt(g, cx, cy) {
  if (cy < 0 || cx < 0 || cx > g.width || cy > g.height) return null;
  const raw = (cx - g.ox - g.rpx) / (g.cellW + g.gap);
  let col = Math.floor(raw), after = raw - col > 0.5;
  if (col < 0) { col = 0; after = false; }
  if (col > COLS - 1) { col = COLS - 1; after = true; }
  const row = cy < g.oy + g.rowH + g.rowGap / 2 ? 0 : 1;
  return { to: row * COLS + col, after };
}

// per taşınırken: ilk taşın sol üst köşesine göre perin başlayacağı yuva; ıstakanın dışındaysa null
export function grupAt(g, x, y, n) {
  const cy = y + g.tileH / 2; if (cy < -g.tileH * 0.4 || cy > g.height + g.tileH * 0.4) return null;
  const col = Math.max(0, Math.min(COLS - n, Math.round((x - g.ox - g.rpx) / (g.cellW + g.gap))));
  return (cy < g.oy + g.rowH + g.rowGap / 2 ? 0 : 1) * COLS + col;
}
// peri topluca taşı: from = perin taşlarının yuvaları (soldan sağa), bas = ilk taşın gideceği yuva. Yer boşsa oraya konur;
// doluysa oradaki gruplar bölünmeden sağa/sola açılır (araya boşluk kalır). Sığmazsa hiçbir şey değişmez, false döner.
export function grupYerlestir(S, from, bas) {
  const L = from.length, r = Math.floor(bas / COLS), lo = r * COLS, g = from.map(k => S[k]), s = Math.max(0, Math.min(COLS - L, bas - lo));
  if (!L || L > COLS || g.some(t => !t)) return false;
  const eski = from[0] - lo, ayni = Math.floor(from[0] / COLS) === r, bosta = new Set(from), sira = [];
  for (let c = 0; c < COLS; c++) sira.push(bosta.has(lo + c) ? null : S[lo + c]);
  const yaz = () => { from.forEach(k => { S[k] = null; }); for (let c = 0; c < COLS; c++) S[lo + c] = sira[c]; };
  if (sira.slice(s, s + L).every(t => !t)) { g.forEach((t, k) => { sira[s + k] = t; }); yaz(); return true; }
  const grup = [];   // bitişik duran taşlar bir arada kalır
  for (let c = 0; c < COLS; c++) if (sira[c]) { if (c && sira[c - 1]) grup[grup.length - 1].t.push(sira[c]); else grup.push({ p: c, t: [sira[c]] }); }
  const orta = s + L / 2, sol = [], sag = [];
  for (const x of grup) { const o = x.p + x.t.length / 2; (o < orta || (o === orta && ayni && eski < s) ? sol : sag).push(x); }
  const hep = [...sol, { p: s, t: g }, ...sag], top = hep.reduce((a, x) => a + x.t.length, 0);
  const ara = top + hep.length - 1 <= COLS ? 1 : top <= COLS ? 0 : -1; if (ara < 0) return false;
  for (let i = sol.length - 1; i >= 0; i--) hep[i].p = Math.min(hep[i].p, hep[i + 1].p - ara - hep[i].t.length);
  for (let i = sol.length + 1; i < hep.length; i++) hep[i].p = Math.max(hep[i].p, hep[i - 1].p + hep[i - 1].t.length + ara);
  for (let i = 0, en = 0; i < hep.length; i++) { hep[i].p = Math.max(hep[i].p, en); en = hep[i].p + hep[i].t.length + ara; }
  for (let i = hep.length - 1, en = COLS; i >= 0; i--) { hep[i].p = Math.min(hep[i].p, en - hep[i].t.length); en = hep[i].p - ara; }
  sira.fill(null); for (const x of hep) x.t.forEach((t, k) => { sira[x.p + k] = t; });
  yaz(); return true;
}

const ND = true;   // animasyonlar telefonun kendi çizim katmanında (JavaScript'i beklemez)

function DraggableTileBase({ tile, slot, geom, ver, fresh, gb, gbShow, hw, hedef, grup, kayit, hover, onDrop, onGrup, onDropOut, onGost }) {
  const p0 = slotXY(geom, slot);
  const pos = useRef(new Animated.ValueXY(p0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const cur = useRef({ ...p0 });      // taşın mantıksal konumu (parmağın götürdüğü yer)
  const st = useRef({ x: 0, y: 0 });
  const [up, setUp] = useState(false);
  const dragging = useRef(false);
  const slotRef = useRef(slot); slotRef.current = slot;
  const cb = useRef({}); cb.current = { onDrop, onGrup, onDropOut, onGost, hover, grup };
  const gbRef = useRef(gb); gbRef.current = gb;
  // okey: basılı tutunca ters döner (beyaz yüz); 0,6 sn tutulursa ters kalır (web ile aynı)
  const [back, setBack] = useState(!!tile.mark && !!tile.wild);   // sadece okey ters durabilir
  // yeni el / yeni taş: taşın ters durumu kayıttan gelsin (aynı numaralı taş yeni elde başka taş olabilir)
  useEffect(() => { if (!press.current.peeked) setBack(!!tile.mark && !!tile.wild); }, [tile, ver]);
  const flipV = useRef(new Animated.Value(1)).current;
  const press = useRef({ moved: false, peeked: false, t1: null, t2: null });
  const flipTo = (on) => {
    Animated.timing(flipV, { toValue: 0, duration: 120, useNativeDriver: ND }).start(() => {
      setBack(on);
      Animated.timing(flipV, { toValue: 1, duration: 140, useNativeDriver: ND }).start();
    });
  };
  const clearPress = () => { clearTimeout(press.current.t1); clearTimeout(press.current.t2); };

  const goHome = (spring) => {
    const p = slotXY(geom, slotRef.current);
    cur.current = p;
    (spring
      ? Animated.spring(pos, { toValue: p, friction: 9, tension: 340, useNativeDriver: ND })
      : Animated.timing(pos, { toValue: p, duration: 85, easing: Easing.out(Easing.quad), useNativeDriver: ND })).start();
  };

  // perin son taşının sağ üst köşesinden tutulunca bütün per birlikte gider: her taş hareketini buraya kaydeder
  const kal = (on) => {
    dragging.current = on;
    if (on) { pos.stopAnimation(); st.current = { ...cur.current }; setUp(true); }
    Animated.timing(lift, { toValue: on ? 1 : 0, duration: on ? 35 : 70, useNativeDriver: ND }).start(on ? undefined : () => setUp(false));
  };
  const git = (dx, dy) => { cur.current = { x: st.current.x + dx, y: st.current.y + dy }; pos.setValue(cur.current); };
  useEffect(() => {
    const o = { kal, git, don: () => goHome(true), yer: () => cur.current, yuva: () => slotRef.current };
    kayit.set(tile.id, o);
    return () => { if (kayit.get(tile.id) === o) kayit.delete(tile.id); };
  });

  // yuva değişince (dizme, araya sokma, kayma) yumuşakça yerine git
  useEffect(() => { if (!dragging.current) goHome(false); }, [slot, geom, ver]);

  // per topluca tutulurken parmağın altındaki taşın (perin son taşı) ortası; ıstakanın dışında mı
  const tutulan = () => ({ cx: cur.current.x + geom.cellW / 2, cy: cur.current.y + geom.tileH / 2 });
  const disarida = (t) => t.cy < 0 && (t.cx < 0 || t.cx > geom.width);   // AT / Yan köşelerinin alt kenarı ıstakanın üst hizasında kalır; yana taşırmak ise perin sona konmasıdır

  const pan = useMemo(() => Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .maxPointers(1)
    .shouldCancelWhenOutside(false)
    .onBegin((e) => {
      const pr = press.current; pr.moved = false; pr.peeked = false; pr.grup = null; clearPress();
      const ids = cb.current.grup;
      if (ids && e && e.x >= geom.cellW * 0.6 && e.y <= geom.tileH * 0.42) {   // köşeden tutuldu: per topluca
        const l = ids.split(',').map(id => kayit.get(+id));
        if (l.every(Boolean)) {
          pr.grup = l; l.forEach(x => x.kal(true));
          cb.current.hover && cb.current.hover.begin(l.length);
          tick(); return;
        }
      }
      dragging.current = true;
      if (gbRef.current) {          // göstergeye basılı tutunca "Gösterge bende"
        pr.t1 = setTimeout(() => { if (!pr.moved) { pr.peeked = true; cb.current.onGost && cb.current.onGost(tile); } }, 350);
      } else if (tile.wild) {
        pr.t1 = setTimeout(() => { if (!pr.moved) { pr.peeked = true; if (!tile.mark) flipTo(true); } }, 320);
        pr.t2 = setTimeout(() => { if (!pr.moved) { tile.mark = !tile.mark; pr.marked = true; } }, 600);
      }
      pos.stopAnimation();
      cb.current.hover && cb.current.hover.begin();
      st.current = { ...cur.current };
      setUp(true);
      Animated.timing(lift, { toValue: 1, duration: 35, useNativeDriver: ND }).start();
      tick();
    })
    .onUpdate((e) => {
      const pr = press.current;
      if (pr.grup) {
        pr.moved = true; pr.grup.forEach(x => x.git(e.translationX, e.translationY));
        const y0 = pr.grup[0].yer(), bas = grupAt(geom, y0.x, y0.y, pr.grup.length);
        if (cb.current.hover) { cb.current.hover.grup(bas, pr.grup.length); const t = tutulan(); if (bas === null || disarida(t)) cb.current.hover.at(null, t.cx, t.cy, tile); else cb.current.hover.iceri(); }   // ıstakadan çıkınca AT köşesi / per yine parlasın
        return;
      }
      if (!pr.moved && Math.hypot(e.translationX, e.translationY) > 4) {
        pr.moved = true; clearPress();
        if (pr.peeked && tile.wild && !tile.mark) flipTo(false);
        pr.peeked = false;
      }
      const x = st.current.x + e.translationX, y = st.current.y + e.translationY;
      cur.current = { x, y };
      pos.setValue(cur.current);
      if (pr.moved && cb.current.hover) {   // taşın gideceği yer belli olsun
        const cx = x + geom.cellW / 2, cy = y + geom.tileH / 2;
        cb.current.hover.at(slotAt(geom, cx, cy), cx, cy, tile);
      }
    })
    .onEnd(() => {
      const l = press.current.grup;
      if (l) {
        const y0 = l[0].yer(), bas = grupAt(geom, y0.x, y0.y, l.length), t = tutulan();
        if (bas === null || disarida(t)) {   // ıstakanın dışına bırakıldı: per geri döner, parmağın tuttuğu taş tek taş gibi atılır / işlenir / geri bırakılır
          l.forEach(x => x.don()); cb.current.onDropOut && cb.current.onDropOut(tile, t.cx, t.cy); return;
        }
        if (bas === l[0].yuva() || !cb.current.onGrup(l.map(x => x.yuva()), bas)) l.forEach(x => x.don());
        return;
      }
      const { x, y } = cur.current;
      const cx = x + geom.cellW / 2, cy = y + geom.tileH / 2;
      const hit = slotAt(geom, cx, cy);
      if (!hit) {   // ıstakanın dışına bırakıldı: at / yan / işle
        goHome(true);
        cb.current.onDropOut && cb.current.onDropOut(tile, cx, cy);
        return;
      }
      if (hit.to === slotRef.current) goHome(true);
      else cb.current.onDrop(slotRef.current, hit.to, hit.after);
    })
    .onFinalize(() => {
      cb.current.hover && cb.current.hover.end();
      const pr = press.current; clearPress();
      if (pr.grup) { pr.grup.forEach(x => x.kal(false)); pr.grup = null; return; }
      dragging.current = false;
      if (pr.peeked && tile.wild) { if (!tile.mark) flipTo(false); }
      pr.peeked = false; pr.marked = false;
      Animated.timing(lift, { toValue: 0, duration: 70, useNativeDriver: ND }).start(() => setUp(false));
    }), [geom, tile]);

  const style = {
    transform: [
      { translateX: pos.x },
      { translateY: Animated.add(pos.y, Animated.multiply(lift, -geom.tileH * 0.12)) },
      { scale: Animated.add(1, Animated.multiply(lift, 0.1)) },
    ],
    zIndex: up ? 100 : 1,
    elevation: up ? 12 : 2,
    shadowOpacity: up ? 0.55 : 0.25,
    shadowRadius: up ? 10 : 2,
  };

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.tileWrap, style]}>
        <Animated.View style={{ transform: [{ scaleX: flipV }] }}>
          {tile.hidden ? <TileBack w={geom.cellW} h={geom.tileH} fs={geom.fs} /> : <TileFace tile={tile} w={geom.cellW} h={geom.tileH} fs={geom.fs} glow={fresh} gb={gb && gbShow && !back} blank={back} hw={hw} />}
        </Animated.View>
        {hedef ? <Nabiz u={geom.u} r={0.9} pay={0.45} /> : null}
      </Animated.View>
    </GestureDetector>
  );
}
// sadece kendi bilgisi değişen taş yeniden çizilir (botlar oynarken ıstaka boşuna çizilmez)
const DraggableTile = React.memo(DraggableTileBase, (a, b) =>
  a.tile === b.tile && a.slot === b.slot && a.geom === b.geom && a.ver === b.ver &&
  a.fresh === b.fresh && a.gb === b.gb && a.gbShow === b.gbShow && a.hw === b.hw && a.hedef === b.hedef && a.grup === b.grup);

// grupSon: { perin son taşı: 'perin taşları' } — son taşın sağ üst köşesinden tutulunca bütün per taşınır
// hedefIds / hedefGoz: eğitimde parlayan taşlar ve taşın bırakılacağı göz
export default function Rack({ slots, geom, ver, freshId, gbId, gbShow, hwIds, hedefIds, hedefGoz, grupSon, myTurn, onDrop, onGrup, onDropOut, onGost, onHoverOut }) {
  const g = geom;
  // sürüklerken taşın bırakılacağı yuva parlar
  const hlPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const hlOp = useRef(new Animated.Value(0)).current;
  const gRef = useRef(g); gRef.current = g;
  const outRef = useRef(onHoverOut); outRef.current = onHoverOut;
  const hover = useRef(null), kayit = useRef(new Map()).current;
  const [hlN, setHlN] = useState(1);   // parlayan yuva sayısı (per taşınırken perin boyu)
  if (!hover.current) {
    const h = { cur: -1, out: false };
    h.begin = (n = 1) => { h.cur = -1; h.out = false; setHlN(n); };
    h.grup = (bas) => { if (bas === h.cur || (bas === null && h.cur === -1)) return; h.cur = bas === null ? -1 : bas; if (bas !== null) hlPos.setValue(slotXY(gRef.current, bas)); hlOp.setValue(bas === null ? 0 : 1); };
    h.at = (hit, cx, cy, t) => {
      if (hit) {
        if (h.out) { h.out = false; outRef.current && outRef.current(null); }
        if (hit.to !== h.cur) { h.cur = hit.to; hlPos.setValue(slotXY(gRef.current, hit.to)); hlOp.setValue(1); }
      } else {
        if (h.cur !== -1) { h.cur = -1; hlOp.setValue(0); }
        h.out = true; outRef.current && outRef.current(cx, cy, t);
      }
    };
    h.iceri = () => { if (h.out) { h.out = false; outRef.current && outRef.current(null); } };
    h.end = () => { h.cur = -1; hlOp.setValue(0); if (h.out) { h.out = false; outRef.current && outRef.current(null); } };
    hover.current = h;
  }
  const rows = [0, 1].map(r => (
    <View key={'r' + r} style={[styles.row, { left: g.ox, right: g.ox, top: g.oy + r * (g.rowH + g.rowGap), height: g.rowH, borderRadius: g.u }]} />
  ));
  const holes = [];
  for (let i = 0; i < COLS * ROWS; i++) {
    const p = slotXY(g, i);
    holes.push(<View key={'h' + i} style={[styles.hole, { left: p.x, top: p.y, width: g.cellW, height: g.tileH + 0.6 * g.u, borderRadius: 0.7 * g.u }]} />);
  }
  const tiles = [];
  slots.forEach((t, i) => {
    if (!t) return;
    tiles.push(
      <DraggableTile key={t.id} tile={t} slot={i} geom={g} ver={ver}
        fresh={t.id === freshId} gb={t.id === gbId} gbShow={gbShow !== false} hw={!!(hwIds && hwIds.has(t.id))} hedef={!!(hedefIds && hedefIds.includes(t.id))} grup={(grupSon && grupSon[t.id]) || null} kayit={kayit} hover={hover.current} onDrop={onDrop} onGrup={onGrup} onDropOut={onDropOut} onGost={onGost} />,
    );
  });
  return (
    <View style={[styles.rack, { width: g.width, height: g.height, borderRadius: 2.2 * g.u, borderWidth: 0.35 * g.u }, myTurn && styles.rackOn]}>
      <Image pointerEvents="none" source={DOKU.istaka} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', borderRadius: 1.9 * g.u }} />
      {holes}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: hlN * (g.cellW + g.gap) - g.gap, height: g.tileH + 0.6 * g.u, borderRadius: 0.8 * g.u,
        borderWidth: 0.35 * g.u, borderColor: '#ffbb33', backgroundColor: 'rgba(255,187,51,0.28)', opacity: hlOp, transform: hlPos.getTranslateTransform() }} />
      {hedefGoz !== null && hedefGoz !== undefined ? <View pointerEvents="none" style={{ position: 'absolute', left: slotXY(g, hedefGoz).x, top: slotXY(g, hedefGoz).y, width: g.cellW, height: g.tileH }}><Nabiz u={g.u} r={0.9} pay={0.1} /></View> : null}
      {tiles}
    </View>
  );
}

const styles = StyleSheet.create({
  rack: { overflow: 'visible', backgroundColor: '#4a2412', borderColor: '#b9853f', shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  rackOn: { borderColor: '#ffbb33', shadowColor: '#ffbb33', shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  rim: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: 'rgba(255,187,51,0.45)' },
  row: { position: 'absolute', backgroundColor: 'rgba(22,8,2,0.55)', borderBottomWidth: 1, borderBottomColor: 'rgba(255,200,140,0.18)' },
  hole: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.25)' },
  tileWrap: {
    position: 'absolute', left: 0, top: 0,
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 },
  },
});
