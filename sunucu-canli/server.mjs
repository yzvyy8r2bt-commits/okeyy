// Kahve Usulü 101 Okey — gerçek zamanlı oyun sunucusu (Render, Frankfurt)
// Oyun sürerken masalar bu sunucunun hafızasında durur; telefonlar sürekli açık bir bağlantıyla (WebSocket) bağlanır.
// Hamle gelir gelmez işlenir ve masadaki herkese hemen gönderilir; veritabanına kayıt arkadan yapılır.
// Masa açma, oturma, giriş gibi işler Supabase'deki eski sunucuda kalır. Bu sunucu kapalıysa telefonlar eski yola döner.
import http from 'node:http';
import crypto from 'node:crypto';
import * as M from './motor.mjs';
import { wsUpgrade } from './ws.mjs';

const SB = (process.env.SUPABASE_URL || 'https://auldmowasprpkdlbnhnj.supabase.co').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const PORT = +(process.env.PORT || 10000);
if (!KEY) console.error('UYARI: SUPABASE_SERVICE_ROLE_KEY tanımlı değil');

M.setRng(() => crypto.randomInt(0, 2 ** 32) / 2 ** 32);   // güvenli rastgele
globalThis.BOT_BUTCE = 400;   // bot ileri bakış hesabı en fazla ~0,4 sn (diğer masaları bekletmesin)
const HAMLELER = new Set(['hDraw', 'hOpen', 'hProcess', 'hSwap', 'hProcessPairs', 'hProcessAll', 'hLay', 'hRegather', 'hReturnSide', 'hDiscard', 'announceGost']);

