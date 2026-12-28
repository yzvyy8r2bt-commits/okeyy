// Ortak arayüz parçaları (masa ve lobi)
import { RENK } from './renk';
import React, { useEffect, useRef } from 'react';
import { View, Pressable, StyleSheet, Animated, Easing, Image, PixelRatio, Platform } from 'react-native';
import { Text } from './Yazi';
import { NUM_FONT } from './Tile';
import { DOKU } from './media';
import { useGeri } from './geri';
import { useSafeAreaInsets } from './guvenli';
export { NUM_FONT };

export const C = {
  amber: RENK.turuncu, amber2: '#e98a0c', amberInk: RENK.kahveYazi, ink: RENK.krem, muted: RENK.metinSoluk,
  line: 'rgba(255,255,255,0.14)', panel: 'rgba(34,15,5,0.82)', good: '#4fe0a3', bad: '#ff6b5e',
};

export const cyc = (arr, v, d) => { const i = arr.indexOf(v); return arr[(i + d + arr.length) % arr.length]; };

// üç parçalı resimli zemin (sol uç · esneyen orta · sağ uç): düğme her genişlikte bozulmadan uzar
// Parçalar 1 piksel üst üste biner: ekranda parça aralarında ince çizgi (dikiş) görünmesin
const R = v => PixelRatio.roundToNearestPixel(v);
const OV = 1;
export function Skin({ src, style, cr = 0.55 }) {
  const [sz, setSz] = React.useState(null);   // uçların genişliği yüksekliğe göre (resim oranı cr)
  const W = sz ? sz.w : 0, h = sz ? sz.h : 0, cw = R(h * cr);
  return (
    <View pointerEvents="none" onLayout={e => setSz({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, style]}>
      {h ? <>
        <Image source={src[1]} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: cw - OV, width: Math.max(0, W - 2 * cw + 2 * OV), height: h }} />
        <Image source={src[0]} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: 0, width: cw, height: h }} />
        <Image source={src[2]} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: W - cw, width: cw, height: h }} />
      </> : null}
    </View>
  );
}
// dikey üç parça: üst ve alt uç genişliğe göre ölçeklenir, orta esner (Çift Diz / Seri Diz)
export function VSkin({ src, style, tr = 167 / 180, br = 83 / 180 }) {
  const [sz, setSz] = React.useState(null);
  const w = sz ? sz.w : 0, H = sz ? sz.h : 0, t = R(w * tr), b = R(w * br);
  return (
    <View pointerEvents="none" onLayout={e => setSz({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, style]}>
      {w ? <>
        <Image source={src[1]} resizeMode="stretch" style={{ position: 'absolute', left: 0, width: w, top: t - OV, height: Math.max(0, H - t - b + 2 * OV) }} />
        <Image source={src[0]} resizeMode="stretch" style={{ position: 'absolute', left: 0, width: w, top: 0, height: t }} />
        <Image source={src[2]} resizeMode="stretch" style={{ position: 'absolute', left: 0, width: w, top: H - b, height: b }} />
      </> : null}
    </View>
  );
}
// dokuz parçalı çerçeve: köşeler sabit (k), kenarlar ve orta esner — her boyutta bozulmadan
export function Frame9({ src, k: k0, style }) {
  const [sz, setSz] = React.useState(null);
  const k = R(k0), m = k - OV;
  const W = sz ? sz.w : 0, H = sz ? sz.h : 0, iw = Math.max(0, W - 2 * m), ih = Math.max(0, H - 2 * m);
  const I = (s, st) => <Image source={s} resizeMode="stretch" style={[{ position: 'absolute' }, st]} />;
  return (
    <View pointerEvents="none" onLayout={e => setSz({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, style]}>
      {sz ? <>
        {I(src.c, { top: m, left: m, width: iw, height: ih })}
        {I(src.t, { top: 0, left: m, width: iw, height: k })}
        {I(src.b, { top: H - k, left: m, width: iw, height: k })}
        {I(src.l, { top: m, left: 0, width: k, height: ih })}
        {I(src.r, { top: m, left: W - k, width: k, height: ih })}
        {I(src.tl, { top: 0, left: 0, width: k, height: k })}
        {I(src.tr, { top: 0, left: W - k, width: k, height: k })}
        {I(src.bl, { top: H - k, left: 0, width: k, height: k })}
        {I(src.br, { top: H - k, left: W - k, width: k, height: k })}
      </> : null}
    </View>
  );
}
export function Btn({ u, label, onPress, pri, sm, disabled, style, wood = true, icon, hitSlop, kirmizi }) {   // kirmizi: geri dönüşü olan ama dikkat isteyen iş (çıkış, hesap silme)
    // varsayılan: resimli ahşap / turuncu düğme
  return (
    <Pressable disabled={disabled} onPress={onPress} hitSlop={hitSlop} needsOffscreenAlphaCompositing={!!disabled} style={({ pressed }) => [
      styles.btn, { minHeight: (sm ? 6.6 : 7.4) * u, paddingHorizontal: (sm ? 1.6 : 2 * 1) * u, borderRadius: 1.6 * u },
      pri && [styles.btnPri, { borderBottomWidth: 0.4 * u }],
      wood && { backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 0, paddingHorizontal: (sm ? 2.4 : 2.8) * u }, disabled && { opacity: 0.36 }, pressed && { transform: [{ translateY: 1 }], opacity: 0.85 }, style]}>
      {wood ? <Skin src={kirmizi ? DOKU.ark.btn3 : pri ? DOKU.btn.tur : DOKU.btn.ahsap} cr={kirmizi ? 0.53 : undefined} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.8 * u, flexShrink: 1 }}>
        {icon ? <Image source={icon} resizeMode="contain" style={{ width: 4 * u, height: 4 * u }} /> : null}
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[styles.btnTxt, { flexShrink: 1 }, { fontSize: (sm ? 2.8 : 2.9) * u }, wood && !pri && { color: RENK.metin }, pri && { color: C.amberInk }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

export function Toggle({ u, label, desc, on, onPress, big }) {
  // satırın sağında büyük ✓ / ✕ düğmesi: yeşil = açık, kırmızı = kapalı
  const k = big ? 1.2 : 1, sq = (big ? 6.2 : 5.4) * u;
  return (
    <Pressable onPress={onPress} style={[styles.mchip, { borderRadius: 1.2 * u, paddingHorizontal: 1.3 * u, minHeight: (big ? 8 : 6.8) * u, gap: 1.2 * u, marginBottom: (big ? 0.8 : 0.6) * u }, on && styles.mchipOn]}>
      <View style={{ flex: 1 }}>
        <Text allowFontScaling={false} style={{ color: on ? C.ink : C.muted, fontWeight: '700', fontSize: 2.4 * k * u }}>{label}</Text>
        {desc ? <Text allowFontScaling={false} numberOfLines={2} style={{ color: C.muted, fontSize: (big ? 2.1 : 2) * u }}>{desc}</Text> : null}
      </View>
      <Image source={on ? DOKU.ui.tik : DOKU.ui.carpi} resizeMode="contain" style={{ width: sq * 1.1, height: sq * 1.1 }} />
    </Pressable>
  );
}

// seçici kutusunun resmi: Katlamalı/Kapalı kırmızı, Yardımlı mavi, Açık yeşil, Fark etmez koyu, diğer seçimler altın
export function slotOf(label) {
  const t = String(label || '').trim();
  if (t === 'Katlamalı' || t === 'Katlamalı 101' || t === 'Kapalı') return 'kirmizi';
  if (t === 'Yardımlı') return 'mavi';
  if (t === 'Açık') return 'yesil';
  if (t === 'Fark etmez' || t === '') return 'koyu';
  return 'altin';
}
// resimli değer kutusu (dokununca sıradaki seçenek)
export function SlotBox({ u, label, onPress, h, fs, font, style }) {
  const k = slotOf(label);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ flex: 1, height: h || 6.4 * u, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 * u }, pressed && { opacity: 0.85 }, style]}>
      <Skin src={DOKU.slot[k]} />
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: k === 'altin' ? RENK.koyuYazi : RENK.beyaz, fontFamily: font, fontWeight: '900', fontSize: fs || 2.8 * u, textShadowColor: k === 'altin' ? 'transparent' : 'rgba(0,0,0,0.5)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } }}>{label}</Text>
    </Pressable>
  );
}
// resimli ok düğmesi (ahşap kare, altın ok)
export function ArrowBtn({ u, dir, onPress, s }) {
  const z = s || 6.6 * u;
  return (
    <Pressable onPress={onPress} hitSlop={8} style={({ pressed }) => [{ width: z, height: z }, pressed && { opacity: 0.7, transform: [{ scale: 0.95 }] }]}>
      <Image source={DOKU.ui.ok} resizeMode="contain" style={{ width: '100%', height: '100%', transform: dir > 0 ? [{ scaleX: -1 }] : [] }} />
    </Pressable>
  );
}
// seçilince renk: Katlamalı kırmızı, Yardımlı mavi
export function tone(label) {
  const t = String(label || '').trim();
  if (t === 'Katlamalı' || t === 'Katlamalı 101') return { bg: '#b3261e', bd: RENK.kirmizi, fg: RENK.beyaz };
  if (t === 'Yardımlı') return { bg: '#1f63c4', bd: '#8cc4ff', fg: RENK.beyaz };
  return null;
}
export function Pick({ u, title, val, onPrev, onNext }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 0.8 * u }}>
      <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, flex: 1 }}>{title}</Text>
      <Btn u={u} sm label="‹" onPress={onPrev} />
      <Text allowFontScaling={false} style={[{ color: C.ink, fontWeight: '800', fontSize: 2.4 * u, minWidth: 14 * u, textAlign: 'center', borderRadius: u, overflow: 'hidden' }, tone(val) && { backgroundColor: tone(val).bg, color: tone(val).fg }]}>{val}</Text>
      <Btn u={u} sm label="›" onPress={onNext} />
    </View>
  );
}

