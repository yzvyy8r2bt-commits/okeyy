// Robot oyuncular (sadece deneme için): bekleyen bir masaya oturur ve "usta" gibi oynar.
// Kurallar (kullanıcının ayarları):
//  - taş atmadan önce 2, 3 ya da 4 sn bekler; açtıktan sonra işlediği/indirdiği her taş için 1 sn daha
//  - kendi ilk turunda asla el açmaz, ikinci turundan itibaren açabiliyorsa açar (seri ya da çift)
//  - yüksek taş atmaz: elinde işe yaramayan en düşük taşı atar (işlek taş ve okey atmaz)
//  - usta: açtıktan sonra masadaki okeyi gerçek taşı koyup alır (okey çalma)
//  - usta: rekorlu masada 140-150 arası seriyle (ya da 6 çiftle) hemen açmaz, rekor için bekler;
//    deste azaldıysa ya da başka biri açtıysa son çare olarak elindekiyle açar
//  - usta: taş atarken sağdakinin yandan aldığı / attığı taşlardan tahmin yürütür, ona yarayacak taşı atmamaya çalışır
//    (sadece herkesin gördüğü bilgiler; rakip eli görülmez)
// Her hamleyi önce kendi görünümü üzerinde dener, işe yarıyorsa sunucuya gönderir.
// Kullanım: node test/robot.js <salon> <kaç robot> [masa no]
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
const URL = 'https://auldmowasprpkdlbnhnj.supabase.co';
const KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv';
const SALON = +process.argv[2] || 1, KAC = Math.min(3, +process.argv[3] || 2), MASA = +process.argv[4] || 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random() * a.length)];
for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'handEnd', 'gameEnd', 'handStart', 'discarded', 'ev', 'turn']) GM.H[k] = () => {};

async function misafir() {
  const r = await fetch(URL + '/auth/v1/signup', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' });
  const j = await r.json(); if (!j.access_token) throw new Error(JSON.stringify(j)); return { token: j.access_token, tur: {} };
}
async function istek(u, body) {
  const r = await fetch(URL + '/functions/v1/oyun', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + u.token, 'Content-Type': 'application/json', 'x-region': 'eu-central-1' }, body: JSON.stringify(body) });
  try { return await r.json(); } catch { return { ok: false, msg: 'HTTP ' + r.status }; }
}
async function oku(u, yol) { const r = await fetch(URL + '/rest/v1/' + yol, { headers: { apikey: KEY, Authorization: 'Bearer ' + u.token } }); return r.json(); }
const gorunum = async (u, masa) => { const [row] = await oku(u, 'masa_gorunum?masa=eq.' + masa + '&select=gorunum'); return row && row.gorunum; };

