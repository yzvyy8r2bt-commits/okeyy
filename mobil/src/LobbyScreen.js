// Lobi ekranı: salonlar, masalar, masa açma, bekleme, günlük hediye, profil (web sürümünün düzeni)
import { RENK } from './renk';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx, sesHazirla, musicAd } from './sound';
import { buzz, bump } from './feel';
import { useSafeAreaInsets } from './guvenli';
import { View, Pressable, StyleSheet, ScrollView, Modal, TextInput, Image, useWindowDimensions, Animated, Easing, Keyboard, Platform, Share } from 'react-native';
import { Text, boySigar, kutuYazi } from './Yazi';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { C, Btn, Toggle, Coin, NUM_FONT, Sheet, tone, Skin, SlotBox, ArrowBtn, slotOf, Frame9, KapatX, OdulHapi, Bildirim, Simge, yanCubuk, PEN, Baslik, Serit, Sekmeler } from './ui';
import * as L from './lobby';
import { FEATURES } from './config';
import { DOKU, GOREV, SIMGE } from './media';
import Magaza from './Magaza';
import Firsat from './Firsat';
const SN = require('./senaryo');
import * as ST from './store';
import Liderlik from './Liderlik';
import { Av, ArkBtn, ArkKart } from './Profil';
import { avatarNo } from './Avatar';
import { useGeri } from './geri';
import * as N from './net';
import * as R from './reklam';
import { fotoSec } from './foto';
import { CipUcus, CipSayi, cipKutla } from './CipUcus';
import BildirForm, { aciklamaYap } from './BildirForm';
import { yuz, yuzEski } from './yuzler';
import AvatarSec from './AvatarSec';

const GOLD = RENK.altin;
const pfB = u => ({ color: C.ink, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2.8 * u });
const cLbl = u => ({ color: C.muted, fontWeight: '800', fontSize: 2.2 * u, letterSpacing: 0.15 * u, marginBottom: 0.6 * u });

function Seg({ u, opts, val, onPick }) {
  return (
    <View style={[styles.seg, { borderRadius: 1.2 * u, padding: 0.3 * u }]}>
      {opts.map(([v, label]) => (
        <Pressable key={String(v)} onPress={() => onPick(v)} style={[{ paddingHorizontal: 1.4 * u, paddingVertical: 0.8 * u, borderRadius: u }, val === v && { backgroundColor: C.amber }]}>
          <Text allowFontScaling={false} style={{ fontSize: 2.2 * u, fontWeight: '700', color: val === v ? C.amberInk : C.ink }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
// web'deki gibi eşit genişlikte bölmeli seçici (Masa Aç)
function SegFull({ u, opts, val, onPick }) {
  return (
    <View style={[styles.seg, { borderRadius: 1.4 * u, padding: 0.5 * u, flexDirection: 'row' }]}>
      {opts.map(([v, label]) => (
        val === v ? <SlotBox key={String(v)} u={u} label={label} h={6.6 * u} onPress={() => onPick(v)} />
        : <Pressable key={String(v)} onPress={() => onPick(v)} style={{ flex: 1, height: 6.6 * u, borderRadius: 1.2 * u, alignItems: 'center', justifyContent: 'center' }}>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontSize: 2.8 * u, fontWeight: '800', color: C.ink, paddingHorizontal: 0.4 * u }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
// bahis kaydırıcısı (web'deki range)
function BetSlider({ u, min, max, step, value, onChange }) {
  const [w, setW] = useState(0);
  const cb = useRef(onChange); cb.current = onChange;
  const geo = useRef({ w: 0, min, max, step }); geo.current = { w, min, max, step };
  const knob = 6 * u;
  const pick = (x) => {
    const g = geo.current; if (!g.w || g.max <= g.min) return;
    const f = Math.max(0, Math.min(1, (x - knob / 2) / (g.w - knob)));
    cb.current(g.min + Math.round(f * (g.max - g.min) / g.step) * g.step);
  };
  const gesture = useMemo(() => Gesture.Simultaneous(
    Gesture.Pan().runOnJS(true).minDistance(0).onBegin(e => pick(e.x)).onUpdate(e => pick(e.x)),
    Gesture.Tap().runOnJS(true).onEnd(e => pick(e.x))), []);
  const f = max > min ? (value - min) / (max - min) : 0;
  return (
    <GestureDetector gesture={gesture}>
      <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: 5 * u, justifyContent: 'center' }}>
        <View style={{ height: 2 * u }}><Skin src={DOKU.ui.yol} /></View>
        <Image source={DOKU.ui.tutamac} resizeMode="contain" style={{ position: 'absolute', left: f * Math.max(0, w - knob), width: knob, height: knob }} />
      </View>
    </GestureDetector>
  );
}
// "Her taş cezası" açılınca "Yandan açtırma cezası" da açılır; "Yandan açtırma cezası" kapanınca "Her taş cezası" da kapanır
export function linkPen(pen, k, val) {
  const p = { ...pen, [k]: val };
  if (k === 'herTas' && val === true) p.yanAc = true;
  if (k === 'yanAc' && val === false) p.herTas = false;
  return p;
}
// lobi alt menü düğmesi: tek parça görsel (ek yeri yok); yazı simgenin sağında, sağ süsün solunda ortalanır
function MenuBtn({ u, src, w, label, onPress, h = 8 }) {
  const H = h * u, W = w * u, Lw = 1.32 * H, Rw = 0.52 * H;
  return (
    <Pressable onPress={onPress} hitSlop={4} style={({ pressed }) => ({ width: W, height: H, opacity: pressed ? 0.85 : 1, transform: [{ translateY: pressed ? 1 : 0 }, { scale: pressed ? 0.97 : 1 }] })}>
      <Image source={src} resizeMode="stretch" style={{ position: 'absolute', width: W, height: H }} />
      <View style={{ position: 'absolute', left: Lw - 0.4 * u, right: Rw - 0.2 * u, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' }}>
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: RENK.krem, fontWeight: '900', fontSize: 3 * u, textShadowColor: 'rgba(0,0,0,0.65)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } }}>{label}</Text>
      </View>
    </Pressable>
  );
}
function YenileBtn({ u, onPress, h = 8 }) {
  return (
    <Pressable onPress={onPress} hitSlop={4} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.95 : 1 }, { rotate: pressed ? '-20deg' : '0deg' }] })}>
      <Image source={DOKU.mb.yenile} resizeMode="contain" style={{ width: h * u * 215 / 160, height: h * u }} />
    </Pressable>
  );
}
// klavye açıkken pencere ekranın üstüne kayar (yatay ekranda klavye yarıyı kaplıyor)
export function useKlavye() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const a = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', e => setH((e.endCoordinates && e.endCoordinates.height) || 0));
    const b = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setH(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  return h;
}
function Dlg({ u, visible, children, wide, onClose, klavye }) {
  const kh = useKlavye();
  return (
    <Sheet visible={visible}>
      <View style={[styles.modalBg, kh ? { justifyContent: 'flex-start', paddingTop: 0.8 * u, paddingBottom: kh } : null]}>
        <View style={[styles.modal, { width: wide ? '86%' : '62%', maxHeight: kh ? '100%' : '92%', ...PEN(u, kh ? 1.6 : 3) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
          <KapatX u={u} onPress={onClose} />
          {/* yazı kutusu olan pencerede kaydırma kutusu hep aynı kalır: klavye açılınca içerik yeniden kurulursa kutu odağı kaybeder, klavye açılıp kapanır */}
          {klavye ? <ScrollView keyboardShouldPersistTaps="handled" scrollEnabled={!!kh} style={{ flexGrow: 0 }}>{children}</ScrollView> : children}
        </View>
      </View>
    </Sheet>
  );
}
function SonBtn({ u, pri, label, onPress }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ height: 6.6 * u, minWidth: 22 * u, paddingHorizontal: 3.4 * u, alignItems: 'center', justifyContent: 'center', opacity: !onPress ? 0.7 : pressed ? 0.85 : 1, transform: [{ translateY: pressed ? 1 : 0 }] })}>
      <Skin src={pri ? DOKU.son.btn1 : DOKU.son.btn2} cr={0.55} />
      <Text allowFontScaling={false} style={{ color: pri ? RENK.koyuYazi : RENK.krem, fontWeight: '900', fontSize: 2.8 * u }}>{label}</Text>
    </Pressable>
  );
}
// ---- yuvarlak simge düğme (yazısız) ----
function IkBtn({ u, src, s = 9, onPress, dis }) {
  return (
    <Pressable onPress={onPress} hitSlop={u} style={({ pressed }) => [{ width: s * u, height: s * u }, dis && { opacity: 0.45 }, pressed && { transform: [{ scale: 0.93 }], opacity: 0.85 }]}>
      <Image source={src} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
    </Pressable>
  );
}

// ---- Arkadaşlar penceresi (ahşap-altın görseller) ----
// bekleyen arkadaşlık isteği en üstte dursun (çevrimdışı olandan gelen istek listenin sonunda kayboluyordu)
const arkSirala = l => { const i = a => (a.durum !== 'kabul' && a.gelen ? 0 : 1); return l.map((a, k) => [a, k]).sort((x, y) => i(x[0]) - i(y[0]) || x[1] - y[1]).map(x => x[0]); };
// bildirme formunun düğmesi: seçili sebep ve Gönder turuncu
const BildirArkBtn = ({ u, label, pri, ana, dis, onPress }) => <View style={dis ? { opacity: 0.5 } : null}><ArkBtn u={u} tur={pri || ana ? 1 : 2} sm w={ana ? undefined : 22 * u} label={label} onPress={onPress} /></View>;
function ArkPencere({ u, visible, onClose, baslik, children, girdiAltta }) {
  const win = useWindowDimensions(), ins = useSafeAreaInsets(), kh = useKlavye();
  const AR = 1087 / 591;
  const ph = Math.min(win.height * 0.92, (win.width - ins.left - ins.right - 9 * u) / AR), pw = ph * AR;   // 9u: ✕ düğmesi pencerenin dışına taşıyor, ekranda kalsın
  // klavye açılınca pencere yukarı kayar ki yazı kutusu görünsün (içerik yeniden kurulmaz: odak kaçmaz)
  const ustNormal = (win.height - ph) / 2, aramaAlt = ph * 0.27 + 8 * u;
  const ust = kh ? Math.min(ustNormal, win.height - kh - (girdiAltta ? ph * 0.91 : aramaAlt)) : ustNormal;
  return (
    <Sheet visible={visible}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' }} onPress={onClose}>
        <Pressable onPress={() => {}} style={{ position: 'absolute', left: '50%', marginLeft: -pw / 2, top: ust, width: pw, height: ph, paddingTop: ph * 0.265, paddingBottom: ph * 0.1, paddingHorizontal: pw * 0.075 }}>
          <Image source={DOKU.ark.pencere} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: 0, width: pw, height: ph }} />
          {baslik ? <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ position: 'absolute', top: ph * 0.205, left: 0, right: 0, textAlign: 'center', color: GOLD, fontWeight: '900', fontSize: 2.2 * u }}>{baslik}</Text> : null}
          <KapatX u={u} onPress={onClose} />
          {children}
        </Pressable>
      </Pressable>
    </Sheet>
  );
}
// profil kartı görseli: yuvarlak resim yuvası ve dört istatistik kutusu (oranlar görselden ölçüldü)
const H2 = ({ u, children }) => <Baslik u={u}>{children}</Baslik>;   // bütün pencerelerde aynı başlık
const Sub = ({ u, children, style }) => <Text allowFontScaling={false} style={[{ color: C.muted, fontSize: 2.2 * u, textAlign: 'center', marginTop: 0.6 * u }, style]}>{children}</Text>;

// salon simgeleri: Çaycı, Müdavim, Usta, Efsane, Kral
const KART_ORAN = 480 / 392;   // salon kartı resmi en/boy
const SALON_ICON = ['🫖', '🍵', '☕', '🎩', '⭐', '🏆', '👑', '💎'];

// ceza modları bilgisi penceresi
const PEN_INFO = [
  ['Rekorlu', 'Büyük açana ödül verilir. 151–160 puanla seri ya da 7 çiftle açan −101, 161+ puanla ya da 8+ çiftle açan −202 kazanır. Daha yüksek açan çıkarsa ödül ona geçer.'],
  ['Okey çaldırma cezası', 'Perde bıraktığın okeyi başka biri yerine gerçek taşı koyup alırsa sana +101 ceza yazılır. Kendi okeyini alırsan ya da eşin alırsa ceza yok.'],
  ['Her taş cezası', 'Elini açmış oyuncu, senin attığın taşı yandan alıp yeni per ya da çift indirirse sana taş sayısı ×10 ceza yazılır (çift açmış oyuncu çift indirirse ×20). Ör: 7 attın → +70. Bu açıkken Yandan açtırma cezası da açıktır.'],
  ['Yandan açtırma cezası', 'Attığın taşı alan oyuncu o taşla elini açarsa sana taş sayısı ×10 ceza yazılır, çift açarsa ×20. Ör: 9 attın, onunla seri açtı → +90.'],
  ['Gösterge', 'Ortadaki göstergenin eşi sendeyse elin başında, ilk taşı çekmeden taşa basılı tutup "Gösterge bende" de. Gösterge çiftte joker gibi olur. Yandan aldığın taşı göstergeyle çift yaparsan rakibine ceza yazılmaz.'],
  ['Katlamalı 101', 'El açmak için masadaki en yüksek açılışı geçmelisin (seri puanı ya da çift sayısı). Eşli oyunda eşinin açılışı sayılmaz. Katlamasız 101\'de 101 puan ya da 5 çift yeter.'],
];
function PenInfo({ u, visible, onClose, onAmca }) {
  return (
    <Dlg u={u} visible={visible} wide onClose={onClose}>
      <H2 u={u}>Ceza/Ödül Bilgisi</H2>
      <Sub u={u} style={{ marginBottom: 1.2 * u }}>Masa açarken bu modları tek tek açıp kapatabilirsin. Kapalı mod o masada uygulanmaz.</Sub>
      <ScrollView>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {PEN_INFO.map(([t, d]) => (
            <View key={t} style={{ width: '49.3%', marginBottom: 1 * u, padding: 1.4 * u, borderRadius: 1.4 * u, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,190,60,0.35)' }}>
              <Text allowFontScaling={false} style={{ color: C.amber, fontWeight: '900', fontSize: 2.8 * u, marginBottom: 0.4 * u }}>{t}</Text>
              <Text allowFontScaling={false} style={{ color: C.ink, fontSize: 2.2 * u, lineHeight: 2.8 * u }}>{d}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 1.4 * u, marginTop: 1.2 * u }}>
        {onAmca ? <Btn u={u} label="Ceza/Ödül Eğitimleri" onPress={onAmca} style={{ minWidth: 26 * u }} /> : null}
        <Btn u={u} pri label="Anladım" onPress={onClose} style={{ minWidth: 30 * u }} />
      </View>
    </Dlg>
  );
}

// sağlı sollu oklu seçici: ◀ değer ▶ (dokununca sırayla değişir)
function ArrowPick({ u, label, opts, val, onPick, pen }) {
  const i = Math.max(0, opts.findIndex(o => o[0] === val));
  const go = d => onPick(opts[(i + d + opts.length) % opts.length][0]);
  const v = opts[i][0];
  const tn = tone(opts[i][1]);
  const col = tn ? tn.fg : v === undefined || v === 'all' ? C.ink : pen ? (v ? RENK.yesil : '#ff9a9a') : C.amber;
  const bg = tn ? tn.bg : v === undefined || v === 'all' ? 'rgba(0,0,0,0.4)' : pen ? (v ? 'rgba(40,140,90,0.35)' : 'rgba(140,40,40,0.32)') : 'rgba(245,166,35,0.18)';
  const arrow = d => <ArrowBtn u={u} dir={d} s={6.8 * u} onPress={() => go(d)} />;
  return (
    <View style={{ width: '100%', marginBottom: 1.2 * u }}>
      <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, fontWeight: '700', textAlign: 'center', marginBottom: 0.5 * u }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.8 * u }}>
        {arrow(-1)}
        <SlotBox u={u} label={opts[i][1]} onPress={() => go(1)} />
        {arrow(1)}
      </View>
    </View>
  );
}

