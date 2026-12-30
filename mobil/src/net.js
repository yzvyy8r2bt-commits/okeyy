// Çevrimiçi oyun: sunucuyla konuşma (Supabase). Ek kütüphane yok, sadece fetch.
// Giriş: misafir (anonim) hesap; oturum anahtarı cihazda saklanır, süresi dolunca yenilenir.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { yuz, yuzYaz } from './yuzler';

export const SB_URL = 'https://auldmowasprpkdlbnhnj.supabase.co';
const KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv';
const SKEY = 'okey101.oturum';
const S = { tok: null, ref: null, exp: 0, uid: null };

// ---------- saat ----------
// Telefonun saati yanlış olabilir (eski Android'ler Türkiye'yi 1 saat ileri/geri gösteriyor). Süreler sunucunun saatiyle gelir;
// aradaki fark sunucu cevaplarından öğrenilir, geri sayım telefonun saatinden bağımsız doğru çıkar.
const SAAT = { fark: 0 };   // sunucu saati - telefon saati (ms)
function saatYaz(sunucuMs, telefonMs, esik) {
  if (!(sunucuMs > 0)) return;
  const f = sunucuMs - telefonMs;
  if (Math.abs(f - SAAT.fark) > esik) SAAT.fark = Math.abs(f) < esik ? 0 : f;
}
function saatBak(r, t0) {   // HTTP cevabındaki Date başlığı (saniye hassasiyetinde)
  try { const h = r && r.headers && r.headers.get && r.headers.get('date'); if (h) saatYaz(Date.parse(h) + 500, (t0 + Date.now()) / 2, 2000); } catch { /* başlık yok */ }
  return r;
}
export const telZaman = iso => (iso ? Date.parse(iso) - SAAT.fark : null);   // sunucudaki bir anın telefon saatindeki karşılığı

// Süreli istek: internet sessizce kopunca (hat açık görünür ama cevap gelmez) istek sonsuza dek bekliyor, bir öncekinin bitmesini
// bekleyen masa yoklaması da bir daha çalışmıyordu; internet gelse bile oyun donmuş kalıyordu. Süre dolunca istek bırakılır, sıradaki yenisini yollar.
function sureli(adres, ayar, ms) {
  return new Promise((ver, hata) => {
    const k = typeof AbortController === 'undefined' ? null : new AbortController();
    const z = setTimeout(() => { hata(new Error('zaman aşımı')); try { k && k.abort(); } catch { /* yok */ } }, ms);
    fetch(adres, k ? { ...ayar, signal: k.signal } : ayar).then(r => { clearTimeout(z); ver(r); }, e => { clearTimeout(z); hata(e); });
  });
}