// ---------- akıl: görünüm üzerinde dene ----------
const G = () => GM.getG();
const me = () => G().players[0];
const raf = () => me().slots.map(t => (t ? t.id : null));
function load(v) { GM.importState(JSON.parse(JSON.stringify(v))); GM.setMe(0); }
// sırayla denenecek hamleler: her biri yerelde işe yaradıysa (durum değiştiyse) plana eklenir
function tryStep(plan, name, ...args) {
  const before = GM.exportState(), r0 = raf();
  const r = GM[name](...args);
  if (!r || r.ok === false || GM.exportState() === before) { GM.importState(before); GM.setMe(0); return false; }
  plan.push({ name, args, raf: r0 });
  return true;
}
// açabiliyorsa aç (önce seri, olmazsa çift); yarım açılış (limit tutmadı) kabul edilmez
// rekor beklesin mi: rekorlu masada, rekora az kalmışsa ve daha vakit varsa açmaz
function rekorBekle(kind, val) {
  const g = G(), pen = (g.cfg && g.cfg.pen) || {};
  if (pen.rekor === false) return false;
  const yakin = kind === 'seri' ? (val >= 140 && val < 151) : (val === 6);
  if (!yakin) return false;
  const sonCare = g.deck.length <= 14 || g.players.some((p, k) => k !== 0 && p.opened);   // deste bitiyor ya da başkası açtı
  return !sonCare;
}
// ---- okeyi zor alınacak yere koyma ----
// Bir taşın (renk, sayı) masada/atılanlarda/elimde kaç kopyası görünüyor (oyunda her taştan 2 tane var)
function gorunen(c, n) {
  const g = G(); let k = 0;
  const say = t => { if (t && !t.wild && !t.gost && t.c === c && t.n === n) k++; };
  for (const m of g.table) for (const it of m.items) say(it.t);
  for (const p of g.players) for (const t of (p.discards || [])) say(t);
  for (const t of me().slots) say(t);
  return k;
}
// okey bu (renk, sayı) yerine konursa rakibin alma riski: iki kopya da görünüyorsa 0
const tekRisk = (c, n) => { const v = gorunen(c, n); return v >= 2 ? 0 : v === 1 ? 0.5 : 1; };
// bir grup (ıstakadaki sırasıyla) içindeki okeylerin riski
function grupRisk(tiles) {
  const a = E.analyzeMeld(tiles); if (!a) return 9;
  let r = 0;
  a.items.forEach(it => {
    if (!it.t.wild) return;
    if (a.type === 'set') r += (a.items.length === 3 && a.items.filter(x => x.t.wild).length === 1) ? 0.05 : tekRisk(it.c, a.items[0].n);
    else r += tekRisk(it.c, it.n);
  });
  return r;
}
function grupDeger(groups) { let v = 0; for (const g of groups) { const a = E.analyzeMeld(g); if (!a) return -1; v += a.value; } return v; }
// okeyleri farklı yerlere koyan açılış seçenekleri: her okeyi sırayla 52 taşın her birinin yerine koyup
// en iyi diziliş aranır (okeyin gireceği her yer — var olan perler bozulup yeniden kurulsa bile — denenir)
function okeyliSecenekler(hand) {
  const W = hand.filter(t => t.wild); if (!W.length || W.length > 2) return [];
  const yuzler = []; for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) yuzler.push([c, n]);
  const out = [], gor = new Set();
  const dene = (sahte) => {   // sahte: Map(sahteTaş -> okey)
    const tiles = hand.map(t => { for (const [p, w] of sahte) if (w === t) return p; return t; });
    const plan = E.bestSeries(tiles);
    const geri = t => sahte.has(t) ? sahte.get(t) : t;
    const groups = plan.melds.map(m => m.items.map(i => geri(i.t)));
    const left = plan.leftover.map(geri);
    const key = groups.map(g => g.map(t => t.id).join(',')).sort().join('|');
    if (gor.has(key)) return; gor.add(key);
    const v = grupDeger(groups); if (v < 0) return;
    // okeyli 3'lü kütün eksik rengi zaten elimdeyse o taş sonra pere işlenir, küt 4'lü olur ve okey kolay alınır
    let ek = 0;
    for (const g of groups) {
      const a = E.analyzeMeld(g);
      if (!a || a.type !== 'set' || a.items.length !== 3 || !g.some(t => t.wild)) continue;
      const renk = g.filter(t => !t.wild).map(t => t.c);
      if (left.some(t => !t.wild && t.n === a.items[0].n && !renk.includes(t.c))) ek += 0.95;
    }
    out.push({ groups, left, deger: v, risk: groups.reduce((r, g) => r + grupRisk(g), 0) + ek + 0.3 * left.filter(t => t.wild).length });
  };
  dene(new Map());   // okeyler serbest (motorun kendi seçimi)
  for (const [c, n] of yuzler) {
    const p1 = { id: -501, c, n, wild: false, fake: false };
    if (W.length === 1) { dene(new Map([[p1, W[0]]])); continue; }
    dene(new Map([[p1, W[0]]]));   // ikinci okey serbest
    for (const [c2, n2] of yuzler) dene(new Map([[p1, W[0]], [{ id: -502, c: c2, n: n2, wild: false, fake: false }, W[1]]]));
  }
  return out;
}
// okeyli açılışı en az riskli yerleşimle yapmaya çalış. Rekor kovalıyorsa ya da el bitiyorsa en yüksek sayı yeterli.
function okeyliAc(plan) {
  const P = me(), hand = P.slots.filter(Boolean);
  if (!hand.some(t => t.wild)) return false;
  const pen = (G().cfg && G().cfg.pen) || {};
  const sec = okeyliSecenekler(hand);
  if (!sec.length) return false;
  const enIyi = sec.reduce((a, b) => (b.deger > a.deger ? b : a));
  if (pen.rekor !== false && enIyi.deger >= 151) return false;   // rekor: en yüksek açılış
  if (enIyi.left.length <= 1) return false;                         // el bitiyor: okeyin yeri önemsiz
  const uygun = sec.filter(x => x.deger >= 101).sort((a, b) => (a.risk - b.risk) || (b.deger - a.deger));
  for (const s of uygun.slice(0, 400)) {
    const before = GM.exportState();
    const slots = E.arrangeSlots(s.groups.concat(s.left.length ? [E.sortTiles(s.left)] : []));
    if (!slots || slots.length !== P.slots.length) { continue; }
    me().slots = slots;
    const r0 = raf(), r = GM.hOpen('seri', true);
    // ıstakaya sığdırırken gruplar birleşip okey başka yere geçmiş olabilir: masadaki gerçek riski kontrol et
    const gercek = () => G().table.filter(m => m.owner === 0 && m.kind === 'series' && m.items.some(i => i.t.wild)).reduce((a, m) => a + grupRisk(m.items.map(i => i.t)), 0);
    if (r && r.ok !== false && me().opened && !me().pend && gercek() <= s.risk + 0.01) {
      if (rekorBekle('seri', me().openVal)) { GM.importState(before); GM.setMe(0); return false; }
      console.log('okeyli açılış: değer ' + s.deger + ' (en yüksek ' + enIyi.deger + '), risk ' + s.risk.toFixed(2));
      plan.push({ name: 'hOpen', args: ['seri', true], raf: r0 }); return true;
    }
    GM.importState(before); GM.setMe(0);
  }
  return false;
}
// açtıktan sonra yeni per indirirken: okey varsa en az riskli yerleşimle diz (el bitiyorsa en çok taş indiren)
function okeyliDiz() {
  const P = me(), hand = P.slots.filter(Boolean);
  const sec = hand.some(t => t.wild) ? okeyliSecenekler(hand) : [];
  if (!sec.length) { GM.hArrange('seri'); return; }
  const bitir = sec.filter(x => x.left.length <= 1);
  const s = bitir.length ? bitir.sort((a, b) => b.deger - a.deger)[0] : sec.sort((a, b) => (a.risk - b.risk) || (a.left.length - b.left.length) || (b.deger - a.deger))[0];
  const slots = E.arrangeSlots(s.groups.concat(s.left.length ? [E.sortTiles(s.left)] : []));
  if (slots && slots.length === P.slots.length) P.slots = slots; else GM.hArrange('seri');
}
// Çift dizilimi: okeyi boşa harcama. Doğal çiftler + (uygunsa) yandan alınan taşın çifti;
// okeyli çift sadece açmak için gerekiyorsa (need) ya da el bitiyorsa.
function ciftDiz(need) {
  GM.hArrange('cift');
  const P = me(), hand = P.slots.filter(Boolean);
  const wild = t => E.pj(t);
  const bp = E.bestPairs(hand);
  if (hand.length - bp.pairs.length * 2 <= 1) return;   // hepsi iniyor: el biter
  const side = P.sideTile && !P.sideUsed ? hand.find(t => t.id === P.sideTile.id) : null;
  const kalan = hand.slice(), groups = [];
  const al = arr => { for (const t of arr) kalan.splice(kalan.indexOf(t), 1); groups.push(arr); };
  if (side && !wild(side)) {
    const es = kalan.find(x => x !== side && !wild(x) && x.c === side.c && x.n === side.n);
    if (es) al([side, es]);
    else if (GM.okeyleYanUygun(side)) { const w = kalan.find(x => wild(x) && !x.gost); if (w) al([side, w]); }
  }
  if (need > 0 && !P.opened && !groups.length) {
    // yandan taş yok: oyunun bot planına göre aç (okeyi sakla / rekor için kullan); null = bekle
    const pl = GM.ciftAcisPlani(P, hand, need);
    if (!pl) return false;
    for (const pr of pl) al(pr);
  } else for (const pr of E.bestPairs(kalan.filter(t => !wild(t))).pairs) al(pr);
  // açmak için eksik kalırsa okeyle tamamla (en yüksek tekli taşla)
  while (groups.length < need) {
    const w = kalan.find(wild); if (!w) break;
    const tek = kalan.filter(t => !wild(t)).sort((a, b) => b.n - a.n)[0];
    if (!tek) break;
    al([tek, w]);
  }
  const rest = E.sortTiles(kalan);
  const slots = E.arrangeSlots(groups.concat(rest.length ? (rest.length === 2 ? [[rest[0]], [rest[1]]] : [rest]) : []));
  if (slots && slots.length === P.slots.length) P.slots = slots;
  return true;
}
function tryOpen(plan) {
  if (okeyliAc(plan)) return true;
  for (const kind of ['seri', 'cift']) {
    const before = GM.exportState();
    if (kind === 'cift') { if (ciftDiz(GM.pairsNeed(0)) === false) continue; } else GM.hArrange(kind);
    const r0 = raf(), r = GM.hOpen(kind, true);
    if (r && r.ok !== false && me().opened && !me().pend) {
      if (rekorBekle(kind, me().openVal)) { console.log('rekor için bekliyor (' + kind + ' ' + me().openVal + ')'); GM.importState(before); GM.setMe(0); return false; }
      plan.push({ name: 'hOpen', args: [kind, true], raf: r0 }); return true;
    }
    GM.importState(before); GM.setMe(0);
  }
  return false;
}
// masadaki okeyleri gerçek taşı koyarak al (önce rakiplerin perlerinden: onlara ceza yazılır)
function trySwaps(plan) {
  const P = me(), g = G();
  if (!P.opened) return false;
  let any = false;
  for (let guard = 0; guard < 4; guard++) {
    let done = false;
    const melds = g.table.slice().sort((a, b) => ((a.owner === 2) - (b.owner === 2)));
    for (const m of melds) {
      for (const t of me().slots.filter(Boolean)) {
        if (t.wild) continue;
        const idx = E.findSwapIdx(m, t);
        if (idx < 0) continue;
        if (tryStep(plan, 'hSwap', t.id, m.id, idx)) { done = true; any = true; break; }
      }
      if (done) break;
    }
    if (!done) break;
  }
  return any;
}
// açtıktan sonra: yeni per/çift indir, masadaki perlere işle
function tryLay(plan) {
  const P = me();
  if (!P.opened) return;
  trySwaps(plan);
  for (let k = 0; k < 4; k++) {
    let any = false;
    if (P.openKind === 'cift' || GM.canPairLay(P)) { ciftDiz(0); any = tryStep(plan, 'hProcessPairs') || any; }
    if (P.openKind === 'seri') { okeyliDiz(); any = tryStep(plan, 'hLay') || any; }
    any = tryStep(plan, 'hProcessAll') || any;
    if (!any) break;
  }
}
// sağdaki oyuncu (sıradaki, koltuk 1) için tehlike tahmini — sadece herkesin görebildiği bilgilerle:
// yandan aldığı taşlar, attığı taşlar, deste. Rakibin eli görülmez (hile yok).
function tehlike(t, hafiza) {
  const g = G(), sag = g.players[1];
  let d = 0;
  for (const a of (hafiza && hafiza.alinan) || []) {
    if (a.c === t.c && a.n === t.n) d += 4;
    else if (a.c === t.c && Math.abs(a.n - t.n) <= 2) d += 3;
    else if (a.n === t.n) d += 3;
  }
  for (const x of sag.discards || []) {
    if (x.n === t.n && x.c !== t.c) d -= 1;          // o sayıyı toplamıyor
    if (x.c === t.c && Math.abs(x.n - t.n) <= 1) d -= 1;   // o rengin o bölgesini toplamıyor
  }
  // çift açtıysa eşi çıkmamış her taş ona çift verir; eşi çıkmış (ölü) taş güvenli
  if (sag.opened && sag.openKind === 'cift') d += GM.ikizCikti(t) ? -2 : 3;
  else if (!sag.opened && !GM.ikizCikti(t)) d += 1;
  if (g.deck.length <= 15) d *= 2;                    // sona doğru daha dikkatli
  return d;
}
// atılacak taş: perde/çiftte olmayan, işlek olmayan, okey olmayan; sağdakine en az yarayacak en düşük taş
function chooseDiscard(hafiza) {
  const P = me(), g = G(), hand = P.slots.filter(Boolean);
  if (hand.length === 1) return hand[0];
  GM.hArrange(P.opened && P.openKind === 'cift' ? 'cift' : 'seri');
  const an = E.rackAnalysis(P.slots);
  const inUse = t => an.meldIds.has(t.id) || (P.openKind === 'cift' && an.pairIds.has(t.id));
  const wrong = t => g.table.length && E.isWrongDiscard(t, g.table);
  const near = t => hand.filter(x => x !== t && !x.wild && ((x.c === t.c && Math.abs(x.n - t.n) <= 2) || (x.n === t.n && x.c !== t.c))).length;
  const yanEsi = t => P.sideTile && P.sideUsed && t.id !== P.sideTile.id && t.c === P.sideTile.c && t.n === P.sideTile.n;   // yandan aldığının aynısı o tur atılmaz
  const pool = hand.filter(t => !t.wild && !wrong(t) && !yanEsi(t) && !(P.sideTile && P.sideTile.id === t.id && !P.sideUsed));
  const free = pool.filter(t => !inUse(t));
  const list = (free.length ? free : pool.length ? pool : hand).slice();
  const dz = new Map(list.map(t => [t.id, Math.max(0, tehlike(t, hafiza))]));
  // ceza riski: sağdaki açmadıysa "yandan açma", açtıysa "her taş" cezası. Risk yoksa ve el açıldıysa büyük taşı at
  // (elde kalan sayı ceza yazılır); risk varsa küçük taşı at (13 işlenirse 130 ceza).
  const sag = g.players[(P.i + 1) % 4], pen = (g.cfg && g.cfg.pen) || {};
  const cezaAcik = sag.opened ? !!pen.herTas : !!pen.yanAc;
  const buyukAt = P.opened && !cezaAcik;
  list.sort((a, b) => (dz.get(a.id) - dz.get(b.id)) || (buyukAt ? b.n - a.n : a.n - b.n) || (near(a) - near(b)));
  return list[0];
}
// bir turun planı (taş çekildikten sonra)
function planTurn(allowOpen) {
  const plan = [];
  if (!me().opened && allowOpen) tryOpen(plan);
  tryLay(plan);
  return plan;
}

