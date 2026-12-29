// Kahve Usulü 101 Okey — oyun sunucusu (Supabase Edge Function)
// Telefon her işlemi buraya gönderir: giriş, hediye, masa aç, otur, kalk, hamle, süre.
// Oyunun tamamı burada döner; telefon sadece kendi görünümünü alır.
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as M from './motor.js';

const URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(URL, SERVICE, { auth: { persistSession: false } });

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-region', 'Content-Type': 'application/json' };
const ok = (o: unknown) => new Response(JSON.stringify({ ok: true, ...(o as object) }), { headers: CORS });
const no = (msg: string, code = 200) => new Response(JSON.stringify({ ok: false, msg }), { status: code, headers: CORS });

// güvenli rastgele (deste karılması tahmin edilemesin)
M.setRng(() => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; });

const HAMLELER = new Set(['hDraw', 'hOpen', 'hProcess', 'hSwap', 'hProcessPairs', 'hProcessAll', 'hLay', 'hRegather', 'hReturnSide', 'hDiscard', 'announceGost']);
const today = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);   // Türkiye günü
// bu oturum e-postaya gelen kodla mı açıldı? (oturum anahtarının içindeki giriş yöntemi; imzayı Supabase zaten doğruladı)
function koduGirdi(req: Request) {
  try {
    const t = (req.headers.get('Authorization') || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const p = JSON.parse(atob(t + '==='.slice((t.length + 3) % 4)));
    return Array.isArray(p.amr) && p.amr.some((x: any) => (x?.method || x) === 'otp');
  } catch { return false; }
}
// E-POSTAYA KOD: Supabase, tanımadığı e-postaya girişteki kodlu mektup yerine "kayıt onayı" mektubu yolluyor; orada kod olmadığı için oyuncu takılıyordu.
// E-posta önce geçici kayıt olarak tanıtılır, böylece kodlu mektup gider. Kod girilmeden e-posta hiçbir hesaba bağlanmaz; kod girilince geçici kayıt silinir (eposta_onay_bagla).
const kodIstek = new Map<string, number[]>();   // oyuncu → son bir saatteki istekleri
function kodSinir(uid: string) {
  const t = Date.now(), l = (kodIstek.get(uid) || []).filter(x => t - x < 3600e3); if (kodIstek.size > 5000) kodIstek.clear();
  if (l.length >= 8) return true; l.push(t); kodIstek.set(uid, l); return false;
}
async function epostaKaydi(email: string) {   // bu e-postayla açılmış giriş kaydı
  for (let s = 1; s <= 20; s++) {
    const r = await fetch(`${URL}/auth/v1/admin/users?page=${s}&per_page=1000&filter=${encodeURIComponent(email)}`, { headers: { apikey: SERVICE, Authorization: 'Bearer ' + SERVICE } });
    const l: any[] = r.ok ? ((await r.json()).users || []) : [], u = l.find(x => (x.email || '').toLowerCase() === email);
    if (u) return u; if (l.length < 1000) return null;
  }
  return null;
}
async function kodaHazirla(email: string) {
  try {
    const { error } = await db.auth.admin.createUser({ email, email_confirm: true, app_metadata: { kod_icin: true } });
    if (!error) return;
    const u = await epostaKaydi(email);   // zaten var: onaysız kalmışsa kodlu mektup gidebilsin
    if (u && !u.email_confirmed_at) await db.auth.admin.updateUserById(u.id, { email_confirm: true });
  } catch (e) { console.error('koda hazırla', (e as Error).message); }   // olmazsa eskisi gibi sürer
}
const yesterday = () => new Date(Date.now() + 3 * 3600e3 - 86400e3).toISOString().slice(0, 10);
const guestName = () => 'C' + String(Math.floor(10000000 + Math.random() * 90000000));

// ---------- motoru bir masa durumu üzerinde çalıştır (await YOK: aynı anda gelen istekler karışmasın) ----------
type Olay = { t: string; args: unknown[] };
function run(state: unknown, fn: () => unknown) {
  const ev: Olay[] = [];
  const H = M.H as Record<string, unknown>;
  for (const t of ['toast', 'banner', 'sfx', 'ev']) H[t] = (...args: unknown[]) => { ev.push({ t, args }); };
  for (const t of ['render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd']) H[t] = () => {};
  // bot sırası burada oynanmaz (botOyna ile ayrı oynanır): kendiliğinden başlayan bot turu hiç ilerlemesin
  H.wait = () => new Promise(() => {});
  H.handEnd = (rec: unknown, last: boolean) => { ev.push({ t: 'handEnd', args: [last] }); };
  if (state) M.importState(state);
  const r = fn();
  // son el bittiyse oyunu hemen bitir (sonuç beklemeden görünsün)
  const G0: any = M.getG();
  if (G0 && G0.phase === 'over' && !G0.finished && G0.hands.length >= G0.cfg.hands) M.nextHand();
  const G2 = M.getG() as any;
  return { r, G: G2, state: JSON.parse(M.exportState()), ev, ever: G2 && G2.finished ? M.everOpened() : null };   // elini açanlar motor başka masaya geçmeden alınır
}

// Masadan kalkan oyuncunun yerine geçen botun bir turu (bekleme yok; araya başka istek giremez: sadece mikro görevler)
// sunucu botu: ileri bakış (taş seçme hesabı) en fazla ~250 ms; uzun sürerse edge CPU sınırı (546) aşılıp bot takılıyordu
(globalThis as any).BOT_BUTCE = 150;
// Apple kimlik jetonunu doğrula (imza Apple'ın açık anahtarıyla, alıcı bizim uygulama); doğruysa Apple kullanıcı kimliğini (sub) döndür
let appleAnahtarlar: any[] | null = null, appleAnahtarZaman = 0;
async function appleDogrula(tok: string): Promise<string | null> {
  try {
    const [h64, p64, s64] = tok.split('.');
    if (!s64) return null;
    const cz = (x: string) => Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((x.length + 3) % 4)), c => c.charCodeAt(0));
    const head = JSON.parse(new TextDecoder().decode(cz(h64))), pay = JSON.parse(new TextDecoder().decode(cz(p64)));
    if (pay.iss !== 'https://appleid.apple.com') return null;
    const aud = Array.isArray(pay.aud) ? pay.aud : [pay.aud];
    if (!aud.includes('com.kahveusulu.okey101')) return null;
    if (!pay.exp || pay.exp * 1000 < Date.now()) return null;
    if (!appleAnahtarlar || Date.now() - appleAnahtarZaman > 3600000) {
      const r = await fetch('https://appleid.apple.com/auth/keys'); appleAnahtarlar = (await r.json()).keys; appleAnahtarZaman = Date.now();
    }
    const jwk = (appleAnahtarlar || []).find((k: any) => k.kid === head.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const okay = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, cz(s64), new TextEncoder().encode(h64 + '.' + p64));
    return okay && pay.sub ? String(pay.sub) : null;
  } catch { return null; }
}
// Apple kuralı: hesap silinince "Apple ile Giriş" izni de iptal edilir. Telefon silmeden önce Apple'dan taze bir kod alır (apple_kod).
// Gereken anahtar (Apple geliştirici hesabı → Keys → Sign in with Apple) sunucu ayarlarında yoksa bu adım atlanır, hesap yine silinir.
const APPLE_KID = Deno.env.get('APPLE_GIRIS_KID') || '', APPLE_P8 = Deno.env.get('APPLE_GIRIS_P8') || '';
async function appleIptal(kod: string) {
  if (!APPLE_KID || !APPLE_P8 || !kod) return false;
  const b64u = (x: Uint8Array | string) => btoa(String.fromCharCode(...(typeof x === 'string' ? new TextEncoder().encode(x) : x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const ham = Uint8Array.from(atob(APPLE_P8.replace(/-----[^-]+-----/g, '').replace(/\\n|\s+/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', ham, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sn = Math.floor(Date.now() / 1000), istemci = 'com.kahveusulu.okey101';
  const govde = b64u(JSON.stringify({ alg: 'ES256', kid: APPLE_KID })) + '.' + b64u(JSON.stringify({ iss: '4PP3G8CF75', iat: sn, exp: sn + 300, aud: 'https://appleid.apple.com', sub: istemci }));
  const imza = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(govde)));
  const gizli = govde + '.' + b64u(imza);
  const yolla = (yol: string, o: Record<string, string>) => fetch('https://appleid.apple.com/auth/' + yol, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: istemci, client_secret: gizli, ...o }) });
  const t = await (await yolla('token', { grant_type: 'authorization_code', code: kod })).json();
  if (!t.refresh_token) { console.error('apple iptal', t.error); return false; }
  const r = await yolla('revoke', { token: t.refresh_token, token_type_hint: 'refresh_token' });
  if (!r.ok) console.error('apple iptal HTTP', r.status);
  return r.ok;
}
async function botOyna(state: unknown) {
  const ev: Olay[] = [];
  const H = M.H as Record<string, unknown>;
  for (const t of ['toast', 'banner', 'sfx', 'ev']) H[t] = (...args: unknown[]) => { ev.push({ t, args }); };
  for (const t of ['render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd']) H[t] = () => {};
  H.handEnd = (rec: unknown, last: boolean) => { ev.push({ t: 'handEnd', args: [last] }); };
  M.importState(state);
  const G: any = M.getG(), sp = G.cfg.speed;
  G.cfg.speed = 'fast';
  H.wait = () => Promise.resolve();
  try { await M.botTurn(G.turn); } finally { H.wait = () => new Promise(() => {}); }
  const G1: any = M.getG(); G1.cfg.speed = sp;
  if (G1 && G1.phase === 'over' && !G1.finished && G1.hands.length >= G1.cfg.hands) M.nextHand();
  const G2: any = M.getG();
  return { G: G2, state: JSON.parse(M.exportState()), ev, ever: G2 && G2.finished ? M.everOpened() : null };
}
const botSira = (G: any) => G && !G.finished && G.phase !== 'over' && G.players[G.turn] && G.players[G.turn].bot;

// ---------- veritabanı yardımcıları ----------
async function masaOku(id: number) {
  const [{ data: m }, { data: g }] = await Promise.all([
    db.from('masalar').select('*').eq('id', id).maybeSingle(),
    db.from('masa_gizli').select('*').eq('masa', id).maybeSingle(),
  ]);
  return { m, g };
}
// durumu kaydet: önce gizli durum (sürüm kilidi; tek yazış), cevap hemen döner.
// 4 görünüm + masa başlığı arka planda tek çağrıyla yazılır (eski sürüm yenisinin üstüne yazamaz).
declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;
async function kaydet(m: any, eskiSurum: number, state: any, G: any, ev: Olay[], extra: Record<string, unknown> = {}, ekMs = 0) {
  const surum = eskiSurum + 1;
  const prevKey = state._prevKey; delete state._prevKey;
  let olaylar = (state._ev || []).slice(), no = state._evno || 0;
  for (const e of ev) olaylar.push({ no: ++no, ...e });
  olaylar = olaylar.slice(-40);
  // süre sadece sıra değişince (ya da el açma/işleme ile turda bir kez) baştan başlar; taş çekmek süreyi sıfırlamaz
  const key = (x: any) => x ? [x.handNo, x.turnNo, x.clk || 0, x.phase === 'over' ? 1 : 0, x.finished ? 1 : 0].join(':') : '';
  let dl = prevKey && state._dl && prevKey === key(G) ? state._dl : sonTarih(G);
  // telefonlarda büyük duyuru (1,5 sn) çıkarken süre durur: sıradakinin süresine her duyuru için 1,5 sn eklenir (en fazla 3)
  const duyuru = Math.min(3, (ev || []).filter((e: Olay) => e.t === 'banner').length);
  if (duyuru) ekMs += duyuru * 1500;
  if (ekMs && dl) dl = new Date(Date.parse(dl) + ekMs).toISOString();
  state._gs = M.gorevSay(state._gs, ev); if (G) G._gs = state._gs;   // görev sayaçları
  const { data: up, error } = await db.from('masa_gizli').update({ durum: { ...state, _v: surum, _ev: olaylar, _evno: no, _dl: dl } }).eq('masa', m.id).eq('durum->>_v', String(eskiSurum)).select('masa');
  if (error || !up || !up.length) return false;   // başka bir istek önce davrandı
  const views = [0, 1, 2, 3].filter(k => m.koltuk[k] && !(G.players[k] && G.players[k].bot)).map(k => ({ koltuk: k, oyuncu: m.koltuk[k], gorunum: M.viewFor(G, k) }));
  const head = { olaylar, olay_no: no, son_tarih: dl, ...extra };
  // görünümler yazılır yazılmaz masadakilere kısa bir "yeni sürüm" haberi gider (sadece sürüm ve herkese açık başlık;
  // eller gizli kalır, her oyuncu kendi görünümünü kendisi okur). Veritabanı değişiklik bildiriminden çok daha hızlı.
  const w = db.rpc('gorunum_yaz', { p_masa: m.id, p_surum: surum, p_views: views, p_head: head })
    .then(() => haberVer(m.id, { surum, head: { ...head, durum: extra.durum || m.durum } }))
    .catch(() => {});
  if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime.waitUntil) EdgeRuntime.waitUntil(w); else await w;
  return true;
}
async function haberVer(masa: number, payload: unknown) {
  try {
    await fetch(URL + '/realtime/v1/api/broadcast', { method: 'POST', headers: { apikey: SERVICE, Authorization: 'Bearer ' + SERVICE, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic: 'masa-' + masa, event: 'surum', payload }] }) });
  } catch { /* haber gitmezse veritabanı bildirimi ve yoklama yedekte */ }
}
function sonTarih(G: any) {
  if (!G || G.finished) return null;
  // taşlar yeni dağıtıldı, 22 taşla bot başlıyor: 3–4 sn taşlarına bakar (kahvehanedeki Bot1-2-3 hariç)
  if (botSira(G) && G.turnNo === 1 && G.phase === 'discard' && G._botEl !== G.handNo && !/^Bot[1-4]$/.test(G.players[G.turn].name || '')) return new Date(Date.now() + 3000 + Math.random() * 1000).toISOString();
  if (botSira(G)) return new Date(Date.now() + 1500).toISOString();   // kalkanın yerindeki bot ~2,5 sn'de oynar
  const sec = G.phase === 'over' ? M.HAND_GAP_SEC : M.sureSn(M.TURN_SEC);
  return new Date(Date.now() + sec * 1000).toISOString();
}
async function cip(kim: string, miktar: number) {
  const { data, error } = await db.rpc('cip_degistir', { kim, miktar });
  if (error) throw new Error(error.message);
  return data as number;
}
// hesabını ilk kez e-postaya ya da Apple'a bağlayana bir kez çip hediyesi: mesajın sonuna eklenecek yazı
async function koruma(uid: string) {
  const { data } = await db.rpc('koruma_odulu', { p_oyuncu: uid });
  return data > 0 ? ' Hediyen: +' + Number(data).toLocaleString('tr-TR') + ' çip!' : '';
}
// MİSAFİR DÖNÜŞ ANAHTARI: telefonda durur, burada yalnız özeti saklanır. E-postaya bağlanan hesapta geçmez (o hesaba kodla girilir).
const ozetle = async (x: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)))).map(n => n.toString(16).padStart(2, '0')).join('');
const gercekEposta = (e?: string | null) => !!e && !e.toLowerCase().endsWith('.kahveokey.app');
// dönüş için açılan geçici oturum: hiç oyuncusu olmamış, yeni açılmış misafirse silinir
async function geciciSil(uid: string) {
  try {
    const { data } = await db.auth.admin.getUserById(uid), u: any = data?.user;
    if (u && u.is_anonymous && Date.now() - Date.parse(u.created_at) < 600000 && !(await oyuncu(uid))) await db.auth.admin.deleteUser(uid);
  } catch (e) { console.error('geçici hesap', (e as Error).message); }
}
async function oyuncu(uid: string) {
  const { data } = await db.from('oyuncular').select('*').eq('id', uid).maybeSingle();
  return data;
}