async function authPost(path, body) {
  const t0 = Date.now();
  const r = saatBak(await sureli(SB_URL + '/auth/v1/' + path, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }, 15000), t0);
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) { const e = new Error(j.msg || j.error_description || 'Giriş yapılamadı'); e.durum = r.status; e.kod = j.error_code || j.error; throw e; }
  // önceki hesap başka bir hesapla değişiyorsa eskisinin anahtarı yedekte kalsın (hesap kaybolmasın)
  if (S.uid && j.user && j.user.id && j.user.id !== S.uid && S.ref) {
    try { const y = JSON.parse(await AsyncStorage.getItem(SKEY + '.yedek')) || []; y.push({ uid: S.uid, ref: S.ref, t: Date.now() }); await AsyncStorage.setItem(SKEY + '.yedek', JSON.stringify(y.slice(-5))); } catch { /* yedek yazılamadı */ }
  }
  S.tok = j.access_token; S.ref = j.refresh_token; S.exp = Date.now() + (j.expires_in || 3600) * 1000 - 60000; S.uid = j.user && j.user.id;
  await AsyncStorage.setItem(SKEY, JSON.stringify(S)).catch(() => {});
}
// geçerli bir oturum anahtarı ver (yoksa misafir hesap aç, süresi dolduysa yenile).
// ÖNEMLİ: yenileme internet yüzünden olmazsa YENİ HESAP AÇILMAZ (eskiden açılıyordu, oyuncu hesabını kaybediyordu).
// Aynı anda gelen istekler tek bir yenilemeyi bekler (iki ayrı yenileme/kayıt yarışmasın).
let tokSoz = null, oturumDustuFn = null;
const reddedildi = e => !!e && (e.durum === 400 || e.durum === 401 || e.durum === 403);   // anahtar gerçekten geçersiz; 5xx ve 429 sunucunun geçici derdi
// sunucu bu oturum anahtarını artık hiç kabul etmiyor (eskimiş, iptal edilmiş, hesabı silinmiş). Yasak, internet ve geçici sunucu hataları buraya girmez.
const anahtarBitti = e => reddedildi(e) && /refresh_token|session|user_not_found|invalid_grant/.test(String(e.kod || ''));
// MİSAFİR DÖNÜŞ ANAHTARI: misafirin e-postası yok. Oyun silinip yüklenince Android eski oturum anahtarını geri getiriyor, sunucu onu reddediyor,
// oyuncu giriş ekranında kalıyordu. Hiç değişmeyen bu anahtarla aynı hesaba dönülür. Hesap no → anahtar ('-': e-postalı hesap, gerekmez)
const AKEY = 'okey101.anahtar';
const anahtarlar = async () => { try { return JSON.parse(await AsyncStorage.getItem(AKEY)) || {}; } catch { return {}; } };
async function anahtarAl() {
  const uid = S.uid; if (!uid || (await anahtarlar())[uid]) return;
  const j = await call('misafir_anahtar', {}, 1); if (!j || !j.ok || S.uid !== uid) return;
  const l = Object.entries(await anahtarlar()).slice(-4); l.push([uid, j.gerek ? j.anahtar : '-']);
  await AsyncStorage.setItem(AKEY, JSON.stringify(Object.fromEntries(l)));
}
// reddedilen oturumun yerine aynı hesaba yeniden gir. true: girildi, false: bu hesaba anahtarla dönülemiyor; internet/sunucu sorununda hata fırlatır (hiçbir şey değişmez)
let gecici = null;   // aynı iş için ikinci geçici oturum açılmasın { tok, son }
async function misafirDon() {
  const uid = S.uid, a = uid && (await anahtarlar())[uid]; if (!a || a === '-') return false;
  const bas = { apikey: KEY, 'Content-Type': 'application/json' };
  if (!gecici || Date.now() > gecici.son) {   // sunucuyla konuşmak için geçici oturum (telefona yazılmaz, sunucu siler)
    const r = await sureli(SB_URL + '/auth/v1/signup', { method: 'POST', headers: bas, body: '{}' }, 15000), g = await r.json().catch(() => ({}));
    if (!g.access_token) throw new Error('Sunucuya bağlanılamadı');
    gecici = { tok: g.access_token, son: Date.now() + 8 * 60e3 };
  }
  const r2 = await sureli(SB_URL + '/functions/v1/oyun', { method: 'POST', headers: { ...bas, Authorization: 'Bearer ' + gecici.tok, 'x-region': 'eu-central-1' }, body: JSON.stringify({ a: 'misafir_don', uid, anahtar: a }) }, 20000);
  const j = await r2.json().catch(() => null);
  if (r2.status === 401) gecici = null;
  if (!j || !j.ok) throw new Error('Sunucuya bağlanılamadı');
  gecici = null;
  if (!j.don) { const l = await anahtarlar(); delete l[uid]; await AsyncStorage.setItem(AKEY, JSON.stringify(l)).catch(() => {}); return false; }   // geçmeyen anahtar bir daha denenmesin
  await authPost('token?grant_type=password', { email: j.email, password: j.sifre });
  return true;
}
export function oturumDustuAyarla(fn) { oturumDustuFn = fn; }
async function token() {
  if (S.tok && Date.now() < S.exp) return S.tok;
  if (!tokSoz) tokSoz = tokenAl().finally(() => { tokSoz = null; });
  return tokSoz;
}
async function tokenAl() {
  if (!S.ref) { try { Object.assign(S, JSON.parse(await AsyncStorage.getItem(SKEY)) || {}); } catch { /* yok */ } }
  if (S.tok && Date.now() < S.exp) return S.tok;
  if (S.ref) {
    let son = null;
    for (let k = 0; k < 3; k++) {
      try { await authPost('token?grant_type=refresh_token', { refresh_token: S.ref }); return S.tok; }
      catch (e) { son = e; if (reddedildi(e)) break; await new Promise(r => setTimeout(r, 800 * (k + 1))); }   // internet hatası ya da sunucu takıldı: tekrar dene
    }
    if (anahtarBitti(son) && await misafirDon()) return S.tok;   // misafir kendi hesabına döndü
    if (reddedildi(son) && oturumDustuFn) { try { oturumDustuFn(); } catch { /* yok */ } }   // oturum kapanmış (şifre değişti / silindi): giriş ekranına
    throw son || new Error('Sunucuya bağlanılamadı');   // hesap anahtarı reddedilse bile yeni hesap açma: Ayarlar > Hesap Kurtar
  }
  await authPost('signup', {});
  return S.tok;
}
// HESAP: e-posta bağla / e-postayla gir / Apple
// YENİ E-POSTA bağlamak için kod iste. Kod girilip onaylanmadan e-posta hesaba bağlanmaz. Şifre yok, girişler hep kodla.
export async function epostaBagla(email) {
  const em = String(email).trim().toLowerCase();
  const j = await call('eposta_kod_iste', { email: em }, 1);
  if (!j || !j.ok) throw new Error((j && j.msg) || 'Bağlanamadı. İnternetini kontrol et.');
  await kodYolla(em, true);
  return { kodGerek: true };
}
async function kodYolla(email, yeniOlabilir) {
  const r = await fetch(SB_URL + '/auth/v1/otp', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, create_user: !!yeniOlabilir }) }).catch(() => null);
  if (r && r.ok) return true;
  const j = r ? await r.json().catch(() => ({})) : {};
  if (r && r.status === 429) {   // bekle: kaç saniye sonra yeniden istenebilir (0: bilinmiyor)
    const sn = +((String((j && (j.msg || j.message)) || '').match(/after (\d+) second/) || [])[1] || 0);
    throw Object.assign(new Error(sn ? 'Yeni kod ' + sn + ' saniye sonra istenebilir. Son gönderdiğimiz kod hâlâ geçerli.' : 'Çok sık kod istendi. Biraz bekleyip tekrar dene.'), { bekle: sn });
  }
  if (j && /not found|signups not allowed/i.test(j.msg || j.error_description || '')) throw new Error('Bu e-postayla kayıtlı hesap yok.');
  throw new Error('Kod gönderilemedi. İnternetini kontrol et.');
}
export const epostaBaglaKodTekrar = (email) => kodYolla(String(email).trim().toLowerCase(), true);
// yeni e-posta: gelen kodu doğrula, e-postayı bu hesaba bağla (oturum bu hesapta kalır)
export async function epostaBaglaOnay(email, kod) {
  const em = String(email).trim().toLowerCase();
  const r = await fetch(SB_URL + '/auth/v1/verify', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'email', email: em, token: String(kod).replace(/\D/g, '') }) }).catch(() => null);
  const v = r ? await r.json().catch(() => ({})) : {};
  if (!v || !v.access_token) throw new Error(r ? 'Kod yanlış ya da süresi dolmuş.' : 'Doğrulanamadı. İnternetini kontrol et.');
  const orijinal = await token();
  const r2 = await fetch(SB_URL + '/functions/v1/oyun', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + v.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ a: 'eposta_onay_bagla', orijinal }) }).catch(() => null);
  const j = r2 ? await r2.json().catch(() => ({})) : {};
  if (!j || !j.ok) throw new Error((j && j.msg) || 'Bağlanamadı. İnternetini kontrol et.');
  return j.msg;
}
// e-postaya onay kodu gönder (Supabase, Gmail üzerinden): hesap o e-postayla kayıtlı olmalı
export async function epostaKodGonder(email) { return kodYolla(String(email).trim().toLowerCase(), false); }
// gelen kodu doğrula: o hesaba girilir (aynı hesapsa aynı kalır), e-posta onaylanır
export async function epostaKodDogrula(email, kod) {
  try { await authPost('verify', { type: 'email', email: String(email).trim().toLowerCase(), token: String(kod).replace(/\D/g, '') }); }
  catch (e) { throw new Error(e.durum ? 'Kod yanlış ya da süresi dolmuş.' : 'Doğrulanamadı. İnternetini kontrol et.'); }
  await call('eposta_onay', {}, 1).catch(() => null);
  return true;
}
// MİSAFİR GİRİŞİ: telefonda e-posta/Apple bağlı bir hesap açıksa ondan çıkılır ve yeni bir misafir hesap açılır
// (eski hesabın anahtarı yedekte kalır; e-postayla tekrar girilebilir). Hesap değiştiyse true, eski hesap açılamadığı için değiştiyse 'eski' döner.
function jwtYuk(t) {
  try { const b = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(atob(b + '==='.slice((b.length + 3) % 4))); } catch { return null; }
}
export async function misafirHazirla() {
  if (!S.ref) { try { Object.assign(S, JSON.parse(await AsyncStorage.getItem(SKEY)) || {}); } catch { /* yok */ } }
  if (!S.ref) return false;   // oturum yok: ilk istekte zaten misafir hesap açılır
  let yeni = true;
  try { await token(); const p = jwtYuk(S.tok); if (!p || p.is_anonymous !== false || /@kurtarma\.kahveokey\.app$/.test(p.email || '')) return false; }   // zaten misafir (kurtarılmış misafirin e-postası yer tutucudur)
  catch (e) { if (!anahtarBitti(e)) return false; yeni = 'eski'; }   // internet yok: mevcut oturumla devam. Oturum kesin bitmiş ve geri dönülemiyorsa yeni misafir hesap açılır (eskiden giriş ekranında takılıyordu)
  try { const y = JSON.parse(await AsyncStorage.getItem(SKEY + '.yedek')) || []; y.push({ uid: S.uid, ref: S.ref, t: Date.now() }); await AsyncStorage.setItem(SKEY + '.yedek', JSON.stringify(y.slice(-5))); } catch { /* yedek yazılamadı */ }
  Object.assign(S, { tok: null, ref: null, exp: 0, uid: null });
  await AsyncStorage.removeItem(SKEY).catch(() => {});
  await authPost('signup', {});
  return yeni;
}
export async function epostaGiris(email, sifre) {
  try { await authPost('token?grant_type=password', { email: String(email).trim().toLowerCase(), password: sifre }); }
  catch (e) { throw new Error(e.durum === 400 ? 'E-posta ya da şifre yanlış.' : 'Giriş yapılamadı. İnternetini kontrol et.'); }
  return true;
}
// Apple jetonuyla: bağla (şu anki hesaba) ya da gir (bağlı hesap varsa ona geçer). Hesap değiştiyse true döner.
export async function appleIle(jeton, sadeceBagla) {
  const j = await call(sadeceBagla ? 'apple_bagla' : 'apple_giris', { token: jeton }, 1);
  if (!j || !j.ok) throw new Error((j && j.msg) || 'Apple girişi yapılamadı.');
  if (j.email && j.sifre) { await authPost('token?grant_type=password', { email: j.email, password: j.sifre }); return true; }
  return sadeceBagla ? j.msg : false;
}
export const hesapDurumu = () => rpc('hesap_durumu', {});
// Apple'a bağlı hesap silinirken Apple bağlantısının da iptali için telefondan taze Apple kodu gerekir mi
export const appleIptalGerek = async () => { const j = await call('apple_iptal_var', {}, 1).catch(() => null); return !!(j && j.ok && j.gerek); };
export async function hesapSil(appleKod) {
  const j = await call('hesap_sil', { onay: 'SİL', ...(appleKod ? { apple_kod: appleKod } : {}) }, 1);
  if (!j || !j.ok) throw new Error((j && j.msg) || 'Hesap silinemedi.');
  S.tok = null; S.ref = null; S.exp = 0; S.uid = null;
  await AsyncStorage.removeItem(SKEY).catch(() => {});
  return true;
}
// hesap kurtarma kodu (destekten alınır): eski hesaba geri girer
export async function kurtar(kod) {
  const j = await call('kurtar', { kod }, 1);
  if (!j || !j.ok) throw new Error((j && j.msg) || 'Kod kabul edilmedi.');
  await authPost('token?grant_type=password', { email: j.email, password: j.sifre });
  return true;
}
export const myId = () => S.uid;
export async function hasSession() { try { const j = JSON.parse(await AsyncStorage.getItem(SKEY)); return !!(j && j.ref); } catch { return false; } }