async function robotTurn(u, masa, v) {
  const key = v.handNo;
  // hafıza: son attığım taş sağdaki tarafından yandan alındıysa not et (atılanlar listemden eksilmiştir)
  u.hafiza = u.hafiza && u.hafiza.el === key ? u.hafiza : { el: key, alinan: [], son: null };
  if (u.hafiza.son) { const ds = v.players[0].discards || []; const l = ds[ds.length - 1]; if (!l || l.id !== u.hafiza.son.id) u.hafiza.alinan.push(u.hafiza.son); u.hafiza.son = null; }
  u.tur[key] = (u.tur[key] || 0) + 1;
  const allowOpen = u.tur[key] >= 2;   // kendi ilk turunda asla açmaz
  load(v);
  if (GM.canAnnounce(me())) { await istek(u, { a: 'hamle', masa, ad: 'announceGost', args: [0] }); }
  let opened = false, islenen = 0;
  if (v.phase === 'draw') {
    // yandan alınan taş işe yarıyorsa (bu tur kullanılabiliyorsa) yandan al, yoksa desteden çek
    let side = false;
    const prev = G().players[3];
    if (prev.discards.length && (me().opened || allowOpen)) {
      load(v);
      const r = GM.hDraw('side');
      if (r && r.ok !== false) {
        const st = me().sideTile;
        planTurn(allowOpen); side = me().sideUsed;
        // sadece okeyle çift yapıp ceza yazdırmak için yandan alma (eşi çıkmadıysa ve taş 5'ten küçükse)
        if (side && st && !GM.okeyleYanUygun(st)) {
          const m = G().table.find(x => x.items.some(it => it.t && it.t.id === st.id));
          if (m && m.kind === 'pair' && m.items.some(it => E.pj(it.t))) side = false;
        }
      }
    }
    await sleep(800 + Math.random() * 700);
    const d = await istek(u, { a: 'hamle', masa, ad: 'hDraw', args: [side ? 'side' : 'deck'] });
    if (!d.ok || !d.r.ok) { console.log(u.ad, 'çekemedi:', d.msg || d.r.msg); return; }
    v = d.gorunum;
  }
  // el aç / indir / işle
  load(v);
  const plan = planTurn(allowOpen);
  if (plan.length) {
    await sleep(1500 + Math.random() * 1500);
    for (const st of plan) {
      const r = await istek(u, { a: 'hamle', masa, ad: st.name, args: st.args, raf: st.raf });
      if (!r.ok || !r.r.ok) { console.log(u.ad, st.name, 'olmadı:', r.msg || r.r.msg); break; }
      if (st.name === 'hOpen') { opened = true; console.log(u.ad, 'el açtı (' + st.args[0] + ')'); }
      else { const once = v.players[0].slots.filter(Boolean).length; islenen += Math.max(0, once - r.gorunum.players[0].slots.filter(Boolean).length); }
      v = r.gorunum;
    }
  }
  // bekle, sonra at: 2-4 sn + işlenen taş başına 1 sn
  await sleep((pick([2, 3, 4]) + islenen) * 1000);
  v = await gorunum(u, masa);
  if (!v || v.turn !== 0 || v.phase !== 'discard') return;
  load(v);
  if (me().sideTile && !me().sideUsed) { await istek(u, { a: 'hamle', masa, ad: 'hReturnSide', args: [], raf: raf() }); v = await gorunum(u, masa); if (v.phase === 'draw') { const d = await istek(u, { a: 'hamle', masa, ad: 'hDraw', args: ['deck'] }); v = d.gorunum; } load(v); }
  if (me().pend) { await istek(u, { a: 'hamle', masa, ad: 'hRegather', args: [], raf: raf() }); v = await gorunum(u, masa); load(v); }
  const t = chooseDiscard(u.hafiza);
  u.hafiza.son = { id: t.id, c: t.c, n: t.n };
  const r = await istek(u, { a: 'hamle', masa, ad: 'hDiscard', args: [t.id], raf: raf() });
  if (!r.ok || !r.r.ok) {   // olmadıysa elindeki başka bir taşı dene
    console.log(u.ad, 'atamadı:', r.msg || r.r.msg);
    for (const x of me().slots.filter(Boolean).sort((a, b) => a.n - b.n)) { const r2 = await istek(u, { a: 'hamle', masa, ad: 'hDiscard', args: [x.id] }); if (r2.ok && r2.r.ok) break; }
  } else if (me().slots.filter(Boolean).length === 1) console.log(u.ad, 'ELİ BİTİRDİ');
}