// ---------- oyunu başlat (4 koltuk doldu) ----------
// ---------- boş koltuklara sunucu botu (online deneme hesapları için) ----------
const BOT_BEKLE = 15000;   // masada bu kadar süre yeni kimse gelmezse boş koltuklara bot oturur
const BOT_ADLARI = ['taskiran', 'okeybaba', 'fatih1453', 'bozkurt1071', 'okeykrali', 'kanuni34', 'cilginokeyci', 'karadutt', 'kanarya1907', 'karakartal34', 'limonata', 'kartal1903', 'kahve_dostu', 'kraliceee', 'kartalgoz', 'kralbenim', 'perci101', 'okeymatik', 'elifsu', 'volkan07', 'yasarabi', 'papatya35', 'gokkusagi', 'ciftci7', 'cemilusta', 'yagmursuz', 'bakkalamca', 'aslanparcasi', 'okeyavcisi', 'sampiyonnn', 'zeytindali', 'joker101', 'aga61', 'nermincan', 'firtina55', 'biberli', 'zeynep1907', 'sahteokey', 'tarcinli', 'burak16', 'dertsiz', 'hanimefendi', 'bordomavi1967', 'kemal06', 'ayse1983', 'keyifci', 'merve34', 'beyazkugu', 'mavikelebek', 'gulumsee', 'incir35', 'kurtadam34', 'sessizadam', 'pro_okeyci', 'samanyolu', 'tatlicadi', 'hepkazanan', 'ahmetabi', 'sarilacivert', 'pamukprenses', 'yavuzz', 'fatos35', 'sevimli61', 'ceza101', 'boga16', 'okyanus35', 'cilekk', 'sultankaya', 'bayramci', 'timsah61', 'cayliksiz', 'aslan1905', 'karakedi', 'osmanbey', 'denizkizi', 'kutupyildizi', 'caydemli', 'gecekusu', 'portakal07', 'emre55', 'efsanevi07', 'cayocagi34', 'gececi1903', 'aysafak', 'beyefendi', 'okeyustasi', 'ruzgargulu', 'berberbaba', 'ayisigi', 'osmanli1299', 'gunesli06', 'sanslikedi', 'mehmet1907', 'tavlaci61', 'tespihci', 'reis1453', 'sarikiz06', 'simitcay', 'nane34', 'hasanreis', 'tilkikafa', 'kirmizigul', 'asilkiz34', 'deliyurek', 'denizyildizi', 'karsiyakali35', 'rekorcu', 'yildiztozu', 'muhtarim', 'recepdayi', 'boncukgoz', 'gececikedi', 'kekikk', 'sessizgemi', 'maviboncuk', 'yalnizkurt', 'minikserce', 'sarikanarya', 'halilbaba', 'hayatsızzz22', 'C84700087', 'C90552815', 'C74315788', 'C57866880', 'C83526008', 'C16561596', 'C84416889', 'C49207934', 'C85698815', 'C78695681', 'C90668968', 'C67102035', 'C28909714', 'C60512102', 'C40135217', 'C25988000', 'C13405927', 'C58793812', 'C39968745', 'C24862807', 'C77962320', 'C52880483', 'C80224935', 'C48601278', 'C20243483', 'C75805171', 'C67634371', 'C44714533', 'C87500451', 'C82217824', 'C69202768', 'C20834547', 'C59505484', 'C63313617', 'C88613714', 'C66366902', 'C63438575', 'C71397604', 'C95592988', 'C84819744', 'C78846905', 'C71884106', 'C55686986', 'C87244482', 'C75888073', 'C42203407', 'C52175656', 'C23160265', 'C92437103', 'C22034628', 'C38215876', 'C63522449', 'C99990712', 'C79523069', 'C13320452', 'C25629378', 'C11542004', 'C76901508', 'C88721495', 'C23767568', 'C66453983', 'C75905026', 'C10340220', 'C80417695', 'C78932553', 'C70351650', 'C93414184', 'C43757517', 'C93524993', 'C86848884', 'C96542925', 'C48552728', 'C27313932', 'C51473104', 'C23775684', 'C77446522', 'C56661846', 'C96865468', 'C22171427', 'C66669073'];
// Masada bekleyen oyuncu varsa botlar tek tek gelir: boş 3 koltuk varken ilki 11 sn, sonra 7 sn, son bot 5 sn sonra
const BOT_GELIS = [5000, 7000, 11000];   // boş koltuk sayısına göre (1, 2, 3)
async function botSuresi(koltuk: (string | null)[], isim?: (string | null)[]) {
  const ids = koltuk.filter(Boolean) as string[];
  if (!ids.length || ids.length >= 4) return null;
  const bos = koltuk.filter((x, k) => !x && !(isim && isim[k])).length;
  if (!bos) return new Date(Date.now() + 3000).toISOString();   // koltuklar dolu (botlar hazır): kısa bekleyip başlar
  const { data } = await db.from('oyuncular').select('id').in('id', ids).eq('online_test', true).limit(1);
  return data && data.length ? new Date(Date.now() + BOT_GELIS[Math.min(bos, 3) - 1]).toISOString() : null;
}
async function botlaDoldur(m: any) {
  if (m.durum !== 'bekliyor' || !m.son_tarih || Date.now() < Date.parse(m.son_tarih) - 500) return false;
  if (!m.koltuk.some(Boolean)) return false;
  const koltuk = m.koltuk.slice(), isim = m.isim.slice();
  // davet edilen botlar: vakti gelen davetler (kabul ettiyse gelip oturur, etmediyse gelmez)
  const { data: dav } = await db.from('bot_davetler').select('ad,koltuk,kabul,zaman').eq('masa', m.id);
  let davetle = false;
  for (const d of (dav || []).filter((x: any) => Date.parse(x.zaman) <= Date.now() + 300)) {
    await db.from('bot_davetler').delete().eq('masa', m.id).eq('ad', d.ad);
    if (!d.kabul || isim.includes(d.ad)) continue;
    const { data: mesgul } = await db.rpc('bot_masada', { ad_: d.ad }); if (mesgul) continue;
    if (!m.ozel) { const { data: bc } = await db.from('bot_oyuncu').select('cip').eq('ad', d.ad).maybeSingle(); if (!bc || bc.cip < m.bahis) continue; }   // çipi yetmeyen gelmez
    const k = Number.isInteger(d.koltuk) && !koltuk[d.koltuk] && !isim[d.koltuk] ? d.koltuk : [0, 1, 2, 3].find(j => !koltuk[j] && !isim[j]);
    if (k === undefined || k < 0) continue;
    isim[k] = d.ad; davetle = true;
  }
  const sonrakiDavet = (dav || []).map((x: any) => Date.parse(x.zaman)).filter((z: number) => z > Date.now() + 300).sort()[0];
  const bos = [0, 1, 2, 3].filter(k => !koltuk[k] && !isim[k]);
  if (bos.length && !davetle) {   // tek bir bot oturur (insan gibi teker teker gelirler)
    const k = bos[Math.floor(Math.random() * bos.length)];
    const { data: akt } = await db.from('masalar').select('isim').in('durum', ['bekliyor', 'oynaniyor']);
    const kullanilan = new Set<string>(); for (const r of akt || []) for (const a of (r.isim || [])) if (a) kullanilan.add(a);
    // sadece çipi masa bahsine yeten bot oturur (özel masada bahis yok)
    const { data: sec } = await db.rpc('bot_bul', { salon_: m.ozel ? -1 : m.salon, haric: isim.filter(Boolean), bahis_: m.ozel ? 0 : m.bahis });
    if (typeof sec === 'string' && sec) isim[k] = sec;
    else if (m.ozel) {
      const yedek = BOT_ADLARI.filter(a => !isim.includes(a) && !kullanilan.has(a));
      isim[k] = yedek[Math.floor(Math.random() * yedek.length)] || ('C' + (10000000 + Math.floor(Math.random() * 89999999)));
    }
  }
  const kalan = [0, 1, 2, 3].filter(k => !koltuk[k] && !isim[k]).length;
  if (kalan) {   // daha boş koltuk var: sıradaki bot biraz sonra gelir (ya da davet edilen gelir); çipi yeten bot yoksa 20 sn sonra yine bakılır
    const sira_ = Date.now() + (kalan === bos.length && !davetle ? 20000 : BOT_GELIS[Math.min(kalan, 3) - 1]);
    const { data: up } = await db.from('masalar').update({ isim, son_tarih: new Date(sonrakiDavet ? Math.min(sira_, sonrakiDavet) : sira_).toISOString(), surum: m.surum + 1 }).eq('id', m.id).eq('surum', m.surum).select('id');
    return !!(up && up.length);
  }
  const { data: up } = await db.from('masalar').update({ isim, son_tarih: null, surum: m.surum + 1 }).eq('id', m.id).eq('surum', m.surum).select('*');
  if (!up || !up.length) return false;
  return await baslat(up[0]);
}