export default function LobbyScreen({ mesgul, soruGelebilir, onHediye, u, ins, set, saveSet, onStart, openSettings, flash, onLogout, onOnline, onNetStart, onBekle }) {
  const klavyeBoy = useKlavye();
  const WIN = useWindowDimensions();   // arka plan resmi tüm ekranı kaplasın
  const [, setTick] = useState(0);
  const re = () => setTick(t => t + 1);
  const [view, setView] = useState('home');
  const [salon, setSalon] = useState(0);
  // Kendi Kahvehanen + arkadaşlar
  const [kahveAc, setKahveAc] = useState(false);      // kahvehane paneli
  const [kodYaz, setKodYaz] = useState(null);         // davet kodu yazma kutusu
  const [hak, setHak] = useState(null);               // masa kurma hakkı (online hesap)
  const [benId, setBenId] = useState(null);
  const [ark, setArk] = useState(false);              // arkadaşlar penceresi (davet modunda masa numarası)
  const [arkList, setArkList] = useState(null);
  // günlük hediye hazırken düğme parıldar (nabız gibi büyüyüp küçülür, altın ışık)
  const hedPar = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const d = Animated.loop(Animated.sequence([
      Animated.timing(hedPar, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      Animated.timing(hedPar, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
    ]));
    d.start(); return () => d.stop();
  }, []);
  const [arkProf, setArkProf] = useState(null);     // dokunulan arkadaşın profili
  const [cikarSor, setCikarSor] = useState(false);  // "Arkadaşlıktan Çıkar" önce sorar
  useEffect(() => { setCikarSor(false); }, [arkProf]);
  const [masaProf, setMasaProf] = useState(null);   // masada oturana dokununca profil
  const masaProfil = async (ad) => {
    setMasaProf({ ad, yukleniyor: true });
    const r = !L.MODE.offline ? await N.profil(ad).catch(() => null) : null;
    setMasaProf(r && r.ad ? r : { ad, sadece: true });
  };
  // arkadaş ara: önce profili göster, eklemek isterse oradan ekler
  const arkAra = async () => {
    const ad = arkAd.trim(); if (!ad) return;
    const var_ = (arkList || []).find(x => String(x.ad).toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr'));
    if (var_) { setArkProf(var_); return; }
    const r = await N.profil(ad).catch(() => null);
    if (!r || !r.ad) { say('"' + ad + '" adında bir oyuncu bulunamadı.', true); return; }
    setArkProf({ ...r, durum: 'yok' });
  };
  const arkEkle = async (ad) => {
    if (!ad) return; const r = await N.arkadasEkle(ad); say((r && r.msg) || 'Bağlantı sorunu.', !(r && r.ok));
    if (r && r.ok) { setArkAd(''); setArkProf(null); arkYukle(); }
  };
  const [arkMesaj, setArkMesaj] = useState(null);   // mesajlaşılan arkadaş
  const [bildirKim, setBildirKim] = useState(null); // bildirilecek oyuncu
  const [bildirEngel, setBildirEngel] = useState(true);
  const [msjList, setMsjList] = useState(null);
  const [msjYaz, setMsjYaz] = useState('');
  const msjRef = useRef(null);
  const [hediyeIcin, setHediyeIcin] = useState(null);   // çip mağazası hediye modunda: arkadaş ya da 'sec'
  const [arkAd, setArkAd] = useState('');
  const [davet, setDavet] = useState([]);             // bana gelen kahvehane davetleri
  const davetGordu = useRef(new Set());               // sesi çalınmış davetler
  const davetBitti = useRef(new Set());               // kapattığım davetler (yoldaki eski cevap geri getirmesin)
  const [susKutu, setSusKutu] = useState(null);       // "Bu kişiden bugün bir daha davet isteği gelmesin" işaretli davet
  useEffect(() => { const t = setTimeout(sesHazirla, 1500); return () => clearTimeout(t); }, []);
  const arkYukle = useCallback(async () => { const r = await N.arkadaslar(); setArkList(Array.isArray(r) ? r : []); }, []);
  // hediye çip: topla (çevrimdışı cüzdan ya da online hesap), gönder (günde bir, ücretsiz 500)
  const topla = async (kimden) => {
    const yerel = !L.onlAcik();
    const r = await N.cipTopla(kimden, yerel);
    if (r && r.ok) { if (yerel) L.addChips(r.miktar); else if (r.cip !== null && r.cip !== undefined) { const o = L.ONL.cip; L.ONL.cip = r.cip; cipKutla(r.cip - o); } re(); }
    say((r && r.msg) || 'Bağlantı sorunu.', !(r && r.ok)); arkYukle();
  };
  const gonder = async (a) => { const r = a ? await N.cipGonder(a.oyuncu) : await N.cipGonderHepsi(); say((r && r.msg) || 'Bağlantı sorunu.', !(r && r.ok)); arkYukle(); };
  const okunmamisRef = useRef(null), sonMsjRef = useRef(null);
  const msjYukle = useCallback(async (kim) => {
    const r = await N.mesajlarAl(kim);
    if (!Array.isArray(r)) return;
    // açık sohbette karşıdan yeni mesaj gelince ses
    const son = r.filter(m => !m.ben).reduce((a, m) => Math.max(a, m.id), 0);
    if (sonMsjRef.current && sonMsjRef.current.kim === kim && son > sonMsjRef.current.id) sfx('mesaj');
    sonMsjRef.current = { kim, id: son };
    setMsjList(r);
  }, []);
  useEffect(() => {
    if (!arkMesaj) return;
    setMsjList(null); msjYukle(arkMesaj.oyuncu);
    const t = setInterval(() => msjYukle(arkMesaj.oyuncu), 4000);
    return () => clearInterval(t);
  }, [arkMesaj && arkMesaj.oyuncu]);
  const msjGonder = async () => {
    const m = msjYaz.trim(); if (!m || !arkMesaj) return;
    setMsjYaz('');
    const r = await N.mesajGonder(arkMesaj.oyuncu, m);
    if (!(r && r.ok)) { say((r && r.msg) || 'Bağlantı sorunu.', true); setMsjYaz(m); return; }
    msjYukle(arkMesaj.oyuncu);
  };
  const hediyeAl = (a) => { if (!ST.magazaVar()) { say('Çip satın alma yeni sürümle gelecek.', true); return; } setArk(false); setArkProf(null); setArkMesaj(null); setHediyeIcin(a || 'sec'); setTimeout(() => setShop(true), 350); };
  // online deneme: salondaki gerçek masalar (sunucudaki hazır bot masaları dahil), 3 sn'de bir yenilenir
  const [onlTab, setOnlTab] = useState(null);
  const onlYukle = useCallback(async (si) => {
    const r = await N.tablesIn(si);
    if (!r) return;
    setOnlTab(r.map(m => ({ id: 'o' + m.id, masa: m.id, salon: m.salon, bet: m.bahis, hands: (m.ayar || {}).hands, team: !!(m.ayar || {}).team, mode: (m.ayar || {}).mode, hard: !!(m.ayar || {}).hard, pen: { ...((m.ayar || {}).pen || {}) }, seats: m.isim.map(x => x || null) })));
  }, []);
  useEffect(() => {
    if (view !== 'salon' || !L.onlAcik()) return;
    setOnlTab(null); onlYukle(salon);
    const id = setInterval(() => onlYukle(salon), 3000);
    return () => clearInterval(id);
  }, [view, salon]);
  const [salAlan, setSalAlan] = useState([0, 0]);
  const F0 = { team: 'all', mode: 'all', hands: 'all', hard: 'all', pen: {} };
  const [filter, setFilter] = useState(F0);
  const [fOpen, setFOpen] = useState(false);
  const [penInfo, setPenInfo] = useState(false);
  const [msg, setMsg] = useState(null);
  const [gift, setGift] = useState(false);
  // günün ilk girişinde günlük hediye penceresi kendiliğinden açılır (günde bir kez; hediye alınmamışsa; başka pencere varken bekler)
  const [hedSor, setHedSor] = useState(null);   // sunucudan hediye durumu öğrenildi: oyuncu numarası
  // ilk çip alışverişine özel 3 kat penceresi: yeni bitmiş bir oyundan lobiye dönünce, günde en çok bir kez
  const [firsat, setFirsat] = useState(false), oyundan = useRef(null);
  if (oyundan.current === null) { oyundan.current = L.OYUN_SONU.yeni; L.OYUN_SONU.yeni = false; }
  useEffect(() => { onHediye && onHediye(gift || firsat); }, [gift, firsat]);
  useEffect(() => () => { onHediye && onHediye(false); }, []);
  const [ptOpen, setPtOpen] = useState(false);
  const [lid, setLid] = useState(false);
  const go = (t, cfg) => onStart(t, cfg);
  // çip mağazası
  const [shop, setShop] = useState(false);
  const [fiyat, setFiyat] = useState({});
  const [alim, setAlim] = useState(null);   // satın alınan paket (bekleniyor)
  const [ilkKat, setIlkKat] = useState(1);   // ilk çip alışverişine özel kat (1: fırsat yok); sunucu söylemeden yazılmaz
  const ilkKatSor = () => { ST.ilkKat().then(k => { if (k !== null) setIlkKat(k); }).catch(() => {}); };
  useEffect(() => ST.sonucDinle(r => { setAlim(null); if (r && r.isim) w.isimHak = (w.isimHak || 0) + 1; if (r && r.kahve) setHak(h => (h || 0) + 3); if (r && r.ok && r.cip !== undefined) { setIlkKat(1); ilkKatSor(); } if (r && r.ok && r.cip > 0) cipKutla(r.cip); re(); if (r && !r.iptal && r.msg) say(r.msg, !r.ok); }), []);
  useEffect(() => { ST.magazaBaslat().catch(() => {}); }, []);   // yarım kalmış satın almaları tamamla
  useEffect(() => { if (!shop) return; ST.fiyatlariAl().then(f => setFiyat({ ...f })).catch(() => {}); ilkKatSor(); }, [shop]);
  const buy = async (pk) => { if (hediyeIcin === 'sec') { say('Önce hediye alacağın arkadaşını seç.', true); return; } setAlim(pk.id); const r = await ST.satinAl(pk.id, hediyeIcin && hediyeIcin.oyuncu && ST.PAKETLER.some(x => x.id === pk.id) ? { kime: hediyeIcin.oyuncu, ad: hediyeIcin.ad } : null, hediyeIcin ? 1 : ilkKat); if (!r.ok) { setAlim(null); say(r.msg, true); } };
  const [adOpen, setAdOpen] = useState(false);
  const [adPlay, setAdPlay] = useState(null);   // deneme reklamı: kalan saniye
  const [prof, setProf] = useState(false);
  const [ptab, setPtab] = useState('stat');
  const [logoutAsk, setLogoutAsk] = useState(false);
  const [tcat, setTcat] = useState('gunluk');
  const [, setGtick] = useState(0);
  // görevler sekmesi açılınca (çevrimiçi) sayaçlar ve bugünün görevleri sunucudan gelir
  useEffect(() => {
    if (!prof || ptab !== 'tasks' || !L.onlAcik()) return;
    let dead = false;
    N.gorevlerim().then(d => { if (dead || !d) return; const m = L.gorevFark(L.GSRV, d); L.setGSRV(d); if (m.length) say(m.length > 1 ? m.length + ' görev tamamlandı! Ödüller hesabına eklendi.' : m[0]); setGtick(x => x + 1); }).catch(() => {});
    return () => { dead = true; };
  }, [prof, ptab]);
  const [rename, setRename] = useState(null);
  // isim kutusu: pencere açılınca klavye kendiliğinden açılsın (Android'de autoFocus güvenilir değil)
  const isimRef = useRef(null);
  const isimAcik = rename !== null;
  useEffect(() => {
    if (!isimAcik) return;
    const t1 = setTimeout(() => isimRef.current && isimRef.current.focus(), 350);
    const t2 = setTimeout(() => isimRef.current && !isimRef.current.isFocused() && isimRef.current.focus(), 900);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [isimAcik]);
  const [isimHata, setIsimHata] = useState('');
  const [isimBek, setIsimBek] = useState(false);
  const [fotoYuk, setFotoYuk] = useState(false);
  // tek isim: online hesabın adı ve fotoğrafı her yerde kullanılır
  useEffect(() => {
    if (L.MODE.offline) { L.ONL.on = false; return; }
    // açılışta önce kayıtlı online hesap bilgisi (ad, çip) gösterilir: misafir hesabı bir an bile görünmez
    // artık herkes online: çevrimdışı seçilmediyse lobi baştan online açılır (telefondaki eski çevrimdışı cüzdan gösterilmez)
    L.ONL.on = true; L.ONL.cip = w.onl && w.onl.cip !== undefined ? w.onl.cip : 50000;
    if (w.onl) { if (w.onl.yon) L.yoneticiAyarla(true); if (w.onl.ad) w.name = w.onl.ad; }
    re();
    N.login().then(r => {
      const p = r && r.ok !== false && r.oyuncu; if (!p) return;
      L.benimYaz(p);   // seviye ve istatistikler sunucudan
      ilkKatSor();   // mağaza açılınca yazı hazır olsun
      let degisti = false;
      if (p.ad && p.ad !== w.name) { w.name = p.ad; degisti = true; }
      if ((p.foto || null) !== (w.foto || null)) { w.foto = p.foto || null; degisti = true; }
      if (p.isim_hakki !== undefined && p.isim_hakki !== w.isimHak) { w.isimHak = p.isim_hakki; degisti = true; }
      if (p.kahvehane_hakki !== undefined) setHak(p.kahvehane_hakki);
      if (p.id) setBenId(p.id);
      // günlük hediye durumu sunucudan: başka telefonda/eski kurulumda alındıysa düğme 'Hediye Alındı' olsun
      if (p.hediye_gun !== undefined) {
        const sg = p.hediye_gun ? p.hediye_gun.split('-').map(Number).join('-') : null, alindi = sg === L.today();
        if (alindi && (w.gift !== L.today() || w.gs !== p.hediye_seri)) { w.gift = L.today(); w.gs = p.hediye_seri || 1; degisti = true; }
        else if (!alindi && (w.gift !== sg || (sg && w.gs !== p.hediye_seri))) { w.gift = sg; w.gs = p.hediye_seri || 0; degisti = true; }   // kaçıncı günde olduğu da sunucudan (yeniden yükleyende 1. gün görünmesin)
      }
      if (p.online_test) { L.ONL.on = true; L.ONL.cip = p.cip; degisti = true; } else if (L.ONL.on) { L.ONL.on = false; degisti = true; }
      L.yoneticiAyarla(!!p.yonetici);
      if ((p.oyun || 0) > 0 && !w.egitim) { w.egitim = true; degisti = true; }   // daha önce online oynamış (yeniden yükleyen) oyuncu eğitimden muaf   // yönetici: bütün salonlara girer
      w.onl = { ad: p.ad || w.name, test: !!p.online_test, cip: p.cip || 0, yon: !!p.yonetici, ben: L.ONL.ben }; degisti = true;
      if (!r.masa) setHedSor(p.id || 'ben');
      if (r.masa) netBekle(r.masa);   // oturduğu online masa varsa: masaya dön   // online deneme hesabı (oturduğu masa varsa bekleme penceresi)
      if (w.egitimBek) L.egitimOdulAl(N.egitimOdul).then(o => { if (o && o.n) { cipKutla(o.n); say('Eğitim ödülü: +' + L.chipFmt(o.n) + ' çip'); re(); } });   // eğitim bittiğinde bağlantı yoktu
      if (degisti) { L.saveWallet(); re(); }
    }).catch(() => { try { say('Sunucuya bağlanılamadı. İnternetini kontrol et ya da giriş ekranından Çevrimdışı oyna.', true); } catch (e) {} });
  }, []);
  const isimKaydet = async () => {
    const n = (rename || '').trim();
    if (!n) return;
    setIsimBek(true);
    const r = await N.isimDegistir(n);
    setIsimBek(false);
    if (r.hak !== undefined) w.isimHak = r.hak;
    if (r.ok) { w.name = r.ad; L.saveWallet(); setRename(null); setIsimHata(''); say('İsmin değişti: ' + r.ad); re(); }
    else { setIsimHata(r.msg || 'İsim değiştirilemedi.'); L.saveWallet(); re(); }
  };
  const fotoDegis = async () => {
    if (fotoYuk) return;
    setFotoYuk(true);
    const r = await fotoSec();
    setFotoYuk(false);
    if (r.ok) { w.foto = r.foto; L.saveWallet(); setFotoMenu(false); say('Profil resmin güncellendi'); re(); }
    else if (!r.iptal) say(r.msg || 'Fotoğraf yüklenemedi.', true);
  };
  const [fotoMenu, setFotoMenu] = useState(false);   // "Avatar Seç / Galeriden Seç" penceresi
  const avatarKoy = async (adres) => {
    if (fotoYuk) return;
    setFotoYuk(true); const r = await N.avatarKoy(adres); setFotoYuk(false);
    if (r.ok) { w.foto = r.foto; L.saveWallet(); setFotoMenu(false); say('Profil resmin güncellendi'); re(); } else say(r.msg, true);
  };
  const fotoKaldir = async () => {
    if (fotoYuk) return;
    setFotoYuk(true); const oldu = await N.fotoSil().catch(() => false); setFotoYuk(false);
    if (oldu) { w.foto = null; L.saveWallet(); setFotoMenu(false); say('Profil resmin kaldırıldı'); re(); } else say('Fotoğraf kaldırılamadı, internetini kontrol et.', true);
  };
  const [create, setCreate] = useState(null);     // { bet, mode, team, hands, hard, pen }
  const [wait, setWait] = useState(null);         // { t, cfg, left }
  const [pg, setPg] = useState(0);                // salonda görünen masa sırası (tek büyük masa)
  const pgStep = useRef(() => {});
  // masa atlıkarınca: ortadaki masa büyük, yandakiler küçük ve kenarlardan görünür; kaydırınca yavaşça yer değiştirir
  const pos = useRef(new Animated.Value(0)).current;
  const car = useRef({ base: 0, D: 300, n: 1, go: () => {} });
  const [carW, setCarW] = useState(0), [carH, setCarH] = useState(0);
  const swipe = useMemo(() => Gesture.Pan().runOnJS(true).activeOffsetX([-12, 12]).failOffsetY([-24, 24])
    .onUpdate(e => { const c = car.current; pos.setValue(Math.max(-0.35, Math.min(c.n - 0.65, c.base - e.translationX / c.D))); })
    .onEnd(e => {
      const c = car.current, cur = c.base - e.translationX / c.D - (e.velocityX / c.D) * 0.12;
      c.go(Math.max(0, Math.min(c.n - 1, Math.round(cur))));
    }), []);
  const msgT = useRef(null);
  const w = L.wallet(), ben = L.benim(), lv = L.levelInfo(ben.xp);

  const say = (m, bad) => { clearTimeout(msgT.current); setMsg({ m, bad }); msgT.current = setTimeout(() => setMsg(null), 3500); };
  // Android geri tuşu: salondan salonlara döner; salonlarda iki kez basınca oyundan çıkar
  const cikT = useRef(0);
  useGeri(true, () => {
    if (view === 'salon') { setView('home'); return true; }
    if (Date.now() - cikT.current < 2500) return false;
    cikT.current = Date.now(); say('Çıkmak için bir daha geri bas.'); return true;
  });
  useEffect(() => { if (flash) say(flash.m, flash.bad); }, [flash]);

  // reklam bekleme süresi geri saysın (lobi ve reklam penceresi)
  useEffect(() => { const id = setInterval(() => setTick(t => t + 1), adOpen ? 1000 : 30000); return () => clearInterval(id); }, [adOpen]);
  useEffect(() => {
    if (adPlay === null || adPlay <= 0) return;
    const id = setTimeout(() => setAdPlay(x => (x === null ? null : x - 1)), 1000);
    return () => clearTimeout(id);
  }, [adPlay]);
  // gerçek reklam: ödülü sunucu verir (Google'ın doğrulamasıyla); burada sadece bakiye yenilenir
  const [adYuk, setAdYuk] = useState(false);
  const reklamIzle = async () => {
    setAdYuk(true);
    musicAd(true);   // reklam oynarken lobi müziği susar
    const r = await R.izlet(N.myId(), !!L.wallet().yonetici).catch(() => 'yok');
    musicAd(false);
    setAdYuk(false); setAdOpen(false);
    if (r === 'odul') {
      const st = L.adState(); st.n++; st.last = Date.now(); L.saveWallet();
      say('Reklam ödülü hesabına ekleniyor…');
      const once = L.ONL.cip;
      for (const ms of [2000, 3000, 5000, 8000]) {
        await new Promise(z => setTimeout(z, ms));
        const p = await N.me().catch(() => null);
        if (p && p.cip > once) { L.ONL.cip = p.cip; cipKutla(p.cip - once); re(); say('Reklam ödülü: +' + L.chipFmt(p.cip - once) + ' çip'); return; }
      }
    } else if (r === 'kapandi') say('Reklamı sonuna kadar izlemedin, ödül verilmedi.', true);
    else say('Şu an gösterilecek reklam yok, biraz sonra tekrar dene.', true);
  };
  const adBtn = (() => {
    const wt = L.adWait(), left = L.adLeft();
    if (!left) return { label: '▶ Yarın', dis: true };
    if (wt) return { label: '▶ ' + Math.ceil(wt / 60000) + ' dk' };
    return { label: '▶ +' + L.chipShort(L.AD_REWARD) };
  })();
  const pt = L.ptState(), ptG = L.PT_GOALS[pt.got], ptPct = ptG ? Math.min(100, Math.round(pt.sec * 100 / ptG[0])) : 100;

  // masaya oturunca 10 sn bekleme (bu sürede çip düşmeden kalkılabilir)
  // çevrimiçi görün + gelen kahvehane davetlerini yokla
  useEffect(() => {
    if (L.MODE.offline) return;
    let dead = false, son = 0, mesgul = false, birDaha = false;
    // davetler: haber gelince hemen okunur; bağlantı açıkken yedek olarak 5 sn'de, kapalıyken 2 sn'de bir bakılır
    const davetBak = async () => {
      if (mesgul) { birDaha = true; return; }
      mesgul = true; son = Date.now();
      const c = await N.davetler();
      mesgul = false; if (dead) return;
      if (Array.isArray(c)) {
        const r = c.filter(d => !davetBitti.current.has(d.id)), no = d => d.id + ':' + d.zaman;
        // yeni ya da yenilenen davet: sesli ve titreşimli haber ver (arkadaşın masada bekliyor)
        const yeni = r.filter(d => !davetGordu.current.has(no(d))); r.forEach(d => davetGordu.current.add(no(d)));
        if (yeni.length) { sfx('mesaj'); buzz(); }
        // ekrandaki davet yerinde kalır: başka davet yenilenince parmağının altındaki pencere değişmesin
        setDavet(d => { const ilk = d.length && r.find(x => x.id === d[0].id), y = ilk ? [ilk, ...r.filter(x => x !== ilk)] : r; return JSON.stringify(d) === JSON.stringify(y) ? d : y; });
      }
      if (birDaha) { birDaha = false; davetBak(); }
    };
    const yokla = async () => {
      const a = await N.arkadaslar();
      if (dead) return;
      if (Array.isArray(a)) {
        setArkList(a);
        // yeni mesaj geldiyse sesli bildir (ilk yüklemede çalmaz)
        const n = a.reduce((t, x) => t + (x.okunmamis || 0), 0);
        if (okunmamisRef.current !== null && n > okunmamisRef.current) sfx('mesaj');
        okunmamisRef.current = n;
      }
    };
    const dinle = N.davetDinle(davetBak);
    N.buradayim(); yokla(); davetBak();
    const a = setInterval(yokla, 12000), b = setInterval(() => N.buradayim(), 120000);
    const c = setInterval(() => { if (Date.now() - son >= (dinle.canli() ? 5000 : 1900)) davetBak(); }, 500);
    return () => { dead = true; clearInterval(a); clearInterval(b); clearInterval(c); dinle(); };
  }, []);
  // online masa: sunucudan masa durumu (kim oturdu, botlar ne zaman gelecek, oyun başladı mı)
  const netMasa = wait && wait.net;
  useEffect(() => {
    if (!netMasa) return;
    let dead = false, mesgul = false;
    const bak = async () => {
      if (mesgul) return; mesgul = true;
      let h; try { h = await N.tableHead(netMasa); } finally { mesgul = false; }
      if (dead || h === null) return;   // cevap gelmediyse masa kapandı sanma
      if (!h || h.durum === 'bitti') { setWait(null); return; }
      if (h.durum === 'oynaniyor') {
        const v = await N.myView(netMasa);
        if (!dead && v && onNetStart) { setWait(null); onNetStart({ masa: h.id, seat: v.koltuk, view: v.gorunum, surum: v.surum, head: h }); }
        return;
      }
      const ben = wait.uid ? h.koltuk.indexOf(wait.uid) : -1;
      const sira = [0, 1, 2, 3].map(k => (k + Math.max(0, ben)) % 4);
      const left = h.son_tarih ? Math.max(0, Math.ceil((N.telZaman(h.son_tarih) - Date.now()) / 1000)) : null;
      setWait(x => x && x.net === netMasa ? { ...x, left, ozel: !!h.ozel, kod: h.kod, kurucu: h.kurucu, cfg: { ...x.cfg, names: sira.map((k, j) => j === 0 ? w.name : (h.isim[k] || '…')) } } : x);
      if (h.son_tarih && Date.now() > N.telZaman(h.son_tarih) + 800) N.timeUp(netMasa);
    };
    bak(); const id = setInterval(bak, 1500);
    return () => { dead = true; clearInterval(id); };
  }, [netMasa]);
  const netKalk = async () => {
    const m = wait && wait.net; setWait(null);
    if (m) { const r = await N.leave(m).catch(() => null); say(r && r.kapandi ? 'Kahvehaneni kapattın' : 'Masadan kalktın, çipin gitmedi'); onlYukle(salon); }
  };
  useEffect(() => {
    if (!wait || wait.net) return;
    if (wait.left <= 0) { start(); return; }
    const id = setTimeout(() => setWait(x => x && { ...x, left: x.left - 1 }), 1000);
    return () => clearTimeout(id);
  }, [wait]);
  // online masaya oturuldu: çevrimdışıdaki "Masaya Oturdun" penceresi, sunucudan güncellenir
  const netBekle = async (masa, t0) => {
    if (onBekle) { onBekle(masa, t0); return; }   // online masa: bekleme masanın kendisinde (davet et, masadan ayrıl)
    const me = await N.me().catch(() => null);
    const h = await N.tableHead(masa);
    const a = (h && h.ayar) || {};
    const t = t0 || { salon: h ? h.salon : salon, bet: h ? h.bahis : 0, hands: a.hands, team: !!a.team, mode: a.mode, hard: !!a.hard, pen: { ...(a.pen || {}) } };
    setWait({ net: masa, uid: me && me.id, t, cfg: { names: [w.name, '…', '…', '…'] }, left: null, ozel: !!(h && h.ozel), kod: h && h.kod, kurucu: h && h.kurucu });
  };
  // Kendi Kahvehanen: masa kur / koda katıl / paylaş / davet
  const kahveKur = async (c) => {
    const r = await N.createTable(L.KAHVE_SALON, 0, { hands: c.hands, team: c.team, mode: c.mode, hard: c.hard, pen: c.pen });
    if (!r || !r.ok) { say((r && r.msg) || 'Bağlantı sorunu, tekrar dene.', true); if (r && /hakkın kalmadı/.test(r.msg || '')) setKahveAc(true); return; }
    setCreate(null); setKahveAc(false);
    netBekle(r.masa, { salon: L.KAHVE_SALON, bet: 0, hands: c.hands, team: c.team, mode: c.mode, hard: c.hard, pen: { ...c.pen } });
  };
  const kodlaKatil = async () => {
    const kod = String(kodYaz || '').trim().toUpperCase();
    if (kod.length !== 5) { say('Davet kodu 5 harf/rakam.', true); return; }
    const r = await N.kodaKatil(kod);
    if (!r || !r.ok) { say((r && r.msg) || 'Bağlantı sorunu, tekrar dene.', true); return; }
    setKodYaz(null); setKahveAc(false); netBekle(r.masa);
  };
  // reddet; kutucuk işaretliyse o kişiden 1 gün davet gelmez
  const davetReddet = async (d) => {
    const sus = susKutu === d.id; setSusKutu(null); davetBitti.current.add(d.id);
    setDavet(x => x.filter(y => y.id !== d.id && !(sus && y.kimden === d.kimden)));
    if (!sus) { N.davetKapat(d.id); return; }
    const r = await N.davetSustur(d.id).catch(() => null);
    if (r && r.ok) say(d.kimden + ' bugün sana bir daha davet gönderemez.');
    else { N.davetKapat(d.id); say((r && r.msg) || 'Bağlantı sorunu: bu kişinin davetleri kapatılamadı.', true); }
  };
  const davetKatil = async (d) => {
    davetBitti.current.add(d.id); setSusKutu(null);
    setDavet(x => x.filter(y => y.id !== d.id));
    const r = d.kod ? await N.kodaKatil(d.kod) : await N.sit(d.masa);
    N.davetKapat(d.id);   // önce otur (davetteki koltuk ayrılmış kalsın), sonra kapat
    if (!r || !r.ok) { say((r && r.msg) || 'Masaya girilemedi.', true); return; }
    netBekle(r.masa);
  };
  const kodPaylas = (kod) => Share.share({ message: 'Kahve Usulü 101 Okey\'de kahvehaneme gel! Oyunda "Kendi Kahvehanen" > "Koda Katıl" deyip şu kodu yaz: ' + kod }).catch(() => {});
  const sitAt = async (t, koltuk) => {   // koltuk: masa kartında dokunulan boş yer
    if (!L.canSit(t.bet)) { say('Bu masaya oturmak için en az ' + L.chipFmt(t.bet * L.ENTRY_MULT) + ' çip gerekir.', true); return; }
    if (L.onlAcik() && onOnline) {
      // online deneme: gerçek masaya otur (ya da yeni masa aç), bekleme online ekranda
      const r = t.masa ? await N.sit(t.masa, koltuk) : await N.createTable(t.salon, t.bet, { hands: t.hands, team: t.team, mode: t.mode, hard: t.hard, pen: t.pen });
      if (!r || !r.ok) { say((r && r.msg) || 'Bağlantı sorunu, tekrar dene.', true); onlYukle(salon); return; }
      setCreate(null); netBekle(r.masa, t); return;
    }
    setCreate(null);
    setWait({ t, cfg: L.tableCfg(t, w.name, koltuk), left: 7 });
  };
  const start = () => {
    const x = wait; setWait(null); if (!x) return;
    if (!L.canSit(x.t.bet)) { say('Bu masa için yeterli çipin yok.', true); return; }
    L.addChips(-x.t.bet);
    go(x.t, x.cfg);
  };
  const quick = async () => {
    const t = L.quickPick(set, view === 'salon' ? salon : null);
    if (!t) { say('Çipin hiçbir salona yetmiyor. Günlük hediyeni al.', true); return; }
    if (L.onlAcik()) {   // o salonda "Hemen Oyna Ayarları"na uyan en kalabalık masaya otur, yoksa aynı ayarlarla masa aç
      const r = await N.tablesIn(t.salon);
      const adaylar = (r || []).filter(m => m.isim.filter(Boolean).length < 4 && L.canSit(m.bahis) && L.hemenUygun(set, t.salon, { ...(m.ayar || {}), bet: m.bahis })).sort((a, b) => b.isim.filter(Boolean).length - a.isim.filter(Boolean).length);
      if (adaylar.length) { const m = adaylar[0]; sitAt({ masa: m.id, salon: m.salon, bet: m.bahis, ...m.ayar, team: !!m.ayar.team, hard: !!m.ayar.hard, pen: { ...(m.ayar.pen || {}) } }); return; }
      sitAt({ ...t, masa: undefined });
      return;
    }
    sitAt(t);
  };
  const enterSalon = (i) => {
    if (!L.canEnter(L.SALONS[i])) { say(L.enterMsg(L.SALONS[i]), true); return; }
    setSalon(i); setView('salon'); setPg(0); pos.setValue(0);
  };
  const openCreate = () => {
    const s = L.SALONS[salon];
    if (!L.canSit(s.min)) { say('Masa açmak için yeterli çipin yok.', true); return; }
    setCreate({ bet: s.min, mode: set.mode, team: set.team, hands: s.hands.includes(set.hands) ? set.hands : s.hands[s.hands.length - 1], hard: set.hard, pen: { ...set.pen } });
  };

  // ÇEVRİMDIŞI: masa listesi yok, yalnız kendi masanı kurarsın. Kurunca boş yerlere Bot1, Bot2, Bot3 oturur, oyun beklemeden başlar
  // seçimleri ayrı saklanır (set.cev): internetli masaların seçimleri değişmez
  const cevKur = () => { const c = { mode: set.mode, team: set.team, hands: 4, hard: set.hard, pen: set.pen, ...set.cev }; setCreate({ ...c, kahve: true, cev: true, bet: 0, pen: { ...c.pen } }); };
  const cevBasla = (c) => {
    saveSet({ ...set, cev: { mode: c.mode, team: c.team, hands: c.hands, hard: c.hard, pen: c.pen } }); setCreate(null);
    const t = { id: 'c' + Date.now(), salon: L.KAHVE_SALON, bet: 0, hands: c.hands, team: c.team, mode: c.mode, hard: c.hard, pen: { ...c.pen }, speed: 'fast', seats: [null, 'Bot1', 'Bot2', 'Bot3'] };   // hızlı: Kahvehane'deki Bot1-2-3 gibi
    go(t, L.tableCfg(t, w.name));
  };

  // ---------- üst şerit ----------
  const cipKutu = useRef(null);   // çip sayacı: kazanılan çipler buraya uçar
  const top = (
    <View style={[styles.top, { minHeight: 7 * u, gap: 2 * u }]}>
      <Pressable onPress={() => setProf(true)} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center' }, pressed && { opacity: 0.85 }]}>
        <View style={{ height: 8.4 * u, marginTop: 0.8 * u, marginLeft: 4.4 * u, paddingLeft: 5.4 * u, paddingRight: 2.8 * u, paddingBottom: 0.3 * u, justifyContent: 'center', minWidth: 26 * u }}>
          <Skin src={DOKU.btn.ahsap} />
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ color: RENK.krem, fontWeight: '900', fontSize: 3 * u, lineHeight: 3.8 * u, maxWidth: 24 * u }}>{w.name}</Text>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: C.amber, fontWeight: '900', fontSize: 2.2 * u, lineHeight: 2.75 * u, maxWidth: 24 * u }}>Seviye {lv.lv}</Text>
        </View>
        <View style={{ position: 'absolute', left: 0, borderRadius: 9 * u, borderWidth: 0.4 * u, borderColor: RENK.altinBaslik }}><Av u={u} name={w.name} size={8.6} foto={w.foto} /></View>
      </Pressable>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: u }}>
        {L.MODE.offline ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.8 * u, minHeight: 6.6 * u, paddingHorizontal: 1.8 * u, borderRadius: 1.6 * u, backgroundColor: '#14806a', borderWidth: 1, borderColor: '#3fd0a8' }}>
            <View>
              <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2.4 * u }}>ÇEVRİMDIŞI</Text>
              <Text allowFontScaling={false} style={{ color: 'rgba(255,255,255,0.8)', fontSize: 2 * u, fontWeight: '700' }}>Çipsiz · botlarla oyun</Text>
            </View>
          </View>
        ) : <>
        {FEATURES.ads && R.reklamVar() && L.onlAcik() ? <IkBtn u={u} src={DOKU.ikon.reklam} dis={adBtn.dis} onPress={() => setAdOpen(true)} /> : null}
        <Pressable disabled={!(ST.magazaVar() || L.yoneticiMi())} onPress={() => setShop(true)} style={({ pressed }) => [styles.chips, { borderRadius: 3 * u, paddingVertical: u, paddingLeft: 1.6 * u, paddingRight: (ST.magazaVar() || L.yoneticiMi()) ? 0.8 * u : 1.6 * u }, pressed && { opacity: 0.85 }]}>
          <View ref={r => { cipKutu.current = { ...(cipKutu.current || {}), ikon: r }; }} collapsable={false}><Coin s={3 * u} /></View>
          <CipSayi kutu={cipKutu} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3 * u, color: GOLD }} />
          {(ST.magazaVar() || L.yoneticiMi()) ? <View style={{ width: 6 * u, height: 6 * u, borderRadius: 3 * u, marginLeft: 0.8 * u, marginVertical: -1.4 * u, backgroundColor: '#2fa864', borderWidth: 0.35 * u, borderColor: '#c9ffd9', alignItems: 'center', justifyContent: 'center' }}><Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 5 * u, lineHeight: 5.6 * u }}>+</Text></View> : null}
        </Pressable>
        <IkBtn u={u} src={DOKU.ikon.kupa} onPress={() => setLid(true)} />
        {L.giftReady() ? (
          <Animated.View style={{ transform: [{ scale: hedPar.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.12] }) }], shadowColor: RENK.sari, shadowOffset: { width: 0, height: 0 }, shadowRadius: 12, shadowOpacity: hedPar.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), borderRadius: 4.5 * u }}>
            <IkBtn u={u} src={DOKU.ikon.hediye} onPress={() => setGift(true)} />
            <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 4.5 * u, borderWidth: 0.4 * u, borderColor: '#fff0b0', opacity: hedPar }} />
          </Animated.View>
        ) : <IkBtn u={u} src={DOKU.ikon.hediyeAlindi} onPress={() => setGift(true)} />}
        </>}
        <IkBtn u={u} src={DOKU.ikon.ayar} onPress={openSettings} />
      </View>
    </View>
  );

  // ---------- salonlar ----------
  const home = (
    <>
      <View style={styles.salons} onLayout={e => { const { width, height } = e.nativeEvent.layout; setSalAlan([width, height]); }}>
        {salAlan[0] > 0 && L.MODE.offline ? (() => {
          const ch = Math.min(salAlan[1] - 16 * u, 58 * u), cw = ch * KART_ORAN, golge = { textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } };
          return (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 * u }}>
              <Pressable onPress={cevKur} style={({ pressed }) => ({ width: cw, height: ch, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
                <Image pointerEvents="none" source={DOKU.salon[L.SALONS.length]} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: cw, height: ch }} />
                <View pointerEvents="none" style={{ position: 'absolute', left: '8%', right: '8%', top: '55.5%', height: '12.5%', justifyContent: 'center' }}>
                  <Text allowFontScaling={false} numberOfLines={1} style={[{ color: RENK.altinBaslik, fontFamily: NUM_FONT, fontWeight: '900', fontSize: ch * 0.1 }, golge]}>Botlarla Oyna</Text>
                </View>
                <View pointerEvents="none" style={{ position: 'absolute', left: '14%', right: '14%', top: '69.8%', bottom: '6.8%', justifyContent: 'center' }}>
                  {['Çipsiz, internet gerekmez', 'Kuralları sen seç, 1–12 el', 'Oyun hemen başlar'].map(x => <Text key={x} allowFontScaling={false} numberOfLines={1} style={[{ fontSize: ch * 0.058, lineHeight: ch * 0.077, fontWeight: '800', color: RENK.beyaz }, golge]}>{x}</Text>)}
                </View>
              </Pressable>
              <Btn u={u} pri label="Masa Kur" onPress={cevKur} style={{ width: cw * 0.7, minHeight: 9.4 * u }} />
            </View>
          );
        })() : salAlan[0] > 0 ? (() => {
          const gap = 1.6 * u, cw = Math.min((salAlan[0] - 3 * gap) / 4, ((salAlan[1] - gap) / 2) * KART_ORAN), chh = cw / KART_ORAN;
          const golge = { textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } };
          const kart = (s, i) => {
            const ok = s.ozel || L.canEnter(s);
            const satirlar = s.ozel ? [['', 'Çipsiz'], ['El', '1–12'], ['Masa hakkın', hak === null ? '–' : String(hak)]]
              : [['Bahis', L.chipShort(s.min) + (i === L.SALONS.length - 1 ? ' ve üstü' : ' – ' + L.chipShort(s.max))], ['El', s.hands.join('-')], ['Giriş', L.chipShort(L.salonEntry(s)) + (s.maxIn ? ' – ' + L.chipShort(s.maxIn) : ' ve üstü')]];
            return (
              <Pressable key={s.id} onPress={() => (s.ozel ? setKahveAc(true) : enterSalon(i))} style={({ pressed }) => ({ width: cw, height: chh, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                <Image pointerEvents="none" source={DOKU.salon[i]} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: cw, height: chh }} />
                {!ok ? <View pointerEvents="none" style={{ position: 'absolute', top: '3.6%', height: '64%', left: '3.6%', right: '3.6%', borderTopLeftRadius: chh * 0.13, borderTopRightRadius: chh * 0.13, backgroundColor: 'rgba(10,5,2,0.3)' }} /> : null}
                {!ok ? <View pointerEvents="none" style={{ position: 'absolute', top: '7%', left: 0, right: 0, alignItems: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: chh * 0.025, backgroundColor: 'rgba(28,12,4,0.86)', borderWidth: 1, borderColor: 'rgba(255,215,122,0.55)', paddingLeft: chh * 0.03, paddingRight: chh * 0.05, height: chh * 0.13, borderRadius: chh * 0.065 }}>
                    <Simge src={SIMGE.kilit} s={chh * 0.1} />
                    <Text allowFontScaling={false} numberOfLines={1} style={{ color: RENK.acikAltin, fontWeight: '900', fontSize: chh * 0.066 }}>{L.tooRich(s) ? 'Çipin fazla' : 'Çipin yetmiyor'}</Text>
                  </View>
                </View> : null}
                <View pointerEvents="none" style={{ position: 'absolute', left: '8%', right: '8%', top: '55.5%', height: '12.5%', justifyContent: 'center' }}>
                  <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[{ textAlign: 'center', color: RENK.altinBaslik, fontFamily: NUM_FONT, fontWeight: '900', fontSize: chh * 0.1 }, golge]}>{s.name}</Text>
                </View>
                <View pointerEvents="none" style={{ position: 'absolute', left: '16%', right: '16%', top: '69.8%', bottom: '6.8%', justifyContent: 'center' }}>
                  {satirlar.map(([k, v]) => (
                    <Text key={k + v} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[{ textAlign: 'center', fontSize: chh * 0.067, lineHeight: chh * 0.077, fontWeight: '800', color: RENK.acikAltin }, golge]}>{k ? k + ': ' : ''}<Text style={{ color: RENK.beyaz, fontWeight: '900' }}>{v}</Text></Text>
                  ))}
                </View>
              </Pressable>
            );
          };
          return (
            <View style={{ flex: 1, justifyContent: 'center', gap }}>
              {[0, 4].map(b => <View key={b} style={{ flexDirection: 'row', justifyContent: 'center', gap }}>{[...L.SALONS, L.KAHVE].slice(b, b + 4).map((s, k) => kart(s, b + k))}</View>)}
            </View>
          );
        })() : null}
      </View>
      <View style={[styles.bottom, { gap: 1.4 * u }]}>
        {/* arkadaşlar: gelen istek + davet sayısı rozetle (çevrimdışıda kimse davet edilemez) */}
        {L.MODE.offline ? null : <>
        <View>
          <IkBtn u={u} s={8.4} src={DOKU.ikon.arkadas} onPress={() => { setArk(true); arkYukle(); }} />
          {(() => { const n = (arkList || []).filter(a => a.durum !== 'kabul' && a.gelen).length + davet.length + (arkList || []).filter(a => a.bekleyen > 0).length + (arkList || []).reduce((t, a) => t + (a.okunmamis || 0), 0); return n ? (
            <View pointerEvents="none" style={{ position: 'absolute', top: -1 * u, right: -1 * u, minWidth: 3.6 * u, height: 3.6 * u, borderRadius: 1.8 * u, backgroundColor: '#e5402a', borderWidth: 0.3 * u, borderColor: RENK.beyaz, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0.6 * u }}>
              <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 2 * u }}>{n}</Text>
            </View>) : null; })()}
        </View>
        <MenuBtn u={u} src={DOKU.mb.hemen_38} w={38} label="Hemen Oyna" onPress={quick} />
        </>}
        <View>
          <MenuBtn u={u} src={DOKU.mb.egitim_50} w={50} label="Ceza/Ödül Eğitimleri" onPress={() => { const d = SN.dersKur(0); go(d.table, d.cfg); }} />
          {/* eğitimi bitirene bir kez çip: alınınca yazı kalkar */}
          {L.egitimOdulVar() ? <OdulHapi u={u} b={2.3} t={'+' + L.chipFmt(L.EGITIM_ODUL) + ' çip'} style={{ position: 'absolute', right: -0.6 * u, top: -2.3 * u }} /> : null}
        </View>
        <MenuBtn u={u} src={DOKU.mb.ceza_44} w={44} label="Ceza/Ödül Bilgisi" onPress={() => setPenInfo(true)} />
      </View>
    </>
  );

  // ---------- masalar ----------
  const s = L.SALONS[salon];
  const penOn = (pen, k) => (pen || {})[k] !== false || (k === 'yanAc' && (pen || {}).herTas !== false);
  const fit = t => (filter.team === 'all' || (filter.team === 'esli') === t.team) && (filter.mode === 'all' || filter.mode === t.mode) &&
    (filter.hands === 'all' || filter.hands === t.hands) && (filter.hard === 'all' || (filter.hard === 'yardimsiz') === !!t.hard) &&
    Object.keys(filter.pen).every(k => filter.pen[k] === undefined || penOn(t.pen, k) === filter.pen[k]);
  const list = (L.onlAcik() ? (onlTab || []) : L.tablesOf(salon)).filter(t => t.seats.some(x => !x) && fit(t));
  const fCount = ['team', 'mode', 'hands', 'hard'].filter(k => filter[k] !== 'all').length + Object.values(filter.pen).filter(v => v !== undefined).length;
  const onlYuk = L.onlAcik() && onlTab === null;   // çevrimiçi masalar henüz gelmedi
  const tableCard = (t) => {
    const ok = L.canSit(t.bet);
    const seat = (i, pos) => t.seats[i]
      ? <View key={i} style={[styles.seat, pos]}><Av u={u} name={t.seats[i]} foto={yuz(t.seats[i])} size={4.4} sm /><Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ color: '#e7fffb', fontSize: 2 * u, maxWidth: 12 * u }}>{t.seats[i]}</Text></View>
      : <Pressable key={i} disabled={!ok} onPress={() => sitAt(t, i)} style={[styles.seat, pos, styles.free, { width: 7.2 * u, height: 7.2 * u, borderRadius: 7.2 * u }, !ok && { backgroundColor: '#3b4a48' }]}>
          <Text allowFontScaling={false} style={{ fontWeight: '800', fontSize: 2 * u, color: ok ? '#052b1e' : '#9fb3ae' }}>Otur</Text>
        </Pressable>;
    return (
      <View key={t.id} style={{ width: '49%', height: 30 * u, marginBottom: 1.6 * u }}>
        <View style={[styles.felt, { borderRadius: 15 * u, borderWidth: 0.9 * u }, !ok && { opacity: 0.6 }]}>
          <Image pointerEvents="none" source={DOKU.cuha} resizeMode="cover" style={[{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }, { borderRadius: 14 * u }]} />
          {seat(2, { top: 0.8 * u, alignSelf: 'center' })}
          {seat(3, { left: 1.2 * u, top: '35%' })}
          {seat(1, { right: 1.2 * u, top: '35%' })}
          {seat(0, { bottom: 0.8 * u, alignSelf: 'center' })}
          <View style={[styles.mid, { gap: 0.6 * u }]}>
            <View style={[styles.bet, { borderRadius: 2 * u, paddingVertical: 0.5 * u, paddingHorizontal: 1.2 * u }]}>
              {L.MODE.offline ? <Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2.6 * u, color: '#7ef0c8' }}>Çipsiz</Text>
                : <><Coin s={2.6 * u} /><Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2.8 * u, color: GOLD }}>{L.chipShort(t.bet)}</Text></>}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.5 * u, maxWidth: 52 * u }}>
              {L.tableTags(t).map(x => (
                <Text key={x} allowFontScaling={false} style={{ fontSize: 2 * u, fontWeight: '700', color: C.ink, backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 0.8 * u, paddingVertical: 0.25 * u, borderRadius: u, overflow: 'hidden' }}>{x}</Text>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.5 * u, maxWidth: 52 * u }}>
              {L.modeList(t.pen).map(([x, on]) => (   // açık ceza yeşil ✓, kapalı kırmızı ✗
                <Text key={x} allowFontScaling={false} style={{ fontSize: 2.2 * u, fontWeight: '800', color: RENK.beyaz, backgroundColor: on ? 'rgba(31,138,76,0.92)' : 'rgba(179,38,30,0.92)', borderWidth: 0.2 * u, borderColor: on ? RENK.yesil : RENK.kirmizi, paddingHorizontal: u, paddingVertical: 0.3 * u, borderRadius: u, overflow: 'hidden' }}>{on ? '✓ ' : '✗ '}{x}</Text>
              ))}
            </View>
          </View>
        </View>
        {!ok ? <Text allowFontScaling={false} style={{ position: 'absolute', bottom: -1.2 * u, alignSelf: 'center', fontSize: 2 * u, color: RENK.pembe, backgroundColor: '#2a0f05', paddingHorizontal: 0.8 * u, borderRadius: u, overflow: 'hidden' }}>Bu masa için {L.chipShort(t.bet * L.ENTRY_MULT)} çip gerekir</Text> : null}
      </View>
    );
  };

  const pgi = Math.max(0, Math.min(pg, list.length - 1));
  // ortadaki masada oturanların gerçek seviyesi (her isim bir kez sorulur)
  const sevIsim = view === 'salon' && L.onlAcik() && list[pgi] ? list[pgi].seats.filter(x => x && (!L.seviyeVar(x) || yuzEski(x))).join('|') : '';
  useEffect(() => {
    if (!sevIsim) return;
    let dead = false;
    Promise.all(sevIsim.split('|').map(ad => N.profil(ad).then(r => { if (r && r.ad) L.seviyeYaz(ad, r.xp); }).catch(() => {}))).then(() => { if (!dead) re(); });
    return () => { dead = true; };
  }, [sevIsim]);
  const slide = k => Animated.timing(pos, { toValue: k, duration: 460, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  // orta masa güvenli alanın %64'ü; yan masalar 0,56 boyunda, ortadakine değmeden kenara doğru uzanır
  const kenarL = 2 * u + ins.left, kenarR = 2 * u + ins.right, carC = Math.max(0, (carW - kenarL - kenarR) * 0.64), carD = carC * 0.78 + 4 * u;
  car.current.base = pgi; car.current.n = Math.max(1, list.length); car.current.D = Math.max(120, carD);
  const lk = salon + ':' + list.map(t => t.id).join(',');
  if (car.current.lk !== lk) { car.current.lk = lk; pos.setValue(pgi); }   // filtre/yenile: atlıkarınca yerine otursun
  car.current.go = k => { car.current.base = k; slide(k); setPg(k); };
  pgStep.current = d => car.current.go(Math.max(0, Math.min(list.length - 1, pgi + d)));
  const rim = (r, child, st) => (   // ahşap çerçeve + çuha + dikiş çizgisi (kahvehane masası)
    <View style={[{ backgroundColor: '#6b3a17', borderRadius: r, padding: 2 * u, overflow: 'hidden', borderWidth: 0.4 * u, borderColor: RENK.kahveYazi }, st]}>
      <Image pointerEvents="none" source={DOKU.ahsap} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 0.5 * u, left: 0.5 * u, right: 0.5 * u, bottom: 0.5 * u, borderRadius: r, borderWidth: 0.35 * u, borderColor: 'rgba(255,214,150,0.28)' }} />
      <View style={[styles.felt, { backgroundColor: '#1b7a2f', borderRadius: r - 2 * u, overflow: 'hidden', borderWidth: 0.4 * u, borderColor: 'rgba(0,0,0,0.45)' }]}>
        <Image pointerEvents="none" source={DOKU.cuha} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0.85 }} />
        <View pointerEvents="none" style={{ position: 'absolute', top: 1.4 * u, left: 1.4 * u, right: 1.4 * u, bottom: 1.4 * u, borderRadius: Math.max(2 * u, r - 3.6 * u), borderWidth: 0.25 * u, borderStyle: 'dashed', borderColor: 'rgba(235,255,225,0.3)' }} />
        {child}
      </View>
    </View>
  );
  const peek = (on, side) => (
    <View style={{ width: 9 * u, justifyContent: 'center' }}>
      {on ? <View pointerEvents="none" style={{ position: 'absolute', top: '8%', bottom: '8%', width: 30 * u, opacity: 0.4, [side === 'l' ? 'right' : 'left']: 0 }}>{rim(15 * u, null, { flex: 1 })}</View> : null}
      <Pressable disabled={!on} onPress={() => pgStep.current(side === 'l' ? -1 : 1)} hitSlop={2 * u}
        style={[styles.pgArrow, { width: 7 * u, height: 7 * u, borderRadius: 7 * u, alignSelf: 'center' }, !on && { opacity: 0.25 }]}>
        <Text allowFontScaling={false} style={{ color: C.amber, fontWeight: '900', fontSize: 4.4 * u, lineHeight: 5 * u, marginTop: -0.4 * u }}>{side === 'l' ? '‹' : '›'}</Text>
      </Pressable>
    </View>
  );
  const bigTable = (t, yan) => {   // yan: kenarda küçük görünen masa (yazıları okunmaz, çizilmez)
    const ok = L.canSit(t.bet);
    // yan koltuklar dikey (avatar üstte, isim altta), üst/alt koltuklar yatay: süslerle çakışmasın
    const seat = (i, pos, row) => t.seats[i]
      ? <Pressable key={i} onPress={() => masaProfil(t.seats[i])} style={[styles.seat, pos, row && { flexDirection: 'row' }]}>
          <Av u={u} name={t.seats[i]} foto={yuz(t.seats[i])} size={12} />
          {yan ? null : <View style={{ paddingHorizontal: 2.6 * u, paddingVertical: 0.7 * u, minWidth: 19 * u, alignItems: 'center', ...(row ? { marginLeft: -1.6 * u } : { marginTop: -1.6 * u }) }}>
            <Skin src={DOKU.btn.etiket} />
            <Text ufak allowFontScaling={false} numberOfLines={1} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: boySigar(t.seats[i], 3.4, 23) * u, textAlign: 'center' }}>{t.seats[i]}</Text>
            <Text allowFontScaling={false} style={{ color: C.amber, fontWeight: '800', fontSize: 2.4 * u, marginTop: -0.3 * u }}>Seviye {L.seviye(t.seats[i])}</Text>
          </View>}
        </Pressable>
      : <Pressable key={i} disabled={!ok} onPress={() => sitAt(t, i)} style={[styles.seat, pos, { alignItems: 'center', justifyContent: 'center', width: 15 * u, height: 15 * u }, !ok && { opacity: 0.55 }]}>
          <Image pointerEvents="none" source={DOKU.btn.otur} resizeMode="contain" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />
          <Text allowFontScaling={false} style={{ fontWeight: '900', fontSize: 3.4 * u, color: ok ? RENK.beyaz : '#9fb3ae', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } }}>OTUR</Text>
        </Pressable>;
    const sideSeat = (i, pos) => <View key={'s' + i} pointerEvents="box-none" style={[{ position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' }, pos]}>{seat(i, { position: 'relative' })}</View>;
    return (
      <View style={{ flex: 1, paddingVertical: 1.2 * u }}>
        <View style={{ flex: 1 }}>
          <Image pointerEvents="none" source={DOKU.masaUst} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />
          <Image pointerEvents="none" source={DOKU.sus.cay} resizeMode="contain" style={{ position: 'absolute', bottom: '8%', left: '8%', width: 11 * u, height: 15.5 * u }} />
          <Image pointerEvents="none" source={DOKU.sus.cip} resizeMode="contain" style={{ position: 'absolute', bottom: '10%', right: '9%', width: 11.6 * u, height: 9 * u }} />
          <Image pointerEvents="none" source={DOKU.sus.seker} resizeMode="contain" style={{ position: 'absolute', top: '11%', right: '11%', width: 9 * u, height: 10 * u }} />
          <Image pointerEvents="none" source={DOKU.sus.zar} resizeMode="contain" style={{ position: 'absolute', top: '13%', left: '13%', width: 7 * u, height: 7.8 * u, transform: [{ rotate: '-10deg' }] }} />
          {yan ? null : <View style={[styles.mid, { left: '22%', right: '22%', top: '23%', bottom: '23%', gap: 1.2 * u }]}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.7 * u }}>
              {L.tableTags(t).map(x => (
                <Text key={x} allowFontScaling={false} style={{ fontSize: 2.6 * u, fontWeight: '900', letterSpacing: 0.1 * u, color: RENK.beyaz, backgroundColor: tone(x) ? tone(x).bg : 'rgba(0,0,0,0.38)', borderWidth: tone(x) ? 0.25 * u : 0, borderColor: tone(x) ? tone(x).bd : 'transparent', paddingHorizontal: 1.2 * u, paddingVertical: 0.35 * u, borderRadius: 1.2 * u, overflow: 'hidden' }}>{String(x).toLocaleUpperCase('tr-TR')}</Text>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.6 * u }}>
              {L.modeList(t.pen).map(([x, on]) => (   // açık ceza yeşil ✓, kapalı kırmızı ✗
                <Text key={x} allowFontScaling={false} style={{ fontSize: 2.2 * u, fontWeight: '800', color: RENK.beyaz, backgroundColor: on ? 'rgba(31,138,76,0.92)' : 'rgba(179,38,30,0.92)', borderWidth: 0.2 * u, borderColor: on ? RENK.yesil : RENK.kirmizi, paddingHorizontal: u, paddingVertical: 0.3 * u, borderRadius: u, overflow: 'hidden' }}>{on ? '✓ ' : '✗ '}{x}</Text>
              ))}
            </View>
          </View>}
        </View>
        <View pointerEvents="none" style={[styles.bet, { position: 'absolute', top: 3.2 * u, left: 6 * u, borderRadius: 2.4 * u, paddingVertical: 0.6 * u, paddingHorizontal: 1.6 * u, gap: 0.6 * u, borderWidth: 0.3 * u, borderColor: 'rgba(255,201,60,0.5)' }]}>
          {L.MODE.offline ? <Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3 * u, color: '#7ef0c8' }}>Çipsiz</Text>
            : <><Coin s={3 * u} /><Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.4 * u, color: GOLD }}>{L.chipShort(t.bet)}</Text></>}
        </View>
        {seat(2, { top: 0.1 * u, alignSelf: 'center' }, true)}
        {sideSeat(3, { left: 1 * u })}
        {sideSeat(1, { right: 1 * u })}
        {seat(0, { bottom: 0.1 * u, alignSelf: 'center' }, true)}
        {!ok && !yan ? <Text allowFontScaling={false} style={{ position: 'absolute', bottom: '27%', alignSelf: 'center', fontSize: 2.4 * u, fontWeight: '800', color: '#ffd9d4', backgroundColor: 'rgba(130,24,14,0.94)', borderWidth: 0.25 * u, borderColor: '#ff9b8a', paddingHorizontal: 1.6 * u, paddingVertical: 0.4 * u, borderRadius: 1.2 * u, overflow: 'hidden' }}>Bu masa için {L.chipShort(t.bet * L.ENTRY_MULT)} çip gerekir</Text> : null}
      </View>
    );
  };
  const salonView = (
    <>
      <View style={[styles.sh, { gap: 1.6 * u }]}>
        <Btn u={u} wood sm label="‹ Salonlar" onPress={() => setView('home')} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.2 * u }}>
          <View pointerEvents={salon <= 0 ? 'none' : 'auto'} style={{ opacity: salon <= 0 ? 0.35 : 1 }}><ArrowBtn u={u} dir={-1} s={7 * u} onPress={() => enterSalon(salon - 1)} /></View>
          <View style={{ alignItems: 'center', justifyContent: 'center', minWidth: 36 * u, height: 8.4 * u, paddingHorizontal: 3 * u, flexShrink: 0 }}>
            <Skin src={DOKU.btn.etiket} />
            <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.4 * u, lineHeight: 4.2 * u, color: C.amber }}>{s.name}</Text>
            <Text allowFontScaling={false} numberOfLines={1} style={{ fontSize: 2.2 * u, lineHeight: 2.75 * u, color: RENK.krem, fontWeight: '800' }}>Bahis {L.chipShort(s.min)} – {L.chipShort(s.max)}</Text>
          </View>
          <View pointerEvents={salon >= L.SALONS.length - 1 ? 'none' : 'auto'} style={{ opacity: salon >= L.SALONS.length - 1 ? 0.35 : 1 }}><ArrowBtn u={u} dir={1} s={7 * u} onPress={() => enterSalon(salon + 1)} /></View>
        </View>
        {list.length ? <View style={{ marginLeft: 'auto', height: 6.4 * u, justifyContent: 'center', paddingHorizontal: 2.8 * u }}><Skin src={DOKU.btn.etiket} />
          <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.6 * u }}>Masa <Text style={{ color: C.amber }}>{pgi + 1}</Text> / {list.length}</Text>
        </View> : null}
      </View>
      {list.length ? (
        <GestureDetector gesture={swipe}>
          <View style={{ flex: 1, overflow: 'hidden', marginLeft: -kenarL, marginRight: -kenarR }} onLayout={e => { setCarW(e.nativeEvent.layout.width); setCarH(e.nativeEvent.layout.height); }}>
            {carW ? (() => {
              const D = carD, out = [];
              for (let k = Math.max(0, pgi - 2); k <= Math.min(list.length - 1, pgi + 2); k++) {
                const off = Animated.subtract(k, pos);
                const tx = off.interpolate({ inputRange: [-2, -1, 0, 1, 2], outputRange: [-1.55 * D, -D, 0, D, 1.55 * D] });
                const sc = off.interpolate({ inputRange: [-2, -1, 0, 1, 2], outputRange: [0.4, 0.56, 1, 0.56, 0.4] });
                const op = off.interpolate({ inputRange: [-2, -1.4, -1, 0, 1, 1.4, 2], outputRange: [0, 0.5, 0.62, 1, 0.62, 0.5, 0] });
                const mid = k === pgi;
                out.push(
                  <Animated.View key={list[k].id} pointerEvents={mid ? 'auto' : 'box-only'}
                    style={{ position: 'absolute', top: 0, height: carH, left: (carW - carC) / 2, width: carC, zIndex: mid ? 3 : 1, opacity: op, transform: [{ translateX: tx }, { scale: sc }] }}>
                    {bigTable(list[k], !mid)}
                    {!mid ? <Pressable onPress={() => car.current.go(k)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
                  </Animated.View>
                );
              }
              return out;
            })() : null}
            {[['l', pgi > 0], ['r', pgi < list.length - 1]].map(([side, on]) => (
              <Pressable key={side} disabled={!on} onPress={() => pgStep.current(side === 'l' ? -1 : 1)} hitSlop={2 * u}
                style={[{ position: 'absolute', zIndex: 5, top: '40%', [side === 'l' ? 'left' : 'right']: (side === 'l' ? kenarL : kenarR) + 0.6 * u, width: 8.4 * u, height: 8.8 * u }, !on && { opacity: 0 }]}>
                <Image source={DOKU.btn.ok} resizeMode="contain" style={{ width: '100%', height: '100%', transform: side === 'r' ? [{ scaleX: -1 }] : [] }} />
              </Pressable>
            ))}
          </View>
        </GestureDetector>
      ) : <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <View style={{ backgroundColor: 'rgba(20,10,4,0.82)', borderWidth: 0.35 * u, borderColor: GOLD, borderRadius: 2 * u, paddingHorizontal: 4 * u, paddingVertical: 2.2 * u, alignItems: 'center', gap: 0.6 * u, maxWidth: '80%' }}>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 3.6 * u, textAlign: 'center', textShadowColor: RENK.siyah, textShadowRadius: 3 }}>{fCount ? 'Filtrelediğin seçeneklerde masa bulunamadı' : onlYuk ? 'Masalar yükleniyor…' : 'Bu salonda şu an boş masa yok'}</Text>
          {onlYuk && !fCount ? null : <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: RENK.altin, fontWeight: '700', fontSize: 2.4 * u, textAlign: 'center' }}>{fCount ? 'Filtreyi değiştirebilir ya da kendin masa açabilirsin.' : 'Kendin masa açabilir ya da başka salona bakabilirsin.'}</Text>}
        </View>
      </View>}
      <View style={[styles.bottom, { gap: 1.4 * u }]}>
        <YenileBtn u={u} onPress={() => { if (L.onlAcik()) onlYukle(salon); else L.genTables(salon); setPg(0); re(); }} />
        <MenuBtn u={u} src={DOKU.mb.masaac_30} w={30} label="Masa Aç" onPress={openCreate} />
        <MenuBtn u={u} src={DOKU.mb.hemen_36} w={36} label="Hemen Oyna" onPress={quick} />
        <MenuBtn u={u} src={DOKU.mb.filtre_36} w={36} label={fCount ? 'Masa Filtrele · ' + fCount : 'Masa Filtrele'} onPress={() => setFOpen(true)} />
        <MenuBtn u={u} src={DOKU.mb.ceza_44} w={44} label="Ceza/Ödül Bilgisi" onPress={() => setPenInfo(true)} />
      </View>
    </>
  );

  // ---------- pencereler ----------
  // açık pencere varken bildirim başlığı kapatmasın diye ekranın altında; yoksa üst şeridin hemen altında
  const pencere = !!(gift || firsat || prof || logoutAsk || shop || lid || ptOpen || adOpen || rename !== null || fOpen || penInfo || create || kahveAc || ark || masaProf || fotoMenu);
  const ready = L.giftReady(), day = L.shownDay();
  const hedUygun = !!hedSor && ready && !pencere && !mesgul && view === 'home' && !davet.length;
  useEffect(() => {
    if (!hedUygun) return;
    const t = setTimeout(() => {
      const c = L.wallet(), k = L.today() + '|' + hedSor;
      if (!c.egitim || c.hedGos === k || !L.onlAcik() || !L.giftReady()) return;   // yeni oyuncuda önce Dayı karşılar
      c.hedGos = k; L.saveWallet(); setGift(true);
    }, 1300);
    return () => clearTimeout(t);
  }, [hedUygun]);
  // oyuncu başka bir şeye geçtiyse ya da başka pencere çıktıysa bu dönüşte gösterilmez
  useEffect(() => { if (pencere || mesgul || wait || davet.length || view !== 'home') oyundan.current = false; });
  const firUygun = ilkKat === 3 && !!hedSor && !pencere && !mesgul && !wait && !davet.length && view === 'home';
  useEffect(() => {
    if (!firUygun || !oyundan.current) return;
    const t = setTimeout(() => {
      const c = L.wallet(), k = L.today() + '|' + hedSor;
      if (!oyundan.current || c.firGos === k || !L.onlAcik() || !ST.magazaVar() || (soruGelebilir && soruGelebilir()) || (L.giftReady() && c.egitim && c.hedGos !== k)) return;   // sonuncusu: günlük hediye penceresi çıkacak
      oyundan.current = false; c.firGos = k; L.saveWallet(); setFirsat(true);
    }, 900);
    return () => clearTimeout(t);
  }, [firUygun]);
  const cs = create && (create.kahve ? L.KAHVE : L.SALONS[salon]);
  const maxOk = cs ? Math.max(cs.min, Math.min(cs.max, Math.floor(L.cips() / L.ENTRY_MULT / cs.step) * cs.step)) : 0;
  const pct = ben.games ? Math.round(ben.wins * 100 / ben.games) : 0;

  return (
    <View style={[styles.root, { paddingTop: 1.4 * u + ins.top, paddingRight: 2 * u + ins.right, paddingBottom: 1.6 * u + ins.bottom, paddingLeft: 2 * u + ins.left, gap: 1.6 * u }]}>
      <Image pointerEvents="none" source={DOKU.lobi} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: WIN.width, height: WIN.height }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,8,2,0.28)' }} />
      {top}
      {view === 'home' ? home : salonView}
      <CipUcus u={u} kutu={cipKutu} uygun={!pencere && !mesgul && !wait && !davet.length} />
      <Bildirim u={u} ins={ins} msg={msg && msg.m} bad={!!(msg && msg.bad)} ust={view === 'home' ? 11.4 : 19.6} alt={pencere && !klavyeBoy} />

      {/* günlük hediye */}
      <Sheet visible={gift}>
        <View style={styles.modalBg}>
          <View style={{ width: '88%', maxHeight: '92%', paddingTop: 7.2 * u, paddingBottom: 3.2 * u, paddingHorizontal: 4.6 * u, marginTop: 7 * u }}><Frame9 src={DOKU.panel} k={5.5 * u} />
            <KapatX u={u} onPress={() => setGift(false)} />
            <Serit u={u} w={68} simge={SIMGE.hediye}>Günlük Hediye</Serit>
            <Text allowFontScaling={false} style={{ color: RENK.metinSoluk, fontWeight: '700', fontSize: 2.2 * u, textAlign: 'center', marginTop: 0.4 * u }}>Her gün art arda gel, hediyen büyüsün! Bir günü kaçırırsan 1. günden başlarsın; 7. günden sonra seri yeniden başlar.</Text>
            <View style={{ flexDirection: 'row', gap: 1.2 * u, marginVertical: 2.2 * u }}>
              {L.DAILY_STREAK.map((v, k) => {
                const d = k + 1, done = d < day || (!ready && d === day), cur = ready && d === day, big = d === 7;
                return (
                  <View key={d} style={{ flex: big ? 1.35 : 1, alignItems: 'center', paddingTop: 1.4 * u, paddingBottom: 1.4 * u, gap: 0.5 * u, transform: [{ scale: cur ? 1.06 : 1 }] }}>
                    <Frame9 src={cur ? DOKU.gun.bugun : done ? DOKU.gun.alindi : DOKU.gun.kart} k={(cur ? 2.6 : 2.2) * u} style={done ? { opacity: 0.75 } : null} />
                    {done ? <Image source={DOKU.gun.onay} resizeMode="contain" style={{ position: 'absolute', top: -1.4 * u, right: -1.2 * u, width: 4.6 * u, height: 4.6 * u }} /> : null}
                    <Text allowFontScaling={false} style={{ color: cur ? RENK.altinBaslik : RENK.metinSoluk, fontWeight: '900', fontSize: 2.4 * u }}>{d}. gün</Text>
                    <Image source={DOKU.sus.cip} resizeMode="contain" style={{ width: (big ? 11 : 5.4 + k * 0.5) * u, height: (big ? 7.4 : 4.4 + k * 0.3) * u, opacity: done ? 0.7 : 1 }} />
                    <Text allowFontScaling={false} style={{ color: done ? RENK.sonuk : GOLD, fontFamily: NUM_FONT, fontWeight: '900', fontSize: (big ? 3.4 : 2.8) * u }}>{L.chipShort(v)}</Text>
                    <Text allowFontScaling={false} style={{ color: done ? RENK.yesil : cur ? RENK.sari : RENK.kutuIpucu, fontSize: 2.2 * u, fontWeight: '900' }}>{done ? 'Alındı' : cur ? 'BUGÜN' : big ? 'Büyük ödül' : ' '}</Text>
                  </View>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 1.6 * u }}>
              {ready ? <SonBtn u={u} pri label={'+' + L.chipFmt(L.DAILY_STREAK[day - 1]) + ' çip al'} onPress={async () => {
                if (L.onlAcik()) {   // online hesap: hediye sunucudaki çipe yazılır
                  setGift(false);
                  const s = await N.takeGift().catch(() => null);
                  if (s && s.ok) { L.ONL.cip = s.cip; cipKutla(s.amt); const w = L.wallet(); w.gs = s.gun; w.gift = L.today(); L.saveWallet(); re(); say('Günlük hediye (' + s.gun + '. gün): +' + L.chipFmt(s.amt) + ' çip'); }
                  else { if (s && /hediyesini ald/.test(s.msg || '')) { const w = L.wallet(); w.gift = L.today(); L.saveWallet(); re(); } say((s && s.msg) || 'Bağlantı sorunu, tekrar dene.', true); }
                  return;
                }
                const r = L.takeGift(); setGift(false); if (r) say('Günlük hediye (' + r.day + '. gün): +' + L.chipFmt(r.amt) + ' çip' + (r.msgs && r.msgs.length ? ' · ' + r.msgs[0] : '')); }} />
                : <SonBtn u={u} label="Yarın yine gel" />}
              <SonBtn u={u} label="Kapat" onPress={() => setGift(false)} />
            </View>
          </View>
        </View>
      </Sheet>

      {/* profil: solda kartım (arkadaş kartıyla aynı görsel), sağda seviye; ikinci sekmede görevler */}
      <Sheet visible={prof}>
        <View style={styles.modalBg}>
          <View style={[styles.modal, { width: 160 * u, maxWidth: '92%', ...(ptab === 'tasks' ? { height: '92%', maxHeight: 104 * u } : { maxHeight: '92%' }), ...PEN(u) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
            <KapatX u={u} onPress={() => setProf(false)} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.4 * u, marginRight: 7 * u, marginBottom: 1.8 * u }}>
              {[['stat', 'Profilim'], ['tasks', 'Görevler']].map(([id, t]) => (
                <Btn key={id} u={u} pri={ptab === id || (id === 'stat' && ptab !== 'tasks')} label={t} onPress={() => setPtab(id)} style={{ minWidth: 26 * u }} />
              ))}
              <View style={{ flex: 1 }} />
              <Btn u={u} label="Çıkış Yap" onPress={() => { setProf(false); setTimeout(() => setLogoutAsk(true), 450); }} style={{ minWidth: 20 * u }} />
            </View>
            <ScrollView style={{ flexGrow: 0 }} showsVerticalScrollIndicator={false}>
              {ptab !== 'tasks' ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 * u }}>
                  <View>
                    <ArkKart u={u} a={{ ad: w.name, foto: w.foto }} lv={lv.lv} istat={[['Çip', L.chipShort(L.cips())], ['Oyun', L.chipFmt(ben.games)], ['Galibiyet', L.chipFmt(ben.wins)], ['Kazanma', '%' + pct]]} />
                    <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 1.2 * u }}>
                      <View style={{ flex: 1 }}><ArkBtn u={u} tur={1} label="İsim Değiştir" onPress={() => { setProf(false); setRename(w.name); }} /></View>
                      <View style={{ flex: 1 }}><ArkBtn u={u} tur={2} icon={fotoYuk ? null : SIMGE.kamera} label={fotoYuk ? 'Yükleniyor…' : 'Fotoğraf Değiştir'} onPress={() => (L.MODE.offline ? fotoDegis() : setFotoMenu(true))} /></View>
                    </View>
                  </View>
                  <View style={{ flex: 1, gap: 1.4 * u }}>
                    <Text allowFontScaling={false} numberOfLines={1} style={{ color: C.amber, fontWeight: '900', fontSize: 4 * u }}>Seviye {lv.lv}</Text>
                    <View style={{ height: 3.4 * u, borderRadius: 1.7 * u, backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 0.25 * u, borderColor: 'rgba(255,215,122,0.55)', overflow: 'hidden' }}>
                      <View style={{ width: Math.max(3, Math.round(lv.rest * 100 / lv.need)) + '%', height: '100%', backgroundColor: '#f7a624' }} />
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.4 * u }}>{L.chipFmt(lv.rest)} / {L.chipFmt(lv.need)} DP</Text>
                      <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.4 * u }}>Seviye {lv.lv + 1}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1 * u, backgroundColor: 'rgba(0,0,0,0.32)', borderRadius: 1.4 * u, borderWidth: 1, borderColor: 'rgba(255,215,122,0.3)', paddingVertical: 1 * u, paddingHorizontal: 1.6 * u }}>
                      <Coin s={3.4 * u} />
                      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ flex: 1, color: RENK.krem, fontWeight: '800', fontSize: 2.6 * u }}>Seviye ödülü: <Text style={{ color: GOLD }}>{L.chipFmt(L.lvReward(lv.lv + 1))} çip</Text></Text>
                    </View>
                    <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, lineHeight: 2.9 * u }}>Deneyim puanı (DP) oyun oynadıkça ve görev bitirdikçe birikir. Zor görevler daha çok DP verir.</Text>
                    {ben.uye ? <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, fontWeight: '700' }}>Üyelik: {new Date(ben.uye).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</Text> : null}
                  </View>
                </View>
              ) : (() => {
                const st = { stage: L.gstage() }, GS = L.GSRV, gun = GS && GS.gunluk;
                const total = L.CHAINS.reduce((a, c) => a + c[3].length, 0), done = L.CHAINS.reduce((a, c) => a + (st.stage[c[0]] || 0), 0);
                return (
                  <View>
                    <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, marginBottom: 0.8 * u }}>Tamamlanan aşama: <Text style={{ color: C.ink, fontWeight: '800' }}>{done} / {total}</Text></Text>
                    {[L.TASK_CATS.slice(0, 5), L.TASK_CATS.slice(5)].map((kat, no) => <Sekmeler key={no} u={u} h={6} fs={2.5} gap={0.8} style={{ marginBottom: (no ? 1.4 : 0.7) * u }} sec={tcat} onSec={setTcat} list={kat.map(c => {
                      const ch = L.CHAINS.filter(x => x[1] === c.id);
                      return [c.id, c.name, c.id === 'gunluk' ? (gun || []).filter(x => x.tamam).length + '/3' : ch.reduce((a, x) => a + (st.stage[x[0]] || 0), 0) + '/' + ch.reduce((a, x) => a + x[3].length, 0)];
                    })} />)}
                    {tcat === 'gunluk' ? (
                      <View style={{ gap: u }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.4 * u }}>
                          <Image source={GOREV.gunlukgorev} style={{ width: 9 * u, height: 9 * u }} />
                          <View style={{ flex: 1 }}>
                            <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: C.ink, fontWeight: '900', fontSize: 2.6 * u }}>Bugünün Görevleri</Text>
                            <Text allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: C.muted, fontSize: 2.2 * u }}>{GS ? 'Her gün 3 yeni görev. Her biri 2.000 çip + 30 DP; üçü bitince 5.000 çip + 50 DP bonus. Yenilenmesine ' + Math.max(0, Math.floor((GS.kalan || 0) / 3600)) + ' sa ' + Math.max(0, Math.floor((GS.kalan || 0) % 3600 / 60)) + ' dk kaldı.' : 'Günlük görevler çevrimiçi hesapla oynanır.'}</Text>
                          </View>
                        </View>
                        {(gun || []).map(g => (
                          <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 1.2 * u, backgroundColor: g.tamam ? '#1f6f53' : 'rgba(255,255,255,0.07)', borderRadius: 1.4 * u, padding: 1.2 * u, borderWidth: 1, borderColor: g.tamam ? C.good : 'rgba(255,255,255,0.15)' }}>
                            <View style={{ flex: 1, gap: 0.5 * u }}>
                              <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: RENK.beyaz, fontWeight: '800', fontSize: 2.2 * u }}>{g.metin}</Text>
                              <View style={{ height: 0.9 * u, borderRadius: 9, backgroundColor: 'rgba(0,0,0,0.35)', overflow: 'hidden' }}><View style={{ width: Math.round(g.deger * 100 / g.hedef) + '%', height: '100%', backgroundColor: C.good }} /></View>
                            </View>
                            <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2.2 * u, minWidth: 14 * u, textAlign: 'right' }}>{g.tamam ? 'Tamam ✓' : g.deger + ' / ' + g.hedef}</Text>
                          </View>
                        ))}
                        {gun ? <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: GS.bonus ? C.good : RENK.altin, fontWeight: '800', fontSize: 2 * u, textAlign: 'center' }}>{GS.bonus ? 'Bugünün bonusunu aldın ✓' : 'Üçünü de bitir: +5.000 çip + 50 DP bonus'}</Text> : null}
                      </View>
                    ) : (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 0.8 * u }}>
                      {L.CHAINS.filter(c => c[1] === tcat).map(ch => {
                        const k = st.stage[ch[0]] || 0, n = ch[3].length, all = k >= n, tgt = ch[3][Math.min(k, n - 1)];
                        const v = Math.min(L.chainVal(ch), tgt), r = L.stageReward(ch[4], Math.min(k, n - 1));
                        const bg = all ? '#1f6f53' : k >= Math.ceil(n * 0.66) ? '#9a7410' : k >= Math.ceil(n * 0.33) ? '#5d6676' : '#7a4a1e';
                        return (
                          <View key={ch[0]} style={{ width: '24.3%', backgroundColor: bg, borderRadius: 1.4 * u, padding: u, alignItems: 'center', gap: 0.4 * u, borderWidth: all ? 2 : 1, borderColor: all ? C.good : 'rgba(255,255,255,0.15)' }}>
                            <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2.2 * u }}>{ch[6]} <Text style={{ color: RENK.altin }}>{all ? '★' : L.ROMAN[k]}</Text></Text>
                            {GOREV[ch[0]] ? <Image source={GOREV[ch[0]]} style={{ width: 11 * u, height: 11 * u, marginVertical: 0.3 * u }} /> : <Text allowFontScaling={false} style={{ fontSize: 4.4 * u, lineHeight: 5 * u }}>{ch[5]}</Text>}
                            <Text allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: 'rgba(255,255,255,0.9)', fontSize: 2 * u, textAlign: 'center', minHeight: 4.6 * u }}>{all ? 'Bu görevin tüm aşamalarını bitirdin!' : ch[7].replace('{n}', L.chipShort(tgt))}</Text>
                            <View style={{ flexDirection: 'row', gap: 0.3 * u }}>{ch[3].map((_, j) => <View key={j} style={{ width: 1.1 * u, height: 1.1 * u, borderRadius: u, backgroundColor: j < k ? RENK.altin : 'rgba(0,0,0,0.35)' }} />)}</View>
                            {all ? <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '700', fontSize: 2 * u }}>Ustalaştın ✓</Text> : (
                              <>
                                <View style={{ alignSelf: 'stretch', height: 0.9 * u, borderRadius: 9, backgroundColor: 'rgba(0,0,0,0.35)', overflow: 'hidden' }}><View style={{ width: Math.round(v * 100 / tgt) + '%', height: '100%', backgroundColor: C.good }} /></View>
                                <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: RENK.beyaz, fontWeight: '700', fontSize: 2 * u }}>{L.chipShort(v)} / {L.chipShort(tgt)} · {L.DIFF[ch[4]].name}</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.35)', paddingHorizontal: 0.9 * u, paddingVertical: 0.4 * u, borderRadius: u }}>
                                  <Coin s={1.8 * u} /><Text allowFontScaling={false} style={{ color: RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2 * u }}>{L.chipShort(r.chip)} · +{r.dp} DP</Text>
                                </View>
                              </>
                            )}
                          </View>
                        );
                      })}
                    </View>
                    )}
                    <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, marginTop: u }}>Her görevin birkaç aşaması var; hedef büyüdükçe ödül de büyür. Zor görevler daha çok deneyim puanı (DP) verir.</Text>
                  </View>
                );
              })()}
            </ScrollView>
          </View>
        </View>
      </Sheet>

      {/* çıkış onayı */}
      <Dlg u={u} visible={logoutAsk} onClose={() => setLogoutAsk(false)}>
        <H2 u={u}>Çıkış Yap</H2>
        <Sub u={u}>Giriş ekranına dönülecek. Oradan başka bir hesapla (Apple, e-posta) ya da misafir olarak girebilirsin.</Sub>
        <Sub u={u} style={{ color: C.ink }}>Misafir hesabındaki çiplerin ve ilerlemen bu telefonda saklı kalır, silinmez.</Sub>
        <View style={[styles.mrow, { marginTop: 2 * u }]}>
          <Btn u={u} kirmizi label="Çıkış Yap" onPress={() => { setLogoutAsk(false); setTimeout(() => onLogout && onLogout(), 400); }} />
          <Btn u={u} label="Vazgeç" onPress={() => setLogoutAsk(false)} />
        </View>
      </Dlg>

      {/* ilk alışverişe özel 3 kat */}
      <Firsat u={u} visible={firsat} onClose={() => setFirsat(false)} onGit={() => { setFirsat(false); setShop(true); }} />

      {/* çip mağazası */}
      <Magaza u={u} visible={shop} onClose={() => { setShop(false); setHediyeIcin(null); }} fiyat={fiyat} alim={alim} buy={buy} hediyeIcin={hediyeIcin} kat={hediyeIcin ? 1 : ilkKat}
        hediyeUst={hediyeIcin ? (
          <View style={{ alignItems: 'center', marginTop: 0.8 * u, gap: 0.6 * u }}>
            {hediyeIcin === 'sec' ? <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.8 * u }}><Simge src={SIMGE.hediye} s={4 * u} /><Text allowFontScaling={false} style={{ color: RENK.altinBaslik, fontWeight: '900', fontSize: 2.6 * u }}>Kime hediye çip alacaksın? Arkadaşını seç:</Text></View>
              <ScrollView horizontal style={{ flexGrow: 0, maxWidth: '100%' }} contentContainerStyle={{ gap: 1 * u, paddingHorizontal: 0.4 * u }}>
                {(arkList || []).filter(a => a.durum === 'kabul').map(a => (
                  <Pressable key={a.id} onPress={() => setHediyeIcin(a)} style={{ alignItems: 'center', gap: 0.3 * u, width: 10 * u }}>
                    <Av u={u} name={a.ad} foto={a.foto} size={6} sm />
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2 * u }}>{a.ad}</Text>
                  </Pressable>
                ))}
                {!(arkList || []).some(a => a.durum === 'kabul') ? <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u }}>Önce arkadaş eklemelisin.</Text> : null}
              </ScrollView>
            </> : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1 * u }}>
                <Av u={u} name={hediyeIcin.ad} foto={hediyeIcin.foto} size={4.6} sm />
                <Simge src={SIMGE.hediye} s={4.2 * u} />
                <Text allowFontScaling={false} style={{ color: RENK.altinBaslik, fontWeight: '900', fontSize: 2.8 * u }}>{hediyeIcin.ad} için hediye çip</Text>
                <Btn u={u} sm label="Değiştir" onPress={() => setHediyeIcin('sec')} />
              </View>
            )}
            <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2 * u, textAlign: 'center' }}>Aldığın paket arkadaşına hediye olarak gider; arkadaşın "Topla" deyince çipler hesabına geçer.</Text>
          </View>
        ) : null} />

      {/* oyun süresi ödülleri */}
      <Liderlik u={u} visible={lid} onClose={() => setLid(false)} />
      <Dlg u={u} visible={ptOpen} wide onClose={() => setPtOpen(false)}>
        <Baslik u={u}>Oyun Süresi Ödülleri</Baslik>
        <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, textAlign: 'center' }}>Toplam oyun süren: <Text style={{ color: C.amber, fontWeight: '800' }}>{L.ptFmt(pt.sec)}</Text>. Süre sadece masada oyun oynarken işler; oyun bitince durur, yeni oyunda kaldığı yerden devam eder. Son ödülden sonra hepsi en baştan yeniden başlar.{(pt.round || 1) > 1 ? ' (' + pt.round + '. tur)' : ''}</Text>
        <ScrollView style={{ marginTop: 1.4 * u, flexGrow: 0 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 0.8 * u }}>
            {L.PT_GOALS.map((g, k) => {
              const done = k < pt.got, cur = k === pt.got, pc = cur ? ptPct : done ? 100 : 0;
              return (
                <View key={k} style={{ width: '49.4%', flexDirection: 'row', alignItems: 'center', gap: u, minHeight: 5.2 * u, paddingHorizontal: 1.2 * u, borderRadius: u, backgroundColor: 'rgba(0,0,0,0.3)', borderWidth: cur ? 0.4 * u : 0, borderColor: C.amber }}>
                  <Text allowFontScaling={false} style={{ width: 13 * u, color: done ? C.muted : C.ink, fontWeight: '700', fontSize: 2.2 * u }}>{L.ptLabel(g[0])}</Text>
                  <View style={{ flex: 1, height: 1 * u, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}><View style={{ width: pc + '%', height: '100%', backgroundColor: done ? '#b07a2a' : C.amber }} /></View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', width: 10 * u, opacity: done ? 0.6 : 1 }}><Coin s={2.2 * u} /><Text allowFontScaling={false} style={{ color: C.ink, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2.2 * u }}>{L.chipShort(g[1])}</Text></View>
                  <Text allowFontScaling={false} style={{ width: 8 * u, textAlign: 'right', color: C.good, fontWeight: '700', fontSize: 2 * u }}>{done ? 'Alındı ✓' : cur ? pc + '%' : ''}</Text>
                </View>
              );
            })}
          </View>
        </ScrollView>
        <Btn u={u} label="Kapat" style={{ marginTop: 1.6 * u, minHeight: 7.4 * u }} onPress={() => setPtOpen(false)} />
      </Dlg>

      {/* reklam izle */}
      <Dlg u={u} visible={adOpen && adPlay === null} onClose={() => setAdOpen(false)}>
        <H2 u={u}>Reklam İzle, Çip Kazan</H2>
        <Sub u={u}>Reklamı sonuna kadar izlersen <Text style={{ color: C.ink, fontWeight: '800' }}>{L.chipFmt(L.AD_REWARD)} çip</Text> kazanırsın. Günde en fazla {L.AD_DAILY} reklam.</Sub>
        <View style={{ flexDirection: 'row', gap: 1.2 * u, marginVertical: 2 * u }}>
          <View style={[styles.adCnt, { borderRadius: 1.4 * u, padding: 1.4 * u }]}>
            <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2 * u }}>Bugün izlenen</Text>
            <Text allowFontScaling={false} style={{ color: C.ink, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.6 * u }}>{L.adState().n} / {L.AD_DAILY}</Text>
          </View>
          <View style={[styles.adCnt, { borderRadius: 1.4 * u, padding: 1.4 * u }]}>
            <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2 * u }}>Kazanılan</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}><Coin s={3 * u} /><Text allowFontScaling={false} style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.6 * u }}>{L.chipFmt(L.adState().n * L.AD_REWARD)}</Text></View>
          </View>
        </View>
        <View style={styles.mrow}>
          {!L.adLeft() ? <Btn u={u} disabled label="Bugünkü hakkın bitti" />
            : L.adWait() ? <Btn u={u} disabled label={Math.ceil(L.adWait() / 1000) + ' sn sonra'} />
            : <Btn u={u} pri icon={adYuk ? null : DOKU.ikon.reklam} label={adYuk ? 'Reklam yükleniyor…' : 'Reklamı İzle'} disabled={adYuk} onPress={reklamIzle} />}
          <Btn u={u} label="Kapat" onPress={() => setAdOpen(false)} />
        </View>
        {R.izinGerek() ? <Pressable onPress={() => R.izinPenceresi()} style={{ alignSelf: 'center', marginTop: 1.2 * u }}><Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, textDecorationLine: 'underline' }}>Reklam izinlerimi değiştir</Text></Pressable> : null}
      </Dlg>

      {/* deneme reklamı (mağaza sürümünde gerçek reklam gelecek) */}
      <Sheet visible={adPlay !== null}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={[styles.modal, { width: '62%', ...PEN(u), alignItems: 'center', gap: 1.4 * u }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
            <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2 * u }}>Deneme reklamı · mağaza sürümünde gerçek reklam gelecek</Text>
            <Simge src={SIMGE.cay} s={12 * u} />
            <Text allowFontScaling={false} style={{ color: C.amber, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 4.4 * u }}>Kahve Usulü 101 Okey</Text>
            <Text allowFontScaling={false} style={{ color: C.ink, fontSize: 2.4 * u }}>Arkadaşlarını davet et, masayı birlikte kurun!</Text>
            <View style={{ alignSelf: 'stretch', height: 1.2 * u, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
              <View style={{ width: Math.round(((L.AD_LEN - (adPlay || 0)) * 100) / L.AD_LEN) + '%', height: '100%', backgroundColor: C.amber }} />
            </View>
            <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text allowFontScaling={false} style={{ color: C.ink, fontWeight: '700', fontSize: 2.4 * u }}>{adPlay > 0 ? adPlay + ' sn' : 'Tamamlandı'}</Text>
              <Btn u={u} sm pri={adPlay === 0} label={adPlay > 0 ? 'Kapat' : 'Ödülü Al'} onPress={() => {
                const ok = adPlay === 0;
                setAdPlay(null); setAdOpen(false);
                if (!ok) { say('Reklamı sonuna kadar izlemedin, ödül verilmedi.', true); return; }
                L.adClaim(); say('Reklam ödülü: +' + L.chipFmt(L.AD_REWARD) + ' çip');
              }} />
            </View>
          </View>
        </View>
      </Sheet>

      <AvatarSec u={u} visible={fotoMenu} ad={w.name} foto={w.foto} mesgul={fotoYuk} onGaleri={fotoDegis} onAvatar={avatarKoy} onKaldir={fotoKaldir} onClose={() => setFotoMenu(false)} />

      {/* isim değiştir */}
      <Dlg u={u} klavye visible={rename !== null} onClose={() => { setRename(null); setIsimHata(''); }}>
        <H2 u={u}>İsim Değiştir</H2>
        <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2 * u, marginTop: 0.6 * u }}>
          {w.isimHak > 0 ? 'İsim değiştirme hakkın: ' + w.isimHak + '. Her isim tek kişiye aittir.' : 'İsim değiştirme hakkın kalmadı. Mağazadan İsim Değiştirme Kartı alabilirsin.'}
        </Text>
        <TextInput ref={isimRef} value={rename || ''} onChangeText={t => { setRename(t); setIsimHata(''); }} maxLength={14} editable={!isimBek} showSoftInputOnFocus onPressIn={() => isimRef.current && isimRef.current.focus()} autoCorrect={false} autoCapitalize="none" returnKeyType="done" onSubmitEditing={() => w.isimHak > 0 && isimKaydet()}
          style={{ marginTop: 1.4 * u, color: C.ink, fontSize: 3 * u, borderWidth: 1, borderColor: isimHata ? '#e5402a' : C.line, borderRadius: 1.2 * u, padding: 1.2 * u, backgroundColor: 'rgba(0,0,0,0.35)', ...kutuYazi() }} />
        {isimHata ? <Text allowFontScaling={false} style={{ color: RENK.kirmizi, fontWeight: '800', fontSize: 2.2 * u, marginTop: 0.8 * u }}>{isimHata}</Text> : null}
        <View style={[styles.mrow, { marginTop: 2 * u }]}>
          {w.isimHak > 0
            ? <Btn u={u} pri label={isimBek ? 'Kontrol ediliyor…' : 'Kaydet'} disabled={isimBek} onPress={isimKaydet} />
            : <Btn u={u} pri label="Mağazaya Git" onPress={() => { setRename(null); setShop(true); }} />}
          <Btn u={u} label="Vazgeç" onPress={() => { setRename(null); setIsimHata(''); }} />
        </View>
      </Dlg>

      {/* masa filtrele */}
      <Dlg u={u} visible={fOpen} wide onClose={() => setFOpen(false)}>
        <H2 u={u}>Masa Filtrele</H2>
        <Sub u={u}>Sadece seçtiğin özelliklerdeki masalar listelenir.</Sub>
        <ScrollView style={{ marginTop: 1.4 * u }}>
          {(() => {
            const PO = [[false, 'Kapalı'], [undefined, 'Fark etmez'], [true, 'Açık']];
            const items = [
              ['Tek / Eşli', [['tek', 'Tek'], ['all', 'Fark etmez'], ['esli', 'Eşli']], filter.team, v => setFilter({ ...filter, team: v })],
              ['Katlamalı / Katlamasız', [['katlamali', 'Katlamalı'], ['all', 'Fark etmez'], ['klasik', 'Katlamasız']], filter.mode, v => setFilter({ ...filter, mode: v })],
              ['El sayısı', [['all', 'Fark etmez']].concat(s.hands.map(h => [h, h + ' El'])), filter.hands, v => setFilter({ ...filter, hands: v })],
              ['Yardımlı / Yardımsız', [['yardimli', 'Yardımlı'], ['all', 'Fark etmez'], ['yardimsiz', 'Yardımsız']], filter.hard, v => setFilter({ ...filter, hard: v })],
            ].concat([['rekor', 'Rekorlu'], ['okeyCal', 'Okey çaldırma cezası'], ['herTas', 'Her taş cezası'], ['yanAc', 'Yandan açtırma cezası'], ['gosterge', 'Gösterge']].map(([k, n]) =>
              [n, PO, filter.pen[k], v => setFilter({ ...filter, pen: { ...filter.pen, [k]: v, ...(k === 'herTas' && v === true ? { yanAc: true } : {}), ...(k === 'yanAc' && v === false ? { herTas: false } : {}) } }), true]));
            return (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                {[items.slice(0, 4), items.slice(4)].map((col, ci) => (
                  <View key={ci} style={{ width: '49%' }}>
                    {col.map(([lbl, opts, val, set, pen]) => <ArrowPick key={lbl} u={u} label={lbl} opts={opts} val={val} onPick={set} pen={pen} />)}
                  </View>
                ))}
              </View>
            );
          })()}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 1.6 * u }}>
          <Btn u={u} pri label={'Masaları Göster (' + list.length + ')'} style={{ flex: 1.35 }} onPress={() => setFOpen(false)} />
          <Btn u={u} label="Temizle" style={{ flex: 1 }} onPress={() => setFilter(F0)} />
        </View>
      </Dlg>

      <PenInfo u={u} visible={penInfo} onClose={() => setPenInfo(false)} />

      {/* masa aç — web'deki düzen */}
      <Sheet visible={!!create}>
        <View style={styles.modalBg}>
          {create ? (
            <View style={[styles.modal, { width: '80%', maxHeight: '92%', ...PEN(u, 3) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
              <KapatX u={u} onPress={() => setCreate(null)} />
              <Baslik u={u}>{create.cev ? 'Masa Kur' : create.kahve ? 'Kahvehaneni Kur' : 'Masa Aç · ' + cs.name}</Baslik>
              <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.4 * u, textAlign: 'center', marginBottom: 1.2 * u }}>{create.cev ? 'Çevrimdışı oyun: çip yok, internet gerekmez. Masayı kurunca Bot1, Bot2 ve Bot3 oturur, oyun hemen başlar.' : create.kahve ? 'Çipsiz özel masa. Ayarları sen seç; kurunca davet kodun çıkar, arkadaşlarını çağırırsın.' : 'Bahis: herkes ortaya koyar, en düşük puanlı oyuncu ortadakini alır.'}</Text>
              <ScrollView>
                <View style={{ flexDirection: 'row', gap: 2.4 * u }}>
                  <View style={{ flex: 1 }}>
                    {create.kahve ? null : <>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text allowFontScaling={false} style={cLbl(u)}>BAHİS</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}><Coin s={2.8 * u} /><Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.2 * u, color: GOLD }}>{L.chipFmt(create.bet)}</Text></View>
                    </View>
                    <BetSlider u={u} min={cs.min} max={maxOk} step={cs.step} value={create.bet} onChange={v => setCreate(c => c && ({ ...c, bet: v }))} />
                    </>}
                    <Text allowFontScaling={false} style={[cLbl(u), { marginTop: 1.2 * u }]}>OYUN</Text>
                    <SegFull u={u} opts={[['katlamali', 'Katlamalı 101'], ['klasik', 'Katlamasız 101']]} val={create.mode} onPick={v => setCreate({ ...create, mode: v })} />
                    <View style={{ flexDirection: 'row', gap: 1.2 * u }}>
                      <View style={{ flex: 1 }}>
                        <Text allowFontScaling={false} style={[cLbl(u), { marginTop: 1.2 * u }]}>BİÇİM</Text>
                        <SegFull u={u} opts={[[false, 'Tek'], [true, 'Eşli']]} val={create.team} onPick={v => setCreate({ ...create, team: v })} />
                      </View>
                      <View style={{ flex: 1.3 }}>
                        <Text allowFontScaling={false} style={[cLbl(u), { marginTop: 1.2 * u }]}>YARDIM</Text>
                        <SegFull u={u} opts={[[false, 'Yardımlı'], [true, 'Yardımsız']]} val={!!create.hard} onPick={v => setCreate({ ...create, hard: v })} />
                      </View>
                    </View>
                    <Text allowFontScaling={false} style={[cLbl(u), { marginTop: 1.2 * u }]}>EL SAYISI</Text>
                    {create.kahve ? <>
                      <SegFull u={u} opts={[1, 2, 3, 4, 5, 6].map(h => [h, String(h)])} val={create.hands} onPick={v => setCreate({ ...create, hands: v })} />
                      <View style={{ height: 0.6 * u }} />
                      <SegFull u={u} opts={[7, 8, 9, 10, 11, 12].map(h => [h, String(h)])} val={create.hands} onPick={v => setCreate({ ...create, hands: v })} />
                    </> : <SegFull u={u} opts={cs.hands.map(h => [h, String(h)])} val={create.hands} onPick={v => setCreate({ ...create, hands: v })} />}
                  </View>
                  <View style={{ flex: 1.3 }}>
                    <Text allowFontScaling={false} style={cLbl(u)}>CEZALAR</Text>
                    {L.MODE_CHIPS.filter(([k]) => k !== 'hard').map(([k, label, desc]) => {
                      const pk = k.slice(4), on = k === 'hard' ? create.hard : create.pen[pk] !== false;
                      const flip = () => k === 'hard' ? setCreate({ ...create, hard: !create.hard }) : setCreate({ ...create, pen: linkPen(create.pen, pk, !on) });
                      return <Toggle key={k} u={u} big label={label} desc={desc} on={on} onPress={flip} />;
                    })}
                  </View>
                </View>
              </ScrollView>
              <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 1.6 * u }}>
                <Btn u={u} pri label={create.cev ? 'Kur ve Başla' : create.kahve ? 'Kahvehaneni Kur' : 'Masayı Aç ve Otur'} style={{ flex: 1.35, minHeight: 6.6 * u }} onPress={() => {
                  if (create.cev) { cevBasla(create); return; }
                  if (create.kahve) { kahveKur(create); return; }
                  saveSet({ ...set, mode: create.mode, team: create.team, hands: create.hands, hard: create.hard, pen: create.pen });
                  sitAt({ id: 'c' + Date.now(), salon, bet: create.bet, hands: create.hands, team: create.team, mode: create.mode, hard: create.hard, pen: { ...create.pen }, seats: [null, null, null, null] });
                }} />
                <Btn u={u} label="Vazgeç" style={{ flex: 1, minHeight: 6.6 * u }} onPress={() => setCreate(null)} />
              </View>
            </View>
          ) : null}
        </View>
      </Sheet>

      {/* Kendi Kahvehanen paneli */}
      <Dlg u={u} klavye wide visible={kahveAc} onClose={() => { setKahveAc(false); setKodYaz(null); }}>
        <H2 u={u}>Kendi Kahvehanen</H2>
        <Sub u={u}>Arkadaşlarınla çipsiz oyna. Masayı sen kur, ayarları sen seç; davet koduyla ya da arkadaş listenden çağır.</Sub>
        <>
          <Text allowFontScaling={false} style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.4 * u, textAlign: 'center', marginTop: 1.2 * u }}>Masa kurma hakkın: {hak === null ? '…' : hak}</Text>
          {kodYaz !== null ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.2 * u, marginTop: 1.4 * u, justifyContent: 'center' }}>
              <TextInput value={kodYaz} onChangeText={t => setKodYaz(t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))} autoFocus autoCapitalize="characters" autoCorrect={false} placeholder="KOD" placeholderTextColor="#8a7458" returnKeyType="go" onSubmitEditing={kodlaKatil}
                style={{ width: 30 * u, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 5 * u, letterSpacing: 0.8 * u, textAlign: 'center', color: GOLD, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 1.4 * u, paddingVertical: 0.6 * u, ...kutuYazi() }} />
              <Btn u={u} pri label="Katıl" onPress={kodlaKatil} />
            </View>
          ) : null}
          <View style={[styles.mrow, { marginTop: 1.6 * u, flexWrap: 'wrap', justifyContent: 'center' }]}>
            <Btn u={u} pri={kodYaz === null} label="Masa Kur" onPress={() => {
              if (hak !== null && hak <= 0) { say('Masa kurma hakkın kalmadı. 3 masa hakkı alabilirsin.', true); return; }
              setKahveAc(false); setKodYaz(null);
              setCreate({ kahve: true, bet: 0, mode: set.mode, team: set.team, hands: 4, hard: set.hard, pen: { ...set.pen } });
            }} />
            <Btn u={u} wood label="Koda Katıl" onPress={() => setKodYaz(kodYaz === null ? '' : null)} />
            <Btn u={u} wood label="Arkadaşlar" onPress={() => { setArk(true); arkYukle(); }} />
            <Btn u={u} wood label={'3 Masa Hakkı · ' + (fiyat[ST.KAHVE_PAKET.id] || ST.KAHVE_PAKET.fiyat)} onPress={() => buy(ST.KAHVE_PAKET)} />
          </View>
        </>
      </Dlg>

      {/* arkadaşlar (davet modunda: ark = masa numarası): ChatGPT görselleriyle ahşap-altın pencere */}
      <ArkPencere u={u} visible={!!ark} girdiAltta={!!arkMesaj || !!bildirKim} baslik={typeof ark === 'number' ? 'Arkadaşını Davet Et' : null} onClose={() => { if (bildirKim) { setBildirKim(null); return; } if (arkMesaj) { setArkMesaj(null); arkYukle(); return; } if (arkProf) { setArkProf(null); return; } setArk(false); setArkAd(''); }}>
        {bildirKim ? (
          <View style={{ flex: 1, alignItems: 'center', gap: 1 * u }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1 * u }}><Simge src={SIMGE.uyari} s={4.4 * u} /><Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ flexShrink: 1, color: RENK.altinBaslik, fontWeight: '900', fontSize: 3 * u }}>{bildirKim.ad} oyuncusunu bildir</Text></View>
            <BildirForm key={bildirKim.oyuncu} u={u} alta aciklama="Sebebi seç. Aranızdaki son mesajlar inceleme için ekibimize iletilir."
              sebepler={['Küfür / hakaret', 'Taciz / rahatsız etme', 'Dolandırıcılık', 'Uygunsuz isim veya resim', 'Hile', 'Diğer']}
              Dugme={BildirArkBtn} onVazgec={() => setBildirKim(null)}
              ek={<Pressable onPress={() => setBildirEngel(e => !e)} style={{ flexDirection: 'row', alignItems: 'center', gap: 1 * u, paddingVertical: 0.6 * u }}>
              <View style={{ width: 3.4 * u, height: 3.4 * u, borderRadius: 0.8 * u, borderWidth: 0.3 * u, borderColor: RENK.altinBaslik, backgroundColor: bildirEngel ? '#f3b33d' : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{bildirEngel ? <Text allowFontScaling={false} style={{ color: RENK.koyuYazi, fontWeight: '900', fontSize: 2.4 * u }}>✓</Text> : null}</View>
              <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.4 * u }}>Ayrıca engelle (arkadaşlıktan çıkar, mesaj atamasın)</Text>
            </Pressable>}
              onGonder={async (w, not) => {
                const k = bildirKim, r = await N.bildir(k.oyuncu, w, aciklamaYap(not));
                if (!r) return 'Bağlantı sorunu, gönderilemedi. Tekrar dene.';
                if (bildirEngel) { await N.engelle(k.oyuncu); setArkMesaj(null); setArkProf(null); arkYukle(); }
                setBildirKim(null);
                say((r.msg || 'Bağlantı sorunu.') + (bildirEngel ? ' Oyuncu engellendi.' : ''), !r.ok);
              }} />
          </View>
        ) : arkMesaj ? (
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.2 * u }}>
              <ArkBtn u={u} tur={2} sm label="‹ Geri" onPress={() => { setArkMesaj(null); arkYukle(); }} />
              <Av u={u} name={arkMesaj.ad} foto={arkMesaj.foto} size={5} sm />
              <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ flex: 1, color: RENK.krem, fontWeight: '900', fontSize: 3 * u }}>{arkMesaj.ad}</Text>
              <ArkBtn u={u} tur={3} sm icon={SIMGE.uyari} label="Bildir / Engelle" onPress={() => { setBildirEngel(true); setBildirKim(arkMesaj); }} />
            </View>
            <ScrollView ref={msjRef} onContentSizeChange={() => msjRef.current && msjRef.current.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled" style={{ flex: 1, marginVertical: 0.8 * u, backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 1.4 * u }} contentContainerStyle={{ padding: 1 * u, gap: 0.6 * u }}>
              {msjList === null ? <Sub u={u}>Yükleniyor…</Sub> : !msjList.length ? <Sub u={u} style={{ fontSize: 2.4 * u, marginTop: 3 * u }}>Henüz mesaj yok. İlk mesajı sen yaz!</Sub> : msjList.map(m => (
                <View key={m.id} style={{ alignSelf: m.ben ? 'flex-end' : 'flex-start', maxWidth: '78%', backgroundColor: m.ben ? '#f3b33d' : 'rgba(255,240,215,0.14)', borderRadius: 1.6 * u, borderWidth: 0.15 * u, borderColor: m.ben ? RENK.altinBaslik : 'rgba(255,215,122,0.35)', paddingHorizontal: 1.4 * u, paddingVertical: 0.6 * u }}>
                  <Text allowFontScaling={false} style={{ color: m.ben ? RENK.koyuYazi : RENK.krem, fontWeight: '700', fontSize: 2.6 * u }}>{m.metin}</Text>
                  <Text allowFontScaling={false} style={{ color: m.ben ? '#6b4300' : RENK.sonuk, fontSize: 2 * u, textAlign: 'right' }}>{new Date(m.zaman).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</Text>
                </View>
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.2 * u, height: 6.4 * u }}>
              <View style={{ flex: 1, height: 6.4 * u, justifyContent: 'center', paddingHorizontal: 2.4 * u }}>
                <Skin src={DOKU.ark.ara2} cr={1.0} />
                {!msjYaz ? <Text pointerEvents="none" allowFontScaling={false} numberOfLines={1} style={{ position: 'absolute', left: 2.4 * u, right: 2 * u, color: RENK.kutuIpucu, fontSize: 2.6 * u, fontWeight: '800' }}>Mesajını yaz…</Text> : null}
                <TextInput value={msjYaz} onChangeText={setMsjYaz} maxLength={300} returnKeyType="send" blurOnSubmit={false} onSubmitEditing={msjGonder}
                  style={{ width: '100%', height: 5 * u, fontSize: 2.6 * u, fontWeight: '700', color: RENK.krem, paddingVertical: 0, ...kutuYazi() }} />
              </View>
              <ArkBtn u={u} tur={1} label="Gönder" w={15 * u} onPress={msjGonder} />
            </View>
          </View>
        ) : arkProf ? (() => {
          const a = arkProf, lv = L.levelInfo(a.xp || 0).lv, oy = a.oyun || 0, gal = a.galibiyet || 0;
          const ne = t => { if (!t) return '—'; const dk = Math.floor((Date.now() - new Date(t).getTime()) / 60000); return dk < 3 ? 'Çevrimiçi' : dk < 60 ? dk + ' dk önce' : dk < 1440 ? Math.floor(dk / 60) + ' saat önce' : Math.floor(dk / 1440) + ' gün önce'; };
          const uye = a.uye ? new Date(a.uye) : null;
          return (
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 * u }}>
              <ArkKart u={u} a={a} lv={lv} istat={[['Çip', L.chipShort ? L.chipShort(a.cip || 0) : L.chipFmt(a.cip || 0)], ['Oyun', L.chipFmt(oy)], ['Galibiyet', L.chipFmt(gal)], ['Kazanma', '%' + (oy ? Math.round(100 * gal / oy) : 0)]]} />
              <View style={{ flex: 1, gap: 1.2 * u, alignItems: 'stretch' }}>
                <Text allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: a.cevrimici ? RENK.yesil : RENK.metinSoluk, fontWeight: '900', fontSize: 2.6 * u, textAlign: 'center' }}>{a.durum === 'yok' ? (a.cevrimici ? '● Çevrimiçi' : 'Son görülme: ' + ne(a.son)) : a.durum !== 'kabul' ? (a.gelen ? 'Sana arkadaşlık isteği gönderdi' : 'Arkadaşlık isteği gönderildi') : a.cevrimici ? '● Çevrimiçi' : 'Son görülme: ' + ne(a.son)}</Text>
                {a.durum === 'yok' ? <ArkBtn u={u} tur={1} label="+ Arkadaş Ekle" onPress={() => arkEkle(a.ad)} /> : null}
                {uye ? <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: RENK.sonuk, fontSize: 2.2 * u, fontWeight: '700', textAlign: 'center' }}>Üyelik: {uye.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</Text> : null}
                {a.durum === 'kabul' && typeof ark === 'number' ? <ArkBtn u={u} tur={1} label="Davet Et" onPress={async () => { const r = await N.davetGonder(a.oyuncu, ark); say((r && r.msg) || 'Bağlantı sorunu.', !(r && r.ok)); }} /> : null}
                {a.durum === 'kabul' ? <View style={{ flexDirection: 'row', gap: 1 * u }}>
                  <View style={{ flex: 1 }}><ArkBtn u={u} tur={2} icon={SIMGE.zarf} label="Mesaj At" onPress={() => { setArkProf(null); setArkMesaj(a); }} /></View>
                  <View style={{ flex: 1 }}><ArkBtn u={u} tur={1} icon={SIMGE.hediye} label="Hediye Çip Al" onPress={() => hediyeAl(a)} /></View>
                </View> : null}
                {a.durum !== 'kabul' && a.gelen ? <ArkBtn u={u} tur={1} label="Kabul Et" onPress={async () => { await N.arkadasCevap(a.id, true); setArkProf(null); arkYukle(); }} /> : null}
                {a.durum === 'yok' ? null : <ArkBtn u={u} tur={a.durum === 'kabul' && !cikarSor ? 2 : 3} label={a.durum === 'kabul' ? (cikarSor ? 'Emin misin? Evet, çıkar' : 'Arkadaşlıktan Çıkar') : a.gelen ? 'Reddet' : 'İsteği Sil'} onPress={async () => {
                  if (a.durum === 'kabul' && !cikarSor) { setCikarSor(true); return; } if (a.durum !== 'kabul' && a.gelen) await N.arkadasCevap(a.id, false); else await N.arkadasSil(a.id); setArkProf(null); arkYukle(); }} />}
                <View style={{ flexDirection: 'row', gap: 1 * u }}>
                  <View style={{ flex: 1 }}><ArkBtn u={u} tur={2} label="‹ Geri" onPress={() => setArkProf(null)} /></View>
                  <View style={{ flex: 1 }}><ArkBtn u={u} tur={3} icon={SIMGE.uyari} label="Bildir" onPress={() => { setBildirEngel(false); setBildirKim(a); }} /></View>
                </View>
              </View>
            </View>
          );
        })() : <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.2 * u, height: 6.4 * u }}>
            <View style={{ flex: 1, height: 6.4 * u, justifyContent: 'center', paddingLeft: 7.2 * u, paddingRight: 2 * u }}>
              <Skin src={DOKU.ark.ara} cr={1.0} />
              {!arkAd ? <Text pointerEvents="none" allowFontScaling={false} numberOfLines={1} style={{ position: 'absolute', left: 7.2 * u, right: 2 * u, color: RENK.kutuIpucu, fontSize: 2.6 * u, fontWeight: '800' }}>Kullanıcı adıyla arkadaş ekle</Text> : null}
              <TextInput value={arkAd} onChangeText={setArkAd} maxLength={14} autoCapitalize="none" autoCorrect={false} returnKeyType="search"
                onSubmitEditing={arkAra}
                style={{ width: '100%', height: 5 * u, fontSize: 2.8 * u, fontWeight: '800', color: RENK.krem, paddingVertical: 0, ...kutuYazi() }} />
            </View>
            <ArkBtn u={u} tur={2} label="Ara" w={12 * u} onPress={arkAra} />
            <ArkBtn u={u} tur={1} label="Ekle" w={12 * u} onPress={() => arkEkle(arkAd.trim())} />
          </View>
          <ScrollView style={{ flex: 1, marginTop: 1 * u }} contentContainerStyle={{ gap: 0.8 * u, paddingBottom: 0.6 * u }}>
            {arkList === null ? <Sub u={u}>Yükleniyor…</Sub> : !arkList.length ? <Sub u={u} style={{ fontSize: 2.6 * u, marginTop: 4 * u }}>Henüz arkadaşın yok. Arkadaşının kullanıcı adını yazıp ekle.</Sub> : arkSirala(arkList).map(a => (
              <Pressable key={a.id} onPress={() => setArkProf(a)} style={({ pressed }) => ({ height: 8.4 * u, flexDirection: 'row', alignItems: 'center', paddingRight: 1.4 * u, opacity: pressed ? 0.85 : 1 })}>
                <Skin src={DOKU.ark.satir} cr={1.2} />
                <View style={{ width: 10.1 * u, paddingLeft: 0.3 * u, marginTop: -0.3 * u, alignItems: 'center', justifyContent: 'center' }}>
                  <Av u={u} name={a.ad} foto={a.foto} size={6.8} sm />
                  {a.cevrimici && a.durum === 'kabul' ? <Image source={DOKU.ark.nokta} style={{ position: 'absolute', right: 1 * u, bottom: 0, width: 2.6 * u, height: 2.6 * u }} /> : null}
                </View>
                <View style={{ flex: 1, paddingLeft: 1 * u, marginTop: -0.3 * u }}>
                  <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: RENK.krem, fontWeight: '900', fontSize: 3 * u, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 2 }}>{a.ad}</Text>
                  <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: a.durum !== 'kabul' ? RENK.sari : a.cevrimici ? RENK.yesil : RENK.metinSoluk, fontSize: 2.2 * u, marginTop: -0.7 * u, fontWeight: '800' }}>{a.durum !== 'kabul' ? (a.gelen ? 'Sana arkadaşlık isteği gönderdi' : 'İstek gönderildi') : a.cevrimici ? 'Çevrimiçi' : 'Çevrimdışı'}</Text>
                </View>
                {a.durum !== 'kabul' && a.gelen ? <View style={{ flexDirection: 'row', gap: 0.8 * u }}>
                  <ArkBtn u={u} tur={1} sm label="Kabul" onPress={async () => { await N.arkadasCevap(a.id, true); arkYukle(); }} />
                  <ArkBtn u={u} tur={3} sm label="Reddet" onPress={async () => { await N.arkadasCevap(a.id, false); arkYukle(); }} />
                </View> : null}
                {a.durum === 'kabul' && typeof ark === 'number' ? <ArkBtn u={u} tur={1} sm label="Davet Et" onPress={async () => { const r = await N.davetGonder(a.oyuncu, ark); say((r && r.msg) || 'Bağlantı sorunu.', !(r && r.ok)); }} /> : null}
                {typeof ark !== 'number' && a.durum === 'kabul' ? <View style={{ flexDirection: 'row', gap: 0.8 * u }}>
                  {a.bekleyen > 0 ? <ArkBtn u={u} tur={1} sm w={15 * u} label={'Topla +' + L.chipShort(a.bekleyen)} onPress={() => topla(a.oyuncu)} />
                    : a.gonderebilir ? <ArkBtn u={u} tur={1} sm w={15 * u} label="Çip Gönder" onPress={() => gonder(a)} />
                    : <View style={{ opacity: 0.55 }}><ArkBtn u={u} tur={2} sm w={15 * u} label="Gönderildi ✓" onPress={() => say('Bu arkadaşına bugün çip gönderdin. 24 saat sonra tekrar gönderebilirsin.')} /></View>}
                  <View>
                    <ArkBtn u={u} tur={2} sm icon={SIMGE.zarf} label="Mesaj" onPress={() => setArkMesaj(a)} />
                    {a.okunmamis ? <View pointerEvents="none" style={{ position: 'absolute', top: -0.8 * u, right: -0.6 * u, minWidth: 3 * u, height: 3 * u, borderRadius: 1.5 * u, backgroundColor: '#e5402a', borderWidth: 0.25 * u, borderColor: RENK.beyaz, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0.4 * u }}><Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 2 * u }}>{a.okunmamis}</Text></View> : null}
                  </View>
                </View> : null}
                {typeof ark !== 'number' && a.durum !== 'kabul' && !a.gelen ? <ArkBtn u={u} tur={2} sm label="Profil" onPress={() => setArkProf(a)} /> : null}
              </Pressable>
            ))}
          </ScrollView>
          {typeof ark !== 'number' && (arkList || []).some(a => a.durum === 'kabul') ? (
            <View style={{ flexDirection: 'row', gap: 1.2 * u, justifyContent: 'center', marginTop: 0.6 * u }}>
              <ArkBtn u={u} tur={1} sm label="Hepsine Çip Gönder" onPress={() => gonder(null)} />
              {(arkList || []).some(a => a.bekleyen > 0) ? <ArkBtn u={u} tur={1} sm label={'Hepsini Topla +' + L.chipShort((arkList || []).reduce((t, a) => t + (a.bekleyen || 0), 0))} onPress={() => topla(null)} /> : null}
              <ArkBtn u={u} tur={3} sm icon={SIMGE.hediye} label="Hediye Çip Satın Al" onPress={() => hediyeAl(null)} />
            </View>
          ) : null}
        </>}
      </ArkPencere>

      {/* masada oturanın profili */}
      <Dlg u={u} visible={!!masaProf} onClose={() => setMasaProf(null)}>
        {masaProf ? (() => {
          const a = masaProf, oy = a.oyun || 0, gal = a.galibiyet || 0, gizli = a.sadece || a.yukleniyor;
          const lv = gizli ? L.seviye(a.ad) : L.levelInfo(a.xp || 0).lv;
          const ne = t => { if (!t) return '—'; const dk = Math.floor((Date.now() - new Date(t).getTime()) / 60000); return dk < 3 ? 'Çevrimiçi' : dk < 60 ? dk + ' dk önce' : dk < 1440 ? Math.floor(dk / 60) + ' saat önce' : Math.floor(dk / 1440) + ' gün önce'; };
          return (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2.4 * u }}>
              <ArkKart u={u} a={a} lv={lv} istat={a.yukleniyor ? [['Çip', '—'], ['Oyun', '—'], ['Galibiyet', '—'], ['Kazanma', '—']] : a.sadece ? (bs => [['Oyun', L.chipFmt(bs.games)], ['Kazanma', '%' + bs.winPct], ['El bitirme', L.chipFmt(bs.finish)], ['Okey atma', L.chipFmt(bs.okey)]])(L.botStats(a.ad)) : [['Çip', L.chipFmt(a.cip || 0)], ['Oyun', L.chipFmt(oy)], ['Galibiyet', L.chipFmt(gal)], ['Kazanma', '%' + (oy ? Math.round(100 * gal / oy) : 0)]]} />
              <View style={{ gap: 1.2 * u, alignItems: 'center', width: 28 * u }}>
                {a.yukleniyor ? <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.4 * u }}>Yükleniyor…</Text>
                  : gizli ? <Text allowFontScaling={false} style={{ color: RENK.metinSoluk, fontWeight: '800', fontSize: 2.4 * u, textAlign: 'center' }}>En yüksek açış: {L.botStats(a.ad).best}</Text>
                  : <>
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: a.cevrimici ? RENK.yesil : RENK.metinSoluk, fontWeight: '800', fontSize: 2.4 * u }}>{a.cevrimici ? '● Çevrimiçi' : 'Son görülme: ' + ne(a.son)}</Text>
                    {a.uye ? <Text allowFontScaling={false} style={{ color: RENK.sonuk, fontSize: 2.2 * u, fontWeight: '700' }}>Üyelik: {new Date(a.uye).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</Text> : null}
                  </>}
                <ArkBtn u={u} tur={2} label="Kapat" onPress={() => setMasaProf(null)} />
              </View>
            </View>
          );
        })() : null}
      </Dlg>

      {/* gelen kahvehane daveti */}
      {davet.length && !wait ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 1400, elevation: 140, alignItems: 'center', paddingTop: 12 * u + ins.top, paddingRight: Math.max(0, yanCubuk(ins)), paddingLeft: Math.max(0, -yanCubuk(ins)) }}>
        {/* arkası kararır: açık bir pencerenin (kurallar, arkadaşlar…) yazılarıyla üst üste binmiş gibi durmasın */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(12,5,0,0.62)' }} />
        <View style={{ width: 86 * u, alignItems: 'center', gap: 1.6 * u, paddingVertical: 3.2 * u, paddingHorizontal: 3.4 * u }}>
          <Frame9 src={DOKU.ipucu} k={3 * u} />
          {/* davet edenin profil resmi, büyükçe: hazır avatarın kendi altın halkası var (saçı üstten taşar), öteki resimlere altın halka çizilir */}
          {avatarNo(davet[0].foto) ? <View style={{ marginTop: 5 * u }}><Av u={u} name={davet[0].kimden} size={17} foto={davet[0].foto} /></View>
            : <View style={{ borderRadius: 20 * u, borderWidth: 0.6 * u, borderColor: GOLD }}><Av u={u} name={davet[0].kimden} size={17} foto={davet[0].foto} /></View>}
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: GOLD, fontWeight: '900', fontSize: 4 * u, maxWidth: 50 * u }}>{davet[0].kimden}</Text>
          <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 2.8 * u, lineHeight: 3.8 * u, textAlign: 'center' }}>{davet[0].ozel ? 'seni kahvehanesine çağırıyor!' : 'seni masasına çağırıyor!'}</Text>
          {/* masanın bahsi ve bütün modları: katılmadan önce neye oturacağını görsün */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1 * u, backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 0.2 * u, borderColor: 'rgba(255,215,120,0.5)', borderRadius: 1.4 * u, paddingHorizontal: 2.2 * u, paddingVertical: 0.5 * u }}>
            {davet[0].bahis ? <><Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.6 * u }}>Bahis:</Text><Coin s={3.4 * u} /></> : null}
            <Text allowFontScaling={false} style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.4 * u }}>{davet[0].bahis ? L.chipFmt(davet[0].bahis) + ' çip' : 'Çipsiz oyun'}</Text>
          </View>
          {davet[0].ayar ? <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.8 * u }}>
              {L.tableTags(davet[0].ayar).map(x => (
                <Text key={x} allowFontScaling={false} style={{ fontSize: 2.6 * u, fontWeight: '900', color: RENK.beyaz, backgroundColor: tone(x) ? tone(x).bg : 'rgba(0,0,0,0.5)', borderWidth: 0.2 * u, borderColor: tone(x) ? tone(x).bd : 'rgba(255,215,120,0.5)', borderRadius: 1 * u, paddingHorizontal: 1.4 * u, paddingVertical: 0.3 * u, overflow: 'hidden' }}>{x}</Text>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.7 * u }}>
              {L.modeList(davet[0].ayar.pen || {}).map(([n, on]) => (
                <Text key={n} allowFontScaling={false} style={{ fontSize: 2.3 * u, fontWeight: '800', color: RENK.beyaz, backgroundColor: on ? 'rgba(31,138,76,0.92)' : 'rgba(179,38,30,0.92)', borderRadius: 0.8 * u, paddingHorizontal: 1.1 * u, paddingVertical: 0.3 * u, overflow: 'hidden' }}>{(on ? '✓ ' : '✕ ') + n}</Text>
              ))}
            </View>
          </> : null}
          <Pressable onPress={() => { bump(); setSusKutu(x => (x === davet[0].id ? null : davet[0].id)); }} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 1.3 * u, marginTop: 0.4 * u }}>
            <View style={{ width: 4.8 * u, height: 4.8 * u, borderRadius: 1 * u, borderWidth: 0.4 * u, borderColor: GOLD, backgroundColor: susKutu === davet[0].id ? '#1b7a2f' : 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' }}>
              {susKutu === davet[0].id ? <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 3.4 * u, lineHeight: 4 * u }}>✓</Text> : null}
            </View>
            <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.6 * u, flexShrink: 1 }}>Bu kişiden bugün bir daha davet isteği gelmesin</Text>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 1.6 * u, marginTop: 0.6 * u }}>
            <Btn u={u} label="Reddet" onPress={() => davetReddet(davet[0])} style={{ minWidth: 20 * u }} />
            <Btn u={u} pri label="Katıl" onPress={() => davetKatil(davet[0])} style={{ minWidth: 26 * u }} />
          </View>
        </View>
        </View>
      ) : null}

      {/* masaya oturdun: bekleme */}
      <Dlg u={u} visible={!!wait} wide onClose={() => { if (wait && wait.net) { netKalk(); return; } setWait(null); say('Masadan kalktın, çipin gitmedi'); }}>
        {wait ? (
          <ScrollView contentContainerStyle={{ alignItems: 'center' }}>
            <H2 u={u}>{wait.ozel ? 'Kahvehane Hazır' : 'Masaya Oturdun'}</H2>
            <Sub u={u} style={{ fontSize: 2.6 * u, fontWeight: '800', color: C.ink }}>{wait.ozel ? 'Kendi Kahvehanen · çipsiz' : L.salonOf(wait.t.salon).name + ' Salonu'}</Sub>
            {wait.ozel && wait.kod ? (
              <View style={{ alignItems: 'center', marginTop: 1 * u, gap: 0.8 * u }}>
                <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, fontWeight: '800' }}>DAVET KODU</Text>
                <Text allowFontScaling={false} selectable style={{ fontFamily: NUM_FONT, fontWeight: '900', fontSize: 7.4 * u, letterSpacing: 1.2 * u, color: GOLD, backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 3 * u, paddingVertical: 0.4 * u, borderRadius: 1.6 * u, overflow: 'hidden' }}>{wait.kod}</Text>
                <View style={styles.mrow}>
                  <Btn u={u} pri label="Kodu Paylaş" onPress={() => kodPaylas(wait.kod)} />
                  <Btn u={u} wood label="Arkadaş Davet Et" onPress={() => { setArk(wait.net); arkYukle(); }} />
                  {wait.kurucu && wait.kurucu === wait.uid ? <Btn u={u} wood label="Boş Yerlere Bot" onPress={async () => { const r = await N.botEkle(wait.net, 3); if (!r || !r.ok) say((r && r.msg) || 'Bağlantı sorunu.', true); }} /> : null}
                </View>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.8 * u, marginTop: 1.2 * u }}>
              {L.tableTags(wait.t).map(x => (
                <Text key={x} allowFontScaling={false} style={{ fontSize: 3 * u, fontWeight: '900', letterSpacing: 0.1 * u, color: RENK.beyaz, backgroundColor: tone(x) ? tone(x).bg : 'rgba(0,0,0,0.45)', borderWidth: 0.25 * u, borderColor: tone(x) ? tone(x).bd : 'rgba(255,255,255,0.2)', paddingHorizontal: 1.6 * u, paddingVertical: 0.5 * u, borderRadius: 1.4 * u, overflow: 'hidden' }}>{String(x).toLocaleUpperCase('tr-TR')}</Text>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.8 * u, marginTop: u }}>
              {L.modeList(wait.t.pen).map(([n, on]) => (
                <Text key={n} allowFontScaling={false} style={{ fontSize: 2.6 * u, fontWeight: '800', color: RENK.beyaz, backgroundColor: on ? 'rgba(31,138,76,0.92)' : 'rgba(179,38,30,0.92)', borderWidth: 0.2 * u, borderColor: on ? RENK.yesil : RENK.kirmizi, borderRadius: 1.2 * u, paddingHorizontal: 1.3 * u, paddingVertical: 0.4 * u, overflow: 'hidden' }}>{on ? '✓ ' : '✗ '}{n}</Text>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 3 * u, marginVertical: 1.4 * u }}>
              {wait.cfg.names.map((n, i) => (
                <View key={i} style={{ alignItems: 'center', gap: 0.5 * u }}>
                  <Av u={u} name={i ? n : w.name} size={i ? 4.4 : 6} sm={!!i} />
                  <Text allowFontScaling={false} style={{ color: C.ink, fontSize: 2 * u }}>{i ? n : w.name}</Text>
                </View>
              ))}
            </View>
            {L.MODE.offline || wait.ozel ? <Sub u={u}>{wait.ozel ? 'Çipsiz oyun · masa dolunca başlar' : 'Çevrimdışı oyun · çip yok'}</Sub> : <>
            <View style={[styles.bet, { borderRadius: 2 * u, paddingVertical: 0.6 * u, paddingHorizontal: 1.6 * u }]}>
              <Coin s={3.4 * u} /><Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.6 * u, color: GOLD }}>{L.chipFmt(wait.t.bet)}</Text>
            </View>
            </>}
            {wait.net ? <>
              {wait.left !== null ? <Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: 7 * u, color: C.amber, marginTop: u }}>{wait.left}</Text> : null}
              <Sub u={u}>{'Oyuncular bekleniyor. Masa dolunca oyun başlar.'}{wait.ozel ? '' : ' Başlayınca bahsin ortaya konur.'}</Sub>
              <View style={[styles.mrow, { marginTop: 1.6 * u }]}>
                <Btn u={u} label={wait.ozel && wait.kurucu === wait.uid ? 'Kahvehaneyi Kapat' : 'Masadan Kalk'} onPress={netKalk} />
              </View>
            </> : <>
            <Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: 7 * u, color: C.amber, marginTop: u }}>{wait.left}</Text>
            <Sub u={u}>Oyun {wait.left} saniye içinde başlıyor.{L.MODE.offline ? '' : ' Başlayınca bahsin ortaya konur.'}</Sub>
            <View style={[styles.mrow, { marginTop: 1.6 * u }]}>
              <Btn u={u} pri label="Hemen Başlat" onPress={start} />
              <Btn u={u} label="Masadan Kalk" onPress={() => { setWait(null); say('Masadan kalktın, çipin gitmedi'); }} />
            </View>
            </>}
          </ScrollView>
        ) : null}
      </Dlg>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1d0b3a' },
  top: { flexDirection: 'row', alignItems: 'center' },
  brand: { flex: 1, minWidth: 0, overflow: 'hidden', flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center' },
  chips: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)', borderWidth: 1, borderColor: 'rgba(255,201,60,0.45)' },
  salons: { flex: 1, flexDirection: 'row', minHeight: 0 },
  salon: { flex: 1, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', alignItems: 'flex-start' },
  salonDark: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%', opacity: 0.55 },
  salonDot: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.07)' },
  bottom: { flexDirection: 'row', justifyContent: 'center' },
  sh: { flexDirection: 'row', alignItems: 'center' },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  felt: { flex: 1, backgroundColor: '#145c3c', borderColor: '#5a2e14' },
  seat: { position: 'absolute', alignItems: 'center' },
  free: { backgroundColor: '#4fe0a3', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.18)' },
  mid: { position: 'absolute', left: '22%', right: '22%', top: '30%', bottom: '30%', alignItems: 'center', justifyContent: 'center' },
  bet: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  pgArrow: { backgroundColor: RENK.koyuYazi, borderWidth: 2, borderColor: '#c99a3e', alignItems: 'center', justifyContent: 'center' },
  pgTag: { position: 'absolute', alignSelf: 'center', left: '42%', right: '42%', alignItems: 'center', backgroundColor: 'rgba(10,4,24,0.75)' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  modal: { overflow: 'visible' },
  mrow: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  dg: { alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(0,0,0,0.3)' },
  pfRow: { flexDirection: 'row', alignItems: 'center' },
  ptBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  adCnt: { flex: 1, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.3)' },
  pfCard: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.28)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  pfRow2: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  pfStat: { alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  soon: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', backgroundColor: 'rgba(255,255,255,0.06)', opacity: 0.55 },
  pfK: { color: C.muted },
  pfV: { color: C.ink, fontWeight: '800', marginRight: 10 },
});
