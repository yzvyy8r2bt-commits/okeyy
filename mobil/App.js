// Kahve Usulü 101 Okey — App Store / Play Store sürümü (Expo)
// Masa düzeni web sürümüyle birebir: tüm ölçüler u = ekran yüksekliği / 100
import { RENK } from './src/renk';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, ScrollView, useWindowDimensions, Modal, Animated, Easing, AppState, TextInput, Platform, Image, Alert, BackHandler, Linking } from 'react-native';
import { Text, yaziEn, boySigar, kutuYazi } from './src/Yazi';
import { DOKU, AMCA, SIMGE } from './src/media';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FEEL, tick, bump, warn, err, buzz } from './src/feel';
import { SOUND, sfx, setMusic, musicActive, musicInGame } from './src/sound';
import { HOWTO, RULES, TIPS } from './src/content';
import GIZLILIK from './src/gizlilik.json';
import { checkUpdate, downloadUpdate, restartNow, fmtMB, surumYazi } from './src/updater';
import { appleVar, appleJeton, appleKod } from './src/apple';
import { hataEkran, hataGonder } from './src/hata';
import { cipKutla } from './src/CipUcus';
import * as L from './src/lobby';
import LobbyScreen, { useKlavye } from './src/LobbyScreen';
import BildirForm, { aciklamaYap } from './src/BildirForm';
import OkeySec from './src/OkeySec';
import LoginScreen from './src/LoginScreen';
const LOGIN_KEY = 'okey101.login';
import { GIFT_CATS, GiftIcon, curGift, giftBlock, placeGift, loadPerm } from './src/gifts';
import { C, Btn, Toggle, Pick, cyc, Coin, Sheet, tone, SlotBox, ArrowBtn, Frame9, Skin, VSkin, KapatX, Bildirim, Simge, Nabiz, PEN, Baslik, Serit, Sekmeler, OdulHapi } from './src/ui';
import Acilis from './src/Acilis';
import { GestureHandlerRootView, Gesture, GestureDetector } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useSafeAreaInsets } from './src/guvenli';
import Rack, { rackGeom, slotAt, grupYerlestir } from './src/Rack';
import TileFace, { TileBack, EmptyTile, NUM_FONT } from './src/Tile';
const E = require('./src/engine');
const GM = require('./src/game');
const OY = require('./src/okeyYer');
const SN = require('./src/senaryo');
import * as N from './src/net';
import Bekleme from './src/Bekleme';
import { useEkranAcik, tamEkran } from './src/ekran';
import { useGeri, geriBas } from './src/geri';
import { useGeriSay, KOD_ARA } from './src/say';
import { FotoBuyuk, FotoBas } from './src/FotoBuyuk';
import { yuz, yuzEski } from './src/yuzler';
import { HazirAvatar, avatarNo } from './src/Avatar';
import { YanCevir } from './src/YanCevir';
import OnlineLobby from './src/OnlineLobby';

const G = () => GM.getG();
const sleep = ms => new Promise(r => setTimeout(r, ms));
GM.H.wait = sleep;   // masa ekranı açılmadan da botlar acele etmesin

// ---------- çevrimiçi masa: hamleler sunucuya gider, ekran sunucudan gelen görünümle yenilenir ----------
const GOLD = RENK.altin;
const NET = { on: false, masa: null, seat: 0, bet: 0, salon: 0, surum: -1, evNo: 0, deadline: 0, total: 45000, busy: false, onResult: null, onView: null, tAsk: 0, yanki: [], bekV: null, siraK: null, yenile: null, dizi: null };
// sunucudan gelen görünümü yükle; ıstakadaki dizilişini koru (yeni gelen taş boş yere oturur)
function applyView(view, surum) {
  if (surum !== undefined && surum < NET.surum) return;
  if (surum !== undefined) NET.surum = surum;
  // aynı oyunun aynı eli mi? (tekrar oyna'da yeni oyun da 1. elden başlar: tur sayısı geriye gider, kimlik aynı taşa denk gelmeyebilir)
  const g0 = G();
  const ayniEl = g0 && g0.net && g0.handNo === view.handNo && g0.epoch === view.epoch;
  // hamle geri dönerse (tur sayısı geriye gider) ıstaka, hamleden önceki dizilişiyle kalsın
  const old = ayniEl && (view.turnNo || 0) >= (g0.turnNo || 0) ? g0.players[0].slots : ayniEl && NET.dizi && NET.dizi.el === g0.handNo + ':' + g0.epoch ? NET.dizi.slots : null;
  GM.importState(view);
  const g = G(), S = g.players[0].slots;
  if (old && S) {
    const byId = new Map(S.filter(Boolean).map(t => [t.id, t]));
    // telefonda tutulan taş işaretleri (ters çevrilmiş okey vb.) yeni görünüme taşınır
    old.forEach(t => { const n = t && byId.get(t.id); if (n && n.c === t.c && n.n === t.n && !!n.fake === !!t.fake) { if ('mark' in t && n.wild) n.mark = t.mark; if (t._am) n._am = t._am; } });   // ters çevirme yalnız okeyde kalır
    const out = new Array(S.length).fill(null), used = new Set();
    old.forEach((t, k) => { if (t && byId.has(t.id)) { out[k] = byId.get(t.id); used.add(t.id); } });
    const phAt = old.findIndex(t => t && t.id === -777);   // kapalı gösterilen çekilen taşın yeri
    if (phAt >= 0 && !out[phAt]) { const nt = S.find(t => t && !used.has(t.id)); if (nt) { out[phAt] = nt; used.add(nt.id); } }
    S.forEach((t, k) => { if (t && !used.has(t.id)) { const j = out[k] ? out.findIndex(x => !x) : k; if (j >= 0) out[j] = t; used.add(t.id); } });
    g.players[0].slots = out;
  }
}
// kendi hamlemin sesi dokunur dokunmaz çalar; sunucudan dönen aynı ses ikinci kez çalınmasın diye not edilir
function kendiSesim(k) { sfx(k); bump(); NET.yanki.push({ k, t: Date.now() }); if (NET.yanki.length > 6) NET.yanki.shift(); }
function yankiMi(k) { const i = NET.yanki.findIndex(x => x.k === k && Date.now() - x.t < 8000); if (i < 0) return false; NET.yanki.splice(i, 1); return true; }
// el bitince kendi sesi çalar. Motor rekor kırılınca da 'okey' der (hemen önce 'rekor' duyurusu gelir): rekorun sesi eskisi gibi kalır
let REKOR_AN = 0;
function bitisSesi(k) {
  if (k === 'win') return 'elbitti';
  if (k !== 'okey') return k;
  const rekor = Date.now() - REKOR_AN < 1000; REKOR_AN = 0;
  return rekor ? 'okey' : 'kazandin';
}
// hamle: çevrimdışında motor hemen çalışır; çevrimiçinde sunucuya gider, sonucu NET.onResult'a gelir
function act(name, ...args) {
  if (!NET.on) {
    // eğitim: yalnız o adımda istenen hamle yapılır; yanlışta ceza yazılmaz, dayı ipucu verir (ders hiçbir hamlede takılmaz)
    const g0 = G(), eg = g0 && g0.cfg.egitim;
    if (eg) { const ad = eg.simdi, red = !ad || ad.son ? 'Bu ders bitti, düğmeye basıp devam et.' : ad.izin ? ad.izin(g0, name, args) : null; if (red) return { ok: false, msg: red }; }
    return GM[name](...args);
  }
  if (NET.busy) return null;
  const g = G(); if (!g) return null;
  NET.busy = true;
  const raf = g.players[0].slots.map(t => (t ? t.id : null));
  NET.dizi = { el: g.handNo + ':' + g.epoch, slots: g.players[0].slots.slice() };
  // desteden çekme: taş sunucudan gelene kadar ıstakada kapalı bir taş görünür (hangi taş olduğu sonra açılır)
  if (name === 'hDraw' && args[0] === 'deck' && g.phase === 'draw' && g.turn === 0 && g.deck.length) {
    const S = g.players[0].slots, ph = { id: -777, c: 0, n: 0, fake: false, wild: false, hidden: true };
    let at = NET.drop && !S[NET.drop.to] ? NET.drop.to : -1;
    if (at < 0) { let last = -1; S.forEach((t, k) => { if (t) last = k; }); for (const k of [last + 2, last + 1]) if (at < 0 && k >= 0 && k < S.length && !S[k]) at = k; if (at < 0) at = S.findIndex(x => !x); }
    if (at >= 0) { S[at] = ph; g.phase = 'discard'; g.deck.pop(); NET.drop = null; kendiSesim('draw'); NET.onView && NET.onView(); }
  }
  // taş atma ve yandan alma ekranda hemen görünsün (sunucu cevabı gelince kesin hali yüklenir)
  if ((name === 'hDiscard' && GM.handOf(g.players[0]).length > 1 && !g.players[0].pend) || (name === 'hDraw' && args[0] === 'side')) {
    const keep = Object.assign({}, GM.H);
    for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'handEnd', 'gameEnd', 'handStart', 'discarded', 'ev', 'turn']) GM.H[k] = () => {};
    let oldu = false;
    try { const snap = GM.exportState(); const r0 = GM[name](...args); if (!r0 || r0.ok === false) GM.importState(snap); else oldu = true; } catch (x) { /* sunucu karar verir */ }
    Object.assign(GM.H, keep);
    if (oldu) kendiSesim(name === 'hDiscard' ? 'discard' : 'draw');
    NET.onView && NET.onView();
  }
  N.move(NET.masa, name, args, raf).then(res => {
    NET.busy = false;
    if (res && res.ok && res.gorunum) { applyView(res.gorunum, res.surum); NET.onView && NET.onView(); }
    else if (!(res && res.ok)) NET.surum = -1;   // hamle olmadı ya da cevap gelmedi: ekrandaki geçici hali (kapalı taş vb.) sunucudaki gerçek hale döndür
    if (!(res && res.ok && res.r && res.r.ok !== false)) NET.yanki = [];
    // hamle sürerken canlı hattan gelen daha yeni görünüm beklemişse şimdi yükle
    const bv = NET.bekV; NET.bekV = null; if (bv && bv.surum > NET.surum && NET.takeView) NET.takeView(bv);
    if (res && res.belirsiz) { NET.drop = null; NET.yenile && NET.yenile(); return; }   // bağlantı koptu, hamle yapılmış da olabilir: hata gösterme, ekranı sunucudan tazele
    NET.onResult && NET.onResult(res && res.ok ? res.r : { ok: false, msg: (res && res.msg) || 'Sunucuya ulaşılamadı.' }, name, args, res);
    bekleyenCek();
  });
  return null;
}
// sıra bana gelince bekleyen "desteden çek" dokunuşunu uygula (en fazla 3 sn önceki dokunuş)
function bekleyenCek() {
  const g = G();
  if (!NET.on || !NET.cekIstek || NET.busy || !g || g.turn !== 0 || g.phase !== 'draw') return;
  const eski = Date.now() - NET.cekIstek > 3000; NET.cekIstek = 0;
  if (!eski) act('hDraw', 'deck');
}
const AV = ['#f29a32', '#c4366f', '#2389bd', '#2fa864'];   // koltuk renkleri: masadaki perler de bu renkle işaretlenir
const fmt = n => (n < 0 ? '−' + Math.abs(n) : String(n));

// ---------- ayarlar (cihazda saklanır) ----------
const PEN_DEFS = [
  ['gosterge', 'Gösterge', 'Göstergenin eşi elinde olan elin başında söyleyip çiftte joker gibi kullanır'],
  ['rekor', 'Rekorlu', '151+ seri ya da 7 çift −101, 161+ ya da 8+ çift −202 ödül'],
  ['okeyCal', 'Okey çalma', 'Perdeki okeyi çalınan oyuncuya 101 ceza'],
  ['yanAc', 'Yandan taş alıp açma', 'Yandan alınan taşla açılırsa taşı atana taş×10 (çift açarsa ×20) ceza'],
  ['herTas', 'Her taş ceza', 'Elini açtıktan sonra yandan alıp per veya çift indirdiğin taşın sahibine taş×10 (çift açmışsan ×20) ceza'],
];
const DEF_SET = { sound: true, vibrate: true, music: true, muzikV: 1, hands: 4, team: false, mode: 'katlamali', hard: false, pen: {}, qp: { hands: 'any', team: 'any', hard: 'any', mode: 'any', pen: {} } };
const SET_KEY = 'okey101.settings';
const gameCfg = st => ({ hands: st.hands, team: st.team, mode: st.mode, hard: st.hard, pen: { ...st.pen }, speed: 'normal' });

// ---------- tur süresi: 45 sn, üst üste 2 kez dolarsa 5 sn; son 5 saniyede her saniye titreşim ----------
const TURN_SEC = 45, SLOW_SEC = 5;
const CLK = { cKey: null, cEnd: 0, bKey: null, bEnd: 0, tOut: 0, paused: false, last: 0, busy: false };
const turnSec = () => (CLK.tOut >= 2 ? SLOW_SEC : TURN_SEC);
function clockKey() {
  const g = G();
  return g && g.turn === 0 && (g.phase === 'draw' || g.phase === 'discard') ? g.handNo + ':' + g.turnNo + ':' + (g.clk || 0) : null;
}
// sırası gelenin kalan süresi (sn ve oran); bot ise bot süresi
function clockState(who) {
  const g = G(); if (!g || g.phase === 'over' || g.cfg.egitim) return null;   // eğitimde süre yok
  const now = Date.now();
  if (NET.on) {
    if (!NET.deadline || (who === 'me') !== (g.turn === 0)) return null;
    // sunucu botu birkaç saniyede oynar (kısa süre): saat 0:02'den başlamasın, normal tur süresi gibi görünsün
    // bot adım adım oynar (çek, düşün, aç, at); her adımda sunucu süresi değişir: bot için tur boyunca tek, akıcı bir saat gösterilir
    if (g.turn !== 0 && g.players[g.turn] && g.players[g.turn].sunucuBot) {
      const key = 'n' + g.handNo + ':' + g.turnNo;
      if (key !== CLK.bKey) { CLK.bKey = key; CLK.bEnd = now + TURN_SEC * 1000; }
      const bl = Math.max(0, CLK.bEnd - now);
      return { s: Math.ceil(bl / 1000), p: Math.min(1, bl / (TURN_SEC * 1000)), left: bl };
    }
    const left = Math.max(0, NET.deadline - now);
    return { s: Math.ceil(left / 1000), p: Math.min(1, left / NET.total), left };
  }
  if (who === 'me') {
    const key = clockKey(); if (!key) return null;
    if (key !== CLK.cKey) { CLK.cKey = key; CLK.cEnd = now + turnSec() * 1000; }
    const left = Math.max(0, CLK.cEnd - now);
    return { s: Math.ceil(left / 1000), p: Math.min(1, left / (turnSec() * 1000)), left };
  }
  if (g.turn === 0) return null;
  const key = g.handNo + ':' + g.turnNo;
  if (key !== CLK.bKey) { CLK.bKey = key; CLK.bEnd = now + TURN_SEC * 1000; }
  const left = Math.max(0, CLK.bEnd - now);
  return { s: Math.ceil(left / 1000), p: Math.min(1, left / (TURN_SEC * 1000)), left };
}
// süre dolunca: desteden çek, okey ve işlek olmayan bir taş at (web'deki autoPlay)
function autoPlay(say) {
  const g = G(), P = g.players[0];
  CLK.busy = true;
  try {
    if (g.phase === 'discard' && P.sideTile && !P.sideUsed) GM.hReturnSide();
    if (g.phase === 'draw') { const r = GM.hDraw('deck'); if (!r || !r.ok) return; }
    if (g.phase === 'discard' && g.turn === 0) {
      const tiles = P.slots.filter(Boolean);
      const score = t => (t.wild ? 1000 : 0) + (g.table.length && E.isWrongDiscard(t, g.table) ? 500 : 0) + (t.id === g.freshId ? -50 : 0) - t.n;
      for (const t of tiles.slice().sort((a, b) => score(a) - score(b))) { const r = GM.hDiscard(t.id); if (r && r.ok) break; }
    }
    CLK.tOut += 1;
    say(CLK.tOut >= 2 ? 'Süren üst üste ' + CLK.tOut + ' kez doldu: artık her turda ' + SLOW_SEC + ' saniyen var. Kendin oynayınca süren ' + TURN_SEC + ' saniyeye döner.' : 'Süren doldu: senin yerine taş çekilip atıldı.', 'bad');
  } finally { CLK.busy = false; CLK.cKey = null; }
}
// saat çipi: kendi zamanlayıcısıyla yenilenir, masayı yeniden çizdirmez
// sırası gelen oyuncunun plakası süre çubuğu gibi dolar ve süre azaldıkça boşalır (yeşil → sarı → kırmızı)
function TimeFill({ u, who, vertical, r }) {
  const [p, setP] = useState(() => { const c = clockState(who); return c ? c.p : 0; });
  useEffect(() => {
    const id = setInterval(() => { const c = clockState(who); setP(c ? c.p : 0); }, 120);
    return () => clearInterval(id);
  }, [who]);
  if (!p) return null;
  const col = p > 0.5 ? '#2fbf5b' : p > 0.25 ? '#f2b705' : '#e5402a';
  const size = (p * 100) + '%';
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: r, overflow: 'hidden' }}>
      <View style={[{ position: 'absolute', backgroundColor: col, opacity: 0.55 }, vertical ? { left: 0, right: 0, bottom: 0, height: size } : { top: 0, bottom: 0, left: 0, width: size }]} />
      <View style={[{ position: 'absolute', backgroundColor: RENK.beyaz, opacity: 0.35 }, vertical ? { left: 0, right: 0, bottom: size, height: 0.35 * u, marginBottom: -0.35 * u } : { top: 0, bottom: 0, left: size, width: 0.35 * u, marginLeft: -0.35 * u }]} />
    </View>
  );
}
function ClockPill({ u, who, style }) {
  const [st, setSt] = useState(() => clockState(who));
  useEffect(() => {
    const id = setInterval(() => {
      const n = clockState(who);
      setSt(o => {
        if (o && n && o.s === n.s) return o;
        if (who === 'me' && n && (NET.on || !CLK.paused)) {   // 10 ve 5: titreşim + ses; 4-3-2-1: sadece titreşim (çevrimiçinde pencere açıkken de süre işler)
          if (n.s === 10 || n.s === 5) { buzz(); sfx('sure'); } else if (n.s >= 1 && n.s <= 4) buzz();
        }
        return n;
      });
    }, 250);
    return () => clearInterval(id);
  }, [who]);
  if (!st) return null;
  const warnOn = st.s <= 10;
  return (
    <View style={[{ minWidth: 9.6 * u, borderRadius: 1.3 * u, overflow: 'hidden', borderWidth: 1, borderColor: warnOn ? RENK.pembe : '#9ff0c0', backgroundColor: warnOn ? 'rgba(160,20,10,0.55)' : 'rgba(10,90,45,0.55)' }, style]}>
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: (st.p * 100) + '%', backgroundColor: warnOn ? '#e5402a' : '#2fa864' }} />
      <Text allowFontScaling={false} style={{ textAlign: 'center', fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.4 * u, color: RENK.beyaz, textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 2, paddingVertical: 0.5 * u, paddingHorizontal: 1.3 * u }}>0:{String(st.s).padStart(2, '0')}</Text>
    </View>
  );
}

// üst şeritteki düğmeler: görünüşü aynı, parmakla tutulan alanı büyük
const UST_DOKUN = { top: 14, bottom: 10, left: 2, right: 2 };
// ---------- küçük parçalar ----------
// oyun süresi ödülü: oynarken sıradaki ödül ve kalan süre görünür (kendi kendine her saniye yenilenir)
// süre ödülü dolunca çıkan, nabız gibi atan "Ödülü Al" düğmesi
function PtAl({ u, gl, onClaim }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 1, duration: 500, useNativeDriver: true }), Animated.timing(a, { toValue: 0, duration: 500, useNativeDriver: true })])); l.start(); return () => l.stop(); }, []);
  return (
    <Animated.View style={{ flexShrink: 1, minWidth: 0, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }}>
      <Pressable onPress={onClaim} hitSlop={8} style={({ pressed }) => ({ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 0.6 * u, paddingHorizontal: 1.4 * u, paddingVertical: 0.5 * u, borderRadius: 1.4 * u, backgroundColor: pressed ? '#d98a00' : RENK.turuncu, borderWidth: 1.5, borderColor: '#fff0b0' })}>
        <Coin s={2.4 * u} />
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ flexShrink: 1, color: RENK.koyuYazi, fontWeight: '900', fontSize: 2.4 * u }}>Ödülü Al · +{L.chipShort(gl[1])}</Text>
      </Pressable>
    </Animated.View>
  );
}
function PtPill({ u, onPress, onClaim }) {
  const [, setT] = useState(0);
  useEffect(() => { const id = setInterval(() => setT(t => t + 1), 1000); return () => clearInterval(id); }, []);
  const p = L.ptState(), gl = L.PT_GOALS[p.got];
  if (!gl) return null;
  if (L.ptReady()) return <PtAl u={u} gl={gl} onClaim={onClaim} />;
  const left = Math.max(0, Math.ceil(gl[0] - p.sec)), pct = Math.min(100, (p.sec * 100) / gl[0]);
  const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), sc = left % 60;
  const lt = (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sc).padStart(2, '0');   // 10:28:15 / 28:15
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 0.6 * u, paddingHorizontal: 0.9 * u, paddingVertical: 0.35 * u, borderRadius: 1.2 * u, backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(126,240,181,0.35)' }}>
      <Simge src={SIMGE.saat} s={3 * u} />
      <View style={{ width: 9 * u, height: 0.8 * u, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
        <View style={{ width: pct + '%', height: '100%', backgroundColor: C.good }} />
      </View>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ color: RENK.yesil, fontWeight: '800', fontSize: 2 * u }}>+{L.chipShort(gl[1])} · {lt}</Text>
    </Pressable>
  );
}
// online süre ödülü: süreyi sunucu sayar (dakikada bir); arada telefon saniye saniye ilerletir
function NetPtPill({ u, onPress, onDone }) {
  const [d, setD] = useState(null), base = useRef(0);
  const yenile = useCallback(() => { N.me().then(p => { if (p) L.benimYaz(p); if (p && p.oyun_sure != null) { base.current = Date.now(); NET.pt = { sec: p.oyun_sure, got: p.pt_got || 0, t: Date.now() }; setD({ sure: p.oyun_sure, got: p.pt_got || 0 }); } }); }, []);
  const [, setT] = useState(0);
  useEffect(() => { yenile(); const a = setInterval(yenile, 30000), b = setInterval(() => setT(t => t + 1), 1000); return () => { clearInterval(a); clearInterval(b); }; }, []);
  if (!d) return null;
  const gl = L.PT_GOALS[d.got];
  if (!gl) return null;
  const sec = Math.min(gl[0], d.sure + (Date.now() - base.current) / 1000);
  if (d.sure >= gl[0]) return <PtAl u={u} gl={gl} onClaim={async () => {
    const r = await N.sureOdul();
    if (r.ok) { NET.chips = r.cip; sfx('win'); buzz(); onDone('Süre ödülü alındı: +' + L.chipFmt(r.odul) + ' çip', 'sonuc'); } else onDone(r.msg, 'bad');
    yenile();
  }} />;
  const left = Math.max(0, Math.ceil(gl[0] - sec)), pct = Math.min(100, (sec * 100) / gl[0]);
  const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), sc = left % 60;
  const lt = (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sc).padStart(2, '0');   // 10:28:15 / 28:15
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 0.6 * u, paddingHorizontal: 0.9 * u, paddingVertical: 0.35 * u, borderRadius: 1.2 * u, backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(126,240,181,0.35)' }}>
      <Simge src={SIMGE.saat} s={3 * u} />
      <View style={{ width: 9 * u, height: 0.8 * u, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
        <View style={{ width: pct + '%', height: '100%', backgroundColor: C.good }} />
      </View>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ color: RENK.yesil, fontWeight: '800', fontSize: 2 * u }}>+{L.chipShort(gl[1])} · {lt}</Text>
    </Pressable>
  );
}
// el sonu açıklamalarından sadece rakamlar: "El açamadı 202" → 202, "Yandan taşı açıldı (1×20) +20" → +20
function numNotes(notes) {
  const parts = notes.map(n => n.replace(/\([^)]*\)/g, '').split(/\s+/).filter(w => /\d/.test(w)).join(' ')).filter(Boolean);
  // aynı ceza üst üste geldiyse tek tek yazmak yerine "+101 ×7" (satır taşmasın)
  const out = [];
  for (const p of parts) { const l = out[out.length - 1]; if (l && l.v === p) l.n++; else out.push({ v: p, n: 1 }); }
  return out.map(x => x.n > 1 ? x.v + ' ×' + x.n : x.v).join('   ');
}
// ---------- sohbet ----------
const QUICK = ['Selamlar', 'Bol şanslar!', 'Tebrikler!', 'Teşekkürler', 'Seri lütfen!', 'El nasıl?', 'Hadi oyna!', 'İyi oyunlar'];
// oyuncunun yanında birkaç saniye duran konuşma balonu
// sohbet balonu: oyuncunun kendi kutusunun içinde çıkar, masadaki taşları kapatmaz.
// Uzun yazı kesilmez, kutuya sığana kadar küçülür (harf genişlikleri AlfaSlabOne'dan, em)
const harfEn = yaziEn;
function balonBoy(text, w, h, enb) {   // w × h: yazının durabileceği alan (u)
  const kel = String(text).split(/\s+/).filter(Boolean).map(k => [...k].reduce((t, c) => t + harfEn(c), 0));
  for (let f = enb; f > 1.3; f -= 0.1) {
    let satir = 1, x = 0, sigar = true;
    for (const e of kel) {
      const g = e * f;
      if (g > w) { sigar = false; break; }
      if (x && x + 0.32 * f + g > w) { satir++; x = g; } else x += (x ? 0.32 * f : 0) + g;
    }
    if (sigar && satir * 1.37 * f <= h) return f;
  }
  return 1.3;
}
function ChatBubble({ u, text, kutu, w, h, dar }) {   // dar: yan oyuncunun dar kutusu
  if (!text) return null;
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', zIndex: 40, elevation: 10 }, kutu]}>
      <View style={{ maxWidth: (w + (dar ? 2.5 : 3.9)) * u, paddingHorizontal: (dar ? 0.9 : 1.6) * u, paddingVertical: 0.3 * u, borderRadius: 1.8 * u, backgroundColor: RENK.balon, borderWidth: 0.35 * u, borderColor: RENK.cerceve,
        shadowColor: RENK.siyah, shadowOpacity: 0.4, shadowRadius: u, shadowOffset: { width: 0, height: 0.4 * u }, elevation: 10 }}>
        <Text ufak allowFontScaling={false} style={{ color: RENK.koyuYazi, fontWeight: '800', fontSize: balonBoy(text, w, h, dar ? 2.3 : 2.5) * u, textAlign: 'center' }}>{text}</Text>
      </View>
    </View>
  );
}
function ChatPanel({ u, ins, msgs, names, onSend, onClose }) {
  useGeri(true, onClose);
  const [txt, setTxt] = useState('');
  const sv = useRef(null);
  const send = (t) => { const v = (t || '').trim(); if (!v) return; onSend(v.slice(0, 80)); setTxt(''); };
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 60, flexDirection: 'row' }]}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose} />
      <View style={{ width: '56%', backgroundColor: '#2a1107', overflow: 'hidden',
        paddingTop: Math.max(Platform.OS === 'ios' ? ins.top : 0, 1.6 * u), paddingBottom: Math.max(ins.bottom, 1.6 * u), paddingLeft: 3.6 * u, paddingRight: Math.max(ins.right, 1.6 * u) }}>
        {/* öteki pencerelerin ahşabı ve altın kenarı */}
        <Image source={DOKU.panel.c} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width: '130%', height: '130%' }} />
        <Image source={DOKU.panel.l} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: 5.5 * u, height: '100%' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: u, marginBottom: u }}>
          <View style={{ width: 7.4 * u }} />
          <Baslik u={u} style={{ flex: 1, marginBottom: 0, marginHorizontal: 0 }}>Sohbet</Baslik>
          <Pressable onPress={onClose} hitSlop={10} style={({ pressed }) => ({ width: 7.4 * u, height: 7.4 * u, transform: [{ scale: pressed ? 0.92 : 1 }] })}><Image source={DOKU.kapat} resizeMode="contain" style={{ width: '100%', height: '100%' }} /></Pressable>
        </View>
        {/* yazma alanı üstte: klavye açılınca görünür kalsın */}
        <View style={{ flexDirection: 'row', gap: u, marginBottom: u }}>
          <TextInput value={txt} onChangeText={setTxt} placeholder="Yazmak için dokun..." placeholderTextColor="rgba(255,255,255,0.45)" maxLength={80}
            returnKeyType="send" onSubmitEditing={() => send(txt)} allowFontScaling={false}
            style={{ flex: 1, minHeight: 6.4 * u, borderRadius: 1.4 * u, paddingHorizontal: 1.6 * u, backgroundColor: 'rgba(255,255,255,0.1)', color: RENK.beyaz, fontSize: 3.2 * u, fontWeight: '700', ...kutuYazi() }} />
          <Btn u={u} pri label="Gönder" onPress={() => send(txt)} style={{ paddingHorizontal: 2.2 * u }} />
        </View>
        <View style={{ flex: 1, flexDirection: 'row', gap: 1.2 * u }}>
          <ScrollView ref={sv} style={{ flex: 1, borderRadius: 1.4 * u, backgroundColor: 'rgba(0,0,0,0.3)' }} contentContainerStyle={{ padding: 1.4 * u, gap: 1 * u }}
            onContentSizeChange={() => sv.current && sv.current.scrollToEnd({ animated: true })}>
            {msgs.length ? msgs.map((m, k) => (
              <Text key={k} allowFontScaling={false} style={{ color: RENK.krem, fontSize: 3.4 * u }}>
                <Text style={{ color: m.i === 0 ? C.amber : '#9ff0c0', fontWeight: '800' }}>{names[m.i]}: </Text>{m.t}
              </Text>
            )) : <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.8 * u }}>Henüz mesaj yok. Sağdaki hızlı mesajlardan birine dokun ya da yaz.</Text>}
          </ScrollView>
          <ScrollView style={{ width: 26 * u, flexGrow: 0 }} contentContainerStyle={{ gap: 0.9 * u }}>
            {QUICK.map(q => (
              <Pressable key={q} onPress={() => send(q)} style={({ pressed }) => [{ minHeight: 7.6 * u, borderRadius: 1.6 * u, alignItems: 'center', justifyContent: 'center', paddingHorizontal: u,
                }, pressed && { opacity: 0.75 }]}>
                <Skin src={DOKU.btn.ahsap} />
                <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ color: RENK.krem, fontWeight: '800', fontSize: 3.4 * u }}>{q}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}
