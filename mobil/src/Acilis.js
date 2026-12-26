// Açılış (yükleniyor) ekranı: Dayı'nın kahvehane filmi, ipucu ve yükleme çubuğu.
// Film oynatıcı yalnız yeni mağaza paketlerinde var; eski pakette aynı sahnenin resmi görünür (güncelleme hiçbir telefonda bozulmaz).
import { RENK } from './renk';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DOKU, FILM } from './media';
import { filmBitti, filmSesiCal, filmSesiHazirla, musicFilm } from './sound';
import { Frame9, Skin } from './ui';
import { Text } from './Yazi';

const SURE = 4600;        // film en az bu kadar görünür: taşlar dizilir, Dayı güler, "buyur" der (dokunan hemen geçer)
const RESIM_SURE = 2500;  // filmsiz açılış: ipucu okunabilsin
const TEKRAR = 184 / 24;  // yükleme uzarsa filmin sakin sonu buradan başa sarar (dosyada bu ana yumuşak bağlanır)
const ANAHTAR = 'acilis_film_v1';   // film yarıda kapanan açılışların sayısı: iki kez üst üste olursa bir gün film açılmaz

let V;   // expo-video
export function filmVar() {
  if (V !== undefined) return !!V;
  V = null;
  try {
    if (Platform.OS !== 'web') {
      const { requireOptionalNativeModule } = require('expo-modules-core');
      if (!requireOptionalNativeModule('ExpoVideo')) throw new Error('modül yok');
    }
    V = require('expo-video');
  } catch (e) { V = null; }
  return !!V;
}

function Film({ w, h, onBasla, onHata }) {
  const oyna = V.useVideoPlayer(FILM.video, p => {
    p.muted = true; p.loop = false;   // ses ayrı çalınır: oyunun ses ayarına ve telefonun sessiz tuşuna uyar, dinlenen müziği kesmez
    try { p.audioMixingMode = 'mixWithOthers'; p.staysActiveInBackground = false; p.showNowPlayingNotification = false; } catch (e) { /* sürüm farkı */ }
    p.play();
  });
  const [gor, setGor] = useState(false);
  const basladi = useRef(false);
  const basla = () => { if (basladi.current) return; basladi.current = true; setGor(true); try { if (!oyna.playing) oyna.play(); } catch (e) { /* oynuyor */ } onBasla(); };
  useEffect(() => {
    const d = [
      oyna.addListener('playToEnd', () => { try { oyna.currentTime = TEKRAR; oyna.play(); } catch (e) { /* son karede kalır */ } }),
      oyna.addListener('statusChange', ({ status }) => { if (status === 'error') onHata(); }),
    ];
    if (Platform.OS === 'web') d.push(oyna.addListener('playingChange', ({ isPlaying }) => { if (isPlaying) basla(); }));
    return () => d.forEach(x => { try { x.remove(); } catch (e) { /* yok */ } });
  }, [oyna]);
  // ilk kare çizilene kadar altta aynı karenin resmi durur: siyah parlama olmaz
  return <V.VideoView player={oyna} onFirstFrameRender={basla} nativeControls={false} contentFit="cover" surfaceType="textureView" allowsPictureInPicture={false}
    pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, opacity: gor ? 1 : 0.01 }} />;
}