// ---------- gerçek zamanlı sunucu (sürekli açık bağlantı) ----------
// Oyun sürerken hamleler bu hattan gider; masa sunucunun hafızasında durur, cevap ~0,1 sn.
// Sunucu adresi veritabanındaki ayarlardan okunur; yoksa ya da bağlantı kurulamazsa eski yol (tek tek istek) kullanılır.
const CANLI = { url: undefined, urlT: 0, ws: null, girdi: false, masa: null, onPush: null, bek: new Map(), id: 0, retry: null, ping: null, olmadi: 0, arka: false, son: 0 };   // olmadi: üst üste kurulamayan bağlantı sayısı, arka: uygulama arka plana gitti mi
const CANLI_ISLER = { hamle: 'hamle', hazir: 'hazir', kalk: 'kalk', sure: 'sure', hediye_gonder: 'hediye_gonder', sohbet: 'sohbet' };
async function canliUrl() {
  if (CANLI.url !== undefined && Date.now() < CANLI.urlT) return CANLI.url;
  const oku = async () => {
    const r = await read('ayarlar?select=deger&ad=eq.ws_url'); if (r === null && CANLI.url) return CANLI.url;   // cevap gelmedi: bilinen adres kalsın
    CANLI.url = (r && r[0] && r[0].deger) || null; CANLI.urlT = Date.now() + (CANLI.url ? 5 * 60e3 : 30e3);   // adres yoksa 30 sn sonra yine bak
    return CANLI.url;
  };
  if (CANLI.url) { CANLI.urlT = Date.now() + 30e3; oku().catch(() => {}); return CANLI.url; }   // bilinen adresle hemen bağlan, yenisini arkadan sor
  return oku();
}
// Bağlantı o an yeniden kuruluyorsa (uygulamaya dönünce, internet değişince ~1 sn) hamle onu bekler;
// yedek yola hemen gidince iki sunucu ayrı ayrı yazıyor, "taş çektim ama önce taş çek dedi" hatası çıkıyordu.
function canliBekle(ms) {
  if (!CANLI.ws && CANLI.masa && CANLI.olmadi < 2) { clearTimeout(CANLI.retry); canliAc(); }   // sıradaki denemeyi bekleme, hemen bağlan
  return new Promise(res => {
    const son = Date.now() + ms;
    const bak = () => { if (CANLI.girdi) return res(true); if (!CANLI.masa || CANLI.olmadi >= 2 || Date.now() > son) return res(false); setTimeout(bak, 40); };
    bak();
  });
}
function canliGonder(o) { try { if (CANLI.ws && CANLI.ws.readyState === 1) { CANLI.ws.send(JSON.stringify(o)); return true; } } catch { /* kapandı */ } return false; }
function canliIste(o, ms = 5000, yokla = false) {   // yokla: yalnız hat sağlam mı diye bakar (saat her seferinde yeniden ayarlanmasın)
  return new Promise(res => {
    const id = ++CANLI.id, t0 = Date.now(), ws = CANLI.ws;
    const tm = setTimeout(() => {
      CANLI.bek.delete(id); res(null);
      // cevap gelmediyse bağlantı yarı kopmuş olabilir (telefon uyudu, internet değişti): kapatıp hemen yeniden bağlan (bu arada yeni hat kurulduysa ona dokunma)
      if (ws && CANLI.ws === ws) { try { ws.close(); } catch { /* yok */ } if (CANLI.ws === ws) { CANLI.ws = null; CANLI.girdi = false; clearTimeout(CANLI.retry); if (CANLI.masa) CANLI.retry = setTimeout(canliAc, 300); } }
    }, ms);
    CANLI.bek.set(id, j => { clearTimeout(tm); if (j && j.t === 'pong' && j.z && !yokla) saatYaz(j.z, (t0 + Date.now()) / 2, 400); res(j); });
    if (!canliGonder({ ...o, id })) { clearTimeout(tm); CANLI.bek.delete(id); res(null); }
  });
}
async function canliAc() {
  if (CANLI.ws || !CANLI.masa) return;
  const url = await canliUrl().catch(() => null);
  if (!url) { CANLI.olmadi = 9; clearTimeout(CANLI.retry); if (CANLI.masa) CANLI.retry = setTimeout(canliAc, 31000); return; }   // oyun sürerken canlı sunucu açılırsa ona geçilsin
  if (!CANLI.masa || CANLI.ws) return;
  let ws; try { ws = new WebSocket(url); } catch { CANLI.olmadi++; return; }
  CANLI.ws = ws; CANLI.girdi = false;
  ws.onopen = async () => {
    let tok; try { tok = await token(); } catch { tok = null; }
    const g = await canliIste({ t: 'giris', token: tok });
    if (!g || !g.ok || CANLI.ws !== ws) { try { ws.close(); } catch { /* yok */ } return; }
    const m = CANLI.masa;
    const z = m ? await canliIste({ t: 'izle', masa: m }) : null;
    if (CANLI.ws === ws && z && z.ok && CANLI.masa === m) { CANLI.girdi = true; CANLI.olmadi = 0; }
    canliIste({ t: 'ping' });   // sunucunun saatini öğren
  };
  ws.onmessage = (e) => {
    CANLI.son = Date.now();
    let o; try { o = JSON.parse(e.data); } catch { return; }
    if (o.t === 'c' || (o.t === 'pong' && o.id)) { const f = CANLI.bek.get(o.id); CANLI.bek.delete(o.id); if (f) f(o); return; }
    if (o.z) saatYaz(o.z, Date.now(), 1500);
    if ((o.t === 'v' || o.t === 'h') && o.masa === CANLI.masa && CANLI.onPush) CANLI.onPush(o);
  };
  const kapandi = () => {
    if (CANLI.ws !== ws) return;
    if (!CANLI.girdi) CANLI.olmadi++;   // hiç bağlanamadan kapandı
    CANLI.ws = null; CANLI.girdi = false;
    for (const f of CANLI.bek.values()) f(null); CANLI.bek.clear();
    clearTimeout(CANLI.retry);
    if (CANLI.masa) CANLI.retry = setTimeout(canliAc, 1500);
  };
  ws.onclose = kapandi;
  ws.onerror = () => { try { ws.close(); } catch { /* yok */ } kapandi(); };
  clearInterval(CANLI.ping);
  CANLI.ping = setInterval(() => { if (CANLI.girdi) canliIste({ t: 'ping' }, 6000, true); else canliGonder({ t: 'ping' }); }, 10000);   // cevap gelmezse hat ölüdür: canliIste kapatıp yeniden bağlanır
}
function canliIzle(masa, onPush) { CANLI.masa = +masa; CANLI.olmadi = 0; CANLI.onPush = onPush; if (CANLI.ws) { CANLI.girdi = false; canliIste({ t: 'izle', masa: +masa }).then(z => { if (z && z.ok && CANLI.masa === +masa) CANLI.girdi = true; }); } else canliAc(); }
function canliBirak(masa) {
  if (CANLI.masa !== +masa) return;
  CANLI.masa = null; CANLI.onPush = null; CANLI.girdi = false;
  clearTimeout(CANLI.retry); clearInterval(CANLI.ping);
  const ws = CANLI.ws; CANLI.ws = null; try { ws && ws.close(); } catch { /* yok */ }
}
export const canliAcik = () => CANLI.girdi;
export const canliSon = () => CANLI.son;   // canlı hattan en son ne zaman ses geldi
// uygulama arka plandan dönünce: eski bağlantı çoğu zaman ölüdür, hemen yenisi açılsın
try {
  require('react-native').AppState.addEventListener('change', st => {
    if (st === 'background') { CANLI.arka = true; return; }
    if (st !== 'active' || !CANLI.masa) return;
    // kısa kesinti (bildirim perdesi, denetim merkezi): bağlantı sağlamsa dokunma, sadece yokla
    if (!CANLI.arka && CANLI.girdi) { canliIste({ t: 'ping' }, 1500); return; }
    CANLI.arka = false; CANLI.olmadi = 0;
    const ws = CANLI.ws; CANLI.ws = null; CANLI.girdi = false;
    try { ws && ws.close(); } catch { /* yok */ }
    clearTimeout(CANLI.retry); CANLI.retry = setTimeout(canliAc, 100);
  });
} catch { /* web */ }

