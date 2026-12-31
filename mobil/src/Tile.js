// Taş görünümü — web sürümündeki .tile ile aynı ölçü ve renkler
import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { Text } from './Yazi';

export const TILE_COLORS = ['#d2232b', '#15151c', '#1b5ed8', '#e28900'];
export const NUM_FONT = Platform.select({ ios: 'AvenirNextCondensed-Heavy', android: 'sans-serif-condensed', default: undefined });
const AND = Platform.OS === 'android';
// Avenir Next: üst boşluk ≈ 1.00 − 0.708 (rakam yüksekliği), alt boşluk ≈ 0.366 (inen kısım)
const DIGIT_TOP = Platform.OS === 'ios' ? 0.29 : 0.24;
const DIGIT_BOT = Platform.OS === 'ios' ? 0.366 : 0.24;

// Sahte okey simgesi (web'deki FAKE_SVG'nin karşılığı)
function FakeIcon({ s }) {
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: s, height: s, borderRadius: s, borderWidth: s * 0.1, borderColor: '#7a3fc4' }} />
      <View style={{ position: 'absolute', width: s * 0.58, height: s * 0.58, borderRadius: s, borderWidth: s * 0.1, borderColor: '#e9a21b' }} />
      <View style={{ width: s * 0.26, height: s * 0.26, backgroundColor: '#12a597', transform: [{ rotate: '45deg' }] }} />
    </View>
  );
}

// işlek taş (yardımlı oyun): yalnız altta, noktanın yerinde mor ünlem (taşın çevresinde çerçeve yok: İsmail istemedi)
function Islek({ h }) {
  const d = h * 0.29;
  return (
    <View style={{ position: 'absolute', bottom: h * 0.03, width: d, height: d, borderRadius: d, backgroundColor: '#7a2bd0', borderWidth: Math.max(1, d * 0.1), borderColor: '#f3c14b', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: d * 0.15, height: d * 0.32, borderRadius: d * 0.06, backgroundColor: '#fff' }} />
      <View style={{ width: d * 0.16, height: d * 0.16, borderRadius: d, backgroundColor: '#fff', marginTop: d * 0.07 }} />
    </View>
  );
}

// w,h: taş boyutu; fs: rakam yazı boyutu
// beyaz: okeyin bir yerdeki karşılığı (ıstakadaki okey gibi beyaz taş, üstünde yerine geçeceği sayı)
export default function TileFace({ tile, w, h, fs, mark, glow, gb, blank, hw, beyaz }) {
  fs = fs || w * 0.7;
  const lip = Math.max(1.5, h * 0.045);
  const r = Math.max(3, w * 0.12);
  const color = TILE_COLORS[tile.c] || '#15151c';
  // Android'de iki haneli sayılar taşa sığsın diye biraz küçültülür
  const nf = AND && tile.n >= 10 ? fs * 0.86 : fs;
  const nokta = (
    <View style={{
      width: fs * 0.3, height: fs * 0.3, borderRadius: fs, marginTop: fs * 0.12,
      backgroundColor: '#fffdf6', borderWidth: Math.max(1, fs * 0.05), borderColor: '#d3c6a4',   // nokta her taşta beyaz: işlek işareti (mor ünlem) hemen seçilsin
    }} />
  );
  return (
    <View style={{ width: w, height: h }}>
      <View style={[styles.lip, { borderRadius: r, top: lip }]} />
      <View style={[styles.face, { borderRadius: r, bottom: lip }, glow && styles.glow, beyaz && { backgroundColor: '#f6f6f9', borderColor: '#c9c9d2' }]}>
        {/* fildişi parlaklık: üstte açık, altta hafif gölge */}
        <View pointerEvents="none" style={styles.sheen} />
        <View pointerEvents="none" style={styles.shade} />
        {/* ters okey: öteki taşlarla aynı renk, sayısız; görünmeyen sayı noktayı aynı yerde tutar */}
        {blank ? <><Text ufak allowFontScaling={false} numberOfLines={1} style={[styles.num, { fontSize: fs, marginTop: -fs * DIGIT_TOP, marginBottom: -fs * DIGIT_BOT, opacity: 0 }]}>8</Text>{nokta}</> : tile.fake ? <><FakeIcon s={fs * 0.74} />{nokta}</> : (   // sahte okey de sayılar gibi yukarıda durur, altında nokta
          <>
            {/* yazı tipinin doğal satır yüksekliği korunur; üst/alt boşluk eksi kenar boşluğuyla
                kırpılır, böylece kutu sadece rakamın kendisi kadar olur ve tam ortalanır */}
            {AND && tile.n >= 10 ? (
              // Android: iki haneli sayının her rakamı ayrı yazılır, yazı tipi geniş olsa da alt satıra kaymaz
              <View style={{ flexDirection: 'row', justifyContent: 'center', width: w * 1.1, marginHorizontal: -w * 0.05 }}>
                {String(tile.n).split('').map((d, k) => (
                  <Text ufak key={k} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={[styles.num, { fontSize: nf, marginTop: -nf * DIGIT_TOP, marginBottom: -nf * DIGIT_BOT, color, marginHorizontal: -nf * 0.04 }]}>{d}</Text>
                ))}
              </View>
            ) : (
              <Text ufak allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={[styles.num, { fontSize: nf, marginTop: -nf * DIGIT_TOP, marginBottom: -nf * DIGIT_BOT, color }]}>{tile.n}</Text>
            )}
            {nokta}
          </>
        )}
        {gb ? <Text ufak style={[styles.gb, { fontSize: fs * 0.26 }]}>G</Text> : null}
        {hw && !blank ? <Islek h={h} /> : null}
      </View>
      {mark ? <View style={[styles.mark, { bottom: h * 0.08, backgroundColor: mark === 'meld' ? '#19c47a' : '#e98a0c' }]} /> : null}
    </View>
  );
}

