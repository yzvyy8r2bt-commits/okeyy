// Çevrimiçi oyun: sunucuyla konuşma (Supabase). Ek kütüphane yok, sadece fetch.
// Giriş: misafir (anonim) hesap; oturum anahtarı cihazda saklanır, süresi dolunca yenilenir.
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SB_URL = 'https://auldmowasprpkdlbnhnj.supabase.co';
const KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv';
const SKEY = 'okey101.oturum';
const S = { tok: null, ref: null, exp: 0, uid: null };

async function authPost(path, body) {
  const r = await fetch(SB_URL + '/auth/v1/' + path, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error(j.msg || j.error_description || 'Giriş yapılamadı');
  S.tok = j.access_token; S.ref = j.refresh_token; S.exp = Date.now() + (j.expires_in || 3600) * 1000 - 60000; S.uid = j.user && j.user.id;
  AsyncStorage.setItem(SKEY, JSON.stringify(S)).catch(() => {});
}
// geçerli bir oturum anahtarı ver (yoksa misafir hesap aç, süresi dolduysa yenile)
async function token() {
  if (!S.tok) { try { Object.assign(S, JSON.parse(await AsyncStorage.getItem(SKEY)) || {}); } catch { /* yok */ } }
  if (S.tok && Date.now() < S.exp) return S.tok;
  if (S.ref) { try { await authPost('token?grant_type=refresh_token', { refresh_token: S.ref }); return S.tok; } catch { /* yenilenemedi */ } }
  await authPost('signup', {});
  return S.tok;
}
export const myId = () => S.uid;
export async function hasSession() { try { const j = JSON.parse(await AsyncStorage.getItem(SKEY)); return !!(j && j.ref); } catch { return false; } }

// sunucu fonksiyonuna istek
export async function call(a, body, tries = 2) {
  for (let k = 0; k < tries; k++) {
    try {
      const tok = await token();
      const r = await fetch(SB_URL + '/functions/v1/oyun', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', 'x-region': 'eu-central-1' }, body: JSON.stringify({ a, ...(body || {}) }) });
      if (r.status === 401 && k + 1 < tries) { S.exp = 0; continue; }
      const j = await r.json().catch(() => null);
      if (j) return j;
    } catch (e) { if (k + 1 >= tries) return { ok: false, msg: 'Sunucuya bağlanılamadı. İnternetini kontrol et.', net: true }; }
  }
  return { ok: false, msg: 'Sunucuya bağlanılamadı.', net: true };
}
// veritabanından oku (yalnızca izin verilen satırlar gelir)
export async function read(path) {
  try {
    const tok = await token();
    const r = await fetch(SB_URL + '/rest/v1/' + path, { headers: { apikey: KEY, Authorization: 'Bearer ' + tok } });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

// ---------- kısa yollar ----------
export const login = () => call('giris');
export const takeGift = () => call('hediye');
export const createTable = (salon, bahis, ayar) => call('masa_ac', { salon, bahis, ayar });
export const sit = (masa, koltuk) => call('otur', { masa, koltuk });
export const leave = masa => call('kalk', { masa });
export const move = (masa, ad, args, raf) => call('hamle', { masa, ad, args, raf }, 1);
export const timeUp = masa => call('sure', { masa }, 1);
export const ready = masa => call('hazir', { masa }, 1);
export const me = async () => { const r = await read('oyuncular?select=*'); return r && r[0]; };
export const tablesIn = salon => read('masalar?select=id,salon,bahis,ayar,durum,isim,koltuk&durum=eq.bekliyor&salon=eq.' + salon + '&order=bahis.asc&limit=40');
export const tableHead = id => read('masalar?select=id,durum,surum,son_tarih,olay_no,isim,koltuk,bahis,ayar,salon,sonuc&id=eq.' + id).then(r => r && r[0]);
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

// ---------- canlı bağlantı (Supabase Realtime): masadaki her değişiklik anında telefona gelir ----------
// Kendi görünümün (masa_gorunum) ve masa başlığı (masalar: süre, duyurular, sonuç) dinlenir.
export function listen(masa, onView, onHead, onFast) {
  let ws = null, dead = false, hb = null, ref = 1, retry = null, joined = false;
  const send = o => { try { ws && ws.readyState === 1 && ws.send(JSON.stringify(o)); } catch { /* kapandı */ } };
  const open = async () => {
    if (dead) return;
    let tok; try { tok = await token(); } catch { retry = setTimeout(open, 3000); return; }
    const host = SB_URL.replace('https://', 'wss://');
    ws = new WebSocket(host + '/realtime/v1/websocket?apikey=' + KEY + '&vsn=1.0.0');
    ws.onopen = () => {
      const topic = 'realtime:masa-' + masa;
      send({ topic, event: 'phx_join', ref: String(ref++), join_ref: '1', payload: {
        config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [
          { event: '*', schema: 'public', table: 'masa_gorunum', filter: 'masa=eq.' + masa },
          { event: 'UPDATE', schema: 'public', table: 'masalar', filter: 'id=eq.' + masa },
        ] },
        access_token: tok,
      } });
      hb = setInterval(() => send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(ref++) }), 25000);
    };
    ws.onmessage = (m) => {
      let o; try { o = JSON.parse(m.data); } catch { return; }
      if (o.event === 'phx_reply' && o.payload && o.payload.status === 'ok' && String(o.topic).startsWith('realtime:masa-')) joined = true;
      if (o.event === 'broadcast' && o.payload && o.payload.event === 'surum') { if (onFast) onFast(o.payload.payload || {}); return; }
      if (o.event !== 'postgres_changes' || !o.payload || !o.payload.data) return;
      const d = o.payload.data, rec = d.record;
      if (!rec) return;
      if (d.table === 'masa_gorunum' && rec.oyuncu === S.uid && rec.gorunum) onView(rec);
      else if (d.table === 'masalar') onHead(rec);
    };
    const again = () => { joined = false; clearInterval(hb); hb = null; if (!dead) retry = setTimeout(open, 2000); };
    ws.onclose = again;
    ws.onerror = () => { try { ws.close(); } catch { /* yok */ } };
  };
  open();
  const stop = () => { dead = true; clearTimeout(retry); clearInterval(hb); try { ws && ws.close(); } catch { /* yok */ } };
  stop.canli = () => joined && ws && ws.readyState === 1;   // canlı bağlantı açık ve masaya katıldı mı
  return stop;
}

// liderlik tablosu: tur 'cip' ya da 'xp'; ilk 50 + benim satırım
// online süre ödülü: sunucu oyun süresini sayar, ödülü sunucu verir
export async function sureOdul() {
  try {
    const tok = await token();
    const r = await fetch(SB_URL + '/rest/v1/rpc/sure_odul_al', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: '{}' });
    const j = await r.json().catch(() => null);
    return j && j.ok ? j : { ok: false, msg: (j && j.msg) || 'Ödül alınamadı.' };
  } catch (e) { return { ok: false, msg: 'Sunucuya bağlanılamadı.' }; }
}
export async function liderlik(tur) {
  try {
    const tok = await token();
    const r = await fetch(SB_URL + '/rest/v1/rpc/liderlik', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ tur }) });
    const j = await r.json().catch(() => null);
    return Array.isArray(j) ? { ok: true, list: j } : { ok: false, msg: 'Liste alınamadı.' };
  } catch (e) { return { ok: false, msg: 'Sunucuya bağlanılamadı.' }; }
}