// Türkçe ilgi eki: Mehmet'in, Ayşe'nin, Hasan'ın, Şükrü'nün, Kemal'in
function genName(n) {
  const low = n.toLocaleLowerCase('tr-TR');
  const v = (low.match(/[aeıioöuü]/g) || ['e']).pop();
  const map = { a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' };
  let h = map[v]; if (/(al|el)$/.test(low) && (v === 'a')) h = 'i';
  const endsV = 'aeıioöuü'.includes(low.slice(-1));
  return n + "'" + (endsV ? 'n' : '') + h + 'n';
}
// Türkçe bulunma eki: Mehmet'te, Ayşe'de, Hasan'da, Kemal'de
function locName(n) {
  const v = (n.toLocaleLowerCase('tr-TR').match(/[aeıioöuü]/g) || ['e']).pop();
  const back = 'aıou'.includes(v) && !/(al|el)$/i.test(n);   // Kemal'de, Celal'de, Cemal'de (istisna)
  const hard = 'fstkçşhp'.includes(n.slice(-1).toLocaleLowerCase('tr-TR'));
  return n + "'" + (hard ? 't' : 'd') + (back ? 'a' : 'e');
}
// masanın ortasında kısa, büyük duyuru (ör. Gösterge Mehmet'te)
// masadan oyuncu bildirme penceresi (klavye açılınca pencere yukarı çıkar, yalnız kutu ve düğmeler kalır)
const BildirMasaBtn = ({ u, label, pri, ana, dis, onPress }) => <Btn u={u} sm label={label} pri={!!(pri || ana)} style={[{ minWidth: 22 * u }, dis && { opacity: 0.5 }]} onPress={onPress} />;
function BildirMasa({ u, ad, kapat, gonder }) {
  const kh = useKlavye();
  return (
    <View style={[styles.modalBg, kh ? { justifyContent: 'flex-start', paddingTop: 0.8 * u } : null]}>
      <View style={[styles.modal, { width: '78%', ...PEN(u, kh ? 2 : 3.2) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
        <KapatX u={u} onPress={kapat} />
        <Baslik u={u}>{ad + ' oyuncusunu bildir'}</Baslik>
        <BildirForm u={u} dar={!!kh} aciklama="Sebebi seç. Bildirimin ekibimiz tarafından incelenir."
          sebepler={['Hile yapıyor', 'Küfür / hakaret', 'Kasten oyunu uzatıyor', 'Uygunsuz isim', 'Diğer']} Dugme={BildirMasaBtn} onVazgec={kapat} onGonder={gonder} />
      </View>
    </View>
  );
}
function BigFlash({ u, msg }) {   // msg.short: 1 saniyede gelip gider
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!msg) return;
    a.setValue(0);
    Animated.sequence([
      msg.short ? Animated.timing(a, { toValue: 1, duration: 150, useNativeDriver: true }) : Animated.spring(a, { toValue: 1, friction: 6, tension: 180, useNativeDriver: true }),
      Animated.delay(msg.hold || (msg.short ? 650 : 900)),
      Animated.timing(a, { toValue: 0, duration: msg.short ? 200 : 220, useNativeDriver: true }),
    ]).start();
  }, [msg]);
  if (!msg) return null;
  if (msg.seri) return (   // seri perler masasının tamamını kaplar
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 60, opacity: a, alignItems: 'center', justifyContent: 'center', padding: 3 * u,
      borderRadius: 2.4 * u, backgroundColor: 'rgba(40,17,6,0.985)', borderWidth: 0.6 * u, borderColor: C.amber }}>
      <Text allowFontScaling={false} style={{ color: C.amber, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 7.4 * u, letterSpacing: 0.2 * u, textAlign: 'center' }}>{msg.t}</Text>
      {msg.sub ? <Text allowFontScaling={false} style={{ color: C.ink, fontWeight: '800', fontSize: 4.4 * u, textAlign: 'center', marginTop: 2 * u }}>{msg.sub}</Text> : null}
    </Animated.View>
  );
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 11.5 * u, alignItems: 'center', zIndex: 50 }}>
      <Animated.View style={{ opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
        paddingHorizontal: 5 * u, paddingVertical: 2.2 * u, borderRadius: 3 * u, backgroundColor: 'rgba(40,17,6,0.97)', borderWidth: 0.5 * u, borderColor: C.amber,
        shadowColor: RENK.turuncu, shadowOpacity: 0.6, shadowRadius: 3 * u, shadowOffset: { width: 0, height: 0 }, elevation: 12 }}>
        <Text allowFontScaling={false} style={{ color: C.amber, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 7.5 * u, letterSpacing: 0.2 * u, textAlign: 'center' }}>{msg.t}</Text>
        {msg.sub ? <Text allowFontScaling={false} style={{ color: C.ink, fontWeight: '800', fontSize: 3.6 * u, textAlign: 'center', marginTop: 0.6 * u }}>{msg.sub}</Text> : null}
      </Animated.View>
    </View>
  );
}
// kahvehane yazboz kâğıdı: tekli 4 sütun, eşli 2 sütun; kurşun kalemle yazılmış gibi
const YZ = {   // kâğıttaki çizgilerin yerleri (kâğıt genişliği/yüksekliği oranı)
  tek: { r: 924 / 642, cols: [0.097, 0.318, 0.528, 0.741, 0.975], head: 0.146 },
  esli: { r: 920 / 632, cols: [0.097, 0.522, 0.975], head: 0.141 },
};
function YazbozKagit({ u, g, cols, name, onClose }) {
  const win = useWindowDimensions();
  const esli = cols.length === 2, Z = esli ? YZ.esli : YZ.tek;
  const ph = win.height * 0.92, pw = ph * (esli ? 0.8 : 0.88);   // sütunlar isim sığacak kadar geniş
  const top = ph * (Z.head + 0.012), bot = ph * 0.955;
  const rows = g.hands.length + 1, rh = Math.min(ph * 0.062, (bot - top) / Math.max(rows, 6));
  const fs = rh * 0.56, ink = '#2b3040', red = '#b3261e';
  const colX = k => pw * Z.cols[k], colW = k => pw * (Z.cols[k + 1] - Z.cols[k]);
  const yaz = { fontStyle: 'italic', fontWeight: '800' };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable onPress={() => {}} style={{ width: pw, height: ph }}>
        <Image source={esli ? DOKU.yazboz.esli : DOKU.yazboz.tek} resizeMode="stretch" style={{ position: 'absolute', width: pw, height: ph }} />
        <KapatX u={u} onPress={onClose} />
        <Text allowFontScaling={false} style={[yaz, { position: 'absolute', top: ph * 0.045, left: 0, right: 0, textAlign: 'center', color: '#1f3b8a', fontSize: ph * 0.03, letterSpacing: ph * 0.004 }]}>YAZBOZ</Text>
        {cols.map((c, k) => (
          <View key={k} style={{ position: 'absolute', left: colX(k) + 0.6 * u, width: colW(k) - 1.2 * u, top: ph * (Z.head - 0.056), height: ph * 0.052, justifyContent: 'center' }}>
            <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[yaz, { textAlign: 'center', color: ink, fontSize: ph * 0.029 }]}>{c.map(name).join(' & ')}</Text>
          </View>
        ))}
        {g.hands.map((h, r) => (
          <View key={r} style={{ position: 'absolute', top: top + r * rh, left: 0, width: pw, height: rh }}>
            <Text allowFontScaling={false} style={[yaz, { position: 'absolute', left: pw * 0.018, width: colX(0) - pw * 0.018, textAlign: 'center', color: '#6b7088', fontSize: fs * 0.8, lineHeight: rh }]}>{r + 1}</Text>
            {cols.map((c, k) => (
              <Text key={k} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[yaz, { position: 'absolute', left: colX(k), width: colW(k) - 1.4 * u - (k === cols.length - 1 ? pw * 0.014 : 0), textAlign: 'right', color: c.includes(h.winner) ? red : ink, fontSize: fs, lineHeight: rh }]}>{fmt(c.reduce((a, i) => a + h.per[i].total, 0))}</Text>
            ))}
          </View>
        ))}
        {/* toplam: kurşun kalemle çekilmiş çizginin altında */}
        <View style={{ position: 'absolute', top: top + g.hands.length * rh + rh * 0.12, left: colX(0) + 0.6 * u, width: pw * (Z.cols[cols.length] - Z.cols[0] - 0.014) - 1.2 * u, height: 0.35 * u, borderRadius: 1, backgroundColor: 'rgba(43,48,64,0.75)' }} />
        <View style={{ position: 'absolute', top: top + g.hands.length * rh + rh * 0.2, left: 0, width: pw, height: rh * 1.1 }}>
          <Text allowFontScaling={false} style={[yaz, { position: 'absolute', left: pw * 0.018, width: colX(0) - pw * 0.018, textAlign: 'center', color: ink, fontSize: fs * 0.62, lineHeight: rh * 1.1 }]}>Top.</Text>
          {cols.map((c, k) => (
            <Text key={k} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[yaz, { position: 'absolute', left: colX(k), width: colW(k) - 1.4 * u - (k === cols.length - 1 ? pw * 0.014 : 0), textAlign: 'right', color: ink, fontWeight: '900', fontSize: fs * 1.15, lineHeight: rh * 1.1, textDecorationLine: 'underline' }]}>{fmt(c.reduce((a, i) => a + g.totals[i], 0))}</Text>
          ))}
        </View>
      </Pressable>
      <View style={{ marginLeft: 2 * u, alignItems: 'center', gap: 2 * u }}>
        <Image source={DOKU.yazboz.kalem} resizeMode="contain" style={{ width: ph * 0.06, height: ph * 0.54, transform: [{ rotate: '8deg' }] }} />
        <SonBtn u={u} label="Kapat" onPress={onClose} />
      </View>
    </View>
  );
}
// aynı cezadan birden çok yendiyse tek satırda toplanır ("Her taş ×3")
const EK_AD = { 'Gösterge ödülü': 'Gösterge', 'Rekor ödülü': 'Rekor', 'Her taş ceza': 'Her taş', 'Yandan taşı açıldı': 'Yandan', 'Yanlışa atma': 'Yanlış atma', 'Okeyi çalındı': 'Okey çalındı', 'Yanlış el açma': 'Yanlış açma', 'Okey attı': 'Okey attı' };
function ekGrupla(list) {
  const out = [];
  for (const e of list) {
    const ad = EK_AD[e.label.replace(/\s*\(.*$/, '')] || e.label.replace(/\s*\(.*$/, '');
    const o = out.find(x => x.ad === ad);
    if (o) { o.amt += e.amt; o.n++; } else out.push({ ad, amt: e.amt, n: 1 });
  }
  return out;
}
// ---------- EL SONU ----------
// Herkese bir kart (eşlide iki takım kartı), az puandan çoğa dizilir. Kartta büyük sayı bu elin puanı, altındaki küçük sayı genel toplam (ilk elde ikisi aynı olduğu için yalnız büyük sayı).
// Bitirende taç, ceza yiyende kırmızı mühür, ödül alanda altın halka durur; geri kalan ayrıntı karta dokununca açılır.
const ES_RENK = { iyi: RENK.yesil, kotu: '#ff9b8a', duz: RENK.beyaz };
function esEtiket(rec, i) {   // resmin altındaki tek kelime: neden bu puanı aldı
  const r = rec.per[i];
  if (!rec.draw && rec.winner === i) {
    const wm = (rec.mult || 1) * (rec.cift ? 2 : 1), p = [rec.cift && 'ÇİFT', /okey/.test(rec.kind || '') && 'OKEYLE', /elden/.test(rec.kind || '') && 'ELDEN'].filter(Boolean);
    return (p.length > 1 ? p.join(' ') : p.concat('BİTİRDİ').join(' ')) + (wm > 1 ? ' ×' + wm : '');
  }
  if ((r.notes[0] || '').startsWith('El açamadı')) return 'AÇAMADI';
  return r.notes.some(n => n.startsWith('Elde okey')) ? 'OKEY ELDE KALDI' : null;
}
function esKalem(r) {   // ayrıntı satırları: [yazı, değer, renk]
  const ps = r.pens || [], out = [];
  for (const n of r.notes.slice(0, r.notes.length - ps.length)) {
    const x = (n.match(/×(\d+)$/) || [])[1], v = (n.match(/(\d+)$/) || [])[1];
    if (n.startsWith('Bitirdi')) out.push(['Bitirdi' + (x ? ' ×' + x : ''), fmt(r.base), 'iyi']);
    else if (n.startsWith('El açamadı')) out.push(['Açamadı' + (x ? ' ×' + x : ''), fmt(r.base), 'duz']);
    else if (n.startsWith('Eşi bitirdi')) out.push(['Eşi bitirdi', '0', 'iyi']);
    else if (n.startsWith('Kalan taş')) out.push(['Kalan taş', v || '0', 'duz']);
    else if (n.startsWith('Elde okey')) out.push(['Elde kalan okey', '+' + v, 'kotu']);
    else if (n.startsWith('Çiftte yüzü')) out.push(['Çiftte yüzü geçti', '+' + v, 'kotu']);
    else if (x) out.push([n.startsWith('Çift') ? 'Çift açtı' : 'Katlandı', '×' + x, 'kotu']);
    else out.push([n, '', 'duz']);
  }
  for (const e of ekGrupla(ps)) out.push([e.ad + (e.n > 1 ? ' ×' + e.n : ''), e.amt > 0 ? '+' + e.amt : fmt(e.amt), e.amt > 0 ? 'kotu' : 'iyi']);
  return out;
}
// eski toplamdan yeni toplama akan sayı
function SayiAk({ from, to, style }) {
  const [v, setV] = useState(from);
  useEffect(() => {
    if (from === to) { setV(to); return undefined; }
    const t0 = Date.now() + 350;
    const id = setInterval(() => { const t = Math.min(1, Math.max(0, (Date.now() - t0) / 700)); setV(Math.round(from + (to - from) * (1 - (1 - t) * (1 - t)))); if (t >= 1) clearInterval(id); }, 33);
    return () => clearInterval(id);
  }, [from, to]);
  return <Text allowFontScaling={false} numberOfLines={1} style={style}>{fmt(v)}</Text>;
}
// kartın köşesine basılan mühür: ceza kırmızı mum, ödül altın halka
function EsMuhur({ u, v, s, style }) {
  const a = useRef(new Animated.Value(0)).current, ceza = v > 0, t = (ceza ? '+' : '−') + Math.abs(v);
  useEffect(() => { Animated.sequence([Animated.delay(ceza ? 950 : 800), Animated.timing(a, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true })]).start(); }, []);
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: s * u, height: s * u, alignItems: 'center', justifyContent: 'center', zIndex: 6, opacity: a.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ rotate: ceza ? '8deg' : '-8deg' }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [2.3, 1] }) }] }, style]}>
      <View style={{ position: 'absolute', left: s * 0.15 * u, right: s * 0.15 * u, top: s * 0.15 * u, bottom: s * 0.15 * u, borderRadius: s * u, backgroundColor: ceza ? '#5a0a08' : '#0f3d22' }} />
      <Image source={ceza ? DOKU.duyuru.muhur : DOKU.duyuru.halka} resizeMode="stretch" style={{ position: 'absolute', width: '100%', height: '100%' }} />
      <Text allowFontScaling={false} style={{ color: ceza ? '#ffc9b8' : '#c9ffd9', fontWeight: '900', fontSize: s * 0.13 * u, lineHeight: s * 0.17 * u }}>{ceza ? 'CEZA' : 'ÖDÜL'}</Text>
      <Text ufak allowFontScaling={false} style={{ color: RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '900', fontSize: Math.min(0.24, 0.92 / t.length) * s * u, lineHeight: s * 0.3 * u }}>{t}</Text>
    </Animated.View>
  );
}
// resim: bitirende altın halka ve taç, altında tek kelimelik etiket
function EsYuz({ u, i, ad, s, kazanan, etiket, w }) {
  return (
    <View style={{ width: w * u, alignItems: 'center' }}>
      <View style={{ width: s * u, height: s * u, alignItems: 'center', justifyContent: 'center' }}>
        <Avatar u={u} i={i} name={ad} size={s * (kazanan ? 0.68 : 0.78)} />
        {kazanan ? <Image source={DOKU.duyuru.halka} resizeMode="contain" style={{ position: 'absolute', width: '100%', height: '100%' }} /> : null}
        {kazanan ? <Image source={DOKU.duyuru.tac} resizeMode="contain" style={{ position: 'absolute', width: s * 0.72 * u, height: s * 0.72 * u * 229 / 400, top: -s * 0.31 * u }} /> : null}
      </View>
      {etiket ? (
        <View style={{ height: 4 * u, marginTop: -2.4 * u, paddingHorizontal: 2.2 * u, maxWidth: w * u, justifyContent: 'center' }}>
          <Skin src={kazanan ? DOKU.slot.altin : DOKU.slot.koyu} />
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: kazanan ? RENK.koyuYazi : RENK.pembe, fontWeight: '900', fontSize: 2.2 * u, textAlign: 'center' }}>{etiket}</Text>
        </View>
      ) : <View style={{ height: 1.6 * u }} />}
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45} style={{ width: (w - 3) * u, marginTop: 0.5 * u, textAlign: 'center', color: RENK.krem, fontWeight: '900', fontSize: 3.4 * u, textShadowColor: RENK.siyah, textShadowRadius: 3 }}>{ad}</Text>
    </View>
  );
}
function EsAyrinti({ u, ad, r, h }) {   // karta dokununca: puanın nereden geldiği
  const k = esKalem(r), rh = Math.min(5.4, (h - 21) / Math.max(1, k.length));
  return (
    <View style={{ flex: 1 }}>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45} style={{ color: RENK.krem, fontWeight: '900', fontSize: 3.2 * u, textAlign: 'center', marginBottom: 1.6 * u }}>{ad}</Text>
      {k.map(([t, v, c], n) => (
        <View key={n} style={{ height: rh * u, flexDirection: 'row', alignItems: 'center', gap: 0.8 * u, borderBottomWidth: 1, borderBottomColor: 'rgba(255,220,160,0.18)' }}>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ flex: 1, color: RENK.metin, fontWeight: '800', fontSize: Math.min(2.6, rh * 0.52) * u }}>{t}</Text>
          <Text allowFontScaling={false} style={{ color: ES_RENK[c], fontFamily: NUM_FONT, fontWeight: '900', fontSize: Math.min(3, rh * 0.6) * u }}>{v}</Text>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 1 * u }}>
        <Text allowFontScaling={false} style={{ flex: 1, color: RENK.altinBaslik, fontWeight: '900', fontSize: 2.8 * u }}>Bu el</Text>
        <Text allowFontScaling={false} style={{ color: RENK.altinBaslik, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.4 * u }}>{fmt(r.total)}</Text>
      </View>
    </View>
  );
}
function EsKart({ u, g, rec, x, sira, enIyi, w, h, no, acik, onPress }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.sequence([Animated.delay(no * 90), Animated.spring(a, { toValue: 1, friction: 7, tension: 80, useNativeDriver: true })]).start(); }, []);
  const takim = x.k.length > 1, ilkEl = g.hands.length < 2, ad = i => (i === 0 ? L.wallet().name : g.players[i].name);
  const sayi = fmt(x.el), buyuk = Math.min(takim ? 13 : 11.5, (w - 4) / (sayi.length * 0.68));
  const muhurler = (i, s, st) => {
    const ps = rec.per[i].pens || [], c = ps.reduce((q, e) => q + Math.max(0, e.amt), 0), o = ps.reduce((q, e) => q + Math.min(0, e.amt), 0);
    return <>{c ? <EsMuhur u={u} v={c} s={s} style={st(true)} /> : null}{o ? <EsMuhur u={u} v={o} s={s} style={st(false)} /> : null}</>;
  };
  return (
    <Animated.View style={{ width: w * u, height: h * u, opacity: a.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [14 * u, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
      <Pressable onPress={onPress} style={{ flex: 1 }}>
        <Frame9 src={x.k.includes(0) ? DOKU.gun.bugun : DOKU.gun.kart} k={4 * u} />
        {acik ? (
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 3.4 * u, paddingVertical: 3 * u }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 * u }}>{x.k.map(i => <EsAyrinti key={i} u={u} ad={ad(i)} r={rec.per[i]} h={h} />)}</View>
          </View>
        ) : takim ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingTop: 2.6 * u, paddingBottom: 2.6 * u }}>
            <Text allowFontScaling={false} style={{ color: x.k.includes(0) ? RENK.acikAltin : RENK.metinSoluk, fontWeight: '900', fontSize: 3 * u, letterSpacing: 0.3 * u }}>{x.k.includes(0) ? 'TAKIMINIZ' : 'RAKİP TAKIM'}</Text>
            <View style={{ flexDirection: 'row', marginTop: 2.6 * u }}>
              {x.k.map(i => <View key={i}><EsYuz u={u} i={i} ad={ad(i)} s={14} w={w / 2 - 2} kazanan={!rec.draw && rec.winner === i} etiket={esEtiket(rec, i)} />{muhurler(i, 10, c => (c ? { right: 0.6 * u, top: -3.4 * u } : { left: 0.6 * u, top: -3.4 * u }))}</View>)}
            </View>
            <View style={{ alignItems: 'center' }}>
              <SayiAk from={0} to={x.el} style={{ color: enIyi ? '#ffe14d' : RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '900', fontSize: buyuk * u, lineHeight: 14 * u, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 2 } }} />
              {ilkEl ? null : <EsToplam u={u} x={x} sira={sira} />}
            </View>
          </View>
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: (ilkEl ? 3 : 0) * u, paddingBottom: (ilkEl ? 0 : 3.2) * u }}>
            <EsYuz u={u} i={x.k[0]} ad={ad(x.k[0])} s={17} w={w - 2} kazanan={!rec.draw && rec.winner === x.k[0]} etiket={esEtiket(rec, x.k[0])} />
            <SayiAk from={0} to={x.el} style={{ color: enIyi ? '#ffe14d' : RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '900', fontSize: buyuk * u, lineHeight: 13 * u, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 2 } }} />
            {ilkEl ? null : <EsToplam u={u} x={x} sira={sira} />}
          </View>
        )}
      </Pressable>
      {!acik && !takim ? muhurler(x.k[0], 12.5, c => ({ [c ? 'right' : 'left']: -1.8 * u, bottom: (ilkEl ? -3.4 : -4.8) * u }))   /* mühür genel toplamı kapatmasın */ : null}
      {acik ? null : <View pointerEvents="none" style={{ position: 'absolute', left: -1.6 * u, top: -2 * u, width: 9.4 * u, height: 11.1 * u, zIndex: 5 }}>
        {sira < 4 ? <Image source={DOKU.lid.madalya[sira - 1]} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
          : <View style={{ width: 7.4 * u, height: 7.4 * u, marginLeft: 1 * u, marginTop: 1.2 * u, borderRadius: 4 * u, backgroundColor: '#3b2a20', borderWidth: 0.5 * u, borderColor: '#8d6b4a', alignItems: 'center', justifyContent: 'center' }}><Text allowFontScaling={false} style={{ color: '#d9c0a0', fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4 * u, lineHeight: 5 * u }}>4</Text></View>}
      </View>}
    </Animated.View>
  );
}
function EsToplam({ u, x, sira }) {   // kartın altındaki küçük sayı: bütün ellerin toplamı (birincide sarı)
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.8 * u, backgroundColor: 'rgba(0,0,0,0.42)', borderRadius: 3 * u, paddingHorizontal: 2 * u, height: 4.2 * u }}>
      <Text allowFontScaling={false} style={{ color: RENK.metinSoluk, fontWeight: '800', fontSize: 2.2 * u }}>Genel toplam</Text>
      <SayiAk from={x.once} to={x.top} style={{ color: sira === 1 ? '#ffe14d' : RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 2.8 * u }} />
    </View>
  );
}
function ElSonu({ u, g, rec, last, onNext }) {
  const [acik, setAcik] = useState(null);   // ayrıntısı açık kart (açıkken geri sayım bekler)
  const kart = (g.cfg.team ? [[0, 2], [1, 3]] : [[0], [1], [2], [3]]).map(k => {
    const top = k.reduce((a, i) => a + g.totals[i], 0), el = k.reduce((a, i) => a + rec.per[i].total, 0);
    return { k, top, el, once: top - el };
  });
  kart.sort((a, b) => a.top - b.top || a.k[0] - b.k[0]);
  const w = g.cfg.team ? 78 : 38, h = 56;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: 64 * u, height: 15 * u, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={DOKU.son.serit} resizeMode="contain" style={{ position: 'absolute', width: '100%', height: '100%' }} />
        <Text allowFontScaling={false} numberOfLines={1} style={{ color: RENK.krem, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.4 * u, marginTop: 1.6 * u, textShadowColor: 'rgba(60,0,0,0.8)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } }}>{rec.void ? 'EL SAYILMADI' : rec.draw ? 'TAŞLAR BİTTİ' : (rec.no || g.hands.length) + '. EL BİTTİ'}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 * u, marginTop: 4.4 * u }}>
        {kart.map((x, no) => <EsKart key={x.k[0]} u={u} g={g} rec={rec} x={x} no={no} w={w} h={h} sira={1 + kart.filter(y => y.top < x.top).length} enIyi={kart.every(y => y.el >= x.el)} acik={acik === x.k[0]} onPress={() => setAcik(q => (q === x.k[0] ? null : x.k[0]))} />)}
      </View>
      <View style={{ marginTop: 5.4 * u, alignItems: 'center', justifyContent: 'center' }}>
        <AutoBtn u={u} son label={last ? 'Sonucu Gör' : 'Sonraki El'} sec={5} dur={acik !== null} onPress={onNext} />
        <View pointerEvents="none" style={{ position: 'absolute', left: '100%', marginLeft: 3 * u, width: 40 * u }}><Text allowFontScaling={false} numberOfLines={1} style={{ color: 'rgba(255,236,200,0.62)', fontWeight: '700', fontSize: 2.2 * u }}>Ayrıntı için karta dokun</Text></View>
      </View>
    </View>
  );
}
// Cezalarım / Ödüllerim penceresi: bu el ve önceki ellerde bana yazılanlar
function CezaOdulPencere({ u, g, onClose }) {
  const win = useWindowDimensions();
  const P = g.players[0];
  const satir = (e, k) => (
    <View key={k} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 0.5 * u, borderBottomWidth: 1, borderBottomColor: 'rgba(255,220,160,0.12)' }}>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ flex: 1, color: RENK.metin, fontWeight: '800', fontSize: 2.6 * u }}>{e.ad}{e.n > 1 ? '  ×' + e.n : ''}</Text>
      <Text allowFontScaling={false} style={{ color: e.amt > 0 ? RENK.kirmizi : RENK.yesil, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 2.8 * u }}>{e.amt > 0 ? '+' + e.amt : fmt(e.amt)}</Text>
    </View>
  );
  const blok = (baslik, list, k) => {
    const gl = ekGrupla(list), top = list.reduce((a, e) => a + e.amt, 0);
    return (
      <View key={k} style={{ marginBottom: 1.6 * u }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 0.4 * u }}>
          <Text allowFontScaling={false} style={{ flex: 1, color: C.amber, fontWeight: '900', fontSize: 2.8 * u }}>{baslik}</Text>
          {gl.length ? <Text allowFontScaling={false} style={{ color: top > 0 ? RENK.kirmizi : top < 0 ? RENK.yesil : RENK.metin, fontWeight: '900', fontSize: 2.6 * u }}>Toplam {top > 0 ? '+' + top : fmt(top)}</Text> : null}
        </View>
        {gl.length ? gl.map(satir) : <Text allowFontScaling={false} style={{ color: 'rgba(243,226,192,0.6)', fontSize: 2.4 * u, fontStyle: 'italic' }}>Ceza ya da ödül yok.</Text>}
      </View>
    );
  };
  const onceki = g.hands.map((h, i) => ({ i, list: (h.per && h.per[0] && h.per[0].pens) || [] })).filter(x => x.list.length).reverse();
  return (
    <Pressable onPress={() => {}} style={{ width: Math.min(96 * u, win.width * 0.62), maxHeight: win.height * 0.9, ...PEN(u) }}>
      <Frame9 src={DOKU.panel} k={5.5 * u} />
      <KapatX u={u} onPress={onClose} />
      <Baslik u={u}>Cezalarım / Ödüllerim</Baslik>
      <ScrollView style={{ flexGrow: 0 }} showsVerticalScrollIndicator={false}>
        {g.phase !== 'over' || !g.hands.length ? blok('Bu el (El ' + (g.hands.length + 1) + ')', P.penLog || [], 'b') : null}
        {onceki.map(x => blok('El ' + (x.i + 1), x.list, x.i))}
      </ScrollView>
      <View style={{ alignItems: 'center', marginTop: 1.4 * u }}><Btn u={u} label="Kapat" onPress={onClose} style={{ minWidth: 24 * u }} /></View>
    </Pressable>
  );
}
// Oyun Bitti penceresi parçaları
function SonSatir({ u, ben, kupa, children }) {   // ben: kendi satırım (altın), kupa: kazanan
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 5.6 * u, paddingLeft: kupa ? 9.6 * u : 2.4 * u, paddingRight: 2.4 * u, marginVertical: 0.35 * u }}>
      <Skin src={ben ? DOKU.son.altin : DOKU.son.ahsap} />
      {kupa ? <Image source={DOKU.son.kupa} resizeMode="contain" style={{ position: 'absolute', left: 0, top: -0.6 * u, width: 8.4 * u, height: 6.6 * u }} /> : null}
      {children}
    </View>
  );
}
function SonBtn({ u, pri, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ height: 6.6 * u, minWidth: 22 * u, paddingHorizontal: 3.4 * u, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1, transform: [{ translateY: pressed ? 1 : 0 }] })}>
      <Skin src={pri ? DOKU.son.btn1 : DOKU.son.btn2} cr={0.55} />
      <Text allowFontScaling={false} style={{ color: pri ? RENK.koyuYazi : RENK.krem, fontWeight: '900', fontSize: 2.8 * u, textShadowColor: pri ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.6)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } }}>{label}</Text>
    </Pressable>
  );
}
// geri sayımlı düğme: süre dolunca kendiliğinden basılır
function AutoBtn({ u, label, sec, onPress, dur, son }) {   // dur: ayrıntı okunuyor, sayma (en çok 12 sn bekler) · son: altın düğme
  const [left, setLeft] = useState(sec);
  const done = useRef(false), durR = useRef(false), bek = useRef(0); durR.current = !!dur;
  const press = () => { if (done.current) return; done.current = true; onPress(); };
  useEffect(() => {
    const id = setInterval(() => setLeft(l => {
      if (durR.current && bek.current < 12) { bek.current++; return l; }
      if (l <= 1) { clearInterval(id); setTimeout(press, 0); return 0; }
      return l - 1;
    }), 1000);
    return () => clearInterval(id);
  }, []);
  const K = son ? SonBtn : Btn;
  return <K u={u} pri label={label + ' (' + left + ')'} onPress={press} />;
}
function Chip({ u, kind, children, dar }) {
  const bg = kind === 'ok' ? 'rgba(79,224,163,0.2)' : kind === 'gold' ? 'rgba(255,187,51,0.2)' : kind === 'bad' ? 'rgba(255,107,94,0.22)' : 'rgba(255,255,255,0.12)';
  const col = kind === 'ok' ? '#9ff0c0' : kind === 'gold' ? C.amber : kind === 'bad' ? RENK.pembe : C.ink;
  return <Text allowFontScaling={false} style={{ fontSize: (dar ? 1.75 : 2.1) * u, fontWeight: '700', color: col, backgroundColor: bg, borderRadius: 99, overflow: 'hidden', paddingHorizontal: (dar ? 0.5 : 1.1) * u, paddingVertical: 0.3 * u }}>{children}</Text>;
}
// masadakilerin profil fotoğrafları (0: ben); online masada sunucudan gelir. Koltukta fotoğrafa dokununca büyür (süre işlemeye devam eder), isme dokununca profil açılır
const FOTO = { list: [null, null, null, null] };
function Avatar({ u, i, name, size, foto }) {
  const s = size * u;
  const f = foto !== undefined ? foto : FOTO.list[i], no = avatarNo(f);
  if (no) return <HazirAvatar no={no} s={s} />;
  return (
    <View style={{ width: s, height: s, borderRadius: s, backgroundColor: AV[i], borderWidth: 0.45 * u, borderColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {f ? <Image source={{ uri: f }} style={{ width: s, height: s }} />
        : <Text ufak allowFontScaling={false} style={{ color: RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '800', fontSize: s * 0.62 }}>{(name || '?')[0].toUpperCase()}</Text>}
    </View>
  );
}
function stateChips(u, P, dar) {   // dar: yan kutu (SERİ ve ceza aynı satıra sığsın)
  const net = P.penLog.reduce((a, e) => a + e.amt, 0);   // ceza ve ödüllerin toplamı: sadece rakam (−60, +40)
  return (
    <>
      {P.opened ? (   // elini açan oyuncu: dolu renkli, büyük rozet (kapalıyken hiçbir şey yazmaz)
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ maxWidth: '100%', textAlign: 'center', fontSize: (dar ? 1.75 : String(P.openVal).length > 2 ? 2.2 : 2.4) * u, fontFamily: NUM_FONT, fontWeight: '900', color: P.openKind === 'seri' ? RENK.beyaz : RENK.kahveYazi, backgroundColor: P.openKind === 'seri' ? '#2fa864' : RENK.turuncu, borderWidth: 0.25 * u, borderColor: P.openKind === 'seri' ? '#8ff5c4' : '#fff1b8', borderRadius: 99, overflow: 'hidden', paddingHorizontal: (dar ? 0.55 : 1) * u, paddingVertical: 0.25 * u }}>{(P.openKind === 'seri' ? 'SERİ ' : 'ÇİFT ') + P.openVal}</Text>
      ) : null}
      {net ? <Chip u={u} dar={dar} kind={net > 0 ? 'bad' : 'gold'}>{net > 0 ? '+' + net : '−' + (-net)}</Chip> : null}
      {P.gostSaid ? <Chip u={u} dar={dar} kind="gold">Gösterge</Chip> : null}
    </>
  );
}
// hediye yeri: üzerindeki hediye ya da "Hediye" düğmesi
const HED_YER = [null, null, null, null];   // hediye kutularının ekrandaki yeri (süzülen hediye oraya konar)
function GiftSlot({ u, i, cur, size, onPress }) {
  if (!onPress) return null;   // eğitim masasında hediye yok
  return (
    <Pressable ref={r => { HED_YER[i] = r; }} collapsable={false} onPress={onPress} hitSlop={8} style={{ alignItems: 'center', justifyContent: 'center' }}>
      {cur ? <GiftIcon name={cur.em} size={size * u} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.5 * u, borderWidth: 1, borderColor: 'rgba(255,187,51,0.55)', backgroundColor: 'rgba(255,187,51,0.12)', borderRadius: 2 * u, paddingHorizontal: 1.1 * u, paddingVertical: 0.4 * u }}>
          <GiftIcon name="Kalp" size={2.6 * u} />
          <Text allowFontScaling={false} style={{ color: RENK.altin, fontWeight: '800', fontSize: 2 * u }}>Hediye</Text>
        </View>
      )}
    </Pressable>
  );
}
// gönderilen hediye yollayandan alana yavaşça süzülür: hafif kavis, sağa sola salınım, ortada büyür
const SUZUL_MS = 2600;
function HediyeUcus({ u, H, e, onVar }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let bitti = false; const son = () => { if (!bitti) { bitti = true; onVar(e); } };
    Animated.timing(a, { toValue: 1, duration: SUZUL_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start(son);
    const t = setTimeout(son, SUZUL_MS + 800); return () => clearTimeout(t);
  }, []);
  const yol = useMemo(() => {
    const { x0, y0, x1, y1 } = e, uz = Math.hypot(x1 - x0, y1 - y0), kav = Math.min(17 * u, 0.24 * uz) * ((y0 + y1) / 2 < H * 0.45 ? 1 : -1), t = Array.from({ length: 25 }, (_, k) => k / 24);
    return { t, x: t.map(q => x0 + (x1 - x0) * q + Math.sin(q * Math.PI * 3) * 1.7 * u * Math.sin(q * Math.PI)), y: t.map(q => y0 + (y1 - y0) * q + kav * Math.sin(q * Math.PI)),
      r: t.map(q => (Math.sin(q * Math.PI * 3) * 11 * (1 - q * 0.6)).toFixed(2) + 'deg') };
  }, [e]);
  const b = 9 * u;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: -b / 2, top: -b / 2, width: b, height: b, zIndex: 400, elevation: 40,
      opacity: a.interpolate({ inputRange: [0, 0.07, 1], outputRange: [0, 1, 1] }),
      transform: [{ translateX: a.interpolate({ inputRange: yol.t, outputRange: yol.x }) }, { translateY: a.interpolate({ inputRange: yol.t, outputRange: yol.y }) },
        { rotate: a.interpolate({ inputRange: yol.t, outputRange: yol.r }) }, { scale: a.interpolate({ inputRange: [0, 0.18, 0.5, 0.85, 1], outputRange: [0.5, 1.25, 1.65, 1.25, 1] }) }] }}>
      <GiftIcon name={e.ad} size={b} />
    </Animated.View>
  );
}
// yan oyuncu kutusu (.plate)
// sağ sütundaki büyük açma düğmesi (üstte ad, altta puan)
function ActBtn({ u, label, sub, pri, disabled, onPress, arrow, nabiz }) {
  const src = pri ? (disabled ? DOKU.acBtnKapali : DOKU.acBtn) : arrow ? DOKU.geriTopla : DOKU.son.btn2;
  const iki = !sub && label.includes('\n');   // iki satırlık yazı kutuya sığsın
  const ink = pri ? (disabled ? RENK.metin : C.amberInk) : C.ink, koyu = pri && !disabled;   // kapalıyken krem yazı: gri düğmede de okunur
  return (
    <Pressable disabled={disabled} onPress={onPress} needsOffscreenAlphaCompositing={!!disabled} style={({ pressed }) => ({
      flex: 1, minHeight: (sub ? 8.4 : 6.6) * u, maxHeight: (sub ? 11 : 8.6) * u, alignSelf: 'stretch', marginLeft: -1.6 * u, marginRight: -1.6 * u, alignItems: 'center', justifyContent: 'center', paddingLeft: arrow ? 5 * u : 3 * u, paddingRight: 3 * u,
      opacity: disabled ? (pri ? 0.72 : 0.5) : pressed ? 0.85 : 1, transform: [{ translateY: pressed ? 1 : 0 }] })}>
      <Skin src={src} cr={pri ? 0.5 : arrow ? 0.8 : 0.55} />
      <Text ufak allowFontScaling={false} numberOfLines={iki ? 2 : 1} style={{ color: ink, fontWeight: '900', fontSize: (iki ? 2.7 : pri ? 3.1 : boySigar('Taşları İşle', 3.1, 14.6)) * u, lineHeight: (iki ? 3.05 : 3.6) * u, textAlign: 'center', textShadowColor: koyu ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.75)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } }}>{label}</Text>
      {sub ? <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ color: ink, fontWeight: '900', fontSize: 2.8 * u, opacity: 0.9 }}>{sub}</Text> : null}
      {nabiz ? <Nabiz u={u} r={3.6} pay={0.2} /> : null}
    </Pressable>
  );
}
// oyun başında bahis ortaya konunca oyuncu kutusunun üstünde yanıp söner: −10.000
function BetTag({ u, fx, style }) {
  const op = useRef(new Animated.Value(0)).current;
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!fx || Date.now() - fx.k > 2500) return;   // sadece el başında; sıra değişince kutu yeniden kurulsa da tekrar yanmaz
    setOn(true); op.setValue(0);
    const blink = [];
    for (let k = 0; k < 4; k++) blink.push(Animated.timing(op, { toValue: 1, duration: 220, useNativeDriver: true }), Animated.timing(op, { toValue: 0.25, duration: 260, useNativeDriver: true }));
    Animated.sequence([...blink, Animated.timing(op, { toValue: 1, duration: 200, useNativeDriver: true }), Animated.delay(500), Animated.timing(op, { toValue: 0, duration: 350, useNativeDriver: true })]).start(() => setOn(false));
  }, [fx && fx.k]);
  if (!fx || !on) return null;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', zIndex: 30, alignSelf: 'center', opacity: op, paddingHorizontal: 1.2 * u, paddingVertical: 0.3 * u, borderRadius: 1.2 * u, backgroundColor: 'rgba(120,10,10,0.85)', borderWidth: 1, borderColor: RENK.kirmizi }, style]}>
      <Text allowFontScaling={false} style={{ color: '#ffd9d4', fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3 * u }}>−{L.chipFmt(fx.amt)}</Text>
    </Animated.View>
  );
}
// sıradaki oyuncunun kutusunu saran, nabız gibi parlayan altın çerçeve
function SiraIsik({ u, k = 5 }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true }), Animated.timing(a, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true })]));
    l.start(); return () => l.stop();
  }, []);
  const K = k * u, o = -K * 0.5;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top: o, left: o, right: o, bottom: o, zIndex: 6, opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }}>
      <Frame9 src={DOKU.sira.cerceve} k={K} />
    </Animated.View>
  );
}
// BÜYÜK OYUN DUYURUSU: el açma, ceza, rekor, bitirme… 2 saniye; arka plan kararır, süre durur
const DUY = { aktif: false };
function Duyuru({ u, d, g, onBitti }) {
  const win = useWindowDimensions();
  const a = useRef(new Animated.Value(0)).current, isik = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!d) return;
    a.setValue(0); isik.setValue(0);
    Animated.parallel([
      Animated.sequence([Animated.timing(a, { toValue: 1, duration: 200, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }), Animated.delay(1100), Animated.timing(a, { toValue: 0, duration: 200, useNativeDriver: true })]),
      Animated.timing(isik, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: true }),
    ]).start(() => onBitti());
  }, [d && d.k]);
  if (!d) return null;
  const kotu = d.tone === 'bad', rekor = d.tone === 'rekor';
  // kahvehane tabelası: ceza kırmızı eski ahşap, ödül/bitiş cilalı ceviz + altın
  const W = Math.min(118 * u, win.width * 0.8), TH = W * 197 / 700;
  const P = g && d.i !== undefined && d.i !== null ? g.players[d.i] : null;
  const HW = 21 * u;                                     // avatar çerçevesi
  const yazi = kotu ? RENK.krem : RENK.altin;
  return (
    <Animated.View pointerEvents="auto" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 3000, elevation: 300, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)', opacity: a.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }) }}>
      <Animated.View style={{ alignItems: 'center', transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.68] }) }] }}>   {/* daha küçük tabela (oyuncu yorumu) */}
        {rekor ? <Image source={DOKU.duyuru.tac} resizeMode="contain" style={{ width: 17 * u, height: 17 * u * 229 / 400, marginBottom: -2.6 * u, zIndex: 3 }} /> : null}
        {P ? (
          <View style={{ width: HW, height: HW, alignItems: 'center', justifyContent: 'center', marginBottom: -3.2 * u, zIndex: 2 }}>
            <Avatar u={u} i={d.i} name={P.name} size={HW / u * 0.66} />
            <Image source={kotu ? DOKU.duyuru.muhur : DOKU.duyuru.halka} resizeMode="contain" style={{ position: 'absolute', width: '100%', height: '100%' }} />
          </View>
        ) : null}
        <View style={{ width: W, height: TH, alignItems: 'center', justifyContent: 'center' }}>
          {kotu ? null : <Animated.Image source={DOKU.duyuru.isik} resizeMode="stretch" style={{ position: 'absolute', width: W * 1.3, height: TH * 0.9, bottom: -TH * 0.22, opacity: isik.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 0.9, 0.6] }), transform: [{ scaleX: isik.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.1] }) }] }} />}
          <Image source={kotu ? DOKU.duyuru.kirmizi : DOKU.duyuru.altin} resizeMode="stretch" style={{ position: 'absolute', width: W, height: TH }} />
          <View style={{ width: W * 0.84, alignItems: 'center', paddingTop: TH * 0.04 }}>
            <Text allowFontScaling={false} numberOfLines={1} style={{ color: yazi, fontFamily: NUM_FONT, fontWeight: '900', fontSize: Math.min(6.4 * u, W * 0.8 / (Math.max(1, String(d.t).length) * 0.66)), letterSpacing: 0.25 * u, textShadowColor: RENK.siyah, textShadowRadius: 4, textShadowOffset: { width: 0, height: 2 } }}>{d.t}</Text>
            {d.sub ? <Text allowFontScaling={false} numberOfLines={1} style={{ marginTop: 0.3 * u, color: kotu ? '#ffc9b8' : RENK.metinSoluk, fontWeight: '900', fontSize: Math.min(3.6 * u, W * 0.78 / (Math.max(1, String(d.sub).length) * 0.58)), textShadowColor: RENK.siyah, textShadowRadius: 4 }}>{d.sub}</Text> : null}
          </View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}