// Bütün pencerelerin ortak başlığı ve iç boşluğu
export const PEN = (u, dik = 3.2) => ({ borderRadius: 2.4 * u, paddingHorizontal: 4.6 * u, paddingVertical: dik * u });
export function Baslik({ u, children, style }) {
  return <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[{ color: C.amber, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.4 * u, lineHeight: 5.6 * u, textAlign: 'center', marginBottom: 0.8 * u, marginHorizontal: 5 * u, flexShrink: 0, alignSelf: 'stretch' }, style]}>{children}</Text>;
}
// Kurdeleli başlık: yazı kurdelenin içinde (Oyun Bitti, Günlük Hediye). simge: tacın yerinde duran küçük resim
export function Serit({ u, w = 62, children, simge }) {
  const h = w * 150 / 640;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -h * 0.56 * u, left: 0, right: 0, alignItems: 'center', zIndex: 5 }}>
      <View style={{ width: w * u, height: h * u, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={DOKU.son.serit} resizeMode="contain" style={{ position: 'absolute', width: '100%', height: '100%' }} />
        {simge ? <Image source={simge} resizeMode="contain" style={{ position: 'absolute', top: -h * 0.34 * u, width: h * 0.76 * u, height: h * 0.76 * u }} /> : null}
        <Text allowFontScaling={false} numberOfLines={1} style={{ color: RENK.krem, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.4 * u, lineHeight: 5.4 * u, marginTop: h * 0.25 * u, textShadowColor: 'rgba(60,0,0,0.8)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } }}>{children}</Text>
      </View>
    </View>
  );
}
// Altın çerçeveli sekmeler (Ayarlar, Görevler): [[anahtar, yazı, küçük ek]]
export function Sekmeler({ u, list, sec, onSec, h = 6.8, fs = 2.8, gap = 1.2, style }) {
  return (
    <View style={[{ flexDirection: 'row', gap: gap * u }, style]}>
      {list.map(([k, ad, ek]) => (
        <Pressable key={String(k)} onPress={() => onSec(k)} hitSlop={{ top: 6, bottom: 6 }} style={({ pressed }) => ({ flex: 1, height: h * u, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1.4 * u, opacity: pressed ? 0.85 : 1 })}>
          <Skin src={k === sec ? DOKU.sekmesec : DOKU.sekme} />
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: k === sec ? RENK.koyuYazi : RENK.metin, fontWeight: '900', fontSize: fs * u }}>{ad}{ek ? <Text style={{ fontSize: fs * 0.88 * u }}> {ek}</Text> : null}</Text>
        </Pressable>
      ))}
    </View>
  );
}
// yazının yanında küçük simge
export function Simge({ src, s, style }) { return <Image source={src} resizeMode="contain" style={[{ width: s, height: s }, style]} />; }
// altın çip simgesi
export function Coin({ s }) {
  return <Image source={DOKU.ik.cip} resizeMode="contain" style={{ width: s * 1.25, height: s * 1.25, marginRight: s * 0.3 }} />;
}

