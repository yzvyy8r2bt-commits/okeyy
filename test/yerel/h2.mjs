// yerel ekran denemesi: gerçek web derlemesi + sahte sunucu (canlıya hiç dokunmaz)
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('/opt/npm-tools/node_modules/playwright');
import * as M from '/home/claude/hazir/sunucu-canli/motor.mjs';
export { M };
const KOK = process.env.WEB || '/home/claude/denet/web', TIP = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.m4a': 'audio/mp4', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(KOK, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''), tip = TIP[path.extname(f)] || 'application/octet-stream'; if (m) { const x = +m[1], y = m[2] ? +m[2] : b.length - 1; r.writeHead(206, { 'Content-Type': tip, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${x}-${y}/${b.length}`, 'Content-Length': y - x + 1 }); r.end(b.subarray(x, y + 1)); return; } r.writeHead(200, { 'Content-Type': tip, 'Accept-Ranges': 'bytes', 'Content-Length': b.length }); r.end(b); }); });
await new Promise(r => srv.listen(0, r)); const PORT = srv.address().port;
export const BOY = { i15: [852, 393], se: [667, 375], and_kucuk: [640, 360], and_uzun: [915, 412], i16pm: [956, 440], tablet: [1180, 820] };
let br = null; export const kapat = async () => { if (br) await br.close(); srv.close(); };
export const simdi = ms => new Date(Date.now() + ms).toISOString();
// oyun durumu üret: dört insan koltuğu sırayla oynatılır; istenen an gelince durur
export function oyunuYap({ tohum = 7, adlar = ['ismail', 'taskiran', 'fırtınamehmet55', 'kraliceee'], cfg = {}, dur, enCok = 260 } = {}) {
  M.setRng(M.mulberry(tohum)); for (const t of ['toast', 'banner', 'sfx', 'ev', 'render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd', 'handEnd']) M.H[t] = () => {}; M.H.wait = () => new Promise(() => {});
  M.newGame({ humans: [true, true, true, true], names: adlar, hands: 2, mode: 'katlamali', team: false, speed: 'normal', hard: false, pen: { rekor: true, okeyCal: true, herTas: true, yanAc: true, gosterge: true }, ...cfg });
  for (let n = 0; n < enCok; n++) {
    const G = M.getG(); if (dur && dur(G)) break; if (G.finished) break; if (G.phase === 'over') { if (dur) break; M.nextHand(); continue; }
    const i = G.turn; M.setMe(i); const P = G.players[i];
    if (G.phase === 'draw') { M.hDraw('deck'); if (dur && dur(M.getG())) break; }
    if (!P.opened) { M.hArrange('seri'); const pt = M.seriesNeed(i); const an = P.slots; M.hOpen('seri', true); if (P.pend) M.hRegather(); } else { M.hArrange('seri'); M.hLay(); M.hProcessAll(); }
    const el = M.handOf(P); const t = M.otoSec(el); if (t) M.hDiscard(t.id);
  }
  return M.getG();
}
export function masaYap(G, { id = 555, isim, koltuk = ['ben', null, null, null], bahis = 5000, salon = 1, sn = 34, ozel = false, seat = 0, durum = 'oynaniyor', eski = 60 } = {}) {
  M.setMe(seat); const v = M.viewFor(G, seat);
  return { bas: { id, durum, surum: 5, son_tarih: simdi(sn * 1000), olay_no: 0, isim: isim || G.players.map(p => p.name), koltuk, bahis, ayar: { hands: G.cfg.hands, team: G.cfg.team, mode: G.cfg.mode, hard: !!G.cfg.hard, pen: G.cfg.pen }, salon, sonuc: null, ozel, kod: ozel ? 'ABCDE' : null, kurucu: ozel ? 'ben' : null, guncelleme: simdi(-eski * 1000), olaylar: [] }, gorunum: v, surum: 5, koltuk: seat };
}
export const bekleyen = (o = {}) => ({ surum: 1, gorunum: null, koltuk: 0, bas: { id: 777, durum: 'bekliyor', surum: 0, son_tarih: simdi(60000), olay_no: 0, isim: ['ismail', null, 'taskiran', null], koltuk: ['ben', null, null, null], bahis: 5000, salon: 1, ayar: { hands: 1, team: false, mode: 'katlamali', hard: false, pen: { rekor: true, okeyCal: true, herTas: true, yanAc: true, gosterge: true } }, sonuc: null, ozel: false, kod: null, kurucu: null, guncelleme: simdi(0), olaylar: [], ...o } });
const PROFIL = { taskiran: { oyuncu: null, ad: 'taskiran', foto: null, cip: 1250000, xp: 5200, oyun: 412, galibiyet: 118, cevrimici: true }, 'fırtınamehmet55': { oyuncu: 'x2', ad: 'fırtınamehmet55', foto: null, cip: 84000, xp: 900, oyun: 41, galibiyet: 12, cevrimici: true }, kraliceee: { oyuncu: null, ad: 'kraliceee', foto: null, cip: 940000, xp: 3300, oyun: 230, galibiyet: 61, cevrimici: false } };
const bos = [{ seats: ['taskiran', null, 'okeybaba', null] }, { seats: [null, 'kahve_dostu', null, 'kanarya1907'] }, { seats: ['karadutt', null, null, null] }];
export async function ac(boy = 'and_kucuk', opt = {}) {
  if (!br) br = await chromium.launch(); const [w, h] = BOY[boy];
  const ctx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: opt.dsf || 2, hasTouch: true }); const page = await ctx.newPage();
  const S = page.S = { istek: [], me: { id: 'ben', ad: 'ismail', cip: 125000, xp: 1450, oyun: 63, galibiyet: 19, isim_hakki: 1, kahvehane_hakki: 2, hediye_gun: new Date(Date.now() + 108e5).toISOString().slice(0, 10), hediye_seri: 0, oyun_sure: 1500, pt_got: 1, foto: null, online_test: true, yonetici: true, olusturma: '2026-12-01T10:00:00Z' }, kes: 0, ...(opt.S || {}) };
  page.hatalar = []; page.on('pageerror', e => page.hatalar.push(String(e.message).slice(0, 300)));
  await page.addInitScript(o => { try { if (!localStorage.getItem('denet')) { localStorage.setItem('denet', '1'); for (const k in o) localStorage.setItem(k, o[k]); } } catch (e) { /* yok */ } }, { 'okey101.login': 'guest', 'okey101.oturum': JSON.stringify({ tok: 't', ref: 'r', exp: Date.now() + 36e5 * 24, uid: 'ben' }), ...(opt.kayit || {}) });
  if (opt.kaydir) await page.addInitScript(ms => { const D = Date, n0 = D.now.bind(D); const K = class extends D { constructor(...a) { if (a.length) super(...a); else super(n0() + ms); } static now() { return n0() + ms; } }; window.Date = K; }, opt.kaydir);   // telefonun saati yanlış
  if (opt.init) await page.addInitScript(opt.init);
  await page.routeWebSocket(/supabase\.co|onrender/, ws => {
    if (S.canliKapali && /onrender/.test(ws.url())) { ws.close(); return; }
    const sk = { url: ws.url(), kapali: false, gelen: [], gonder: m => ws.send(m), kapat: () => { sk.kapali = true; ws.close(); } }; (S.soket = S.soket || []).push(sk); ws.onClose(() => { sk.kapali = true; });
    ws.onMessage(m => { sk.gelen.push(String(m)); let o; try { o = JSON.parse(m); } catch { return; }
      if (o.t === 'ping') { ws.send(JSON.stringify({ t: 'pong', id: o.id, z: Date.now() })); return; }
      if (o.t && o.id !== undefined) { (S.canliIs = S.canliIs || []).push(o); ws.send(JSON.stringify({ t: 'c', id: o.id, ok: true, ...(S.canliCevap ? S.canliCevap(o) : {}) })); return; }
      if (o.event) ws.send(JSON.stringify({ event: 'phx_reply', topic: o.topic, ref: o.ref, payload: { status: 'ok', response: {} } })); });
  });
  await page.route(u => !String(u).startsWith('http://localhost:' + PORT), async route => {
    const rq = route.request(), u = new URL(rq.url()), y = u.pathname; let b = {}; try { b = rq.postDataJSON() || {}; } catch { /* yok */ }
    const ver = (o, st = 200) => route.fulfill({ status: st, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': '*', date: new Date().toUTCString() }, body: JSON.stringify(o) });
    if (rq.method() === 'OPTIONS') return ver({});
    const ad = y.replace('/rest/v1/', '').replace('/functions/v1/', 'f:') + (b.a ? ':' + b.a : ''); S.istek.push(ad);
    if (S.yanit) { const r = S.yanit(ad, b, u); if (r === 'kopuk') return route.abort('internetdisconnected'); if (r) return ver(r.o !== undefined ? r.o : r, r.st || 200); }
    if (y.includes('/auth/v1/token')) return S.oturumHata ? ver({ msg: 'x', error_code: 'x' }, S.oturumHata) : ver({ access_token: 't2', refresh_token: 'r2', expires_in: 3600, user: { id: 'ben' } });
    if (y.endsWith('/ayarlar')) return ver(S.canliUrl && /ws_url/.test(u.search) ? [{ deger: S.canliUrl }] : []);
    if (y.endsWith('/oyuncular')) return ver([S.me]);
    if (y.endsWith('/masa_gorunum')) return ver(S.masa && S.masa.gorunum ? [{ koltuk: S.masa.koltuk, gorunum: S.masa.gorunum, surum: S.masa.surum }] : []);
    if (y.endsWith('/masalar')) { const id = u.searchParams.get('id'); if (id && S.kes > 0) { S.kes--; return S.kesTur === 'ag' ? route.abort('internetdisconnected') : ver({ message: 'gecici' }, 503); } if (id) return ver(S.masa ? [S.masa.bas] : []); const s = +(u.searchParams.get('salon') || 'eq.0').slice(3); return ver(S.masalar || bos.map((x, k) => ({ id: 900 + k, salon: s, bahis: 5000 * (k + 1), durum: 'bekliyor', koltuk: [null, null, null, null], isim: x.seats, ayar: { hands: 1, team: k === 1, mode: k ? 'katlamali' : 'klasik', hard: k === 2, pen: { rekor: true, okeyCal: true, herTas: k === 1, yanAc: true, gosterge: true } } }))); }
    if (ad.startsWith('f:oyun')) { if (b.a === 'giris') return ver({ ok: true, oyuncu: S.me, masa: S.masa ? S.masa.bas.id : null }); return ver({ ok: true, r: { ok: true }, cip: S.me.cip }); }
    if (ad === 'rpc/oyuncu_profili') { if (S.profilBekle) await new Promise(r => setTimeout(r, S.profilBekle)); return ver(b.ad_ in PROFIL ? PROFIL[b.ad_] : null); }
    if (ad === 'rpc/gorevlerim') return ver({ c: {}, stage: {}, gunluk: [], bonus: false, kalan: 5000, msgs: [] });
    if (ad === 'rpc/geri_bildirimler') return ver(S.bildirimler || []);
    if (ad === 'rpc/hesap_durumu') return ver({ eposta: 'a@b.c', dogrulandi: true, apple: false });
    if (ad === 'rpc/reklam_durum') return ver({ sinir: 10, bugun: 0, miktar: 2500 });
    if (ad === 'rpc/sure_odul_al') return ver({ ok: true, odul: 1500, cip: S.me.cip + 1500 });
    if (/^rpc\//.test(ad)) return ver([]);
    return ver({});
  });
  if (opt.once) await opt.once(page);
  await page.goto('http://localhost:' + PORT + '/'); await page.waitForFunction(() => window.__R, null, { timeout: 40000 });
  if (!opt.acilis) { await page.evaluate(() => { window.__R.egitimGec(); window.__R.skip(); }); await page.waitForTimeout(opt.bekle || 2500); }
  page.yazi = () => page.evaluate(() => document.body.innerText); page.geri = async () => { const r = await page.evaluate(() => window.__R.geri()); await page.waitForTimeout(450); return r; };
  page.bas = async (t, o = {}) => { const l = page.getByText(t, { exact: o.exact !== false }); const k = o.son ? l.last() : l.nth(o.n || 0); const bb = await k.boundingBox(); if (!bb) throw new Error('yok: ' + t); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(o.bekle || 500); };
  page.cek = (ad) => page.screenshot({ path: '/home/claude/denet/s_' + ad + '.jpg', type: 'jpeg', quality: 72 });
  return page;
}
export function sayac() { const o = { hata: 0 }; o.ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  HATA ') + m + (c || x === undefined ? '' : ' → ' + JSON.stringify(x))); if (!c) o.hata++; }; return o; }