// sıra sana gelince: masanın ortasına yazı çıkmaz; ıstakanın çerçevesi altın gibi parlar, üstünden bir ışık geçer (yanında yeni ses ve titreşim)
function SiraParla({ u, k, gizle, w, h }) {
  const a = useRef(new Animated.Value(0)).current, b = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!k) return;
    a.setValue(0); b.setValue(0);
    const t = (v, d) => Animated.timing(a, { toValue: v, duration: d, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const an = Animated.parallel([Animated.sequence([t(1, 160), t(0.35, 330), t(1, 260), t(0, 750)]), Animated.timing(b, { toValue: 1, duration: 720, easing: Easing.out(Easing.quad), useNativeDriver: true })]);
    an.start(); return () => an.stop();
  }, [k]);
  if (!k || gizle || !w) return null;
  const gen = 16 * u;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, zIndex: 40, elevation: 40 }}>
      <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 2.2 * u, overflow: 'hidden' }}>
        <Animated.View style={{ position: 'absolute', top: -h * 0.3, height: h * 1.6, width: gen, flexDirection: 'row', opacity: b.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateX: b.interpolate({ inputRange: [0, 1], outputRange: [-gen, w] }) }, { rotate: '14deg' }] }}>
          {[0.07, 0.17, 0.32, 0.17, 0.07].map((o, n) => <View key={n} style={{ flex: 1, backgroundColor: 'rgba(255,236,170,' + o + ')' }} />)}
        </Animated.View>
      </View>
      {/* dıştaki soluk halka: gölge çizilmeyen telefonlarda da ışıma görünsün */}
      <Animated.View style={{ position: 'absolute', left: -1.6 * u, top: -1.6 * u, right: -1.6 * u, bottom: -1.6 * u, borderRadius: 3.8 * u, borderWidth: 1.2 * u, borderColor: 'rgba(255,200,58,0.38)', opacity: a }} />
      <Animated.View style={{ position: 'absolute', left: -0.5 * u, top: -0.5 * u, right: -0.5 * u, bottom: -0.5 * u, borderRadius: 2.7 * u, borderWidth: 0.8 * u, borderColor: '#ffd76a', opacity: a, shadowColor: '#ffc83a', shadowOpacity: 1, shadowRadius: 2.6 * u, shadowOffset: { width: 0, height: 0 } }} />
    </View>
  );
}
// SIRA BENDE ŞERİDİ: sıra bana gelince üstteki oyuncunun kutusu sola kayar (profili, cezası, hediyesi görünür kalır), yanına süremi gösteren uzun şerit iner.
// Çizginin ucundaki küçük taş süre bittikçe sola kayar (yeşil → sarı → kırmızı); sağında kalan saniye yazar.
const SERIT_RENK = ['#35c266', '#f2b705', '#ee4a33'];
function SureSeridi({ u }) {
  const [w, setW] = useState(0), [renk, setRenk] = useState(0), x = useRef(new Animated.Value(1)).current, a = useRef(new Animated.Value(0)).current, son = useRef(null);
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(); }, []);
  useEffect(() => {
    const adim = () => {
      const c = clockState('me'); if (!c) return;
      if (son.current === null || Math.abs(son.current - c.p) > 0.08) x.setValue(c.p);   // yeni sıra: çizgi baştan dolar
      else Animated.timing(x, { toValue: c.p, duration: 250, easing: Easing.linear, useNativeDriver: true }).start();
      son.current = c.p; setRenk(c.p > 0.5 ? 0 : c.p > 0.25 ? 1 : 2);
    };
    adim(); const id = setInterval(adim, 250); return () => clearInterval(id);
  }, []);
  const kay = bas => ({ transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [bas, w + bas] }) }] });
  return (
    <Animated.View pointerEvents="none" style={{ flex: 1, minWidth: 26 * u, height: 7 * u, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-7 * u, 0] }) }] }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 1.6 * u, paddingLeft: 1.6 * u, paddingRight: 1.8 * u, borderRadius: 3.5 * u, backgroundColor: 'rgba(24,9,3,0.88)', borderWidth: 0.35 * u, borderColor: '#d99a2b' }}>
        <Simge src={SIMGE.saat} s={4.6 * u} />
        <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ flex: 1, height: 4.4 * u, justifyContent: 'center' }}>
          <View style={{ height: 1.1 * u, borderRadius: 0.55 * u, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
            {w ? <Animated.View style={[{ width: w, height: '100%', borderRadius: 0.55 * u, backgroundColor: SERIT_RENK[renk] }, kay(-w)]} /> : null}
          </View>
          {w ? <Animated.View style={[{ position: 'absolute', left: 0, width: 2.9 * u, height: 3.7 * u, borderRadius: 0.7 * u, backgroundColor: '#fbf6e6', borderBottomWidth: 0.5 * u, borderColor: '#cfc3a0', alignItems: 'center', justifyContent: 'center' }, kay(-1.45 * u)]}>
            <View style={{ width: 1.1 * u, height: 1.1 * u, borderRadius: 0.55 * u, backgroundColor: SERIT_RENK[renk] }} />
          </Animated.View> : null}
        </View>
        <ClockPill u={u} who="me" />
      </View>
    </Animated.View>
  );
}
// İLK TAŞ: ele 22 taşla başlayan çekmeden taş atar. Eskiden 2 saniyelik bir duyuru vardı, taşlarına bakan kaçırıyordu;
// şimdi taş atılana kadar masanın ortasında Dayı durur, taşın atılacağı yer parlar.
const ilkTas = g => !!g && !!g.cfg && !g.cfg.egitim && g.phase === 'discard' && g.turnNo === 1;
const ILK_POZ = ['isaret', 'tasat', 'yirmiiki', 'sen', 'hadi', 'buyur', 'kahkaha', 'fisilti', 'kasket'];
const ILK = { torba: [], son: null };   // torba: hepsi bir kez çıkmadan hiçbiri ikinci kez çıkmaz
function ilkPoz() {
  if (!ILK.torba.length) { ILK.torba = ILK_POZ.slice(); if (ILK.son) ILK.torba = ILK.torba.filter(p => p !== ILK.son); }
  ILK.son = ILK.torba.splice(Math.floor(Math.random() * ILK.torba.length), 1)[0];
  return ILK.son;
}
function IlkTasKarti({ u, g }) {
  const gir = useRef(new Animated.Value(0)).current;
  const [poz] = useState(ilkPoz);
  useEffect(() => { Animated.spring(gir, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start(); }, []);
  const [rw, rh] = DAYI_BOY[poz], dh = 37 * u;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 2 * u, right: 4 * u, top: 3.2 * u, bottom: 1.6 * u, zIndex: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', opacity: gir,
      transform: [{ scale: gir.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
      <Image source={AMCA[poz]} resizeMode="contain" style={{ width: dh * rw / rh, height: dh }} />
      <View style={{ flexShrink: 1, marginLeft: 1.6 * u, maxWidth: 64 * u, backgroundColor: RENK.balon, borderRadius: 2.6 * u, borderWidth: 0.6 * u, borderColor: RENK.turuncu, paddingVertical: 2 * u, paddingHorizontal: 2.6 * u, shadowColor: RENK.sari, shadowOpacity: 0.9, shadowRadius: 2.4 * u, shadowOffset: { width: 0, height: 0 }, elevation: 10 }}>
        <Text allowFontScaling={false} style={{ color: RENK.dayiBaslik, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 5 * u, lineHeight: 6 * u }}>{(g.hands.length ? 'Bu eli' : 'Oyunu') + ' sen başlatıyorsun!'}</Text>
        <Text allowFontScaling={false} style={{ color: RENK.kahveYazi, fontWeight: '800', fontSize: 3.6 * u, lineHeight: 4.8 * u, marginTop: 0.8 * u }}>Elinde 22 taş var. Taş çekme, birini seçip at.</Text>
        <View style={{ position: 'absolute', left: -2.7 * u, top: 5 * u, width: 0, height: 0, borderTopWidth: 1.8 * u, borderBottomWidth: 1.8 * u, borderRightWidth: 2.7 * u, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: RENK.turuncu }} />
      </View>
    </Animated.View>
  );
}
// taşın atılacağı kutuda patlayıp sönen "AT": yazı büyüyüp parlar, çevresine halka ve kıvılcım saçar, söner; taş atılana kadar tekrarlar
const KIVILCIM = Array.from({ length: 10 }, (_, k) => [Math.cos(k * Math.PI / 5), Math.sin(k * Math.PI / 5), k % 2 ? 1 : 0.72]);
function AtPatla({ u }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: true })])); l.start(); return () => l.stop(); }, []);
  const ara = (inp, out) => a.interpolate({ inputRange: inp, outputRange: out });
  const orta = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' };
  return (
    <View pointerEvents="none" style={[orta, { zIndex: 21 }]}>
      <Animated.View style={{ position: 'absolute', left: -0.4 * u, right: -0.4 * u, top: -0.4 * u, bottom: -0.4 * u, borderRadius: 1.8 * u, borderWidth: 0.7 * u, borderColor: '#ffe14d', backgroundColor: 'rgba(255,225,77,0.22)', shadowColor: '#ffd21f', shadowOpacity: 1, shadowRadius: 2.4 * u, shadowOffset: { width: 0, height: 0 }, opacity: ara([0, 0.1, 0.45, 1], [0.3, 1, 0.8, 0.3]) }} />
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 1.4 * u, backgroundColor: '#fff0b0', opacity: ara([0, 0.04, 0.2, 1], [0, 0.9, 0, 0]) }} />
      <Animated.View style={{ position: 'absolute', width: 9 * u, height: 9 * u, borderRadius: 4.5 * u, borderWidth: 0.8 * u, borderColor: '#ffe88a', opacity: ara([0, 0.05, 0.4, 1], [0, 1, 0, 0]), transform: [{ scale: ara([0, 0.4, 1], [0.3, 2.4, 2.4]) }] }} />
      {KIVILCIM.map(([x, y, b], k) => (
        <Animated.View key={k} style={{ position: 'absolute', width: 1.9 * u * b, height: 1.9 * u * b, borderRadius: u, backgroundColor: [RENK.sari, '#fff6c9', '#f29a32'][k % 3], opacity: ara([0, 0.05, 0.32, 0.52, 1], [0, 1, 1, 0, 0]),
          transform: [{ translateX: ara([0, 0.24, 0.52, 1], [0, x * 9 * u, x * 12 * u, x * 12 * u]) }, { translateY: ara([0, 0.24, 0.52, 1], [0, y * 9 * u, y * 12 * u, y * 12 * u]) }, { scale: ara([0, 0.12, 0.52, 1], [0.5, 1.25, 0.4, 0.4]) }] }} />
      ))}
      <Animated.View style={{ opacity: ara([0, 0.07, 0.6, 0.9, 1], [0.1, 1, 1, 0.1, 0.1]), transform: [{ scale: ara([0, 0.1, 0.24, 0.6, 1], [0.5, 1.9, 1.25, 1.25, 0.9]) }] }}>
        <Text allowFontScaling={false} style={{ color: '#ffe14d', fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.4 * u, textShadowColor: RENK.dayiBaslik, textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } }}>AT</Text>
      </Animated.View>
    </View>
  );
}
function SidePlate({ u, i, g, cur, onGift, onInfo, bet, say }) {
  const P = g.players[i], active = g.turn === i && g.phase !== 'over';
  return (
    <View style={{ flex: 1 }}>
    <BetTag u={u} fx={bet} style={{ top: -2 * u }} />
    {active ? <SiraIsik u={u} k={5.4} /> : null}
    <View style={[styles.plate, { borderRadius: 2 * u, padding: 1.4 * u, gap: 0.6 * u }]}>
      <Frame9 src={DOKU.deri} k={3 * u} />
      {active ? <TimeFill u={u} who="bot" vertical r={2 * u} /> : null}
      <Pressable onPress={onInfo} hitSlop={6} style={{ alignItems: 'center', gap: 0.5 * u, alignSelf: 'stretch' }}>
        {active ? <ClockPill u={u} who="bot" style={{ minWidth: 8 * u }} /> : null}
        <FotoBas uri={onInfo && FOTO.list[i]}><Avatar u={u} i={i} name={P.name} size={active ? 5.4 : 6.4} /></FotoBas>
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45} style={[styles.nm, { fontSize: 3 * u, marginVertical: -0.3 * u }]}>{P.name}</Text>
        {g.cfg.team ? <Text allowFontScaling={false} style={{ color: RENK.pembe, fontWeight: '800', fontSize: 2 * u, marginTop: -0.6 * u, letterSpacing: 0.15 * u }}>RAKİP</Text> : null}
      </Pressable>
      <View style={[styles.chips, { gap: 0.3 * u, marginHorizontal: -1.1 * u }]}>{stateChips(u, P, true)}</View>
      <View style={[styles.shelf, { minHeight: 4.6 * u }, { marginHorizontal: -1.1 * u, alignItems: 'center', justifyContent: 'center' }]}><GiftSlot u={u} i={i} cur={cur} size={9} onPress={onGift} /></View>
    </View>
    <ChatBubble u={u} dar text={say} w={14.2} h={active ? 14.5 : 20} kutu={{ top: (active ? 13.4 : 8.4) * u, left: 0.4 * u, right: 0.4 * u, alignItems: 'center' }} />
    </View>
  );
}
// SIRA BENDEYKEN SAĞDAKİ: kutusunun yerinde açma düğmeleri var; adı, açtığı (seri/çift ve kaç) ve attığı son taş üstteki bu küçük kutuda kalır.
// Yüksekliği köşe taşından yalnız 1u fazla: düğmelerin yeri değişmez sayılır; taş büyükçe (0,75) ki uzaktan okunsun.
function MiniPlate({ u, i, g, onInfo, children }) {
  const P = g.players[i], seri = P.openKind === 'seri', ink = seri ? RENK.beyaz : RENK.kahveYazi;
  return (
    <View style={{ alignSelf: 'stretch', height: 12.6 * u, paddingLeft: 1 * u, paddingRight: 0.8 * u, paddingTop: 0.6 * u, paddingBottom: 0.5 * u }}>
      <Frame9 src={DOKU.deri} k={2.2 * u} />
      <Pressable onPress={onInfo} disabled={!onInfo} hitSlop={4} style={{ flexDirection: 'row', alignItems: 'center', height: 2.9 * u, gap: 0.5 * u }}>
        <FotoBas uri={onInfo && FOTO.list[i]}><Avatar u={u} i={i} name={P.name} size={2.9} /></FotoBas>
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45} style={[styles.nm, { flex: 1, fontSize: 2.6 * u }]}>{P.name}</Text>
      </Pressable>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 0.5 * u }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {P.opened ? (
            <View style={{ alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingVertical: 0.4 * u, borderRadius: 1.3 * u, backgroundColor: seri ? '#2fa864' : RENK.turuncu, borderWidth: 0.25 * u, borderColor: seri ? '#8ff5c4' : '#fff1b8' }}>
              <Text allowFontScaling={false} style={{ color: ink, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 2 * u, lineHeight: 2.3 * u }}>{seri ? 'SERİ' : 'ÇİFT'}</Text>
              <Text allowFontScaling={false} style={{ color: ink, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.4 * u, lineHeight: 3.8 * u }}>{P.openVal}</Text>
            </View>
          ) : <Text ufak allowFontScaling={false} style={{ width: 9 * u, textAlign: 'center', color: RENK.metin, fontWeight: '800', fontSize: 1.95 * u }}>Açmadı</Text>}
        </View>
        {children}
      </View>
    </View>
  );
}
// karşı oyuncu (üst şeritte, .plate.top): isim uzunsa küçülür, kutu ekrana sığar
function TopPlate({ u, g, cur, onGift, onInfo, bet, say, ince }) {   // ince: sıra bendeyken süre şeridinin yanında, onunla aynı boyda
  const P = g.players[2], active = g.turn === 2 && g.phase !== 'over';
  return (
    <View style={{ marginTop: ince ? 0 : 0.4 * u, flexShrink: 1, minWidth: 0 }}>
    {active ? <SiraIsik u={u} k={5.4} /> : null}
    <View style={[styles.plate, styles.plateTop, { flexShrink: 1, minWidth: 0, height: (ince ? 7 : 9) * u, borderRadius: 2.2 * u, paddingHorizontal: (ince ? 1.3 : 1.6) * u, gap: (ince ? 0.9 : 1.2) * u }]}>
      <Frame9 src={DOKU.deri} k={3 * u} />
      {active ? <TimeFill u={u} who="bot" r={2.2 * u} /> : null}
      <Pressable onPress={onInfo} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 1.2 * u, flexShrink: 1, minWidth: 14 * u }}>
        <FotoBas uri={onInfo && FOTO.list[2]}><Avatar u={u} i={2} name={P.name} size={ince ? 5.6 : 7.2} /></FotoBas>
        <View style={{ flexShrink: 1, minWidth: 0 }}>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45} style={[styles.nm, { fontSize: (g.cfg.team ? (ince ? 2.8 : 3.4) : ince ? 3.4 : 3.8) * u, flexShrink: 1 }]}>{P.name}</Text>
          {g.cfg.team ? <Text allowFontScaling={false} numberOfLines={1} style={{ color: '#9ff0c0', fontWeight: '900', fontSize: 2 * u, letterSpacing: 0.15 * u, marginTop: -0.6 * u }}>EŞİN</Text> : null}
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 0.6 * u, alignItems: 'center', flexShrink: 0 }}>{stateChips(u, P)}</View>
      {active ? <ClockPill u={u} who="bot" /> : null}
      {onGift ? <View style={{ alignSelf: 'stretch', justifyContent: 'center', borderLeftWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.14)', paddingLeft: 0.8 * u, minWidth: 8 * u, alignItems: 'center', flexShrink: 0 }}>
        <GiftSlot u={u} i={2} cur={cur} size={ince ? 6 : 7.6} onPress={onGift} />
      </View> : null}
    </View>
    <BetTag u={u} fx={bet} style={{ top: 8.2 * u }} />
    <ChatBubble u={u} text={say} w={44} h={6.9} kutu={{ top: 0.5 * u, height: 8 * u, left: 9.6 * u, right: 0.6 * u, minWidth: 48 * u, flexDirection: 'row', alignItems: 'center' }} />
    </View>
  );
}
// Deste / yan taş: dokununca çeker, sürükleyince taş parmağı izler ve ıstakada bırakılan yere girer
function DrawSource({ drag, children }) {
  const d = useRef(drag); d.current = drag;
  const gesture = useMemo(() => {
    const pan = Gesture.Pan().runOnJS(true).minDistance(6).maxPointers(1).shouldCancelWhenOutside(false)
      .onStart(e => d.current && d.current.start(e.absoluteX, e.absoluteY))
      .onUpdate(e => d.current && d.current.move(e.absoluteX, e.absoluteY))
      .onEnd(e => d.current && d.current.end(e.absoluteX, e.absoluteY))
      .onFinalize(() => d.current && d.current.cancel());
    const tap = Gesture.Tap().runOnJS(true).onEnd((e, ok) => ok && d.current && d.current.tap());
    return Gesture.Race(pan, tap);
  }, []);
  if (!drag) return children;
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}
// köşe kutusu: atılan taş (9u × 11u)
// ıstakanın yanındaki boy boy dizme düğmesi (yardımlı oyun)
function DizBtn({ u, label, h, onPress, src, soluk }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ position: 'absolute', bottom: 0, width: 13 * u, height: h, opacity: soluk ? 0.4 : 1,
      alignItems: 'center', justifyContent: 'center', paddingTop: Math.min(8 * u, h * 0.3) }, pressed && { opacity: 0.85, transform: [{ translateY: 1 }] }]}>
      <VSkin src={src} />
      <Text allowFontScaling={false} style={{ textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2, color: C.ink, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.4 * u, textAlign: 'center', lineHeight: 4.2 * u, letterSpacing: 0.15 * u }}>{label}</Text>
    </Pressable>
  );
}
function Corner({ u, tile, hot, cref, style, drag, over, nabiz, patla, k = 1 }) {   // k: küçük kutudaki taş için boy
  const w = 9 * u * k, h = 11 * u * k;
  return (
    <DrawSource drag={drag}>
      <View ref={cref} collapsable={false} style={[{ alignItems: 'center', borderRadius: 1.4 * u, padding: 0.3 * u }, hot && { backgroundColor: 'rgba(255,187,51,0.22)' }, over && { backgroundColor: 'rgba(255,187,51,0.5)', borderWidth: 0.35 * u, borderColor: RENK.turuncu, transform: [{ scale: 1.08 }] }, style]}>
        {tile ? <TileFace tile={tile} w={w} h={h} fs={6.4 * u * k} glow={false} /> : <EmptyTile w={w} h={h} r={0.9 * u} />}
        {!tile && patla ? <AtPatla u={u} /> : null}
        {nabiz ? <Nabiz u={u} r={1.2} pay={0.3} /> : null}
      </View>
    </DrawSource>
  );
}
// masadaki yeşil çuha (.mat) ve ızgarası
function Mat({ u, title, limit, side, children, style }) {
  const [sz, setSz] = useState(null);
  const lines = [];
  if (sz) {
    const st = 5 * u;
    for (let x = st; x < sz.w; x += st) lines.push(<View key={'v' + x} style={[styles.gridV, { left: x }]} />);
    for (let y = st; y < sz.h; y += st) lines.push(<View key={'h' + y} style={[styles.gridH, { top: y }]} />);
  }
  return (
    <View onLayout={e => setSz({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={[styles.mat, { borderRadius: 2.2 * u, padding: 1.2 * u }, style]}>
      <Frame9 src={DOKU.pano} k={4.4 * u} />
      <Text allowFontScaling={false} style={[styles.matTitle, { top: 2.6 * u, right: 4 * u, fontSize: 2 * u }]}>{title}</Text>
      {limit ? (   // açma limiti: masanın üst kenarına oturan yuvarlak rozet; taşların başladığı yerin üstünde kalır (üstteki Sohbet düğmesinin altına girmesin)
        <View pointerEvents="none" style={[styles.limWrap, { top: -1.8 * u, left: 1.6 * u, flexDirection: 'column' }]}>
          <View style={[styles.limPill, { height: 5 * u, minWidth: 8 * u, borderRadius: 2.5 * u, borderWidth: 0.35 * u, paddingHorizontal: 1.2 * u }]}>
            <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.4 * u, includeFontPadding: false }}>{limit}</Text>
          </View>
          <View style={[styles.limTip, { width: 1.4 * u, height: 1.4 * u, marginTop: -0.9 * u }]} />
        </View>
      ) : null}
      {children}
    </View>
  );
}
function MeldView({ u, m, ms, setRef, over, who, fresh }) {
  const ref = useRef(null);
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => { setRef(m.id, ref); return () => setRef(m.id, null); }, [m.id]);
  useEffect(() => {   // yeni açılan per birkaç kez parlar
    if (!fresh) return;
    const a = [];
    for (let k = 0; k < 3; k++) a.push(Animated.timing(glow, { toValue: 1, duration: 280, useNativeDriver: true }), Animated.timing(glow, { toValue: 0.2, duration: 380, useNativeDriver: true }));
    Animated.sequence([...a, Animated.timing(glow, { toValue: 1, duration: 250, useNativeDriver: true }), Animated.delay(1600), Animated.timing(glow, { toValue: 0, duration: 600, useNativeDriver: true })]).start();
  }, []);
  const w = 4.7 * u * ms, h = 6.5 * u * ms, col = AV[m.owner] || '#888', b = Math.max(2.2, 2.6 * ms) * u;
  return (
    <View ref={ref} collapsable={false} style={[styles.meld, { padding: 0.35 * u * ms, gap: 0.15 * u * ms, borderRadius: 0.9 * u, borderWidth: 0.3 * u, borderColor: 'transparent' }, over && { borderColor: RENK.turuncu, backgroundColor: 'rgba(255,187,51,0.3)' }]}>
      {m.items.map((it, k) => <TileFace key={k} tile={it.t} blank={!!it.t.wild} w={w} h={h} fs={3.7 * u * ms} />)}
      {who ? <View pointerEvents="none" style={{ position: 'absolute', top: -b * 0.42, left: -b * 0.42, width: b, height: b, borderRadius: b, backgroundColor: col, borderWidth: 0.25 * u, borderColor: RENK.beyaz, alignItems: 'center', justifyContent: 'center' }}>
        <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '800', fontSize: b * 0.6 }}>{who[0].toLocaleUpperCase('tr-TR')}</Text>
      </View> : null}
    </View>
  );
}
function CenterBox({ u, label, children, drag, cref, nabiz }) {
  return (
    <DrawSource drag={drag}>
      <View ref={cref} collapsable={false} style={[styles.box, { borderRadius: 1.5 * u, paddingVertical: 1.1 * u }]}>
        <Frame9 src={DOKU.deri} k={2.2 * u} />
        {children}
        {label ? <Text allowFontScaling={false} style={[styles.boxLbl, { fontSize: 2 * u, marginTop: 0.7 * u }]}>{label}</Text> : null}
        {nabiz ? <Nabiz u={u} r={1.5} pay={0.3} /> : null}
      </View>
    </DrawSource>
  );
}