// sunucu fonksiyonuna istek
export async function call(a, body, tries = 2) {
  // oyun sürerken: gerçek zamanlı sunucu (bağlıysa; yeniden bağlanıyorsa kısa süre beklenir); "oyun sürmüyor" derse eski yola düşer
  let belirsiz = false;
  if (CANLI_ISLER[a] && body && +body.masa === CANLI.masa && (CANLI.girdi || await canliBekle(2200))) {
    const j = await canliIste({ t: CANLI_ISLER[a], ...body }, a === 'hamle' ? 3000 : 5000);   // hamle uzun beklemesin: 3 sn'de cevap yoksa bağlantı yenilenir
    if (j && !j.yok) return j;
    // cevap gelmedi: hamle yapılmış da olabilir. Bağlantı hemen geri gelirse aynı hamleyi bir daha yollama, ekranı sunucudan tazele
    if (!j) { belirsiz = true; if (a === 'hamle' && await canliBekle(2200)) return { ok: false, belirsiz: true }; }
  }
  for (let k = 0; k < tries; k++) {
    try {
      const tok = await token(), t0 = Date.now();
      const r = saatBak(await sureli(SB_URL + '/functions/v1/oyun', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', 'x-region': 'eu-central-1' }, body: JSON.stringify({ a, ...(body || {}) }) }, 20000), t0);
      if (r.status === 401 && k + 1 < tries) { S.exp = 0; continue; }
      const j = await r.json().catch(() => null);
      if (j) return belirsiz && a === 'hamle' && !(j.ok && j.r && j.r.ok) ? { ...j, belirsiz: true } : j;   // ilk yoldan yapılmış hamleye "zaten çektin" denmesin
    } catch (e) { if (k + 1 >= tries) return { ok: false, msg: 'Sunucuya bağlanılamadı. İnternetini kontrol et.', net: true }; }
  }
  return { ok: false, msg: 'Sunucuya bağlanılamadı.', net: true };
}
// veritabanından oku (yalnızca izin verilen satırlar gelir). null: cevap gelmedi (internet ya da sunucu), [] : kayıt yok
export async function read(path) {
  try {
    const tok = await token(), t0 = Date.now();
    const r = saatBak(await sureli(SB_URL + '/rest/v1/' + path, { headers: { apikey: KEY, Authorization: 'Bearer ' + tok } }, 9000), t0);
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

// ---------- kısa yollar ----------
export const login = () => call('giris').then(j => { if (j && j.ok) anahtarAl().catch(() => {}); return j; });
export const takeGift = () => call('hediye');
export const createTable = (salon, bahis, ayar) => call('masa_ac', { salon, bahis, ayar });
export const sit = (masa, koltuk) => call('otur', { masa, koltuk });
// Kendi Kahvehanen ve arkadaşlar
export const kodaKatil = kod => call('koda_katil', { kod });
export const botEkle = (masa, kac) => call('bot_ekle', { masa, kac });
export const botCikar = (masa, koltuk) => call('bot_cikar', { masa, koltuk });
export const arkadaslar = () => rpc('arkadaslarim', {});
export const arkadasEkle = ad => rpc('arkadas_istek', { ad_: ad });
export const arkadasCevap = (id, kabul) => rpc('arkadas_cevap', { id_: id, kabul });
export const arkadasSil = id => rpc('arkadas_sil', { id_: id });
export const cipGonder = kime => rpc('cip_gonder', { kime_: kime });
export const cipGonderHepsi = () => rpc('cip_gonder_hepsi', {});
export const cipTopla = (kimden, yerel) => rpc('cip_topla', { kimden_: kimden || null, yerel: !!yerel });
export const mesajGonder = (kime, metin) => rpc('mesaj_gonder', { kime_: kime, metin_: metin });
// hata / öneri bildirimi (geliştiriciye gider; uygulamada yönetici "Gelen Bildirimler"den okur)
export const geriBildirim = (tur, metin, surum, cihaz) => rpc('geri_bildirim_gonder', { tur_: tur, metin_: metin, surum_: surum || null, cihaz_: cihaz || null });
export const geriBildirimler = () => rpc('geri_bildirimler', {});       // yönetici değilse null
export const geriBildirimIsaretle = (id, durum) => rpc('geri_bildirim_isaretle', { id_: id, durum_: durum });
export const mesajlarAl = kim => rpc('mesajlar_al', { kim_: kim });
export const bildir = (kim, sebep, aciklama) => rpc('oyuncu_bildir', { kim_: kim, sebep_: sebep, aciklama_: aciklama || null });
export const bildirAd = (ad, sebep, aciklama) => rpc('oyuncu_bildir_ad', { ad_: ad, sebep_: sebep, aciklama_: aciklama || null });
export const engelle = kim => rpc('oyuncu_engelle', { kim_: kim });
export const engelKaldir = kim => rpc('engel_kaldir', { kim_: kim });
export const profil = ad => rpc('oyuncu_profili', { ad_: ad }).then(r => { yuzYaz(ad, r && r.ad ? r.foto : yuz(ad)); return r; });   // resmi de hatırla (masalarda isimden bulunur)
export const davetGonder = async (kime, masa, koltuk) => {
  const r = await rpc('davet_gonder', Number.isInteger(koltuk) ? { kime_: kime, masa_: masa, koltuk_: koltuk } : { kime_: kime, masa_: masa });
  if (r && r.ok) davetHaber(kime);
  return r;
};
// davet edilene "davetin var" haberi: telefonu daveti hemen okusun (haberde bilgi yok; davetin kendisi her zaman veritabanından okunur)
async function davetHaber(kime) {
  try {
    await fetch(SB_URL + '/realtime/v1/api/broadcast', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic: 'davet-' + kime, event: 'davet', payload: {} }] }) });
  } catch { /* haber gitmezse lobi yoklaması yakalar */ }
}
// lobide dinle: haber gelince onHaber çağrılır. Dönen fonksiyon dinlemeyi bitirir; .canli() bağlantı açık mı söyler
export function davetDinle(onHaber) {
  let ws = null, dead = false, hb = null, ref = 1, retry = null, joined = false;
  const send = o => { try { ws && ws.readyState === 1 && ws.send(JSON.stringify(o)); } catch { /* kapandı */ } };
  const ac = async () => {
    if (dead) return;
    let tok; try { tok = await token(); } catch { retry = setTimeout(ac, 5000); return; }
    if (dead || !S.uid) return;
    const topic = 'realtime:davet-' + S.uid;
    const w = ws = new WebSocket(SB_URL.replace('https://', 'wss://') + '/realtime/v1/websocket?apikey=' + KEY + '&vsn=1.0.0');
    w.onopen = () => {
      send({ topic, event: 'phx_join', ref: String(ref++), join_ref: '1', payload: { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [] }, access_token: tok } });
      clearInterval(hb); hb = setInterval(() => send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(ref++) }), 25000);
    };
    w.onmessage = (m) => {
      let o; try { o = JSON.parse(m.data); } catch { return; }
      if (o.topic !== topic) return;
      if (o.event === 'phx_reply' && o.payload && o.payload.status === 'ok') { if (!joined) { joined = true; onHaber(); } }
      else if (o.event === 'broadcast' && o.payload && o.payload.event === 'davet') onHaber();
      else if (o.event === 'phx_close' || o.event === 'phx_error') { try { w.close(); } catch { /* yok */ } }   // oturum anahtarının süresi doldu: yeniden bağlan
    };
    w.onclose = () => { if (ws !== w) return; joined = false; clearInterval(hb); if (!dead) { clearTimeout(retry); retry = setTimeout(ac, 3000); } };
    w.onerror = () => { try { w.close(); } catch { /* yok */ } };
  };
  ac();
  const stop = () => { dead = true; clearTimeout(retry); clearInterval(hb); try { ws && ws.close(); } catch { /* yok */ } };
  stop.canli = () => joined && !!ws && ws.readyState === 1;
  return stop;
}
export const botDavet = (ad, masa, koltuk) => rpc('bot_davet', Number.isInteger(koltuk) ? { ad_: ad, masa_: masa, koltuk_: koltuk } : { ad_: ad, masa_: masa });
// oyuncuya bir kez gösterilecek notlar (seviye ödülü, iade). Okununca sunucudan silinir; o an gösterilmeyen tür HABER'de bekler.
let HABER = [];
export async function haberler(turler) {
  const r = await rpc('haberlerim', {}); if (Array.isArray(r)) HABER.push(...r);
  const al = HABER.filter(x => !turler || turler.includes(x.tur)); HABER = HABER.filter(x => !al.includes(x)); return al;
}
export const gorevlerim = () => rpc('gorevlerim', {});
export const davetler = () => rpc('davetlerim', {});
export const davetKapat = id => rpc('davet_kapat', { id_: id });
export const davetSustur = id => rpc('davet_sustur', { id_: id });   // reddet + bu kişiden 1 gün davet gelmesin
export const buradayim = () => rpc('buradayim', {});
export const lobidekiler = () => rpc('lobidekiler', {});
export const leave = masa => call('kalk', { masa });
export const again = masa => call('tekrar', { masa });
export const move = (masa, ad, args, raf) => call('hamle', { masa, ad, args, raf }, 1);
export const timeUp = masa => call('sure', { masa }, 1);
export const ready = masa => call('hazir', { masa }, 1);
export const me = async () => { const r = await read('oyuncular?select=*'); return r && r[0]; };
export const tablesIn = salon => read('masalar?select=id,salon,bahis,ayar,durum,isim,koltuk&durum=eq.bekliyor&ozel=eq.false&salon=eq.' + salon + '&order=bahis.asc&limit=40');
export const tableHead = id => read('masalar?select=id,durum,surum,son_tarih,olay_no,isim,koltuk,bahis,ayar,salon,sonuc,ozel,kod,kurucu,guncelleme&id=eq.' + id).then(r => (r === null ? null : (r && r[0]) || false));   // null: cevap gelmedi, false: masa yok
export const tableEvents = id => read('masalar?select=olaylar,olay_no&id=eq.' + id).then(r => r && r[0]);
export const myView = id => read('masa_gorunum?select=koltuk,gorunum,surum&masa=eq.' + id).then(r => r && r[0]);