const BASLA_MS = 7000;
// OYUN BAŞLAMADAN ÇİP GİTMEZ: masa dolunca 7 sn geri sayım var. Bu sırada (ilk taş atılmadan) masadan kalkanın bahsi geri verilir.
// 1,5 sn pay: düğmeye son anda basanın isteği yolda kalmasın. Süreyi sunucu ölçer; masa açılıp taşlar görününce artık geri verilmez.
const geriSayimda = (d: any) => !!d && +d._basla > 0 && d.handNo === 0 && d.turnNo === 1 && d.phase === 'discard' && Date.now() < +d._basla + 1500;
const SAYIM_SON = 400;       // geri sayımın son 0,4 sn'si: diğer telefonlar masayı açmak üzere, artık masa bozulmaz (kalkanın çipi yine geri verilir)
const KALKAN_BEKLE = 8200;   // boşalan koltuğa önce insan gelebilir; 9–10 sn kimse gelmezse bot oturur (telefon süreyi 0,8–1,8 sn sonra bildirir)
async function cipGeri(uid: string, miktar: number, masa: number): Promise<number | null> {
  for (let n = 0; n < 4; n++) { try { return await cip(uid, miktar); } catch (e) { console.error('geri sayım iadesi', masa, (e as Error).message); await new Promise(r => setTimeout(r, 300 * (n + 1))); } }
  return null;
}
// Masa kurma hakkı: okunan sayı hâlâ aynıysa yazılır (tam o anda 3 hak satın alınırsa alınan haklar silinmesin)
async function hakDegis(uid: string, fark: number): Promise<boolean> {
  for (let n = 0; n < 6; n++) {
    const p = await oyuncu(uid); if (!p) return false;
    const h = p.kahvehane_hakki || 0; if (h + fark < 0) return false;
    const { data: up } = await db.from('oyuncular').update({ kahvehane_hakki: h + fark }).eq('id', uid).eq('kahvehane_hakki', h).select('id');
    if (up && up.length) return true;
  }
  return false;
}
// Geri sayımda biri kalktı: oyun başlamamış sayılır. Dağıtılan el silinir, masadaki herkesin bahsi geri verilir, kalkanın koltuğu boşalır,
// masa yeniden "bekliyor" olur. Koltuk dolunca bahisler yeniden ortaya konur ve geri sayım baştan başlar.
async function sayimBoz(m: any, d: any, k: number, uid: string): Promise<any> {
  // kilit: dağıtılan eli tek istek silebilir; aynı anda kalkan ikinci kişi "tekrar dene" alır, telefonu yeniden sorar
  const { data: kilit } = await db.from('masa_gizli').delete().eq('masa', m.id).eq('durum->>_v', String(d._v)).select('masa');
  if (!kilit || !kilit.length) return null;
  await db.from('masa_gorunum').delete().eq('masa', m.id);
  const bahis = !m.ozel && m.bahis > 0 ? +m.bahis : 0;
  const yeni = bahis ? await Promise.all(m.koltuk.map((u: string | null) => u ? cipGeri(u, bahis, m.id) : null)) : [];
  if (m.ozel && m.kurucu && d._hak) {   // Kendi Kahvehanen: başlarken düşen masa kurma hakkı da geri gelir
    await hakDegis(m.kurucu, 1);
  }
  const koltuk = m.koltuk.slice(), isim = m.isim.slice(); koltuk[k] = null; isim[k] = null;
  if (m.ozel && m.kurucu === uid) { await db.from('masalar').delete().eq('id', m.id); return { kapandi: true }; }   // kahvehaneyi kuran kalkarsa masa kapanır
  const bos = koltuk.every((x: string | null) => !x), hal = bos ? { koltuk, isim, durum: 'bitti', son_tarih: null } : { koltuk, isim, durum: 'bekliyor', surum: +d._v + 1, olaylar: [], son_tarih: m.ozel ? null : new Date(Date.now() + KALKAN_BEKLE).toISOString() };
  for (let n = 0; n < 4; n++) {
    const { error } = await db.from('masalar').update(hal).eq('id', m.id).eq('durum', 'oynaniyor');
    if (!error) break;
    console.error('geri sayım bozma', m.id, error.message); await new Promise(r => setTimeout(r, 200 * (n + 1)));
  }
  return { bos: true, ...(bahis && yeni[k] !== null ? { iade: bahis, cip: yeni[k] } : {}) };
}
const BASLAT_SURE = 15000;   // başlatma için ayrılan süre; bu sırada ikinci bir başlatma ya da kalkma araya giremez
async function baslat(m: any) {
  // kilit: masayı tek istek başlatır (sunucu yavaşken telefonun "süre doldu" haberi ikinci kez başlatıp bahsi iki kez alabiliyordu)
  const { data: benim } = await db.from('masalar').update({ surum: (m.surum || 0) + 1, son_tarih: new Date(Date.now() + BASLAT_SURE).toISOString() })
    .eq('id', m.id).eq('surum', m.surum || 0).eq('durum', 'bekliyor').select('*');
  if (!benim || !benim.length) return false;
  m = benim[0];
  const paid: string[] = [];
  try {
    if (!m.ozel) for (const u of m.koltuk) { if (!u) continue; await cip(u, -m.bahis); paid.push(u); }
  } catch {
    for (const u of paid) await cipGeri(u, m.bahis, m.id);   // biri yetmedi: alınanları geri ver, çipi yetmeyeni kaldır
    const kalan = await Promise.all(m.koltuk.map(async (u: string) => !!u && ((await oyuncu(u))?.cip ?? 0) >= m.bahis));
    const koltuk = m.koltuk.map((u: string, k: number) => kalan[k] ? u : null), isim = m.isim.map((n: string, k: number) => (kalan[k] || !m.koltuk[k]) ? n : null);
    if (koltuk.every((x: string | null) => !x)) await db.from('masalar').delete().eq('id', m.id).eq('durum', 'bekliyor');
    else await db.from('masalar').update({ koltuk, isim, surum: (m.surum || 0) + 1, son_tarih: m.ozel ? null : await botSuresi(koltuk, isim) }).eq('id', m.id).eq('durum', 'bekliyor');   // kalanlar için bekleme yeniden başlar (eskiden masa takılı kalıyordu)
    return false;
  }
  let hak = 0;
  if (m.ozel && m.kurucu) {   // Kendi Kahvehanen: masa kurma hakkı oyun başlayınca düşer
    hak = await hakDegis(m.kurucu, -1) ? 1 : 0;
    await db.from('davetler').update({ kapali: true }).eq('masa', m.id);
  }
  const cfg = { ...m.ayar, speed: 'normal', humans: m.koltuk.map((x: string | null) => !!x), names: m.isim };
  const { data: hed } = await db.rpc('masa_hediyeleri', { p_koltuk: m.koltuk, p_isim: m.isim });   // oyuncuların üstünde kalan günlük / kalıcı hediyeler
  const out = run(null, () => { M.newGame(cfg); const G0: any = M.getG(); if (hed && Object.keys(hed).length) G0._hediye = hed; G0._basla = Date.now() + BASLA_MS; if (hak) G0._hak = hak; });
  const v0 = m.surum || 0;
  await db.from('masa_gizli').upsert({ masa: m.id, durum: { ...out.state, _v: v0, _ev: [], _evno: m.olay_no || 0 } });
  // masa dolunca 7 sn geri sayım (masanın özellikleri gösterilir): ilk hamlenin süresi 7 sn sonra başlar
  await kaydet(m, v0, { ...out.state, _ev: [], _evno: m.olay_no || 0 }, out.G, out.ev, { durum: 'oynaniyor' }, BASLA_MS);
  return true;
}

