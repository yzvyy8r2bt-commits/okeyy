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
  if (state) M.importState(state);
  const r = fn();
  const G0 = M.getG();
  if (G0 && G0.phase === 'over' && !G0.finished && G0.hands.length >= G0.cfg.hands) M.nextHand();
  return { r, G: M.getG(), state: JSON.parse(M.exportState()), ev };
}
// İNSAN GİBİ BOT: sunucu botun turunu tek seferde değil ADIM ADIM oynatır: önce taş çeker (kaydedilir, ekranda görünür),
// sonra düşünür; el açma / işleme ayrı adım, en son taşı atar. Her adım arasında rastgele, insana benzer bekleme olur.
// Adım: botTurn çalışır; bir değişiklik olduktan sonraki ilk beklemede donar (o hal kaydedilir). Sonraki adım kaldığı yerden devam eder.
async function botOyna(state) {
  const ev = []; hazirla(ev);
  M.importState(state);
  const G = M.getG(), i = G.turn, P = G.players[i], sp = G.cfg.speed;
  G.cfg.speed = 'fast';
  const elSay = () => M.handOf(P).length;
  const imza = () => [G.phase, G.turn, elSay(), G.table.length, G.table.reduce((a, m) => a + m.items.length, 0), P.opened ? 1 : 0, G.deck.length, G.hands.length, P.sideUsed ? 1 : 0].join(':');
  const s0 = imza(), faz0 = G.phase, el0 = elSay();
  let dondu = false, bitti = false;
  M.H.wait = () => {
    if (M.getG() !== G) return new Promise(() => {});
    if (imza() !== s0) { dondu = true; return new Promise(() => {}); }
    return Promise.resolve();
  };
  M.botTurn(i).then(() => { bitti = true; }, () => { bitti = true; });
  for (let k = 0; k < 200 && !bitti && !dondu; k++) await new Promise(r => setImmediate(r));
  M.H.wait = () => new Promise(() => {});
  const G1 = M.getG(); G1.cfg.speed = sp;
  if (G1 && G1.phase === 'over' && !G1.finished && G1.hands.length >= G1.cfg.hands) M.nextHand();
  const G2 = M.getG();
  if (dondu && G2 === G) {   // tur sürüyor: bir sonraki adıma kadar insan gibi bekle
    const tm = tempo(P.name);
    if (faz0 === 'draw') G2._botMs = Math.round(tm * (Math.random() < 0.12 ? 7000 + Math.random() * 5000 : 1500 + Math.random() * 3500));   // çekti, düşünüyor
    else G2._botMs = Math.round(tm * Math.max(1, el0 - elSay()) * (700 + Math.random() * 800));   // açtı/işledi: taş başına 0,7–1,5 sn
  }
  return { G: G2, state: JSON.parse(M.exportState()), ev };
}
// her botun kendi temposu (adından): 0,6 hızlı … 1,5 ağır
function tempo(ad) { let h = 7; for (const ch of String(ad || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 0.6 + (h % 1000) / 1000 * 0.9; }
const botSira = G => G && !G.finished && G.phase !== 'over' && G.players[G.turn] && G.players[G.turn].bot;
const BOT_SN = 2200;   // bot hamlesi arası (ekranda görünsün diye kısa bekleme)
function sonTarih(G) {
  if (!G || G.finished) return null;
  if (botSira(G)) {   // bot: tur başında 1–3 sn sonra taş çeker; tur içinde adımlar arası bekleme botOyna'da hesaplanır
    const P = G.players[G.turn];
    const ms = G.phase === 'draw' ? Math.round(tempo(P.name) * (1000 + Math.random() * 2000)) : (G._botMs || BOT_SN);
    return new Date(Date.now() + ms).toISOString();
  }
  const sec = G.phase === 'over' ? M.HAND_GAP_SEC : M.sureSn(M.TURN_SEC);
  return new Date(Date.now() + sec * 1000).toISOString();
}
const anahtar = x => x ? [x.handNo, x.turnNo, x.clk || 0, x.phase === 'over' ? 1 : 0, x.finished ? 1 : 0].join(':') : '';

// süre dolunca: motor en küçük işlek olmayan taşı atar; 4. kez dolan oyuncu masadan atılır (M.otoHamle → { atildi, ad })

// ---------- hafızadaki masalar ----------
// masa: { id, m (masalar satırı), d (gizli durum), izleyen: Map<koltuk, Set<baglanti>>, kuyruk, zaman, kayit }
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
  t = { id, m, d: g.durum, izleyen: new Map(), kuyruk: Promise.resolve(), zaman: null, kayit: Promise.resolve(), son: Date.now() };
  MASALAR.set(id, t);
  zamanla(t);
  return t;
}
async function yenidenYukle(t) {
  const { m, g } = await masaOku(t.id);
  if (!m || !g) { kapatMasa(t); return; }
  t.m = m; t.d = g.durum;
  if (m.durum !== 'oynaniyor') { herkeseGonder(t, true); kapatMasa(t); return; }
  herkeseGonder(t); zamanla(t);
}
function kapatMasa(t) { clearTimeout(t.zaman); MASALAR.delete(t.id); }

function bas(t) { return { olaylar: t.d._ev || [], olay_no: t.d._evno || 0, son_tarih: t.d._dl || null, durum: t.m.durum, sonuc: t.m.sonuc || null }; }
function gorunumGonder(t, k, conn) {
  try {
    M.importState(t.d);
    const msg = JSON.stringify({ t: 'v', masa: t.id, surum: t.d._v, gorunum: M.viewFor(M.getG(), k), head: bas(t) });
    if (conn) conn.send(msg); else for (const c of t.izleyen.get(k) || []) c.send(msg);
  } catch (e) { console.error('görünüm', e); }
}
function herkeseGonder(t) { for (const k of t.izleyen.keys()) gorunumGonder(t, k); }

// yeni durumu uygula: önce hafızaya + telefonlara (anında), sonra veritabanına (arkadan, sırayla)
function uygula(t, out, extra) {
  try { botTepki(t, t.d, out.G); } catch (e) { console.error('bot tepki', e.message); }
  const eski = t.d._v, surum = eski + 1, prevKey = out.state._prevKey; delete out.state._prevKey;
  let olaylar = (t.d._ev || []).slice(), no = t.d._evno || 0;
  for (const e of out.ev) olaylar.push({ no: ++no, ...e });
  olaylar = olaylar.slice(-40);
  let dl = prevKey && t.d._dl && prevKey === anahtar(out.G) ? t.d._dl : sonTarih(out.G);
  // telefonda büyük duyuru (1,5 sn) çıkarken süre durur: sıradakinin süresine her duyuru için 1,5 sn eklenir (en fazla 3)
  const duyuru = Math.min(3, out.ev.filter(e => e.t === 'banner').length);
  if (duyuru && dl && !(prevKey && prevKey === anahtar(out.G))) dl = new Date(Date.parse(dl) + duyuru * 1500).toISOString();
  t.d = { ...out.state, _v: surum, _ev: olaylar, _evno: no, _dl: dl, _gs: M.gorevSay(out.state._gs, out.ev) };
  t.son = Date.now();
  if (extra) Object.assign(t.m, extra);
  herkeseGonder(t);
  zamanla(t);
  const durum = t.d, m = { ...t.m }, G = out.G, bitti = !!G.finished;
  const views = [0, 1, 2, 3].filter(k => m.koltuk[k] && !(G.players[k] && G.players[k].bot)).map(k => ({ koltuk: k, oyuncu: m.koltuk[k], gorunum: M.viewFor(G, k) }));
  const head = { olaylar, olay_no: no, son_tarih: dl, ...(extra || {}) };
  const sonucG = bitti ? { totals: G.totals.slice(), ever: M.everOpened(), g: { cfg: G.cfg, hands: G.hands, totals: G.totals.slice(), _gs: t.d._gs } } : null;
  t.kayit = t.kayit.then(async () => {
    const up = await rest('PATCH', 'masa_gizli?masa=eq.' + t.id + '&durum->>_v=eq.' + eski, { durum }, 'return=representation');
    if (!up || !up.length) { console.warn('masa', t.id, 'sürüm çakıştı, yeniden yükleniyor'); await yenidenYukle(t); return; }
    await rpc('gorunum_yaz', { p_masa: t.id, p_surum: surum, p_views: views, p_head: head });
    haberVer(t.id, { surum, head: { ...head, durum: m.durum } });
    if (sonucG) await bitir(t, m, sonucG);
  }).catch(e => console.error('kayıt', t.id, e.message));
}
async function haberVer(masa, payload) {
  try {
    await fetch(SB + '/realtime/v1/api/broadcast', { method: 'POST', headers: { ...BAS(), Authorization: 'Bearer ' + KEY }, body: JSON.stringify({ messages: [{ topic: 'masa-' + masa, event: 'surum', payload }] }) });
  } catch { /* yedek yollar var */ }
}
// çipsiz masada birinci(ler): en az puan (eşlide takım toplamı)
function ozelBirinci(tot, team) {
  const v = [0, 1, 2, 3].map(i => team ? (tot[i] || 0) + (tot[(i + 2) % 4] || 0) : (tot[i] || 0)), en = Math.min(...v);
  return [0, 1, 2, 3].filter(i => v[i] === en);
}
async function bitir(t, m, s) {
  const { pay, fee } = m.ozel ? { pay: [0, 0, 0, 0], fee: 0 } : M.payouts(s.totals, m.bahis, !!m.ayar.team, s.ever);   // Kendi Kahvehanen çipsiz
  for (let k = 0; k < 4; k++) {
    if (!m.koltuk[k]) {   // bot koltuğu: kendi çipi değişir (masadan kalkan oyuncunun yerindeki "(Bot)" hariç)
      if (!m.ozel && m.isim[k] && !/\(Bot\)$/.test(m.isim[k])) {
        try { await rest('POST', 'rpc/bot_odeme', { ad_: m.isim[k], fark: (pay[k] || 0) - m.bahis, kazandi: (pay[k] || 0) > m.bahis }); } catch (e) { console.error('bot ödeme', t.id, k, e.message); }
      }
      continue;
    }
    try {
      if (pay[k]) await cip(m.koltuk[k], pay[k]);
      const p = await oyuncu(m.koltuk[k]);
      if (p && !m.ozel) await rest('PATCH', 'oyuncular?id=eq.' + p.id, { oyun: p.oyun + 1, galibiyet: p.galibiyet + (pay[k] > m.bahis ? 1 : 0), xp: p.xp + 20 + (pay[k] > m.bahis ? 30 : 0) });
      else if (p) await rest('PATCH', 'oyuncular?id=eq.' + p.id, { xp: p.xp + 20 + (ozelBirinci(s.totals, !!m.ayar.team).includes(k) ? 30 : 0) });   // Kendi Kahvehanen: çipsiz ama DP var
    } catch (e) { console.error('ödeme', t.id, k, e.message); }
    try {   // görevler: sayaçlar sunucuda tutulur, aşama ödülleri orada verilir
      const net = m.ozel ? 0 : (pay[k] || 0) - m.bahis;
      await rpc('gorev_isle', { p_oyuncu: m.koltuk[k], p_artis: M.gorevOyunSonu(s.g, k, M.salonOf(m.salon).id, net, !!m.ozel), p_kazandi: m.ozel ? null : net > 0, p_diger: m.koltuk.filter((x, j) => x && j !== k) });
    } catch (e) { console.error('görev', t.id, k, e.message); }
  }
  const sonuc = { toplam: s.totals, odeme: pay, ucret: fee };
  await rest('PATCH', 'masalar?id=eq.' + t.id, { durum: 'bitti', sonuc, son_tarih: null });
  t.m.durum = 'bitti'; t.m.sonuc = sonuc;
  const ms = JSON.stringify({ t: 'h', masa: t.id, head: bas(t) });
  for (const set of t.izleyen.values()) for (const c of set) c.send(ms);
  haberVer(t.id, { head: { durum: 'bitti', sonuc } });
  clearTimeout(t.zaman);
  setTimeout(() => { if (MASALAR.get(t.id) === t) MASALAR.delete(t.id); }, 120e3);
}

// ---------- MASA SOHBETİ ve İNSAN GİBİ BOTLAR ----------
// Sohbet satırı herkese olay olarak gider (oyun durumu değişmez, süre aynı kalır).
function sohbetYay(t, i, metin) {
  const d = t.d, k0 = anahtar(d);
  const out = run(d, () => {});
  out.ev.push({ t: 'sohbet', args: [{ i, t: metin }] });
  uygula(t, { ...out, state: { ...out.state, _prevKey: k0 } });
}
const rastgele = a => a[Math.floor(Math.random() * a.length)];
// masadaki botlar (masadan kalkan oyuncunun yerine geçen "(Bot)" hariç)
const botKoltuk = t => [0, 1, 2, 3].filter(k => !t.m.koltuk[k] && t.m.isim[k] && !/\(Bot\)$/.test(t.m.isim[k]));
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
    const k0 = anahtar(d);
    const out = run(d, () => { const G = M.getG(); G._hediye = { ...(G._hediye || {}), [to]: { ad, p: it.p, from } }; });
    out.ev.push({ t: 'gift', args: [{ from, to, ad }] });
    uygula(t, { ...out, state: { ...out.state, _prevKey: k0 } });
    rest('POST', 'rpc/bot_cip', { ad_: t.m.isim[from], fark: -it.p }).catch(() => {});
  }), gecikme);
}
const BOT_CEVAP = {
  'selam': ['Selamlar', 'Aleyküm selam', 'Hoş geldin', 'Selam'],
  'bol şans': ['Sana da!', 'Sağ ol, sana da', 'Bol şanslar'],
  'tebrik': ['Teşekkürler', 'Sağ ol', 'Eyvallah'],
  'teşekkür': ['Rica ederim', 'Ne demek', 'Önemli değil'],
  'seri': ['Bekle biraz', 'Düşünüyorum', 'Tamam tamam'],
  'el nasıl': ['Fena değil', 'Kötü geldi', 'İdare eder', 'Bu el zor'],
  'hadi': ['Düşünüyorum', 'Geliyor', 'Bir saniye'],
  'iyi oyun': ['İyi oyunlar', 'Sana da', 'Sağ ol'],
};
function botCevap(t, metin, kimden) {
  const k = metin.toLocaleLowerCase('tr');
  const anahtar_ = Object.keys(BOT_CEVAP).find(a => k.includes(a)); if (!anahtar_) return;
  const botlar = botKoltuk(t); if (!botlar.length || Math.random() > 0.6) return;
  botKonus(t, rastgele(botlar), rastgele(BOT_CEVAP[anahtar_]), 1800 + Math.random() * 3500, true);
  if (anahtar_ === 'selam' && botlar.length > 1 && Math.random() < 0.35) {   // bazen ikinci bot da selam verir
    const b2 = rastgele(botlar); t.bs.son = 0; botKonus(t, b2, rastgele(['Selamlar', 'Selam', 'Hoş geldin']), 5000 + Math.random() * 3000, true);
  }
}
// Oyundaki olaylara tepki: başlangıç selamı, büyük ceza, el sonu
function botTepki(t, eski, G) {
  if (!G || !eski || !eski.players || !insanVar(t)) return;
  const botlar = botKoltuk(t); if (!botlar.length) return;
  if (!t.selamVerildi) {
    t.selamVerildi = true;
    if (Math.random() < 0.3) botKonus(t, rastgele(botlar), rastgele(['Selamlar', 'Selam herkese', 'İyi oyunlar', 'Bol şans', 'Hayırlı oyunlar']), 4000 + Math.random() * 5000);
  }
  for (let k = 0; k < 4; k++) {   // büyük ceza (101 ve üstü)
    const a = (eski.players[k] && eski.players[k].penLog || []).length, yeni = (G.players[k] && G.players[k].penLog || []);
    for (const e of yeni.slice(a)) {
      if (!e || !(e.amt >= 101)) continue;
      if (botlar.includes(k)) { if (Math.random() < 0.25) botKonus(t, k, rastgele(['Of ya', 'Hay aksi', 'Göremedim ya', 'Olur böyle şeyler', 'Dikkat etmedim']), 2500 + Math.random() * 3000); }
      else {
        const b = rastgele(botlar.filter(x => x !== k).length ? botlar.filter(x => x !== k) : botlar);
        const r = Math.random();
        if (r < 0.12) botKonus(t, b, rastgele(['Geçmiş olsun', 'Oh olsun 😄', 'Dikkat et kardeşim', 'Yazık oldu', 'Olur öyle']), 2500 + Math.random() * 3000);
        else if (r < 0.18) botHediye(t, b, k, rastgele(['Domates', 'Mendil', 'Terlik']), 3000 + Math.random() * 3000);
      }
    }
  }
  if (eski.phase !== 'over' && G.phase === 'over' && G.hands && G.hands.length) {   // el bitti
    const rec = G.hands[G.hands.length - 1], w = rec ? rec.winner : null;
    if (w !== null && w !== undefined && w >= 0) {
      if (botlar.includes(w)) { if (Math.random() < 0.2) botKonus(t, w, rastgele(['Eyvallah', 'Bu el benimdi', 'Şans bizden yana', 'Oh be']), 2500 + Math.random() * 2500); }
      else {
        const b = rastgele(botlar), r = Math.random();
        if (r < 0.35) botKonus(t, b, rastgele(['Tebrikler', 'Helal olsun', 'Güzel bitirdin', 'Eline sağlık', 'Tebrik ederim']), 2000 + Math.random() * 3000);
        else if (r < 0.47) botHediye(t, b, w, rastgele(['Çay', 'Türk Kahvesi', 'Simit', 'Lokum']), 2500 + Math.random() * 3000);
      }
    } else if (Math.random() < 0.1) botKonus(t, rastgele(botlar), rastgele(['Kimse bitiremedi', 'Taşlar bitti ya', 'Uzun el oldu']), 2000 + Math.random() * 3000);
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
    const once = anahtar(t.d), bot = botSira(t.d);
    const out = bot ? await botOyna(t.d) : run(t.d, () => M.otoHamle());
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
    t.izleyen.get(seat).add(conn);
    gorunumGonder(t, seat, conn);
    return { ok: true };
  }
  if (seat < 0) return { ok: false, msg: 'Bu masada değilsin.' };
  return await sira(t, async () => {
    if (MASALAR.get(t.id) !== t || t.m.durum !== 'oynaniyor') return { ok: false, yok: true, msg: 'Oyun sürmüyor.' };
    const d = t.d, k0 = anahtar(d);
    switch (o.t) {
      case 'hamle': {
        if (!HAMLELER.has(o.ad)) return { ok: false, msg: 'Geçersiz hamle.' };
        const out = run(d, () => {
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
        uygula(t, { ...out, state: { ...out.state, _prevKey: k0 } });
        const r = out.r || {};
        M.importState(t.d);
        return { ok: true, r: { ok: r.ok !== false, msg: r.msg || '', kind: r.kind }, tile: r.tile ? r.tile.id : undefined, gorunum: M.viewFor(M.getG(), seat), surum: t.d._v };
      }
      case 'hazir': {
        if (d.phase !== 'over' || d.finished) return { ok: true };
        const out = run(d, () => {
          const G = M.getG();
          G._hazir = Array.from(new Set([...(G._hazir || []), seat, ...G.players.filter(p => p.bot).map(p => p.i)]));
          if (G._hazir.length >= 4) { G._hazir = []; M.nextHand(); }
        });
        uygula(t, { ...out, state: { ...out.state, _prevKey: k0 } });
        return { ok: true };
      }
      case 'sure': return { ok: true };   // süreyi bu sunucu kendisi takip eder
      case 'kalk': {
        const k = seat, botAd = (t.m.isim[k] || 'Oyuncu') + ' (Bot)';
        const out = run(d, () => {
          const G = M.getG(), P = G.players[k];
          if (G.turn === k && G.phase !== 'over') { M.setMe(k); if (P.pend || (P.sideTile && !P.sideUsed)) M.hRegather(); if (P.sideTile && !P.sideUsed) M.hReturnSide(); }
          if (P.human) { P.hand = (P.slots || []).filter(Boolean); P.slots = null; }
          P.human = false; P.bot = true; P.name = botAd;
          G.cfg.humans = (G.cfg.humans || [true, true, true, true]).slice(); G.cfg.humans[k] = false;
          G.cfg.names = (G.cfg.names || []).slice(); G.cfg.names[k] = botAd;
          G._hazir = (G._hazir || []).filter(x => x !== k);
        });
        const koltuk = t.m.koltuk.slice(), isim = t.m.isim.slice(); koltuk[k] = null; isim[k] = botAd;
        const hepsiBos = koltuk.every(x => !x);
        for (const c of t.izleyen.get(k) || []) { c.masa = null; }
        t.izleyen.delete(k);
        uygula(t, out, { koltuk, isim });
        t.kayit = t.kayit.then(() => rest('PATCH', 'masalar?id=eq.' + t.id, hepsiBos ? { koltuk, isim, durum: 'bitti', son_tarih: null } : { koltuk, isim })).catch(e => console.error('kalk', e.message));
        if (hepsiBos) { t.m.durum = 'bitti'; kapatMasa(t); }
        return { ok: true, bot: true };
      }
      case 'sohbet': {
        const metin = String(o.metin || '').replace(/\s+/g, ' ').trim().slice(0, 80);
        if (!metin) return { ok: false, msg: 'Mesaj boş.' };
        conn.sohbetT = conn.sohbetT || [];
        conn.sohbetT = conn.sohbetT.filter(x => Date.now() - x < 10000);
        if (conn.sohbetT.length >= 4) return { ok: false, msg: 'Biraz yavaş yaz.' };
        conn.sohbetT.push(Date.now());
        sohbetYay(t, seat, metin);
        botCevap(t, metin, seat);
        return { ok: true };
      }
      case 'hediye_gonder': {
        const it = M.HEDIYELER[o.ad]; if (!it) return { ok: false, msg: 'Hediye bulunamadı.' };
        if (it.perm) return { ok: false, msg: 'Bu hediye çevrimiçinde yakında açılacak.' };
        const to = +o.kime; if (!(to >= 0 && to < 4)) return { ok: false, msg: 'Bu masada değilsin.' };
        const cur = (d._hediye || {})[to];
        if (cur && it.p <= cur.p) return { ok: false, msg: 'Oyuncunun üzerindeki hediyeden daha pahalı bir hediye seçmelisin.' };
        try { await cip(conn.uid, -it.p); } catch { return { ok: false, msg: 'Bu hediye için yeterli çipin yok.' }; }
        const out = run(d, () => { const G = M.getG(); G._hediye = { ...(G._hediye || {}), [to]: { ad: o.ad, p: it.p, from: seat } }; });
        out.ev.push({ t: 'gift', args: [{ from: seat, to, ad: o.ad }] });
        uygula(t, { ...out, state: { ...out.state, _prevKey: k0 } });
        if (botKoltuk(t).includes(to) && Math.random() < 0.55) {   // bota hediye gelince bazen teşekkür eder
          if (t.bs) t.bs.son = 0;
          botKonus(t, to, rastgele(['Teşekkürler 😊', 'Sağ ol', 'Eyvallah', 'Çok naziksin', 'Teşekkür ederim']), 2000 + Math.random() * 2500, true);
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
  const set = t.izleyen.get(conn.koltuk); if (set) { set.delete(conn); if (!set.size) t.izleyen.delete(conn.koltuk); }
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
  conn.uid = null; conn.masa = null; conn.canli = Date.now(); SAY.acik++;
  conn.onmessage = async (metin) => {
    conn.canli = Date.now();
    let o; try { o = JSON.parse(metin); } catch { return; }
    if (o.t === 'ping') { conn.send({ t: 'pong', id: o.id }); return; }
    let cevap;
    try { cevap = await isle(conn, o); } catch (e) { console.error('işlem', o.t, e); cevap = { ok: false, msg: 'Sunucu hatası: ' + e.message }; }
    if (o.id !== undefined) conn.send({ t: 'c', id: o.id, ...cevap });
  };
  conn.onclose = () => { SAY.acik--; birak(conn); };
});
// sessiz bağlantıları kapat, uzun süre hareketsiz masaları hafızadan at (veritabanında zaten kayıtlı)
setInterval(() => {
  const now = Date.now();
  for (const t of MASALAR.values()) if (!t.izleyen.size && now - t.son > 10 * 60e3) kapatMasa(t);
}, 60e3);
// güvenlik: süresi geçtiği hâlde ilerlemeyen masa olursa zamanlayıcıyı yeniden kur
setInterval(() => {
  const now = Date.now();
  for (const t of MASALAR.values()) if (t.m.durum === 'oynaniyor' && t.d._dl && now - Date.parse(t.d._dl) > 4000 && now - t.son > 4000) { console.warn('masa', t.id, 'takıldı, yeniden zamanlanıyor'); zamanla(t); }
}, 3000);
server.listen(PORT, () => console.log('okey canlı sunucu dinliyor:', PORT));