// ---------- ayarlar ve kurallar pencereleri (lobi ve masa ortak) ----------
const QP_HANDS = ['any', 1, 2, 4, 8, 12];
const ANY = 'Fark etmez';
const QP_PEN = [['rekor', 'Rekorlu'], ['okeyCal', 'Okey çaldırma cezası'], ['herTas', 'Her taş cezası'], ['yanAc', 'Yandan açtırma cezası'], ['gosterge', 'Gösterge']];
const qpOf = st => ({ hands: 'any', team: 'any', hard: 'any', mode: 'any', pen: {}, ...(st.qp || {}) });
// açma/kapama düğmesi (web'deki st-sw)
function Switch({ u, on, onPress }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ width: 9.6 * u, height: 5.5 * u }}>
      <Image source={on ? DOKU.ui.acik : DOKU.ui.kapali} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
    </Pressable>
  );
}
function StRow({ u, ic, label, children }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 0.9 * u, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)', gap: 0.9 * u }}>
      <Text allowFontScaling={false} style={{ fontSize: 2.8 * u, width: 3.6 * u, textAlign: 'center', color: C.amber }}>{ic}</Text>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: C.ink, fontWeight: '800', fontSize: 2.4 * u }}>{label}</Text>
      {children}
    </View>
  );
}
const stArrow = u => ({ width: 9 * u, height: 6.4 * u, borderRadius: 1.2 * u, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' });
function StPick({ u, title, val, onPrev, onNext, pen }) {
  // ceza seçicileri Masa Filtrele'deki gibi: Açık yeşil, Kapalı kırmızı
  const pt = pen && val === 'Açık' ? { bg: 'rgba(40,140,90,0.35)', fg: RENK.yesil } : pen && val === 'Kapalı' ? { bg: 'rgba(140,40,40,0.32)', fg: '#ff9a9a' } : null;
  return (
    <View style={{ marginBottom: 0.8 * u }}>
      <Text allowFontScaling={false} style={{ color: RENK.metin, fontSize: 2.4 * u, textAlign: 'center', marginBottom: 0.3 * u }}>{title}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.8 * u }}>
        <ArrowBtn u={u} dir={-1} s={6.6 * u} onPress={onPrev} />
        <SlotBox u={u} label={val} onPress={onNext} fs={3.2 * u} font={NUM_FONT} />
        <ArrowBtn u={u} dir={1} s={6.6 * u} onPress={onNext} />
      </View>
    </View>
  );
}
// ---------- ayarlar ve kurallar pencereleri (lobi ve masa ortak) — web'deki düzen ----------
// ---------- mağazada puanlama ----------
// Ayarlar'daki düğme iki mağazada da çalışır. Kendiliğinden çıkan pencere yalnız Android'de: Apple kendi penceresi dışında puan istemeyi yasaklıyor.
// Kurallar: ödül verilmez, "beğendin mi" diye sorulmaz; yalnız oyunu kazanıp lobiye dönünce, 5 oyundan sonra, en çok 2 kez (arada 14 gün) sorulur.
const PUAN = { kazandi: false, ANAHTAR: 'okey101.puanla', ARA: 14 * 86400e3 };
function magazadaPuanla() {
  AsyncStorage.setItem(PUAN.ANAHTAR, JSON.stringify({ n: 9 })).catch(() => {});   // bir daha sorma
  if (Platform.OS === 'ios') { Linking.openURL('https://apps.apple.com/app/id6839394899?action=write-review').catch(() => {}); return; }
  Linking.openURL('market://details?id=com.kahveusulu.okey101').catch(() => Linking.openURL('https://play.google.com/store/apps/details?id=com.kahveusulu.okey101').catch(() => {}));
}
async function puanSorulsunMu(oyun) {
  if (Platform.OS === 'ios' || !PUAN.kazandi || oyun < 5) return false;
  PUAN.kazandi = false; let k = {}; try { k = JSON.parse(await AsyncStorage.getItem(PUAN.ANAHTAR)) || {}; } catch (e) { /* kayıt yok */ }
  if ((k.n || 0) >= 2 || Date.now() - (k.t || 0) < PUAN.ARA) return false;
  await AsyncStorage.setItem(PUAN.ANAHTAR, JSON.stringify({ n: (k.n || 0) + 1, t: Date.now() })).catch(() => {});
  return true;
}
// Müzik / Ses / Titreşim anahtarları: Ayarlar'da üçü, oyundaki Masa penceresinde Ses ve Titreşim (müzik masada çalmaz). Açınca örnek ses / titreşim verir.
function SesAnahtar({ u, set, saveSet, masada }) {
  const ses = set.sound !== false, tit = set.vibrate !== false;
  const l = [
    [SIMGE.nota, 'Müzik', !!set.music, () => saveSet({ ...set, music: !set.music })],
    [SIMGE.hoparlor, 'Ses', ses, () => { saveSet({ ...set, sound: !ses }); if (!ses) sfx('turn'); }],
    [SIMGE.titresim, 'Titreşim', tit, () => { saveSet({ ...set, vibrate: !tit }); if (!tit) buzz(); }],
  ];
  return (
    <View style={[{ flexDirection: 'row', gap: 1.4 * u }, masada ? { alignSelf: 'center', marginTop: 1.8 * u } : { marginBottom: 0.7 * u }]}>
      {(masada ? l.slice(1) : l).map(([ic, ad, on, bas]) => (
        <Pressable key={ad} onPress={bas} style={[{ height: 8 * u, flexDirection: 'row', alignItems: 'center', gap: 0.8 * u, paddingHorizontal: 1.6 * u, borderRadius: 1.6 * u, borderWidth: 1, borderColor: 'rgba(255,215,122,0.35)', backgroundColor: 'rgba(0,0,0,0.3)' }, masada ? { width: 36 * u } : { flex: 1 }]}>
          <Simge src={ic} s={5.4 * u} />
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: C.ink, fontWeight: '800', fontSize: 3 * u }}>{ad}</Text>
          <Switch u={u} on={on} onPress={bas} />
        </Pressable>
      ))}
    </View>
  );
}
const ayBas = u => ({ color: RENK.altinBaslik, fontWeight: '900', fontSize: 2.8 * u, marginBottom: 0.8 * u, textAlign: 'center' });   // Ayarlar'da bölüm başlığı
function SettingsModal({ u, visible, koru, set, saveSet, onClose, onRules, onHowto, onGizlilik, onLogout }) {
  const q = qpOf(set);
  const putQ = (k, v) => saveSet({ ...set, qp: { ...q, [k]: v } });
  const tri = [undefined, true, false];   // fark etmez → olsun → olmasın
  const [sek, setSek] = useState('hemen');   // sekme: hemen oyna ayarları / ses ve hesap
  const [ask, setAsk] = useState(false);   // çıkış onayı
  const [krt, setKrt] = useState(null);    // hesap kurtarma: { kod, msg, bekle }
  const [kodBekle, kodSay] = useGeriSay();   // yeni kod istemeye kalan saniye
  const [hk, setHk] = useState(null);      // hesabını koru: { durum, apple, email, sifre, sifre2, msg, bekle }
  const hkAc = async () => {
    setHk({ yukleniyor: true });
    const [d, a] = await Promise.all([N.hesapDurumu().catch(() => null), appleVar()]);
    setHk({ durum: d || {}, apple: a, email: '', sifre: '', sifre2: '' });
  };
  useEffect(() => { if (visible && koru) hkAc(); }, [visible, koru]);   // hatırlatmadan gelindi: doğrudan "Hesabını Koru" açılır
  const hkEposta = async () => {
    const em = (hk.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { setHk(k => ({ ...k, msg: 'Geçerli bir e-posta yaz.' })); return; }
    setHk(k => ({ ...k, bekle: true, msg: '' }));
    try {
      await N.epostaBagla(em); kodSay(KOD_ARA);
      setHk(k => ({ ...k, bekle: false, tamam: false, kodIcin: em, yeniBag: true, kod: '', msg: em + ' adresine onay kodu gönderdik. Kodu yazıp onaylamadan e-posta hesabına bağlanmaz. Gelmezse gereksiz (spam) klasörüne bak.' }));
    } catch (e) { if (e.bekle) kodSay(e.bekle); setHk(k => ({ ...k, bekle: false, msg: e.message, ...(e.bekle ? { kodIcin: em, yeniBag: true, kod: '' } : {}) })); }   // az önce kod gitmiş: o kod girilebilsin
  };
  const hkKodGonder = async (em) => {
    setHk(k => ({ ...k, bekle: true, msg: '' }));
    try { if (hk.yeniBag) await N.epostaBaglaKodTekrar(em); else await N.epostaKodGonder(em); kodSay(KOD_ARA); setHk(k => ({ ...k, bekle: false, kodIcin: em, kod: '', msg: em + ' adresine onay kodu gönderdik. Gelmezse gereksiz (spam) klasörüne bak.' })); }
    catch (e) { if (e.bekle) kodSay(e.bekle); setHk(k => ({ ...k, bekle: false, msg: e.message, ...(e.bekle ? { kodIcin: em } : {}) })); }
  };
  const hkKodDogrula = async () => {
    setHk(k => ({ ...k, bekle: true, msg: '' }));
    try {
      const y = hk.yeniBag ? await N.epostaBaglaOnay(hk.kodIcin, hk.kod) : await N.epostaKodDogrula(hk.kodIcin, hk.kod), hed = (String(y || '').match(/Hediyen: .*$/) || [''])[0];
      setHk(k => ({ ...k, bekle: false, kodIcin: null, yeniBag: false, tamam: true, msg: 'E-postan bağlandı ve onaylandı. Hesabın güvende.' + (hed ? ' ' + hed : ''), durum: { ...k.durum, eposta: k.kodIcin, dogrulandi: true } }));
    }
    catch (e) { setHk(k => ({ ...k, bekle: false, msg: e.message })); }
  };
  const hkApple = async () => {
    try {
      const j = await appleJeton(); if (!j) return;
      setHk(k => ({ ...k, bekle: true, msg: '' }));
      const y = await N.appleIle(j, true), hed = (String(y || '').match(/Hediyen: .*$/) || [''])[0];
      setHk(k => ({ ...k, bekle: false, tamam: true, msg: 'Hesabın Apple hesabına bağlandı. Başka telefondan "Apple ile Giriş" diyerek aynı hesaba girersin.' + (hed ? ' ' + hed : ''), durum: { ...k.durum, apple: true } }));
    } catch (e) { setHk(k => ({ ...k, bekle: false, msg: e.message })); }
  };
  const [gb, setGb] = useState(null);      // hata/öneri bildir: { tur, metin, msg, bekle, tamam }
  const [gbList, setGbList] = useState(null);   // yönetici: gelen bildirimler (null: kapalı)
  const [yonetici, setYonetici] = useState(false);
  useEffect(() => { if (visible && !L.MODE.offline) N.geriBildirimler().then(r => setYonetici(Array.isArray(r))).catch(() => {}); }, [visible]);
  const gbGonder = async () => {
    const m = (gb.metin || '').trim();
    if (m.length < 3) { setGb(k => ({ ...k, msg: 'Biraz daha ayrıntı yaz.' })); return; }
    setGb(k => ({ ...k, bekle: true, msg: '' }));
    const surum = surumYazi();
    const r = await N.geriBildirim(gb.tur, m, surum, Platform.OS + ' ' + (Platform.Version || ''));
    setGb(k => ({ ...k, bekle: false, tamam: !!(r && r.ok), msg: (r && r.msg) || 'Gönderilemedi, internetini kontrol et.' }));
  };
  useEffect(() => { if (!visible) { setAsk(false); setKrt(null); setGb(null); setGbList(null); setHk(null); } }, [visible]);
  const kurtarGonder = async () => {
    setKrt(k => ({ ...k, bekle: true, msg: '' }));
    try {
      await N.kurtar(krt.kod);
      setKrt(k => ({ ...k, bekle: false, tamam: true, msg: 'Hesabın geri geldi! Oyun yeniden açılıyor…' }));
      setTimeout(() => { if (Platform.OS === 'web') { try { window.location.reload(); } catch (e) {} } else restartNow(); }, 1500);
    } catch (e) { setKrt(k => ({ ...k, bekle: false, msg: e.message || 'Olmadı, tekrar dene.' })); }
  };
  return (
    <Sheet visible={visible}>
      <View style={styles.modalBg}>
        {ask ? (
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 20, elevation: 20, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
            <View style={[styles.modal, { width: '56%', ...PEN(u), alignItems: 'center' }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
              <KapatX u={u} onPress={() => setAsk(false)} />
              <Baslik u={u}>Çıkış Yap</Baslik>
              <Text allowFontScaling={false} style={{ color: RENK.metin, fontSize: 2.8 * u, textAlign: 'center' }}>Giriş ekranına dönülecek. Oradan başka bir hesapla ya da misafir olarak girebilirsin.</Text>
              <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontSize: 2.6 * u, textAlign: 'center', marginTop: u }}>Misafir hesabındaki çiplerin ve ilerlemen bu telefonda saklı kalır, silinmez.</Text>
              <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 2.2 * u }}>
                <Btn u={u} kirmizi label="Çıkış Yap" onPress={() => { setAsk(false); onLogout(); }} style={{ minWidth: 22 * u }} />
                <Btn u={u} label="Vazgeç" onPress={() => setAsk(false)} style={{ minWidth: 22 * u }} />
              </View>
            </View>
          </View>
        ) : null}
        {hk ? (
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 20, elevation: 20, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'flex-start', paddingTop: 3.4 * u }}>
            <View style={[styles.modal, { width: '72%', ...PEN(u), alignItems: 'center' }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
              <KapatX u={u} onPress={() => setHk(null)} />
              <Baslik u={u} style={{ marginBottom: 0 }}>Hesabını Koru</Baslik>
              {hk.yukleniyor ? <Text allowFontScaling={false} style={{ color: RENK.metin, fontSize: 2.6 * u, marginTop: u }}>Bekle…</Text> : <>
                <Text allowFontScaling={false} style={{ color: hk.durum.eposta || hk.durum.apple ? RENK.onay : RENK.altinBaslik, fontSize: 2.4 * u, textAlign: 'center', marginTop: 0.6 * u }}>
                  {hk.durum.eposta || hk.durum.apple
                    ? 'Hesabın korunuyor: ' + [hk.durum.eposta && 'e-posta (' + hk.durum.eposta + (hk.durum.dogrulandi ? '' : ', onaylanmadı') + ')', hk.durum.apple && 'Apple'].filter(Boolean).join(' ve ') + '. Telefon değişse de bununla girersin.'
                    : 'Misafir hesaptasın. Telefon değişir ya da uygulama silinirse hesabın kaybolabilir. E-postanı bağla: şifre yok, her girişte e-postana kod gelir.'}</Text>
                {hk.kodIcin ? (
                  <View style={{ flexDirection: 'row', gap: u, marginTop: 1.2 * u, alignItems: 'center' }}>
                    <View style={{ width: 30 * u, height: 7.5 * u, borderRadius: 1.2 * u, borderWidth: Math.max(2, 0.35 * u), borderColor: RENK.onay, backgroundColor: RENK.zemin }}>
                      <TextInput value={hk.kod || ''} onChangeText={v => setHk(e => ({ ...e, kod: v.replace(/\D/g, '').slice(0, 8) }))} placeholder="Onay kodu" placeholderTextColor="#8a7458" keyboardType="number-pad" textContentType="oneTimeCode"
                        style={{ flex: 1, color: RENK.altin, fontSize: 3.4 * u, textAlign: 'center', letterSpacing: 0.6 * u, outlineStyle: 'none', ...kutuYazi() }} />
                    </View>
                    <Btn u={u} pri label={hk.bekle ? 'Bekle…' : 'Onayla'} onPress={() => { if (!hk.bekle && (hk.kod || '').length >= 6) hkKodDogrula(); }} style={{ minWidth: 16 * u }} />
                    <Btn u={u} label={kodBekle ? 'Tekrar gönder: ' + kodBekle + ' sn' : 'Kodu tekrar gönder'} disabled={kodBekle > 0} onPress={() => { if (!hk.bekle) hkKodGonder(hk.kodIcin); }} style={{ minWidth: 30 * u, opacity: kodBekle ? 0.65 : 1 }} />
                  </View>
                ) : hk.durum.eposta && !hk.durum.dogrulandi ? <Btn u={u} pri label="E-postamı onayla (kod gönder)" onPress={() => { if (!hk.bekle) hkKodGonder(hk.durum.eposta); }} style={{ marginTop: 1.2 * u }} /> : null}
                {hk.apple && !hk.durum.apple ? <Btn u={u} pri label=" Apple ile Bağla" onPress={() => { if (!hk.bekle) hkApple(); }} style={{ marginTop: 1.2 * u, minWidth: 36 * u }} /> : null}
                <View style={{ flexDirection: 'row', gap: u, marginTop: 1.2 * u, alignSelf: 'stretch' }}>
                  {[['email', hk.durum.eposta ? 'Yeni e-posta adresin' : 'E-posta adresin', false]].map(([k, ph, gizli]) => (
                    <View key={k} style={{ flex: 1, height: 7 * u, borderRadius: 1.2 * u, borderWidth: Math.max(2, 0.35 * u), borderColor: RENK.cerceve, backgroundColor: RENK.zemin }}>
                      <TextInput value={hk[k] || ''} onChangeText={v => setHk(e => ({ ...e, [k]: v }))} placeholder={ph} placeholderTextColor="#8a7458" secureTextEntry={gizli}
                        autoCapitalize="none" autoCorrect={false} keyboardType={k === 'email' ? 'email-address' : 'default'}
                        style={{ flex: 1, color: RENK.altin, fontSize: 2.6 * u, paddingHorizontal: 1.2 * u, outlineStyle: 'none', ...kutuYazi() }} />
                    </View>
                  ))}
                </View>
                {hk.msg ? <Text allowFontScaling={false} style={{ color: hk.tamam ? RENK.onay : RENK.kirmizi, fontSize: 2.4 * u, marginTop: u, textAlign: 'center' }}>{hk.msg}</Text> : null}
                <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 1.4 * u }}>
                  <Btn u={u} pri={!hk.apple || hk.durum.apple} label={hk.bekle ? 'Bekle…' : (hk.durum.eposta ? 'E-postayı Değiştir (kod gönder)' : 'E-posta Bağla (kod gönder)')} onPress={() => { if (!hk.bekle && (!hk.kodIcin || (hk.email || '').trim().toLowerCase() !== hk.kodIcin)) hkEposta(); }} style={{ minWidth: 28 * u }} />
                  <Btn u={u} label="Kapat" onPress={() => setHk(null)} style={{ minWidth: 18 * u }} />
                </View>
                <Pressable onPress={() => setHk(k => ({ ...k, silSor: true }))} style={{ marginTop: 1.2 * u }}>
                  <Text allowFontScaling={false} style={{ color: RENK.kirmizi, fontSize: 2.2 * u, textDecorationLine: 'underline' }}>Hesabımı kalıcı olarak sil</Text>
                </Pressable>
                {hk.silSor ? (
                  <View style={{ marginTop: u, alignItems: 'center' }}>
                    <Text allowFontScaling={false} style={{ color: RENK.altinBaslik, fontSize: 2.4 * u, textAlign: 'center' }}>Çiplerin, seviyen, arkadaşların ve mesajların tamamen silinir, geri alınamaz. Emin misin?</Text>
                    <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 0.8 * u }}>
                      <Btn u={u} kirmizi label="Evet, hesabımı sil" onPress={async () => { try { await N.hesapSil(hk.durum.apple && await N.appleIptalGerek() ? await appleKod() : null); try { await AsyncStorage.clear(); } catch (e) {} setHk(k => ({ ...k, silSor: false, tamam: true, msg: 'Hesabın silindi. Oyun yeniden açılıyor…' })); setTimeout(() => { if (Platform.OS === 'web') { try { window.location.reload(); } catch (e) {} } else restartNow(); }, 1500); } catch (e) { setHk(k => ({ ...k, msg: e.message })); } }} style={{ borderColor: 'rgba(255,107,94,0.8)' }} />
                      <Btn u={u} label="Vazgeç" onPress={() => setHk(k => ({ ...k, silSor: false }))} />
                    </View>
                  </View>
                ) : null}
              </>}
            </View>
          </View>
        ) : null}
        {gb ? (
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 20, elevation: 20, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'flex-start', paddingTop: 3.4 * u }}>
            <View style={[styles.modal, { width: '70%', ...PEN(u), alignItems: 'center' }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
              <KapatX u={u} onPress={() => setGb(null)} />
              <Baslik u={u}>Hata / Öneri Bildir</Baslik>
              <Text allowFontScaling={false} style={{ color: RENK.metin, fontSize: 2.4 * u, textAlign: 'center' }}>Oyunda bir hata gördüysen ya da bir şeyin değişmesini istiyorsan yaz, doğrudan bize ulaşır.</Text>
              <Pressable onPress={() => Linking.openURL('mailto:kahveusulu101@gmail.com').catch(() => {})} hitSlop={8} style={{ marginTop: 0.5 * u }}><Text allowFontScaling={false} style={{ color: RENK.krem, fontSize: 2.4 * u, textAlign: 'center' }}>E-posta: <Text style={{ color: RENK.altin, fontWeight: '900', textDecorationLine: 'underline' }}>kahveusulu101@gmail.com</Text></Text></Pressable>
              <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 1.4 * u }}>
                <Btn u={u} pri={gb.tur === 'hata'} icon={SIMGE.bocek} label="Hata" onPress={() => setGb(k => ({ ...k, tur: 'hata' }))} style={{ minWidth: 20 * u }} />
                <Btn u={u} pri={gb.tur === 'oneri'} icon={DOKU.ampul} label="Öneri" onPress={() => setGb(k => ({ ...k, tur: 'oneri' }))} style={{ minWidth: 20 * u }} />
              </View>
              <View style={{ marginTop: 1.4 * u, alignSelf: 'stretch', height: 16 * u, borderRadius: 1.4 * u, borderWidth: Math.max(2, 0.4 * u), borderColor: RENK.cerceve, backgroundColor: RENK.zemin }}>
              <TextInput value={gb.metin || ''} onChangeText={t => setGb(k => ({ ...k, metin: t.slice(0, 1500) }))} multiline maxLength={1500}
                placeholder={gb.tur === 'hata' ? 'Ne oldu? Hangi ekranda, ne yaparken?' : 'Neyin nasıl olmasını istersin?'} placeholderTextColor="#8a7458"
                style={{ flex: 1, color: RENK.altin, fontSize: 2.8 * u, padding: 1.2 * u, textAlignVertical: 'top', outlineStyle: 'none', ...kutuYazi() }} />
              </View>
              {gb.msg ? <Text allowFontScaling={false} style={{ color: gb.tamam ? RENK.onay : RENK.kirmizi, fontSize: 2.6 * u, marginTop: u, textAlign: 'center' }}>{gb.msg}</Text> : null}
              <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 1.6 * u }}>
                {gb.tamam ? null : <Btn u={u} pri label={gb.bekle ? 'Gönderiliyor…' : 'Gönder'} onPress={() => { if (!gb.bekle) gbGonder(); }} style={{ minWidth: 22 * u }} />}
                <Btn u={u} label={gb.tamam ? 'Kapat' : 'Vazgeç'} onPress={() => setGb(null)} style={{ minWidth: 22 * u }} />
              </View>
            </View>
          </View>
        ) : null}
        {gbList ? (
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 20, elevation: 20, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
            <View style={[styles.modal, { width: '86%', height: '90%', ...PEN(u) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
              <KapatX u={u} onPress={() => setGbList(null)} />
              <Baslik u={u}>{'Gelen Bildirimler (' + gbList.filter(x => x.durum === 'yeni').length + ' yeni)'}</Baslik>
              <ScrollView style={{ flex: 1 }}>
                {gbList.length ? gbList.map(x => (
                  <View key={x.id} style={{ backgroundColor: x.durum === 'yeni' ? 'rgba(255,214,120,0.12)' : 'rgba(0,0,0,0.25)', borderRadius: 1.2 * u, padding: 1.2 * u, marginBottom: 0.8 * u }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: u }}>
                      <Text allowFontScaling={false} style={{ color: x.tur === 'hata' ? RENK.kirmizi : x.tur === 'sikayet' ? '#f3b33d' : RENK.onay, fontSize: 2.4 * u }}>{x.tur === 'hata' ? 'Hata' : x.tur === 'sikayet' ? 'Şikâyet' : 'Öneri'}</Text>
                      <Text allowFontScaling={false} style={{ color: RENK.altin, fontSize: 2.4 * u, flex: 1 }}>{(x.ad || '?') + ' · ' + new Date(x.zaman).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
                      {x.durum === 'yeni' ? <Btn u={u} sm label="Okundu" onPress={async () => { await N.geriBildirimIsaretle(x.id, 'okundu'); setGbList(l => l.map(y => y.id === x.id ? { ...y, durum: 'okundu' } : y)); }} /> : <Text allowFontScaling={false} style={{ color: RENK.kutuIpucu, fontSize: 2 * u }}>okundu</Text>}
                    </View>
                    <Text allowFontScaling={false} style={{ color: RENK.metin, fontSize: 2.6 * u, marginTop: 0.5 * u }}>{x.metin}</Text>
                    {x.surum || x.cihaz ? <Text allowFontScaling={false} style={{ color: RENK.kutuIpucu, fontSize: 2 * u, marginTop: 0.3 * u }}>{[x.surum && 'sürüm ' + x.surum, x.cihaz].filter(Boolean).join(' · ')}</Text> : null}
                  </View>
                )) : <Text allowFontScaling={false} style={{ color: RENK.metin, fontSize: 2.6 * u }}>Henüz bildirim yok.</Text>}
              </ScrollView>
            </View>
          </View>
        ) : null}
        {krt ? (
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 20, elevation: 20, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'flex-start', paddingTop: 4 * u }}>
            <View style={[styles.modal, { width: '60%', ...PEN(u), alignItems: 'center' }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
              <KapatX u={u} onPress={() => setKrt(null)} />
              <Baslik u={u}>Hesap Kurtar</Baslik>
              <Text allowFontScaling={false} style={{ color: RENK.metin, fontSize: 2.6 * u, textAlign: 'center' }}>Eski hesabına dönmek için sana verilen kurtarma kodunu yaz.</Text>
              <TextInput value={krt.kod || ''} onChangeText={t => setKrt(k => ({ ...k, kod: t.toUpperCase() }))} autoCapitalize="characters" autoCorrect={false} placeholder="KOD" placeholderTextColor="#8a7458"
                style={{ marginTop: 1.6 * u, width: '70%', height: 8 * u, borderRadius: 1.4 * u, borderWidth: 0.4 * u, borderColor: '#c99a3e', backgroundColor: RENK.zemin, color: RENK.altin, fontSize: 4 * u, textAlign: 'center', letterSpacing: 0.6 * u, ...kutuYazi() }} />
              {krt.msg ? <Text allowFontScaling={false} style={{ color: krt.tamam ? RENK.onay : RENK.kirmizi, fontSize: 2.6 * u, marginTop: u, textAlign: 'center' }}>{krt.msg}</Text> : null}
              <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 2 * u }}>
                <Btn u={u} pri label={krt.bekle ? 'Bekle…' : 'Kurtar'} onPress={() => { if (!krt.bekle && !krt.tamam && (krt.kod || '').length >= 6) kurtarGonder(); }} style={{ minWidth: 22 * u }} />
                <Btn u={u} label="Vazgeç" onPress={() => setKrt(null)} style={{ minWidth: 22 * u }} />
              </View>
            </View>
          </View>
        ) : null}
        <View style={[styles.modal, { width: '84%', height: '92%', maxHeight: 92 * u, ...PEN(u) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
          <KapatX u={u} onPress={onClose} />
          <Baslik u={u}>Ayarlar</Baslik>
          <Sekmeler u={u} list={[['hemen', 'Hemen Oyna Ayarları'], ['ses', 'Ses ve Hesap']]} sec={sek} onSec={setSek} style={{ marginBottom: 1.4 * u, paddingHorizontal: 12 * u }} />
          <ScrollView key={sek} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: sek === 'ses' ? 'space-between' : 'flex-start' }}>
            {sek === 'ses' ? <>
              <View>
                <SesAnahtar u={u} set={set} saveSet={saveSet} />
                <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: C.muted, fontSize: 2.2 * u, textAlign: 'center' }}>Müzik yalnız lobide çalar.{Platform.OS === 'ios' ? ' iPhone sessiz moddayken oyunun sesi de çıkmaz.' : ' Telefonun medya sesi kısıksa oyunun sesi çıkmaz.'}</Text>
              </View>
              <View>
                <Text allowFontScaling={false} style={ayBas(u)}>Hesabım</Text>
                <View style={{ flexDirection: 'row', gap: 1.4 * u }}>
                  {L.MODE.offline ? null : <Btn u={u} icon={SIMGE.kilit} label="Hesabını Koru" onPress={hkAc} style={{ flex: 1 }} />}
                  <Btn u={u} label="Hesap Kurtar" onPress={() => setKrt({ kod: '' })} style={{ flex: 1 }} />
                  {onLogout ? <Btn u={u} label="Çıkış Yap" onPress={() => setAsk(true)} style={{ flex: 1 }} /> : null}
                </View>
              </View>
              <View>
                <Text allowFontScaling={false} style={ayBas(u)}>Yardım</Text>
                <View style={{ flexDirection: 'row', gap: 1.4 * u }}>
                  <Btn u={u} label="Kurallar" onPress={onRules} style={{ flex: 1 }} />
                  <Btn u={u} label="Nasıl Oynanır?" onPress={onHowto} style={{ flex: 1 }} />
                  <Btn u={u} label="Gizlilik" onPress={onGizlilik} style={{ flex: 1 }} />
                </View>
                <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 1.2 * u }}>
                  <Btn u={u} icon={SIMGE.bocek} label="Hata / Öneri Bildir" onPress={() => setGb({ tur: 'hata', metin: '' })} style={{ flex: 1 }} />
                  <Btn u={u} label="Oyunu Puanla" onPress={magazadaPuanla} style={{ flex: 1 }} />
                  {yonetici ? <Btn u={u} icon={SIMGE.kutu} label="Gelen Bildirimler" onPress={async () => { const r = await N.geriBildirimler(); setGbList(Array.isArray(r) ? r : []); }} style={{ flex: 1 }} /> : null}
                </View>
              </View>
            </> : <>
            <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.4 * u, textAlign: 'center', marginBottom: 0.4 * u }}>Hemen Oyna dediğinde masa bu özelliklerle seçilir ya da açılır.</Text>
            <View style={{ flexDirection: 'row', gap: 2 * u }}>
              <View style={[styles.stBox, { borderRadius: 1.6 * u, padding: 1.6 * u, paddingVertical: 0.7 * u }]}>
                <StPick u={u} title="El sayısı" val={q.hands === 'any' ? ANY : q.hands + ' El'} onPrev={() => putQ('hands', cyc(QP_HANDS, q.hands, -1))} onNext={() => putQ('hands', cyc(QP_HANDS, q.hands, 1))} />
                <StPick u={u} title="Tek / Eşli" val={q.team === 'any' ? ANY : q.team ? 'Eşli' : 'Tek'} onPrev={() => putQ('team', cyc([false, 'any', true], q.team, -1))} onNext={() => putQ('team', cyc([false, 'any', true], q.team, 1))} />
                <StPick u={u} title="Yardımlı / Yardımsız" val={q.hard === 'any' ? ANY : q.hard ? 'Yardımsız' : 'Yardımlı'} onPrev={() => putQ('hard', cyc([false, 'any', true], q.hard, -1))} onNext={() => putQ('hard', cyc([false, 'any', true], q.hard, 1))} />
                <StPick u={u} title="Katlamalı / Katlamasız" val={q.mode === 'any' ? ANY : q.mode === 'katlamali' ? 'Katlamalı' : 'Katlamasız'} onPrev={() => putQ('mode', cyc(['katlamali', 'any', 'klasik'], q.mode, -1))} onNext={() => putQ('mode', cyc(['katlamali', 'any', 'klasik'], q.mode, 1))} />
                {QP_PEN.slice(0, 1).map(([k, n]) => {   // oklarla: fark etmez → açık → kapalı
                  const v = q.pen[k] === undefined ? 'any' : q.pen[k];
                  const go = d => { const nv = cyc([false, 'any', true], v, d), np = { ...q.pen, [k]: nv }; if (k === 'herTas' && nv === true) np.yanAc = true; if (k === 'yanAc' && nv === false) np.herTas = false; putQ('pen', np); };
                  return <StPick key={k} u={u} pen title={n} val={v === 'any' ? ANY : v ? 'Açık' : 'Kapalı'} onPrev={() => go(-1)} onNext={() => go(1)} />;
                })}
              </View>
              <View style={[styles.stBox, { borderRadius: 1.6 * u, padding: 1.6 * u, paddingVertical: 0.7 * u }]}>
                {QP_PEN.slice(1).map(([k, n]) => {   // oklarla: fark etmez → açık → kapalı
                  const v = q.pen[k] === undefined ? 'any' : q.pen[k];
                  const go = d => { const nv = cyc([false, 'any', true], v, d), np = { ...q.pen, [k]: nv }; if (k === 'herTas' && nv === true) np.yanAc = true; if (k === 'yanAc' && nv === false) np.herTas = false; putQ('pen', np); };
                  return <StPick key={k} u={u} pen title={n} val={v === 'any' ? ANY : v ? 'Açık' : 'Kapalı'} onPrev={() => go(-1)} onNext={() => go(1)} />;
                })}
              </View>
            </View>
            </>}
          </ScrollView>
          <View style={{ alignItems: 'center', marginTop: 1.4 * u }}><Btn u={u} pri label="Tamam" onPress={onClose} style={{ minWidth: 40 * u }} /></View>
        </View>
      </View>
    </Sheet>
  );
}
// gizlilik metni: tek kaynak src/gizlilik.json (internet sayfası da ondan üretilir)
function GizlilikMetni({ u }) {
  const madde = (t) => {   // "Başlık: açıklama" biçimindeki maddelerin başlığı koyu
    const m = /^([^.:]{2,28}): (.+)$/.exec(t);
    return m && !/\/|›/.test(m[1]) ? <><Text style={{ fontWeight: '900', color: RENK.altin }}>{m[1]}: </Text>{m[2]}</> : t;
  };
  return (
    <View>
      <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2 * u, textAlign: 'center' }}>Son güncelleme: {GIZLILIK.tarih}</Text>
      <Text allowFontScaling={false} style={[styles.ruleLi, { fontSize: 2.2 * u, marginTop: 1 * u }]}>{GIZLILIK.giris}</Text>
      {GIZLILIK.bolum.map((b, k) => (
        <View key={k}>
          <Text allowFontScaling={false} style={[styles.stH, { fontSize: 2.6 * u, marginTop: 1.6 * u }]}>{b.t}</Text>
          {b.i.map((t, j) => <Text key={j} allowFontScaling={false} style={[styles.ruleLi, { fontSize: 2.2 * u, marginTop: 0.6 * u }]}>• {madde(t)}</Text>)}
        </View>
      ))}
      <Pressable onPress={() => Linking.openURL(GIZLILIK.adres).catch(() => {})} hitSlop={8} style={{ alignSelf: 'center', marginTop: 2 * u, marginBottom: u }}>
        <Text allowFontScaling={false} style={{ color: '#9fd0ff', fontSize: 2.2 * u, textDecorationLine: 'underline' }}>İnternet sayfasında aç</Text>
      </Pressable>
    </View>
  );
}
function RulesModal({ u, visible, onClose, howto, giz }) {
  return (
      <Sheet visible={visible}>
        <View style={styles.modalBg}>
          <View style={[styles.modal, { width: '86%', maxHeight: '92%', ...PEN(u) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
            <KapatX u={u} onPress={onClose} />
            <Baslik u={u}>{giz ? 'Gizlilik Politikası' : howto ? 'Nasıl Oynanır?' : 'Kurallar'}</Baslik>
            <ScrollView>
              {giz ? <GizlilikMetni u={u} /> : howto ? HOWTO.map((t, k) => <Text key={'h' + k} allowFontScaling={false} style={[styles.ruleLi, { fontSize: 2.4 * u, marginTop: 0.9 * u }]}>• {t}</Text>)
                : RULES.map((sec, k) => (
                <View key={k}>
                  <Text allowFontScaling={false} style={[styles.stH, { fontSize: 2.6 * u, marginTop: 1.6 * u }]}>{sec.t}</Text>
                  {sec.i.map((t, j) => <Text key={j} allowFontScaling={false} style={[styles.ruleLi, { fontSize: 2.2 * u, marginTop: 0.6 * u }]}>• {t}</Text>)}
                </View>
              ))}
            </ScrollView>
            <View style={{ alignItems: 'center', marginTop: 1.6 * u }}>
              <Btn u={u} label={howto || giz ? 'Geri' : 'Kapat'} onPress={onClose} style={{ minWidth: 24 * u }} />
            </View>
          </View>
        </View>
      </Sheet>
  );
}

// EL BAŞI: kimse el açmadan Dayı masadaki cezaları ve ödülleri söyler; biri açınca balon kaybolur, kurallar alttaki küçük şeritte kalır
const SOZ_POZ = ['yardim', 'fisilti', 'kasket', 'buyur', 'kahkaha', 'bitis', 'yandan', 'sen'];
const SOZ = { torba: [], son: null };
function sozPoz() {   // hepsi çıkmadan aynı poz tekrar gelmez; az önce ilk taşı isteyen pozla da başlamaz
  if (!SOZ.torba.length) SOZ.torba = SOZ_POZ.filter(p => p !== SOZ.son);
  const k = SOZ.torba.filter(p => p !== ILK.son), l = k.length ? k : SOZ.torba;
  SOZ.son = l[Math.floor(Math.random() * l.length)]; SOZ.torba = SOZ.torba.filter(p => p !== SOZ.son);
  return SOZ.son;
}
function ModeStrip({ u, g }) {
  const c = g.cfg;
  const on = k => !c.pen || c.pen[k] !== false || (k === 'yanAc' && c.pen.herTas !== false);
  // önce cezalar, sonra ödüller
  const all = [['okeyCal', 'Okey çaldırma cezası'], ['herTas', 'Her taş cezası'], ['yanAc', 'Yandan açtırma cezası'], ['rekor', 'Rekorlu'], ['gosterge', 'Gösterge']].map(([k, t]) => ({ t, on: on(k) }));
  const modes = all.filter(m => m.on).map(m => m.t);
  const big = !c.egitim && g.phase !== 'over' && g.table.length === 0;
  const a = useRef(new Animated.Value(big ? 1 : 0)).current;
  const [goster, setGoster] = useState(big);
  const el = useRef({ no: null, poz: null });
  if (big && el.current.no !== g.handNo) el.current = { no: g.handNo, poz: sozPoz() };   // her elde başka poz
  useEffect(() => {
    if (big) { setGoster(true); a.setValue(0); Animated.spring(a, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start(); }
    else Animated.timing(a, { toValue: 0, duration: 380, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => { if (finished) setGoster(false); });
  }, [big]);
  const poz = el.current.poz, [rw, rh] = DAYI_BOY[poz] || [444, 600], dh = 36 * u;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      {/* küçük şerit: altta */}
      {modes.length ? <Animated.View style={{ position: 'absolute', left: 2.2 * u, right: 2.2 * u, bottom: 2.6 * u, alignItems: 'flex-start', opacity: a.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 0, 0], extrapolate: 'clamp' }) }}>
        <View style={{ maxWidth: '100%', height: 3 * u, borderRadius: 1.5 * u, paddingHorizontal: 1.2 * u, justifyContent: 'center', backgroundColor: 'rgba(48,22,7,0.82)', borderWidth: 1, borderColor: 'rgba(226,181,90,0.6)' }}>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: RENK.acikAltin, fontWeight: '800', fontSize: 2 * u, textAlign: 'center' }}>{modes.join(' / ')}</Text>
        </View>
      </Animated.View> : null}
      {/* Dayı ve konuşma balonu */}
      {goster && poz ? (
        <Animated.View style={{ position: 'absolute', left: 2 * u, right: 3 * u, top: (ilkTas(g) ? 7.4 : 3.6) * u, bottom: 1.6 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }) }] }}>
          <Image source={AMCA[poz]} resizeMode="contain" style={{ width: dh * rw / rh, height: dh }} />
          <View style={{ flexShrink: 1, marginLeft: 1.6 * u, maxWidth: 76 * u, backgroundColor: RENK.balon, borderRadius: 2.6 * u, borderWidth: 0.6 * u, borderColor: RENK.turuncu, paddingTop: 1.5 * u, paddingBottom: 1.9 * u, paddingHorizontal: 2 * u, shadowColor: RENK.siyah, shadowOpacity: 0.35, shadowRadius: 1.4 * u, shadowOffset: { width: 0, height: 0.5 * u }, elevation: 6 }}>
            <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: RENK.dayiBaslik, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.6 * u, lineHeight: 5 * u, textAlign: 'center', marginBottom: 0.9 * u }}>Masadaki cezalar / ödüller</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.9 * u }}>
              {all.map(m => (
                <View key={m.t} style={{ flexDirection: 'row', alignItems: 'center', gap: 0.6 * u, paddingVertical: 0.7 * u, paddingHorizontal: 1.5 * u, borderRadius: 2 * u, backgroundColor: m.on ? '#1f8a4c' : '#b3261e' }}>
                  <Text allowFontScaling={false} style={{ color: m.on ? '#c9ffd9' : '#ffd9d4', fontWeight: '900', fontSize: 2.6 * u }}>{m.on ? '✓' : '✗'}</Text>
                  <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 2.6 * u, textDecorationLine: m.on ? 'none' : 'line-through' }}>{m.t}</Text>
                </View>
              ))}
            </View>
            <View style={{ position: 'absolute', left: -2.7 * u, top: 5 * u, width: 0, height: 0, borderTopWidth: 1.8 * u, borderBottomWidth: 1.8 * u, borderRightWidth: 2.7 * u, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: RENK.turuncu }} />
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}
// yazıyı önce gizlice ölçer, sonra kutuya tam sığacak boya getirir (üç noktayla kesilmez)
function SigYazi({ t, max, w, style }) {
  const [nw, setNw] = useState(0);
  const fs = nw && w > 0 ? Math.min(max, max * w * 0.95 / nw) : max * 0.5;
  return (
    <View>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 2000, opacity: 0, flexDirection: 'row' }}><Text ufak allowFontScaling={false} onLayout={e => setNw(e.nativeEvent.layout.width)} style={[style, { fontSize: max }]}>{t}</Text></View>
      <Text ufak allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} ellipsizeMode="clip" style={[style, { fontSize: fs }]}>{t}</Text>
    </View>
  );
}
function TableInfo({ u, g, bet }) {
  const c = g.cfg;
  const boxes = [[c.team ? 'Eşli' : 'Tek'], ['El ' + Math.min(g.hands.length + (g.phase === 'over' ? 0 : 1), c.hands) + '/' + c.hands], [c.hard ? 'Yardımsız' : 'Yardımlı', false, !c.hard], [c.mode === 'katlamali' ? 'Katlamalı' : 'Katlamasız', c.mode === 'katlamali']];
  if (bet) boxes.push([L.chipFmt(bet), false, false, false, true]);
  const [h, setH] = useState(0);
  const [cw, setCw] = useState(0);
  const gap = 0.5 * u;
  const bh = h ? Math.max(1.8 * u, Math.min(4.4 * u, (h - gap * (boxes.length - 1)) / boxes.length)) : 3.4 * u;
  return (
    <View pointerEvents="none" onLayout={e => { setH(e.nativeEvent.layout.height); setCw(e.nativeEvent.layout.width); }} style={{ flex: 1, minHeight: boxes.length * 3.2 * u + gap * (boxes.length - 1), justifyContent: 'center', gap }}>
      {boxes.map(([t, red, green, mode, chip], k) => (
        <View key={t} style={{ height: bh, alignSelf: 'stretch', borderRadius: 0.9 * u, backgroundColor: red ? '#8e1f2c' : green ? '#1f63c4' : 'rgba(24,11,4,0.85)', borderWidth: 1, borderColor: red ? '#c0394a' : green ? '#8cc4ff' : chip ? 'rgba(255,200,80,0.55)' : 'rgba(255,214,140,0.3)', flexDirection: 'row', gap: 0.4 * u, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0.4 * u, overflow: 'hidden' }}>
          {chip ? <Coin s={Math.min(2.6 * u, bh * 0.6)} /> : null}
          <SigYazi t={t} max={Math.min(2.8 * u, bh * 0.62)} w={cw ? cw - 1.4 * u - (chip ? 2.8 * u : 0) : 0} style={{ color: chip ? RENK.altin : RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '800' }} />
        </View>
      ))}
    </View>
  );
}
// göstergenin üstündeki bildirim: tek bildirim, kutuya sığana kadar yazı küçülür (web'deki gibi)
function ToastBox({ u, toast }) {
  const [box, setBox] = useState(null);
  let fs = 2.2 * u;
  if (box && toast) {
    const pad = 0.6 * u, w = box.w - 2 * pad, h = box.h - 2 * pad;
    const fits = f => {
      const cpl = Math.max(1, Math.floor(w / (f * 0.56)));            // satır başına yaklaşık harf
      const words = toast.msg.split(' ');
      let lines = 1, cur = 0;
      for (const wd of words) { const n = wd.length; if (cur && cur + 1 + n > cpl) { lines++; cur = n; } else cur += (cur ? 1 : 0) + n; lines += Math.floor(Math.max(0, n - 1) / cpl); }
      return lines * f * 1.22 <= h;
    };
    while (fs > 0.9 * u && !fits(fs)) fs -= 0.1 * u;
  }
  return (
    <View pointerEvents="none" onLayout={e => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1, justifyContent: 'flex-end', overflow: 'hidden' }}>
      {toast && box ? (
        <View key={toast.id} style={[styles.toast, { borderRadius: u, padding: 0.6 * u, maxHeight: box.h }, toast.kind === 'bad' && { backgroundColor: '#7a1d22' }, toast.kind === 'good' && { backgroundColor: '#145c3c' }]}>
          <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontSize: fs, lineHeight: fs * 1.2, fontWeight: '700', textAlign: 'center' }}>{toast.msg}</Text>
        </View>
      ) : null}
    </View>
  );
}

// ---------- oyun ekranı ----------
// ceza/ödül eğitimi: dayı solda, konuşma balonu masanın altında; adımlar oyunun gerçek durumuna bakarak ilerler
// dayının resmi ortak kart içinde: sağ eli resmin kenarında bittiği için ters çevrilip kartın kenarına yaslanır
function DayiKart({ u, w = 128, poz, baslik, children, dugmeler }) {   // poz verilirse o resim (çevrilmeden), yoksa selam
  return (
    <View style={{ position: 'absolute', zIndex: 900, elevation: 90, top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.78)', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: w * u, maxWidth: '92%', backgroundColor: RENK.balon, borderRadius: 2.6 * u, borderWidth: 0.5 * u, borderColor: RENK.cerceve, paddingVertical: 2.4 * u, paddingRight: 3.4 * u, paddingLeft: 30 * u, minHeight: 40 * u, justifyContent: 'center', overflow: 'hidden' }}>
        <Image source={AMCA[poz || 'selam']} resizeMode="contain" style={{ position: 'absolute', left: 0, bottom: -0.4 * u, width: 28.2 * u, height: 38 * u, transform: [{ scaleX: poz ? 1 : -1 }] }} />
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: RENK.dayiBaslik, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.4 * u }}>{baslik}</Text>
        {children}
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 1.2 * u, marginTop: 1.6 * u }}>{dugmeler}</View>
      </View>
    </View>
  );
}
const DAYI_BOY = { bitis: [488, 600], gosterge: [440, 600], hertas: [432, 600], katla: [473, 600], okey: [380, 600], rekor: [422, 600], selam: [444, 600], yandan: [412, 600], yardim: [449, 600],
  sen: [356, 560], hadi: [344, 560], buyur: [327, 560], kahkaha: [442, 560], fisilti: [353, 560], kasket: [368, 560], isaret: [399, 560], tasat: [455, 560], yirmiiki: [413, 560] };