// ---------- oyun bitti: çipleri dağıt ----------
// Çip, DP, görevler ve masanın kapanması veritabanında TEK İŞLEM (oyun_bitir); ikinci kez çağrılsa da bir kez öder.
async function bitir(m: any, G: any, ever: boolean[]) {
  const o = M.oyunSonu(m, { totals: G.totals, ever, g: G });
  for (let k = 0; k < 4; k++) {
    const { error } = await db.rpc('oyun_bitir', { p_masa: m.id, p_sonuc: o.sonuc, p_oyuncular: o.oyuncular, p_botlar: o.botlar });
    if (!error) return;
    console.error('ödeme', m.id, k, error.message); await new Promise(r => setTimeout(r, 400 * (k + 1)));   // olmazsa canlı sunucu dakikada bir tamamlar
  }
}

// ---------- süre doldu: sırası gelen yerine otomatik oyna ----------
// süre dolunca: motor en küçük işlek olmayan taşı atar; 4. kez dolan oyuncu masadan atılır (otoHamle → { atildi, ad })

// süre dolduysa sırası gelen yerine oyna (telefonlardan ya da zamanlayıcıdan çağrılır)
let canliAdr: { v: boolean, t: number } | null = null;
async function canliVar() {
  if (canliAdr && Date.now() < canliAdr.t) return canliAdr.v;
  const { data } = await db.from('ayarlar').select('deger').eq('ad', 'ws_url').maybeSingle();
  canliAdr = { v: !!(data && data.deger), t: Date.now() + 60000 };
  return canliAdr.v;
}
async function sureIsle(masaId: number, cron = false) {
  const { m, g } = await masaOku(masaId);
  if (m && m.durum === 'bekliyor') return await botlaDoldur(m);
  if (!m || !g || m.durum !== 'oynaniyor') return false;
  if (g.durum.finished) { M.importState(g.durum); await bitir(m, M.getG(), M.everOpened()); return true; }   // oyun bitmiş, ödemesi yarım kalmış
  const sonT = g.durum._dl || m.son_tarih;
  // canlı sunucu (Render) açıksa süreyi o işler; burası ancak o 6 sn içinde işlemezse yedek olarak devreye girer
  // (ikisi aynı anda işlerse sürüm çakışıp oyun bir an takılıyordu)
  const pay = cron && (await canliVar()) ? 6000 : -500;   // telefon sorarsa beklemeden
  if (!sonT || Date.now() < Date.parse(sonT) + pay) return false;
  const v = g.durum._v;
  const out: any = botSira(g.durum) ? await botOyna(g.durum) : run(g.durum, () => M.otoHamle());
  const at = out.r && out.r.atildi !== undefined ? out.r : null;
  const m2 = at ? { ...m, koltuk: m.koltuk.map((x: any, k: number) => k === at.atildi ? null : x), isim: m.isim.map((x: any, k: number) => k === at.atildi ? at.ad : x) } : m;
  if (!(await kaydet(m2, v, out.state, out.G, out.ev))) return false;
  if (at) await db.from('masalar').update({ koltuk: m2.koltuk, isim: m2.isim }).eq('id', m.id);
  if (out.G.finished) await bitir(m2, out.G, out.ever);
  return true;
}
let cronKey: string | null = null;
async function cronOk(h: string | null) {
  if (!h) return false;
  if (!cronKey) { const { data } = await db.from('gizli_ayar').select('deger').eq('ad', 'cron').maybeSingle(); cronKey = data?.deger || null; }
  return !!cronKey && h === cronKey;
}