export default function Acilis({ u, win, ins, tip, hazir, sesli, onBitti, children }) {
  const [tur, setTur] = useState(() => filmVar() ? null : 'resim');   // null: karar veriliyor · film · resim
  const bitti = useRef(false), oynuyor = useRef(false), sayac = useRef(null), sesliRef = useRef(sesli);
  sesliRef.current = sesli;
  const bitir = () => { if (bitti.current) return; bitti.current = true; clearTimeout(sayac.current); if (oynuyor.current) AsyncStorage.removeItem(ANAHTAR).catch(() => {}); onBitti(); };
  const say = ms => { clearTimeout(sayac.current); sayac.current = setTimeout(bitir, ms); };
  const cubuk = useRef(new Animated.Value(0)).current;
  // yazılar ve kartlar sahnenin resmiyle birlikte belirir (yavaş telefonda boş ekranda tek başına yazı durmasın)
  const gor = useRef(new Animated.Value(0)).current, geldi = useRef(false);
  const sahneGeldi = () => { if (geldi.current) return; geldi.current = true; Animated.timing(gor, { toValue: 1, duration: 180, useNativeDriver: true }).start(); };
  useEffect(() => { const t = setTimeout(sahneGeldi, 1500); return () => clearTimeout(t); }, []);
  const doldur = ms => Animated.timing(cubuk, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: false }).start();

  useEffect(() => {
    let olu = false;
    const resim = () => { if (olu) return; setTur('resim'); say(RESIM_SURE); doldur(RESIM_SURE - 100); };
    if (!filmVar()) resim();
    else {
      musicFilm(true);   // film sürerken lobi müziği bekler
      say(9000);         // ne olursa olsun açılışta takılıp kalınmaz
      AsyncStorage.getItem(ANAHTAR).then(v => {
        const d = v ? JSON.parse(v) : { n: 0, t: 0 };
        if (d.n >= 2 && Date.now() - d.t < 86400000) { musicFilm(false); return resim(); }
        const n = d.n >= 2 ? 0 : d.n;
        return AsyncStorage.setItem(ANAHTAR, JSON.stringify({ n: n + 1, t: Date.now() })).then(() => filmSesiHazirla()).then(() => { if (!olu) setTur('film'); });
      }).catch(() => { musicFilm(false); resim(); });
    }
    return () => { olu = true; clearTimeout(sayac.current); if (filmVar()) filmBitti(); };
  }, []);

  // film 2 sn içinde başlamazsa (çok yavaş telefon) resimle devam edilir
  const bekci = useRef(null), basari = useRef(null), bas = useRef(Date.now());
  const hata = () => { if (bitti.current) return; setTur('resim'); if (!oynuyor.current) { musicFilm(false); const k = Math.max(600, RESIM_SURE - (Date.now() - bas.current)); say(k); doldur(k - 100); } };
  useEffect(() => { if (tur === 'film' && hazir) bekci.current = setTimeout(hata, 2000); return () => clearTimeout(bekci.current); }, [tur, hazir]);
  useEffect(() => () => clearTimeout(basari.current), []);
  const basladi = () => {
    if (oynuyor.current || bitti.current) return;
    oynuyor.current = true; clearTimeout(bekci.current);
    if (sesliRef.current) filmSesiCal();
    say(SURE); doldur(SURE - 150);
    basari.current = setTimeout(() => AsyncStorage.removeItem(ANAHTAR).catch(() => {}), 1500);
  };

  const W = win.width, H = win.height, pencere = !!children;
  const S = Math.max(W / 16, H / 9), sag = W / 2 + 16 * S * 0.175;   // Dayı'nın sağ yanı (çay bardağı) burada biter
  const kartG = Math.min(56 * u, W - Math.max(ins.right, 1.5 * u) - 1.5 * u - sag);
  const sol0 = Math.max(ins.left, 1.5 * u), sol = W / 2 - 16 * S * 0.2, logo = Math.min(58 * u, sol - sol0 - 1 * u), logoH = logo * 276 / 900;   // Dayı'nın uzattığı el en çok buraya geliyor
  return (
    <Pressable accessible={false} onPress={() => { if (!pencere && hazir) bitir(); }} style={{ flex: 1, backgroundColor: RENK.zemin, overflow: 'hidden' }}>
      <Image source={tur === 'resim' && !oynuyor.current && !filmVar() ? FILM.resim : FILM.kare} resizeMode="cover" fadeDuration={0} onLoad={sahneGeldi} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} />
      {tur === 'film' && hazir ? <Film w={W} h={H} onBasla={basladi} onHata={hata} /> : null}
      <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, opacity: gor }}>
      <Image source={DOKU.logo} resizeMode="contain" style={{ position: 'absolute', left: (sol0 + sol - logo) / 2, top: H / 2 - logoH / 2 - 3 * u, width: logo, height: logoH }} />
      {pencere ? (   // yeni güncelleme penceresi ipucunun yerinde durur: Dayı'nın önü kapanmaz
        <View pointerEvents="box-none" style={{ position: 'absolute', left: sag, top: 0, width: kartG, height: H - 6 * u, justifyContent: 'center' }}>{children}</View>
      ) : (
        <>
          <View pointerEvents="none" style={{ position: 'absolute', left: sag, top: H / 2 - 9 * S * 0.13, width: kartG, paddingVertical: 2.2 * u, paddingHorizontal: 3 * u }}>
            <Frame9 src={DOKU.ipucu} k={3.6 * u} />
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 0.8 * u }}>
              <Image source={DOKU.ampul} resizeMode="contain" style={{ width: 5 * u, height: 5.2 * u, marginRight: 1.2 * u }} />
              <Text allowFontScaling={false} style={{ color: RENK.sari, fontWeight: '900', fontSize: 2.6 * u, letterSpacing: 0.3 * u }}>İPUCU</Text>
            </View>
            <Text allowFontScaling={false} style={{ color: RENK.krem, fontSize: 2.4 * u, lineHeight: 3.4 * u }}>{tip}</Text>
          </View>
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(ins.bottom, 2 * u) + 1.5 * u, alignItems: 'center' }}>
            <View style={{ width: 90 * u, height: 5.2 * u }}>
              <Skin src={DOKU.cubuk} />
              <Animated.View style={{ position: 'absolute', top: 0, left: 0, bottom: 0, overflow: 'hidden', width: cubuk.interpolate({ inputRange: [0, 1], outputRange: [5.2 * u, 90 * u] }) }}>
                <View style={{ width: 90 * u, height: 5.2 * u }}><Skin src={DOKU.cubukDolu} /></View>
              </Animated.View>
            </View>
            <Text allowFontScaling={false} style={{ color: RENK.metinSoluk, fontWeight: '700', fontSize: 2.4 * u, marginTop: 0.8 * u, textShadowColor: RENK.siyah, textShadowRadius: 3 }}>Yükleniyor</Text>
          </View>
        </>
      )}
      </Animated.View>
    </Pressable>
  );
}
