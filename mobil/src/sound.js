// Ses efektleri: web sürümündeki sentez seslerinden üretilmiş kısa dosyalar
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

import { SFX, MUSIC, FILM } from './media';
const SRC = SFX;
export const SOUND = { on: true };
const P = {};
let ready = false;
// Kaç kopya: taş sesleri üst üste binebilir (3), diğerleri tek başına çalar
const KOPYA = { draw: 3, discard: 3, place: 3, open: 2, penalty: 2 };
// Ses yükseklikleri dengesi (dosyalar ölçülerek): sohbet ve bildirim sesleri taş seslerini bastırıyordu
const YUKSEKLIK = { mesaj: 0.5, okey: 0.8, win: 0.85, elbitti: 0.85, kazandin: 0.85, turn: 0.9, open: 0.75, tap: 0.6 };
function mod() { try { return setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {}); } catch (e) { return Promise.resolve(); } }
function init() {
  if (ready) return;
  ready = true;
  mod();
  for (const k in SRC) {
    try { P[k] = Array.from({ length: KOPYA[k] || 1 }, () => { const p = createAudioPlayer(SRC[k]); if (YUKSEKLIK[k]) p.volume = YUKSEKLIK[k]; return p; }); P[k].i = 0; } catch (e) { P[k] = null; }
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
  const p = a[a.i]; a.i = (a.i + 1) % a.length;
  // başa sarma beklenmeden çalınırsa bitmiş çalar sessiz kalıyordu (her iki seste bir ses kayboluyordu)
  try {
    const r = p.seekTo(0);
    if (r && r.then) r.then(() => p.play(), () => p.play()); else p.play();
  } catch (e) { try { p.play(); } catch (e2) { /* yok say */ } }
}

// arka plan müziği: "Eski İstanbul" — Nihavent, klarnet, kanun, ud, yaylılar, darbuka (kendi bestemiz, serbest kullanımlı gerçek çalgı kayıtlarıyla; telifsiz)
// sadece lobide çalar: masada oyun başlayınca ve reklam oynarken susar, sonra yeniden çalar
let MP = null;
const MS = { on: false, app: true, game: false, ad: false, film: false };
function syncMusic() {
  const play = MS.on && MS.app && !MS.game && !MS.ad && !MS.film;
  try {
    if (play && !MP) { init(); MP = createAudioPlayer(MUSIC); MP.loop = true; MP.volume = 0.3; }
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