// olay koltuk numaralarını kendi bakış açına çevir ("sen / isim" metni seçilir)
export function eventFor(e, seat) {
  const rot = x => (typeof x === 'number' && x >= 0 && x < 4) ? (x - seat + 4) % 4 : x;
  const o = Object.assign({}, e);
  if (o.args) o.args = o.args.map(a => {
    if (a && typeof a === 'object' && 'a' in a && 's' in a) return a.s === seat ? a.a : a.b;
    if (a && typeof a === 'object' && !Array.isArray(a) && 'i' in a) return Object.assign({}, a, { i: rot(a.i) });
    return a;
  });
  return o;
}

// ---------- canlı bağlantı ----------
// Asıl yol canlı sunucu (canliIzle): görünüm ve başlık doğrudan gelir. O bağlı değilken yedek olarak Supabase Realtime'dan
// "yeni sürüm var" haberi dinlenir; haberin İÇİNE güvenilmez (kanala herkes yazabilir), sadece "sunucuya bak" işaretidir.
// Veritabanı tablolarını dinlemek (postgres_changes) kaldırıldı: veritabanının yükünün yarıdan fazlası oydu.
export function listen(masa, onView, onHead, onFast) {
  let ws = null, dead = false, hb = null, ref = 1, joined = false, aciliyor = false, kopuk = 0;
  const kapat = () => { const w = ws; ws = null; joined = false; clearInterval(hb); hb = null; try { w && w.close(); } catch { /* yok */ } };
  const ac = async () => {   // yedek haber kanalı
    if (dead || ws || aciliyor || CANLI.girdi) return;
    aciliyor = true;
    let tok = null; try { tok = await token(); } catch { /* bekçi yeniden dener */ } finally { aciliyor = false; }
    if (!tok || dead || ws || CANLI.girdi) return;
    const w = ws = new WebSocket(SB_URL.replace('https://', 'wss://') + '/realtime/v1/websocket?apikey=' + KEY + '&vsn=1.0.0');
    const send = o => { try { w.readyState === 1 && w.send(JSON.stringify(o)); } catch { /* kapandı */ } };
    w.onopen = () => {
      if (ws !== w) return;
      send({ topic: 'realtime:masa-' + masa, event: 'phx_join', ref: String(ref++), join_ref: '1', payload: { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [] }, access_token: tok } });
      clearInterval(hb); hb = setInterval(() => send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(ref++) }), 25000);
    };
    w.onmessage = (m) => {
      if (ws !== w) return;
      let o; try { o = JSON.parse(m.data); } catch { return; }
      if (o.event === 'phx_reply' && o.payload && o.payload.status === 'ok' && String(o.topic).startsWith('realtime:masa-')) joined = true;
      if (o.event === 'broadcast' && o.payload && o.payload.event === 'surum' && !CANLI.girdi && onFast) onFast(o.payload.payload || {});
    };
    w.onclose = () => { if (ws === w) kapat(); };   // gerekirse bekçi yeniden açar
    w.onerror = () => { if (ws === w) kapat(); };
  };
  // bekçi: canlı sunucu 3 saniyeden uzun bağlı değilse yedek haberi aç, bağlanınca kapat
  const bekci = setInterval(() => { if (CANLI.girdi) { kopuk = 0; if (ws) kapat(); } else if (++kopuk >= 3) ac(); }, 1000);
  // gerçek zamanlı sunucu: görünüm ve başlık doğrudan gelir
  canliIzle(masa, (o) => {
    if (dead) return;
    if (o.t === 'v' && o.gorunum) onView({ surum: o.surum, gorunum: o.gorunum, oyuncu: S.uid });
    if (o.head) onHead(o.head);
  });
  const stop = () => { dead = true; clearInterval(bekci); kapat(); canliBirak(masa); };
  stop.canli = () => (joined && ws && ws.readyState === 1) || CANLI.girdi;   // canlı bağlantı açık ve masaya katıldı mı
  return stop;
}