// ---------- Kendi Kahvehanen: özel masa kur ----------
const KOD_HARF = 'ABCDEFGHJKLMNPRSTUVYZ23456789';   // karışan harfler yok (O/0, I/1)
async function kahveAc(uid: string, ayar: any, onceki?: number, koltukIstek?: number) {
  const p = await oyuncu(uid); if (!p) return no('Oyuncu yok.');
  if ((p.kahvehane_hakki || 0) <= 0) return no('Masa kurma hakkın kalmadı. Mağazadan 3 masa hakkı alabilirsin.');
  const { data: var_ } = await db.from('masalar').select('id').contains('koltuk', [uid]).in('durum', ['bekliyor', 'oynaniyor']).limit(1);
  if (var_ && var_.length) return no('Zaten bir masadasın.');
  const k = Number.isInteger(koltukIstek) && (koltukIstek as number) >= 0 ? koltukIstek as number : 0;
  const koltuk = [null, null, null, null] as (string | null)[], isim = [null, null, null, null] as (string | null)[];
  koltuk[k] = uid; isim[k] = p.ad;
  for (let deneme = 0; deneme < 8; deneme++) {
    let kod = ''; for (let i = 0; i < 5; i++) kod += KOD_HARF[Math.floor(Math.random() * KOD_HARF.length)];
    const { data: m, error } = await db.from('masalar').insert({ salon: M.KAHVE_SALON, bahis: 0, ayar: M.cleanCfg(M.KAHVE_SALON, ayar), koltuk, isim, ozel: true, kod, kurucu: uid, onceki: onceki || null }).select('*').single();
    if (!error && m) return ok({ masa: m.id, koltuk: k, kod });
    if (onceki && error && /onceki/.test(error.message)) {   // aynı anda arkadaşı kurdu: onun masasına otur
      const { data: ts } = await db.from('masalar').select('id,kod').eq('onceki', onceki).eq('durum', 'bekliyor').limit(1);
      if (ts && ts[0]) return await otur(uid, ts[0].id, k, ts[0].kod);
    }
  }
  return no('Masa kurulamadı, tekrar dene.');
}

// ---------- masaya otur ----------
async function otur(uid: string, masaId: number, istek?: number, kod?: string) {
  const { m } = await masaOku(masaId); if (!m) return no('Masa bulunamadı.');
  if (m.durum !== 'bekliyor') return no('Bu masada oyun başlamış.');
  if (m.ozel && !m.koltuk.includes(uid) && String(kod || '').toUpperCase() !== m.kod) return no('Bu masa özel, davet koduyla girilir.');
  if (m.koltuk.includes(uid)) return ok({ masa: m.id, koltuk: m.koltuk.indexOf(uid) });
  const p = await oyuncu(uid); if (!p) return no('Oyuncu yok.');
  if (p.cip < m.bahis) return no('Yeterli çipin yok.');
  const s = M.salonOf(m.salon); if (s && s.maxIn && p.cip > s.maxIn && !p.yonetici) return no('Bu salon için çipin fazla.');
  const { data: var_ } = await db.from('masalar').select('id').contains('koltuk', [uid]).in('durum', ['bekliyor', 'oynaniyor']).limit(1);
  if (var_ && var_.length) return no('Zaten bir masadasın.');
  // boş koltuk: ne oyuncu ne bot oturuyor (hazır masalarda botların sadece adı yazılıdır)
  const bos = (k: number) => !m.koltuk[k] && !m.isim[k];
  // davetle gelen davet edenin seçtiği koltuğa oturur; başkasına ayrılmış koltuklara (açık davet) diğerleri oturamaz
  // davet edilen: davet ettiği kişinin seçtiği koltuk boşsa oraya oturur (koltuk başkasına kapatılmaz). Davet kapatılmış olsa bile (uygulama katılırken daveti kapatıyor) son 10 dakikadaki davetinin koltuğu
  const { data: dv } = await db.from('davetler').select('koltuk').eq('masa', m.id).eq('kime', uid).not('koltuk', 'is', null)
    .gt('zaman', new Date(Date.now() - 600000).toISOString()).order('zaman', { ascending: false }).limit(1);
  const benim = dv && dv.length && bos(dv[0].koltuk) ? dv[0] : null;
  let k = benim ? benim.koltuk : Number.isInteger(istek) && bos(istek as number) ? istek as number : [0, 1, 2, 3].find(bos) ?? -1;
  if (k < 0) return no('Masa dolu.');
  const koltuk = m.koltuk.slice(), isim = m.isim.slice(); koltuk[k] = uid; isim[k] = p.ad;
  const { data: up } = await db.from('masalar').update({ koltuk, isim, surum: m.surum + 1, son_tarih: m.ozel ? null : await botSuresi(koltuk, isim) }).eq('id', m.id).eq('surum', m.surum).select('*');
  if (!up || !up.length) return no('Koltuk az önce doldu, tekrar dene.');
  if (koltuk.every((x: string | null, j: number) => x || isim[j])) await baslat(up[0]);
  return ok({ masa: m.id, koltuk: k });
}

