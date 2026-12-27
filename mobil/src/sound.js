// Ses efektleri: gerçek kayıtlardan (serbest kullanım izinli, CC0) üretilmiş kısa dosyalar
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

import { SFX, MUSIC, FILM } from './media';
const SRC = SFX;
export const SOUND = { on: true };
const P = {};
let ready = false;
// Kaç kopya: ceza sesi üst üste binebilir (2); taş seslerinin zaten birkaç çeşidi var, diğerleri tek başına çalar
const KOPYA = { penalty: 2 };
// Ses yükseklikleri dengesi (dosyalar ölçülerek): sohbet ve bildirim sesleri taş seslerini bastırmasın
const YUKSEKLIK = { mesaj: 0.6, okey: 0.85, win: 0.85, turn: 0.9, penalty: 0.85, sure: 0.8, tap: 0.7 };
const TAS = { draw: 1, discard: 1, place: 1, open: 1, isle: 1 };   // her çalışta çok az farklı yükseklik (elin gücü)
function mod() { try { return setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {}); } catch (e) { return Promise.resolve(); } }
function init() {
  if (ready) return;
  ready = true;
  mod();
  for (const k in SRC) {
    const L = Array.isArray(SRC[k]) ? SRC[k] : Array.from({ length: KOPYA[k] || 1 }, () => SRC[k]);
    try { P[k] = L.map(src => { const p = createAudioPlayer(src); if (YUKSEKLIK[k]) p.volume = YUKSEKLIK[k]; return p; }); P[k].i = 0; } catch (e) { P[k] = null; }
  }
}
// lobiye girince hazırla: ilk ses gecikmesin, masada ilk taşta takılma olmasın
export function sesHazirla() { if (SOUND.on) init(); }
// reklam ve telefon görüşmesi ses ayarını değiştirebilir: uygulamaya dönünce yeniden kur
export function sesYenile() { if (ready) mod(); }
// üst üste çalabilsin diye taş sesleri için birkaç çalar sırayla kullanılır
const SON = {};
export function sfx(k) {
  if (!SOUND.on) return;
  const now = Date.now(); if (now - (SON[k] || 0) < 60) return; SON[k] = now;   // aynı ses aynı anda iki kez çalmasın
  init();
  const a = P[k]; if (!a) return;
  const p = a[a.i]; a.i = (a.i + (a.length > 2 && Math.random() < 0.5 ? 2 : 1)) % a.length;   // çeşitler karışık gelir, aynı ses arka arkaya çalmaz
  if (TAS[k]) try { p.volume = 0.86 + Math.random() * 0.14; } catch (e) { /* yok say */ }
  // başa sarma beklenmeden çalınırsa bitmiş çalar sessiz kalıyordu (her iki seste bir ses kayboluyordu)
  try {
    const r = p.seekTo(0);
    if (r && r.then) r.then(() => p.play(), () => p.play()); else p.play();
  } catch (e) { try { p.play(); } catch (e2) { /* yok say */ } }
}

// arka plan müziği: gerçek bağlama, ud, kanun, klarnet ve darbuka kayıtlarıyla kendi bestelerimiz (telifsiz)
// sadece lobide çalar: masada oyun başlayınca ve reklam oynarken susar, sonra yeniden çalar
let MP = null;
const MS = { on: false, app: true, game: false, ad: false, film: false };
function syncMusic() {
  const play = MS.on && MS.app && !MS.game && !MS.ad && !MS.film;
  try {
    if (play && !MP) { init(); MP = createAudioPlayer(MUSIC); MP.loop = true; MP.volume = 0.5; }
    if (!MP) return;
    if (play) MP.play(); else MP.pause();
  } catch (e) { /* ses çalınamadı */ }
}
export function setMusic(on) { if (MS.on === !!on) return; MS.on = !!on; syncMusic(); }
export function musicActive(active) { MS.app = !!active; if (active) sesYenile(); syncMusic(); }
export function musicFilm(film) { if (MS.film === !!film) return; MS.film = !!film; syncMusic(); }   // açılış filmi sürerken müzik bekler
export function musicInGame(inGame) { MS.game = !!inGame; syncMusic(); }
export function musicAd(ad) { MS.ad = !!ad; if (!ad) sesYenile(); syncMusic(); }

// açılış filminin sesi (taş tıkırtısı, Dayı'nın gülüşü). Filmden ayrı çalınır: oyundaki ses ayarına ve telefonun sessiz tuşuna uyar.
let FS = null;
export function filmSesiHazirla() {
  return mod().then(() => { try { if (!FS) FS = createAudioPlayer(FILM.ses); } catch (e) { FS = null; } });
}
// iPhone'da film oynatıcı (sessiz bile olsa) ses ayarını "sessizde de çal"a çeviriyor: oyunun ayarı her seferinde geri kurulur
export function filmSesiCal() { mod().then(() => { try { if (FS) FS.play(); } catch (e) { FS = null; } }); }
export function filmBitti() {
  try { if (FS) { const p = FS; FS = null; p.pause(); p.remove(); } } catch (e) { FS = null; }
  mod(); setTimeout(() => mod().then(() => musicFilm(false)), 350); setTimeout(mod, 1200);
}