// liderlik tablosu: tur 'cip' ya da 'xp'; ilk 50 + benim satırım
// oturum anahtarı (satın almada isim kartını hesaba işlemek için)
export async function oturum() { try { return await token(); } catch (e) { return null; } }
async function rpc(ad, body) {
  try {
    const tok = await token(), t0 = Date.now();
    const r = saatBak(await sureli(SB_URL + '/rest/v1/rpc/' + ad, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }, 12000), t0);
    return await r.json().catch(() => null);
  } catch (e) { return null; }
}
// isim değiştir (her isim tek; hak gerekir)
export async function isimDegistir(yeni) {
  const j = await rpc('isim_degistir', { yeni });
  return j && typeof j === 'object' && 'ok' in j ? j : { ok: false, msg: 'Sunucuya bağlanılamadı. İnternetini kontrol et.' };
}
// profil fotoğrafı: telefondaki resmi yükle, adresini hesaba yaz
export async function fotoYukle(uri, tip) {
  try {
    const tok = await token();
    if (!S.uid) return { ok: false, msg: 'Hesaba bağlanılamadı.' };
    const blob = await (await fetch(uri)).blob();
    const yol = S.uid + '/foto.jpg';
    const r = await fetch(SB_URL + '/storage/v1/object/profil/' + yol, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': tip || 'image/jpeg', 'x-upsert': 'true', 'cache-control': '3600' }, body: blob });
    if (!r.ok) return { ok: false, msg: 'Fotoğraf yüklenemedi.' };
    const adres = SB_URL + '/storage/v1/object/public/profil/' + yol + '?v=' + Date.now();
    const j = await rpc('foto_kaydet', { adres });
    return j && j.ok ? { ok: true, foto: adres } : { ok: false, msg: (j && j.msg) || 'Fotoğraf kaydedilemedi.' };
  } catch (e) { return { ok: false, msg: 'Fotoğraf yüklenemedi.' }; }
}
// hazır avatar seç: adresi hesaba yaz; önceden yüklenmiş fotoğraf varsa dosyası silinir
export async function avatarKoy(adres) {
  try {
    const j = await rpc('foto_kaydet', { adres });
    if (!j || !j.ok) return { ok: false, msg: (j && j.msg) || 'Avatar kaydedilemedi, internetini kontrol et.' };
    fotoDosyaSil(); return { ok: true, foto: adres };
  } catch (e) { return { ok: false, msg: 'Avatar kaydedilemedi, internetini kontrol et.' }; }
}
async function fotoDosyaSil() {
  try { await fetch(SB_URL + '/storage/v1/object/profil/' + S.uid + '/foto.jpg', { method: 'DELETE', headers: { apikey: KEY, Authorization: 'Bearer ' + await token() } }); } catch { /* hesaptan çıktı; dosya hesap silinince de temizlenir */ }
}
// fotoğrafı kaldır: hesaptan çıkar, dosyayı da sunucudan sil
export async function fotoSil() {
  const j = await rpc('foto_kaydet', { adres: null }); if (!j || !j.ok) return false;
  await fotoDosyaSil();
  return true;
}
// masadakilerin fotoğrafları: { id: adres }
export async function fotolar(ids) {
  const j = await rpc('fotolar', { ids: (ids || []).filter(Boolean) });
  const o = {}; (Array.isArray(j) ? j : []).forEach(r => { o[r.id] = r.foto; }); return o;
}
// online süre ödülü: sunucu oyun süresini sayar, ödülü sunucu verir
export async function sureOdul() {
  try {
    const tok = await token();
    const r = await sureli(SB_URL + '/rest/v1/rpc/sure_odul_al', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: '{}' }, 12000);
    const j = await r.json().catch(() => null);
    return j && j.ok ? j : { ok: false, msg: (j && j.msg) || 'Ödül alınamadı.' };
  } catch (e) { return { ok: false, msg: 'Sunucuya bağlanılamadı.' }; }
}
// ceza/ödül eğitimini bitirme ödülü: hesap başına bir kez, sunucu verir
export const egitimOdul = () => rpc('egitim_odul_al', {});
export const ilkAlimDurumu = (platform, telefon) => rpc('ilk_alim_durumu', { p_platform: platform, p_telefon: telefon });   // ilk çip alışverişine kaç kat (1: fırsat yok)
export async function liderlik(tur) {
  try {
    const tok = await token();
    const r = await sureli(SB_URL + '/rest/v1/rpc/liderlik', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ tur }) }, 12000);
    const j = await r.json().catch(() => null);
    return Array.isArray(j) ? { ok: true, list: j } : { ok: false, msg: 'Liste alınamadı.' };
  } catch (e) { return { ok: false, msg: 'Sunucuya bağlanılamadı.' }; }
}