// ---------- Supabase (REST, servis anahtarı) ----------
const BAS = () => { const h = { apikey: KEY, 'Content-Type': 'application/json' }; if (KEY.startsWith('eyJ')) h.Authorization = 'Bearer ' + KEY; return h; };
async function rest(method, path, body, prefer) {
  const h = BAS(); if (prefer) h.Prefer = prefer;
  const r = await fetch(SB + '/rest/v1/' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const txt = await r.text();
  let j = null; try { j = txt ? JSON.parse(txt) : null; } catch { j = null; }
  if (!r.ok) throw new Error((j && (j.message || j.msg)) || ('HTTP ' + r.status));
  return j;
}
const rpc = (ad, body) => rest('POST', 'rpc/' + ad, body);
async function masaOku(id) {
  const [m, g] = await Promise.all([rest('GET', 'masalar?select=*&id=eq.' + id), rest('GET', 'masa_gizli?select=*&masa=eq.' + id)]);
  return { m: m && m[0], g: g && g[0] };
}
async function oyuncu(uid) { const r = await rest('GET', 'oyuncular?select=*&id=eq.' + uid); return r && r[0]; }
async function cip(kim, miktar) { return await rpc('cip_degistir', { kim, miktar }); }

const SAY = { acik: 0, giris: 0, girisHata: 0, izle: 0, izleHata: 0, sonHata: '' };   // sağlık sayfası için basit sayaçlar
// kullanıcı kimliği (telefonun oturum anahtarından)
const kimlikler = new Map();
async function kimlik(tok) {
  if (!tok) { SAY.girisHata++; SAY.sonHata = 'giris jetonsuz'; return null; }
  const c = kimlikler.get(tok); if (c && c.t > Date.now()) return c.uid;
  const r = await fetch(SB + '/auth/v1/user', { headers: { apikey: KEY, Authorization: 'Bearer ' + tok } });
  if (!r.ok) { SAY.girisHata++; SAY.sonHata = 'giris HTTP ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 80); return null; }
  const j = await r.json().catch(() => null), uid = j && j.id;
  if (uid) kimlikler.set(tok, { uid, t: Date.now() + 10 * 60e3 });
  return uid || null;
}
const BAGLAR = new Set();   // açık bağlantılar

// ---------- motoru bir masa durumunda çalıştır (Supabase sunucusundakiyle aynı) ----------
function hazirla(ev) {
  const H = M.H;
  for (const t of ['toast', 'banner', 'sfx', 'ev']) H[t] = (...args) => { ev.push({ t, args }); };
  for (const t of ['render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd']) H[t] = () => {};
  H.handEnd = (rec, last) => { ev.push({ t: 'handEnd', args: [last] }); };
}
function run(state, fn) {
  const ev = []; hazirla(ev);
  M.H.wait = () => new Promise(() => {});
  if (state) M.importState(JSON.stringify(state));   // kopya üstünde: eski hal bozulmasın (bot tepkileri eskiyle yeniyi karşılaştırır)
  const r = fn();
  const G0 = M.getG();
  if (G0 && G0.phase === 'over' && !G0.finished && G0.hands.length >= G0.cfg.hands) M.nextHand();
  return { r, G: M.getG(), state: JSON.parse(M.exportState()), ev };
}
// İNSAN GİBİ BOT: sunucu botun turunu tek seferde değil ADIM ADIM oynatır: önce taş çeker (kaydedilir, ekranda görünür),
// sonra düşünür; el açma / işleme ayrı adım, en son taşı atar. Her adım arasında rastgele, insana benzer bekleme olur.
// Adım: botTurn çalışır; bir değişiklik olduktan sonraki ilk beklemede donar (o hal kaydedilir). Sonraki adım kaldığı yerden devam eder.
// ÖNEMLİ: motorun tek bir "açık masa"sı vardır. Bot oynarken araya başka masanın işi GİRMEMELİ, yoksa iki masa birbirine karışır.
// Bu yüzden beklemeler sadece mikro görevle (await null) yapılır; sonunda masa hâlâ aynı mı diye bakılır, değilse kayıtlı halden baştan oynanır.
// takildi: bot hata verdi ya da hiç ilerleyemedi. kukla: takılan botun yerine en basit hamle (çek, en küçük işlek olmayan taşı at) → masa asla donmaz
async function botOyna(state, dene = 0, kukla = false) {
  const ev = []; hazirla(ev);
  M.importState(JSON.stringify(state));
  const G = M.getG(), i = G.turn, P = G.players[i], sp = G.cfg.speed, kukla0 = P.kukla;
  G.cfg.speed = 'fast'; if (kukla) P.kukla = true;
  const elSay = () => M.handOf(P).length;
  const imza = () => [G.phase, G.turn, elSay(), G.table.length, G.table.reduce((a, m) => a + m.items.length, 0), P.opened ? 1 : 0, G.deck.length, G.hands.length, P.sideUsed ? 1 : 0, P.calOkey || 0, P._sira ? P._sira.q.length : 0].join(':');
  const s0 = imza(), faz0 = G.phase, el0 = elSay();
  let dondu = false, bitti = false, hata = null, islek = 0;
  M.H.wait = (ms, ne) => {
    if (M.getG() !== G) return new Promise(() => {});
    if (imza() !== s0) { dondu = true; islek = ne === 'islek' ? ms : 0; return new Promise(() => {}); }
    return Promise.resolve();
  };
  M.botTurn(i).then(() => { bitti = true; }, e => { bitti = true; hata = e; });
  for (let k = 0; k < 5000 && !bitti && !dondu; k++) await null;   // setImmediate YOK: araya başka masa giriyordu
  M.H.wait = () => new Promise(() => {});
  if (M.getG() !== G || (!bitti && !dondu)) {   // emniyet: masa değişmiş ya da adım tamamlanmamış → kayıtlı halden yeniden
    if (dene < 5) return botOyna(state, dene + 1, kukla);
    throw new Error('bot adımı karıştı');
  }
  if (hata) console.error('bot hatası', P.name, hata.message);
  const takildi = !!hata || (bitti && imza() === s0);
  if (kukla && !kukla0) delete P.kukla;
  const G1 = M.getG(); G1.cfg.speed = sp;
  if (G1 && G1.phase === 'over' && !G1.finished && G1.hands.length >= G1.cfg.hands) M.nextHand();
  const G2 = M.getG();
  if (dondu && G2 === G) {   // tur sürüyor: bir sonraki adıma kadar insan gibi bekle
    G2._botEl = G2.handNo;   // aşağıdaki süre bu elin (yeni ele geçince eskisi kullanılmaz)
    const tm = tempo(P.name);
    if (hizliBot(P)) G2._botMs = islek ? HIZLI.islek : faz0 === 'draw' ? HIZLI.at : HIZLI.ac;
    else if (islek) G2._botMs = islek;   // işlekler tek tek: aralarında tam 1,5 sn
    else if (faz0 === 'draw') G2._botMs = Math.round(tm * (Math.random() < 0.12 ? 7000 + Math.random() * 5000 : 1500 + Math.random() * 3500));   // çekti, düşünüyor
    // elini açtı: çoğu zaman 2 sn sonra devam eder (işleği varsa işler, yoksa taşını atar); dörtte birinde insan gibi taş başına 0,7–1,5 sn bekler
    else G2._botMs = Math.random() < 0.25 ? Math.round(tm * Math.max(1, el0 - elSay()) * (700 + Math.random() * 800)) : ACINCA_MS;
  }
  return { G: G2, state: JSON.parse(M.exportState()), ev, takildi };
}
// her botun kendi temposu (adından): 0,6 hızlı … 1,5 ağır
function tempo(ad) { let h = 7; for (const ch of String(ad || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 0.6 + (h % 1000) / 1000 * 0.9; }
// Kendi Kahvehanen'deki Bot1, Bot2, Bot3: insan gibi beklemez, yazmaz, hediye atmaz; aynı PRO akılla, ekranda görülecek kadar arayla hızlı oynar
const HIZLI_AD = /^Bot[1-4]$/, hizliBot = P => !!P && !!P.bot && HIZLI_AD.test(P.name || '');
const HIZLI = { cek: 500, at: 650, ac: 1000, islek: 700 };   // ms: taş çekmeden, atmadan, elini açtıktan sonra, işlekler arası
const botSira = G => G && !G.finished && G.phase !== 'over' && G.players[G.turn] && G.players[G.turn].bot;
const ACINCA_MS = 2000;
const BOT_SN = 2200;   // bot hamlesi arası (ekranda görünsün diye kısa bekleme)
function sonTarih(G) {
  if (!G || G.finished) return null;
  if (botSira(G)) {   // bot: tur başında 1–3 sn sonra taş çeker; tur içinde adımlar arası bekleme botOyna'da hesaplanır
    const P = G.players[G.turn];
    // taşlar yeni dağıtıldı, 22 taşla bot başlıyor: insan gibi önce taşlarına bakar, 3–4 sn sonra atar (kahvehanedeki Bot1-2-3 hariç)
    if (G.turnNo === 1 && G.phase === 'discard' && G._botEl !== G.handNo && !hizliBot(P)) return new Date(Date.now() + 3000 + Math.random() * 1000).toISOString();
    const ms = G.phase === 'draw' ? hizliBot(P) ? HIZLI.cek : Math.round(tempo(P.name) * (1000 + Math.random() * 2000)) : (G._botMs || BOT_SN);
    return new Date(Date.now() + ms).toISOString();
  }
  const sec = G.phase === 'over' ? M.HAND_GAP_SEC : M.sureSn(M.TURN_SEC);
  return new Date(Date.now() + sec * 1000).toISOString();
}
const anahtar = x => x ? [x.handNo, x.turnNo, x.clk || 0, x.phase === 'over' ? 1 : 0, x.finished ? 1 : 0].join(':') : '';

// süre dolunca: motor en küçük işlek olmayan taşı atar; 4. kez dolan oyuncu masadan atılır (M.otoHamle → { atildi, ad })

// Yedek yoldan masadan kalkan: oyun hali yazılmış ama koltuk satırı bir an sonra yazılacak olabilir. Yerine bot oynayan koltuk boş sayılır
// (eskiden kalkan oyuncu hafızada oturuyor görünüp oyun sonunda pay alabilirdi).
function koltukEsle(m, d) {
  if (!m || !d || !Array.isArray(d.players) || !d.players.some((P, k) => P && P.bot && m.koltuk[k])) return m;
  const bot = k => d.players[k] && d.players[k].bot && m.koltuk[k];
  return { ...m, koltuk: m.koltuk.map((x, k) => (bot(k) ? null : x)), isim: m.isim.map((x, k) => (bot(k) ? d.players[k].name : x)) };
}

// ---------- hafızadaki masalar ----------
// masa: { id, m (masalar satırı), d (gizli durum), izleyen: Map<koltuk, Set<baglanti>>, kuyruk, zaman, kayit,
//         nesil (hafızadaki dal numarası), bekleyen: kaydı kesinleşmemiş işler [{ surum, tekrar }],
//         zincir: bizim yazdığımız kayıtların damgaları (damga → sürüm); veritabanındaki kayıt bunlardan değilse yedek yol yazmıştır }
const MASALAR = new Map();
function sira(t, fn) {   // aynı masadaki işler sırayla
  const p = t.kuyruk.then(fn, fn);
  t.kuyruk = p.catch(e => console.error('masa', t.id, e));
  return p;
}
async function masaAl(id) {
  let t = MASALAR.get(id);
  if (t) return t;
  const { m, g } = await masaOku(id);
  if (!m || !g || m.durum !== 'oynaniyor') return null;
  t = MASALAR.get(id); if (t) return t;   // bu arada başkası yükledi
  t = { id, m: koltukEsle(m, g.durum), d: g.durum, izleyen: new Map(), kuyruk: Promise.resolve(), zaman: null, kayit: Promise.resolve(), son: Date.now(), nesil: 0, bekleyen: [], taze: Date.now(), zincir: new Map([[g.durum._yz || null, +g.durum._v || 0]]) };
  MASALAR.set(id, t);
  zamanla(t);
  return t;
}
// ---------- iki yazan (canlı sunucu + yedek yol) aynı masayı bozmasın ----------
// Bir telefonun canlı bağlantısı o an koparsa hamlesi yedek yoldan (Supabase) doğrudan veritabanına yazılır.
// Buradaki hafıza bunu bilmezse eski hale göre cevap verir: "taş çektim, atarken önce taş çek dedi" hatası buydu.
async function dbSurum(id) {
  let r;
  try { r = await rest('GET', 'masa_gizli?select=v:durum->>_v,y:durum->>_yz&masa=eq.' + id); }   // yalnız iki küçük alan
  catch { r = (await rest('GET', 'masa_gizli?select=durum&masa=eq.' + id) || []).map(x => ({ v: x.durum._v, y: x.durum._yz })); }
  return r && r[0] ? { v: +r[0].v || 0, y: r[0].y || null } : null;
}
const bizimMi = (t, s) => t.zincir.get(s.y) === s.v;   // veritabanındaki kayıt bu sunucunun yazdığı bir kayıt mı
// durumu yaz: 'tamam' | 'baska' (yedek yol bizden önce yazmış) | 'yok'. Geçici hatada tekrar dener, hamle kaybolmaz.
async function durumYaz(t, eski, eskiYz, durum, dene = 5) {
  let son = null, v = eski, y = eskiYz; const id = t.id;
  for (let k = 0; k < dene; k++) {
    try {
      const up = await rest('PATCH', 'masa_gizli?select=masa&masa=eq.' + id + '&durum->>_v=eq.' + v + (y ? '&durum->>_yz=eq.' + y : ''), { durum }, 'return=representation');
      if (up && up.length) return 'tamam';
      const s = await dbSurum(id); if (!s) return 'yok';
      if (s.y === durum._yz) return 'tamam';                                  // yazılmış, yalnız cevabı kaybolmuş
      if (s.v < v && bizimMi(t, s) && k + 1 < dene) { v = s.v; y = s.y; continue; }   // önceki kaydımız hiç yazılamamış: son hali onun üstüne yaz
      return 'baska';
    } catch (e) { son = e; await new Promise(r => setTimeout(r, Math.min(3000, 200 * (k + 1)))); }
  }
  throw son || new Error('yazılamadı');
}
// Veritabanındaki hali al; kaydı kesinleşmemiş hamleleri onun üstüne yeniden oyna (masanın kuyruğunda çalışır)
async function uzlas(t) {
  let oku = null;
  for (let k = 0; !oku; k++) { try { oku = await masaOku(t.id); } catch (e) { if (k >= 3) throw e; await new Promise(r => setTimeout(r, 200 * (k + 1))); } }
  const { m, g } = oku, enb = t.d._v, enbEv = t.d._evno || 0;
  const yazili = g && bizimMi(t, { v: +g.durum._v || 0, y: g.durum._yz || null }) ? +g.durum._v : -1;   // bu numaraya kadar olan işlerimiz zaten kayıtlı
  const isler = t.bekleyen.filter(x => x.tekrar && x.surum > yazili);
  t.bekleyen = []; t.nesil++;
  if (!m || !g) { kapatMasa(t); return; }
  t.m = koltukEsle(m, g.durum); t.d = g.durum; t.taze = Date.now(); t.zincir = new Map([[t.d._yz || null, +t.d._v || 0]]);
  if (m.durum !== 'oynaniyor') { herkeseGonder(t); kapatMasa(t); return; }
  t.d._evno = Math.max(t.d._evno || 0, enbEv);                                // telefonlar bu numaraya kadar olanları çaldı
  let yapildi = false;
  for (const x of isler) {
    const y = x.tekrar(t.d); if (!y || (y.out.r && y.out.r.ok === false)) continue;
    uygula(t, y.out, y.extra, x.tekrar, enb + 1); yapildi = true;
  }
  if (yapildi) return;
  if (enb >= t.d._v) {                                                         // telefonlar daha büyük numara gördü: doğru hal yeni numarayla gitsin
    const k0 = anahtar(t.d), out = run(t.d, () => {});
    uygula(t, { ...out, state: { ...out.state, _prevKey: k0 } }, null, null, enb + 1);
  } else { herkeseGonder(t); zamanla(t); }
}
// Yedek yol araya girdiyse veritabanındaki hali al (telefon yeniden bağlanınca ve kural dışı görünen hamlede sorulur). Masanın kuyruğunda çağrılır.
async function tazele(t) {
  let s = null;
  try { s = await Promise.race([dbSurum(t.id), new Promise(r => setTimeout(() => r(null), 1500))]); } catch { return false; }
  if (!s || bizimMi(t, s)) return false;                                       // bizim yazdığımız kayıt: hafıza güncel
  console.warn('masa', t.id, 'yedek yoldan ilerlemiş', t.d._v, '→', s.v);
  await uzlas(t); return true;
}
function kapatMasa(t) { clearTimeout(t.zaman); MASALAR.delete(t.id); }

function bas(t) { return { olaylar: t.d._ev || [], olay_no: t.d._evno || 0, son_tarih: t.d._dl || null, durum: t.m.durum, sonuc: t.m.sonuc || null }; }
function gorunumGonder(t, k, conn) {
  try {
    M.importState(t.d);
    const msg = JSON.stringify({ t: 'v', z: Date.now(), masa: t.id, surum: t.d._v, gorunum: M.viewFor(M.getG(), k), head: bas(t) });
    if (conn) conn.send(msg); else for (const c of t.izleyen.get(k) || []) c.send(msg);
  } catch (e) { console.error('görünüm', e); }
}
function herkeseGonder(t) { for (const k of t.izleyen.keys()) gorunumGonder(t, k); }

// ---------- oyunu kapatan ya da interneti giden oyuncunun 2. süresi 30 sn (oyunun içinde olup süresi dolanınki 45 kalır) ----------
// Oyuncu ancak bu masaya canlı bağlanmış, sonra sesi kesilmişse "uzakta" sayılır; canlı bağlantıyı hiç kuramayan (yedek yoldan oynayan) sayılmaz.
// Bağlantı kapandıysa 10 sn, kapanmadan sustuysa 28 sn beklenir: telefon oyunda en geç 20 sn'de bir "ping" yollar, kısa kopmalar sayılmaz.
const KISALT = 15e3;
function uzakMi(t, k) {
  if (!t.gordu || !t.gordu.has(k)) return false;
  const set = t.izleyen.get(k), now = Date.now();
  if (!set || !set.size) return now - t.gordu.get(k) > 10e3;
  return [...set].every(c => now - c.canli > 28e3);
}
const ikinciMi = G => { const P = G && !G.finished && G.phase !== 'over' && G.players[G.turn]; return !!P && !P.bot && P.sureSay === 1; };
// Tur sürerken giderse süre kısalır (en az 3 sn kalır), geri gelirse 45 sn'ye tamamlanır
function ikinciSure(t) {
  const d = t.d; if (t.m.durum !== 'oynaniyor' || !d || !d._dl || !t.tam || t.tam.k !== anahtar(d) || !ikinciMi(d)) return;
  const tam = Date.parse(t.tam.dl), su = Date.parse(d._dl), now = Date.now(); if (su - now < 400) return;   // süre dolmak üzere: dokunma
  const uzak = uzakMi(t, d.turn), hedef = uzak ? (su < tam ? su : Math.min(tam, Math.max(tam - KISALT, now + 3000))) : tam;
  if (hedef === su) return;
  const dl = d._dl = new Date(hedef).toISOString(), v = d._v, ms = JSON.stringify({ t: 'h', masa: t.id, head: bas(t) });
  for (const set of t.izleyen.values()) for (const c of set) c.send(ms);
  zamanla(t);
  t.kayit = t.kayit.then(() => rest('PATCH', 'masalar?id=eq.' + t.id + '&surum=eq.' + v, { son_tarih: dl })).catch(e => console.error('süre kaydı', t.id, e.message));
}

// yeni durumu uygula: önce hafızaya + telefonlara (anında), sonra veritabanına (arkadan, sırayla)
// tekrar(durum) → { out, extra }: kayıt çakışırsa aynı işi yeni halin üstünde yeniden yapar
function uygula(t, out, extra, tekrar, enAz) {
  try { botTepki(t, t.d, out.G); } catch (e) { console.error('bot tepki', e.message); }
  const onceBitti = !!t.d.finished, eski = t.d._v, eskiYz = t.d._yz, surum = Math.max(eski + 1, enAz || 0), prevKey = out.state._prevKey; delete out.state._prevKey;
  let olaylar = (t.d._ev || []).slice(), no = t.d._evno || 0;
  for (const e of out.ev) olaylar.push({ no: ++no, ...e });
  olaylar = olaylar.slice(-40);
  let dl = prevKey && t.d._dl && prevKey === anahtar(out.G) ? t.d._dl : sonTarih(out.G);
  // telefonda büyük duyuru (1,5 sn) çıkarken süre durur: sıradakinin süresine her duyuru için 1,5 sn eklenir (en fazla 3)
  const duyuru = Math.min(3, out.ev.filter(e => e.t === 'banner').length);
  if (duyuru && dl && !(prevKey && prevKey === anahtar(out.G))) dl = new Date(Date.parse(dl) + duyuru * 1500).toISOString();
  const anh = anahtar(out.G);
  if (!t.tam || t.tam.k !== anh) { t.tam = { k: anh, dl }; if (dl && ikinciMi(out.G) && uzakMi(t, out.G.turn)) dl = new Date(Date.parse(dl) - KISALT).toISOString(); }
  t.d = { ...out.state, _v: surum, _yz: crypto.randomBytes(5).toString('hex'), _ev: olaylar, _evno: no, _dl: dl, _gs: M.gorevSay(out.state._gs, out.ev) };
  t.zincir.set(t.d._yz, surum); if (t.zincir.size > 60) t.zincir.delete(t.zincir.keys().next().value);
  t.son = Date.now();
  if (extra) Object.assign(t.m, extra);
  herkeseGonder(t);
  zamanla(t);
  const durum = t.d, m = { ...t.m }, G = out.G, bitti = !!G.finished && !onceBitti;   // çipler yalnız oyunun bittiği hamlede bir kez dağıtılır
  const views = [0, 1, 2, 3].filter(k => m.koltuk[k] && !(G.players[k] && G.players[k].bot)).map(k => ({ koltuk: k, oyuncu: m.koltuk[k], gorunum: M.viewFor(G, k) }));
  const head = { olaylar, olay_no: no, son_tarih: dl, ...(extra || {}) };
  const sonucG = bitti ? ozet(G, t.d._gs) : null;
  const nesil = t.nesil; t.bekleyen.push({ surum, tekrar });
  t.kayit = t.kayit.then(async () => {
    if (t.nesil !== nesil) return;                                             // bu dal bırakıldı (uzlas yeniden oynadı)
    const s = await durumYaz(t, eski, eskiYz, durum, bitti ? 20 : 5);         // oyun bittiyse çipler dağıtılacak: daha uzun dene
    if (t.nesil !== nesil) return;
    if (s !== 'tamam') { console.warn('masa', t.id, 'sürüm çakıştı', eski, '→', surum, s); sira(t, () => (t.nesil === nesil ? uzlas(t) : null)); return; }
    t.bekleyen = t.bekleyen.filter(x => x.surum > surum);
    try { await rpc('gorunum_yaz', { p_masa: t.id, p_surum: surum, p_views: views, p_head: head }); } catch (e) { console.error('görünüm kaydı', t.id, e.message); }   // yazılamazsa oyun sonu yine de işlensin
    if (yedekGerek(t)) haberVer(t.id, { surum, head: { ...head, durum: m.durum } });
    if (sonucG) await bitir(t, m, sonucG);
  }).catch(e => console.error('kayıt', t.id, e.message));
}
// Yedek haber (Supabase Realtime) aylık sayıyla sınırlı: masadaki bütün oyuncular canlı bağlıysa boşuna gönderilmez.
// Bağlı telefon 10 sn'de bir "ping" yollar; 14 sn sesi çıkmayan bağlı sayılmaz ve yedek haber yine gider (o telefon ayrıca 2 sn'de bir kendisi bakar).
function yedekGerek(t) {
  const now = Date.now(), P = (t.d && t.d.players) || [];
  return [0, 1, 2, 3].some(k => t.m.koltuk[k] && !(P[k] && P[k].bot) && ![...(t.izleyen.get(k) || [])].some(c => now - c.canli < 14e3));
}
async function haberVer(masa, payload) {
  try {
    await fetch(SB + '/realtime/v1/api/broadcast', { method: 'POST', headers: { ...BAS(), Authorization: 'Bearer ' + KEY }, body: JSON.stringify({ messages: [{ topic: 'masa-' + masa, event: 'surum', payload }] }) });
  } catch { /* yedek yollar var */ }
}
// Oyun bitti: çipler, DP, görevler ve masanın kapanması veritabanında TEK İŞLEM (oyun_bitir). İkinci kez çağrılsa da bir kez öder,
// bu yüzden hata olursa güvenle yeniden denenir. Sunucu tam bu sırada kapanırsa yarimKalanlar() açılışta tamamlar.
async function bitir(t, m, s) {
  const o = M.oyunSonu(m, s);
  for (let k = 0; ; k++) {
    try { await rpc('oyun_bitir', { p_masa: t.id, p_sonuc: o.sonuc, p_oyuncular: o.oyuncular, p_botlar: o.botlar }); break; }
    catch (e) { console.error('ödeme', t.id, k, e.message); if (k >= 7) return; await new Promise(r => setTimeout(r, Math.min(10000, 400 * 2 ** k))); }
  }
  t.m.durum = 'bitti'; t.m.sonuc = o.sonuc;
  const ms = JSON.stringify({ t: 'h', masa: t.id, head: bas(t) });
  for (const set of t.izleyen.values()) for (const c of set) c.send(ms);
  if (yedekGerek(t)) haberVer(t.id, { head: { durum: 'bitti', sonuc: o.sonuc } });
  clearTimeout(t.zaman);
  setTimeout(() => { if (MASALAR.get(t.id) === t) MASALAR.delete(t.id); }, 120e3);
}
// oyunun ödeme için gereken özeti (motor o an bu masadayken alınır)
const ozet = (G, gs) => ({ totals: G.totals.slice(), ever: M.everOpened(), g: { cfg: G.cfg, hands: G.hands, totals: G.totals.slice(), _gs: gs } });
// Bitmiş ama ödemesi yapılamamış masalar (sunucu tam o anda kapandıysa): açılışta ve dakikada bir bakılır
async function yarimKalanlar() {
  try {
    const r = await rest('GET', 'masalar?select=id&durum=eq.oynaniyor&son_tarih=is.null&guncelleme=lt.' + new Date(Date.now() - 100e3).toISOString() + '&limit=20');
    for (const { id } of r || []) {
      const t = MASALAR.get(id); if (t && !t.d.finished) continue;                // oyun sürüyor
      const { m, g } = await masaOku(id); if (!m || !g || m.durum !== 'oynaniyor' || !g.durum.finished) continue;
      M.importState(JSON.stringify(g.durum));
      const s = ozet(M.getG(), g.durum._gs);                                      // araya başka masa girmeden alınır
      console.warn('masa', id, 'bitmiş ama ödenmemiş: tamamlanıyor');
      const m1 = koltukEsle(m, g.durum);
      await bitir(t || { id, m: m1, d: g.durum, izleyen: new Map() }, m1, s);
    }
  } catch (e) { console.error('yarım kalan masalar', e.message); }
}

// ---------- MASA SOHBETİ ve İNSAN GİBİ BOTLAR ----------
// Sohbet satırı herkese olay olarak gider (oyun durumu değişmez, süre aynı kalır).
function sohbetYay(t, i, metin) {
  yap(t, d => { const out = run(d, () => {}); out.ev.push({ t: 'sohbet', args: [{ i, t: metin }] }); return out; });
}
// süreyi değiştirmeyen iş (sohbet, hediye, hazır): uygular; kayıt çakışırsa yeniden yapılabilir
function yap(t, fn) {
  const is = d => { const k0 = anahtar(d), out = fn(d); return { out: { ...out, state: { ...out.state, _prevKey: k0 } } }; };
  uygula(t, is(t.d).out, null, is);
}
const rastgele = a => a[Math.floor(Math.random() * a.length)];
// konuşan / hediye atan botlar (masadan kalkan oyuncunun yerine geçen "(Bot)" ve kahvehanenin Bot1-2-3'ü hariç)
const botKoltuk = t => [0, 1, 2, 3].filter(k => !t.m.koltuk[k] && t.m.isim[k] && !/\(Bot\)$/.test(t.m.isim[k]) && !HIZLI_AD.test(t.m.isim[k]));
const insanVar = t => t.m.koltuk.some(Boolean);
// Bot konuşması: az ve seyrek (en çok 6 satır/oyun, aralarda en az 25 sn); cevaplar daha serbest (8 sn)
function botKonus(t, kim, metin, gecikme, cevap) {
  if (!insanVar(t) || kim === undefined || kim === null) return;
  const sim = Date.now(); t.bs = t.bs || { son: 0, say: 0 };
  if (t.bs.say >= 6 || sim - t.bs.son < (cevap ? 8000 : 25000)) return;
  t.bs.son = sim + gecikme; t.bs.say++;
  setTimeout(() => sira(t, async () => {
    if (MASALAR.get(t.id) !== t || t.m.durum !== 'oynaniyor' || !botKoltuk(t).includes(kim)) return;
    sohbetYay(t, kim, metin);
  }), gecikme);
}
// Bot hediyesi: botun kendi çipinden düşer
function botHediye(t, from, to, ad, gecikme) {
  const it = M.HEDIYELER[ad]; if (!it || it.perm || !insanVar(t)) return;
  setTimeout(() => sira(t, async () => {
    if (MASALAR.get(t.id) !== t || t.m.durum !== 'oynaniyor' || !botKoltuk(t).includes(from)) return;
    const d = t.d, cur = (d._hediye || {})[to]; if (cur && it.p <= cur.p) return;
    yap(t, x => { const out = run(x, () => { const G = M.getG(); G._hediye = { ...(G._hediye || {}), [to]: { ad, p: it.p, from } }; }); out.ev.push({ t: 'gift', args: [{ from, to, ad }] }); return out; });
    rest('POST', 'rpc/bot_cip', { ad_: t.m.isim[from], fark: -it.p }).catch(() => {});
  }), gecikme);
}
// Botlar masada yalnız "Tebrikler" ve "Teşekkürler" yazar (başka hiçbir şey yazmaz, sorulana cevap vermez)
// Tebriğe sadece son eli kazanan bot teşekkür eder
function botCevap(t, metin) {
  if (!/tebrik|helal|eline sağlık/.test(metin.toLocaleLowerCase('tr')) || Math.random() > 0.6) return;
  const el = t.d.hands && t.d.hands[t.d.hands.length - 1], w = el ? el.winner : null;
  if (w === null || w === undefined || !botKoltuk(t).includes(w)) return;
  botKonus(t, w, 'Teşekkürler', 1800 + Math.random() * 3500, true);
}
// Oyundaki olaylara tepki: büyük cezada bazen hediye, el sonunda kazanana "Tebrikler"
function botTepki(t, eski, G) {
  if (!G || !eski || !eski.players || !insanVar(t)) return;
  const botlar = botKoltuk(t); if (!botlar.length) return;
  for (let k = 0; k < 4; k++) {   // büyük ceza (101 ve üstü)
    const a = (eski.players[k] && eski.players[k].penLog || []).length, yeni = (G.players[k] && G.players[k].penLog || []);
    for (const e of yeni.slice(a)) {
      if (!e || !(e.amt >= 101)) continue;
      if (botlar.includes(k)) continue;
      const digerleri = botlar.filter(x => x !== k);
      if (digerleri.length && Math.random() < 0.06) botHediye(t, rastgele(digerleri), k, rastgele(['Domates', 'Mendil', 'Terlik']), 3000 + Math.random() * 3000);
    }
  }
  if (eski.phase !== 'over' && G.phase === 'over' && G.hands && G.hands.length) {   // el bitti
    const rec = G.hands[G.hands.length - 1], w = rec ? rec.winner : null;
    if (w !== null && w !== undefined && w >= 0) {
      const digerleri = botlar.filter(x => x !== w), r = Math.random(); if (!digerleri.length) return;
      if (botlar.includes(w)) { if (r < 0.2) botKonus(t, rastgele(digerleri), 'Tebrikler', 2000 + Math.random() * 3000); }
      else if (r < 0.4) botKonus(t, rastgele(digerleri), 'Tebrikler', 2000 + Math.random() * 3000);
      else if (r < 0.52) botHediye(t, rastgele(digerleri), w, rastgele(['Çay', 'Türk Kahvesi', 'Simit', 'Lokum']), 2500 + Math.random() * 3000);
    }
  }
}

// süre / bot zamanlayıcısı
function zamanla(t) {
  clearTimeout(t.zaman);
  if (t.m.durum !== 'oynaniyor' || !t.d._dl || t.d.finished) return;
  const ms = Math.max(50, Date.parse(t.d._dl) - Date.now());
  t.zaman = setTimeout(() => sira(t, async () => {
    if (MASALAR.get(t.id) !== t || t.m.durum !== 'oynaniyor') return;
    if (!t.d._dl || Date.now() < Date.parse(t.d._dl) - 300) { zamanla(t); return; }
    if (!botSira(t.d) && Date.now() - t.taze > 3000 && await tazele(t)) return;   // oyuncu yedek yoldan oynamış olabilir: süresi dolmuş sanma
    if (MASALAR.get(t.id) !== t || t.m.durum !== 'oynaniyor') return;
    const once = anahtar(t.d), bot = botSira(t.d);
    let out = null;
    if (bot) {
      try { out = await botOyna(t.d, 0, (t.botTakil || 0) >= 2); } catch (e) { console.error('bot adımı', t.id, e.message); }
      t.botTakil = !out || out.takildi ? (t.botTakil || 0) + 1 : 0;
      if (!out) { clearTimeout(t.zaman); t.zaman = setTimeout(() => zamanla(t), 450); return; }   // aynı adım az sonra yeniden denenir
    } else out = run(t.d, () => M.otoHamle());
    if (process.env.OKEY_DEBUG) console.log('zaman', t.id, bot ? 'bot' : 'oto', once, '→', anahtar(out.G), 'ph', out.G.phase, 'turn', out.G.turn);
    const at = out.r && out.r.atildi !== undefined ? out.r : null;
    if (at) {   // 4 kez süresi dolan oyuncu masadan atıldı: koltuğu boşalır, yerine kukla bot oynar
      const k = at.atildi, koltuk = t.m.koltuk.slice(), isim = t.m.isim.slice(); koltuk[k] = null; isim[k] = at.ad;
      const hepsiBos = koltuk.every(x => !x);
      for (const c of t.izleyen.get(k) || []) { c.masa = null; }
      t.izleyen.delete(k);
      uygula(t, out, { koltuk, isim });
      t.kayit = t.kayit.then(() => rest('PATCH', 'masalar?id=eq.' + t.id, hepsiBos ? { koltuk, isim, durum: 'bitti', son_tarih: null } : { koltuk, isim })).catch(e => console.error('atildi', e.message));
      if (hepsiBos) { t.m.durum = 'bitti'; kapatMasa(t); }
      return;
    }
    uygula(t, out);
  }), ms);
}

// ---------- telefondan gelen işler ----------
// iki durum farklı mı (ıstaka dizilişi ve iç alanlar sayılmaz)
const izi = d => JSON.stringify(d, (k, v) => (k === '_prevKey' ? undefined : k === 'slots' && Array.isArray(v) ? v.filter(Boolean).map(x => x.id).sort((a, b) => a - b) : v));
const degisti = (a, b) => izi(a) !== izi(b);
async function isle(conn, o) {
  if (o.t === 'giris') { conn.uid = await kimlik(o.token); if (conn.uid) SAY.giris++; return { ok: !!conn.uid }; }
  if (!conn.uid) return { ok: false, msg: 'Giriş yapılmamış.' };
  const masa = +o.masa; if (!masa) return { ok: false, msg: 'Masa yok.' };
  const t = await masaAl(masa);
  if (!t) { if (o.t === 'izle') { SAY.izleHata++; SAY.sonHata = 'masa yok ' + masa; } return { ok: false, yok: true, msg: 'Oyun sürmüyor.' }; }
  const seat = t.m.koltuk.indexOf(conn.uid);
  if (o.t === 'izle') {
    if (seat < 0) { SAY.izleHata++; SAY.sonHata = 'koltuk yok ' + masa; return { ok: false, msg: 'Bu masada değilsin.' }; }
    SAY.izle++;
    if (conn.masa && conn.masa !== t) birak(conn);
    conn.masa = t; conn.koltuk = seat;
    if (!t.izleyen.has(seat)) t.izleyen.set(seat, new Set());
    t.izleyen.get(seat).add(conn); (t.gordu || (t.gordu = new Map())).set(seat, Date.now());
    if (Date.now() - t.taze > 400) await sira(t, () => tazele(t));   // bağlantısı kopukken yedek yoldan hamle yapmış olabilir
    if (conn.masa !== t || MASALAR.get(t.id) !== t) return { ok: false, yok: true, msg: 'Oyun sürmüyor.' };
    gorunumGonder(t, seat, conn); ikinciSure(t);
    return { ok: true };
  }
  if (seat < 0) return { ok: false, msg: 'Bu masada değilsin.' };
  return await sira(t, async () => {
    if (MASALAR.get(t.id) !== t || t.m.durum !== 'oynaniyor') return { ok: false, yok: true, msg: 'Oyun sürmüyor.' };
    const d = t.d, k0 = anahtar(d);
    switch (o.t) {
      case 'hamle': {
        if (!HAMLELER.has(o.ad)) return { ok: false, msg: 'Geçersiz hamle.' };
        const is = x => {
          const k = anahtar(x);
          const out = run(x, () => {
            M.setMe(seat);
            const G = M.getG(), P = G.players[seat];
            if (Array.isArray(o.raf) && P.slots && o.raf.length === P.slots.length) {
              const byId = new Map(P.slots.filter(Boolean).map(x => [x.id, x]));
              const ids = o.raf.filter(x => x !== null);
              if (ids.length === byId.size && ids.every(id => byId.has(id)) && new Set(ids).size === ids.length) P.slots = o.raf.map(id => id === null ? null : byId.get(id));
            }
            if (o.ad === 'announceGost') return M.announceGost(seat);
            return M[o.ad](...(Array.isArray(o.args) ? o.args : []));
          });
          return { out: { ...out, state: { ...out.state, _prevKey: k } } };
        };
        let y = is(t.d);
        // kural dışı görünüyorsa önce bak: bu oyuncu ya da bir önceki, bağlantısı kopukken yedek yoldan oynamış olabilir
        if (y.out.r && y.out.r.ok === false && await tazele(t)) {
          if (MASALAR.get(t.id) !== t || t.m.durum !== 'oynaniyor') return { ok: false, yok: true, msg: 'Oyun sürmüyor.' };
          y = is(t.d);
        }
        const out = y.out, r = out.r || {};
        if (r.ok !== false || degisti(t.d, out.state)) uygula(t, out, null, is);   // kural dışı hamle bir şey değiştirmediyse yeni sürüm yazılmaz
        M.importState(t.d);
        return { ok: true, r: { ok: r.ok !== false, msg: r.msg || '', kind: r.kind }, tile: r.tile ? r.tile.id : undefined, gorunum: M.viewFor(M.getG(), seat), surum: t.d._v };
      }
      case 'hazir': {
        if (d.phase !== 'over' || d.finished) return { ok: true };
        yap(t, x => run(x, () => {
          const G = M.getG();
          if (G.phase !== 'over' || G.finished) return { ok: false };
          G._hazir = Array.from(new Set([...(G._hazir || []), seat, ...G.players.filter(p => p.bot).map(p => p.i)]));
          if (G._hazir.length >= 4) { G._hazir = []; M.nextHand(); }
        }));
        return { ok: true };
      }
      case 'sure': return { ok: true };   // süreyi bu sunucu kendisi takip eder
      case 'kalk': {
        const k = seat, botAd = (t.m.isim[k] || 'Oyuncu') + ' (Bot)';
        const is = x => ({ out: run(x, () => {
          const G = M.getG(), P = G.players[k];
          if (G.turn === k && G.phase !== 'over') { M.setMe(k); if (P.pend || (P.sideTile && !P.sideUsed)) M.hRegather(); if (P.sideTile && !P.sideUsed) M.hReturnSide(); }
          if (P.human) { P.hand = (P.slots || []).filter(Boolean); P.slots = null; }
          P.human = false; P.bot = true; P.name = botAd;
          G.cfg.humans = (G.cfg.humans || [true, true, true, true]).slice(); G.cfg.humans[k] = false;
          G.cfg.names = (G.cfg.names || []).slice(); G.cfg.names[k] = botAd;
          G._hazir = (G._hazir || []).filter(x => x !== k);
        }), extra: (() => { const koltuk = t.m.koltuk.slice(), isim = t.m.isim.slice(); koltuk[k] = null; isim[k] = botAd; return { koltuk, isim }; })() });
        const { out, extra } = is(t.d), { koltuk, isim } = extra;
        const hepsiBos = koltuk.every(x => !x);
        for (const c of t.izleyen.get(k) || []) { c.masa = null; }
        t.izleyen.delete(k);
        uygula(t, out, extra, is);
        t.kayit = t.kayit.then(() => rest('PATCH', 'masalar?id=eq.' + t.id, hepsiBos ? { koltuk, isim, durum: 'bitti', son_tarih: null } : { koltuk, isim })).catch(e => console.error('kalk', e.message));
        if (hepsiBos) { t.m.durum = 'bitti'; kapatMasa(t); }
        return { ok: true, bot: true };
      }
      case 'sohbet': {
        const metin = M.kufurTemizle(String(o.metin || '').replace(/\s+/g, ' ').trim().slice(0, 80));   // küfür yıldızlanır
        if (!metin) return { ok: false, msg: 'Mesaj boş.' };
        conn.sohbetT = conn.sohbetT || [];
        conn.sohbetT = conn.sohbetT.filter(x => Date.now() - x < 10000);
        if (conn.sohbetT.length >= 4) return { ok: false, msg: 'Biraz yavaş yaz.' };
        conn.sohbetT.push(Date.now());
        sohbetYay(t, seat, metin);
        botCevap(t, metin);
        return { ok: true };
      }
      case 'hediye_gonder': {
        const it = M.HEDIYELER[o.ad]; if (!it) return { ok: false, msg: 'Hediye bulunamadı.' };
        const to = +o.kime; if (!(to >= 0 && to < 4)) return { ok: false, msg: 'Bu masada değilsin.' };
        const engel = M.hediyeEngel((d._hediye || {})[to], it); if (engel) return { ok: false, msg: engel };
        if (it.perm) {   // günlük (24 saat) ve kalıcı: çip ve hediye veritabanında tek işlem, sonraki oyunlarda da görünür
          const kisi = t.m.koltuk[to], r = await rpc('hediye_tak', { p_kimden: conn.uid, p_kime: kisi || null, p_bot: kisi ? null : t.m.isim[to], p_ad: o.ad, p_fiyat: it.p, p_kalici: !!it.forever });
          if (!r || !r.ok) return { ok: false, msg: (r && r.msg) || 'Hediye gönderilemedi, tekrar dene.' };
        } else { try { await cip(conn.uid, -it.p); } catch { return { ok: false, msg: 'Bu hediye için yeterli çipin yok.' }; } }
        const h = { ad: o.ad, p: it.p, from: seat, ...(it.perm ? { tur: it.forever ? 'kalici' : 'gun' } : {}) };
        yap(t, x => { const out = run(x, () => { const G = M.getG(); G._hediye = { ...(G._hediye || {}), [to]: h }; }); out.ev.push({ t: 'gift', args: [{ from: seat, to, ad: o.ad }] }); return out; });
        if (botKoltuk(t).includes(to) && Math.random() < 0.55) {   // bota hediye gelince bazen teşekkür eder
          if (t.bs) t.bs.son = 0;
          botKonus(t, to, 'Teşekkürler', 2000 + Math.random() * 2500, true);
        }
        rpc('gorev_isle', { p_oyuncu: conn.uid, p_artis: { gift_sent: 1 } }).catch(() => {});
        const p = await oyuncu(conn.uid);
        return { ok: true, cip: p && p.cip };
      }
      default: return { ok: false, msg: 'Bilinmeyen istek.' };
    }
  });
}
function birak(conn) {
  const t = conn.masa; if (!t) return;
  const set = t.izleyen.get(conn.koltuk); if (set) { set.delete(conn); if (!set.size) t.izleyen.delete(conn.koltuk); if (t.gordu) t.gordu.set(conn.koltuk, Date.now()); }
  conn.masa = null;
}

// ---------- HTTP + WebSocket ----------
// ---------- Ödüllü reklam: Google'ın sunucu doğrulaması (SSV) ----------
// AdMob reklam sonuna kadar izlenince bu adrese imzalı bir istek atar; imza doğruysa çipi sunucu verir.
let ADKEY = { t: 0, k: new Map() };
async function adAnahtar(id) {
  if (!ADKEY.k.has(String(id)) || Date.now() - ADKEY.t > 12 * 3600e3) {
    const r = await fetch('https://www.gstatic.com/admob/reward/verifier-keys.json');
    const j = await r.json(); const k = new Map();
    for (const x of j.keys || []) k.set(String(x.keyId), x.pem);
    ADKEY = { t: Date.now(), k };
  }
  return ADKEY.k.get(String(id));
}
async function reklamSSV(req, res) {
  const tam = req.url || '', q = tam.indexOf('?') >= 0 ? tam.slice(tam.indexOf('?') + 1) : '';
  const yaz = (kod, o) => { res.writeHead(kod, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  const si = q.indexOf('&signature=');
  if (si < 0) return yaz(200, { ok: true, test: true });   // AdMob'un adres denemesi
  const mesaj = q.slice(0, si), p = new URLSearchParams(q);
  try {
    const pem = await adAnahtar(p.get('key_id'));
    if (!pem) return yaz(400, { ok: false, msg: 'anahtar yok' });
    const imza = Buffer.from((p.get('signature') || '').replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    // Google imzayı çözülmüş (decode edilmiş) sorgu metni üzerinden atıyor; ham hali de denenir
    let cozuk = mesaj; try { cozuk = decodeURIComponent(mesaj); } catch { /* */ }
    const dogru = [cozuk, mesaj].some(m => { try { return crypto.verify('sha256', Buffer.from(m, 'utf8'), { key: pem, dsaEncoding: 'der' }, imza); } catch { return false; } });
    if (!dogru) { console.error('reklam imza', p.get('key_id'), mesaj.slice(0, 300)); return yaz(403, { ok: false, msg: 'imza geçersiz' }); }
    const uid = p.get('user_id') || '', islem = p.get('transaction_id') || '';
    if (!/^[0-9a-f-]{36}$/i.test(uid) || !islem) return yaz(200, { ok: true, kullanici: false });
    const r = await rpc('reklam_odul', { p_oyuncu: uid, p_islem: islem });
    console.log('reklam', uid.slice(0, 8), JSON.stringify(r));
    return yaz(200, { ok: true });
  } catch (e) { console.error('reklam', e.message); return yaz(500, { ok: false }); }
}

const server = http.createServer((req, res) => {
  if ((req.url || '').startsWith('/reklam')) { reklamSSV(req, res); return; }
  res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify({ ok: true, ad: 'okey-canli', masalar: MASALAR.size, baglanti: SAY.acik, giris: SAY.giris, girisHata: SAY.girisHata, izle: SAY.izle, izleHata: SAY.izleHata, sonHata: SAY.sonHata, zaman: new Date().toISOString() }));
});
wsUpgrade(server, (conn) => {
  conn.uid = null; conn.masa = null; conn.canli = Date.now(); SAY.acik++; BAGLAR.add(conn);
  conn.onmessage = async (metin) => {
    conn.canli = Date.now();
    let o; try { o = JSON.parse(metin); } catch { return; }
    if (conn.masa) ikinciSure(conn.masa);
    if (o.t === 'ping') { conn.send({ t: 'pong', id: o.id, z: Date.now() }); return; }
    let cevap;
    try { cevap = await isle(conn, o); } catch (e) { console.error('işlem', o.t, e); cevap = { ok: false, msg: 'Sunucu hatası: ' + e.message }; }
    if (o.id !== undefined) conn.send({ t: 'c', id: o.id, ...cevap });
  };
  conn.onclose = () => { SAY.acik--; BAGLAR.delete(conn); birak(conn); };
});
// sessiz bağlantıları kapat, uzun süre hareketsiz masaları hafızadan at (veritabanında zaten kayıtlı)
setInterval(() => {
  const now = Date.now();
  for (const t of MASALAR.values()) if (!t.izleyen.size && now - t.son > 10 * 60e3) kapatMasa(t);
  for (const [k, c] of kimlikler) if (c.t < now) kimlikler.delete(k);   // süresi geçen oturum kayıtları birikmesin
}, 60e3);
// telefon 20 sn'de bir "ping" yollar: 90 sn hiç ses gelmeyen bağlantı kopmuştur (telefon kapandı, internet gitti)
setInterval(() => {
  const now = Date.now();
  for (const c of BAGLAR) if (now - c.canli > 90e3) { c.kapat(); try { c.sock.destroy(); } catch { /* yok */ } }
}, 30e3);
setTimeout(yarimKalanlar, 20e3); setInterval(yarimKalanlar, 60e3);
// güvenlik: süresi geçtiği hâlde ilerlemeyen masa olursa zamanlayıcıyı yeniden kur
setInterval(() => {
  const now = Date.now();
  for (const t of MASALAR.values()) if (t.m.durum === 'oynaniyor' && t.d._dl && now - Date.parse(t.d._dl) > 4000 && now - t.son > 4000) { console.warn('masa', t.id, 'takıldı, yeniden zamanlanıyor'); zamanla(t); } else ikinciSure(t);
}, 3000);
// beklenmedik bir hata bütün masaları düşürmesin: kaydet, çalışmaya devam et
process.on('unhandledRejection', e => console.error('beklenmedik hata', e));
// yeni sürüm kurulurken sunucu kapatılır: önce bekleyen kayıtlar bitsin (son hamle kaybolmasın)
process.on('SIGTERM', async () => {
  try { await Promise.race([Promise.all([...MASALAR.values()].map(t => t.kayit)), new Promise(r => setTimeout(r, 5000))]); } catch { /* yok */ }
  process.exit(0);
});
server.listen(PORT, () => console.log('okey canlı sunucu dinliyor:', PORT));