// ---------- istekler ----------
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  // zamanlayıcı (veritabanı her 10 sn'de bir): süresi dolan bütün masalar ilerler, kimse bağlı olmasa bile
  if (await cronOk(req.headers.get('x-cron'))) {
    const { data: ms } = await db.from('masalar').select('id').in('durum', ['oynaniyor', 'bekliyor']).lt('son_tarih', new Date(Date.now() - 1500).toISOString()).limit(25);
    let n = 0; for (const x of ms || []) { try { if (await sureIsle(x.id, true)) n++; } catch { /* sonraki turda */ } }
    return ok({ n });
  }
  const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  let b: any = {};
  try { b = await req.json(); } catch { /* boş */ }
  // hız: hamlede masa okuması kimlik doğrulamayla aynı anda başlar (koltuk kontrolü yine doğrulamadan sonra yapılır)
  const onOku = b.a === 'hamle' && b.masa ? masaOku(+b.masa) : null;
  let uid: string | undefined;
  try { const { data } = await (db.auth as any).getClaims(jwt); uid = data?.claims?.sub; } catch { /* aşağıda tekrar */ }
  if (!uid) { const { data: au } = await db.auth.getUser(jwt); uid = au?.user?.id; }
  if (!uid) return no('Giriş yapılmamış.', 401);

  try {
    switch (b.a) {
      case 'giris': {
        let p = await oyuncu(uid);
        if (!p) {
          // misafir adı rastgele; nadiren başkasınınkiyle çakışırsa yenisini dene (isimler tekil)
          for (let k = 0; k < 6 && !p; k++) { await db.from('oyuncular').insert({ id: uid, ad: guestName(), cip: M.START_CHIPS }); p = await oyuncu(uid); }
        }
        const { data: mas } = await db.from('masalar').select('id,durum').contains('koltuk', [uid]).in('durum', ['bekliyor', 'oynaniyor']).limit(1);
        return ok({ oyuncu: p, masa: mas && mas[0] ? mas[0].id : null });
      }
      case 'hediye': {   // günlük hediye: veritabanında tek işlem (aynı anda gelen iki istek iki hediye almasın)
        const { data: h, error } = await db.rpc('gunluk_hediye_al', { p_oyuncu: uid, p_miktar: M.DAILY_STREAK });
        if (error || !h) return no('Bağlantı sorunu, tekrar dene.');
        if (!h.ok) return no(h.msg);
        await db.rpc('gorev_isle', { p_oyuncu: uid, p_artis: { gift: 1 } });
        return ok({ gun: h.gun, amt: h.amt, cip: (await oyuncu(uid))?.cip ?? h.cip });
      }
      case 'masa_ac': {
        if (+b.salon === M.KAHVE_SALON) return await kahveAc(uid, b.ayar);
        const s = M.SALONS[b.salon]; if (!s) return no('Salon yok.');
        const bahis = Math.round(+b.bahis);
        if (!(bahis >= s.min && bahis <= s.max)) return no('Bahis bu salona uygun değil.');
        const p = await oyuncu(uid); if (!p) return no('Oyuncu yok.');
        if (p.cip < bahis) return no('Yeterli çipin yok.');
        if (s.maxIn && p.cip > s.maxIn && !p.yonetici) return no(s.name + ' salonuna en fazla ' + s.maxIn + ' çiple girilebilir.');
        const { data: var_ } = await db.from('masalar').select('id').contains('koltuk', [uid]).in('durum', ['bekliyor', 'oynaniyor']).limit(1);
        if (var_ && var_.length) return no('Zaten bir masadasın.');
        const { data: m, error } = await db.from('masalar').insert({ salon: b.salon, bahis, ayar: M.cleanCfg(b.salon, b.ayar), koltuk: [uid, null, null, null], isim: [p.ad, null, null, null], son_tarih: await botSuresi([uid]) }).select('*').single();
        if (error) return no(error.message);
        return ok({ masa: m.id, koltuk: 0 });
      }
      case 'otur': return await otur(uid, +b.masa, b.koltuk, b.kod);
      case 'koda_katil': {   // Kendi Kahvehanen: davet koduyla masaya otur
        const kod = String(b.kod || '').trim().toUpperCase();
        if (!/^[A-Z0-9]{5}$/.test(kod)) return no('Kod 5 harf/rakam olmalı.');
        const { data: ms } = await db.from('masalar').select('id').eq('kod', kod).eq('durum', 'bekliyor').limit(1);
        if (!ms || !ms.length) return no('Bu koda ait bekleyen masa yok.');
        return await otur(uid, ms[0].id, undefined, kod);
      }
      case 'bot_ekle': {   // Kendi Kahvehanen: masayı kuran boş koltuklara bot oturtur, masa dolunca oyun başlar
        const { m } = await masaOku(+b.masa); if (!m) return no('Masa bulunamadı.');
        if (!m.ozel || m.kurucu !== uid) return no('Bot ekleme sadece masayı kurana açık.');
        if (m.durum !== 'bekliyor') return no('Oyun başlamış.');
        const isim = m.isim.slice(), kac = Math.max(1, Math.min(3, +b.kac || 3));
        // kahvehanede botlar açıkça bot diye görünür: Bot1, Bot2, Bot3
        const adlar = ['Bot1', 'Bot2', 'Bot3'].filter(a => !isim.includes(a));
        let eklenen = 0;
        for (let k = 0; k < 4 && eklenen < kac; k++) if (!m.koltuk[k] && !isim[k]) { isim[k] = adlar.shift() || ('Bot' + (k + 1)); eklenen++; }
        if (!eklenen) return no('Boş koltuk yok.');
        const { data: up } = await db.from('masalar').update({ isim, surum: m.surum + 1 }).eq('id', m.id).eq('surum', m.surum).select('*');
        if (!up || !up.length) return no('Masa az önce değişti, tekrar dene.');
        if (m.koltuk.every((x: string | null, j: number) => x || isim[j])) await baslat(up[0]);
        return ok({ eklenen });
      }
      case 'bot_cikar': {   // masayı kuran bir botu kaldırır (yerine arkadaşı gelsin diye)
        const { m } = await masaOku(+b.masa); if (!m) return no('Masa bulunamadı.');
        if (!m.ozel || m.kurucu !== uid || m.durum !== 'bekliyor') return no('Uygun değil.');
        const k = +b.koltuk; if (!(k >= 0 && k < 4) || m.koltuk[k] || !m.isim[k]) return no('Orada bot yok.');
        const isim = m.isim.slice(); isim[k] = null;
        const { data: up } = await db.from('masalar').update({ isim, surum: m.surum + 1 }).eq('id', m.id).eq('surum', m.surum).eq('durum', 'bekliyor').select('id');
        return up && up.length ? ok({}) : no('Masa az önce değişti, tekrar dene.');
      }
      case 'tekrar': {   // oyun bitti: aynı ayarlarla yeni masa; ilk basan açar, diğerleri aynı yeni masaya oturur
        const { m } = await masaOku(+b.masa); if (!m) return no('Masa bulunamadı.');
        if (m.durum !== 'bitti') return no('Oyun daha bitmedi.');
        const { data: var_ } = await db.from('masalar').select('id,koltuk').contains('koltuk', [uid]).in('durum', ['bekliyor', 'oynaniyor']).limit(1);
        if (var_ && var_.length) return ok({ masa: var_[0].id, koltuk: var_[0].koltuk.indexOf(uid) });
        const p = await oyuncu(uid); if (!p) return no('Oyuncu yok.');
        if (m.ozel) {   // Kendi Kahvehanen: aynı ayarlar — ilk basan kurar (hakkından düşer), diğerleri aynı masaya oturur
          const { data: ts } = await db.from('masalar').select('id,kod').eq('onceki', m.id).eq('durum', 'bekliyor').limit(1);
          const ek = m.koltuk.indexOf(uid);
          if (ts && ts[0]) return await otur(uid, ts[0].id, ek >= 0 ? ek : undefined, ts[0].kod);
          return await kahveAc(uid, m.ayar, m.id, ek);
        }
        if (p.cip < m.bahis) return no('Aynı masa için yeterli çipin kalmadı.');
        const s = M.salonOf(m.salon); if (s && s.maxIn && p.cip > s.maxIn && !p.yonetici) return no('Bu salon için çipin fazla.');
        const eski = m.koltuk.indexOf(uid);
        for (let deneme = 0; deneme < 3; deneme++) {
          const { data: ts } = await db.from('masalar').select('id').eq('onceki', m.id).eq('durum', 'bekliyor').limit(1);
          if (ts && ts[0]) return await otur(uid, ts[0].id, eski >= 0 ? eski : undefined);
          const koltuk = [null, null, null, null] as (string | null)[], isim = [null, null, null, null] as (string | null)[];
          const k = eski >= 0 ? eski : 0; koltuk[k] = uid; isim[k] = p.ad;
          // önceki oyundaki botların çoğu "tekrar oyna" der ve aynı yerinde kalır; bazıları kalkar, yerine yenisi gelir
          // çipi masa bahsine yetmeyen ya da başka masada oturan bot kalamaz: koltuğu boş kalır, yerine uygun bir bot (ya da oyuncu) gelir
          const kalan = [0, 1, 2, 3].filter(j => j !== k && !m.koltuk[j] && m.isim[j] && !/\(Bot\)$/.test(m.isim[j]) && Math.random() < 0.65);
          if (kalan.length) {
            const [{ data: bc }, { data: akt }] = await Promise.all([db.from('bot_oyuncu').select('ad,cip').in('ad', kalan.map(j => m.isim[j])),
              db.from('masalar').select('isim').in('durum', ['bekliyor', 'oynaniyor'])]);
            const yeter = new Set((bc || []).filter((x: any) => +x.cip >= +m.bahis).map((x: any) => x.ad));
            // geç basılırsa bot o arada başka masaya oturmuş olabilir: aynı bot iki masada görünmesin
            const mesgul = new Set<string>(); for (const r of akt || []) for (const a of (r.isim || [])) if (a) mesgul.add(a);
            for (const j of kalan) if (yeter.has(m.isim[j]) && !mesgul.has(m.isim[j])) isim[j] = m.isim[j];
          }
          const { data: yeni, error } = await db.from('masalar').insert({ salon: m.salon, bahis: m.bahis, ayar: m.ayar, koltuk, isim, onceki: m.id, son_tarih: await botSuresi(koltuk, isim) }).select('id').single();
          if (!error && yeni) return ok({ masa: yeni.id, koltuk: k });
          // aynı anda başkası açtıysa (tekil kayıt) tekrar dene: onun masasına oturulur
        }
        return no('Masa açılamadı, tekrar dene.');
      }
      case 'kalk': for (b._n = 0; ;) {
        const { m, g } = await masaOku(+b.masa); if (!m) return ok({});
        const k = m.koltuk.indexOf(uid); if (k < 0) return ok({});
        if (m.durum === 'oynaniyor') {
          if (!g) return no('Masa az önce değişti, tekrar dene.');
          const sayim = geriSayimda(g.durum) && g.durum.players[k] && g.durum.players[k].human;
          // geri sayım sürüyor: bot girmez, koltuk boşalır, masa yeniden oyuncu bekler
          if (sayim && +g.durum._basla - Date.now() > SAYIM_SON) { const r = await sayimBoz(m, g.durum, k, uid); return r ? ok(r) : no('Masa az önce değişti, tekrar dene.'); }
          // oyun sürerken kalkan oyuncunun yerine bot geçer; ortaya koyduğu çip geri gelmez (masa tam açılırken kalktıysa gelir, yerine çipi yeten bir lobi botu oturur)
          const iade = sayim && !m.ozel && m.bahis > 0 ? +m.bahis : 0;
          let botAd = (m.isim[k] || 'Oyuncu') + ' (Bot)';
          if (iade && m.koltuk.some((x: string | null, j: number) => x && j !== k)) {
            const { data: sec } = await db.rpc('bot_bul', { salon_: m.salon, haric: m.isim.filter(Boolean), bahis_: m.bahis });
            if (typeof sec === 'string' && sec) botAd = sec;
          }
          const v = g.durum._v;
          const out = run(g.durum, () => {
            const G: any = M.getG(), P = G.players[k];
            if (G.turn === k && G.phase !== 'over') {
              M.setMe(k);
              if (P.pend || (P.sideTile && !P.sideUsed)) M.hRegather();
              if (P.sideTile && !P.sideUsed) M.hReturnSide();
            }
            if (P.human) { P.hand = (P.slots || []).filter(Boolean); P.slots = null; }
            P.human = false; P.bot = true; P.name = botAd;
            G.cfg.humans = (G.cfg.humans || [true, true, true, true]).slice(); G.cfg.humans[k] = false;
            G.cfg.names = (G.cfg.names || []).slice(); G.cfg.names[k] = botAd;
            G._hazir = (G._hazir || []).filter((x: number) => x !== k);
          });
          const koltuk = m.koltuk.slice(), isim = m.isim.slice(); koltuk[k] = null; isim[k] = botAd;
          if (!(await kaydet({ ...m, koltuk, isim }, v, out.state, out.G, out.ev, {}, sayim ? Math.max(0, +g.durum._basla - Date.now()) : 0))) return no('Masa az önce değişti, tekrar dene.');
          const cipim = iade ? await cipGeri(uid, iade, m.id) : null;   // kayıt sürüm numarasıyla kilitli: aynı kalkış iki kez yazılamaz, bahis bir kez geri verilir
          if (koltuk.every((x: string | null) => !x)) await db.from('masalar').update({ koltuk, isim, durum: 'bitti', son_tarih: null }).eq('id', m.id);
          else await db.from('masalar').update({ koltuk, isim }).eq('id', m.id);
          return ok({ bot: true, ...(cipim !== null ? { iade, cip: cipim } : {}) });
        }
        // koltuklar bu an doldu, oyun başlatılıyor (bahisler ortaya konuyor): bitince yeniden sorulsun ki çip ortada kalmasın
        if (m.isim.every(Boolean) && (Date.now() - Date.parse(m.guncelleme) < 4000 || (m.son_tarih && Date.now() < Date.parse(m.son_tarih) - 500))) return no('Masa az önce doldu, tekrar dene.');
        const koltuk = m.koltuk.slice(), isim = m.isim.slice(); koltuk[k] = null; isim[k] = null;
        // sürüm kilidi: okuduktan sonra biri oturduysa ya da oyun başladıysa eski halin üstüne yazılmaz (oturan koltuğunu, başlayan bahsini kaybediyordu)
        const kapat = (m.ozel && m.kurucu === uid) || koltuk.every((x: string | null) => !x);   // kahvehaneyi kuran kalkarsa ya da kimse kalmazsa masa kapanır
        const { data: up } = kapat ? await db.from('masalar').delete().eq('id', m.id).eq('surum', m.surum).eq('durum', 'bekliyor').select('id')
          : await db.from('masalar').update({ koltuk, isim, surum: m.surum + 1, son_tarih: m.ozel ? null : await botSuresi(koltuk, isim) }).eq('id', m.id).eq('surum', m.surum).eq('durum', 'bekliyor').select('id');
        if (!up || !up.length) { if ((b._n = (b._n | 0) + 1) < 4) { await new Promise(r => setTimeout(r, 60 * b._n)); continue; } return no('Masa az önce değişti, tekrar dene.'); }
        if (m.ozel && m.kurucu === uid) { await db.from('davetler').update({ kapali: true }).eq('masa', m.id); return ok({ kapandi: true }); }
        return ok({});
      }
      case 'hamle': {
        if (!HAMLELER.has(b.ad)) return no('Geçersiz hamle.');
        const { m, g } = await (onOku || masaOku(+b.masa)); if (!m || !g) return no('Masa bulunamadı.');
        const seat = m.koltuk.indexOf(uid); if (seat < 0) return no('Bu masada değilsin.');
        if (m.durum !== 'oynaniyor') return no('Oyun sürmüyor.');
        const v = g.durum._v;
        const k0 = [g.durum.handNo, g.durum.turnNo, g.durum.clk || 0, g.durum.phase === 'over' ? 1 : 0, g.durum.finished ? 1 : 0].join(':');
        const out = run(g.durum, () => {
          M.setMe(seat);
          const G: any = M.getG(), P = G.players[seat];
          // ıstaka dizilişi telefondan gelir (aynı taşlar olmak şartıyla)
          if (Array.isArray(b.raf) && b.raf.length === P.slots.length) {
            const byId = new Map(P.slots.filter(Boolean).map((t: any) => [t.id, t]));
            const ids = b.raf.filter((x: unknown) => x !== null);
            if (ids.length === byId.size && ids.every((id: number) => byId.has(id)) && new Set(ids).size === ids.length) P.slots = b.raf.map((id: number | null) => id === null ? null : byId.get(id));
          }
          if (b.ad === 'announceGost') return M.announceGost(seat);
          return (M as any)[b.ad](...(Array.isArray(b.args) ? b.args : []));
        });
        if (!(await kaydet(m, v, { ...out.state, _prevKey: k0 }, out.G, out.ev))) return no('Masa az önce değişti, tekrar dene.');
        const r: any = out.r || {};
        if (out.G.finished) await bitir(m, out.G, out.ever!);
        return ok({ r: { ok: r.ok !== false, msg: r.msg || '', kind: r.kind }, tile: r.tile ? r.tile.id : undefined, gorunum: M.viewFor(out.G, seat), surum: v + 1 });
      }
      case 'hazir': {   // el sonu: herkes "Sonraki El" dediyse yeni el hemen başlar
        const { m, g } = await masaOku(+b.masa); if (!m || !g || m.durum !== 'oynaniyor') return ok({});
        const seat = m.koltuk.indexOf(uid); if (seat < 0) return no('Bu masada değilsin.');
        if (g.durum.phase !== 'over' || g.durum.finished) return ok({});
        const v = g.durum._v;
        const k0 = [g.durum.handNo, g.durum.turnNo, g.durum.clk || 0, g.durum.phase === 'over' ? 1 : 0, g.durum.finished ? 1 : 0].join(':');
        const out = run(g.durum, () => {
          const G: any = M.getG();
          G._hazir = Array.from(new Set([...(G._hazir || []), seat, ...G.players.filter((p: any) => p.bot).map((p: any) => p.i)]));
          if (G._hazir.length >= 4) { G._hazir = []; M.nextHand(); }
        });
        await kaydet(m, v, { ...out.state, _prevKey: k0 }, out.G, out.ev);
        return ok({});
      }
      case 'kurtar': {   // hesap kurtarma: tek kullanımlık kodla eski (misafir) hesaba şifre verilir, telefon o hesapla girer
        const kod = String(b.kod || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (kod.length < 6) return no('Kod hatalı.');
        const { data: r } = await db.from('hesap_kurtarma').select('*').eq('kod', kod).maybeSingle();
        if (!r || r.kullanildi || Date.now() - Date.parse(r.olusma) > 3 * 86400000) return no('Kod geçersiz ya da süresi dolmuş.');
        const email = r.uid + '@kurtarma.kahveokey.app', sifre = crypto.randomUUID() + crypto.randomUUID();
        const { error } = await db.auth.admin.updateUserById(r.uid, { email, password: sifre, email_confirm: true });
        if (error) return no('Hesap kurtarılamadı: ' + error.message);
        await db.from('hesap_kurtarma').update({ kullanildi: new Date().toISOString() }).eq('kod', kod);
        return ok({ email, sifre });
      }
      case 'misafir_anahtar': {   // misafire dönüş anahtarı ver (telefon bir kez ister, saklar)
        const { data: k } = await db.auth.admin.getUserById(uid);
        if (!k?.user) return no('Hesap yok.');
        if (gercekEposta(k.user.email)) return ok({ gerek: false });
        const a = new Uint8Array(32); crypto.getRandomValues(a);
        const anahtar = Array.from(a).map(n => n.toString(16).padStart(2, '0')).join('');
        const { error } = await db.from('misafir_anahtar').insert({ ozet: await ozetle(anahtar), uid });
        if (error) return no('Anahtar verilemedi.');
        const { data: eski } = await db.from('misafir_anahtar').select('ozet').eq('uid', uid).order('olusma', { ascending: false }).range(5, 100);   // son 5 anahtar geçerli kalır
        if (eski && eski.length) await db.from('misafir_anahtar').delete().in('ozet', eski.map((x: any) => x.ozet));
        return ok({ gerek: true, anahtar });
      }
      case 'misafir_don': {   // oturum anahtarı reddedilen misafir kendi hesabına döner (çağıran: bu iş için açılmış geçici oturum)
        const hedef = String(b.uid || ''), anahtar = String(b.anahtar || '');
        const { data: r, error: h } = /^[0-9a-f]{64}$/.test(anahtar) ? await db.from('misafir_anahtar').select('uid').eq('ozet', await ozetle(anahtar)).maybeSingle() : { data: null, error: null } as any;
        if (h) return no('Bağlantı sorunu, tekrar dene.', 503);
        if (!r || r.uid !== hedef || r.uid === uid) { await geciciSil(uid); return ok({ don: false }); }
        const { data: k } = await db.auth.admin.getUserById(hedef);
        if (!k?.user || gercekEposta(k.user.email)) { await geciciSil(uid); return ok({ don: false, eposta: !!k?.user }); }
        const email = k.user.email || hedef + '@kurtarma.kahveokey.app', sifre = crypto.randomUUID() + crypto.randomUUID();
        const { error } = await db.auth.admin.updateUserById(hedef, { email, password: sifre, email_confirm: true });
        if (error) return no('Bağlantı sorunu, tekrar dene.', 503);
        await geciciSil(uid);
        return ok({ don: true, email, sifre });
      }
      case 'eposta_bagla': {   // sadece ONAYLI e-postanın şifresini değiştirir (yeni e-posta kodla bağlanır: eposta_kod_iste + eposta_onay_bagla)
        const email = String(b.email || '').trim().toLowerCase(), sifre = String(b.sifre || '');
        if (sifre.length < 6) return no('Şifre en az 6 karakter olmalı.');
        const { data: once } = await db.from('hesap_eposta').select('email, dogrulandi').eq('uid', uid).maybeSingle();
        if (!once || !once.dogrulandi || once.email.toLowerCase() !== email) return no('Önce e-postana gelen kodla onaylaman gerekiyor.');
        const { error } = await db.auth.admin.updateUserById(uid, { password: sifre });
        if (error) return no('Şifre değişmedi: ' + error.message);
        return ok({ dogrulandi: true, msg: 'Şifren değişti.' });
      }
      case 'eposta_kod_iste': {   // yeni e-posta bağlamadan önce kontrol: başka bir ONAYLI hesapta mı
        const email = String(b.email || '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith('.kahveokey.app')) return no('Geçerli bir e-posta yaz.');
        const { data: sahip } = await db.from('hesap_eposta').select('uid, dogrulandi').ilike('email', email).maybeSingle();
        if (sahip && sahip.dogrulandi && sahip.uid !== uid) return no('Bu e-posta başka bir hesaba bağlı.');
        if (kodSinir(uid)) return no('Çok sık kod istendi. Bir saat sonra tekrar dene.');
        await kodaHazirla(email);
        return ok({});
      }
      case 'eposta_onay_bagla': {   // telefon e-postaya gelen kodu doğruladı (çağıran = o e-postanın oturumu); e-postayı asıl hesaba taşı
        const { data: asil } = await db.auth.getUser(String(b.orijinal || ''));
        const hedef = asil?.user?.id;
        if (!hedef) return no('Hesabın doğrulanamadı, tekrar dene.');
        const { data: t } = await db.auth.admin.getUserById(uid);
        const email = (t?.user?.email || '').toLowerCase();
        if (!email || email.endsWith('.kahveokey.app')) return no('E-posta doğrulanamadı.');
        if (uid !== hedef) {
          const { data: tk } = await db.from('hesap_eposta').select('dogrulandi').eq('uid', uid).maybeSingle();
          if (tk && tk.dogrulandi) return no('Bu e-posta başka bir hesaba bağlı.');
          // kod için açılan geçici hesap (ya da onaysız eski hesap): e-postayı ondan al
          const { data: oy } = await db.from('oyuncular').select('oyun').eq('id', uid).maybeSingle();
          const gecici = !oy || !oy.oyun;
          if (gecici) await db.auth.admin.deleteUser(uid);
          else { await db.auth.admin.updateUserById(uid, { email: uid + '@kurtarma.kahveokey.app', email_confirm: true }); await db.from('hesap_eposta').delete().eq('uid', uid); }
        }
        const { error } = await db.auth.admin.updateUserById(hedef, { email, email_confirm: true });   // şifre yok: girişler e-postaya gelen kodla
        if (error) return no('Bağlanamadı: ' + error.message);
        await db.from('hesap_eposta').upsert({ uid: hedef, email, dogrulandi: true, guncelleme: new Date().toISOString() });
        await db.from('misafir_anahtar').delete().eq('uid', hedef);   // artık e-postayla girilir
        return ok({ email, msg: 'Hesabın bu e-postaya bağlandı ve onaylandı.' + await koruma(hedef) });
      }
      case 'eposta_onay': {   // telefon e-postaya gelen kodla girdi (Supabase kodu doğruladı): e-posta onaylı sayılır
        const { data: kul } = await db.auth.admin.getUserById(uid);
        const email = kul?.user?.email;
        if (!email) return no('E-posta yok.');
        if (!koduGirdi(req)) return no('E-postana gelen kodla girmen gerekiyor.');   // yalnız e-postaya gelen kodla açılmış oturum onay sayılır
        await db.from('hesap_eposta').upsert({ uid, email: email.toLowerCase(), dogrulandi: true, guncelleme: new Date().toISOString() });
        return ok({ msg: 'E-postan onaylandı.' });
      }
      case 'apple_iptal_var': {   // silmeden önce telefon Apple kodu istesin mi (Apple'a bağlı hesap ve anahtar varsa)
        const { data: x } = await db.from('hesap_baglanti').select('uid').eq('tur', 'apple').eq('uid', uid).limit(1);
        return ok({ gerek: !!(APPLE_KID && APPLE_P8 && x && x.length) });
      }
      case 'hesap_sil': {   // oyuncu hesabını ve bütün verisini kalıcı siler (App Store kuralı: uygulama içinden silinebilmeli)
        if (b.onay !== 'SİL') return no('Onay yazısı hatalı.');
        if (b.apple_kod) { try { await appleIptal(String(b.apple_kod)); } catch (e) { console.error('apple iptal', (e as Error).message); } }   // olmazsa da hesap silinir
        try { await db.storage.from('profil').remove([uid + '/foto.jpg']); } catch (e) { console.error('fotoğraf silme', (e as Error).message); }   // profil fotoğrafı da silinir
        const { error } = await db.auth.admin.deleteUser(uid);
        if (error) return no('Hesap silinemedi: ' + error.message);
        return ok({ msg: 'Hesabın silindi.' });
      }
      case 'apple_bagla':      // Apple hesabını şu anki oyuncuya bağla
      case 'apple_giris': {    // Apple ile gir: bağlı oyuncu varsa onun hesabına, yoksa şu anki hesaba bağlanır
        const sub = await appleDogrula(String(b.token || ''));
        if (!sub) return no('Apple girişi doğrulanamadı.');
        const { data: var_ } = await db.from('hesap_baglanti').select('uid').eq('tur', 'apple').eq('anahtar', sub).maybeSingle();
        if (var_ && var_.uid !== uid) {
          if (b.a === 'apple_bagla') return no('Bu Apple hesabı başka bir oyuncuya bağlı.');
          // başka hesaba giriş: o hesaba yeni şifre ver, telefon onunla girsin
          const { data: kul } = await db.auth.admin.getUserById(var_.uid);
          const email = kul?.user?.email || (var_.uid + '@apple.kahveokey.app'), sifre = crypto.randomUUID() + crypto.randomUUID();
          const { error } = await db.auth.admin.updateUserById(var_.uid, { email, password: sifre, email_confirm: true });
          if (error) return no('Giriş yapılamadı: ' + error.message);
          return ok({ email, sifre, gecis: true });
        }
        if (!var_) {
          const { data: zaten } = await db.from('hesap_baglanti').select('anahtar').eq('tur', 'apple').eq('uid', uid).maybeSingle();
          if (zaten && b.a === 'apple_bagla') return no('Bu hesap zaten başka bir Apple hesabına bağlı.');
          if (!zaten) { await db.from('hesap_baglanti').insert({ tur: 'apple', anahtar: sub, uid }); return ok({ msg: 'Hesabın Apple hesabına bağlandı.' + await koruma(uid) }); }
        }
        return ok({ msg: 'Hesabın Apple hesabına bağlandı.' });
      }
      case 'sure': { await sureIsle(+b.masa); return ok({}); }
      case 'sohbet': {   // masa sohbeti (canlı sunucu kapalıysa yedek yol): satır herkese olay olarak gider
        const metin = M.kufurTemizle(String(b.metin || '').replace(/\s+/g, ' ').trim().slice(0, 80)); if (!metin) return no('Mesaj boş.');   // küfür yıldızlanır
        const { m, g } = await masaOku(+b.masa); if (!m || !g || m.durum !== 'oynaniyor') return no('Oyun sürmüyor.');
        const from = m.koltuk.indexOf(uid); if (from < 0) return no('Bu masada değilsin.');
        const v = g.durum._v;
        const k0 = [g.durum.handNo, g.durum.turnNo, g.durum.clk || 0, g.durum.phase === 'over' ? 1 : 0, g.durum.finished ? 1 : 0].join(':');
        const out = run(g.durum, () => {});
        out.ev.push({ t: 'sohbet', args: [{ i: from, t: metin }] });
        if (!(await kaydet(m, v, { ...out.state, _prevKey: k0 }, out.G, out.ev))) return no('Gönderilemedi, tekrar dene.');
        return ok({});
      }
      case 'hediye_gonder': {   // masadaki birine hediye: çip gönderenden düşer, hediye bu oyun boyunca görünür
        const it = (M.HEDIYELER as any)[b.ad]; if (!it) return no('Hediye bulunamadı.');
        const { m, g } = await masaOku(+b.masa); if (!m || !g || m.durum !== 'oynaniyor') return no('Oyun sürmüyor.');
        const from = m.koltuk.indexOf(uid), to = +b.kime; if (from < 0 || !(to >= 0 && to < 4)) return no('Bu masada değilsin.');
        const engel = M.hediyeEngel((g.durum._hediye || {})[to], it); if (engel) return no(engel);
        if (it.perm) {   // günlük (24 saat) ve kalıcı: çip ve hediye veritabanında tek işlem, sonraki oyunlarda da görünür
          const kisi = m.koltuk[to], { data: r } = await db.rpc('hediye_tak', { p_kimden: uid, p_kime: kisi || null, p_bot: kisi ? null : m.isim[to], p_ad: b.ad, p_fiyat: it.p, p_kalici: !!it.forever });
          if (!r || !r.ok) return no((r && r.msg) || 'Hediye gönderilemedi, tekrar dene.');
        } else { try { await cip(uid, -it.p); } catch { return no('Bu hediye için yeterli çipin yok.'); } }
        const h = { ad: b.ad, p: it.p, from, ...(it.perm ? { tur: it.forever ? 'kalici' : 'gun' } : {}) };
        const v = g.durum._v;
        const k0 = [g.durum.handNo, g.durum.turnNo, g.durum.clk || 0, g.durum.phase === 'over' ? 1 : 0, g.durum.finished ? 1 : 0].join(':');
        const out = run(g.durum, () => { const G: any = M.getG(); G._hediye = { ...(G._hediye || {}), [to]: h }; });
        out.ev.push({ t: 'gift', args: [{ from, to, ad: b.ad }] });
        if (!(await kaydet(m, v, { ...out.state, _prevKey: k0 }, out.G, out.ev))) {
          if (it.perm) return ok({ cip: (await oyuncu(uid))?.cip });   // hediye hesaba işlendi, sonraki oyunda görünür
          await cip(uid, it.p); return no('Masa az önce değişti, tekrar dene.');
        }
        await db.rpc('gorev_isle', { p_oyuncu: uid, p_artis: { gift_sent: 1 } });
        return ok({ cip: (await oyuncu(uid))?.cip });
      }
      default: return no('Bilinmeyen istek.');
    }
  } catch (e) {
    return no('Sunucu hatası: ' + (e as Error).message, 500);
  }
});