const styles = StyleSheet.create({
  btn: { backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  btnPri: { backgroundColor: '#f7a624', borderColor: 'transparent', borderBottomColor: '#a85d00' },
  btnTxt: { color: C.ink, fontWeight: '800' },
  mchip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(0,0,0,0.35)' },
  mchipOn: { borderColor: 'rgba(255,187,51,0.7)', backgroundColor: 'rgba(255,187,51,0.12)' },
  box2: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
});

// Pencerelerin sağ üst köşesindeki kapatma (X) düğmesi: altın çerçeveli, her pencerede aynı; köşenin dışına taşar
// eğitim ödülü yazısı: altın hap içinde çip resmi ve miktar
export function OdulHapi({ u, t, b = 2.6, style }) {
  return (
    <View pointerEvents="none" style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 0.5 * b * u, height: 1.9 * b * u, paddingHorizontal: 0.7 * b * u, borderRadius: b * u, backgroundColor: '#2f7d3b', borderWidth: 0.35 * u, borderColor: '#ffd76a' }, style]}>
      <Coin s={1.2 * b * u} />
      <Text allowFontScaling={false} numberOfLines={1} style={{ color: '#fff3c4', fontWeight: '900', fontSize: b * u }}>{t}</Text>
    </View>
  );
}
export function KapatX({ u, onPress, top, right }) {
  useGeri(!!onPress, onPress);   // Android geri tuşu da pencereyi kapatır
  if (!onPress) return null;
  return (
    <Pressable onPress={onPress} hitSlop={12} style={({ pressed }) => ({ position: 'absolute', top: top !== undefined ? top : -3.2 * u, right: right !== undefined ? right : -3.2 * u, zIndex: 60, elevation: 60, width: 10 * u, height: 10 * u, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
      <Image source={DOKU.kapat} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
    </Pressable>
  );
}
// Kısa bildirim: ahşap tabela, her pencerenin önünde (iyi: yeşil ✓, kötü: kırmızı !). Lobi, bekleme ve masada aynı
// ust: üstten uzaklık (u) — lobide üst çubuğun altında durur · alt: açık pencerenin başlığını kapatmasın diye ekranın altında
export function Bildirim({ u, ins, msg, bad, tur, sag, ust = 1.6, alt }) {   // sag: sağda açık panelin genişliği (bildirim solda kalan yere ortalanır)
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (!msg) return; a.setValue(0); Animated.timing(a, { toValue: 1, duration: 180, useNativeDriver: true }).start(); }, [msg]);
  if (!msg) return null;
  const k = bad ? 'kotu' : tur || 'iyi', renk = k === 'kotu' ? '#e5402a' : k === 'uyari' ? '#f7a624' : '#2fa864', b = alt ? 4 : 5;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: sag || 0, ...(alt ? { bottom: 0.4 * u } : { top: ust * u + ((ins && ins.top) || 0) }), alignItems: 'center', zIndex: 1500, elevation: 150 }}>
      <Animated.View style={{ maxWidth: '78%', flexDirection: 'row', alignItems: 'center', gap: (alt ? 1 : 1.4) * u, paddingVertical: (alt ? 0.9 : 1.7) * u, paddingLeft: 2 * u, paddingRight: 3 * u, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [(alt ? 3 : -3) * u, 0] }) }], shadowColor: RENK.siyah, shadowOpacity: 0.6, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
        <Frame9 src={DOKU.ipucu} k={3 * u} />
        <View style={{ width: b * u, height: b * u, borderRadius: b / 2 * u, backgroundColor: renk, borderWidth: 0.35 * u, borderColor: RENK.altin, alignItems: 'center', justifyContent: 'center' }}>
          <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: b * 0.6 * u, lineHeight: b * 0.76 * u }}>{k === 'iyi' ? '✓' : '!'}</Text>
        </View>
        <Text allowFontScaling={false} style={{ flexShrink: 1, color: RENK.krem, fontSize: (alt ? 2.7 : 3.1) * u, lineHeight: (alt ? 3.6 : 4.1) * u, fontWeight: '800' }}>{msg}</Text>
      </Animated.View>
    </View>
  );
}
// Pencere katmanı: iOS'un yerel Modal'ı yerine ekranın üstüne binen katman.
// Yerel Modal'larda biri kapanırken diğeri açılırsa iOS ikincisini gösteremiyor ve oyun kilitleniyordu.
// eğitimde "buraya dokun" halkası: hedefin çevresinde yavaşça yanıp söner, dokunmayı engellemez
export function Nabiz({ u, r = 1.4, pay = 0.5 }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const git = v => Animated.timing(a, { toValue: v, duration: 560, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const l = Animated.loop(Animated.sequence([git(1), git(0)])); l.start();
    return () => l.stop();
  }, []);
  const yer = { position: 'absolute', left: -pay * u, right: -pay * u, top: -pay * u, bottom: -pay * u, borderRadius: (r + pay) * u };
  return (
    <Animated.View pointerEvents="none" style={[yer, { zIndex: 20, borderWidth: 0.75 * u, borderColor: '#fff27a', shadowColor: '#ffe14d', shadowOpacity: 1, shadowRadius: 2.2 * u, shadowOffset: { width: 0, height: 0 }, opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
      transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }]}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: r * u, backgroundColor: 'rgba(255,235,110,0.16)' }} />
    </Animated.View>
  );
}
// Android'in ekran kenarındaki gezinme çubuğu yalnız bir yandadır: pencereler kalan yere ortalanır, ✕ düğmesi çubuğun altında kalmaz
export function yanCubuk(ins) { const f = Math.round((ins.right || 0) - (ins.left || 0)); return Platform.OS === 'ios' || Math.abs(f) < 8 ? 0 : f; }
// zemin: pencerenin karartma rengi; çentik/çubuk tarafında kalan şerit de aynı renk olur
export function Sheet({ visible, children, zemin = 'rgba(0,0,0,0.6)' }) {
  const a = useRef(new Animated.Value(0)).current, f = yanCubuk(useSafeAreaInsets());
  useEffect(() => { if (visible) { a.setValue(0); Animated.timing(a, { toValue: 1, duration: 160, useNativeDriver: true }).start(); } }, [visible]);
  if (!visible) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 500, elevation: 50, opacity: a }]}>
      {f ? <View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, width: Math.abs(f), backgroundColor: zemin }, f > 0 ? { right: 0 } : { left: 0 }]} /> : null}
      <View style={{ flex: 1, marginRight: Math.max(0, f), marginLeft: Math.max(0, -f) }}>{children}</View>
    </Animated.View>
  );
}