// Deste: arkası dönük taş ve kalan sayısı
export function TileBack({ w, h, fs, count, hot }) {
  const lip = Math.max(1.5, h * 0.045);
  const r = Math.max(3, w * 0.12);
  const c = fs * 0.62;
  return (
    <View style={{ width: w, height: h }}>
      <View style={[styles.lip, { borderRadius: r, top: lip, backgroundColor: '#a9a9b4' }]} />
      <View style={[styles.face, { borderRadius: r, bottom: lip, backgroundColor: '#f3f3f6', borderColor: '#c9c9d2' }, hot && styles.hot]}>
        <View style={{ width: c * 1.45, height: c * 1.45, borderRadius: c, backgroundColor: '#dcdce2', alignItems: 'center', justifyContent: 'center' }}>
          <Text ufak allowFontScaling={false} style={[styles.num, { fontSize: c, color: '#14141a' }]}>{count}</Text>
        </View>
      </View>
    </View>
  );
}

export function EmptyTile({ w, h, r }) {
  return <View style={{ width: w, height: h, borderRadius: r || w * 0.12, backgroundColor: 'rgba(0,0,0,0.25)', borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.2)' }} />;
}

const styles = StyleSheet.create({
  lip: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#8f7e5a' },
  face: {
    position: 'absolute', left: 0, right: 0, top: 0,
    backgroundColor: '#f8f0dc', borderWidth: 1, borderColor: '#bfae85',
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  sheen: { position: 'absolute', left: 0, right: 0, top: 0, height: '42%', backgroundColor: 'rgba(255,255,255,0.38)' },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '22%', backgroundColor: 'rgba(120,90,40,0.10)' },
  glow: { borderWidth: 2, borderColor: '#62c8ff' },
  hot: { borderWidth: 2, borderColor: '#ffbb33' },
  num: { fontFamily: NUM_FONT, fontWeight: '800', letterSpacing: -0.5, includeFontPadding: false, textAlign: 'center' },
  gb: { position: 'absolute', left: '6%', top: '4%', fontWeight: '800', color: '#2d1800', backgroundColor: '#ffbb33', borderRadius: 3, paddingHorizontal: 2, overflow: 'hidden' },
  mark: { position: 'absolute', left: '10%', right: '10%', height: 3, borderRadius: 2 },
});