function Rehber({ u, ins, raf, g, k, adim, uyari, gizle, onAdim, onDers, onLeave }) {
  const eg = g && g.cfg.egitim;
  const [takildi, setTakildi] = useState(false);
  const [final, setFinal] = useState(false);
  const [odul, setOdul] = useState(null);   // eğitimi bitirme ödülü: null | { n } | 'hata'
  const tamam = () => { setFinal(true); L.egitimOdulAl(N.egitimOdul).then(r => { if (r && r.n) cipKutla(r.n); if (!canli.current) return; setOdul(r); if (r && r.n) { sfx('win'); buzz(); } }); };
  const gecti = useRef(-1), canli = useRef(true);
  useEffect(() => { canli.current = true; return () => { canli.current = false; }; }, []);
  // adım tamamlanınca bir kez not edilir ve ilerler (ekran o sırada yeniden çizilse, taş yerinden oynasa bile takılmaz)
  useEffect(() => {
    if (!eg || !adim) return;
    if (adim.son) { g.dur = true; return; }
    if (gecti.current === k || !adim.bitti || !adim.bitti(g)) return;
    gecti.current = k;
    setTimeout(() => { if (canli.current) onAdim(k + 1); }, 650);
  });
  // emniyet: ders beklenmedik bir yerde durduysa baştan deneme düğmesi çıksın
  useEffect(() => {
    if (!eg || !adim || adim.son || takildi) return;
    const t = setInterval(() => { if (g.dur && gecti.current !== k && !(adim.bitti && adim.bitti(g))) setTakildi(true); }, 2500);
    return () => clearInterval(t);
  }, [k, adim, takildi]);
  if (!eg || !adim) return null;
  const son = eg.k + 1 >= SN.DERS_SAYISI;
  const bitir = () => { const w = L.wallet(); w.egitim = true; w.egitimDers = 0; L.saveWallet(); onLeave(); };
  if (final) return (
    <DayiKart u={u} baslik="Tebrikler, artık hazırsın!" dugmeler={<>{odul && odul.n ? <OdulHapi u={u} t={'+' + L.chipFmt(odul.n) + ' çip hesabına eklendi'} style={{ alignSelf: 'center' }} /> : odul === 'hata' ? <Text allowFontScaling={false} style={{ flex: 1, alignSelf: 'center', color: RENK.kiremit, fontWeight: '800', fontSize: 2.2 * u }}>Bağlanılamadı. Çip ödülün lobiye dönünce verilecek.</Text> : null}<Btn u={u} pri label="Oynamaya Başla" onPress={bitir} /></>}>
      <Text allowFontScaling={false} style={{ color: RENK.kahveYazi, fontWeight: '800', fontSize: 2.6 * u, lineHeight: 3.4 * u, marginTop: 0.8 * u }}>
        {'Lobide her masanın üstünde kuralları yazar: Katlamalı ya da Katlamasız, Tek ya da Eşli, kaç el olduğu, Yandan açtırma cezası, Her taş cezası, Okey çaldırma cezası, Rekorlu, Gösterge.\n\n'}
        {'• Hangi kurallarla oynamak istiyorsan o masaya OTUR.\n• Masa Filtrele ile yalnız istediğin kurallardaki masaları gör.\n• Masa Aç ile kurallarını kendin seç.\n• Ceza/Ödül Bilgisi lobide, Kurallar Ayarlar\'da.'}
      </Text>
    </DayiKart>
  );
  if (gizle) return null;   // pencere açıkken (Ayarlar, Kurallar, Cezalarım) dayı ve balon pencerenin üstünde kalmasın
  const alta = !!adim.son && !takildi, kirmizi = takildi || !!uyari;
  const poz = kirmizi ? 'yardim' : adim.poz, metin = typeof adim.metin === 'function' ? adim.metin(g) : adim.metin;
  const [rw, rh] = DAYI_BOY[poz] || [444, 600], dh = Math.min(35 * u, 25.5 * u * rh / rw), dw = dh * rw / rh;
  const zemin = kirmizi ? '#fff0ec' : RENK.balon, kenar = kirmizi ? '#e5402a' : RENK.cerceve;
  return (
    <>
      <View pointerEvents="box-none" style={[{ position: 'absolute', zIndex: 490, elevation: 48 }, alta ? { left: raf.x, width: raf.w, bottom: raf.b, height: raf.h } : { left: ins.left + 23.4 * u, right: ins.right + 71 * u, bottom: 42.2 * u }]}>
        <View style={{ flex: alta ? 1 : undefined, justifyContent: 'center', backgroundColor: zemin, borderRadius: 2.2 * u, paddingVertical: 1 * u, paddingRight: 1.8 * u, paddingLeft: (alta ? 8.6 : 2.4) * u, borderWidth: 0.45 * u, borderColor: kenar, shadowColor: RENK.siyah, shadowOpacity: 0.45, shadowRadius: 8, elevation: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1 * u }}>
            <View style={{ flex: 1 }}>
              <Text allowFontScaling={false} style={{ color: RENK.kiremit, fontWeight: '900', fontSize: 2 * u }}>CEZA/ÖDÜL EĞİTİMİ {eg.k + 1}/{SN.DERS_SAYISI}</Text>
              <Text allowFontScaling={false} style={{ color: RENK.dayiBaslik, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.6 * u, marginTop: -0.2 * u }}>{eg.ad}</Text>
            </View>
            <Pressable onPress={onLeave} hitSlop={12} style={({ pressed }) => ({ alignSelf: 'flex-start', paddingHorizontal: 1.4 * u, paddingVertical: 0.6 * u, borderRadius: 1.4 * u, borderWidth: 0.25 * u, borderColor: 'rgba(160,82,45,0.55)', opacity: pressed ? 0.6 : 1 })}>
              <Text allowFontScaling={false} style={{ color: RENK.kiremit, fontWeight: '900', fontSize: 2.2 * u }}>Çık ✕</Text>
            </Pressable>
          </View>
          <Text allowFontScaling={false} style={{ color: kirmizi ? '#b3261e' : RENK.kahveYazi, fontWeight: '800', fontSize: 2.8 * u, lineHeight: 3.6 * u, marginTop: 0.3 * u }}>{takildi ? 'Bir aksilik oldu. Bu dersi baştan alalım.' : uyari || metin}</Text>
          {takildi || adim.son ? (
            <View style={{ flexDirection: 'row', gap: 1.2 * u, marginTop: 0.8 * u, justifyContent: 'flex-end' }}>
              {takildi || adim.son ? <Btn u={u} sm pri={takildi} label="Baştan dene" onPress={() => onDers(eg.k)} /> : null}
              {adim.son ? <Btn u={u} sm pri label={son ? 'Eğitimi bitir' : 'Sonraki ders ›'} onPress={() => (son ? tamam() : onDers(eg.k + 1))} /> : null}
            </View>
          ) : null}
        </View>
        {/* balonun dayıya bakan ucu */}
        {alta ? null : <View style={{ position: 'absolute', left: -2.3 * u, top: 3 * u, width: 0, height: 0, borderTopWidth: 1.8 * u, borderBottomWidth: 1.8 * u, borderRightWidth: 2.6 * u, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: zemin }} />}
      </View>
      {/* ders bitince (açılan perler görünsün diye) dayı ve balon ıstakanın üstüne iner */}
      <Image pointerEvents="none" source={AMCA[poz]} resizeMode="contain" style={{ position: 'absolute', zIndex: 500, elevation: 50, left: ins.left + (alta ? 0.6 : 0.2) * u, bottom: alta ? raf.b : 46.6 * u, width: dw, height: dh }} />
    </>
  );
}
function Game({ set, saveSet, table, onLeave, onAgain, onDers }) {
  useEkranAcik('masa');
  // profil fotoğrafları: kendi fotoğrafım her masada; online masada diğerlerininki sunucudan
  const [, setFotoT] = useState(0);
  useEffect(() => {
    FOTO.list = [L.wallet().foto || null, null, null, null];
    if (!table || !table.net) return;
    let dead = false;
    const al = async () => {
      if (!NET.masa) return;
      const r = await N.read('masalar?select=koltuk&id=eq.' + NET.masa);
      const k = r && r[0] && r[0].koltuk; if (!k || dead) return;
      const f = await N.fotolar(k); if (dead) return;
      const yuzKoy = () => { if (dead) return; const g2 = G(); FOTO.list = [0, 1, 2, 3].map(j => j === 0 ? (L.wallet().foto || null) : (f[k[(j + (NET.seat || 0)) % 4]] || (g2 && g2.players[j] && yuz(g2.players[j].name)) || null)); setFotoT(t => t + 1); };
      yuzKoy();
      const gg = G(); if (gg) gg.players.forEach((p, j) => { if (j && p && p.name && (!L.seviyeVar(p.name) || yuzEski(p.name))) N.profil(p.name).then(x => { if (x && x.ad) L.seviyeYaz(p.name, x.xp); yuzKoy(); }).catch(() => {}); });   // masadakilerin gerçek seviyesi
    };
    al(); const id = setInterval(al, 30000);
    return () => { dead = true; clearInterval(id); };
  }, []);
  const ins = useSafeAreaInsets();
  const win = useWindowDimensions();
  const [, setTick] = useState(0);
  const [rackVer, setRackVer] = useState(0);
  const [midBox, setMidBox] = useState(null), [rackX, setRackX] = useState(0), [midH, setMidH] = useState(0);
  const [seriBox, setSeriBox] = useState(null), [pairBox, setPairBox] = useState(null);   // per alanlarının boyu
  const msRef = useRef({ hand: null, s: 0, p: 0 });
  const [toasts, setToasts] = useState([]);
  const [statusMsg, setStatusMsg] = useState(null);
  // eğitim: kaçıncı adımdayız, dayının o anki ipucu (yanlış hamlede)
  const [adimK, setAdimK] = useState(0), [dersUyari, setDersUyari] = useState(null), dersT = useRef(null);
  const adimGec = useCallback((n) => { clearTimeout(dersT.current); setDersUyari(null); setAdimK(n); }, []);
  useEffect(() => () => clearTimeout(dersT.current), []);
  const [statusKind, setStatusKind] = useState('bad');
  const [big, setBig0] = useState(null);   // masanın ortasındaki büyük duyuru
  const [siraK, setSiraK] = useState(0);   // sıra bana geldi: ıstaka bir kez parlar
  const [kopuk, setKopuk] = useState(false);   // çevrimiçi oyunda sunucudan 12 sn'dir ses yok: oyuncu donmuş sanmasın
  const [duy, setDuy] = useState(null);     // ekrandaki büyük duyuru
  const duyQ = useRef([]);
  const duyEkle = useCallback((t, sub, tone, o) => {
    if (!t) return;
    duyQ.current.push({ t, sub, tone, i: o && typeof o.i === 'number' ? o.i : null, k: Date.now() + Math.random() });
    if (duyQ.current.length > 4) duyQ.current.splice(0, duyQ.current.length - 4);
    DUY.aktif = true;
    // "… elini açtı" yazısı yeni çıktıysa önce o okunur, levha ondan sonra gelir (aynı anda üç mesaj olmasın)
    clearTimeout(duyT.current);
    duyT.current = setTimeout(() => { const k = 1300 - (Date.now() - acAn.current); if (k > 0) duyT.current = setTimeout(duyGoster, k); else duyGoster(); }, 160);
  }, []);
  const acAn = useRef(0), duyT = useRef(null), duyVar = useRef(null);
  const duyGoster = useCallback(() => { if (duyVar.current) return; const n = duyQ.current.shift() || null; duyVar.current = n; DUY.aktif = !!n; setDuy(n); }, []);
  const duyBitti = useCallback(() => { duyVar.current = null; duyGoster(); }, []);
  useEffect(() => { DUY.aktif = false; return () => { DUY.aktif = false; clearTimeout(duyT.current); }; }, []);   // levha ekrandayken masadan çıkılırsa işaret açık kalmasın (yeni oyunda ıstaka parlaması ve botlar beklerdi)
  const stTur = useRef('bad'); stTur.current = statusKind;
  // ekranda ceza/ödül levhası varken parlama beklenir: levhalar bitince, oyuncu hâlâ taş çekmediyse ıstaka parlar
  const siraGoster = useCallback(() => {
    const no = () => { const x = G(); return x && x.turn === 0 && x.phase !== 'over' ? x.handNo + ':' + x.turnNo : null; }, bu = no(), t0 = Date.now();
    const bak = () => {
      if (!bu || no() !== bu) return;
      if (DUY.aktif) { if (Date.now() - t0 < 7000) setTimeout(bak, 100); return; }
      if (Date.now() - t0 < 400 || G().phase === 'draw') setSiraK(Date.now());
    };
    setTimeout(bak, 40);
  }, []);
  // el bitti: bekleyen ceza levhaları ve eski uyarı yazısı el sonu kartlarının üstüne düşmesin (bitiş levhası kalır)
  const duyBosalt = useCallback(() => { duyQ.current = duyQ.current.filter(x => x.tone === 'gold'); }, []);
  const bigBusy = useRef(0);   // ekrandaki duyurunun bitiş zamanı: yenisi onu kapatmaz, sırasını bekler
  const setBig = (m) => {
    if (!m) return setBig0(null);
    const now = Date.now(), dur = (m.short ? 350 : 520) + (m.hold || (m.short ? 650 : 900)) + 150;
    const at = Math.max(now, bigBusy.current); bigBusy.current = at + dur;
    if (at <= now) setBig0(m); else setTimeout(() => setBig0({ ...m, k: Date.now() }), at - now);
  };
  // katlamalı eşli masada el başında hatırlatma (4 sn)
  const ilkBen = ilkTas(G()) && G().turn === 0;   // eli ben başlatıyorum: taş atılana kadar Dayı masada
  const katEsli = () => { const g0 = G(); if (g0 && !g0.cfg.egitim && g0.cfg.team && g0.cfg.mode === 'katlamali') setBig({ t: 'Katlamalı Eşli Masa', sub: 'Katlamalı-eşli oyunlarda eşe katlama olmaz.', seri: true, short: true, hold: 3650, k: Date.now() }); };
  const [chatOpen, setChatOpen] = useState(false);
  const [chat, setChat] = useState([]);           // { i, t }
  const [unread, setUnread] = useState(0);
  const [bubbles, setBubbles] = useState({});     // oyuncu → balon yazısı
  const bubT = useRef({});
  const chatOpenRef = useRef(false); chatOpenRef.current = chatOpen;
  const say = useCallback((i, t) => {
    if (i !== 0) { const gg = G(); if (gg && gg.players[i] && L.social().blocked.includes(gg.players[i].name)) return; }   // engellenen oyuncunun mesajı görünmez
    setChat(c => c.concat({ i, t }).slice(-60));
    if (i !== 0 && !chatOpenRef.current) setUnread(n => n + 1);
    if (i !== 0) sfx('mesaj');   // masada biri yazınca sesli bildirim
    setBubbles(b => ({ ...b, [i]: t }));
    clearTimeout(bubT.current[i]);
    bubT.current[i] = setTimeout(() => setBubbles(b => ({ ...b, [i]: null })), 3500);
  }, []);
  useEffect(() => () => Object.values(bubT.current).forEach(clearTimeout), []);
  const sendChat = (t) => {
    say(0, t);
    if (NET.on) {   // çevrimiçi: masadaki herkese gider
      N.call('sohbet', { masa: NET.masa, metin: t }, 1).then(r => { if (r && r.ok === false && r.msg) toast(r.msg, 'bad'); }).catch(() => {});
      return;
    }
  };
  const [handEnd, setHandEnd] = useState(null);
  const handEndRef = useRef(null); handEndRef.current = handEnd;
  const leaveRef = useRef(null);
  const [scoreOpen, setScoreOpen] = useState(false);
  const [cezaOpen, setCezaOpen] = useState(false);
  const [setOpen, setSetOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settle, setSettle] = useState(null);       // oyun sonu çip hesabı
  const [betFx, setBetFx] = useState(null);         // oyun başında −bahis yanıp söner
  const [bahisUcar, setBahisUcar] = useState(false);   // bahis yazısı ekranda (3,5 sn): üstteki oyuncunun kutusu bu sürede çekilmez
  // sıra bendeyken üst sıra: sol üsttekiler çekilir, üstteki oyuncunun kutusu sola kayar, yanına süre şeridi iner (bahis yazısı uçarken ve eğitimde değil)
  const seritOn = (() => { const x = G(); return !!x && x.turn === 0 && x.phase !== 'over' && !x.cfg.egitim && !bahisUcar; })();
  const ustKay = useRef(new Animated.Value(0)).current, ustX = useRef(0), seritIlk = useRef(true);   // ustX: kutunun ortadaki yeri
  useLayoutEffect(() => {
    if (seritIlk.current) { seritIlk.current = false; if (!seritOn) return; }
    ustKay.setValue(seritOn ? ustX.current : -ustX.current);
    const an = Animated.timing(ustKay, { toValue: 0, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }); an.start(); return () => an.stop();
  }, [seritOn]);
  useEffect(() => {
    const g0 = G();
    if (!table || !table.bet || (L.MODE.offline && !table.net) || !g0 || g0.hands.length) return;
    setBahisUcar(true);
    const t = setTimeout(() => setBetFx({ amt: table.bet, k: Date.now() }), 700), t2 = setTimeout(() => setBahisUcar(false), 4000);
    return () => { clearTimeout(t); clearTimeout(t2); };
  }, []);
  const [tmpGifts, setTmpGifts] = useState({});     // bu oyunluk hediyeler
  const [giftFor, setGiftFor] = useState(null);     // hediye penceresi açık olan oyuncu
  const [infoFor, setInfoFor] = useState(null);     // profil penceresi açık olan oyuncu
  // oyun içinde profilden hediye çip satın alma (mağaza hediye modunda açılır)
  const [infoProf, setInfoProf] = useState(null);   // online masada: oyuncunun sunucudaki gerçek bilgileri (çip, oyun, galibiyet)
  useEffect(() => {
    setInfoProf(null);
    if (infoFor === null || infoFor === 0 || !table || !table.net) return;
    const g0 = G(), ad = g0 && g0.players[infoFor] && g0.players[infoFor].name; if (!ad) return;
    let ok = true; N.profil(ad).then(r => { if (ok) setInfoProf(r && r.ad ? r : { yok: true }); }).catch(() => { if (ok) setInfoProf({ yok: true }); });
    return () => { ok = false; };
  }, [infoFor]);
  const [ptOpen, setPtOpen] = useState(false);      // süre ödülleri listesi
  const [repFor, setRepFor] = useState(null);       // bildir (şikayet) penceresi
  // Android geri tuşu masada oyunu kapatmaz: "Masa" penceresi açılır (el ve oyun sonunda bir şey yapmaz)
  useGeri(true, () => { if (!settle && !handEnd) setMenuOpen(true); });
  // yandan alınan taş göstergeyle çift olacaksa Çift Aç'ta dayı sorar: ceza yazılmayacağını oyuncu bilsin (yalnız ceza olabilecek masada)
  const [gostSoru, setGostSoru] = useState(false), [gostBir, setGostBir] = useState(false);   // gostBir: "Bunu bir daha gösterme" kutusu
  useEffect(() => { if (gostSoru && !GM.gostSor()) setGostSoru(false); });   // süre doldu ya da sıra geçti
  useGeri(gostSoru, () => setGostSoru(false));
  const [social, setSocial] = useState(() => L.social());
  const [arkSet, setArkSet] = useState(() => new Set());   // çevrimiçi arkadaşlarımın adları
  const [istek, setIstek] = useState({});                  // bu masada gönderdiğim arkadaşlık istekleri
  const [gcat, setGcat] = useState('kahve');
  const tmpRef = useRef({}); tmpRef.current = tmpGifts;
  const rackRef = useRef(null), atRef = useRef(null), yanRef = useRef(null), deckRef = useRef(null);
  const [ghost, setGhost] = useState(null);                 // sürüklenen deste/yan taşı
  const ghostPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const meldRefs = useRef({});
  const [okeySec, setOkeySec] = useState(null), okMemo = useRef({});   // okey sıralı bir pere (3-4-5) bırakıldı: hangi uca gireceği soruluyor { tas, per, x, y, raf }
  const okeySecim = () => {   // masanın şu anki haline göre per ve iki ucu; sıra geçtiyse, okey ya da boş uç kalmadıysa null
    const gg = G(), c = okMemo.current; if (!okeySec || !gg || gg.turn !== 0 || gg.phase !== 'discard') return null;
    const P0 = gg.players[0], t = P0.opened && P0.slots.find(q => q && q.id === okeySec.tas); if (!t) return null;
    if (c.s !== okeySec || c.g !== gg || c.n !== gg.table.length) okMemo.current = { s: okeySec, g: gg, n: gg.table.length, a: OY.secim(P0, gg.table, t, okeySec.per) };
    return okMemo.current.a;
  };
  useEffect(() => { if (okeySec && !okeySecim()) setOkeySec(null); });   // süre doldu ya da sıra geçti: kart kapanır
  const stT = useRef(null);
  const helped = useRef(null);   // yardımlı: bu el için ıstaka dizildi mi

  const rerender = useCallback(() => setTick(t => t + 1), []);
  const bumpRack = useCallback(() => { setRackVer(v => v + 1); setTick(t => t + 1); }, []);
  const toast = useCallback((msg, kind) => {
    if (!msg) return;
    // ortadaki bildirim kutusu kaldırıldı: sadece uyarılar ıstakanın üstündeki durum satırında görünür
    if (kind !== 'bad' && kind !== 'task' && kind !== 'alert' && kind !== 'sonuc') return;   // sonuc: oyuncunun kendi yaptığı işin cevabı
    clearTimeout(stT.current); setStatusMsg(msg); setStatusKind(kind);
    stT.current = setTimeout(() => setStatusMsg(null), DUY.aktif ? 6200 : 4500);   // levha varken şerit bekler, sonra okunacak kadar kalır
  }, []);
  // oyundayken de arkadaş mesajı gelirse sesli bildir (kim yazdıysa durum satırında görünür)
  useEffect(() => {
    if (L.MODE.offline) return;
    let dead = false, onceki = null;
    const bak = async () => {
      const a = await N.arkadaslar().catch(() => null);
      if (dead || !Array.isArray(a)) return;
      setArkSet(o => { const y = a.filter(x => x.durum === 'kabul').map(x => x.ad); return y.length === o.size && y.every(x => o.has(x)) ? o : new Set(y); });
      const n = a.reduce((t, x) => t + (x.okunmamis || 0), 0);
      if (onceki !== null && n > onceki) {
        sfx('mesaj');
        const kim = a.find(x => x.okunmamis > 0);
        toast((kim ? kim.ad : 'Bir arkadaşın') + ' sana mesaj gönderdi', 'alert');
      }
      onceki = n;
    };
    bak(); const id = setInterval(bak, 15000);
    return () => { dead = true; clearInterval(id); };
  }, []);
  // oyun süresi ödülleri: sadece masada, oyun sürerken, uygulama öndeyken ve oyuncu kendisi oynarken işler
  useEffect(() => {
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now(), dt = Math.min(5, (now - last) / 1000); last = now;
      const gg = G();
      if (NET.on || !gg || gg.phase === 'over' || gg.cfg.egitim || AppState.currentState !== 'active' || (CLK.tOut || 0) >= 2) return;
      L.ptTick(dt).forEach(m => toast(m, 'task'));
    }, 1000);
    return () => { clearInterval(id); L.saveWallet(); };
  }, []);
  const feedback = useCallback((r) => {
    if (!r) return;
    if (!r.ok && G() && G().cfg.egitim) {   // eğitimde uyarı dayının balonunda çıkar (şerit balonun altında kalıyordu)
      clearTimeout(dersT.current); setDersUyari(r.msg); dersT.current = setTimeout(() => setDersUyari(null), 4500);
      err();
    } else if (!r.ok) {
      clearTimeout(stT.current); setStatusMsg(r.msg); setStatusKind('bad');
      stT.current = setTimeout(() => setStatusMsg(null), 4500);
      err();
    } else if (r.msg) toast(r.msg, 'good');
    bumpRack();
  }, [toast, bumpRack]);

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    katEsli();
    Object.assign(GM.H, {
      render: rerender,
      toast: (m, k) => toast(m, k),
      banner: (t, sub, tone, o) => { if (tone === 'rekor') REKOR_AN = Date.now(); const gg = G(); if (gg && gg.cfg.egitim) return; duyEkle(t, sub, tone, o); },   // büyük duyuru (2 sn, süre durur)
      sfx: (k) => { if (!(NET.on && yankiMi(k))) sfx(bitisSesi(k)); },
      wait: async (ms, tur) => { await sleep(tur === 'islek' && G() && G().cfg.speed === 'fast' ? 700 : ms); while (DUY.aktif) await sleep(120); },   // duyuru ekrandayken botlar da bekler
      ev: (name, d) => {
        if (NET.on || G().cfg.egitim) { /* çevrimiçi: bot tepkisi yok; eğitimde de yok (uyarı yazısını kapatıyordu) */ } else if (name === 'penalty' && d && d.amt >= 101) giftReact('penalty', d.i); else if (name === 'finish' && d) giftReact('win', d.i);
        if (!NET.on && name === 'finish' && d && Math.random() < 0.6) { const o = [1, 2, 3].filter(k => k !== d.i); setTimeout(() => { if (G()) say(o[Math.floor(Math.random() * o.length)], 'Tebrikler'); }, 1200); }
        if (name === 'penalty' && d && d.i === 0 && d.amt > 0) warn();   // ceza titreşimi yalnız cezayı yiyene
        if (name === 'start') katEsli();
        if (name === 'start' && d && d.i === 0 && !NET.on) { buzz(); sfx('turn'); }
        if (name === 'gost' && d) setBig({ t: d.i === 0 ? 'Gösterge bende!' : 'Gösterge ' + locName(G().players[d.i].name), k: Date.now() });
        if (!NET.on && !G().cfg.egitim) L.taskEv(name, d).forEach(m => toast(m, 'task'));   // görevler (çevrimiçinde sunucu sayar)
      },
      handEnd: (rec, last) => {
        if (NET.on && NET.sonucAcik) return;   // sonuç penceresi zaten açık: arkasında bir pencere daha açılmasın
        NET.elBek = true;                      // birazdan el sonu açılacak: oyun sonucu onu beklesin
        const ac = k => { const gg = G(), r = rec || (gg && gg.hands[gg.hands.length - 1]); if (r && r.per) setHandEnd({ rec: r, last }); else if (k < 8) setTimeout(() => ac(k + 1), 400); else NET.elBek = false; };
        duyBosalt(); const t0 = Date.now();
        const levhaBitsin = () => { if (DUY.aktif && Date.now() - t0 < 5000) { setTimeout(levhaBitsin, 100); return; } setStatusMsg(m => (stTur.current === 'bad' ? null : m)); ac(0); };   // levha ekrandaysa o bitince
        setTimeout(levhaBitsin, 900);
      },
      turn: () => { const gg = G(); if (gg && gg.turn === 0) { buzz(); sfx('turn'); if (!gg.cfg.egitim && !ilkTas(gg)) siraGoster(); } },   // sıra sende: ayrı ses (eli ben başlatıyorsam Dayı söyler)
    });
    bumpRack();
  }, []);

  // ---------- çevrimiçi: sunucuyu dinle (sürüm değişince görünümü ve duyuruları al) ----------
  const kazandimMi = (tot, pay) => { if (NET.bet > 0) return pay[0] > NET.bet; const g = G(); if (!tot || !g) return false; const v = [0, 1, 2, 3].map(i => g.cfg.team ? tot[i % 2] + tot[i % 2 + 2] : tot[i]); return v[0] === Math.min(...v); };
  const showNetSettle = (res) => {
    const rot = a => [0, 1, 2, 3].map(k => (a || [0, 0, 0, 0])[(k + NET.seat) % 4]);
    const pay = rot(res.odeme), fee = rot(res.ucret);
    NET.elBek = false; NET.sonucAcik = true;
    setHandEnd(null);
    setSettle({ r: { pay, fee }, net: pay[0] - NET.bet, up: null });
    if (kazandimMi(res.toplam ? rot(res.toplam) : null, pay)) { sfx('kazandin'); buzz(); PUAN.kazandi = true; }   // oyunu kazanan kutlanır
    const bakiye = k => N.me().catch(() => null).then(p => { if (p) setSettle(st => (st ? { ...st, bal: p.cip } : st)); else if (k > 0 && NET.on && NET.sonucAcik) setTimeout(() => bakiye(k - 1), 2500); });
    bakiye(40);   // internet tam o anda yoksa gelince yeniden sorulur ("Bakiye: …" takılı kalmasın)
    N.haberler(['seviye']).then(h => { if (h.length) setSettle(st => (st ? { ...st, up: { lv: Math.max(...h.map(x => x.deger || 0)), reward: h.reduce((a, x) => a + (x.cip || 0), 0) } } : st)); }).catch(() => {});   // seviye ödülünü sunucu ekler
    // görevler sunucuda sayıldı: tamamlananları bildir
    setTimeout(() => N.gorevlerim().then(d => { if (!d) return; const m = L.gorevFark(L.GSRV, d); L.setGSRV(d); m.forEach(x => toast(x, 'task')); }).catch(() => {}), 1200);
  };
  useEffect(() => {
    if (!NET.on) return;
    if (!L.GSRV) N.gorevlerim().then(d => L.setGSRV(d)).catch(() => {});   // oyun sonu karşılaştırması için
    let dead = false, busy = false, yokN = 0, sonC = Date.now(), kopN = 0;   // sonC: sunucudan gelen son cevap
    const kopBak = setInterval(() => { kopN = Date.now() - Math.max(sonC, N.canliSon()) > 12000 && AppState.currentState === 'active' ? kopN + 1 : 0; setKopuk(kopN >= 2); }, 1000);
    const kopDon = AppState.addEventListener('change', st => { if (st === 'active') { sonC = Date.now(); kopN = 0; } });   // uygulamaya dönünce sayaç baştan
    NET.kalkiyor = false; NET.onView = () => bumpRack();
    // sıra bana geçince (yeni elde ve oyunun ilk elinde de) bir kez ses + titreşim
    const siraBak = () => { const gg = G(), k = gg && gg.turn === 0 && gg.phase !== 'over' ? gg.handNo + ':' + gg.turnNo : null; if (k && k !== NET.siraK) { NET.siraK = k; GM.H.turn(); } };
    const ilkSira = setTimeout(() => { if (!dead) siraBak(); }, 700);
    NET.onResult = (r, name, args, res) => {
      if (name === 'hDraw' && r && r.ok && res && res.tile && NET.drop) {
        const S = G().players[0].slots, from = S.findIndex(t => t && t.id === res.tile);
        if (from >= 0 && from !== NET.drop.to) GM.hInsert(from, NET.drop.to, NET.drop.after);
      }
      NET.drop = null;
      if (r && r.ok && name === 'hDiscard') CLK.tOut = 0;
      feedback(r);
    };
    const playEvents = (list) => {
      const yeni = list.filter(e => e && e.no > NET.evNo);
      // uygulamaya dönünce ya da bağlantı gelince birkaç turun olayı birden gelir: sesleri üst üste çalma, eski duyuruları sıraya dizme
      const birikti = yeni.filter(e => e.t === 'sfx' && e.args && e.args[0] === 'discard').length > 1, sonDuyuru = birikti ? yeni.filter(e => e.t === 'banner').pop() : null;
      const banaYazi = birikti ? yeni.filter(e => e.t === 'toast' && e.args && e.args[0] && e.args[0].s === NET.seat && e.args[0].a).pop() : null;   // bana ait son uyarı kalsın ("Süren doldu, senin yerine oynandı (2/4)")
      if (birikti) NET.yanki = [];
      for (const e0 of yeni) {
        NET.evNo = e0.no;
        if (birikti && (e0.t === 'sfx' || (e0.t === 'toast' && e0 !== banaYazi) || (e0.t === 'banner' && e0 !== sonDuyuru))) continue;
        const e = N.eventFor(e0, NET.seat);
        try { if (e.t === 'handEnd') GM.H.handEnd(null, e.args[0]); else if (GM.H[e.t]) GM.H[e.t](...(e.args || [])); } catch (x) { /* duyuru gösterilemedi */ }
      }
    };
    const poll = async () => {
      if (dead || busy) return; busy = true;
      try {
        const h = await N.tableHead(NET.masa);
        if (h !== null) sonC = Date.now();
        if (dead) return;
        // süresi 4 kez dolup masadan kaldırılan oyuncu donmuş masaya bakmasın: nedeni yazılıp lobiye dönülür (özel masada satır artık hiç görünmez)
        yokN = h === false || (h && Array.isArray(h.koltuk) && NET.seat != null && !h.koltuk[NET.seat]) ? yokN + 1 : 0;
        if (yokN >= (h && h.durum === 'bitti' ? 1 : 2) && NET.on && !NET.sonucAcik && !NET.kalkiyor) { leaveRef.current({ atildi: true, bahis: NET.bet || 0 }); return; }
        if (yokN === 1) setTimeout(() => { if (!dead) poll(); }, 1200);   // bir kez daha bak, geçici bir cevapla masadan çıkarma
        if (!h) return;
        NET.deadline = N.telZaman(h.son_tarih) || 0;
        NET.total = G() && G().phase === 'over' ? 10000 : 45000;
        if (h.surum !== NET.surum && !NET.busy) {
          const v = await N.myView(NET.masa);
          if (!dead && v && v.surum >= NET.surum && !NET.busy) {
            applyView(v.gorunum, v.surum); bumpRack();
            siraBak();
            bekleyenCek();
          }
        }
        if (h.olay_no > NET.evNo) { const ev = await N.tableEvents(NET.masa); if (!dead && ev) playEvents(ev.olaylar || []); }
        if (h.durum === 'bitti' && h.sonuc && !NET.result) { NET.result = h.sonuc; if (!(handEndRef.current || NET.elBek) || NET.wantSettle) showNetSettle(h.sonuc); }
      } catch (x) { /* bağlantı koptu: sonraki turda tekrar dener */ } finally { busy = false; }
    };
    // canlı bağlantı: değişiklik olur olmaz gelir; yoklama yedek olarak 2 sn'de bir çalışır
    const takeView = (v) => {
      sonC = Date.now();
      if (dead || !v || v.surum <= NET.surum) return;
      if (NET.busy) { if (!NET.bekV || v.surum > NET.bekV.surum) NET.bekV = v; return; }   // kendi hamlemin cevabı beklenirken gelen görünüm: cevap gelince bakılır
      applyView(v.gorunum, v.surum); bumpRack();
      siraBak();
      bekleyenCek();
    };
    NET.takeView = takeView; NET.yenile = () => poll();
    const takeHead = (h) => {
      sonC = Date.now();
      if (dead || !h) return;
      NET.deadline = N.telZaman(h.son_tarih) || 0;
      if (Array.isArray(h.olaylar) && h.olay_no > NET.evNo) playEvents(h.olaylar);
      if (h.durum === 'bitti' && h.sonuc && !NET.result) { NET.result = h.sonuc; if (!(handEndRef.current || NET.elBek) || NET.wantSettle) showNetSettle(h.sonuc); }
    };
    GM.H.sohbet = (d) => { if (d && d.i !== 0 && d.t) say(d.i, String(d.t)); };   // masadakilerin yazdıkları (kendi yazdığım zaten görünüyor)
    GM.H.gift = (d) => { if (d && d.to === NET.seat && d.from !== NET.seat) setTimeout(() => { if (dead) return; const gg = G(); const nm = gg ? gg.players[(d.from - NET.seat + 4) % 4].name : ''; sfx('tap'); bump(); toast(nm + ' sana ' + d.ad + ' gönderdi', 'alert'); }, SUZUL_MS - 100); };   // hediye varınca
    // yedek yoldan haber: "masada değişiklik var" → içine güvenme, hemen sunucuya bak
    const takeFast = (d) => { if (!dead && d && !(d.surum && d.surum <= NET.surum)) poll(); };
    const stop = N.listen(NET.masa, takeView, takeHead, takeFast);
    // canlı bağlantı açıkken yoklama seyrek (6 sn), koptuysa sık (2 sn): sunucuya gereksiz istek gitmesin
    let pn = 0;
    poll(); const id = setInterval(() => { pn++; if (!stop.canli || !stop.canli() || pn % 3 === 0) poll(); }, 2000);
    return () => { dead = true; clearInterval(kopBak); kopDon.remove(); clearTimeout(ilkSira); clearInterval(id); stop(); NET.onResult = null; NET.onView = null; NET.takeView = null; NET.yenile = null; };
  }, []);

  // (handNo 0'dan, rec.no 1'den başlar) sunucu yeni eli dağıttıysa (ayrıntı okunurken 10 sn doldu ya da uygulamaya sonradan dönüldü) el sonu kendisi kapanır
  const elNo = G() ? G().handNo : 0;
  useEffect(() => { if (handEnd && !handEnd.last && elNo >= handEnd.rec.no) { nhDone.current = handEnd; NET.elBek = false; setHandEnd(null); } }, [elNo, handEnd]);

  // pencere açıkken süre durur; süre dolunca otomatik oyna
  useEffect(() => { CLK.paused = !!(duy || ptOpen || giftFor !== null || infoFor !== null || repFor !== null || settle || handEnd || scoreOpen || setOpen || rulesOpen || menuOpen || gostSoru); }, [gostSoru, duy, ptOpen, giftFor, infoFor, repFor, settle, handEnd, scoreOpen, setOpen, rulesOpen, menuOpen]);
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now(), dt = now - (CLK.last || now); CLK.last = now;
      // online: pencere açık olsa bile süre dolunca sunucuya haber ver (süre sunucuda işler; yoksa bot sırası takılıyordu)
      if (NET.on) {   // süre dolduysa sunucuya haber ver (sırası gelen kim olursa olsun; sunucu kontrol eder)
        // aynı anda herkes sorarsa sunucu (bot hesabı) CPU sınırına takılıyordu: sırası gelene en yakın oyuncu önce sorar, diğerleri 2'şer sn sonra
        const gg = G(); let sira = 0;
        if (gg && gg.players) for (let d = 0; d < 4; d++) { const k = (gg.turn + d) % 4; if (k === 0) break; if (gg.players[k] && !gg.players[k].sunucuBot && !gg.players[k].bot) sira++; }
        if (NET.deadline && now > NET.deadline + 1200 + sira * 2000 && now - NET.tAsk > 4000) { NET.tAsk = now; N.timeUp(NET.masa); }
        return;
      }
      if (CLK.paused) { CLK.cEnd += dt; CLK.bEnd += dt; return; }
      const n = clockState('me');
      if (n && n.left <= 0 && !CLK.busy && !ghostRef.current) { autoPlay(toast); bumpRack(); }
    }, 250);
    return () => clearInterval(id);
  }, []);

  const W = Math.max(win.width, win.height), Hh = Math.min(win.width, win.height);
  // ekran oranı iPhone'dan dar olan telefonlarda (çoğu Android) her şey ekrana sığsın diye küçültülür
  const u = Math.min(Hh / 100, (W - ins.left - ins.right) / 188);
  // orta sütun: masa bilgisi kutularına yer ayır, gösterge/deste taşı kalan yere sığsın
  const infoN = 4 + (table && !L.MODE.offline && table.bet ? 1 : 0);
  const cth = midH ? Math.max(6.5 * u, Math.min(11 * u, (midH - (infoN * 3.2 * u + (infoN - 1) * 0.5 * u) - 2 * 4.9 * u - 1.6 * u) / 2)) : 11 * u;
  // Android'de durum çubuğu gizli; üstteki boşluk (çentik payı) gereksiz yer kaplıyordu
  const pad = { t: u + (Platform.OS === 'ios' ? ins.top : 0), r: 1.6 * u + ins.right, b: 1.4 * u + ins.bottom * 0.3, l: 1.6 * u + ins.left };
  const rackW = W - pad.l - pad.r - 35 * u;
  const geom = useMemo(() => rackGeom(rackW, u), [rackW, u]);
  const setMeldRef = useCallback((id, ref) => { if (ref) meldRefs.current[id] = ref; else delete meldRefs.current[id]; }, []);

  const onGost = useCallback(() => { feedback(act('announceGost', 0)); }, [feedback]);
  const onDrop = useCallback((from, to, after) => { GM.hInsert(from, to, after); sfx('place'); bumpRack(); }, [bumpRack]);
  // perin tamamı taşındı (son taşının sağ üst köşesinden tutulunca)
  const onGrup = useCallback((from, bas) => {
    const g0 = G(), ok = !!g0 && grupYerlestir(g0.players[0].slots, from, bas);
    if (ok) { sfx('place'); bumpRack(); } else feedback({ ok: false, msg: 'Bu sırada yer yok, önce yer aç.' });
    return ok;
  }, [bumpRack]);
  const inRect = (r, x, y) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  // taşın bırakıldığı per: içine düştüğü, yoksa pay kadar yakınındaki EN YAKIN per (sık masada payı taşan üstteki perle karışmasın)
  const enYakin = (rs, x, y, pay) => { let en = -1, d0 = Infinity; rs.forEach((r, k) => { if (!r) return; const dx = Math.max(r.x - x, 0, x - r.x - r.w), dy = Math.max(r.y - y, 0, y - r.y - r.h); if (dx > pay || dy > pay) return; const d = dx * dx + dy * dy; if (d < d0) { d0 = d; en = k; } }); return en; };
  // sürüklenen taş hangi perin üstünde. Okeyde en yakın per: iki ucu da boş seri, okey boyu kadar yandan da tutar (parlayan per neyse bırakınca o pere gider)
  const okeyMi = t => { const g = G(), P = g && g.players[0]; return !!(t && t.wild && P && P.opened && g.turn === 0 && g.phase === 'discard' && !g.cfg.egitim && GM.handOf(P).length > 1); };
  const perBul = (t, ids, rs, x, y) => {
    const h = okeyMi(t) ? OY.hedef(G().players[0], G().table, t, ids.map((id, k) => [id, rs[k]]), x, y, geom.cellW, geom.tileH, 2 * u) : null;
    return h === null ? enYakin(rs, x, y, 2 * u) : ids.indexOf(String(h));
  };
  const measure = (ref) => new Promise(res => {
    if (!ref || !ref.current) return res(null);
    ref.current.measureInWindow((x, y, w, h) => res({ x, y, w, h }));
  });
  // sürüklenen taş ıstakadan çıkınca: üstüne geldiği per ya da Attığın köşesi parlar
  const [over, setOver] = useState(null);
  const overRef = useRef(null);
  const hovRects = useRef(null);
  const setOv = (v) => { if (overRef.current !== v) { overRef.current = v; setOver(v); } };
  const onHoverOut = useCallback((lx, ly, tile) => {
    if (lx === null || lx === undefined) { hovRects.current = null; setOv(null); return; }
    const hr = hovRects.current;
    if (!hr) {          // ilk çıkışta yerleri bir kez ölç
      hovRects.current = 'busy';
      const ids = Object.keys(meldRefs.current);
      Promise.all([measure(rackRef), measure(atRef), ...ids.map(id => measure(meldRefs.current[id]))]).then(([rk, at, ...rs]) => {
        hovRects.current = { rk, at, melds: ids.map((id, k) => [id, rs[k]]) };
      });
      return;
    }
    if (hr === 'busy' || !hr.rk) return;
    const x = hr.rk.x + lx, y = hr.rk.y + ly;
    const grow = r => r && { x: r.x - 2 * u, y: r.y - 2 * u, w: r.w + 4 * u, h: r.h + 4 * u };
    if (inRect(grow(hr.at), x, y)) { setOv('at'); return; }
    const k = perBul(tile, hr.melds.map(m => m[0]), hr.melds.map(m => m[1]), x, y);
    setOv(k < 0 ? null : hr.melds[k][0]);
  }, [u, geom]);
  // ıstakadan bırakılan taş: Attığın köşesi → at, Yan köşesi → geri bırak, per → işle
  const onDropOut = useCallback(async (tile, lx, ly) => {
    const g = G(), P = g.players[0];
    const rr = await measure(rackRef);
    if (!rr) return;
    const x = rr.x + lx, y = rr.y + ly;
    const grow = r => r && { x: r.x - 2 * u, y: r.y - 2 * u, w: r.w + 4 * u, h: r.h + 4 * u };
    const [at, yan] = await Promise.all([measure(atRef), measure(yanRef)]);
    if (inRect(grow(at), x, y)) { const r = act('hDiscard', tile.id); if (r && r.ok) CLK.tOut = 0; feedback(r); return; }
    if (inRect(grow(yan), x, y)) { if (P.sideTile && P.sideTile.id === tile.id) feedback(act('hReturnSide')); return; }
    // biter taş destenin üstüne de bırakılabilir (eli bitirir)
    const dk = await measure(deckRef);
    if (inRect(grow(dk), x, y)) {
      if (GM.handOf(P).length === 1) { const r = act('hDiscard', tile.id); if (r && r.ok) CLK.tOut = 0; feedback(r); }
      else feedback({ ok: false, msg: 'Desteye yalnız eli bitiren son taş bırakılır.' });
      return;
    }
    const ids = Object.keys(meldRefs.current);
    const rects = await Promise.all(ids.map(id => measure(meldRefs.current[id])));
    const k = perBul(tile, ids, rects, x, y);
    {
      if (k >= 0) {
        const m = g.table.find(mm => String(mm.id) === ids[k]);
        if (!m) return;
        // okey 3-4-5 gibi iki ucu da boş bir pere bırakıldı: per büyür, hangi uca gireceği sorulur (küçük perde parmakla sağ/sol ayrılmıyordu). 13-13-13'te ve tek ucu boş seride sorulmaz
        if (okeyMi(tile) && OY.ikiUc(P, m, tile)) { tick(); setOkeySec({ tas: tile.id, per: m.id, x, y, raf: rr.y }); return; }
        // okeyin (ya da göstergenin) üstüne bırakıldıysa: okeyi çal
        const r = rects[k], step = r.w / Math.max(1, m.items.length);   // taş boyu ne olursa olsun ölçülen genişlikten
        const idx = Math.max(0, Math.min(m.items.length - 1, Math.floor((x - r.x) / step)));
        const it = m.items[idx];
        // 1) tam okeyin (göstergenin) üstüne bırakıldıysa: okeyi al
        if (it && (it.t.wild || it.t.gost) && E.canSwapAt(m, idx, tile)) { feedback(act('hSwap', tile.id, m.id, idx)); return; }
        // 3'lü aynı sayı perindeki okey: elinde eksik iki renk de varsa ikisi birlikte konur, okey gelir
        if (it && it.t.wild && E.setSwapNeed(m, idx)) { const pr = E.setSwapPair(m, idx, GM.handOf(P)); if (pr && pr.includes(tile)) { feedback(act('hSwap', tile.id, m.id, idx)); return; } }
        if (P.opened && P.openKind === 'cift' && m.kind === 'pair') { feedback(act('hProcessPairs', [tile.id])); return; }
        // 2) pere işlenebiliyorsa: bırakılan tarafa (sol yarı → sol uç, sağ yarı → sağ uç)
        const side = x < r.x + r.w / 2 ? 'lo' : 'hi';
        if (m.kind === 'series' && E.extendOptions(m, tile)) { feedback(act('hProcess', [tile.id], m.id, side)); return; }
        // 3) işlenemiyor ama bu perdeki okeyi tutuyorsa: okeyi al (parmak tam okeyin üstünde olmasa da)
        const si = E.findSwapIdx(m, tile);
        if (P.opened && si >= 0) { feedback(act('hSwap', tile.id, m.id, si)); return; }
        feedback(act('hProcess', [tile.id], m.id, side));
        return;
      }
    }
  }, [u, geom, feedback]);

  // deste / yan taşını ıstakaya sürükleyerek çekme
  const ghostRef = useRef(null);
  const drawDrag = useCallback((src) => ({
    tap: () => {
      const g = G(); if (!g) return;
      if (g.turn === 0 && g.phase === 'draw' && !NET.busy) { feedback(act('hDraw', src)); return; }
      if (g.cfg.egitim && g.turn === 0 && src === 'deck') feedback(act('hDraw', src));   // eğitim: sırası değilken desteye dokununca dayı ne yapılacağını söyler
    },
    start: (x, y) => {
      const g = G(); if (!g || g.turn !== 0 || g.phase !== 'draw') return;
      if (src === 'side' && !g.players[3].discards.length) return;
      const t = src === 'side' ? g.players[3].discards[g.players[3].discards.length - 1] : null;
      ghostPos.setValue({ x: x - geom.cellW / 2, y: y - geom.tileH * 0.8 });
      ghostRef.current = { src, tile: t };
      setGhost(ghostRef.current);
      tick();
    },
    move: (x, y) => { if (ghostRef.current) ghostPos.setValue({ x: x - geom.cellW / 2, y: y - geom.tileH * 0.8 }); },
    end: async (x, y) => {
      const gh = ghostRef.current;
      ghostRef.current = null;
      if (!gh) return;
      const rr = await measure(rackRef);
      setGhost(null);
      if (!rr) return;
      const bw = 0.35 * u;
      const hit = slotAt(geom, x - rr.x - bw, y - geom.tileH * 0.3 - rr.y - bw);
      if (!hit) return;            // ıstakaya bırakılmadı: taş yerinde kalır
      NET.drop = hit;
      const r = act('hDraw', gh.src);
      if (r && r.ok && r.tile) {
        const S = G().players[0].slots, from = S.indexOf(r.tile);
        if (from >= 0 && from !== hit.to) GM.hInsert(from, hit.to, hit.after);
      }
      feedback(r);
    },
    cancel: () => { if (ghostRef.current) { ghostRef.current = null; setGhost(null); } },
  }), [geom, u, feedback]);
  const deckDrag = useMemo(() => drawDrag('deck'), [drawDrag]);
  const sideDrag = useMemo(() => drawDrag('side'), [drawDrag]);

  // ---------- hediyeler ----------
  // yeni hediye önce süzülerek gelir; varana kadar oyuncunun kutusunda eskisi görünür. Masaya girerken üstünde olanlar uçmaz.
  const hedGor = useRef(null), hedYol = useRef({}), [hedUc, setHedUc] = useState([]);
  const hedM = () => { const gg = G(); if (!hedGor.current || hedGor.current.masa !== NET.masa) { hedGor.current = { masa: NET.masa, m: { ...((gg && gg._hediye) || {}) } }; hedYol.current = {}; } return hedGor.current.m; };
  const hedVar = useCallback((e) => {
    setHedUc(l => l.filter(x => x !== e)); if (hedYol.current[e.seat] !== e.k || !hedGor.current) return;
    delete hedYol.current[e.seat]; hedGor.current.m[e.seat] = e.h; setTick(t => t + 1);
  }, []);
  const nameOf = i => { const gg = G(); return gg ? gg.players[i].name : ''; };
  const giftOf = i => {
    if (NET.on) { const h = hedM()[(i + NET.seat) % 4]; return h ? { kind: h.tur === 'kalici' ? 'oz' : h.tur === 'gun' ? 'perm' : 'tmp', em: h.ad, p: h.p } : null; }   // çevrimiçi: sunucudaki hediye
    return curGift(nameOf(i), tmpRef.current[i]);
  };
  const putGift = (i, item, cat) => { const t = placeGift(nameOf(i), item, cat); setTmpGifts(o => ({ ...o, [i]: t })); };
  const botGift = useCallback((from, catId) => {
    { const gg = G(); if (gg && gg.players[from] && L.social().blocked.includes(gg.players[from].name)) return; }   // engellenenin hediyesi gelmez
    const gg = G(); if (!gg) return;
    const cat = GIFT_CATS.find(c => c.id === catId) || GIFT_CATS[0];
    const ok = cat.items.filter(x => !giftBlock(giftOf(0), cat, x[2]));
    if (!ok.length) return;
    const it = ok[Math.floor(Math.random() * ok.length)];
    putGift(0, it, cat);
    toast(gg.players[from].name + ' sana ' + it[0] + ' gönderdi', catId === 'takil' ? 'bad' : 'good');
  }, [toast]);
  const giftReact = useCallback((kind, who) => {
    const gg = G(); if (!gg) return;
    if (kind === 'penalty' && who === 0 && Math.random() < 0.55) setTimeout(() => botGift(1 + Math.floor(Math.random() * 3), 'takil'), 1200);
    else if (kind === 'penalty' && who > 0 && Math.random() < 0.25) {
      setTimeout(() => {
        const cat = GIFT_CATS[3], it = cat.items[Math.floor(Math.random() * cat.items.length)];
        if (!giftBlock(giftOf(who), cat, it[2])) putGift(who, it, cat);
      }, 1200);
    } else if (kind === 'win' && who === 0 && Math.random() < 0.5) setTimeout(() => botGift(1 + Math.floor(Math.random() * 3), Math.random() < 0.5 ? 'kahve' : 'gonul'), 1500);
  }, [botGift]);
  const hedKey = NET.on && G() ? JSON.stringify(G()._hediye || {}) : '';
  useEffect(() => {
    if (!hedKey) return;
    const m = hedM(), yeni = (G() || {})._hediye || {};
    for (const s of Object.keys(yeni)) {
      const h = yeni[s], k = JSON.stringify(h); if (JSON.stringify(m[s]) === k || hedYol.current[s] === k) continue;
      const e = { k, seat: +s, h, ad: h.ad }, i = (e.seat - NET.seat + 4) % 4, j = Number.isInteger(h.from) ? (h.from - NET.seat + 4) % 4 : -1;
      hedYol.current[s] = k; if (j < 0) { hedVar(e); continue; }
      const orta = r => r && { x: r.x + r.w / 2, y: r.y + r.h / 2 }, plaka = q => (q ? olc({ current: plateRefs.current[q] }).then(r => r || rects.current['p' + q]) : olc({ current: HED_YER[0] }));
      Promise.all([i === j ? null : plaka(j), olc({ current: HED_YER[i] }).then(r => r || plaka(i))]).then(([r0, r1]) => {
        const a = orta(r0) || { x: win.width / 2, y: win.height * 0.45 }, b = orta(r1);   // kendine alan: masanın ortasından gelir
        if (!b) { hedVar(e); return; }
        Object.assign(e, { x0: a.x, y0: a.y, x1: b.x, y1: b.y }); setHedUc(l => l.concat(e));
      }).catch(() => hedVar(e));
    }
  }, [hedKey]);
  const [kalOnay, setKalOnay] = useState(null);   // 1 milyonluk kalıcı hediye: göndermeden önce bir kez sorulur { cat, it }
  const sendGift = (i, cat, it, onayli) => {
    if (NET.on) {   // çevrimiçi: sunucu çipi düşer, hediye masadaki herkese görünür
      if (giftBlock(giftOf(i), cat, it[2])) { toast('Oyuncunun üzerindeki hediyeden daha pahalı bir hediye seçmelisin.', 'bad'); return; }
      if ((NET.chips || 0) < it[2]) { toast('Bu hediye için yeterli çipin yok.', 'bad'); return; }
      if (cat.forever && !onayli) { setKalOnay({ cat, it }); return; }
      setKalOnay(null); setGiftFor(null);
      N.call('hediye_gonder', { masa: NET.masa, kime: (i + NET.seat) % 4, ad: it[0] }, 1).then(r => {
        if (!r.ok) { toast(r.msg, 'bad'); return; }
        if (r.cip !== undefined) NET.chips = r.cip;
        sfx('tap');
      });
      return;
    }
    if (!L.MODE.offline && L.wallet().chips < it[2]) { toast('Bu hediye için yeterli çipin yok.', 'bad'); return; }
    const why = giftBlock(giftOf(i), cat, it[2]);
    if (why) { toast(why === 'Kalıcı hediyesi var' ? 'Bu oyuncunun üzerinde kalıcı hediye var. Sadece Kalıcı bölümünden hediye gönderebilirsin.' : 'Oyuncunun üzerindeki hediyeden daha pahalı bir hediye seçmelisin.', 'bad'); return; }
    L.addChips(-it[2]); setGiftFor(null);
    if (!L.MODE.offline && i !== 0) { L.bump('gift_sent'); L.checkTasks().forEach(m => toast(m, 'task')); }
    putGift(i, it, cat); sfx('tap');
    toast(i === 0 ? 'Kendine ' + it[0] + ' aldın' : nameOf(i) + ' oyuncusuna ' + it[0] + ' gönderdin', 'info');
    if (i !== 0 && Math.random() < 0.35) setTimeout(() => botGift(i, cat.id === 'takil' ? 'takil' : 'kahve'), 2200 + Math.random() * 1500);
  };

  const g = G();
  // yeni inen perler: el içinde ilk kez görülenler parlar (oyuna girerken masada olanlar parlamaz)
  const seenRef = useRef(null);
  if (g && (!g.table.length || !seenRef.current)) seenRef.current = { ids: new Set(g.table.map(m => m.id)), hand: g.hands.length };
  if (g && seenRef.current.hand !== g.hands.length) seenRef.current = { ids: new Set(), hand: g.hands.length };
  const isFresh = id => !!seenRef.current && !seenRef.current.ids.has(id);
  useEffect(() => { if (g && seenRef.current) for (const m of g.table) seenRef.current.ids.add(m.id); });
  // biri elini açınca masanın üstünde büyük duyuru
  const opKey = !g ? '' : g.players.map(p => (p.opened ? 1 : 0)).join('') + ':' + g.hands.length;
  const opPrev = useRef(null);
  const [opBan, setOpBan] = useState(null);
  useEffect(() => {
    const prev = opPrev.current; opPrev.current = opKey;
    if (!g || !prev || prev.split(':')[1] !== opKey.split(':')[1]) return;
    const i = g.players.findIndex((p, k) => p.opened && prev[k] === '0');
    if (i < 1) return;
    const P2 = g.players[i];
    acAn.current = Date.now();
    setOpBan({ i, k: Date.now(), name: P2.name, txt: P2.openKind === 'cift' ? P2.openVal + ' ÇİFT' : 'SERİ ' + P2.openVal });
  }, [opKey]);
  useEffect(() => { if (duy) setOpBan(o => (o && Date.now() - o.k > 700 ? null : o)); }, [duy && duy.k]);   // okundu, levhadan sonra bir daha çıkmasın
  useEffect(() => { if (!opBan) return; const t = setTimeout(() => setOpBan(null), 2800); return () => clearTimeout(t); }, [opBan && opBan.k]);
  const nhDone = useRef(null);   // aynı el sonu için iki kez basılmasın (geri sayım + dokunuş aynı anda)
  // ---- RAKİP TAŞ HAREKETİ: atılan taş oyuncudan köşesine, desteden çekilen taş oyuncuya, yandan alınan taş köşeden oyuncuya süzülür ----
  const plateRefs = useRef([null, null, null, null]);
  const c1Ref = useRef(null), c2Ref = useRef(null), col1Ref = useRef(null), col3Ref = useRef(null);
  const rects = useRef({});
  const [ucan, setUcan] = useState(null);
  const [, setUcanBit] = useState(0);            // { tile, back, i(hedef köşe sahibi) }
  const ucanPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const ucanA = useRef(new Animated.Value(1)).current;
  const kuyruk = useRef([]), ucuyor = useRef(false);
  const hamPrev = useRef(null);
  const olc = (ref) => new Promise(res => { if (!ref || !ref.current) return res(null); ref.current.measureInWindow((x, y, w, h) => res(w ? { x, y, w, h } : null)); });
  const yerleriOlc = async () => {
    const pairs = [['p1', { current: plateRefs.current[1] }], ['p2', { current: plateRefs.current[2] }], ['p3', { current: plateRefs.current[3] }],
      ['c0', atRef], ['c1', c1Ref], ['c2', c2Ref], ['c3', yanRef], ['d', deckRef], ['k1', col1Ref], ['k3', col3Ref]];
    const r = await Promise.all(pairs.map(([, ref]) => olc(ref)));
    pairs.forEach(([k], j) => { if (r[j]) rects.current[k] = r[j]; });
    // sıra bendeyken sağdakinin kutusu yerine düğmeler durur: kutu yoksa sütunun alt kısmı kullanılır
    for (const i of [1, 3]) { const kk = rects.current['k' + i]; if (!r[i - 1 === 0 ? 0 : 2] && kk) rects.current['p' + i] = rects.current['p' + i] || { x: kk.x, y: kk.y + kk.h * 0.3, w: kk.w, h: kk.h * 0.6 }; }
  };
  const sonrakiUcus = useCallback(() => {
    const e = kuyruk.current.shift();
    if (!e) { ucuyor.current = false; setUcan(null); setUcanBit(b => b + 1); return; }
    ucuyor.current = true;
    const R0 = rects.current[e.from], R1 = rects.current[e.to];
    if (!R0 || !R1) { sonrakiUcus(); return; }
    const w = 9 * u, h = 11 * u;
    ucanPos.setValue({ x: R0.x + R0.w / 2 - w / 2, y: R0.y + R0.h / 2 - h / 2 });
    ucanA.setValue(0);
    setUcan(e);
    Animated.parallel([
      Animated.timing(ucanPos, { toValue: { x: R1.x + R1.w / 2 - w / 2, y: R1.y + R1.h / 2 - h / 2 }, duration: 340, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(ucanA, { toValue: 1, duration: 340, easing: Easing.linear, useNativeDriver: true }),
    ]).start(() => sonrakiUcus());
  }, [u]);
  const hamKey = !g ? '' : g.epoch + ':' + g.hands.length + ':' + g.handNo + '|' + g.players.map(p => p.discards.length + '.' + ((p.discards[p.discards.length - 1] || {}).id)).join(',') + '|' + g.deck.length + '|' + g.turn + g.phase;
  useEffect(() => { const t = setTimeout(yerleriOlc, 600); return () => clearTimeout(t); }, [win.width, win.height]);
  useEffect(() => {
    if (!g) return;
    const now = { el: g.epoch + ':' + g.hands.length + ':' + g.handNo, dl: g.players.map(p => p.discards.length), top: g.players.map(p => (p.discards[p.discards.length - 1] || {}).id), deck: g.deck.length, turn: g.turn, phase: g.phase };
    const pr = hamPrev.current; hamPrev.current = now;
    if (!pr || pr.el !== now.el || g.phase === 'over') return;
    const ev = [];
    let desteDus = Math.max(0, pr.deck - now.deck);
    // sıra sırasıyla (önceki sıradaki oyuncudan başlayarak) her rakibin hamlesi
    for (let k = 0; k < 4; k++) {
      const j = (pr.turn + k) % 4;
      if (j === 0) continue;
      const onceki = (j + 3) % 4;
      const atti = now.dl[j] > pr.dl[j];
      const yandan = pr.dl[onceki] > 0 && now.dl[onceki] < pr.dl[onceki];   // öncekinin köşesindeki taş alındı
      const cekti = (now.turn === j && now.phase === 'discard') || atti;
      if (cekti && yandan) ev.push({ from: 'c' + onceki, to: 'p' + j, sideTop: pr.top[onceki], yan: true, j });
      else if (cekti && desteDus > 0) { ev.push({ from: 'd', to: 'p' + j, back: true }); desteDus--; }
      if (atti) ev.push({ from: 'p' + j, to: 'c' + j, tile: g.players[j].discards[g.players[j].discards.length - 1], i: j });
      if (j === now.turn) break;
    }
    // yandan alınan taşın yüzü: artık alanın elinde, kimliğinden bulunur
    for (const e of ev) if (e.yan) {
      const P2 = g.players[e.j], hand = P2.hand || (P2.slots || []).filter(Boolean);
      e.tile = hand.find(t => t.id === e.sideTop) || null; if (!e.tile) e.back = true;
    }
    if (!ev.length) return;
    yerleriOlc().then(() => {
      kuyruk.current.push(...ev);
      if (!ucuyor.current) sonrakiUcus();
    });
  }, [hamKey]);
  // uçan taş köşesine varana kadar köşede bir önceki taş görünür
  if (typeof window !== 'undefined' && Platform.OS === 'web') window.__ucanDbg = () => JSON.stringify({ ucan: ucan && { ...ucan, tile: undefined }, k: kuyruk.current.length, ucuyor: ucuyor.current, rects: rects.current, prev: hamPrev.current });
  const varmadi = i => !!ucan && !ucan.back && ucan.i === i || kuyruk.current.some(e => e.i === i);
  if (!g) return <View style={styles.root} />;
  const P = g.players[0];
  const ycols = g.cfg.team ? [[0, 2], [1, 3]] : [[0], [1], [2], [3]];
  // yardımlı oyun: okey taşları ters durur (çekilen okey de), el başında ıstaka seri dizili gelir
  if (!g.cfg.hard && g.phase !== 'over') {
    P.slots.forEach(t => { if (t && t.wild && !t._am) { t.mark = true; t._am = true; } });
    const hk = g.epoch + ':' + g.hands.length;
    if (helped.current !== hk && !P.opened && !NET.busy) { helped.current = hk; if (!g.cfg.egitim) GM.hArrange('seri'); }   // eğitimde el hazır dizili gelir
  }
  // eğitim adımı: neresi parlayacak, hangi taş, taş nereye konacak
  const eg = g.cfg.egitim || null, adim = eg ? eg.adimlar[Math.min(adimK, eg.adimlar.length - 1)] : null;
  if (eg) eg.simdi = adim;
  const coz = x => (typeof x === 'function' ? x(g) : x);
  const parlak = adim && !adim.son && g.turn === 0 ? { yer: coz(adim.hedef) || null, tas: (coz(adim.tas) || []).map(t => t.id), goz: adim.goz ? adim.goz(g) : null } : { yer: null, tas: null, goz: null };
  const disc = g.turn === 0 && g.phase === 'discard';
  const canDraw = g.turn === 0 && g.phase === 'draw';
  const canSide = canDraw;
  const lastOf = i => { const d = g.players[i].discards; return d[d.length - 1]; };
  const prevOf = i => { const d = g.players[i].discards; return d[d.length - 2]; };   // sürüklerken alttaki taş görünür
  const an = E.rackAnalysis(P.slots);
  const hard = !!g.cfg.hard;
  const okeyA = okeySecim();
  const okeyKoy = (id, side) => {
    const tas = okeySec.tas; setOkeySec(null);
    const dene = n => { if (NET.busy && n < 40) { setTimeout(() => dene(n + 1), 50); return; } feedback(act('hProcess', [tas], id, side)); };   // önceki hamlenin cevabı yoldaysa bekle
    dene(0);
    setOv(String(id)); setTimeout(() => setOv(null), 1000);   // kart kapanınca okeyin gittiği per masada bir an parlar
  };
  // perlerin son taşı → perin bütün taşları (soldan sağa): sağ üst köşesinden tutulunca hepsi birlikte taşınır
  const grupSon = {};
  an.melds.flatMap(E.seriBol).forEach(m => { const ids = m.items.map(x => x.t.id), l = P.slots.filter(t => t && ids.includes(t.id)); if (l.length === ids.length) grupSon[l[l.length - 1].id] = l.map(t => t.id).join(','); });
  // yardımlı: işlek taşlar (atarsan 101 ceza) altındaki mor ünlemle görünür (perlerin altında işaret yok: işlek sanılıyordu)
  const hwIds = !hard && g.table.length ? new Set(GM.handOf(P).filter(t => E.isWrongDiscard(t, g.table)).map(t => t.id)) : null;
  const pd = P.pend;
  // puan rozeti: açmadan önce per toplamı; 5+ çift dizildiyse kalan taşların 2 katı (okey 101);
  // açtıktan sonra ıstakada kalan taşların toplamı (çift açtıysa 2 katı)
  const score = (() => {
    const left = P.slots.filter(Boolean), pv = t => t.wild ? 101 : t.n;
    // el sonu hesabıyla aynı: kalan taşların toplamı, elde kalan her okey düz 101 (çift açtıysa hepsi 2 katı)
    const one = ts => ts.reduce((a, t) => a + (t.wild ? 101 : t.n), 0);
    const dbl = ts => 2 * one(ts);
    if (P.opened) { const ck = P.openKind === 'cift'; const v = ck ? dbl(left) : one(left); return { v, bad: ck && v > 200 }; }
    const pc = an.pairs.length + (pd && pd.kind === 'cift' ? pd.val : 0);
    if (pc >= GM.pairsNeed()) return { v: dbl(left.filter(t => !an.pairIds.has(t.id))), bad: false };
    return { v: an.points + (pd && pd.kind === 'seri' ? pd.val : 0), bad: false };
  })();
  const kat = g.cfg.mode === 'katlamali';
  const gbId = GM.canAnnounce(P) ? (GM.handOf(P).find(GM.isGostTwin) || {}).id : null;

  const seriOn = disc && (!P.opened || P.openKind === 'seri');
  const ciftOn = disc && (!P.opened || P.openKind === 'cift' || GM.canPairLay(P));
  const seriLbl = P.opened ? 'Seri Aç' : pd && pd.kind === 'seri' ? 'Seri Aç (' + (pd.val + an.points) + '/' + GM.seriesNeed() + ')' : 'Seri Aç (Puan: ' + an.points + ')';
  const seriSub = P.opened ? null : pd && pd.kind === 'seri' ? (pd.val + an.points) + ' / ' + GM.seriesNeed() : 'Puan: ' + an.points;
  const ciftSub = P.opened ? null : pd && pd.kind === 'cift' ? (pd.val + an.pairs.length) + ' / ' + GM.pairsNeed() + ' çift' : an.pairs.length + ' çift';
  const ciftLbl = P.opened ? 'Çift Aç' : pd && pd.kind === 'cift' ? 'Çift Aç (' + (pd.val + an.pairs.length) + '/' + GM.pairsNeed() + ')' : 'Çift Aç (' + an.pairs.length + ' Çift)';
  const ciftAc = () => (!P.opened ? act('hOpen', 'cift', true) : act('hProcessPairs', []));
  const ciftBas = () => { if (!eg && !set.gostSorma && !NET.busy && GM.gostSor()) { setGostBir(false); setGostSoru(true); } else feedback(ciftAc()); };
  const gostCevap = hamle => { if (gostBir) saveSet({ ...set, gostSorma: true }); setGostSoru(false); feedback(hamle()); };
  const showRegather = (P.opened && P.openedThisTurn && P.openSnap) || P.pend || (P.opened && !P.openedThisTurn && P.turnSnap);
  const penMine = P.penLog.reduce((a, e) => a + (e.amt > 0 ? e.amt : 0), 0);
  const modeLbl = (kat ? 'Katlamalı' : 'Katlamasız') + (g.cfg.team ? ' · Eşli' : '') + ' · El ' + Math.min(g.hands.length + (g.phase === 'over' ? 0 : 1), g.cfg.hands) + '/' + g.cfg.hands;


  const leave = (flash) => { if (NET.on) { NET.on = false; onLeave(flash); return; } const gg = G(); if (gg) { gg.phase = 'over'; gg.epoch++; } onLeave(flash); };
  leaveRef.current = leave;
  const nextHand = () => {
    if (!handEnd || nhDone.current === handEnd) return;
    nhDone.current = handEnd;
    const last = handEnd.last;
    setHandEnd(null); NET.elBek = false;
    if (NET.on) {   // çevrimiçi: herkes hazır olunca (ya da 10 sn dolunca) sonraki eli sunucu dağıtır
      if (!last) { N.ready(NET.masa); return; }
      if (NET.result) showNetSettle(NET.result); else NET.wantSettle = true;
      return;
    }
    if (!last) { GM.nextHand(); bumpRack(); return; }
    // oyun bitti: çip hesabı (bir kez)
    const gg = G(), r = L.payouts(gg.totals, table.bet, !!gg.cfg.team, GM.everOpened()), win = r.pay[0], net = win - table.bet;
    L.addChips(win);
    const up = L.recordGame(net > 0, net);
    L.taskGame((L.salonOf(table.salon) || L.SALONS[0]).id, net > 0, gg.cfg);
    setSettle({ r, net, up, tot: gg.totals.slice() });   // sonuç o anki puanlarla sabitlenir
  };
  const series = g.table.filter(m => m.kind === 'series'), pairs = g.table.filter(m => m.kind === 'pair');
  // masadaki taş boyu: yer oldukça büyük (4 kademe). El içinde sadece küçülür, büyüyüp küçülüp kaymaz; yeni elde baştan.
  const LV = [1.12, 1.0, 0.9, 0.8, 0.7, 0.62, 0.55];   // önce en fazla beşte bir; masa çok dolarsa kaydırma yerine biraz daha küçülür
  const meldW = (n, k) => n * 4.7 * u * k + (n - 1) * 0.15 * u * k + 2 * 0.35 * u * k + 0.6 * u;
  const meldH = k => 6.5 * u * k + 2 * 0.35 * u * k + 0.6 * u;
  // seri perler: her oyuncunun perleri kendi sütununda alt alta dizilir; sütun dolarsa yanına yeni sütun açılır
  const seriCols = k => {
    const H = seriBox ? seriBox.h - 3.4 * u - 1.2 * u : 1e9, mh = meldH(k), gap = 0.5 * u * k, out = [], owners = [];
    for (const m of series) if (!owners.includes(m.owner)) owners.push(m.owner);
    for (const o of owners) {
      let col = null;
      for (const m of series) {
        if (m.owner !== o) continue;
        if (!col || col.h + gap + mh > H) { col = { ms: [], h: 0, w: 0 }; out.push(col); }
        col.h += (col.ms.length ? gap : 0) + mh; col.ms.push(m); col.w = Math.max(col.w, meldW(m.items.length, k));
      }
    }
    return out;
  };
  const fitS = k => {
    if (!seriBox) return false;
    const c = seriCols(k);
    return c.reduce((a, x) => a + x.w, 0) + Math.max(0, c.length - 1) * 1.6 * u * k <= seriBox.w - 2.4 * u;
  };
  // çiftler: bir sütuna sığdığı kadar alt alta, sütun dolunca yandaki sütuna geçer (kaydırma yok)
  const pairCap = k => pairBox ? Math.max(1, Math.floor((pairBox.h - 4.2 * u + 0.8 * u * k) / (meldH(k) + 0.8 * u * k))) : 7;
  const fitP = k => {
    if (!pairBox) return false;
    return meldW(2, k) <= pairBox.w / 3 - 0.4 * u && Math.ceil(pairs.length / pairCap(k)) <= 3;
  };
  const mz = msRef.current;
  if (mz.hand !== g.handNo + ':' + g.epoch) { mz.hand = g.handNo + ':' + g.epoch; mz.s = 0; mz.p = 0; }
  const pickLv = (fit, cur) => { for (let i = cur; i < LV.length; i++) if (fit(LV[i])) return i; return LV.length - 1; };
  if (seriBox) mz.s = pickLv(fitS, mz.s);
  if (pairBox) mz.p = pickLv(fitP, mz.p);
  const ms = seriBox ? LV[mz.s] : 0.9, msP = pairBox ? LV[mz.p] : 0.9;

  // açık bir pencere varken bildirimler pencerenin önünde görünür
  const pencere = giftFor !== null || infoFor !== null || repFor !== null || menuOpen || setOpen || !!rulesOpen || scoreOpen || cezaOpen || ptOpen || chatOpen || gostSoru || !!okeySec || !!settle || !!handEnd;
  return (
    <View style={[styles.root, { paddingTop: pad.t, paddingRight: pad.r, paddingBottom: pad.b, paddingLeft: pad.l }]}>
      <StatusBar hidden />
      <Image pointerEvents="none" source={DOKU.masa} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: win.width, height: win.height }} />
      <BigFlash u={u} msg={big && !big.seri ? big : null} />
      <ChatBubble u={u} text={bubbles[0]} w={36} h={10.5} kutu={{ bottom: 38 * u, left: Math.max(ins.left, 2 * u) + 24 * u }} />

      {/* ---- üst şerit ---- */}
      <View style={[styles.top, { height: 8.2 * u, gap: 1.5 * u, zIndex: betFx ? 5 : 0 }]}>
        <View style={[styles.brand, { gap: 0.8 * u, alignItems: 'center', flexDirection: 'row' }, seritOn && { display: 'none' }]}>
          {table && !L.MODE.offline && !table.egitim && table.bet ? (   // sol üst: masanın bahsi, yanında süre ödülü
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.6 * u, paddingHorizontal: 1.2 * u, paddingVertical: 0.3 * u, borderRadius: 2 * u, backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 1, borderColor: 'rgba(255,201,60,0.45)' }}>
              <Coin s={2.6 * u} />
              <Text allowFontScaling={false} style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2.6 * u }}>{L.chipFmt(table.bet)}</Text>
            </View>
          ) : null}
          {table.net ? <NetPtPill u={u} onPress={() => setPtOpen(true)} onDone={(m, k) => toast(m, k)} /> : null}
          {!L.MODE.offline && !table.net && !table.egitim ? <PtPill u={u} onPress={() => setPtOpen(true)} onClaim={() => { const n = L.ptClaim(); if (n) { sfx('win'); buzz(); toast('Süre ödülü alındı: +' + L.chipFmt(n) + ' çip', 'sonuc'); } }} /> : null}
        </View>
        <View ref={r => { plateRefs.current[2] = r; }} collapsable={false} onLayout={e => { if (!seritOn) ustX.current = e.nativeEvent.layout.x; }} style={{ flexShrink: 3, minWidth: 0, zIndex: bubbles[2] ? 5 : 0 }}><Animated.View style={{ flexShrink: 1, minWidth: 0, transform: [{ translateX: ustKay }] }}><TopPlate u={u} g={g} ince={seritOn} bet={betFx} cur={giftOf(2)} say={bubbles[2]} onGift={eg ? null : () => setGiftFor(2)} onInfo={eg ? null : () => setInfoFor(2)} /></Animated.View></View>
        {seritOn ? <SureSeridi u={u} /> : null}
        <View style={[styles.topActions, { gap: 0.8 * u }, seritOn && { flexGrow: 0 }]}>
          {eg ? null : <View>
            <Btn u={u} sm hitSlop={UST_DOKUN} label="Sohbet" onPress={() => { setChatOpen(true); setUnread(0); }} />
            {unread ? <View pointerEvents="none" style={{ position: 'absolute', right: -0.6 * u, top: -0.6 * u, minWidth: 2.8 * u, height: 2.8 * u, borderRadius: 1.4 * u, backgroundColor: '#ff4d3d', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0.5 * u }}>
              <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 2 * u }}>{unread}</Text></View> : null}
          </View>}
          {eg ? null : <Btn u={u} sm hitSlop={UST_DOKUN} label="Yazboz" onPress={() => setScoreOpen(true)} />}
          <Btn u={u} sm hitSlop={UST_DOKUN} label="Ayarlar" onPress={() => (table ? setMenuOpen(true) : setSetOpen(true))} />
        </View>
      </View>

      {/* ---- masa ---- */}
      <View style={[styles.board, { gap: u, marginTop: 0.8 * u }]}>
        <View ref={col3Ref} collapsable={false} style={[styles.col, { width: 17.5 * u, gap: 0.8 * u, paddingBottom: 6.5 * u }]}>
          <Corner u={u} cref={c2Ref} tile={varmadi(2) ? prevOf(2) : lastOf(2)} />
          <View ref={r => { plateRefs.current[3] = r; }} collapsable={false} style={{ flex: 1, opacity: eg && !(adim && adim.son) ? 0 : 1 }}><SidePlate u={u} i={3} g={g} bet={betFx} cur={giftOf(3)} say={bubbles[3]} onGift={eg ? null : () => setGiftFor(3)} onInfo={eg ? null : () => setInfoFor(3)} /></View>
        </View>
        <Mat u={u} title="SERİ PERLER" limit={kat ? String(GM.seriesNeed(P.opened ? -1 : 0)) : null} side="left" style={{ flex: 1, zIndex: 3 }}>
          <View onLayout={e => { const { width: w, height: h } = e.nativeEvent.layout; if (!seriBox || Math.abs(seriBox.w - w) > 2 || Math.abs(seriBox.h - h) > 2) setSeriBox({ w, h }); }} style={{ flex: 1, marginBottom: 5.8 * u, overflow: 'hidden', flexDirection: 'row', alignItems: 'flex-start', padding: 1.2 * u, paddingLeft: (eg ? 4 : 1.2) * u, paddingTop: 3.4 * u, gap: 1.6 * u * ms }}>
            {series.length ? seriCols(ms).map((c, ci) => (
              <View key={ci} style={{ alignItems: 'flex-start', gap: 0.5 * u * ms }}>
                {c.ms.map(m => <MeldView key={m.id} u={u} m={m} ms={ms} setRef={setMeldRef} over={over === String(m.id)} fresh={isFresh(m.id)} />)}
              </View>
            ))
              : ilkBen ? null : <Text allowFontScaling={false} style={[styles.emptyNote, { fontSize: 2.6 * u, width: seriBox ? seriBox.w - (eg ? 5.2 : 2.4) * u : undefined }, ilkTas(g) && { color: RENK.altin, fontWeight: '800' }]}>{ilkTas(g) ? (g.hands.length ? 'Bu eli ' : 'Oyunu ') + g.players[g.turn].name + ' başlatıyor, ilk taşı bekleniyor.' : g.table.length || g.phase === 'over' || eg ? 'Masada henüz açılmış seri per yok.' : ''}</Text>}
          </View>
          {(eg && !adim.son) || ilkBen ? null : <ModeStrip u={u} g={g} />}
          {ilkBen ? <IlkTasKarti u={u} g={g} /> : null}
          {statusMsg && !pencere && !duy && !DUY.aktif && !(eg && !adim.son) ? (   // uyarı şeridi: seri masasının altındaki boş yerde (taşları kapatmaz)
            <View pointerEvents="none" style={{ position: 'absolute', left: 1.6 * u, right: 1.6 * u, bottom: 1.3 * u, height: 6.2 * u, zIndex: 25, justifyContent: 'center', paddingHorizontal: 1.8 * u, borderRadius: 1.5 * u, borderWidth: 0.35 * u,
              backgroundColor: statusKind === 'bad' ? 'rgba(128,24,14,0.98)' : statusKind === 'alert' ? 'rgba(98,56,8,0.98)' : 'rgba(16,86,50,0.98)', borderColor: statusKind === 'bad' ? '#ff9b8a' : statusKind === 'alert' ? RENK.altinBaslik : '#8ff5c4' }}>
              <Text allowFontScaling={false} numberOfLines={statusMsg.length > 60 ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: RENK.krem, fontWeight: '800', textAlign: 'center', fontSize: (statusMsg.length > 60 ? 2.15 : 2.9) * u, lineHeight: (statusMsg.length > 60 ? 2.85 : 3.9) * u }}>{statusMsg}</Text>
            </View>
          ) : null}
          <BigFlash u={u} msg={big && big.seri ? big : null} />
          {opBan && !duy ? (
            <View pointerEvents="none" style={{ position: 'absolute', top: '13%', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 1.2 * u, paddingVertical: 1 * u, paddingHorizontal: 2.4 * u, borderRadius: 3 * u, backgroundColor: 'rgba(40,17,6,0.96)', borderWidth: 0.4 * u, borderColor: AV[opBan.i], zIndex: 20 }}>
              <Avatar u={u} i={opBan.i} name={opBan.name} size={5.4} />
              <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 3.2 * u }}>{opBan.name} elini açtı</Text>
              <Text allowFontScaling={false} style={{ color: RENK.siyah, backgroundColor: RENK.sari, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.2 * u, paddingHorizontal: 1.2 * u, borderRadius: 1.2 * u, overflow: 'hidden' }}>{opBan.txt}</Text>
            </View>
          ) : null}
        </Mat>
        <View onLayout={e => { setMidBox({ x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width }); setMidH(e.nativeEvent.layout.height); }} style={[styles.mid, { width: 13.6 * u, gap: 0.8 * u }]}>
          <TableInfo u={u} g={g} bet={0} />
          <CenterBox u={u}>
            <TileFace tile={g.gosterge} w={cth * 9 / 11} h={cth} fs={cth * 0.58} />
          </CenterBox>
          <CenterBox u={u} drag={deckDrag} cref={deckRef} nabiz={parlak.yer === 'deste'}>
            <View style={{ opacity: ilkBen ? 0.35 : 1 }}><TileBack w={cth * 9 / 11} h={cth} fs={cth * 0.58} count={g.deck.length} hot={canDraw} /></View>
          </CenterBox>
        </View>
        <Mat u={u} title="ÇİFTLER" limit={kat ? String(GM.pairsNeed(P.opened ? -1 : 0)) : null} side="right" style={{ width: 34 * u, zIndex: 3 }}>
          {/* çiftler üç sütunda: her sütun yukarıdan aşağı dolar */}
          <View pointerEvents="none" style={{ position: 'absolute', top: 3 * u, bottom: u, left: '33.3%', width: 1, backgroundColor: 'rgba(255,255,255,0.14)' }} />
          <View pointerEvents="none" style={{ position: 'absolute', top: 3 * u, bottom: u, left: '66.6%', width: 1, backgroundColor: 'rgba(255,255,255,0.14)' }} />
          <View onLayout={e => { const { width: w, height: h } = e.nativeEvent.layout; if (!pairBox || Math.abs(pairBox.w - w) > 2 || Math.abs(pairBox.h - h) > 2) setPairBox({ w, h }); }} style={{ flex: 1, overflow: 'hidden', flexDirection: 'row', paddingTop: 3.4 * u, paddingBottom: 0.8 * u }}>
            {[0, 1, 2].map(c => {
              const cap = pairCap(msP);
              return (
                <View key={c} style={{ width: '33.33%', alignItems: 'center', gap: 0.8 * u * msP }}>
                  {pairs.slice(c * cap, (c + 1) * cap).map(m => <MeldView key={m.id} u={u} m={m} ms={msP} setRef={setMeldRef} over={over === String(m.id)} fresh={isFresh(m.id)} />)}
                </View>
              );
            })}
          </View>
        </Mat>
        <View ref={col1Ref} collapsable={false} style={[styles.col, { width: 17.5 * u, gap: 0.8 * u, paddingBottom: 6.5 * u, zIndex: bubbles[1] ? 5 : 0 }]}>
          {g.turn === 0 && g.phase !== 'over'
            ? <MiniPlate u={u} i={1} g={g} onInfo={eg ? null : () => setInfoFor(1)}><Corner u={u} k={0.75} cref={c1Ref} tile={varmadi(1) ? prevOf(1) : lastOf(1)} /></MiniPlate>
            : <Corner u={u} cref={c1Ref} tile={varmadi(1) ? prevOf(1) : lastOf(1)} />}
          {g.turn === 0 && g.phase !== 'over' ? (
            // sıra bende: sağdaki oyuncunun kutusu yerine açma düğmeleri
            <View style={{ flex: 1, justifyContent: 'center', gap: 0.7 * u }}>
              {/* düğmeler hep yerinde; kullanılamayan griye döner (yardımsızda "Taşları İşle" yok) */}
              <ActBtn u={u} label="Seri Aç" pri disabled={eg ? parlak.yer !== 'seri' : !(seriOn && !(pd && pd.kind !== 'seri'))} nabiz={parlak.yer === 'seri'} onPress={() => feedback(!P.opened ? act('hOpen', 'seri', true) : act('hLay'))} />
              <ActBtn u={u} label="Çift Aç" pri disabled={eg ? parlak.yer !== 'cift' : !(ciftOn && !(pd && pd.kind !== 'cift'))} nabiz={parlak.yer === 'cift'} onPress={ciftBas} />
              <ActBtn u={u} label="Geri Topla" disabled={!!eg || !(showRegather && disc)} onPress={() => feedback(act('hRegather'))} />
              {hard ? null : <ActBtn u={u} label="Taşları İşle" disabled={!!eg || !(P.opened && disc)} onPress={() => feedback(act('hProcessAll'))} />}
            </View>
          ) : (
            <View ref={r => { plateRefs.current[1] = r; }} collapsable={false} style={{ flex: 1 }}><SidePlate u={u} i={1} g={g} bet={betFx} cur={giftOf(1)} say={bubbles[1]} onGift={eg ? null : () => setGiftFor(1)} onInfo={eg ? null : () => setInfoFor(1)} /></View>
          )}
          {/* sıra bende: sağdakinin kutusu yerinde düğmeler var, balonu attığı taşın üstünde çıkar */}
          {g.turn === 0 && g.phase !== 'over' ? (() => {
            const kisa = !bubbles[1] || balonBoy(bubbles[1], 14.2, 10.2, 2.3) >= 2;   // uzun yazıda balon sola doğru genişler
            return <ChatBubble u={u} dar={kisa} text={bubbles[1]} w={kisa ? 14.2 : 32} h={10.2} kutu={{ top: 0, right: 0, width: (kisa ? 17.5 : 36) * u, height: 11.6 * u, alignItems: kisa ? 'center' : 'flex-end', justifyContent: 'center' }} />;
          })() : null}
        </View>
      </View>

      {/* ---- benim bölümüm ---- */}
      <View style={[styles.me, { marginTop: 0.8 * u }]}>
        <View style={{ width: 17.5 * u, alignItems: 'center', marginTop: -7.5 * u, alignSelf: 'stretch' }}>
          <Corner u={u} cref={yanRef} tile={(ghost && ghost.src === 'side') || varmadi(3) ? prevOf(3) : lastOf(3)} hot={canSide && !!lastOf(3)} drag={sideDrag} nabiz={parlak.yer === 'yan'} />
          {disc && P.sideTile && !P.sideUsed && !eg ? (
            <Pressable onPress={() => feedback(act('hReturnSide'))}
              style={({ pressed }) => ({ marginTop: 0.8 * u, width: 15.5 * u, minHeight: 7.4 * u, alignItems: 'center', justifyContent: 'center', paddingLeft: 4.4 * u, paddingRight: 1.2 * u, opacity: pressed ? 0.8 : 1, transform: [{ translateY: pressed ? 1 : 0 }] })}>
              <Skin src={DOKU.geriBirak} cr={0.8} />
              <Text allowFontScaling={false} style={{ color: C.ink, fontWeight: '900', fontSize: 2.4 * u, lineHeight: 2.6 * u, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } }}>{'Geri\nBırak'}</Text>
            </Pressable>
          ) : null}
          {!hard ? <DizBtn u={u} src={DOKU.dizCift} label={'ÇİFT\nDİZ'} h={geom.height - (disc && P.sideTile && !P.sideUsed && !eg ? 9 * u : 0)} soluk={!!eg} onPress={() => { if (NET.busy) return; if (eg) { feedback({ ok: false, msg: 'Eğitimde taşları elinle taşı. Bu düğmeyi oyunda kullanırsın.' }); return; } GM.hArrange('cift'); bumpRack(); tick(); }} /> : null}
        </View>
        <View onLayout={e => setRackX(e.nativeEvent.layout.x)} style={{ width: rackW, gap: 0.5 * u, zIndex: 10 }}>
          {midBox ? (   // puan rozeti: destenin tam altında, ucu ıstakaya değer
            <View pointerEvents="none" style={{ position: 'absolute', zIndex: 30, elevation: 30, top: 0.2 * u, left: midBox.x - rackX, width: midBox.w, alignItems: 'center' }}>
              <View style={[styles.limPill, { height: 5.4 * u, minWidth: 10 * u, borderRadius: 2.7 * u, borderWidth: 0.35 * u, paddingHorizontal: 1.4 * u, backgroundColor: score.bad ? '#7a1d22' : '#1f3b8a', borderColor: score.bad ? '#ff7a6e' : '#a9c2ff' }]}>
                <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.6 * u, includeFontPadding: false }}>{score.v}</Text>
              </View>
              <View style={[styles.limTip, { width: 1.6 * u, height: 1.6 * u, marginTop: -1 * u, backgroundColor: score.bad ? '#ff7a6e' : '#a9c2ff' }]} />
            </View>
          ) : null}
          <View style={[styles.srow, { gap: 1.2 * u }]}>
            <BetTag u={u} fx={betFx} style={{ top: -4.4 * u, left: 6 * u, alignSelf: 'auto' }} />
            <View style={{ flexShrink: 1, minWidth: 0, marginLeft: 4 * u }}>
            {g.turn === 0 && g.phase !== 'over' ? <SiraIsik u={u} k={4.6} /> : null}
            <Pressable disabled={!!eg} onPress={() => setInfoFor(0)} style={[styles.meplate, { height: 6 * u, borderRadius: 3 * u, paddingLeft: 0.6 * u, paddingRight: 1.4 * u, gap: 0.9 * u, minWidth: 0, overflow: 'hidden' }]}>
              <Skin src={DOKU.bilgi} />
              {g.turn === 0 && g.phase !== 'over' ? <TimeFill u={u} who="me" r={3 * u} /> : null}
              <FotoBas uri={eg ? null : FOTO.list[0]}><Avatar u={u} i={0} name={P.name} size={4.8} /></FotoBas>
              <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={[styles.nm, { fontSize: 2.4 * u, flexShrink: 1 }]}>{table.net ? P.name : L.wallet().name}</Text>
              {stateChips(u, P)}
            </Pressable>
            </View>
            {eg ? null : <Pressable ref={r => { HED_YER[0] = r; }} collapsable={false} onPress={() => setGiftFor(0)} hitSlop={6} style={{ width: 10.6 * u, height: 9.6 * u, marginVertical: -1.8 * u, borderRadius: 1.6 * u, backgroundColor: 'rgba(0,0,0,0.3)', borderWidth: 1, borderStyle: 'dashed', borderColor: giftOf(0) ? 'rgba(255,255,255,0.16)' : 'rgba(255,187,51,0.55)', alignItems: 'center', justifyContent: 'center', paddingBottom: giftOf(0) ? 0 : 1.6 * u, flexShrink: 0 }}>
              {giftOf(0) ? <GiftIcon name={giftOf(0).em} size={9 * u} /> : (
                <View style={{ alignItems: 'center' }}>
                  <GiftIcon name="Kalp" size={3.4 * u} />
                  <Text ufak allowFontScaling={false} numberOfLines={1} style={{ color: RENK.altin, fontWeight: '800', fontSize: boySigar('Hediye', Math.max(9, 2 * u), 9.7 * u), lineHeight: 3 * u, marginTop: 0.3 * u }}>Hediye</Text>
                </View>
              )}
            </Pressable>}
            <Pressable onPress={() => setCezaOpen(true)} hitSlop={6} style={({ pressed }) => ({ height: 6.4 * u, paddingHorizontal: 1.3 * u, borderRadius: 1.6 * u, backgroundColor: pressed ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.34)', borderWidth: 1, borderColor: 'rgba(255,187,51,0.6)', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 0.9 * u, flexShrink: 0 })}>
              <Text allowFontScaling={false} style={{ color: RENK.altin, fontWeight: '900', fontSize: 2.2 * u, textAlign: 'center', lineHeight: 2.5 * u }}>{'Cezalarım\nÖdüllerim'}</Text>
              {(() => { const n = (P.penLog || []).reduce((a, e) => a + e.amt, 0); return n ? <Text allowFontScaling={false} style={{ color: n > 0 ? RENK.kirmizi : RENK.yesil, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 2.8 * u }}>{n > 0 ? '+' + n : fmt(n)}</Text> : null; })()}
            </Pressable>
            <View style={{ flex: 1, minWidth: 0 }} />
          </View>
          <View ref={rackRef} collapsable={false}>
            <Rack slots={P.slots} geom={geom} ver={rackVer} freshId={g.freshId} gbId={gbId} gbShow={!hard} hwIds={hwIds} hedefIds={parlak.tas} hedefGoz={parlak.goz} grupSon={grupSon} onGrup={onGrup}
              myTurn={g.turn === 0 && g.phase !== 'over'} onDrop={onDrop} onDropOut={onDropOut} onGost={onGost} onHoverOut={onHoverOut} />
            <SiraParla u={u} k={g.turn === 0 && g.phase !== 'over' ? siraK : 0} gizle={!!duy} w={geom.width} h={geom.height} />
          </View>
        </View>
        <View style={{ width: 17.5 * u, alignItems: 'center', marginTop: -7.5 * u, alignSelf: 'stretch' }}>
          <Corner u={u} cref={atRef} tile={lastOf(0)} hot={disc} over={over === 'at'} nabiz={parlak.yer === 'at'} patla={ilkBen} />
          {!hard ? <DizBtn u={u} src={DOKU.dizSeri} label={'SERİ\nDİZ'} h={geom.height} soluk={!!eg} onPress={() => { if (NET.busy) return; if (eg) { feedback({ ok: false, msg: 'Eğitimde taşları elinle taşı. Bu düğmeyi oyunda kullanırsın.' }); return; } GM.hArrange('seri'); bumpRack(); tick(); }} /> : null}
        </View>
      </View>

      {ghost ? (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, zIndex: 999, transform: [...ghostPos.getTranslateTransform(), { scale: 1.1 }], shadowColor: RENK.siyah, shadowOpacity: 0.55, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}>
          {ghost.tile ? <TileFace tile={ghost.tile} w={geom.cellW} h={geom.tileH} fs={geom.fs} />
            : <TileBack w={geom.cellW} h={geom.tileH} fs={geom.fs} count="" />}
        </Animated.View>
      ) : null}

      {hedUc.map(e => <HediyeUcus key={e.k} u={u} H={win.height} e={e} onVar={hedVar} />)}
      {ucan ? (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, zIndex: 998, elevation: 60, opacity: ucan.back ? ucanA.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }) : 1,
          transform: [...ucanPos.getTranslateTransform(), { scale: ucanA.interpolate({ inputRange: [0, 0.5, 1], outputRange: ucan.back ? [1, 0.95, 0.7] : [0.85, 1.08, 1] }) }], shadowColor: RENK.siyah, shadowOpacity: 0.5, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } }}>
          {ucan.back || !ucan.tile ? <TileBack w={9 * u} h={11 * u} fs={6.4 * u} count="" /> : <TileFace tile={ucan.tile} w={9 * u} h={11 * u} fs={6.4 * u} glow={false} />}
        </Animated.View>
      ) : null}

      {/* el sonu */}
      {chatOpen ? <ChatPanel u={u} ins={ins} msgs={chat} names={g.players.map((p, k) => k === 0 ? L.wallet().name : p.name)} onSend={sendChat} onClose={() => setChatOpen(false)} /> : null}
      <Sheet visible={!!handEnd} zemin="rgba(8,3,0,0.86)">
        <View style={[styles.modalBg, { backgroundColor: 'rgba(8,3,0,0.86)' }]}>
          {handEnd ? <ElSonu u={u} g={g} rec={handEnd.rec} last={handEnd.last} onNext={nextHand} /> : null}
        </View>
      </Sheet>

      <Sheet visible={!!settle}>
        <View style={styles.modalBg}>
          {settle ? (() => {
            const tot = settle.tot || g.totals;
            const order = [0, 1, 2, 3].sort((a, b) => tot[a] - tot[b]);
            const best = tot[order[0]];
            const mine = g.cfg.team ? ((tot[0] + tot[2]) < (tot[1] + tot[3]) ? 'Tebrikler, takımınız oyunu kazandı!' : (tot[0] + tot[2]) === (tot[1] + tot[3]) ? 'Berabere bitti.' : 'Rakip takım oyunu kazandı.')
              : tot[0] === best ? 'Tebrikler, oyunu sen kazandın!' : g.players[order[0]].name + ' oyunu kazandı.';
            const po = [0, 1, 2, 3].sort((a, b) => (settle.r.pay[b] - settle.r.pay[a]) || (tot[a] - tot[b]));   // çipi eşit olanlar (kaybeden iki kişi) puana göre
            return (
              <View style={{ width: '86%', maxHeight: '92%', paddingTop: 7.2 * u, paddingBottom: 3 * u, paddingHorizontal: 4.4 * u, marginTop: 5 * u }}><Frame9 src={DOKU.panel} k={5.5 * u} />
                <Serit u={u}>OYUN BİTTİ</Serit>
                <Text allowFontScaling={false} style={{ color: RENK.altinBaslik, fontWeight: '800', textAlign: 'center', fontSize: 3.2 * u }}>{mine}</Text>
                {g.cfg.team ? (() => {   // eşli: takımların toplam puanı ve fark
                  const biz = tot[0] + tot[2], onlar = tot[1] + tot[3], fark = Math.abs(biz - onlar);
                  const ad0 = table.net ? g.players[0].name : L.wallet().name;
                  const Kutu = ({ ad, v, iyi, alt }) => (
                    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 0.8 * u, borderRadius: 1.6 * u, backgroundColor: iyi ? 'rgba(40,150,80,0.35)' : 'rgba(0,0,0,0.35)', borderWidth: 0.3 * u, borderColor: iyi ? RENK.yesil : 'rgba(255,215,122,0.4)' }}>
                      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.6 * u }}>{ad}</Text>
                      <Text allowFontScaling={false} style={{ color: iyi ? RENK.yesil : RENK.altinBaslik, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.4 * u }}>{v}</Text>
                      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: RENK.metinSoluk, fontWeight: '700', fontSize: 2.2 * u }}>{alt}</Text>
                    </View>
                  );
                  return (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.6 * u, marginTop: 1.2 * u }}>
                      <Kutu ad={'Takımınız (' + (table.net ? g.players[0].name : L.wallet().name) + ' + ' + g.players[2].name + ')'} v={biz} iyi={biz < onlar} alt={ad0 + ' ' + tot[0] + ' · ' + g.players[2].name + ' ' + tot[2]} />
                      <View style={{ alignItems: 'center' }}>
                        <Text allowFontScaling={false} style={{ color: RENK.metinSoluk, fontWeight: '800', fontSize: 2.2 * u }}>FARK</Text>
                        <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4 * u }}>{fark}</Text>
                      </View>
                      <Kutu ad={'Rakip (' + g.players[1].name + ' + ' + g.players[3].name + ')'} v={onlar} iyi={onlar < biz} alt={g.players[1].name + ' ' + tot[1] + ' · ' + g.players[3].name + ' ' + tot[3]} />
                    </View>
                  );
                })() : null}
                {(L.MODE.offline && !table.net) || !table.bet ? (
                  <View style={{ marginVertical: 1.4 * u }}>
                    {order.map((i, k) => (
                      <SonSatir key={i} u={u} ben={i === 0} kupa={g.cfg.team ? ((i % 2 === 0) ? (tot[0] + tot[2]) < (tot[1] + tot[3]) : (tot[1] + tot[3]) < (tot[0] + tot[2])) : tot[i] === best}>
                        <Text allowFontScaling={false} style={{ flex: 1, color: i === 0 ? RENK.koyuYazi : RENK.krem, fontWeight: '900', fontSize: 3.2 * u }}>{g.cfg.team ? '' : (1 + order.filter(j => tot[j] < tot[i]).length) + '. '}{i === 0 ? L.wallet().name : g.players[i].name}{i === 0 ? '  (sen)' : ''}</Text>
                        <Text allowFontScaling={false} style={{ color: i === 0 ? RENK.koyuYazi : RENK.altinBaslik, fontWeight: '900', fontSize: 3.2 * u }}>{g.cfg.team ? '' : tot[i] + ' puan'}</Text>
                      </SonSatir>
                    ))}
                    <Text allowFontScaling={false} style={{ color: C.muted, textAlign: 'center', fontSize: 2.8 * u, marginTop: u }}>{table.net ? 'Kendi Kahvehanen: çipsiz oyun ama DP kazanılır. Her oyuncuya +20 DP, birinciye +50 DP. En az puan birinci.' : 'Çevrimdışı oyun: çip kazanılmaz, kaybedilmez.'}</Text>
                  </View>
                ) : <>
                <View style={{ alignItems: 'center', marginVertical: 1.2 * u }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', height: 7.4 * u, paddingLeft: 12 * u, paddingRight: 3 * u }}>
                    <Skin src={DOKU.son.cip} />
                    <Image source={DOKU.son.cipler} resizeMode="contain" style={{ position: 'absolute', left: 0.4 * u, top: 0, width: 11 * u, height: 7.4 * u }} />
                    <Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.4 * u, color: settle.r.pay[0] > 0 ? RENK.yesil : RENK.pembe }}>{settle.r.pay[0] > 0 ? '+' + L.chipFmt(settle.r.pay[0]) : '−' + L.chipFmt(table.bet)} çip</Text>
                    <Text allowFontScaling={false} style={{ color: RENK.metinSoluk, fontWeight: '700', fontSize: 2.6 * u, marginLeft: 1.6 * u }}>Bakiye: {settle.bal !== undefined ? L.chipFmt(settle.bal) : table.net ? '…' : L.chipFmt(L.wallet().chips)}</Text>
                  </View>
                </View>
                {po.map((i, k) => (
                  <SonSatir key={i} u={u} ben={i === 0} kupa={k === 0 && settle.r.pay[i] > 0}>
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ flex: 1, color: i === 0 ? RENK.koyuYazi : RENK.krem, fontWeight: '900', fontSize: 3.2 * u }}>{i === 0 ? L.wallet().name : g.players[i].name}</Text>
                    <Text allowFontScaling={false} numberOfLines={1} style={{ color: i === 0 ? RENK.koyuYazi : RENK.altinBaslik, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3 * u, width: 20 * u, textAlign: 'right', ...(g.cfg.team ? { width: 0 } : null) }}>{g.cfg.team ? '' : tot[i] + ' puan'}</Text>
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: i === 0 ? '#5a3300' : RENK.metinSoluk, fontSize: 2.6 * u, fontWeight: '700', width: 36 * u, textAlign: 'center' }}>{settle.r.fee[i] ? 'masa ücreti −' + L.chipFmt(settle.r.fee[i]) : settle.r.pay[i] && settle.r.pay[i] <= table.bet ? 'bahis iadesi' : ''}</Text>
                    <Text allowFontScaling={false} style={{ color: i === 0 ? (settle.r.pay[i] > 0 ? '#1b5e20' : RENK.koyuYazi) : settle.r.pay[i] ? RENK.yesil : RENK.metinSoluk, fontWeight: '900', fontSize: 3.2 * u, width: 21 * u, textAlign: 'right' }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{settle.r.pay[i] ? '+' + L.chipFmt(settle.r.pay[i]) : '−' + L.chipFmt(table.bet)}</Text>
                  </SonSatir>
                ))}
                {settle.up ? <Text allowFontScaling={false} style={{ color: C.amber, textAlign: 'center', fontSize: 3.2 * u, fontWeight: '800', marginTop: u }}>SEVİYE {settle.up.lv} · Seviye ödülü: +{L.chipFmt(settle.up.reward)} çip</Text> : null}
                <Text allowFontScaling={false} style={{ color: C.muted, textAlign: 'center', fontSize: 2.8 * u, marginTop: u }}>{g.cfg.team ? 'Kazanan takım ortadaki çipleri paylaşır. Kazananların payından %7 masa ücreti kesilir.' : 'Birinci, ortadaki çiplerin kalanını alır ve kazancından %7 masa ücreti kesilir. İkinci, yatırdığı çipi geri alır.'}</Text>
                </>}
                <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 1.4 * u, marginTop: 1.4 * u }}>
                  <SonBtn u={u} pri label="Aynı Masada Tekrar" onPress={() => { setSettle(null); onAgain(); }} />
                  <SonBtn u={u} label="Lobiye Dön" onPress={() => { setSettle(null); leave(null); }} />
                  <SonBtn u={u} label="Yazboz" onPress={() => setScoreOpen(true)} />
                </View>
              </View>
            );
          })() : null}
        </View>
      </Sheet>

      {/* oyuncu profili: masadaki oyuncunun adına/resmine dokununca */}
      <Sheet visible={ptOpen}>
        <Pressable style={styles.modalBg} onPress={() => setPtOpen(false)}>
          {ptOpen ? (() => {
            const o = table && table.net ? NET.pt || { sec: 0, got: 0, t: Date.now() } : null, hedef = o && L.PT_GOALS[o.got];   // çevrimiçinde süreyi sunucu sayar
            const pt = o ? { got: o.got, sec: Math.min(hedef ? hedef[0] : o.sec, o.sec + (g.phase === 'over' ? 0 : (Date.now() - o.t) / 1000)) } : L.ptState();
            const gl = L.PT_GOALS[pt.got], ptPct = gl ? Math.min(100, Math.floor(pt.sec * 100 / gl[0])) : 0;
            return (
              <Pressable onPress={() => {}} style={[styles.modal, { width: '88%', maxHeight: '92%', ...PEN(u) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
                <KapatX u={u} onPress={() => setPtOpen(false)} />
                <Baslik u={u}>Oyun Süresi Ödülleri</Baslik>
                <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, textAlign: 'center' }}>Toplam oyun süren: <Text style={{ color: C.amber, fontWeight: '800' }}>{L.ptFmt(pt.sec)}</Text>. Süre sadece masada oyun oynarken işler; oyun bitince durur, yeni oyunda kaldığı yerden devam eder. Son ödülden sonra hepsi en baştan yeniden başlar.{(pt.round || 1) > 1 ? ' (' + pt.round + '. tur)' : ''}</Text>
                <ScrollView style={{ marginTop: 1.4 * u, flexGrow: 0 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 0.8 * u }}>
                    {L.PT_GOALS.map((gg, k) => {
                      const done = k < pt.got, cur = k === pt.got, pc = cur ? ptPct : done ? 100 : 0;
                      return (
                        <View key={k} style={{ width: '49.4%', flexDirection: 'row', alignItems: 'center', gap: u, minHeight: 5.2 * u, paddingHorizontal: 1.2 * u, borderRadius: u, backgroundColor: 'rgba(0,0,0,0.3)', borderWidth: cur ? 0.4 * u : 0, borderColor: C.amber }}>
                          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ width: 12 * u, color: done ? C.muted : C.ink, fontWeight: '700', fontSize: 2.2 * u }}>{L.ptLabel(gg[0])}</Text>
                          <View style={{ flex: 1, height: 1 * u, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}><View style={{ width: pc + '%', height: '100%', backgroundColor: done ? '#b07a2a' : C.amber }} /></View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', width: 12 * u, opacity: done ? 0.6 : 1 }}><Coin s={2.2 * u} /><Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ flex: 1, color: C.ink, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2.2 * u }}>{L.chipShort(gg[1])}</Text></View>
                          <Text allowFontScaling={false} style={{ width: 8 * u, textAlign: 'right', color: C.good, fontWeight: '700', fontSize: 2 * u }}>{done ? 'Alındı ✓' : cur ? pc + '%' : ''}</Text>
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>
                <Btn u={u} label="Kapat" style={{ marginTop: 1.6 * u, minHeight: 7.4 * u }} onPress={() => setPtOpen(false)} />
              </Pressable>
            );
          })() : null}
        </Pressable>
      </Sheet>
      <Sheet visible={infoFor !== null}>
        <Pressable style={styles.modalBg} onPress={() => setInfoFor(null)}>
          {infoFor === 0 ? (() => {   // kendi profilim
            const w = L.wallet(), st = table.net ? L.benim() : w.st, lv = L.levelInfo(st.xp), pct = st.games ? Math.round(st.wins * 100 / st.games) : 0;   // çevrimiçinde sunucudaki gerçek değerler
            const nm = table.net ? g.players[0].name : w.name;
            const box = (k, v) => (
              <View key={k} style={{ flex: 1, minWidth: 18 * u, alignItems: 'center', paddingVertical: u, borderRadius: 1.4 * u, backgroundColor: 'rgba(0,0,0,0.3)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
                <Text allowFontScaling={false} style={{ color: RENK.altin, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.6 * u }}>{v}</Text>
                <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, marginTop: 0.2 * u }}>{k}</Text>
              </View>
            );
            return (
              <Pressable onPress={() => {}} style={[styles.modal, { width: '70%', ...PEN(u) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
                <KapatX u={u} onPress={() => setInfoFor(null)} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.6 * u }}>
                  <FotoBas uri={FOTO.list[0]}><Avatar u={u} i={0} name={nm} size={9} /></FotoBas>
                  <View style={{ flex: 1 }}>
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ color: C.ink, fontWeight: '900', fontSize: 4.4 * u }}>{nm}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: u, marginTop: 0.4 * u }}>
                      <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.6 * u }}>Seviye {lv.lv}</Text>
                      <View style={{ flex: 1, maxWidth: 24 * u, height: 1.2 * u, borderRadius: u, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}><View style={{ width: Math.round(lv.rest * 100 / lv.need) + '%', height: '100%', backgroundColor: C.amber }} /></View>
                      <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2 * u }}>{lv.rest}/{lv.need} DP</Text>
                    </View>
                  </View>
                  {(table.net ? NET.chips : !L.MODE.offline) ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.6 * u }}><Coin s={3.4 * u} /><Text allowFontScaling={false} style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.6 * u }}>{L.chipFmt(table.net ? (NET.chips || 0) : w.chips)}</Text></View> : null}
                </View>
                <Text allowFontScaling={false} style={{ color: C.amber, fontWeight: '800', fontSize: 2.6 * u, letterSpacing: 0.3 * u, marginTop: 1.8 * u, marginBottom: 0.8 * u }}>İSTATİSTİKLER</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: u }}>
                  {box('Oyun', L.chipFmt(st.games))}{box('Kazanılan', L.chipFmt(st.wins))}{box('Kazanma', '%' + pct)}{table.net ? null : box('En büyük kazanç', L.chipShort(w.st.best))}
                </View>
                <Btn u={u} label="Kapat" style={{ marginTop: 2 * u }} onPress={() => setInfoFor(null)} />
              </Pressable>
            );
          })() : infoFor !== null ? (() => {
            const i = infoFor, P = g.players[i], st = L.botStats(P.name), pr = infoProf && infoProf.ad === P.name ? infoProf : null, lv = pr ? L.levelInfo(pr.xp || 0).lv : L.seviye(P.name);
            const kukla = !!table.net && /\(Bot\)$/.test(P.name);   // masadan kalkan oyuncunun yerinde bilgisayar oynuyor
            const yok = !!table.net && !pr && !kukla, lvYaz = pr || !table.net || L.seviyeVar(P.name) ? 'Seviye ' + lv : '';   // bilgi gelene kadar uydurma sayı gösterme
            const bilg = kukla || (/^Bot\d$/.test(P.name) && !pr);   // kahvehaneye kurucunun çağırdığı bot: uydurma istatistik, arkadaş ekleme, şikâyet yok
            const fr = social.friends.includes(P.name), bl = social.blocked.includes(P.name);
            const tog = key => { const n = L.toggleSocial(key, P.name); setSocial({ ...n }); toast(key === 'friends' ? (n.friends.includes(P.name) ? P.name + ' arkadaşlarına eklendi' : P.name + ' arkadaşlıktan çıkarıldı') : (n.blocked.includes(P.name) ? P.name + ' engellendi: hediyelerini ve mesajlarını görmeyeceksin' : P.name + ' oyuncusunun engeli kaldırıldı'), 'sonuc'); };
            // çevrimiçi masada istek ve engel sunucuya gider (lobideki Arkadaşlar penceresiyle aynı)
            const ekle = async () => {
              if (!table.net) { tog('friends'); return; }
              const r = await N.arkadasEkle(P.name).catch(() => null); toast((r && r.msg) || 'Bağlantı sorunu, tekrar dene.', r && r.ok ? 'sonuc' : 'bad');
              if (r && r.ok) setIstek(o => ({ ...o, [P.name]: true }));
            };
            const engel = async () => { tog('blocked'); if (table.net && pr && pr.oyuncu) await (bl ? N.engelKaldir(pr.oyuncu) : N.engelle(pr.oyuncu)).catch(() => null); };
            const arkadas = table.net ? arkSet.has(P.name) : fr, istendi = table.net && !!istek[P.name];
            const row = (k, v) => (
              <View key={k} style={{ flex: 1, minWidth: 18 * u, alignItems: 'center', paddingVertical: u, borderRadius: 1.4 * u, backgroundColor: 'rgba(0,0,0,0.3)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
                <Text allowFontScaling={false} style={{ color: RENK.altin, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 3.6 * u }}>{v}</Text>
                <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, marginTop: 0.2 * u }}>{k}</Text>
              </View>
            );
            return (
              <Pressable onPress={() => {}} style={[styles.modal, { width: '70%', ...PEN(u) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
                <KapatX u={u} onPress={() => setInfoFor(null)} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.6 * u }}>
                  <FotoBas uri={FOTO.list[i]}><Avatar u={u} i={i} name={P.name} size={9} /></FotoBas>
                  <View style={{ flex: 1 }}>
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ color: C.ink, fontWeight: '900', fontSize: 4.4 * u }}>{P.name}</Text>
                    <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.6 * u }}>{kukla ? 'Oyuncu masadan kalktı, yerine bilgisayar oynuyor' : bilg ? 'Bilgisayar oyuncusu' : lvYaz}{g.cfg.team ? (i === 2 ? ' · Eşin' : ' · Rakip') : ''}{arkadas ? ' · Arkadaşın' : ''}</Text>
                  </View>
                </View>
                {bilg ? null : <Text allowFontScaling={false} style={{ color: C.amber, fontWeight: '800', fontSize: 2.6 * u, letterSpacing: 0.3 * u, marginTop: 1.8 * u, marginBottom: 0.8 * u }}>İSTATİSTİKLER</Text>}
                {bilg ? null : yok ? <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.6 * u, textAlign: 'center', paddingVertical: 1.6 * u }}>{infoProf && infoProf.yok ? 'Bilgiler alınamadı. İnternetini kontrol et.' : 'Bilgiler yükleniyor…'}</Text> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: u }}>
                  {pr ? <>{row('Çip', L.chipShort(pr.cip || 0))}{row('Oyun', L.chipFmt(pr.oyun || 0))}{row('Galibiyet', L.chipFmt(pr.galibiyet || 0))}{row('Kazanma', '%' + ((pr.oyun || 0) ? Math.round(100 * (pr.galibiyet || 0) / pr.oyun) : 0))}</>
                    : <>{row('Oyun', L.chipFmt(st.games))}{row('Kazanma', '%' + st.winPct)}{row('El bitirme', L.chipFmt(st.finish))}{row('Okey atma', L.chipFmt(st.okey))}{row('En yüksek açış', st.best)}</>}
                </View>}
                <View style={{ flexDirection: 'row', gap: 1.2 * u, marginTop: 2 * u }}>
                  {arkadas || bilg ? null : <Btn u={u} pri disabled={istendi} label={istendi ? 'İstek Gönderildi ✓' : '+ Arkadaş Ekle'} style={{ flex: 1 }} onPress={ekle} />}
                  {kukla ? null : <Btn u={u} label="Hediye Yolla" style={{ flex: 1 }} onPress={() => { setInfoFor(null); setTimeout(() => setGiftFor(i), 350); }} />}
                </View>
                <View style={{ flexDirection: 'row', gap: 1.2 * u, marginTop: 1 * u }}>
                  {bilg ? null : <Btn u={u} label={bl ? 'Engeli Kaldır' : 'Engelle'} style={{ flex: 1 }} onPress={engel} />}
                  {bilg ? null : <Btn u={u} label="Bildir" style={{ flex: 1 }} onPress={() => { setInfoFor(null); setTimeout(() => setRepFor(i), 350); }} />}
                  <Btn u={u} label="Kapat" style={{ flex: 1 }} onPress={() => setInfoFor(null)} />
                </View>
              </Pressable>
            );
          })() : null}
        </Pressable>
      </Sheet>
      {/* oyuncuyu bildir (şikayet) */}
      <Sheet visible={repFor !== null}>
        {repFor !== null ? <BildirMasa u={u} ad={g.players[repFor].name} kapat={() => setRepFor(null)} gonder={async (w, not) => {
          const ad = g.players[repFor].name; L.addReport(ad, w);
          if (table && table.net) { const r = await N.bildirAd(ad, w, aciklamaYap(not, chat.filter(c => c.i === repFor).slice(-15).map(c => c.t).join(' | '))).catch(() => null); if (!r) return 'Bağlantı sorunu, gönderilemedi. Tekrar dene.'; if (!r.ok) return r.msg || 'Gönderilemedi.'; }
          setRepFor(null); toast('Bildirimin alındı, teşekkürler. Ekibimiz inceleyecek.', 'sonuc');
        }} /> : null}
      </Sheet>
      <Sheet visible={giftFor !== null}>
        <View style={styles.modalBg}>
          {giftFor !== null ? (() => {
            const i = giftFor, P = g.players[i], cur = giftOf(i), cat = GIFT_CATS.find(c => c.id === gcat && (!NET.on || !c.perm || L.ONL.kaliciHediye)) || GIFT_CATS[0];
            const curName = cur ? cur.em : '';
            const mp = !cur ? '' : cur.kind === 'oz' ? 'Üzerinde kalıcı hediye var (' + curName + '). Bu oyuncuya sadece Kalıcı bölümünden hediye gönderebilirsin.'
              : 'Üzerinde ' + L.chipFmt(cur.p) + ' çiplik bir hediye var (' + curName + '). Ondan daha pahalı bir hediye ya da Kalıcı hediye gönderebilirsin.';
            const nm = i === 0 ? L.wallet().name : P.name;
            const mpTxt = i === 0 ? mp.replace('Bu oyuncuya', 'Kendine') : mp;
            return (
              <View style={[styles.modal, { width: '88%', maxHeight: '92%', ...PEN(u) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
                <KapatX u={u} onPress={() => (kalOnay ? setKalOnay(null) : setGiftFor(null))} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.2 * u }}>
                  <Avatar u={u} i={i} name={nm} size={6} />
                  <View style={{ flex: 1 }}>
                    <Text allowFontScaling={false} style={{ color: C.ink, fontWeight: '800', fontSize: 3 * u }}>{nm}{g.cfg.team && i ? (i === 2 ? ' · Eşin' : ' · Rakip') : ''}</Text>
                    <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2 * u }}>Seviye {i === 0 ? L.levelInfo(L.benim().xp).lv : L.seviye(P.name)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)', borderWidth: 1, borderColor: 'rgba(255,201,60,0.45)', borderRadius: 3 * u, paddingVertical: 0.6 * u, paddingHorizontal: 1.3 * u, marginRight: 7 * u }}>
                    <Coin s={2.4 * u} /><Text allowFontScaling={false} style={{ fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2.6 * u, color: RENK.altin }}>{L.chipFmt(NET.on ? NET.chips || 0 : L.wallet().chips)}</Text>
                  </View>
                </View>
                {kalOnay ? (
                  <View style={{ alignItems: 'center', marginTop: 1.4 * u }}>
                    <GiftIcon name={kalOnay.it[0]} size={24 * u} />
                    <Text allowFontScaling={false} style={{ color: C.ink, fontWeight: '900', fontSize: 3.4 * u, marginTop: 0.8 * u }}>{kalOnay.it[0]}</Text>
                    <Text allowFontScaling={false} style={{ color: RENK.altin, fontSize: 2.8 * u, textAlign: 'center', marginTop: 0.8 * u }}>{i === 0 ? 'Bunu kendine alıyorsun.' : nm + ' oyuncusuna gönderiyorsun.'} {L.chipFmt(kalOnay.it[2])} çipin gidecek. Yenisi gelene kadar her oyunda üzerinde görünür.</Text>
                    <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 1.8 * u }}>
                      <Btn u={u} label="Vazgeç" onPress={() => setKalOnay(null)} style={{ minWidth: 22 * u }} />
                      <Btn u={u} pri label={i === 0 ? 'Evet, al' : 'Evet, gönder'} onPress={() => sendGift(i, kalOnay.cat, kalOnay.it, true)} style={{ minWidth: 26 * u }} />
                    </View>
                  </View>
                ) : (
                  <>
                    {mpTxt ? <Text allowFontScaling={false} style={{ color: RENK.altin, fontSize: 2 * u, marginTop: u }}>{mpTxt}</Text> : null}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 0.6 * u, marginTop: 1.2 * u }}>
                      {GIFT_CATS.filter(c => !NET.on || !c.perm || L.ONL.kaliciHediye).map(c => (
                        <Pressable key={c.id} onPress={() => setGcat(c.id)} style={{ paddingHorizontal: 2.4 * u, height: 5.4 * u, justifyContent: 'center' }}>
                          <Skin src={c.id === cat.id ? DOKU.sekmesec : DOKU.sekme} />
                          <Text allowFontScaling={false} style={{ fontWeight: '900', fontSize: 2.4 * u, color: c.id === cat.id ? RENK.koyuYazi : RENK.metin }}>{c.name}</Text>
                        </Pressable>
                      ))}
                    </View>
                    <ScrollView style={{ marginTop: 1.2 * u }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: u }}>
                      {cat.items.slice().sort((a, b) => a[2] - b[2]).map(it => {
                        const why = giftBlock(cur, cat, it[2]), off = !!why || (NET.on ? NET.chips || 0 : L.wallet().chips) < it[2];
                        return (
                          <Pressable key={it[0]} disabled={off} onPress={() => sendGift(i, cat, it)} style={({ pressed }) => [{ width: (cat.forever ? 23 : 18.5) * u, alignItems: 'center', paddingTop: 1.2 * u, paddingBottom: 1.4 * u, paddingHorizontal: 0.8 * u }, off && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.96 }] }]}>
                            <Frame9 src={DOKU.kart} k={2.6 * u} />
                            <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ color: C.ink, fontWeight: '800', fontSize: 2.2 * u }}>{it[0]}</Text>
                            <GiftIcon name={it[0]} size={(cat.forever ? 13 : 10.5) * u} />
                            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 1.6 * u, height: 3.6 * u }}><Skin src={DOKU.fiyat} /><Coin s={2 * u} /><Text allowFontScaling={false} style={{ color: RENK.altin, fontWeight: '800', fontSize: 2.2 * u }}>{L.chipShort(it[2])}</Text></View>
                            {why ? <Text allowFontScaling={false} style={{ color: RENK.pembe, fontSize: 2 * u }}>{why}</Text> : null}
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                    <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2 * u, marginTop: u }}>{cat.forever ? 'Kalıcı hediyeler süresizdir: başka biri farklı bir kalıcı hediye gönderene kadar oyuncunun kutusunda kalır. Her biri 1 milyon çip.' : cat.perm ? 'Günlük hediyeler 24 saat boyunca oyuncunun kutusunda durur; aynı oyuncuyla başka masada karşılaşırsan da görünür.' : 'Hediye oyun bitene kadar oyuncunun kutusunda durur. Takılmalık hediyelerle dalga geçmek serbest!'}</Text>
                  </>
                )}
                {kalOnay ? null : <View style={{ alignItems: 'center', marginTop: 1.4 * u }}><Btn u={u} label="Kapat" onPress={() => setGiftFor(null)} /></View>}
              </View>
            );
          })() : null}
        </View>
      </Sheet>

      <SettingsModal u={u} visible={setOpen} set={set} saveSet={saveSet} onClose={() => setSetOpen(false)} onRules={() => { setSetOpen(false); setRulesOpen('rules'); }} onHowto={() => { setSetOpen(false); setRulesOpen('howto'); }} onGizlilik={() => { setSetOpen(false); setRulesOpen('gizlilik'); }} />
      <RulesModal u={u} visible={!!rulesOpen} howto={rulesOpen === 'howto'} giz={rulesOpen === 'gizlilik'} onClose={() => { const h = rulesOpen === 'howto' || rulesOpen === 'gizlilik'; setRulesOpen(false); if (h) setSetOpen(true); }} />
      <Sheet visible={menuOpen}>
        <View style={styles.modalBg}>
          {table ? (
            <View style={[styles.modal, { ...PEN(u) }]}><Frame9 src={DOKU.panel} k={5.5 * u} />
              <KapatX u={u} onPress={() => setMenuOpen(false)} />
              <Baslik u={u}>{eg ? 'Eğitim' : 'Ayarlar'}</Baslik>
              {eg ? <Text allowFontScaling={false} style={{ color: C.muted, textAlign: 'center', fontSize: 2.2 * u }}>Ders {eg.k + 1}/{SN.DERS_SAYISI} · {eg.ad}</Text> : <>
              <Text allowFontScaling={false} style={{ color: C.muted, textAlign: 'center', fontSize: 2.2 * u }}>{L.MODE.offline ? 'Çevrimdışı · çipsiz' : !table.bet ? 'Çipsiz' : 'Bahis ' + L.chipFmt(table.bet) + ' çip'} · {L.tableTags(table).join(' · ')}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.6 * u, marginTop: u }}>
                {L.modeList(table.pen).map(([n, on]) => (
                  <Text key={n} allowFontScaling={false} style={{ fontSize: 2 * u, fontWeight: '700', color: on ? RENK.yesil : '#ff9a9a', borderWidth: 1, borderColor: on ? 'rgba(126,240,181,0.55)' : 'rgba(255,120,120,0.45)', borderRadius: u, paddingHorizontal: u, paddingVertical: 0.4 * u }}>{on ? '✓ ' : '✕ '}{n}</Text>
                ))}
              </View></>}
              <SesAnahtar u={u} set={set} saveSet={saveSet} masada />
              <Text allowFontScaling={false} style={{ color: C.muted, textAlign: 'center', fontSize: 2.2 * u, marginTop: 1.4 * u }}>{eg ? 'Eğitimde çip gitmez, süre işlemez. İstediğin zaman çıkıp yeniden başlayabilirsin.' : L.MODE.offline ? 'Masadan kalkarsan oyun biter.' : NET.on && !table.bet ? 'Oyun bitmeden kalkarsan yerine bot geçer.' : (NET.on ? 'Oyun bitmeden kalkarsan yerine bot geçer, ortaya koyduğun ' : 'Oyun bitmeden masadan kalkarsan ortaya koyduğun ') + L.chipFmt(table.bet) + ' çip geri gelmez.'}</Text>
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: u, marginTop: 2 * u }}>
                <Btn u={u} pri label={eg ? 'Derse Dön' : 'Oyuna Dön'} onPress={() => setMenuOpen(false)} />
                <Btn u={u} label="Tüm Ayarlar" onPress={() => { setMenuOpen(false); setSetOpen(true); }} />
                <Btn u={u} label="Kurallar" onPress={() => { setMenuOpen(false); setRulesOpen('rules'); }} />
                <Btn u={u} label={eg ? 'Eğitimden Çık' : 'Masadan Kalk'} style={{ backgroundColor: 'rgba(255,107,94,0.25)', borderColor: 'rgba(255,107,94,0.6)' }} onPress={() => { setMenuOpen(false); if (NET.on) { const ms = NET.masa; NET.kalkiyor = true; N.leave(ms).catch(() => null).then(() => leave({ m: table.bet ? 'Masadan kalktın. Yerine bot oynuyor, ortaya koyduğun ' + L.chipFmt(table.bet) + ' çip geri gelmez.' : 'Masadan kalktın. Yerine bot oynuyor.', bad: !!table.bet })); return; } if (table.egitim) { leave(); return; } L.recordGame(false, 0); leave(L.MODE.offline ? { m: 'Masadan kalktın' } : { m: 'Masadan kalktın: ' + L.chipFmt(table.bet) + ' çip gitti', bad: true }); }} />
              </View>
            </View>
          ) : null}
        </View>
      </Sheet>

      {/* yazboz */}
      {/* yazboz: eşli oyunda takım sütunları */}
      <Sheet visible={cezaOpen}><Pressable style={styles.modalBg} onPress={() => setCezaOpen(false)}><CezaOdulPencere u={u} g={g} onClose={() => setCezaOpen(false)} /></Pressable></Sheet>
      <Sheet visible={scoreOpen}>
        <Pressable style={styles.modalBg} onPress={() => setScoreOpen(false)}>
          <YazbozKagit u={u} g={g} cols={ycols} name={i => (i === 0 ? L.wallet().name : g.players[i].name)} onClose={() => setScoreOpen(false)} />
        </Pressable>
      </Sheet>
      {eg ? <Rehber u={u} ins={ins} raf={{ x: pad.l + 17.5 * u, w: rackW, b: pad.b, h: geom.height }} g={g} k={adimK} adim={adim} uyari={dersUyari} gizle={pencere} onAdim={adimGec} onDers={onDers} onLeave={() => leave()} /> : null}
      {okeySec && okeyA ? <OkeySec key={okeySec.tas + ':' + okeySec.x + ':' + okeySec.y} u={u} W={win.width - ins.left - ins.right} ust={pad.t + 8.8 * u} raf={okeySec.raf - 0.6 * u} a={okeyA} nokta={{ ...okeySec, orta: win.width / 2 }} onSec={okeyKoy} onKapat={() => setOkeySec(null)} /> : null}
      {gostSoru && GM.gostSor() ? (
        <DayiKart u={u} w={136} poz="yardim" baslik="Emin misin?" dugmeler={<>
          <Btn u={u} label="Geri Bırak" onPress={() => gostCevap(() => act('hReturnSide'))} />
          <Btn u={u} pri label="Yine de Aç" onPress={() => gostCevap(ciftAc)} /></>}>
          <Text allowFontScaling={false} style={{ color: RENK.kahveYazi, fontWeight: '800', fontSize: 3 * u, lineHeight: 3.9 * u, marginTop: 1 * u }}>Rakibinden aldığın taş ile göstergeyi birleştirdiğinde ceza yazılmaz. Yine de açmak ister misiniz?</Text>
          <Pressable onPress={() => { tick(); setGostBir(x => !x); }} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 1.3 * u, marginTop: 1.8 * u }}>
            <View style={{ width: 4.8 * u, height: 4.8 * u, borderRadius: 1 * u, borderWidth: 0.5 * u, borderColor: gostBir ? '#1b7a2f' : RENK.kiremit, backgroundColor: gostBir ? '#1b7a2f' : RENK.beyaz, alignItems: 'center', justifyContent: 'center' }}>
              {gostBir ? <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 3.4 * u, lineHeight: 4 * u }}>✓</Text> : null}
            </View>
            <Text allowFontScaling={false} style={{ color: RENK.dayiBaslik, fontWeight: '800', fontSize: 2.8 * u }}>Bunu bir daha gösterme</Text>
          </Pressable>
        </DayiKart>
      ) : null}
      {statusMsg && pencere ? <Bildirim u={u} ins={ins} msg={statusMsg} bad={statusKind === 'bad'} tur={statusKind === 'alert' ? 'uyari' : 'iyi'} alt={!chatOpen} /> : null}
      {kopuk && !settle && !(statusMsg && pencere) ? <Bildirim u={u} ins={ins} msg="İnternetin koptu, yeniden bağlanılıyor…" tur="uyari" /> : null}
      <Duyuru u={u} d={duy} g={g} onBitti={duyBitti} />
    </View>
  );
}