if (require.main !== module) module.exports = { load, planTurn, chooseDiscard, me, raf, G };
else (async () => {
  const R = [];
  for (let k = 0; k < KAC; k++) { const u = await misafir(); const g = await istek(u, { a: 'giris' }); u.ad = g.oyuncu.ad; R.push(u); }
  console.log('Robotlar:', R.map(r => r.ad).join(', '));
  let masa = MASA;
  for (let t = 0; !masa && t < 600; t++) {
    const l = await oku(R[0], 'masalar?select=id,isim&durum=eq.bekliyor&salon=eq.' + SALON + '&order=id.desc&limit=5');
    const m = (l || []).find(x => x.isim.filter(Boolean).length + KAC <= 4) || null;
    if (m) masa = m.id; else { if (t % 10 === 0) console.log('Uygun bekleyen masa yok, bekliyorum…'); await sleep(3000); }
  }
  if (!masa) { console.log('Masa bulunamadı.'); return; }
  for (const u of R) {
    for (let t = 0; t < 60; t++) {   // çip yetmezse (yükleme bekleniyor) 3 dk boyunca tekrar dener
      const o = await istek(u, { a: 'otur', masa }); console.log(u.ad, o.ok ? 'oturdu (koltuk ' + o.koltuk + ')' : o.msg);
      if (o.ok || !/çip/i.test(o.msg || '')) break; await sleep(3000);
    }
  }
  const bas = Date.now();
  while (Date.now() - bas < 45 * 60e3) {
    const [m] = await oku(R[0], 'masalar?id=eq.' + masa + '&select=durum');
    if (!m) { console.log('Masa silindi.'); return; }
    if (m.durum === 'bitti') { console.log('Oyun bitti.'); return; }
    if (m.durum === 'bekliyor') { await sleep(2000); continue; }
    for (const u of R) {
      const v = await gorunum(u, masa);
      if (v && v.phase === 'over' && !v.finished && u.hazir !== v.handNo) { u.hazir = v.handNo; await sleep(1500); await istek(u, { a: 'hazir', masa }); continue; }
      if (!v || v.phase === 'over' || v.turn !== 0) continue;
      try { await robotTurn(u, masa, v); } catch (e) { console.log(u.ad, 'HATA', e.message); }
    }
    await sleep(700);
  }
})().catch(e => console.log('HATA', e.message));
