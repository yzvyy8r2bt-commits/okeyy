// Çip mağazası: kahvehane temalı (ChatGPT tasarımı). Fiyatlar mağazadan (App Store / Google Play) gelir, yazılar burada yazılır.
import { RENK } from './renk';
import React from 'react';
import { View, Pressable, Image, ImageBackground, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from './guvenli';
import { Text, boySigar } from './Yazi';
import { Sheet, KapatX, NUM_FONT, Coin, yanCubuk } from './ui';
import { MAGAZA as M } from './media';
import * as L from './lobby';
import * as ST from './store';

const GOLD = RENK.altin, ZEMIN = 'rgba(12,5,2,0.86)';   // karartma: çentik tarafındaki şeritte de aynı
const CIPLER = [M.cip1, M.cip2, M.cip3, M.cip4, M.cip5, M.cip6, M.cip7];
const KART_AR = 454 / 288, PARLA_W = 383 / 288 * 1.02, PARLA_H = 511 / 454 * 1.0;

function FiyatBtn({ w, label, fs }) {
  const h = w * 152 / 457;
  return (
    <ImageBackground source={M.fiyatbtn} resizeMode="stretch" style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center' }}>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: '#4a1f00', fontFamily: NUM_FONT, fontWeight: '900', fontSize: fs, paddingHorizontal: w * 0.1, marginTop: -h * 0.04 }}>{label}</Text>
    </ImageBackground>
  );
}

export default function Magaza({ u, visible, onClose, fiyat, alim, buy, hediyeIcin, hediyeUst, kat = 1 }) {
  const win = useWindowDimensions(), ins = useSafeAreaInsets();
  const W = win.width - ins.left - ins.right, H = win.height - ins.top - ins.bottom, f = yanCubuk(ins), pL = ins.left - Math.max(0, -f), pR = ins.right - Math.max(0, f);   // çubuğun payını Sheet bırakıyor
  const g = Math.max(4, W * 0.008);
  const ozelVar = !hediyeIcin;
  // kart boyu: 7 kart yan yana sığsın; yükseklik başlık + özel kartlara yer bıraksın
  const cw = Math.min((W * 0.96 - g * 6) / 7, (H * (ozelVar ? 0.43 : 0.5)) / KART_AR);
  const ch = cw * KART_AR;
  const ow = Math.min((cw * 7 + g * 6 - g * 2) / 2, H * 0.27 * (810 / 372)), oh = ow * 372 / 810;
  const tw = Math.min(W * 0.5, H * 0.17 * 900 / 194), th = tw * 194 / 900;
  // çip yazıları çerçeveye değmesin: hepsi aynı boyda, en uzunu kartın içine rahat sığacak kadar
  const firsat = kat > 1;   // ilk çip alışverişine özel kat: eski miktar üstü çizili, yanında yüklenecek miktar
  const cipFs = Math.min(...ST.PAKETLER.map(pk => boySigar(L.chipShort(pk.cip * kat) + ' çip', cw * 0.15, cw * 0.74)));
  const yan = (W - tw) / 2, fw = Math.min(yan - 3 * u, th * 2.8), fh = fw * 0.33;   // fırsat kurdelesi: tabelanın solundaki boşluk
  const fiyFs = Math.min(...ST.PAKETLER.map(pk => boySigar(fiyat[pk.id] || pk.fiyat, cw * 0.15, cw * 0.64)));   // bütün fiyatlar aynı boyda
  const ozFs = boySigar('İsim Değiştirme Kartı', oh * 0.15, ow * 0.46);
  const altYazi = (firsat ? kat + ' kat çip her hesaba ve telefona bir kez. ' : '') + 'Çipler sadece oyun içinde kullanılır; gerçek paraya çevrilemez.';
  const fp = id => fiyat[id] || (ST.PAKETLER.find(p => p.id === id) || {}).fiyat;
  return (
    <Sheet visible={visible} zemin={ZEMIN}>
      <View style={{ flex: 1, backgroundColor: ZEMIN, paddingTop: ins.top, paddingBottom: ins.bottom, paddingLeft: pL, paddingRight: pR, alignItems: 'center', justifyContent: 'space-evenly' }}>
        {/* ilk alışverişe özel kat: tabelanın solunda kurdele */}
        {firsat ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: pL + (yan - fw) / 2, top: ins.top + Math.max(0.6 * u, (th - fh) * 0.3), width: fw, alignItems: 'center' }}>
            <ImageBackground source={M.kurdelekirmizi} resizeMode="stretch" style={{ width: fw, height: fh, alignItems: 'center', justifyContent: 'center' }}>
              <Text ufak allowFontScaling={false} numberOfLines={1} style={{ color: RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '900', fontSize: boySigar(kat + ' KAT ÇİP', fh * 0.42, fw * 0.6), marginTop: -fh * 0.12, textShadowColor: RENK.siyah, textShadowRadius: 3 }}>{kat} KAT ÇİP</Text>
            </ImageBackground>
            <Text ufak allowFontScaling={false} numberOfLines={1} style={{ color: GOLD, fontWeight: '900', fontSize: boySigar('İlk alışverişine özel', fh * 0.34, fw), textShadowColor: RENK.siyah, textShadowRadius: 3 }}>İlk alışverişine özel</Text>
          </View>
        ) : null}
        {/* başlık tabelası ve çip bakiyesi */}
        <View style={{ alignItems: 'center' }}>
          <ImageBackground source={M.tabela} resizeMode="stretch" style={{ width: tw, height: th, alignItems: 'center', justifyContent: 'center' }}>
            <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '900', fontSize: th * 0.42, letterSpacing: th * 0.02, textShadowColor: '#5a3300', textShadowRadius: 4, textShadowOffset: { width: 0, height: 2 }, paddingHorizontal: tw * 0.12 }}>ÇİP MAĞAZASI</Text>
          </ImageBackground>
          <View style={{ marginTop: -th * 0.12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2.4 * u, paddingVertical: 0.4 * u, borderRadius: 99, backgroundColor: RENK.koyuYazi, borderWidth: 0.35 * u, borderColor: RENK.cerceve }}>
            <Coin s={2.6 * u} />
            <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: RENK.krem, fontWeight: '900', fontSize: 2.4 * u }}>Çipin: <Text style={{ color: GOLD }}>{L.chipFmt(L.cips())}</Text></Text>
          </View>
        </View>
        {hediyeIcin ? hediyeUst : null}
        {/* çip paketleri */}
        <View style={{ flexDirection: 'row', gap: g, marginTop: cw * 0.16 }}>
          {ST.PAKETLER.map((pk, k) => {
            const one = !!pk.etiket, bekle = alim === pk.id;
            return (
              <Pressable key={pk.id} disabled={!!alim} onPress={() => buy(pk)} style={({ pressed }) => [{ width: cw, height: ch, alignItems: 'center', zIndex: one ? 0 : 1 }, pressed && { transform: [{ scale: 0.96 }] }, alim && !bekle && { opacity: 0.5 }]}>
                {one ? <Image source={M.kartparla} resizeMode="stretch" style={{ position: 'absolute', width: cw * PARLA_W, height: ch * PARLA_H, left: -cw * (PARLA_W - 1) / 2, top: -ch * (PARLA_H - 1) / 2 }} />
                  : <Image source={M.kart} resizeMode="stretch" style={{ position: 'absolute', width: cw, height: ch }} />}
                <Image source={CIPLER[k]} resizeMode="contain" style={{ width: cw * 0.86, height: ch * (firsat ? 0.36 : 0.42), marginTop: ch * 0.15 }} />
                {firsat ? <Text ufak allowFontScaling={false} numberOfLines={1} style={{ color: RENK.krem, fontWeight: '800', fontSize: cipFs * 0.72, marginTop: ch * 0.006, textAlign: 'center', textDecorationLine: 'line-through', opacity: 0.85 }}>{L.chipShort(pk.cip)} çip</Text> : null}
                <Text ufak allowFontScaling={false} numberOfLines={1} style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '900', fontSize: cipFs, marginTop: firsat ? 0 : ch * 0.018, textAlign: 'center', textShadowColor: RENK.siyah, textShadowRadius: 3 }}>{L.chipShort(pk.cip * kat)} çip</Text>
                <View style={{ position: 'absolute', bottom: ch * 0.1 }}><FiyatBtn w={cw * 0.82} fs={fiyFs} label={bekle ? 'Bekleniyor…' : fp(pk.id)} /></View>
                {one ? (
                  <ImageBackground source={k === 4 ? M.kurdelekirmizi : M.kurdelealtin} resizeMode="stretch" style={{ position: 'absolute', top: -cw * 0.2, width: cw * 1.12, height: cw * 1.12 * 0.33, alignItems: 'center', justifyContent: 'center' }}>
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: k === 4 ? RENK.beyaz : '#4a1f00', fontWeight: '900', fontSize: cw * 0.11, paddingHorizontal: cw * 0.2, marginTop: -cw * 0.04 }}>{pk.etiket}</Text>
                  </ImageBackground>
                ) : null}
              </Pressable>
            );
          })}
        </View>
        {/* özel ürünler: isim kartı ve Kendi Kahvehanen (hediye modunda yok) */}
        {ozelVar ? (
          <View style={{ flexDirection: 'row', gap: g * 2 }}>
            {[
              { p: ST.ISIM_KARTI, img: M.isimkarti, ad: 'İsim Değiştirme Kartı', alt: '+1 isim hakkı' },
              { p: ST.KAHVE_PAKET, img: M.kahvehane, ad: 'Kendi Kahvehanen', alt: '3 masa kurma hakkı' },
            ].map(o => (
              <Pressable key={o.p.id} disabled={!!alim} onPress={() => buy(o.p)} style={({ pressed }) => [{ width: ow, height: oh, flexDirection: 'row', alignItems: 'center', paddingLeft: ow * 0.05, paddingRight: ow * 0.065 }, pressed && { transform: [{ scale: 0.97 }] }, alim && alim !== o.p.id && { opacity: 0.5 }]}>
                <Image source={M.yesil} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: ow, height: oh }} />
                <Image source={o.img} resizeMode="contain" style={{ width: ow * 0.37, height: oh * 0.78 }} />
                <View style={{ flex: 1, alignItems: 'center', gap: oh * 0.04, paddingLeft: ow * 0.025 }}>
                  <Text ufak allowFontScaling={false} numberOfLines={1} style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '900', fontSize: ozFs, textAlign: 'center', textShadowColor: RENK.siyah, textShadowRadius: 3 }}>{o.ad}</Text>
                  <Text ufak allowFontScaling={false} numberOfLines={1} style={{ color: RENK.krem, fontWeight: '800', fontSize: Math.min(oh * 0.12, boySigar('3 masa kurma hakkı', oh * 0.12, ow * 0.45)), textAlign: 'center' }}>{o.alt}</Text>
                  <FiyatBtn w={ow * 0.34} fs={oh * 0.13} label={alim === o.p.id ? 'Bekleniyor…' : (fiyat[o.p.id] || o.p.fiyat)} />
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: RENK.metinSoluk, fontSize: boySigar(altYazi, 2 * u, W * 0.94) }}>{altYazi}</Text>
        <KapatX u={u} onPress={onClose} top={ins.top + 1.2 * u} right={pR + 1.6 * u} />
      </View>
    </Sheet>
  );
}