// ---------- uygulama: lobi ↔ masa ----------
function Root() {
  const ins = useSafeAreaInsets();
  const win = useWindowDimensions();
  const u = Math.min(Math.min(win.width, win.height) / 100, (Math.max(win.width, win.height) - ins.left - ins.right) / 188);
  const [ready, setReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);
  const [upd, setUpd] = useState(undefined);   // undefined: bakılıyor, null: yok, {mb}: yeni güncelleme var
  const [updBusy, setUpdBusy] = useState(false);
  const [updErr, setUpdErr] = useState(false);
  useEffect(() => { checkUpdate().then(r => setUpd(r || null)).catch(() => setUpd(null)); }, []);
  const [updDone, setUpdDone] = useState(false);   // indirildi: oyun kapatılıp açılana kadar içeri girilmez
  // indir ve HEMEN yeni sürümle yeniden başlat (oyuncunun ayrıca bir şey yapmasına gerek yok). Yeniden başlatma olmazsa düğme kalır.
  const [updHata, setUpdHata] = useState(0);
  const doUpdate = () => {
    setUpdBusy(true); setUpdErr(false);
    downloadUpdate().then(() => { setUpdBusy(false); setUpdDone(true); setTimeout(() => restartNow().catch(() => setUpdHata(h => h + 1)), 600); })
      .catch(() => { setUpdBusy(false); setUpdErr(true); setUpdHata(h => h + 1); });
  };
  // kilitlenme olmasın: iki kez indirilemez/başlatılamazsa oyuncu güncellemeden devam edebilir (sonraki açılışta yine sorulur)
  const updGec = () => { setUpd(null); setLiveUpd(null); setUpdDone(false); setUpdErr(false); setUpdHata(0); };
  const [set, setSet] = useState(DEF_SET);
  const [screen, setScreen] = useState('login');
  // oturum kapandıysa (başka yerden şifre değişti vb.) giriş ekranına dön: oyuncu e-postasıyla yeniden girer
  useEffect(() => { N.oturumDustuAyarla(() => { AsyncStorage.removeItem(LOGIN_KEY).catch(() => {}); setScreen('login'); }); return () => N.oturumDustuAyarla(null); }, []);
  // oyun açıkken gelen güncelleme: yalnız lobide/salonda bakılır ve gösterilir, masada oyun bölünmez
  const onlineAc = useRef({});         // lobiden online'a: hangi salon, Hemen Oyna mı
  const onlineFrom = useRef('login');   // çevrimiçi lobiden "Geri" denince dönülecek ekran
  const [liveUpd, setLiveUpd] = useState(null);
  const [liveOff, setLiveOff] = useState(false);   // "Sonra" dendi: bir sonraki oyun bitene kadar sorma
  const prevScr = useRef(screen);
  useEffect(() => {
    const from = prevScr.current; prevScr.current = screen;
    if (screen === 'game') return;
    if (from === 'game') setLiveOff(false);   // oyun bitti, lobiye dönüldü: tekrar sorulabilir
    let dead = false;
    const look = () => { if (!dead && AppState.currentState === 'active') checkUpdate(8000).then(r => { if (!dead && r) setLiveUpd(r); }).catch(() => {}); };
    const t0 = setTimeout(look, 1500), iv = setInterval(look, 3 * 60 * 1000);
    const sub = AppState.addEventListener('change', st => { if (st === 'active') look(); });
    return () => { dead = true; clearTimeout(t0); clearInterval(iv); sub.remove(); };
  }, [screen]);
  const [table, setTable] = useState(null);
  const [flash, setFlash] = useState(null);
  const [atildi, setAtildi] = useState(null);   // süresi 4 kez dolup masadan kaldırıldı: lobide nedeni yazar
  // YENİ OYUNCU: eğitim zorunlu değil. Lobiye ilk gelişte dayı karşılar, isterse ceza/ödül eğitimlerine başlar
  const [hosgeldin, setHosgeldin] = useState(false);
  useEffect(() => {
    if (screen !== 'lobby') return;
    const t = setTimeout(() => { const w = L.wallet(); if (w && !w.egitim) setHosgeldin(true); }, 1200);
    return () => clearTimeout(t);
  }, [screen]);
  const hosKapat = (egit) => {
    const w = L.wallet(); w.egitim = true; w.egitimGiris = true; w.egitimDers = 0; L.saveWallet(); setHosgeldin(false);
    if (egit) { const d = SN.dersKur(0); start(d.table, d.cfg); }
  };
  useGeri(hosgeldin && screen === 'lobby', () => hosKapat(false));
  useGeri(!!atildi && screen === 'lobby', () => setAtildi(null));
  // lobiye gelince: sunucunun notları (birikmiş seviye ödülü, iade) ve 5. oyundan sonra BİR KEZ "hesabını koru" hatırlatması
  const [haber, setHaber] = useState(null);   // { tur: 'seviye_birikmis' | 'iade', cip, deger }
  const [koru, setKoru] = useState(false);
  const [hediyeAcik, setHediyeAcik] = useState(false);   // günlük hediye penceresi açıkken aşağıdaki pencereler bekler
  const [puanla, setPuanla] = useState(false);   // mağazada puan verme penceresi (Android)
  useEffect(() => { hataEkran({ login: 'giriş', lobby: 'lobi', bekle: 'bekleme', game: 'oyun' }[screen] || screen); }, [screen]);
  useEffect(() => {
    if (screen !== 'lobby' || !ready || !splashDone || upd) return;
    let dead = false;
    const t = setTimeout(async () => {
      if (dead || !L.onlAcik()) return;
      hataGonder();
      const hs = await N.haberler().catch(() => []); if (dead) return;
      const sv = hs.filter(x => x.tur === 'seviye'), buyuk = hs.find(x => x.tur === 'iade' || x.tur === 'borc') || hs.find(x => x.tur === 'seviye_birikmis');
      if (sv.length) setFlash({ m: 'Seviye ' + Math.max(...sv.map(x => x.deger || 0)) + ' oldun! Ödülün: +' + L.chipFmt(sv.reduce((a, x) => a + (x.cip || 0), 0)) + ' çip', at: Date.now() });
      if (hs.some(x => x.tur === 'borc_bitti')) setFlash({ m: 'İade borcun bitti, kazandığın çipin tamamı artık senin.', at: Date.now() });
      if (buyuk && buyuk.tur !== 'seviye_birikmis') {   // iade: geri alınan ve borç yazılan çip tek pencerede
        const top = t => hs.filter(x => x.tur === t).reduce((a, x) => a + (x.cip || 0), 0);
        setHaber({ tur: 'iade', cip: top('iade'), borc: top('borc') }); return;
      }
      if (buyuk) { setHaber(buyuk); return; }
      const w = L.wallet(), ben = N.myId();
      if (!ben || (L.benim().games || 0) < 5) return;
      if (w.koruSor !== ben) {
        const d = await N.hesapDurumu().catch(() => null); if (dead || !d || !('eposta' in d)) return;
        w.koruSor = ben; L.saveWallet();
        if (!d.dogrulandi && !d.apple) { setKoru(true); return; }
      }
      if (await puanSorulsunMu(L.benim().games || 0) && !dead) setPuanla(true);
    }, 2600);
    return () => { dead = true; clearTimeout(t); };
  }, [screen, ready, splashDone, upd]);
  useGeri(!!haber && screen === 'lobby', () => setHaber(null));
  useGeri(koru && !haber && screen === 'lobby', () => setKoru(false));
  useGeri(puanla && !haber && !koru && screen === 'lobby', () => setPuanla(false));
  const [bekle, setBekle] = useState(null);   // online masa bekleme: { masa, t }
  const [setOpen, setSetOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    Promise.all([AsyncStorage.getItem(SET_KEY).catch(() => null), L.loadWallet().catch(() => null), loadPerm().catch(() => null), AsyncStorage.getItem(LOGIN_KEY).catch(() => null)]).then(([v, , , lg]) => {
      if (lg) { L.MODE.offline = lg === 'offline'; setScreen('lobby'); }
      let st = DEF_SET;
      // müzik artık açık gelir: eski kayıtlarda (muzikV yok) bir kez açılır; oyuncu sonra kapatırsa kapalı kalır
      try { if (v) { const k = JSON.parse(v); st = { ...DEF_SET, ...k }; if (!k.muzikV) st.music = true; } } catch (e) { /* bozuk kayıt */ }
      FEEL.vibrate = st.vibrate !== false; SOUND.on = st.sound !== false; setMusic(st.music);
      setSet(st); setReady(true);
    });
  }, []);
  useEffect(() => { const sub = AppState.addEventListener('change', st => musicActive(st === 'active')); return () => sub.remove(); }, []);   // arka planda müzik susar
  // eski Android'ler (10 ve altı) ana ekrandan dönünce saat/pil çubuğunu geri getiriyor: "Ayarlar" yazısının üstüne biniyordu. Dönüşte yeniden gizle. Bekleme odasında da çubuk görünüyordu: baştan bütün ekranlarda gizli
  useEffect(() => { if (Platform.OS !== 'android') return undefined; const gizle = tamEkran; gizle(); const sub = AppState.addEventListener('change', st => { if (st === 'active') { gizle(); setTimeout(gizle, 500); } }); return () => sub.remove(); }, []);
  useEffect(() => { musicInGame(screen === 'game'); }, [screen]);   // masada oyun oynarken müzik susar
  const saveSet = (st) => { setSet(st); FEEL.vibrate = st.vibrate !== false; SOUND.on = st.sound !== false; setMusic(st.music); AsyncStorage.setItem(SET_KEY, JSON.stringify(st)).catch(() => {}); };
  const start = (t, cfg) => {
    // bilgisayara karşı oyunda da oyuncu kendi adıyla görünür ("Sen" yerine ismail, Osman…)
    const ad = (L.wallet() || {}).name;
    if (ad && cfg) cfg = { ...cfg, names: (cfg.names || ['Sen', 'Ahmet', 'Mehmet', 'Ayşe']).map((n, j) => j === 0 && n === 'Sen' ? ad : n) };
    CLK.tOut = 0; CLK.cKey = null; setTable(t); GM.newGame(cfg); setScreen('game');
  };
  // ekran testi robotu (yalnız web'de, telefonda hiç çalışmaz)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    window.__R = { GM, L, geri: geriBas, setScreen, skip: () => { setSplashDone(true); setUpd(null); }, upd: setUpd, egitimGec: () => { L.wallet().egitim = true; },
      play: (cfg) => { L.MODE.offline = !cfg.cipli; const t = L.tablesOf(0)[0]; start(t, { ...L.tableCfg(t, 'C03031903'), speed: 'fast', ...cfg }); } };
  });

  if (!ready || !splashDone || upd === undefined || upd) return (   // açılış: Dayı'nın filmi + ipucu (online sürümde bağlanma süresi burada geçer)
    <>
      <StatusBar hidden />
      <Acilis u={u} win={win} ins={ins} tip={tip} hazir={ready} sesli={set.sound !== false} onBitti={() => setSplashDone(true)}>
        {upd ? (
          <View style={{ alignItems: 'center', paddingVertical: 2.8 * u, paddingHorizontal: 3 * u }}>
            <Frame9 src={DOKU.ipucu} k={3.6 * u} />
            <Text allowFontScaling={false} style={{ color: C.amber, fontWeight: '900', fontSize: 3.6 * u }}>Yeni güncelleme var</Text>
            {upd.mb ? <Text allowFontScaling={false} style={{ color: RENK.krem, fontSize: 2.6 * u, marginTop: 0.6 * u }}>Boyutu: yaklaşık {fmtMB(upd.mb)}</Text> : null}
            {updDone ? (
              <View style={{ alignItems: 'center', marginTop: 1.6 * u }}>
                <Text allowFontScaling={false} style={{ color: RENK.yesil, fontWeight: '900', fontSize: 3 * u }}>✓ Güncelleme indirildi</Text>
                <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.8 * u, marginTop: 0.8 * u, textAlign: 'center' }}>Yeni sürümü kullanmak için oyun yeniden açılmalı.</Text>
                <Pressable onPress={() => restartNow().catch(() => setUpdHata(h => h + 1))} style={{ marginTop: 1.6 * u, paddingVertical: 1.4 * u, paddingHorizontal: 5 * u, borderRadius: 1.6 * u, backgroundColor: C.amber }}>
                  <Text allowFontScaling={false} style={{ color: RENK.kahveYazi, fontWeight: '900', fontSize: 3 * u }}>Oyunu Yeniden Başlat</Text>
                </Pressable>
              </View>
            ) : updBusy ? (
              <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.8 * u, marginTop: 1.6 * u }}>Güncelleme indiriliyor…</Text>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 1.6 * u, marginTop: 1.6 * u }}>
                <Pressable onPress={doUpdate} style={{ paddingVertical: 1.4 * u, paddingHorizontal: 4 * u, borderRadius: 1.6 * u, backgroundColor: C.amber }}>
                  <Text allowFontScaling={false} style={{ color: RENK.kahveYazi, fontWeight: '900', fontSize: 2.8 * u }}>Şimdi güncelle</Text>
                </Pressable>
                {Platform.OS === 'android' ? <Pressable onPress={() => BackHandler.exitApp()} style={{ paddingVertical: 1.4 * u, paddingHorizontal: 4 * u, borderRadius: 1.6 * u, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' }}>
                  <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.8 * u }}>İptal</Text>
                </Pressable> : null}
              </View>
            )}
            {updErr ? <Text allowFontScaling={false} style={{ color: RENK.pembe, fontSize: 2.4 * u, marginTop: 1 * u, textAlign: 'center' }}>İndirilemedi. İnternetini kontrol edip tekrar dene.</Text> : null}
            {updHata >= 2 ? <Pressable onPress={updGec} style={{ marginTop: 1.2 * u }}><Text allowFontScaling={false} style={{ color: RENK.altinBaslik, fontSize: 2.4 * u, textDecorationLine: 'underline' }}>Şimdilik güncellemeden devam et</Text></Pressable> : null}
          </View>
        ) : null}
      </Acilis>
    </>
  );
  if (screen === 'login') {
    return (
      <>
        <StatusBar hidden />
        <LoginScreen u={u} ins={ins} onHelp={() => setRulesOpen('howto')} onGizlilik={() => setRulesOpen('gizlilik')}
          onGuest={() => { L.MODE.offline = false; AsyncStorage.setItem(LOGIN_KEY, 'guest').catch(() => {}); setScreen('lobby'); }}
          onOffline={() => { L.MODE.offline = true; AsyncStorage.setItem(LOGIN_KEY, 'offline').catch(() => {}); setScreen('lobby'); }}
          onHesap={() => { L.MODE.offline = false; AsyncStorage.setItem(LOGIN_KEY, 'guest').catch(() => {}); const w = L.wallet(); w.onl = null; L.saveWallet(); }} />
        <RulesModal u={u} visible={!!rulesOpen} howto={rulesOpen === 'howto'} giz={rulesOpen === 'gizlilik'} onClose={() => setRulesOpen(false)} />
      </>
    );
  }
  // online masa başladı: ağ durumunu kur, oyun ekranına geç (online lobiden ya da online deneme lobisinden)
  const netBasla = ({ masa, seat, view, surum, head }) => {
          onlineAc.current = { salon: head.salon, hizli: false };
          Object.assign(NET, { on: true, masa, seat, bet: head.bahis, salon: head.salon, surum: -1, evNo: head.olay_no || 0, deadline: N.telZaman(head.son_tarih) || 0, result: null, wantSettle: false, elBek: false, sonucAcik: false, busy: false, drop: null, chips: 0, yanki: [], bekV: null, siraK: null, dizi: null });
          N.me().then(p => { if (p) NET.chips = p.cip; });
          applyView(view, surum);
          CLK.tOut = 0; CLK.cKey = null;
          setTable({ id: 'n' + masa, salon: head.salon, bet: head.bahis, ...head.ayar, net: true });
          setScreen('game');
        };
  if (screen === 'bekle' && bekle) {
    return <Bekleme u={u} ins={ins} win={win} masa={bekle.masa} t={bekle.t} onStart={(x) => { setBekle(null); netBasla(x); }}
      onLeave={(m) => { setBekle(null); setScreen('lobby'); setFlash(m ? { m, at: Date.now() } : null); }} />;
  }
  if (screen === 'online') {
    return (
      <>
        <StatusBar hidden />
        <OnlineLobby u={u} ins={ins} set={set} initSalon={onlineAc.current.salon} autoQuick={onlineAc.current.hizli} onBack={() => { onlineAc.current = {}; setScreen(onlineFrom.current || 'login'); }} onStart={netBasla} />
      </>
    );
  }
  if (screen === 'game' && table && table.net) {
    return <Game key={table.id} set={set} saveSet={saveSet} table={table}
      onLeave={(f) => { NET.on = false; setScreen(L.onlAcik() || +table.salon === L.KAHVE_SALON ? 'lobby' : 'online'); if (f && f.atildi) setAtildi(f); }}
      onAgain={async () => {
        const ms = NET.masa; NET.on = false;
        const r = await N.again(ms).catch(() => null);
        if (!r || !r.ok) Alert.alert('Aynı Masada Tekrar', (r && r.msg) || 'Bağlantı sorunu, tekrar dene.');
        setScreen(L.onlAcik() || +table.salon === L.KAHVE_SALON ? 'lobby' : 'online');
      }} />;
  }
  if (screen === 'game' && table) {
    return <Game key={table.id + ':' + GM.getG().epoch} set={set} saveSet={saveSet} table={table}
      onDers={(k) => { const w = L.wallet(); if (!w.egitim) { w.egitimDers = k; L.saveWallet(); } const d = SN.dersKur(k); start(d.table, d.cfg); }}
      onLeave={(f) => { setScreen('lobby'); setFlash(f ? { ...f, at: Date.now() } : null); }}
      onAgain={() => {
        const s = L.salonOf(table.salon) || L.SALONS[0];
        if (!L.canEnter(s)) { setScreen('lobby'); setFlash({ m: L.enterMsg(s), bad: true, at: Date.now() }); return; }
        if (!L.canSit(table.bet)) { setScreen('lobby'); setFlash({ m: 'Aynı masa için yeterli çipin kalmadı.', bad: true, at: Date.now() }); return; }
        L.addChips(-table.bet); start(table, L.tableCfg(table, L.wallet().name));
      }} />;
  }
  return (
    <>
      <StatusBar hidden />
      <Sheet visible={!!liveUpd && !liveOff}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ alignItems: 'center', paddingVertical: 2.4 * u, paddingHorizontal: 4 * u, borderRadius: 2 * u, maxWidth: 120 * u }}>
            <Frame9 src={DOKU.ipucu} k={3.6 * u} />
            <Text allowFontScaling={false} style={{ color: C.amber, fontWeight: '900', fontSize: 3.6 * u }}>Yeni güncelleme geldi</Text>
            {liveUpd && liveUpd.mb ? <Text allowFontScaling={false} style={{ color: RENK.krem, fontSize: 2.6 * u, marginTop: 0.6 * u }}>Boyutu: yaklaşık {fmtMB(liveUpd.mb)}</Text> : null}
            {updDone ? (
              <View style={{ alignItems: 'center', marginTop: 1.6 * u }}>
                <Text allowFontScaling={false} style={{ color: RENK.yesil, fontWeight: '900', fontSize: 3 * u }}>✓ Güncelleme indirildi</Text>
                <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.6 * u, marginTop: 0.8 * u, textAlign: 'center' }}>Yeni sürüm için oyun yeniden başlatılacak.</Text>
                <Pressable onPress={() => restartNow().catch(() => setUpdHata(h => h + 1))} style={{ marginTop: 1.6 * u, paddingVertical: 1.4 * u, paddingHorizontal: 5 * u, borderRadius: 1.6 * u, backgroundColor: C.amber }}>
                  <Text allowFontScaling={false} style={{ color: RENK.kahveYazi, fontWeight: '900', fontSize: 3 * u }}>Oyunu Yeniden Başlat</Text>
                </Pressable>
              </View>
            ) : updBusy ? (
              <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.8 * u, marginTop: 1.6 * u }}>Güncelleme indiriliyor…</Text>
            ) : (
              <View style={{ flexDirection: 'row', gap: 2 * u, marginTop: 1.6 * u }}>
                <Pressable onPress={doUpdate} style={{ paddingVertical: 1.4 * u, paddingHorizontal: 4 * u, borderRadius: 1.6 * u, backgroundColor: C.amber }}>
                  <Text allowFontScaling={false} style={{ color: RENK.kahveYazi, fontWeight: '900', fontSize: 2.8 * u }}>Şimdi güncelle</Text>
                </Pressable>
                {Platform.OS === 'android' ? <Pressable onPress={() => BackHandler.exitApp()} style={{ paddingVertical: 1.4 * u, paddingHorizontal: 4 * u, borderRadius: 1.6 * u, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' }}>
                  <Text allowFontScaling={false} style={{ color: RENK.krem, fontWeight: '800', fontSize: 2.8 * u }}>İptal</Text>
                </Pressable> : null}
              </View>
            )}
            {updErr ? <Text allowFontScaling={false} style={{ color: RENK.pembe, fontSize: 2.4 * u, marginTop: 1 * u }}>İndirilemedi. İnternetini kontrol edip tekrar dene.</Text> : null}
            {updHata >= 2 ? <Pressable onPress={updGec} style={{ marginTop: 1.2 * u }}><Text allowFontScaling={false} style={{ color: RENK.altinBaslik, fontSize: 2.4 * u, textDecorationLine: 'underline' }}>Şimdilik güncellemeden devam et</Text></Pressable> : null}
          </View>
        </View>
      </Sheet>
      <LobbyScreen mesgul={!!(hosgeldin || atildi || haber || koru || puanla || setOpen || rulesOpen)} onHediye={setHediyeAcik} u={u} ins={ins} set={set} saveSet={saveSet} onStart={start} flash={flash} openSettings={() => setSetOpen(true)} onNetStart={netBasla} onBekle={(masa, t) => { setBekle({ masa, t: t || { salon: 0, bet: 0, pen: {} } }); setScreen('bekle'); }} onOnline={(sal, hizli) => { onlineFrom.current = 'lobby'; onlineAc.current = { salon: Number.isInteger(sal) ? sal : undefined, hizli: !!hizli }; setScreen('online'); }}
        onLogout={() => { setSetOpen(false); AsyncStorage.removeItem(LOGIN_KEY).catch(() => {}); setTimeout(() => setScreen('login'), 400); }} />
      <SettingsModal u={u} visible={!!setOpen} koru={setOpen === 'koru'} set={set} saveSet={saveSet} onClose={() => setSetOpen(false)} onRules={() => { setSetOpen(false); setRulesOpen('rules'); }} onHowto={() => { setSetOpen(false); setRulesOpen('howto'); }} onGizlilik={() => { setSetOpen(false); setRulesOpen('gizlilik'); }}
        onLogout={() => { setSetOpen(false); AsyncStorage.removeItem(LOGIN_KEY).catch(() => {}); setTimeout(() => setScreen('login'), 400); }} />
      {hosgeldin && screen === 'lobby' ? (
        <DayiKart u={u} w={136} baslik="Kahvehaneme hoş geldiniz efendim!" dugmeler={<>
          <Btn u={u} label="Geç" onPress={() => hosKapat(false)} />
          {L.egitimOdulVar() ? <OdulHapi u={u} t={'+' + L.chipFmt(L.EGITIM_ODUL) + ' çip'} style={{ alignSelf: 'center' }} /> : null}
          <Btn u={u} pri label="Ceza/Ödül Eğitimleri" onPress={() => hosKapat(true)} /></>}>
          <Text allowFontScaling={false} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: RENK.kahveYazi, fontWeight: '800', fontSize: 2.8 * u, lineHeight: 3.7 * u, marginTop: 1 * u }}>
            {'Eğer ceza/ödül modlarını bilmiyorsanız oyunda acemi kalabilirsiniz.\n\nİsterseniz sizin için eğitim modu yaptım. Buyurun, öğrenin.'}
          </Text>
        </DayiKart>
      ) : null}
      {atildi && screen === 'lobby' ? (
        <DayiKart u={u} w={136} baslik="Masadan kaldırıldın" dugmeler={<Btn u={u} pri label="Tamam" onPress={() => setAtildi(null)} />}>
          <Text allowFontScaling={false} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: RENK.kahveYazi, fontWeight: '800', fontSize: 2.8 * u, lineHeight: 3.7 * u, marginTop: 1 * u }}>
            {'Süren 4 kez doldu, yerine bilgisayar oynuyor.' + (atildi.bahis ? '\n\nOrtaya koyduğun ' + L.chipFmt(atildi.bahis) + ' çip geri gelmez.' : '')}
          </Text>
        </DayiKart>
      ) : null}
      {haber && !hediyeAcik && !atildi && !hosgeldin && screen === 'lobby' ? (
        <DayiKart u={u} w={136} baslik={haber.tur === 'iade' ? 'Satın alman iade edildi' : 'Birikmiş ödülün geldi!'} dugmeler={<Btn u={u} pri label="Tamam" onPress={() => setHaber(null)} />}>
          <Text allowFontScaling={false} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: RENK.kahveYazi, fontWeight: '800', fontSize: 2.8 * u, lineHeight: 3.9 * u, marginTop: 1 * u }}>
            {haber.tur === 'iade' ? 'Mağaza paranı geri verdi.' + (haber.cip ? ' ' + L.chipFmt(haber.cip) + ' çip hesabından düşüldü.' : '') + (haber.borc ? ' Harcadığın ' + L.chipFmt(haber.borc) + ' çip borç yazıldı. Bitene kadar kazandığın çipin yarısı borcuna gider.' : '')
              : 'Seviye atladıkça yazan ödüller hesabına geçmiyordu, düzelttik. ' + haber.deger + '. seviyeye kadar birikmiş ödülün:'}
          </Text>
          {haber.tur === 'iade' ? null : <Text allowFontScaling={false} style={{ color: '#1b7a2f', fontFamily: NUM_FONT, fontWeight: '900', fontSize: 5.4 * u, marginTop: 0.8 * u }}>+{L.chipFmt(haber.cip)} çip</Text>}
        </DayiKart>
      ) : koru && !hediyeAcik && !atildi && !hosgeldin && screen === 'lobby' ? (
        <DayiKart u={u} w={136} baslik="Hesabını koruyalım" dugmeler={<>
          <Btn u={u} label="Sonra" onPress={() => setKoru(false)} />
          <Btn u={u} pri label="Hesabımı Koru" onPress={() => { setKoru(false); setSetOpen('koru'); }} /></>}>
          <Text allowFontScaling={false} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: RENK.kahveYazi, fontWeight: '800', fontSize: 2.8 * u, lineHeight: 3.7 * u, marginTop: 1 * u }}>
            {'Hesabın şu an yalnız bu telefonda. Telefonun değişirse ya da oyunu silersen çiplerin ve arkadaşların kaybolur.\n\nE-postanı bağlarsan hesabına her yerden girersin.' + (L.ONL.korumaOdul ? ' Bağlayana 10.000 çip hediye!' : '')}
          </Text>
        </DayiKart>
      ) : puanla && !hediyeAcik && !atildi && !hosgeldin && screen === 'lobby' ? (
        <DayiKart u={u} w={136} poz="bitis" baslik="Eline sağlık, kazandın!" dugmeler={<>
          <Btn u={u} label="Sonra" onPress={() => setPuanla(false)} />
          <Btn u={u} pri label="Puan Ver" onPress={() => { setPuanla(false); magazadaPuanla(); }} /></>}>
          <Text allowFontScaling={false} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: RENK.kahveYazi, fontWeight: '800', fontSize: 2.8 * u, lineHeight: 3.7 * u, marginTop: 1 * u }}>
            {'Oyunumuz daha yeni. Düşünceni Play Store\'da yazarsan hem eksiğimizi görürüz hem de yeni oyuncular bizi bulur.\n\nBir dakikanı bile almaz.'}
          </Text>
        </DayiKart>
      ) : null}
      <RulesModal u={u} visible={!!rulesOpen} howto={rulesOpen === 'howto'} giz={rulesOpen === 'gizlilik'} onClose={() => { const h = rulesOpen === 'howto' || rulesOpen === 'gizlilik'; setRulesOpen(false); if (h) setSetOpen(true); }} />
    </>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Root />
        <FotoBuyuk />
        <YanCevir />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: RENK.zemin },
  glowBg: { position: 'absolute', left: '15%', right: '15%', top: '5%', height: '70%', borderRadius: 9999, backgroundColor: 'rgba(160,90,255,0.10)' },
  top: { flexDirection: 'row', alignItems: 'center' },
  brand: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'baseline' },
  brandEm: { color: '#e9d3ff', fontWeight: '700', alignSelf: 'center' },
  brandB: { color: C.amber, fontFamily: NUM_FONT, fontWeight: '800', lineHeight: undefined },
  brandS: { color: C.ink, fontFamily: NUM_FONT, fontWeight: '700' },
  brandSmall: { color: C.muted, flexShrink: 1 },
  topActions: { flexGrow: 1, flexShrink: 0, flexDirection: 'row', justifyContent: 'flex-end' },
  btn: { backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  btnPri: { backgroundColor: '#f7a624', borderColor: 'transparent', borderBottomColor: '#a85d00' },
  btnTxt: { color: C.ink, fontWeight: '700' },
  board: { flex: 1, flexDirection: 'row', minHeight: 0 },
  col: { justifyContent: 'space-between' },
  plate: { flex: 1, alignItems: 'center', overflow: 'hidden' },
  // telefonda 'flex: 0' kutuyu içeriği kadar açar; tarayıcıda aynısı için ayrıca flexBasis gerekir
  // (telefonda flexBasis:'auto' + plate'in flex:1'i kutuyu sıfıra indiriyordu)
  plateTop: { flex: 0, flexDirection: 'row', ...(Platform.OS === 'web' ? { flexBasis: 'auto' } : {}) },
  plateOn: { borderWidth: 0.35 * 8, borderColor: C.amber, shadowColor: C.amber, shadowOpacity: 0.55, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  nm: { color: C.ink, fontWeight: '800', maxWidth: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  shelf: { flex: 1, alignSelf: 'stretch', borderTopWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.12)' },
  mat: {},
  limWrap: { position: 'absolute', zIndex: 5, flexDirection: 'row', alignItems: 'center' },
  limPill: { backgroundColor: '#1f3b8a', borderColor: '#a9c2ff', alignItems: 'center', justifyContent: 'center', shadowColor: RENK.siyah, shadowOpacity: 0.5, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  limTip: { backgroundColor: '#a9c2ff', transform: [{ rotate: '45deg' }], zIndex: -1 },
  gridV: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.035)' },
  gridH: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.035)' },
  matTitle: { position: 'absolute', fontWeight: '800', letterSpacing: 2, color: 'rgba(255,236,190,0.35)' },
  lim: { position: 'absolute', zIndex: 2, backgroundColor: 'rgba(0,0,0,0.4)', borderWidth: 1, borderColor: 'rgba(255,187,51,0.5)' },
  melds: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start' },
  meld: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.3)' },
  emptyNote: { width: '100%', textAlign: 'center', color: 'rgba(190,240,232,0.5)' },
  mid: { justifyContent: 'flex-end' },
  box: { alignItems: 'center', justifyContent: 'center' },
  boxLbl: { fontWeight: '700', color: C.muted, letterSpacing: 0.4 },
  toast: { backgroundColor: RENK.koyuYazi, shadowColor: RENK.siyah, shadowOpacity: 0.45, shadowRadius: 5 },
  me: { flexDirection: 'row', alignItems: 'flex-start' },
  srow: { flexDirection: 'row', alignItems: 'flex-end' },
  meplate: { flexDirection: 'row', alignItems: 'center' },
  bannerWrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  banner: { backgroundColor: '#1b5e8e', alignItems: 'center' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  modal: { width: '70%', overflow: 'visible' },
  modalT: { color: C.amber, fontWeight: '900', textAlign: 'center', marginBottom: 6 },
  resRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  resName: { color: RENK.beyaz, fontWeight: '800' },
  stH: { color: C.amber, fontWeight: '800' },
  stBox: { flex: 1, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(0,0,0,0.25)' },
  stBoxH: { color: C.amber, fontFamily: NUM_FONT, fontWeight: '800', textAlign: 'center', letterSpacing: 1, marginBottom: 6 },
  qp: { borderWidth: 1 },
  qpAny: { borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(0,0,0,0.35)' },
  qpOn: { borderColor: 'rgba(126,240,181,0.55)', backgroundColor: 'rgba(40,140,90,0.25)' },
  qpOff: { borderColor: 'rgba(255,120,120,0.45)', backgroundColor: 'rgba(140,40,40,0.22)' },
  ruleLi: { color: C.ink, lineHeight: undefined },
  mchip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(0,0,0,0.35)' },
  mchipOn: { borderColor: 'rgba(255,187,51,0.7)', backgroundColor: 'rgba(255,187,51,0.12)' },
  box2: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
});
