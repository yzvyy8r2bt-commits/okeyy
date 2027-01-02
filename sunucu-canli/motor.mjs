// OTOMATİK ÜRETİLDİ (sunucu/paketle.js) — elle değiştirme. Kaynak: mobil/src/engine.js + game.js
/* =====================================================================
   101 OKEY MOTORU  (saf mantık, DOM yok)
   Taş: {id, c:0-3, n:1-13, fake:bool, wild:bool}
   c: 0 Kırmızı, 1 Siyah, 2 Mavi, 3 Sarı
   wild  = gerçek Okey (joker)  -> her taşın yerine geçer
   fake  = Sahte Okey           -> okey taşının yüzüyle (c,n) doğal taş gibi davranır
   ===================================================================== */
const COLOR_NAMES = ['Kırmızı', 'Siyah', 'Mavi', 'Sarı'];
const COLS = 15;            // ıstaka sütunu
const ROWS = 2;             // ıstaka sırası
let RNG = Math.random;
function setRng(f) { RNG = f; }
function rand() { return RNG(); }
function mulberry(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(RNG() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function tileName(t) {
  if (t.fake) return 'Sahte Okey';
  return COLOR_NAMES[t.c] + ' ' + t.n;
}
function faceName(c, n) { return COLOR_NAMES[c] + ' ' + n; }

/* ---------- Deste ve dağıtım ---------- */
function makeDeck() {
  const tiles = []; let id = 0;
  for (let copy = 0; copy < 2; copy++)
    for (let c = 0; c < 4; c++)
      for (let n = 1; n <= 13; n++)
        tiles.push({ id: id++, c, n, fake: false, wild: false });
  tiles.push({ id: id++, c: -1, n: 0, fake: true, wild: false });
  tiles.push({ id: id++, c: -1, n: 0, fake: true, wild: false });
  return tiles; // 106 taş
}

// starter 22 taş, diğerleri 21 taş. Kalan: 106 - 1 (gösterge) - 85 = 20
function dealHand(starter) {
  const deck = shuffle(makeDeck());
  let g;
  for (;;) {
    g = deck.pop();
    if (!g.fake) break;                       // gösterge sahte okey olamaz
    deck.splice(Math.floor(RNG() * (deck.length + 1)), 0, g);
  }
  const okey = { c: g.c, n: g.n === 13 ? 1 : g.n + 1 };
  g.wild = false;
  for (const t of deck) {
    if (t.fake) { t.c = okey.c; t.n = okey.n; t.wild = false; }
    else t.wild = (t.c === okey.c && t.n === okey.n);
  }
  const hands = [];
  for (let i = 0; i < 4; i++) {
    const cnt = i === starter ? 22 : 21;
    hands.push(deck.splice(deck.length - cnt, cnt));
  }
  return { deck, gosterge: g, okey, hands };
}

/* ---------- Per analizi ---------- */
// Seri (aynı renk ardışık). 1 yalnızca başta (1-2-3) olabilir, 12-13-1 geçersiz; 1 her zaman 1 puan.
function analyzeRun(tiles) {
  const len = tiles.length;
  if (len < 3 || len > 13) return null;
  const wilds = tiles.filter(t => t.wild);
  const real = tiles.filter(t => !t.wild);
  if (real.length < 1) return null;
  const color = real[0].c;
  for (const t of real) if (t.c !== color) return null;
  const pos = real.map(t => ({ t, p: t.n })).sort((a, b) => a.p - b.p);
  for (let i = 1; i < pos.length; i++) if (pos[i].p === pos[i - 1].p) return null;
  const mn = pos[0].p, mx = pos[pos.length - 1].p;
  const gaps = (mx - mn + 1) - pos.length;
  if (gaps > wilds.length) return null;
  let extra = wilds.length - gaps, lo = mn, hi = mx;
  const addHi = Math.min(extra, 13 - hi); hi += addHi; extra -= addHi;
  const addLo = Math.min(extra, lo - 1); lo -= addLo; extra -= addLo;
  if (extra > 0) return null;
  const byP = new Map(pos.map(x => [x.p, x.t]));
  const wq = wilds.slice();
  const items = [];
  for (let p = lo; p <= hi; p++) items.push({ t: byP.get(p) || wq.shift(), c: color, n: p, p });
  return { kind: 'series', type: 'run', items, value: items.reduce((s, i) => s + i.p, 0) };
}
// Küt (aynı sayı, farklı renkler), 3 veya 4 taş
function analyzeSet(tiles) {
  const len = tiles.length;
  if (len < 3 || len > 4) return null;
  const real = tiles.filter(t => !t.wild), wilds = tiles.filter(t => t.wild);
  if (!real.length) return null;
  const n = real[0].n;
  for (const t of real) if (t.n !== n) return null;
  const cols = real.map(t => t.c);
  if (new Set(cols).size !== cols.length) return null;
  const missing = [0, 1, 2, 3].filter(c => !cols.includes(c));
  if (wilds.length > missing.length) return null;
  const items = real.map(t => ({ t, c: t.c, n }));
  wilds.forEach((w, i) => items.push({ t: w, c: missing[i], n }));
  items.sort((a, b) => a.c - b.c);
  return { kind: 'series', type: 'set', items, value: n * len };
}
function analyzeMeld(tiles) {
  // 1 gerçek taş + 2 okey: taşın yeri perin türünü belirler.
  // Gerçek taş en soldaysa yukarı doğru seri (ör. siyah 10-11-12), ortada ya da sağdaysa aynı sayı peri (küt).
  if (tiles.length === 3 && tiles.filter(t => t.wild).length === 2) {
    const ri = tiles.findIndex(t => !t.wild), real = tiles[ri];
    if (ri === 0 && real.n <= 11) return analyzeRun(tiles);
    return analyzeSet(tiles);
  }
  const r = analyzeRun(tiles), s = analyzeSet(tiles);
  if (r && s) return r.value >= s.value ? r : s;
  return r || s;
}
// Istakadaki seri: taşlar sırayla dizilmeli (7-8-9 ya da 9-8-7 sayılır, 7-9-8 sayılmaz).
// Okeyin değeri durduğu yere göre belli olur: 7-okey-9 → okey 8.
function orderedRun(tiles) {
  const len = tiles.length;
  if (len < 3 || len > 13) return null;
  let start = null, color = null;
  for (let k = 0; k < len; k++) {
    const t = tiles[k]; if (t.wild) continue;
    if (color === null) color = t.c; else if (t.c !== color) return null;
    const st = t.n - k;
    if (start === null) start = st; else if (st !== start) return null;
  }
  if (start === null || start < 1 || start + len - 1 > 13) return null;
  const items = tiles.map((t, k) => ({ t, c: color, n: start + k, p: start + k }));
  return { kind: 'series', type: 'run', items, value: items.reduce((a, i) => a + i.p, 0) };
}
// Masaya inen 6 ve üzeri taşlı seri bölünür: 6 → 3+3, 7 → 4+3, 8 → 4+4, 9 → 5+4, 10 → 5+5; hiçbir parça 6 taş olmaz (11 ve üstü üçe bölünür).
// Aynı sayı peri (küt) zaten en fazla 4 taştır. Sonradan işlenerek uzayan seri bölünmez.
// SERI_BOL[taş sayısı]: ikinci (ve üçüncü) parçanın kaçıncı taştan başladığı
const SERI_BOL = Array.from({ length: 14 }, (_, n) => { const kac = Math.ceil(n / 5), out = []; if (n > 5) for (let q = 0, i = 0; q < kac - 1; q++) { i += Math.ceil((n - i) / (kac - q)); out.push(i); } return out; });
function seriBol(m) {
  const n = m.items.length;
  if (m.type !== 'run' || n < 6) return [m];
  const its = m.items.slice().sort((x, y) => x.p - y.p), yer = [0].concat(SERI_BOL[n], n);
  return yer.slice(1).map((son, q) => { const par = its.slice(yer[q], son); return Object.assign({}, m, { items: par, value: par.reduce((s, x) => s + x.p, 0) }); });
}
function rackMeld(tiles) {
  if (tiles.length === 3 && tiles.filter(t => t.wild).length === 2) {
    const ri = tiles.findIndex(t => !t.wild);
    if (ri === 0 && tiles[0].n <= 11) return orderedRun(tiles);
    if (ri === 2 && tiles[2].n <= 11) return orderedRun(tiles.slice().reverse());   // 9-okey-okey ters: 11-10-9 değil, okey-okey-9 = 9,10,11 tersten
    return analyzeSet(tiles);
  }
  // seri soldan sağa artan (7-8-9) ya da azalan (9-8-7) olabilir; karışık (7-9-8) sayılmaz
  const r = orderedRun(tiles) || orderedRun(tiles.slice().reverse()), s = analyzeSet(tiles);
  if (r && s) return r.value >= s.value ? r : s;
  return r || s;
}
// Yan yana duran bir grubu en iyi şekilde perlere böl (aradaki tek taşları atlayabilir)
function parseGroup(g) {
  // Yan yana duran grubun TÜM taşları perlere bölünebilmeli; araya karışan alakasız (okey olmayan) taş varsa grup per sayılmaz.
  // Okey (joker) taşı artıkta kalabilir: ör. 4'lü küte ya da 13'lük seriye bitişik fazladan okey peri bozmaz.
  const n = g.length;
  const dp = new Array(n + 1).fill(-1), from = new Array(n + 1).fill(null);
  dp[0] = 0;
  for (let i = 1; i <= n; i++) {
    if (g[i - 1].wild && dp[i - 1] >= 0) { dp[i] = dp[i - 1]; from[i] = { skip: true }; }
    for (let j = i - 3; j >= 0 && i - j <= 13; j--) {
      if (dp[j] < 0) continue;
      const a = rackMeld(g.slice(j, i));
      if (a && dp[j] + a.value >= dp[i]) { dp[i] = dp[j] + a.value; from[i] = { j, a }; }   // eşitlikte uzun per: yan yana 9 taş üç ayrı per değil tek seridir (masada seriBol böler)
    }
  }
  if (n === 0 || dp[n] < 0) return { melds: [], value: 0 };
  const melds = []; let i = n;
  while (i > 0) { const f = from[i]; if (f.skip) i--; else { melds.unshift(f.a); i = f.j; } }
  return { melds, value: dp[n] };
}
/* ---------- Çift ---------- */
// Çiftte joker gibi davranan taş: okey ya da "gösterge bende" denmiş gösterge
function pj(t) { return !!(t && (t.wild || t.gost)); }
function isPair(a, b) {
  if (pj(a) || pj(b)) return true;
  return a.c === b.c && a.n === b.n;
}
function parsePairsInGroup(g) {
  // Yan yana grubun tüm taşları ikişerli çift olmalı; alakasız (okey olmayan) taş varsa grup çift sayılmaz, artıkta kalan okey sorun olmaz
  const pairs = []; let i = 0;
  while (i < g.length) {
    if (i + 1 < g.length && isPair(g[i], g[i + 1])) { pairs.push([g[i], g[i + 1]]); i += 2; }
    else if (pj(g[i])) i++;
    else return [];
  }
  return pairs;
}
// Sadece DEĞER (perleri kurmadan): ortak hafızalı, ileri bakışta binlerce kez çağrılır. bestSeries(tiles).value ile birebir aynı.
// (25 Aralık 2026: iç içe fonksiyonlar açıldı, aynı sonuç ~3 kat hızlı)
const SD_C = new Uint8Array(60), SD_N = 1 << 17, SD_K1 = new Int32Array(SD_N), SD_K2 = new Int32Array(SD_N), SD_V = new Int16Array(SD_N);
const SD_A = new Int32Array(60), SD_B = new Int32Array(60); { let r = 987654321; const x = () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return r | 0; }; for (let i = 0; i < 60; i++) { SD_A[i] = x() | 1; SD_B[i] = x() | 1; } }
let SD_H = 0, SD_Q = 0;
function sdKur(tiles) { const C = SD_C; C.fill(0); let h = 0, q = 0, w = 0; for (const t of tiles) { if (t.wild) w++; else { const i = t.c * 13 + t.n - 1; C[i]++; h = (h + SD_A[i]) | 0; q = (q + SD_B[i]) | 0; } } SD_H = h; SD_Q = q; return w; }
function sdAyni(x, y, z, n, w, f, g, e) {   // f + x + y + z (aynı sayı) + okeyler
  const C = SD_C, kk = 1 + (x >= 0 ? 1 : 0) + (y >= 0 ? 1 : 0) + (z >= 0 ? 1 : 0); if (kk + w < 3) return 0;
  if (x >= 0) { C[x]--; g = (g - SD_A[x]) | 0; e = (e - SD_B[x]) | 0; } if (y >= 0) { C[y]--; g = (g - SD_A[y]) | 0; e = (e - SD_B[y]) | 0; } if (z >= 0) { C[z]--; g = (g - SD_A[z]) | 0; e = (e - SD_B[z]) | 0; }
  let b = 0; for (let wu = kk < 3 ? 3 - kk : 0, son = w < 4 - kk ? w : 4 - kk; wu <= son; wu++) { const v = n * (kk + wu) + sdCoz(w - wu, f, g, e); if (v > b) b = v; }
  if (x >= 0) C[x]++; if (y >= 0) C[y]++; if (z >= 0) C[z]++; return b;
}
function sdCoz(w, st, h, q) {
  const C = SD_C; let f = st; while (f < 52 && C[f] === 0) f++;
  if (f >= 52) return 0;
  const k1 = (h + w * 40503) | 0, k2 = (q + w * 30011 + 1) | 0, ix = (k1 ^ (k1 >>> 15)) & (SD_N - 1); if (SD_K1[ix] === k1 && SD_K2[ix] === k2 && SD_V[ix] > 0) return SD_V[ix] - 1;
  C[f]--; const hf = (h - SD_A[f]) | 0, qf = (q - SD_B[f]) | 0; let best = sdCoz(w, f, hf, qf), v;
  const c = (f / 13) | 0, n = f - c * 13 + 1;
  let a = -1, b = -1, d = -1;
  for (let x = f + 13; x < 52; x += 13) if (C[x] > 0) { if (a < 0) a = x; else if (b < 0) b = x; else d = x; }
  if (w > 1) { v = sdAyni(-1, -1, -1, n, w, f, hf, qf); if (v > best) best = v; }
  if (a >= 0) {
    if (w > 0) { v = sdAyni(a, -1, -1, n, w, f, hf, qf); if (v > best) best = v; }
    if (b >= 0) {
      if (w > 0) { v = sdAyni(b, -1, -1, n, w, f, hf, qf); if (v > best) best = v; }
      v = sdAyni(a, b, -1, n, w, f, hf, qf); if (v > best) best = v;
      if (d >= 0) { if (w > 0) { v = sdAyni(d, -1, -1, n, w, f, hf, qf); if (v > best) best = v; } v = sdAyni(a, d, -1, n, w, f, hf, qf); if (v > best) best = v; v = sdAyni(b, d, -1, n, w, f, hf, qf); if (v > best) best = v; v = sdAyni(a, b, d, n, w, f, hf, qf); if (v > best) best = v; }
    }
  }
  const t0 = c * 13 - 1;
  for (let s0 = n, alt = n - w > 1 ? n - w : 1; s0 >= alt; s0--) {
    let wu = n - s0, val = (s0 + n) * (n - s0 + 1) / 2, len = n - s0 + 1, g = hf, e = qf;
    if (len >= 3) { v = val + sdCoz(w - wu, f, g, e); if (v > best) best = v; }
    let al = 0;
    for (let p = n + 1; p <= 13; p++) {
      const x = t0 + p;
      if (C[x] > 0) { C[x]--; g = (g - SD_A[x]) | 0; e = (e - SD_B[x]) | 0; al |= 1 << p; } else if (wu < w) wu++; else break;
      val += p; len++;
      if (len >= 3) { v = val + sdCoz(w - wu, f, g, e); if (v > best) best = v; }
    }
    for (let p = n + 1; al >> p; p++) if (al & (1 << p)) C[t0 + p]++;
  }
  C[f]++; SD_K1[ix] = k1; SD_K2[ix] = k2; SD_V[ix] = best + 1; return best;
}
function seriDeger(tiles) { const w = sdKur(tiles); return sdCoz(w, 0, SD_H, SD_Q); }
// sira: okeyin yanına gidecek tek taşların sırası (yalnız botlar verir); verilmezse en yüksek sayı
function bestPairs(tiles, sira) {
  const byFace = new Map(), wilds = [], pairs = [], singles = [];
  for (const t of tiles) {
    if (pj(t)) { wilds.push(t); continue; }
    const k = t.c * 13 + t.n;
    if (!byFace.has(k)) byFace.set(k, []);
    byFace.get(k).push(t);
  }
  for (const arr of byFace.values()) {
    while (arr.length >= 2) pairs.push([arr.pop(), arr.pop()]);
    if (arr.length) singles.push(arr[0]);
  }
  singles.sort(sira || ((a, b) => b.n - a.n));
  const w = wilds.slice(); if (sira) w.sort((a, b) => !!a.wild - !!b.wild);   // en garanti taş gösterge jokerine değil okeye gider
  while (w.length && singles.length) pairs.push([singles.shift(), w.pop()]);
  if (w.length >= 2) pairs.push([w.pop(), w.pop()]);
  return { pairs, leftover: singles.concat(w) };
}

// Sadece çift SAYISI (çiftleri kurmadan): bestPairs(tiles).pairs.length ile birebir aynı; ileri bakışta binlerce kez çağrılır
const CS_N = new Uint8Array(53);
function ciftSay(tiles) {
  CS_N.fill(0); let j = 0, cift = 0, tek = 0;
  for (const t of tiles) { if (pj(t)) j++; else if (++CS_N[t.c * 13 + t.n - 1] % 2 === 0) { cift++; tek--; } else tek++; }
  const u = Math.min(j, tek); return cift + u + (j - u >= 2 ? 1 : 0);
}
/* ---------- Istaka analizi (yan yana duran gruplar = per) ---------- */
function rackAnalysis(slots) {
  const melds = [], pairs = [];
  let points = 0;
  const meldIds = new Set(), pairIds = new Set();
  for (let r = 0; r < slots.length / COLS; r++) {
    let g = [];
    const flush = () => {
      if (!g.length) return;
      const pr = parseGroup(g);
      for (const m of pr.melds) { melds.push(m); points += m.value; for (const it of m.items) meldIds.add(it.t.id); }
      for (const p of parsePairsInGroup(g)) { pairs.push(p); pairIds.add(p[0].id); pairIds.add(p[1].id); }
      g = [];
    };
    for (let c = 0; c < COLS; c++) {
      const t = slots[r * COLS + c];
      if (t) g.push(t); else flush();
    }
    flush();
  }
  return { melds, points, pairs, meldIds, pairIds };
}

/* ---------- En iyi seri dizilimi (DFS + önbellek) ---------- */
const BS_R = (() => { let r = 123456789; const o = []; const x = () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return (r >>> 0); }; for (let i = 0; i < 60; i++) o.push((x() & 0xffff) * 4294967296 + x()); return o; })();
function bestSeries(tiles, must) {
  const mustWild = !!(must && must.wild), mustIdx = must && !must.wild ? must.c * 13 + must.n - 1 : -1;
  const counts = new Uint8Array(52);
  const pool = []; for (let i = 0; i < 52; i++) pool.push(null);
  const wildPool = []; let h = 0;
  for (const t of tiles) {
    if (t.wild) wildPool.push(t);
    else { const i = t.c * 13 + t.n - 1; counts[i]++; h += BS_R[i]; if (pool[i]) pool[i].push(t); else pool[i] = [t]; }
  }
  const w0 = wildPool.length;
  const memo = new Map(), choice = new Map();
  // aday: idx listesi + kaç okey + değer; ayrıntı (items) sadece seçilen için kurulur
  function solve(w, st) {
    let f = st; while (f < 52 && counts[f] === 0) f++;
    if (f >= 52) return 0;
    const k = h + w * BS_R[55];
    const hit = memo.get(k); if (hit !== undefined) return hit;
    counts[f]--; h -= BS_R[f]; let best = solve(w, f); counts[f]++; h += BS_R[f];
    let bestCh = null;
    const c = (f / 13) | 0, n = f % 13 + 1;
    const dene = (idxs, wu, value, len, type, a) => {
      let has = false;
      for (let q = 0; q < idxs.length; q++) { const x = idxs[q]; counts[x]--; h -= BS_R[x]; if (x === mustIdx) has = true; }
      let bonus = 0;
      if (mustIdx >= 0 && has) bonus = 1000; else if (mustWild && wu > 0) bonus = 1000 * wu;
      const v = value + 0.001 * len + bonus + solve(w - wu, f);
      for (let q = 0; q < idxs.length; q++) { const x = idxs[q]; counts[x]++; h += BS_R[x]; }
      if (v > best) { best = v; bestCh = { idxs: idxs.slice(), wilds: wu, value, type, a, len, f }; }
    };
    const avail = [];
    for (let c2 = c + 1; c2 < 4; c2++) if (counts[c2 * 13 + n - 1] > 0) avail.push(c2);
    const m = avail.length;
    for (let mask = 0; mask < (1 << m); mask++) {
      const ix = [f];
      for (let b = 0; b < m; b++) if (mask & (1 << b)) ix.push(avail[b] * 13 + n - 1);
      const kk = ix.length;
      for (let wu = Math.max(0, 3 - kk); wu <= Math.min(w, 4 - kk); wu++) if (kk + wu >= 3) dene(ix, wu, n * (kk + wu), kk + wu, 'set', 0);
    }
    for (let a = n; a >= Math.max(1, n - w); a--) {
      let wu = n - a, val = 0, len = 0; const ix = [f];
      for (let p = a; p <= n; p++) { val += p; len++; }
      if (len >= 3) dene(ix, wu, val, len, 'run', a);
      for (let p = n + 1; p <= 13; p++) {
        const idx = c * 13 + p - 1;
        if (counts[idx] > 0) ix.push(idx); else if (wu < w) wu++; else break;
        val += p; len++;
        if (len >= 3) dene(ix, wu, val, len, 'run', a);
      }
    }
    memo.set(k, best); if (bestCh) choice.set(k, bestCh);
    return best;
  }
  solve(w0, 0);
  const melds = [], left = []; let w = w0;
  for (;;) {
    let f = 0; while (f < 52 && counts[f] === 0) f++;
    if (f >= 52) break;
    const ch = choice.get(h + w * BS_R[55]);
    if (!ch) { counts[f]--; h -= BS_R[f]; left.push(f); continue; }
    for (const x of ch.idxs) { counts[x]--; h -= BS_R[x]; }
    w -= ch.wilds; melds.push(ch);
  }
  let total = 0, usesMust = false;
  for (const ch of melds) if ((mustIdx >= 0 && ch.idxs.includes(mustIdx)) || (mustWild && ch.wilds > 0)) usesMust = true;
  const out = melds.map(ch => {
    let its = []; const c = (ch.f / 13) | 0, n = ch.f % 13 + 1;
    if (ch.type === 'set') {
      const cols = ch.idxs.map(x => (x / 13) | 0), missing = [0, 1, 2, 3].filter(x => !cols.includes(x));
      its = cols.map((cc, q) => ({ c: cc, n, idx: ch.idxs[q] }));
      for (let q = 0; q < ch.wilds; q++) its.push({ c: missing[q], n, wild: true });
      its.sort((a, b) => a.c - b.c);
    } else for (let p = ch.a, q = 0; q < ch.len; q++, p++) { const idx = c * 13 + p - 1; its.push(ch.idxs.includes(idx) ? { c, n: p, p, idx } : { c, n: p, p, wild: true }); }
    const items = its.map(it => { const o = { t: it.wild ? wildPool.pop() : pool[it.idx].pop(), c: it.c, n: it.n }; if (it.p !== undefined) o.p = it.p; return o; });
    total += ch.value;
    return { kind: 'series', type: ch.type, items, value: ch.value };
  });
  const leftover = [];
  for (const idx of left) leftover.push(pool[idx].pop());
  for (const wl of wildPool) leftover.push(wl);
  return { value: total, melds: out, leftover, usesMust };
}

/* ---------- İşleme / okey çalma ---------- */
function runBounds(m) {
  let lo = 99, hi = 0;
  for (const it of m.items) { if (it.p < lo) lo = it.p; if (it.p > hi) hi = it.p; }
  return [lo, hi];
}
// Taş, bu serinin ucuna / küte eklenebilir mi? Seçenekleri döndürür.
function extendOptions(m, t) {
  if (m.kind !== 'series') return null;
  if (m.type === 'run') {
    if (m.items.length >= 13) return null;
    const [lo, hi] = runBounds(m), color = m.items[0].c, opts = [];
    if (t.wild) {
      if (hi < 13) opts.push({ side: 'hi', p: hi + 1 });
      if (lo > 1) opts.push({ side: 'lo', p: lo - 1 });
    } else {
      if (t.c !== color) return null;
      if (hi < 13 && t.n === hi + 1) opts.push({ side: 'hi', p: hi + 1 });
      if (lo > 1 && t.n === lo - 1) opts.push({ side: 'lo', p: lo - 1 });
    }
    return opts.length ? opts : null;
  }
  if (m.items.length >= 4) return null;
  const n = m.items[0].n, cols = m.items.map(i => i.c);
  if (t.wild) {
    const miss = [0, 1, 2, 3].find(c => !cols.includes(c));
    return miss === undefined ? null : [{ side: 'set', c: miss }];
  }
  // okeyin rengi henüz belli değilse (3'lü per) gerçek taş eksik renklerden herhangi biri olabilir
  const real = m.items.filter(i => !i.t.wild).map(i => i.c);
  if (t.n !== n || real.includes(t.c)) return null;
  return [{ side: 'set', c: t.c }];
}
function applyExtend(m, t, opt) {
  if (m.type === 'run') {
    const color = m.items[0].c;
    m.items.push({ t, c: color, n: opt.p, p: opt.p });
    m.items.sort((a, b) => a.p - b.p);
  } else {
    const w = m.items.find(i => i.t.wild && i.c === opt.c);
    m.items.push({ t, c: opt.c, n: m.items[0].n });
    if (w) { const used = m.items.filter(i => i !== w).map(i => i.c); w.c = [0, 1, 2, 3].find(c => !used.includes(c)); }
    m.items.sort((a, b) => a.c - b.c);
  }
}
// Perdeki jokerin yerine gerçek taşı koyabilir mi?
function canSwapAt(m, idx, t) {
  const it = m.items[idx];
  if (!it || t.wild) return false;
  if (m.kind === 'pair') {                       // çiftteki okey ya da gösterge: eşi olan taşla alınır
    if (!pj(it.t) || t.gost) return false;
    const o = m.items[1 - idx];
    return !!o && !pj(o.t) && t.c === o.t.c && t.n === o.t.n;
  }
  if (!it.t.wild) return false;
  if (m.kind !== 'series') return false;
  if (m.type === 'run') return t.c === it.c && t.n === it.n;
  const n = m.items[0].n;
  if (t.n !== n) return false;
  const wilds = m.items.filter(o => o.t.wild).length;
  // 3'lü per, 1 okey: okeyin rengi belli değil → eksik iki taş birlikte konmalı (setSwapPair)
  // 3'lü per, 2 okey (ör. siyah 10 + 2 okey kütü): eksik renklerden herhangi biri tek başına bir okeyi alır
  if (m.items.length < 4 && wilds < 2) return false;
  return !m.items.some((o, k) => k !== idx && !o.t.wild && o.c === t.c);
}
// 3'lü aynı sayı peri (ör. siyah 13, mavi 13, okey): okeyi almak için eksik İKİ rengi birlikte koymak gerekir
function setSwapNeed(m, idx) {
  const it = m.items[idx];
  if (!it || !it.t.wild || m.kind !== 'series' || m.type !== 'set' || m.items.length !== 3) return null;
  if (m.items.filter(o => o.t.wild).length > 1) return null;   // 1 taş + 2 okey kütü: önce renkler işlenip 4'lü olmalı
  const cols = m.items.filter((o, k) => k !== idx).map(o => o.c);
  return { n: m.items[0].n, cols: [0, 1, 2, 3].filter(c => !cols.includes(c)) };
}
function setSwapPair(m, idx, hand) {
  const need = setSwapNeed(m, idx); if (!need) return null;
  const pick = need.cols.map(c => hand.find(x => x && !x.wild && x.n === need.n && x.c === c));
  return pick.every(Boolean) ? pick : null;
}
function doSwap2(m, idx, t1, t2, by) {
  const it = m.items[idx], joker = it.t;
  it.t = t1; it.c = t1.c;
  m.items.push({ t: t2, c: t2.c, n: m.items[0].n, by });
  m.items.sort((a, b) => a.c - b.c);
  return joker;
}
function findSwapIdx(m, t) {
  for (let i = 0; i < m.items.length; i++) if (canSwapAt(m, i, t)) return i;
  return -1;
}
function doSwap(m, idx, t) {
  const it = m.items[idx], joker = it.t;
  it.t = t;
  if (m.type === 'set') {
    it.c = t.c;
    const w = m.items.find(o => o !== it && o.t.wild && o.c === t.c);   // diğer okey aynı renge denk geldiyse boş renge kaydır
    if (w) { const used = m.items.filter(o => o !== w).map(o => o.c); w.c = [0, 1, 2, 3].find(c => !used.includes(c)); }
    m.items.sort((a, b) => a.c - b.c);
  }
  return joker;
}
// Yanlışa atma: atılan taş masadaki herhangi bir açık seriye işlenebiliyorsa
function isWrongDiscard(tile, table) {
  // işlek: perlere eklenebilen ya da masadaki okeyin yerini tutan (okeyi çaldıran) taş
  for (const m of table) if ((m.kind === 'series' && extendOptions(m, tile)) || (!tile.wild && findSwapIdx(m, tile) >= 0)) return true;
  return false;
}

/* ---------- Istaka yerleşimi ---------- */
function layoutGroups(groups, gap) {
  const total = COLS * ROWS, slots = new Array(total).fill(null);
  let pos = 0;
  for (const g of groups) {
    if (!g.length) continue;
    const rowStart = Math.floor(pos / COLS) * COLS;
    const remaining = rowStart + COLS - pos;
    if (g.length > remaining && g.length <= COLS && pos % COLS !== 0) pos = rowStart + COLS;
    for (const t of g) { if (pos >= total) return null; slots[pos++] = t; }
    if (gap) pos++;
  }
  return slots;
}
function arrangeSlots(groups) {
  return layoutGroups(groups, true) || layoutGroups(groups, false) ||
    (() => { const s = new Array(COLS * ROWS).fill(null); let i = 0; for (const g of groups) for (const t of g) s[i++] = t; return s; })();
}
function sortTiles(tiles) {
  return tiles.slice().sort((a, b) => (a.c - b.c) || (a.n - b.n) || (a.id - b.id));
}
function groupByColor(tiles) {
  const g = [[], [], [], []];
  for (const t of sortTiles(tiles)) g[t.c].push(t);
  return g.filter(x => x.length);
}

/* ---------- Bot yardımcıları ---------- */
function partnerScore(t, hand) {
  let s = 0; const seen = new Set();
  for (const u of hand) {
    if (u === t || u.wild) continue;
    if (u.c === t.c) {
      const d = Math.abs(u.n - t.n);
      if (d === 0) s += 3;
      else if (d === 1) s += 3;
      else if (d === 12) s += 2;
      else if (d === 2 || d === 11) s += 1.5;
    } else if (u.n === t.n && !seen.has(u.c)) { s += 2; seen.add(u.c); }
  }
  return s;
}

/* ---------- Puanlama ---------- */
// players: [{opened, hand:[tiles], penalty}]
function scoreHand(players, winner, opts) {
  const draw = !!opts.draw;
  const mult = draw ? 1 : (opts.elden ? 2 : 1) * (opts.okey ? 2 : 1);
  const lmult = draw ? 1 : mult * (opts.cift ? 2 : 1);
  return players.map((p, i) => {
    const notes = []; let base = 0;
    if (!draw && opts.team && i === (winner + 2) % 4) {
      // eşi bitirince bu oyuncunun cezaları da silinir (sadece ödülleri, ör. rekor, kalır)
      const pn = ['Eşi bitirdi 0']; let pp = 0;
      const odul = (p.penLog || []).filter(x => x.amt < 0);
      if ((p.penLog || []).some(x => x.amt > 0)) pn.push('Cezaları silindi');
      for (const x of odul) { pp += x.amt; pn.push(x.label + ' −' + (-x.amt)); }
      return { base: 0, pen: pp, total: pp, notes: pn, pens: odul.map(e => ({ label: e.label, amt: e.amt })) };
    }
    if (!draw && i === winner) {
      const wm = mult * (opts.cift ? 2 : 1);
      base = -101 * wm;
      notes.push(wm > 1 ? 'Bitirdi −101 ×' + wm : 'Bitirdi −101');
    } else if (!p.opened) {
      base = 202 * lmult;
      notes.push(lmult > 1 ? 'El açamadı 202 ×' + lmult : 'El açamadı 202');
    } else {
      let sum = 0, ok = 0;
      for (const t of p.hand) { if (t.wild) ok++; else sum += t.n; }   // elde kalan okey yüz değeriyle değil, düz 101 sayılır
      const extra = ok * 101;
      const pm = p.cift ? 2 * lmult : lmult;
      base = (sum + extra) * pm;
      notes.push('Kalan taş ' + sum);
      if (ok) notes.push('Elde okey +' + extra);
      if (pm > 1) notes.push((p.cift ? 'Çift açtı ' : '') + '×' + pm);
      if (p.cift && !draw && sum > 100) { base += 101; notes.push('Çiftte yüzü geçti +101'); }   // çift açan, rakip bitirince 100'ü geçen sayıyla kaldıysa
    }
    let pen = 0;
    for (const e of (p.penLog || [])) { pen += e.amt; notes.push(e.amt < 0 ? e.label + ' −' + (-e.amt) : e.label + ' +' + e.amt); }
    return { base, pen, total: base + pen, notes, pens: (p.penLog || []).map(e => ({ label: e.label, amt: e.amt })) };
  });
}


/* =====================================================================
   OYUN AKIŞI + BOT YAPAY ZEKASI  (DOM yok; arayüz H kancalarıyla bağlanır)
   ===================================================================== */

const SEATS = ['Sen', 'Ahmet', 'Mehmet', 'Ayşe'];
const H = {
  render() {}, log() {}, toast() {}, banner() {}, sfx() {},
  handEnd() {}, gameEnd() {}, handStart() {}, discarded() {}, ev() {}, turn() {},
  wait() { return Promise.resolve(); }
};
let G = null;
let ME = 0;   // arayüzden (ya da sunucudan) hamle yapan koltuk; tek kişilik oyunda hep 0
function setMe(i) { ME = i; }
// Duyuru metni: tek kişilik oyunda "sen" ya da isim; sunucuda (4 insan) iki metin birden gider, telefon kendine göre seçer
// duyuru başlığı: özne + yüklem; adı "Sen" olan oyuncuda yüklem 2. tekil şahıs (Sen CEZA YEDİN)
function ozne(P, o3, o2) { return P.name === 'Sen' ? 'Sen ' + o2 : P.name + ' ' + o3; }
function youTxt(P, mine, theirs) { return G.cfg.humans ? { s: P.i, a: mine, b: theirs } : (P.human ? mine : theirs); }

/* ---------- Kurulum ---------- */
function newGame(cfg, opts) {
  opts = opts || {};
  // "Yandan açma cezalı" kapalıysa "Her taş cezalı" da kapalıdır
  if (cfg && cfg.pen && cfg.pen.yanAc === false && cfg.pen.herTas === undefined) cfg.pen = Object.assign({}, cfg.pen, { herTas: false });
  const ep = (G ? G.epoch : 0) + 1;
  G = {
    epoch: ep,
    cfg: Object.assign({ mode: 'katlamali', hands: 4, team: false, speed: 'normal', pen: {} }, cfg),
    handNo: 0, startOff: Math.floor(Math.random() * 4), hands: [], totals: [0, 0, 0, 0],
    allBots: !!opts.allBots, phase: 'menu', finished: false,
    players: [], table: [], deck: [], log: [], freshId: null
  };
  startHand();
  return G;
}
function startHand() {
  const starter = ((G.startOff || 0) + G.handNo) % 4;   // ilk eli rastgele biri başlar, sonra sırayla döner
  const d = dealHand(starter);
  G.deck = d.deck; G.gosterge = d.gosterge; G.okey = d.okey;
  G.table = []; G.meldSeq = 1; G.cezaYaz = [0, 0, 0, 0];
  G.maxSeries = 0; G.maxSeriesBy = ''; G.maxPairs = 0; G.maxPairsBy = ''; G.rec = { seri: null, cift: null };
  G.log = []; G.freshId = null; G.starter = starter;
  G.players = [0, 1, 2, 3].map(i => {
    const human = G.cfg.humans ? !!G.cfg.humans[i] : (i === 0 && !G.allBots);
    return {
      i, name: (G.cfg.names && G.cfg.names[i]) || SEATS[i], human, bot: !human, hand: [], slots: null,
      opened: false, openKind: null, openVal: 0, penalty: 0, penLog: [], sideTile: null, sideUsed: false, sideRef: null, sideReturned: false, acted: false, gostSaid: false, pairsThisTurn: 0, swapThisTurn: false, openSnap: null, regathered: false, discards: [], openedThisTurn: false
    };
  });
  for (let i = 0; i < 4; i++) {
    const P = G.players[i];
    if (P.human) { P.slots = new Array(30).fill(null); shuffle(d.hands[i].slice()).forEach((t, k) => { P.slots[k] = t; }); }
    else P.hand = d.hands[i];
  }
  G.turn = starter; G.phase = 'discard'; G.turnNo = 1; G.clkTurn = 0;
  if (G.cfg.kur) G.cfg.kur(G);   // eğitim senaryosu: el önceden dizilir
  logEv(-1, 'Yeni el başladı. ' + G.players[starter].name + ' 22 taşla başlıyor.');
  H.handStart();
  H.ev('start', { i: starter });
  H.render();
  if (G.players[G.turn].bot) continueFlow();
}

/* ---------- Yardımcılar ---------- */
function handOf(P) { return P.human ? P.slots.filter(Boolean) : P.hand; }
function removeFromHand(P, t) {
  if (P.human) { const i = P.slots.indexOf(t); if (i >= 0) P.slots[i] = null; }
  else { const i = P.hand.indexOf(t); if (i >= 0) P.hand.splice(i, 1); }
}
function placeInRack(slots, t) {
  let last = -1;
  for (let i = 0; i < slots.length; i++) if (slots[i]) last = i;
  for (const i of [last + 2, last + 1]) if (i >= 0 && i < slots.length && !slots[i]) { slots[i] = t; return i; }
  const e = slots.findIndex(s => !s);
  if (e >= 0) { slots[e] = t; return e; }
  return -1;
}
function giveTile(P, t) {
  if (P.human) { placeInRack(P.slots, t); G.freshId = t.id; }
  else P.hand.push(t);
}
function logEv(i, text) {
  const line = (i >= 0 ? G.players[i].name + ': ' : '') + text;
  G.log.push(line); if (G.log.length > 40) G.log.shift();
  H.log(line);
}
// Katlamalıda geçilmesi gereken en yüksek açılış (eşli oyunda eşin açılışı sayılmaz)
function topOpen(kind, i) { return topOpenOf(G.players, kind, i, G.cfg.team); }
// saf hâli (eğitim de bunu kullanır): oyuncular [{ i, name, opened, openKind, openVal }]
function topOpenOf(players, kind, i, team) {
  let v = 0, by = '';
  for (const p of players) {
    if (p.i === i || !p.opened || p.openKind !== kind) continue;
    if (team && p.i % 2 === i % 2) continue;
    if (p.openVal > v) { v = p.openVal; by = p.name; }
  }
  return { v, by };
}
// katlamalıda gereken en az açılış (seri puanı ya da çift sayısı)
function needOf(mode, kind, top) { return mode === 'katlamali' ? Math.max(kind === 'seri' ? 101 : 5, top + 1) : (kind === 'seri' ? 101 : 5); }
// yandan alınan taş / her taş cezası: taş × 10; çift açan çiftle kullanırsa × 20 (seri açan çift indirse de × 10)
function sidePenalty(n, kind) { return n * (kind === 'cift' ? 20 : 10); }
// rekor ödülü tutarı (0, −101, −202)
function recordReward(kind, val) { return -101 * recTier(kind, val); }
function seriesNeed(i = 0) { return G.cfg.mode === 'katlamali' ? Math.max(101, topOpen('seri', i).v + 1) : 101; }
function pairsNeed(i = 0) { return G.cfg.mode === 'katlamali' ? Math.max(5, topOpen('cift', i).v + 1) : 5; }
function fail(msg) { return { ok: false, msg }; }
function tableMeldById(id) { return G.table.find(m => m.id === id); }
const PEN_DEFS = [
  ['gosterge', 'Gösterge', 'Göstergenin eşi elinde olan elin başında söyleyip çiftte joker gibi kullanır'],
  ['rekor', 'Rekorlu', '151+ seri ya da 7 çift −101, 161+ ya da 8+ çift −202 ödül'],
  ['okeyCal', 'Okey çalma', 'Perdeki okeyi çalınan oyuncuya 101 ceza'],
  ['yanAc', 'Yandan taş alıp açma', 'Yandan alınan taşla açılırsa taşı atana taş×10 (çift açarsa ×20) ceza'],
  ['herTas', 'Her taş ceza', 'Elini açtıktan sonra yandan alıp per veya çift indirdiğin taşın sahibine taş×10 (çift açmışsan ×20) ceza']
];
const OKEY_STEAL = 101;
const PEN_KEYS = { gosterge: 1, rekor: 1, okeyCal: 1, yanAc: 1, herTas: 1 };
function penOn(k) {
  if (k === 'yanAc' && penOn('herTas')) return true;   // Her taş cezalı açıksa yandan açma cezası da yazılır
  return !PEN_KEYS[k] || !G.cfg.pen || G.cfg.pen[k] !== false;
}
// Gösterge: ortadaki göstergenin eşi. Elin başında (ilk taş çekilmeden) söylenirse çiftte joker olur.
function isGostTwin(t) { return !!(G.gosterge && t && !t.fake && !t.wild && t.c === G.gosterge.c && t.n === G.gosterge.n); }
function canAnnounce(P) { return penOn('gosterge') && !P.acted && !P.gostSaid && handOf(P).some(isGostTwin); }
function announceGost(i) {
  const P = G.players[i];
  if (!canAnnounce(P)) return fail('Gösterge ancak elin başında, ilk taşını çekmeden söylenebilir.');
  const t = handOf(P).find(isGostTwin);
  t.gost = true; P.gostSaid = true; H.ev('gost', { i });
  logEv(i, 'Gösterge bende');
  H.toast(youTxt(P, 'Gösterge bende! ' + tileName(t) + ' çiftte her taşla eşleşir.', P.name + ': Gösterge bende'), 'info');   // büyük duyuru masanın ortasında (H.ev gost)
  H.render();
  return { ok: true, msg: 'Gösterge bende' };
}
const LAST_MSG = 'Elini bitirmek için son taşını atmalısın: elinde en az bir taş kalmalı.';
const BITIR_MSG = ' Son taşını at, eli bitir!';
// Eldeki bütün taşlar perlere giriyorsa bitiş taşı elde bırakılır: 4 taşlı ya da daha uzun bir perin ucu (uçta okey varsa o: okeyle bitiş ×2).
// Yandan alınan taş elde bırakılmaz (kullanılması zorunlu). Ayrılacak taş yoksa perler olduğu gibi döner.
function sonTasAyir(P, melds) {
  if (!melds.length || melds.reduce((a, m) => a + m.items.length, 0) !== handOf(P).length) return melds;
  const yan = P.sideTile && !P.sideUsed ? P.sideTile : null; let en = null;
  melds.forEach((m, k) => {
    if (m.items.length < 4) return;
    for (const uc of [0, m.items.length - 1]) {
      const t = m.items[uc].t; if (t === yan) continue;
      const a = rackMeld(m.items.filter((x, q) => q !== uc).map(x => x.t)); if (!a) continue;
      const p = (t.wild ? -1000 : 0) + m.value - a.value; if (!en || p < en.p) en = { p, k, a };
    }
  });
  return en ? melds.map((m, k) => (k === en.k ? en.a : m)) : melds;
}
// Geri alma / son taş koruması için anlık görüntü
// Botun masaya yaptığı işler (işleme, okey alma, çift, per) burada sıraya yazılır; sonra ekranda TEK TEK oynatılır (bkz. islekPlan)
let KAYIT = null, KAYIT_G = null;
function kaydet(...is) { if (KAYIT && KAYIT_G === G) KAYIT.push(is); }
function takeSnap(P) {
  return {
    ky: KAYIT ? KAYIT.length : undefined,
    table: G.table.map(m => Object.assign({}, m, { items: m.items.map(x => Object.assign({}, x)), lim: m.lim ? Object.assign({}, m.lim) : undefined })),
    slots: P.slots ? P.slots.slice() : null, hand: P.hand ? P.hand.slice() : null,
    f: { opened: P.opened, openKind: P.openKind, openVal: P.openVal, openedThisTurn: P.openedThisTurn, sideTile: P.sideTile, sideUsed: P.sideUsed, sideRef: P.sideRef, sideReturned: P.sideReturned, pairsThisTurn: P.pairsThisTurn, swapThisTurn: P.swapThisTurn },
    g: { cezaYaz: (G.cezaYaz || [0, 0, 0, 0]).slice(), meldSeq: G.meldSeq, maxSeries: G.maxSeries, maxSeriesBy: G.maxSeriesBy, maxPairs: G.maxPairs, maxPairsBy: G.maxPairsBy, freshId: G.freshId, rec: { seri: G.rec.seri ? Object.assign({}, G.rec.seri) : null, cift: G.rec.cift ? Object.assign({}, G.rec.cift) : null } },
    pl: G.players.map(p => ({ pen: p.penalty, log: p.penLog.slice(), vals: p.penLog.map(e => Object.assign({}, e)) }))
  };
}
// açık olan oyuncunun bu turdaki ilk masa işleminden önceki hali (Geri Topla için)
function markTurn(P, snap) { if (P.opened && !P.openedThisTurn && !P.turnSnap && G.phase === 'discard') P.turnSnap = snap || takeSnap(P); }
function restoreSnap(P, s) {
  G.table = s.table.map(m => Object.assign({}, m, { items: m.items.map(x => Object.assign({}, x)), lim: m.lim ? Object.assign({}, m.lim) : undefined }));
  if (s.slots) P.slots = s.slots.slice();
  if (s.hand) P.hand = s.hand.slice();
  if (KAYIT && s.ky !== undefined && KAYIT.length > s.ky) KAYIT.length = s.ky;   // geri alınan deneme hamleleri sıraya girmesin
  Object.assign(P, s.f); Object.assign(G, s.g); G.cezaYaz = s.g.cezaYaz.slice(); G.rec = { seri: s.g.rec.seri ? Object.assign({}, s.g.rec.seri) : null, cift: s.g.rec.cift ? Object.assign({}, s.g.rec.cift) : null };
  G.players.forEach((p, k) => {
    const o = s.pl[k]; p.penalty = o.pen; p.penLog = o.log.slice();
    p.penLog.forEach((e, j) => Object.assign(e, o.vals[j]));
  });
}
// Rekor ödülü: seri 151+ → −101, 161+ → −202; çift 7 → −101, 8+ → −202. Geçen olursa ödül ona geçer.
const REC_MIN = { seri: 151, cift: 7 };
const recTier = (kind, val) => kind === 'seri' ? (val >= 161 ? 2 : val >= 151 ? 1 : 0) : (val >= 8 ? 2 : val >= 7 ? 1 : 0);
function awardRecord(P, kind, val) {
  if (!penOn('rekor')) return;
  if (val < REC_MIN[kind]) return;
  const amt = 101 * recTier(kind, val);
  const cur = G.rec[kind];
  if (cur && val <= cur.val) return;
  if (cur) {
    const V = G.players[cur.by], k = V.penLog.indexOf(cur.entry);
    if (k >= 0) { V.penLog.splice(k, 1); V.penalty -= cur.entry.amt; }
    logEv(P.i, V.name + ' rekor ödülünü kaybetti');
  }
  const label = kind === 'seri' ? 'Rekor ödülü (' + val + ' puan)' : 'Rekor ödülü (' + val + ' çift)';
  addPenalty(P, 'record', label, -amt);
  G.rec[kind] = { by: P.i, val, entry: P.penLog[P.penLog.length - 1] };
  H.ev('record', { i: P.i, kind });
  H.banner(ozne(P, 'REKOR KIRDI!', 'REKOR KIRDIN!'), val + (kind === 'seri' ? ' puan' : ' çift') + ' · −' + amt, 'rekor', { i: P.i });
  logEv(P.i, 'REKOR: ' + val + (kind === 'seri' ? ' puan' : ' çift') + ' (−' + amt + ')');
  { const rt = '' + val + (kind === 'seri' ? ' puan' : ' çift') + ' (−' + amt + ')' + (cur ? ' · ' + G.players[cur.by].name + ' ödülü kaybetti' : ''); H.toast(youTxt(P, 'Rekor ödülü senin: ' + rt, P.name + ' rekor ödülünü aldı: ' + rt), 'good'); }
  H.sfx('okey');
}
function addPenalty(P, kind, label, amt, tileId, by) {
  P.penLog.push({ eid: (G.eSeq = (G.eSeq || 0) + 1), k: kind, label, amt, tileId: tileId || 0 });
  P.penalty += amt;
  if (amt > 0) H.ev('penalty', by === undefined ? { i: P.i, amt, k: kind } : { i: P.i, amt, k: kind, by });   // by: cezayı yazdıran (görevler için)
  // büyük duyuru (yanlışa atma / okey atma / yanlış açma kendi duyurusunu zaten yapar)
  if (amt > 0 && kind !== 'wrong' && kind !== 'badopen') H.banner(ozne(P, 'CEZA YEDİ', 'CEZA YEDİN'), label + ' · +' + amt, 'bad', { i: P.i });
  else if (amt < 0 && kind !== 'record') H.banner(ozne(P, 'ÖDÜL ALDI', 'ÖDÜL ALDIN'), label + ' · ' + amt, 'gold', { i: P.i });   // rekorun kendi duyurusu var
}
// Yandan alınan taş kullanıldı
function noteUse(P, tile) {
  if (!P.sideTile || P.sideUsed || P.sideTile !== tile) return;
  P.sideUsed = true; P.sideRef = null;
}
// Birden çok taş: bu taşlardan biri yandan alınansa (3) açılışta ceza + (4) kullanıldı
// İşlek taş yandan alınıp sadece pere işlendi: atanın 101'i silinir (taş geri bırakılır ya da başka türlü kullanılırsa geri yazılır)
function islekSil(P) {
  const V = G.players[(P.i + 3) % 4], e = P.sideRef && P.sideRef.entry;
  const k = e ? V.penLog.indexOf(e) : -1;
  if (k < 0) return;
  V.penLog.splice(k, 1); V.penalty -= e.amt; P.sideRef.idx = k;
  logEv(P.i, V.name + ' işlek attı, taş pere işlendi: 101 cezası silindi');
  H.toast(V.name + ' işlek attı ama taş pere işlendi: 101 cezası silindi', 'good');
}
function islekGeri(P) {
  const V = G.players[(P.i + 3) % 4], e = P.sideRef && P.sideRef.entry;
  if (!e || V.penLog.includes(e)) return;
  V.penLog.splice(Math.min(P.sideRef.idx, V.penLog.length), 0, e); V.penalty += e.amt;
}
function openCharge(P, tiles, kind, gate, pairs) {
  gate = gate || 'yanAc';
  // atılan işlek taşla açarsa / per indirirse / çift açarsa / işlerse: atanın 101'i durur, üstüne yandan açma cezası da yazılır
  if (P.sideRef && P.sideRef.entry && P.sideTile && !P.sideUsed && tiles.includes(P.sideTile)) islekGeri(P);   // açar/per indirirse 101 durur
  if (P.sideRef && P.sideRef.entry && penOn('yanAc')) gate = 'yanAc';
  if (!P.sideTile || P.sideUsed || !tiles.includes(P.sideTile) || !penOn(gate)) return;
  if (pairs && pairs.some(pr => gostYan(P, pr))) {   // taş göstergeyle çift oldu: atana ceza yazılmaz. Açana dayı sordu; masadakiler hata sanmasın diye uyarı şeridinde görür
    logEv(P.i, 'yandan aldığı taşı göstergeyle çift yaptı (ceza yazılmaz)');
    H.toast(youTxt(P, '', P.name + ' yandan aldığı taşı göstergeyle birleştirdi: ceza yazılmadı'), 'alert');
    return;
  }
  const V = G.players[(P.i + 3) % 4], t = P.sideTile;
  const mul = kind === 'cift' ? 20 : 10;
  const amt = t.n * mul;
  (G.cezaYaz = G.cezaYaz || [0, 0, 0, 0])[P.i] += amt;   // istatistik: bu oyuncu kaç ceza yazdırdı
  addPenalty(V, 'side', (gate === 'herTas' ? 'Her taş ceza (' : 'Yandan taşı açıldı (') + t.n + '×' + mul + ')', amt, 0, P.i);
  if (!amt) return;
  logEv(P.i, V.name + ' oyuncusuna yandan alınan taşı ' + (gate === 'herTas' ? 'indirdiği' : 'açtığı') + ' için +' + amt + ' ceza');
  { const yt = (gate === 'herTas' ? 'indirdi' : 'açtı') + ': ' + V.name + ' +' + amt + ' ceza'; H.toast(youTxt(P, 'Yandan aldığın taşı ' + yt, P.name + ' yandan aldığı taşı ' + yt), 'bad'); }
  H.sfx('penalty');
}
// Elde (rakip eli dahil) taşın bir çiftte yer alabileceği çiftleri kur
// Bu çift yandan alınan (bu tur kullanılmamış) taş + gösterge mi? Çift olur ama taşı atana ceza yazılmaz (openCharge).
function gostYan(P, pr) { return !!(P && P.sideTile && !P.sideUsed && pr.includes(P.sideTile) && pr.some(x => x !== P.sideTile && x.gost && !x.wild)); }
// gost: eşi ve okeyi yoksa göstergeyle de eşlensin (oyuncu için; bot ceza yazdırmayan bu çift için yandan taş almaz)
function pairsWith(hand, tile, gost, sira) {
  const rest = hand.filter(x => x !== tile);
  let partner = null;
  if (!pj(tile)) partner = rest.find(x => !pj(x) && x.c === tile.c && x.n === tile.n) || rest.find(x => x.wild) || (gost && rest.find(x => x.gost));
  else partner = rest.find(x => !pj(x)) || rest.find(x => pj(x));
  if (!partner) return null;
  const rem = rest.filter(x => x !== partner);
  return [[tile, partner]].concat(bestPairs(rem, sira).pairs);
}
// Elinde (taş dahil) yandan alınan taşı bu turda kullanma imkanı var mı?
// KÖPRÜ: yandaki taş masadaki seriye tek başına eklenemiyor ama aradaki taş(lar) elde varsa (masada 3-4-5, elde 6, soldan 7):
// 6'yı ve 7'yi birlikte işler. Her taş cezalıda soldakine taş×10 yazılır.
function kopruBul(P, y, hand) {
  if (!P.opened || !y || y.wild) return null;
  let en = null;
  for (const m of G.table) {
    if (m.kind !== 'series' || m.type !== 'run' || m.items[0].c !== y.c) continue;
    const lo = m.items[0].p, hi = m.items[m.items.length - 1].p;
    for (const n of y.n === 1 ? [1, 14] : [y.n]) {
      const ara = []; if (n > hi + 1) for (let k = hi + 1; k < n; k++) ara.push(k); else if (n < lo - 1) for (let k = lo - 1; k > n; k--) ara.push(k); else continue;
      if (hand.length - ara.length < 1 || (P.openKind === 'cift' && ara.length > 1)) continue;
      const ts = ara.map(k => hand.find(t => t !== y && !t.wild && t.c === y.c && t.n === k)); if (ts.some(t => !t)) continue;
      if (!en || ts.length < en.tas.length) en = { mid: m.id, tas: ts.map(t => t.id) };
    }
  }
  return en;
}
function canUseSide(P, tile) {
  const cur = handOf(P), hand = cur.includes(tile) ? cur : cur.concat([tile]);
  if (!P.opened) {
    const bs = bestSeries(hand, tile);
    const laidS = bs.melds.reduce((a, m) => a + m.items.length, 0);
    if (bs.usesMust && (bs.value >= seriesNeed(P.i) || (bs.melds.length && hand.length - laidS === 1))) return true;
    const pw = pairsWith(hand, tile, true);
    return !!(pw && pw.length >= pairsNeed(P.i));
  }
  if (P.openKind === 'cift') return !!pairsWith(hand, tile, true) || G.table.some(m => (m.kind === 'series' && extOpts(P, m, tile)) || (!tile.wild && findSwapIdx(m, tile) >= 0));
  for (const m of G.table) {
    if (!tile.wild && findSwapIdx(m, tile) >= 0) return true;
    if (m.kind !== 'series') continue;
    if (extOpts(P, m, tile)) return true;
  }
  return bestSeries(hand, tile).usesMust;
}
function sideMsg(P, tile) {
  const nm = tileName(tile);
  if (!P.opened) return nm + ' taşını yandan alırsan onunla elini açman gerekir; elindeki taşlarla bunu yapamazsın. Desteden çekmelisin.';
  if (P.openKind === 'cift') return nm + ' taşını yandan alırsan onunla çift indirmen gerekir; elinde eşi yok. Desteden çekmelisin.';
  return nm + ' taşını yandan alırsan onu bir pere işlemen ya da yeni per indirmen gerekir; bunu yapamazsın. Desteden çekmelisin.';
}
// Tur süresi: el açma / işleme / per-çift indirme / okey alma süreyi baştan başlatır
// süre bir turda yalnızca bir kez yenilenir (ilk açma / işleme / okey alma)
function bumpClock() { if (G.clkTurn === G.turnNo) return; G.clkTurn = G.turnNo; G.clk = (G.clk || 0) + 1; }
// Açtığı turda, okey/gösterge çalmadan indirdiği her per/çift ve KENDİ açtığı pere işlediği taş açılış sayısına eklenir (limit buna göre yükselir)
function growOpen(P, kind, add) {
  if (!P.openedThisTurn || P.swapThisTurn || !add) return;
  if (kind === 'seri' && P.openKind === 'seri') {
    P.openVal += add;
    if (P.openVal > G.maxSeries) { G.maxSeries = P.openVal; G.maxSeriesBy = P.name; }
    awardRecord(P, 'seri', P.openVal);
  } else if (kind === 'cift' && P.openKind === 'cift') {
    P.openVal += add;
    if (P.openVal > G.maxPairs) { G.maxPairs = P.openVal; G.maxPairsBy = P.name; }
    awardRecord(P, 'cift', P.openVal);
  }
}
// Yerdeki perden bu tur alınan okey (görünmeyen not; tur bitince geçersiz olur).
// Kahve kuralı: yandan alınan taş, aynı tur yerden alınan okeyle birlikte per / çift yapılamaz.
// Okey önceki bir turda alınıp elde tutulduysa serbesttir (ceza da yazılır).
function yerdenOkey(P, t) { return !!(t && P.yerden && P.yerden.turn === G.turnNo && P.yerden.ids.includes(t.id)); }
function yasakGrup(P, tiles) { return !!(P.sideTile && tiles.includes(P.sideTile) && tiles.some(x => yerdenOkey(P, x))); }
const YASAK_MSG = 'Yerdeki perden aldığın okeyi bu tur yandan aldığın taşla birlikte kullanamazsın.';
// Açık eldeki perleri masaya indir (yeni per). Yandan alınan taş içindeyse kullanılmış sayılır.
function okTag(items, ns) { if (globalThis.CZSAY) for (const x of items) if (x.t && x.t.wild) { x.ns = ns; x.nd = G.deck.length; } return items; }
function layMelds(i, melds) {
  const P = G.players[i];
  melds = melds.filter(m => !yasakGrup(P, m.items.map(x => x.t)));
  if (!melds.length) return;
  for (const m of melds) kaydet('per', Object.assign({}, m, { items: m.items.map(x => Object.assign({}, x, { t: x.t.id })) }));
  openCharge(P, melds.reduce((a, m) => a.concat(m.items.map(x => x.t)), []), 'seri', 'herTas');
  const parca = melds.reduce((a, m) => a.concat(seriBol(m)), []);   // 6 ve üzeri taşlı seri masada bölünür
  for (const a of parca) {
    for (const it of a.items) { removeFromHand(P, it.t); noteUse(P, it.t); }
    G.table.push({ id: G.meldSeq++, owner: i, kind: 'series', type: a.type, items: okTag(a.items.map(x => Object.assign({ by: i }, x)), 'per') });
  }
  bumpClock();
  growOpen(P, 'seri', melds.reduce((s, a) => s + (a.value || a.items.reduce((v, x) => v + (x.p || x.n || 0), 0)), 0));
  logEv(i, parca.length + ' per indirdi');
}

/* ---------- Temel hamleler (insan ve bot ortak) ---------- */
function drawFromDeck(i) {
  const P = G.players[i]; P.acted = true;
  { const pv = G.players[(i + 3) % 4], y = pv.discards && pv.discards[pv.discards.length - 1];
    if (y && !y.wild && !P.sideReturned) { (P.almadi = P.almadi || []).push({ c: y.c, n: y.n }); if (P.almadi.length > 12) P.almadi.shift(); } }
  const t = G.deck.pop();
  giveTile(P, t); G.phase = 'discard';
  return t;
}
function takeSide(i) {
  const P = G.players[i], prev = G.players[(i + 3) % 4]; P.acted = true;
  const t = prev.discards.pop();
  giveTile(P, t); G.phase = 'discard';
  P.sideTile = t; P.sideUsed = false; P.sideRef = null;
  if (!t.wild) (P.yanAldi = P.yanAldi || []).push({ c: t.c, n: t.n });   // herkes görür: botlar bu oyuncunun neye ihtiyacı olduğunu tahmin eder
  const e = prev.penLog.find(x => x.k === 'wrong' && x.tileId === t.id);
  // işlek/okey taşı yandan alındı: atanın 101 cezası durur (kullanılırsa üstüne yandan açma cezası da yazılır)
  if (e) P.sideRef = { victim: prev.i, entry: e, idx: prev.penLog.indexOf(e) };
  return t;
}
// Yandan alınan taşı kullanamayınca geri bırak (ceza yok ya da yanlış açma cezasıyla)
function returnSide(P) {
  const t = P.sideTile, prev = G.players[(P.i + 3) % 4];
  if (P.slots) { const k = P.slots.indexOf(t); if (k >= 0) P.slots[k] = null; }
  else { const k = P.hand.indexOf(t); if (k >= 0) P.hand.splice(k, 1); }
  prev.discards.push(t);
  if (P.sideRef && P.sideRef.entry && !prev.penLog.includes(P.sideRef.entry)) {
    // kullanılmadan geri bırakıldı: işlek cezası geri yazılır
    const e = P.sideRef.entry;
    prev.penLog.splice(Math.min(P.sideRef.idx, prev.penLog.length), 0, e); prev.penalty += e.amt;
  }
  P.sideTile = null; P.sideUsed = false; P.sideRef = null; P.sideReturned = true;
  G.phase = 'draw';
}
function openSeries(i, melds) {
  const P = G.players[i];
  let pts = 0;
  openCharge(P, melds.reduce((a, m) => a.concat(m.items.map(x => x.t)), []), 'seri');
  for (const a of melds) pts += a.value;
  const parca = melds.reduce((a, m) => a.concat(seriBol(m)), []);   // 6 ve üzeri taşlı seri masada bölünür
  for (const a of parca) {
    for (const it of a.items) { removeFromHand(P, it.t); noteUse(P, it.t); }
    G.table.push({ id: G.meldSeq++, owner: i, kind: 'series', type: a.type, items: okTag(a.items.map(x => Object.assign({ by: i }, x)), 'acis') });
  }
  P.opened = true; P.openKind = 'seri'; P.openVal = pts; P.openedThisTurn = true; bumpClock(); H.ev('open', { i, kind: 'seri', val: pts });
  if (pts > G.maxSeries) { G.maxSeries = pts; G.maxSeriesBy = P.name; }
  awardRecord(P, 'seri', pts);
  logEv(i, 'El açtı: ' + parca.length + ' per, ' + pts + ' puan');
  return pts;
}
function openPairs(i, pairs) {
  const P = G.players[i];
  openCharge(P, pairs.reduce((a, p) => a.concat(p), []), 'cift', undefined, pairs);
  for (const pr of pairs) {
    for (const t of pr) { removeFromHand(P, t); noteUse(P, t); }
    G.table.push({ id: G.meldSeq++, owner: i, kind: 'pair', type: 'pair', items: okTag(pr.map(t => ({ t, c: t.c, n: t.n })), 'cift') });
  }
  P.opened = true; P.openKind = 'cift'; P.openedThisTurn = true; bumpClock(); H.ev('open', { i, kind: 'cift', val: pairs.length });
  P.openVal = pairs.length;
  if (pairs.length > G.maxPairs) { G.maxPairs = pairs.length; G.maxPairsBy = P.name; }
  awardRecord(P, 'cift', pairs.length);
  logEv(i, 'Çift açtı: ' + pairs.length + ' çift');
  // herkes çift açsa da el sürer: deste bitince kalan puanlar yazılır (en az puanı kalan kazançlı)
  return pairs.length;
}
function addPairs(i, pairs) {
  const P = G.players[i];
  pairs = pairs.filter(pr => !yasakGrup(P, pr));
  if (!pairs.length) return;
  for (const pr of pairs) kaydet('cift', pr.map(t => t.id));
  openCharge(P, pairs.reduce((a, p) => a.concat(p), []), P.openKind === 'cift' ? 'cift' : 'seri', 'herTas', pairs);
  for (const pr of pairs) {
    for (const t of pr) { removeFromHand(P, t); noteUse(P, t); }
    G.table.push({ id: G.meldSeq++, owner: i, kind: 'pair', type: 'pair', items: okTag(pr.map(t => ({ t, c: t.c, n: t.n })), 'cift') });
  }
  bumpClock();
  if (P.openKind === 'cift') growOpen(P, 'cift', pairs.length);   // yalnız açtığı turda limite eklenir
  logEv(i, pairs.length + ' çift ' + (P.openKind === 'cift' ? 'işledi' : 'indirdi'));
}
// Çift açan oyuncu: bir turda bir serinin her ucuna (sağ/sol) en fazla 2 taş işleyebilir
function sideCount(P, m, side) {
  const l = m.lim;
  return l && l.turn === G.turnNo && l.by === P.i ? l[side] : 0;
}
function extOpts(P, m, t) {
  if (yasakGrup(P, m.items.map(x => x.t).concat(t))) return null;
  const o = extendOptions(m, t);
  if (!o) return null;
  if (P.openKind !== 'cift' || m.type !== 'run') return o;
  const f = o.filter(x => sideCount(P, m, x.side) < 2);
  return f.length ? f : null;
}
const LIMIT_MSG = 'Çift açtığın için bir turda bir perin her ucuna en fazla 2 taş işleyebilirsin. Kalanı sonraki turda işlersin.';
function processTile(i, t, m, opt) {
  const P = G.players[i]; kaydet('isle', t.id, m.id, opt); bumpClock(); H.ev('process', { i });
  removeFromHand(P, t);
  applyExtend(m, t, opt);
  const added = m.items.find(x => x.t === t); if (added) { added.by = i; okTag([added], 'isle'); }
  if (P.openKind === 'cift' && m.type === 'run') {
    if (!m.lim || m.lim.turn !== G.turnNo || m.lim.by !== i) m.lim = { turn: G.turnNo, by: i, lo: 0, hi: 0 };
    m.lim[opt.side]++;
  }
  // işlek taşı yandan alıp masadaki pere işlerse: atanın 101 cezası durur (artık silinmez), başka ceza da yazılmaz
  if (P.sideRef && P.sideRef.entry && P.sideTile === t) logEv(i, 'işlek taşı pere işledi (atanın 101 cezası duruyor)');
  else openCharge(P, [t], 'seri', 'herTas');
  noteUse(P, t);
  if (m.owner === i) growOpen(P, 'seri', opt.p || m.items[0].n);   // açtığı turda kendi perine: 13-13-13'ün yanına 13 = +13
}
// Atış. Yanlışa atma cezasını burada keser.
function doDiscard(i, tile) {
  const P = G.players[i];
  removeFromHand(P, tile);
  const finishing = handOf(P).length === 0;
  const wrong = !finishing && penOn('islek') && isWrongDiscard(tile, G.table);
  const okeyThrow = !finishing && !wrong && !!tile.wild && penOn('okeyAt');
  H.discarded(i);
  tile.gost = false;                         // atılan gösterge sıradan taşa döner
  P.discards.push(tile);
  G.lastDiscard = { by: i, id: tile.id };
  logEv(i, 'taş attı: ' + tileName(tile));
  if (wrong) {
    addPenalty(P, 'wrong', 'Yanlışa atma', 101, tile.id);
    const tail = ' ' + tileName(tile) + ' masadaki bir pere işleniyordu. +101 ceza';
    H.toast(youTxt(P, 'Yanlışa taş attın!' + tail, P.name + ' yanlışa taş attı!' + tail), 'bad');
    H.banner(ozne(P, 'İŞLEK TAŞ ATTI', 'İŞLEK TAŞ ATTIN'), '+101 ceza', 'bad', { i: P.i });
    H.sfx('penalty');
    logEv(i, 'YANLIŞA ATTI: ' + tileName(tile) + ' (+101 ceza)');
  }
  // kalan taş sayısı duyurulmaz (oyuncular rakibin kaç taşı kaldığını bilmez; botlar durumdan zaten bilir)
  if (okeyThrow) {
    addPenalty(P, 'wrong', 'Okey attı', 101, tile.id);
    H.toast(youTxt(P, 'Okey attın! +101 ceza', P.name + ' okey attı! +101 ceza'), 'bad');
    H.banner(ozne(P, 'İŞLEK TAŞ ATTI', 'İŞLEK TAŞ ATTIN'), 'Okey · +101 ceza', 'bad', { i: P.i });
    H.sfx('penalty');
    logEv(i, 'OKEY ATTI (+101 ceza)');
  }
  if (finishing) {
    finishHand(i, { okey: !!tile.wild, elden: P.openedThisTurn });
    return 'finish';
  }
  return wrong ? 'wrong' : 'ok';
}
function advanceTurn() {
  G.turn = (G.turn + 1) % 4; G.phase = 'draw'; G.turnNo++;
  G.players.forEach(p => { p.openedThisTurn = false; p.sideTile = null; p.sideUsed = false; p.sideRef = null; p.sideReturned = false; p.openSnap = null; p.turnSnap = null; p.regathered = false; p.pairsThisTurn = 0; p.swapThisTurn = false; p.pend = null; p.yerden = null; });
  if (!G.deck.length) { endHandDraw(); return; }
  H.render();
  H.turn(G.turn);
}

/* ---------- El sonu ---------- */
function finishHand(winner, info) {
  if (G.phase === 'over') return;
  G.phase = 'over';
  const elden = !!info.elden && G.players.every((p, k) => k === winner || !p.opened), okey = !!info.okey; // elden = kafa: kimse açmadan, açtığı turda bitirmek
  const mult = (elden ? 2 : 1) * (okey ? 2 : 1);
  const cift = G.players[winner].openKind === 'cift';
  H.ev('finish', { i: winner, elden, okey, cift });
  const res = scoreHand(G.players.map(p => ({ opened: p.opened, cift: p.openKind === 'cift', hand: handOf(p), penLog: p.penLog })), winner, { elden, okey, cift, team: !!G.cfg.team });
  const W = G.players[winner];
  const tags = [];
  if (elden) tags.push('Kafa ×2');
  if (okey) tags.push('Okey atarak bitme ×2');
  if (cift) tags.push('Çift bitirdi: rakipler ×2');
  if (G.cfg.team) tags.push('Eşli: ' + G.players[(winner + 2) % 4].name + ' 0 yazıldı');
  const rec = {
    no: G.hands.length + 1, kind: elden && okey ? 'elden+okey' : elden ? 'elden' : okey ? 'okey' : 'normal',
    winner, mult, cift, tags, draw: false, per: res,
    title: W.name + ' eli bitirdi',
    penalties: G.players.map(p => p.penalty), opened: G.players.map(p => !!p.opened)
  };
  G.hands.push(rec);
  res.forEach((r, i) => { G.totals[i] += r.total; });
  if (okey && elden) H.banner(ozne(W, 'OKEYLE ELDEN BİTTİ!', 'OKEYLE ELDEN BİTTİN!'), 'Puanlar ×4', 'gold', { i: W.i });
  else if (okey) H.banner(ozne(W, 'OKEY ATARAK BİTTİ!', 'OKEY ATARAK BİTTİN!'), 'Puanlar ×2', 'gold', { i: W.i });
  else if (elden) H.banner(ozne(W, 'ELDEN BİTTİ!', 'ELDEN BİTTİN!'), 'Puanlar ×2', 'gold', { i: W.i });
  else if (cift) H.banner(ozne(W, 'ÇİFTLE BİTTİ!', 'ÇİFTLE BİTTİN!'), 'Rakiplerin puanı ×2', 'gold', { i: W.i });
  if (okey || elden || cift) H.sfx('okey'); else H.sfx('win');
  logEv(winner, 'ELİ BİTİRDİ' + (tags.length ? ' (' + tags.join(', ') + ')' : ''));
  H.render();
  H.handEnd(rec, G.hands.length >= G.cfg.hands);
}
// (eski kural, artık kullanılmıyor) herkes çift açınca el sayılmazdı
function hepsiCift() { return G.players.every(p => p.opened && p.openKind === 'cift'); }
function voidHand() {
  if (G.phase === 'over') return;
  G.phase = 'over';
  const per = G.players.map(() => ({ base: 0, pen: 0, total: 0, notes: ['El sayılmadı'], pens: [] }));
  const rec = {
    no: G.hands.length + 1, kind: 'void', winner: null, mult: 1, tags: ['Herkes çift açtı: el yeniden oynanır'], draw: true, void: true, per,
    title: 'Herkes çift açtı, el sayılmadı', penalties: G.players.map(() => 0), opened: G.players.map(p => !!p.opened)
  };
  H.banner('EL SAYILMADI', 'Herkes çift açtı · el yeniden dağıtılıyor', 'info');
  logEv(-1, 'Herkes çift açtı: el sayılmadı, yeniden oynanacak.');
  H.sfx('draw');
  H.render();
  H.handEnd(rec, false);
}
function endHandDraw() {
  if (G.phase === 'over') return;
  G.phase = 'over';
  const res = scoreHand(G.players.map(p => ({ opened: p.opened, cift: p.openKind === 'cift', hand: handOf(p), penLog: p.penLog })), null, { draw: true });
  const rec = {
    no: G.hands.length + 1, kind: 'draw', winner: null, mult: 1, tags: ['Taşlar bitti'], draw: true, per: res,
    title: 'Taşlar bitti, kimse bitiremedi', penalties: G.players.map(p => p.penalty), opened: G.players.map(p => !!p.opened)
  };
  G.hands.push(rec);
  res.forEach((r, i) => { G.totals[i] += r.total; });
  logEv(-1, 'Taşlar bitti.');
  H.sfx('draw');
  H.render();
  H.handEnd(rec, G.hands.length >= G.cfg.hands);
}
// oyun boyunca elini en az bir kez açanlar (çip dağıtımı için)
function everOpened() { return [0, 1, 2, 3].map(i => G.hands.some(h => h.opened && h.opened[i])); }
function nextHand() {
  if (G.hands.length >= G.cfg.hands) { G.finished = true; H.gameEnd(); return; }
  G.handNo++;
  startHand();
}

/* ---------- İnsan hamleleri ---------- */
function humanTurnErr(needPhase) {
  if (!G || G.phase === 'over') return fail('El bitti.');
  if (G.players[ME].bot) return fail('Bot oyunu.');
  if (G.turn !== ME) return fail('Sıra ' + G.players[G.turn].name + ' oyuncusunda, biraz bekle.');
  if (needPhase === 'draw' && G.phase !== 'draw') return fail('Bu turda zaten taş çektin. Şimdi bir taş atmalısın.');
  if (needPhase === 'discard' && G.phase !== 'discard') return fail('Önce yerden çekmeli ya da yandan taş almalısın.');
  return null;
}
function hDraw(src) {
  const e = humanTurnErr('draw'); if (e) return e;
  if (src === 'side') {
    const prev = G.players[(ME + 3) % 4];
    if (!prev.discards.length) return fail('Yandan alınacak taş yok. ' + prev.name + ' henüz taş atmadı.');
    const top = prev.discards[prev.discards.length - 1];
    const t = takeSide(ME);
    logEv(ME, 'yandan aldı: ' + tileName(t));
    H.sfx('draw'); H.render();
    return { ok: true, tile: t, msg: 'Yandan aldın: ' + tileName(t) };
  }
  if (!G.deck.length) { endHandDraw(); return { ok: true }; }
  const t = drawFromDeck(ME);
  logEv(ME, 'yerden çekti');
  H.sfx('draw'); H.render();
  return { ok: true, tile: t, msg: 'Çektin: ' + tileName(t) };
}
function openPlanInfo(prefer, strict) {
  const P = G.players[ME];
  const an = rackAnalysis(P.slots);
  const ay = sonTasAyir(P, an.melds); if (ay !== an.melds) { an.melds = ay; an.points = ay.reduce((a, m) => a + m.value, 0); }   // hepsi pere giriyorsa bitiş taşı elde kalır
  const needS = seriesNeed(ME), needP = pairsNeed(ME);
  // Tek seferde bütün taşlarını açıp (işleme yapmadan) bitirebiliyorsan sayı tutmasa bile açabilirsin (elinde bitiş taşı kalmalı)
  const laid = an.melds.reduce((a, m) => a + m.items.length, 0);
  const finishOpen = an.melds.length > 0 && handOf(P).length - laid === 1;
  const sOK = (an.points >= needS && an.melds.length > 0) || finishOpen;
  const pOK = an.pairs.length >= needP;
  let kind = null;
  if (strict) kind = prefer === 'cift' ? (pOK ? 'cift' : null) : (sOK ? 'seri' : null);
  else if (prefer === 'cift') kind = pOK ? 'cift' : (sOK ? 'seri' : null);
  else kind = sOK ? 'seri' : (pOK ? 'cift' : null);
  return { an, needS, needP, sOK, pOK, kind };
}
function hOpen(prefer, strict) {
  const e = humanTurnErr('discard'); if (e) return e;
  const P = G.players[ME];
  const snap0 = takeSnap(P);
  if (P.opened) return fail('Elini zaten açtın.');
  const want = prefer === 'cift' ? 'cift' : 'seri';
  if (P.pend && P.pend.kind !== want) return fail('Önce başladığın ' + (P.pend.kind === 'cift' ? 'çift' : 'seri') + ' açılışını tamamla ya da Geri Topla.');
  const pl = openPlanInfo(prefer, strict);
  // Parça parça açılış: limit tutmuyorsa indirilenler bekler; aynı turda indirilenler toplanır
  const cur = want === 'cift' ? pl.an.pairs.length : pl.an.points;
  if (P.pend || (!pl.kind && cur > 0 && !(want === 'seri' && pl.pOK && !strict))) {
    if (!cur) return fail(want === 'cift' ? 'Istakada indirilecek çift yok.' : 'Istakada indirilecek per yok.');
    const pend0 = P.pend ? Object.assign({}, P.pend, { tiles: P.pend.tiles.slice(), pairs: P.pend.pairs.slice() }) : null;
    if (!P.pend) P.pend = { kind: want, val: 0, snap: snap0, tiles: [], pairs: [] };
    const pd = P.pend;
    if (want === 'seri') {
      for (const a of pl.an.melds) {
        for (const it of a.items) { removeFromHand(P, it.t); pd.tiles.push(it.t); }
        for (const q of seriBol(a)) G.table.push({ id: G.meldSeq++, owner: ME, kind: 'series', type: q.type, items: q.items.map(x => Object.assign({ by: ME }, x)) });
      }
    } else {
      for (const pr of pl.an.pairs) {
        for (const t of pr) { removeFromHand(P, t); pd.tiles.push(t); }
        pd.pairs.push(pr);
        G.table.push({ id: G.meldSeq++, owner: ME, kind: 'pair', type: 'pair', items: pr.map(t => ({ t, c: t.c, n: t.n })) });
      }
    }
    pd.val += cur; bumpClock();
    if (handOf(P).length === 0) { restoreSnap(P, snap0); P.pend = pend0; H.render(); return fail(LAST_MSG); }
    const need = want === 'cift' ? pairsNeed(ME) : seriesNeed(ME);
    const finishOpen = want === 'seri' && handOf(P).length === 1;
    if (pd.val >= need || finishOpen) {
      // açılış tamam
      P.opened = true; P.openKind = want; P.openVal = pd.val; P.openedThisTurn = true; H.ev('open', { i: ME, kind: want, val: pd.val });
      if (want === 'seri') {
        openCharge(P, pd.tiles, 'seri');
        if (pd.val > G.maxSeries) { G.maxSeries = pd.val; G.maxSeriesBy = P.name; }
        awardRecord(P, 'seri', pd.val);
      } else {
        openCharge(P, pd.tiles, 'cift', undefined, pd.pairs);
        if (pd.val > G.maxPairs) { G.maxPairs = pd.val; G.maxPairsBy = P.name; }
        awardRecord(P, 'cift', pd.val);
      }
      pd.tiles.forEach(t => noteUse(P, t));
      logEv(ME, (want === 'seri' ? 'El açtı: ' + pd.val + ' puan' : 'Çift açtı: ' + pd.val + ' çift'));
      P.openSnap = pd.snap; P.pend = null;
      H.sfx('open'); H.render();
      return { ok: true, msg: want === 'seri' ? 'Elini açtın: ' + P.openVal + ' puan.' : 'Çift açtın: ' + P.openVal + ' çift.', kind: want };
    }
    H.sfx('open'); H.render();
    return { ok: true, msg: 'Açılış ' + pd.val + '/' + need + (want === 'cift' ? ' çift' : '') + ': taş atmadan bir ' + (want === 'cift' ? 'çift' : 'per') + ' daha indir. Tamamlamadan taş atarsan yanlış açma cezası (+101) yazılır; düzeltmek için Geri Topla.', pending: true };
  }
  if (!pl.kind) {
    const sideFail = () => {
      if (!P.sideTile || P.sideUsed) {
        if (!penOn('yanlisAcma')) return '';
        addPenalty(P, 'badopen', 'Yanlış el açma', 101);
        H.toast(youTxt(P, 'Yanlış el açma! +101 ceza', P.name + ' yanlış el açtı: +101 ceza'), 'bad');
        H.banner(ozne(G.players[ME], 'ELİNİ YANLIŞ AÇTI', 'ELİNİ YANLIŞ AÇTIN'), '+101 ceza', 'bad', { i: ME }); H.sfx('penalty');
        logEv(ME, 'yanlış el açtı (+101 ceza)');
        return ' Yanlış el açtığın için +101 ceza yedin.';
      }
      const nm = tileName(P.sideTile);
      returnSide(P);
      if (!penOn('yanlisAcma')) return ' Yandan aldığın taş geri bırakıldı.';
      addPenalty(P, 'badopen', 'Yanlış el açma', 101);
      H.toast(youTxt(P, 'Yanlış el açma! Yandan aldığın taş geri gitti, +101 ceza', P.name + ' yanlış el açtı: +101 ceza'), 'bad');
      H.banner(ozne(G.players[ME], 'ELİNİ YANLIŞ AÇTI', 'ELİNİ YANLIŞ AÇTIN'), '+101 ceza', 'bad', { i: ME }); H.sfx('penalty');
      logEv(ME, 'yanlış el açtı (+101 ceza), ' + nm + ' geri bırakıldı');
      return ' Yandan aldığın taşla yanlış el açtığın için +101 ceza yedin, taş geri bırakıldı.';
    };
    if (prefer === 'cift') {
      let m = 'Çift açmak için en az ' + pl.needP + ' çift dizmelisin (şu an ' + pl.an.pairs.length + ').';
      const tp = topOpen('cift', ME);
      if (G.cfg.mode === 'katlamali' && tp.v > 0) m = 'Katlamalı: ' + tp.by + ' ' + tp.v + ' çiftle açtı. En az ' + pl.needP + ' çift gerekli (şu an ' + pl.an.pairs.length + ').';
      return fail(m + sideFail());
    }
    let m = 'El açmak için perlerin toplamı en az ' + pl.needS + ' olmalı (şu an ' + pl.an.points + ').';
    const ts = topOpen('seri', ME);
    if (G.cfg.mode === 'katlamali' && ts.v > 0) m = 'Katlamalı: ' + ts.by + ' ' + ts.v + ' puanla açtı. Elini açmak için en az ' + pl.needS + ' puan gerekli (şu an ' + pl.an.points + ').';
    if (pl.an.points === 0) m += ' Önce ıstakada en az 3 taşlı per dizmelisin.';
    return fail(m + sideFail());
  }
  let msg;
  if (pl.kind === 'seri' && pl.an.melds.some(m => m.items.some(x => x.t.fromPair))) return fail('Çiftten aldığın gösterge ile seri açamazsın.');
  if (pl.kind === 'seri') {
    const pts = openSeries(ME, pl.an.melds);
    msg = 'Elini açtın: ' + pts + ' puan.';
  } else {
    const n = openPairs(ME, pl.an.pairs);
    msg = 'Çift açtın: ' + n + ' çift. Artık çift ve seri perlere işleyebilirsin (bir turda perin her ucuna en fazla 2 taş).';
  }
  H.sfx('open');
  if (handOf(P).length === 0) { restoreSnap(P, snap0); H.render(); return fail(LAST_MSG); }
  P.openSnap = snap0;
  H.render();
  return { ok: true, msg, kind: pl.kind };
}
// Seçili taşları işle. meldId verilmezse uygun ilk pere işler.
function hProcess(tileIds, meldId, side) {   // side: 'lo' (sol uç) / 'hi' (sağ uç) — taşın bırakıldığı taraf
  const e = humanTurnErr('discard'); if (e) return e;
  const P = G.players[ME];
  const snap0 = takeSnap(P);
  if (!P.opened) return fail('Önce elini açmalısın, sonra taş işleyebilirsin.');
  markTurn(P, snap0);
  if (!tileIds.length) return fail('İşlemek için önce rafından bir taş seç.');
  let count = 0, lastErr = '';
  for (const id of tileIds) {
    const t = P.slots.find(x => x && x.id === id);
    if (!t) continue;
    let done = false, blocked = false;
    const melds = meldId ? [tableMeldById(meldId)].filter(Boolean) : G.table;
    let yasak = false;
    for (const m of melds) {
      if (m.kind !== 'series') continue;
      if (yasakGrup(P, m.items.map(x => x.t).concat(t)) && extendOptions(m, t)) { yasak = true; continue; }
      const o = extOpts(P, m, t);
      if (o) { processTile(ME, t, m, (side && o.find(x => x.side === side)) || o[0]); count++; done = true; logEv(ME, tileName(t) + ' işledi'); break; }
      if (extendOptions(m, t)) blocked = true;
    }
    if (!done && yasak) lastErr = YASAK_MSG;
    else if (!done && blocked) lastErr = LIMIT_MSG;
    else if (!done) lastErr = tileName(t) + (meldId ? ' bu pere işlenemez.' : ' için uygun bir per yok.');
  }
  if (!count) return fail(lastErr || 'İşlenecek taş bulunamadı.');
  H.sfx('open');
  if (handOf(P).length === 0) { restoreSnap(P, snap0); H.render(); return fail(LAST_MSG); }
  H.render();
  return { ok: true, count, msg: count + ' taş işlendi.' + (lastErr ? ' ' + lastErr : '') };
}
function hLay() {
  const e = humanTurnErr('discard'); if (e) return e;
  const P = G.players[ME];
  const snap0 = takeSnap(P);
  if (!P.opened) return fail('Önce elini açmalısın.');
  markTurn(P, snap0);
  if (P.openKind === 'cift') return hProcessPairs();
  const an = rackAnalysis(P.slots);
  if (!an.melds.length) return fail('Istakada indirilecek per yok. En az 3 taşlı bir per dizmelisin.');
  an.melds = sonTasAyir(P, an.melds);
  if (an.melds.some(m => yasakGrup(P, m.items.map(x => x.t)))) return fail(YASAK_MSG);
  layMelds(ME, an.melds);
  H.sfx('open');
  if (handOf(P).length === 0) { restoreSnap(P, snap0); H.render(); return fail(LAST_MSG); }
  H.render();
  return { ok: true, msg: an.melds.length + ' per indirdin.' + (handOf(P).length === 1 ? BITIR_MSG : '') };
}
// Perdeki okeyi gerçek taşla değiş: okeyi perde bırakan oyuncuya 101 ceza yazılır
function swapOkey(i, m, idx, t, t2) {
  if (!t2) kaydet('cal', t.id, m.id);
  G.players[i].swapThisTurn = true; bumpClock(); H.ev('swap', { i, gost: !!m.items[idx].t.gost });
  const it = m.items[idx];
  const by = it.by !== undefined ? it.by : m.owner;
  if (globalThis.CZSAY && by !== i && !it.t.gost) { const k = 'calinti_' + (it.ns || '?') + '_' + (m.kind === 'pair' ? 'cift' : m.type + m.items.length) + '_' + G.players[by].openKind + (it.nd > 8 ? '_erken' : '_gec'); globalThis.CZSAY[k] = (globalThis.CZSAY[k] || 0) + 1; }
  const joker = t2 ? doSwap2(m, idx, t, t2, i) : doSwap(m, idx, t);
  if (!joker.gost) {   // bu tur yerden alınan okeyi not et (görünmez)
    const P = G.players[i];
    P.calOkey = (P.calOkey || 0) + 1;   // herkes gördü: bu oyuncunun elinde okey var (masaya koyana kadar)
    P.yerden = { turn: G.turnNo, ids: (P.yerden && P.yerden.turn === G.turnNo ? P.yerden.ids : []).concat(joker.id) };
  }
  if (joker.gost && m.kind === 'pair') joker.fromPair = true;   // çiftten alınan gösterge ile seri açılamaz
  if (joker.gost) {
    logEv(i, 'göstergeyi aldı (' + tileName(t) + ' koydu)');
    H.toast(youTxt(G.players[i], 'Göstergeyi aldın: çiftte her taşla eşleşir', G.players[i].name + ' göstergeyi aldı'), 'info');
    return joker;
  }
  if (by !== i && G.cfg.team && by === (i + 2) % 4) {
    logEv(i, 'eşinin okeyini çaldı (ceza yok)');
    H.toast(youTxt(G.players[i], 'Eşinin okeyini aldın: ceza yok', G.players[i].name + ' eşinin okeyini aldı: ceza yok'), 'good');
  } else if (by !== i && penOn('okeyCal')) {
    const V = G.players[by];
    addPenalty(V, 'okey', 'Okeyi çalındı', 101, 0, i);
    (G.cezaYaz = G.cezaYaz || [0, 0, 0, 0])[i] += 101;
    logEv(i, V.name + ' oyuncusunun okeyini çaldı (+101 ceza)');
    H.toast(youTxt(G.players[i], 'Okey çaldın: ' + V.name + ' +101 ceza', G.players[i].name + ' okey çaldı: ' + V.name + ' +101 ceza'), V.human && !G.cfg.humans ? 'bad' : 'good');
    H.sfx('penalty');
  }
  return joker;
}
// Tümünü işle: ıstakadaki işlenebilen tüm (okey olmayan) taşları perlere işler
function hProcessAll() {
  const e = humanTurnErr('discard'); if (e) return e;
  const P = G.players[ME];
  const snap0 = takeSnap(P);
  if (!P.opened) return fail('Önce elini açmalısın, sonra taş işleyebilirsin.');
  markTurn(P, snap0);
  let count = 0, swaps = 0, changed = true, guard = 0;
  while (changed && guard++ < 60) {
    changed = false;
    const el = P.slots.filter(Boolean), sy = P.sideTile && !P.sideUsed ? el.indexOf(P.sideTile) : -1;
    if (sy > 0) el.unshift(el.splice(sy, 1)[0]);   // yandan alınan taş önce işlenir: elde kalan son taş o olamaz
    for (const t of el) {
      if (t.wild) continue;
      if (el.length > 1) for (const m of G.table) {   // son taş elde kalır: el, o taş atılarak biter
        if (m.kind !== 'series') continue;
        const o = extOpts(P, m, t);
        if (o) { processTile(ME, t, m, o[0]); logEv(ME, tileName(t) + ' işledi'); count++; changed = true; break; }
      }
      if (changed) break;
      // okey / gösterge alma: masadaki okeyin yerine tutan taş konur, okey ele gelir
      for (const m of G.table) {
        const idx = m.items.findIndex((it, k) => (it.t.wild || it.t.gost) && canSwapAt(m, k, t));
        if (idx < 0) continue;
        const joker = swapOkey(ME, m, idx, t);
        removeFromHand(P, t); noteUse(P, t); giveTile(P, joker);
        logEv(ME, 'okey çaldı (' + tileName(t) + ' koydu)');
        count++; swaps++; changed = true; break;
      }
      if (changed) break;
    }
  }
  if (!count) return fail(handOf(P).length === 1 ? 'Elinde tek taş kaldı: onu at, el bitsin.' : P.openKind === 'cift' ? 'İşlenebilecek taş yok (bir turda perin her ucuna en fazla 2 taş işlenir).' : 'İşlenebilecek taş yok.');
  H.sfx('open');
  if (handOf(P).length === 0) { restoreSnap(P, snap0); H.render(); return fail(LAST_MSG); }
  H.render();
  return { ok: true, count, msg: (swaps ? (count - swaps ? (count - swaps) + ' taş işlendi, ' : '') + 'okey aldın!' : count + ' taş işlendi.') + (handOf(P).length === 1 ? BITIR_MSG : '') };
}
function hSwap(tileId, meldId, idx) {
  const e = humanTurnErr(null); if (e) return e;
  const P = G.players[ME];
  if (!P.opened) return fail('Okey ya da gösterge almak için önce elini açmalısın.');
  markTurn(P);
  const t = P.slots.find(x => x && x.id === tileId);
  const m = tableMeldById(meldId);
  if (!t || !m) return fail('Taş veya per bulunamadı.');
  const need = setSwapNeed(m, idx);
  if (need && !canSwapAt(m, idx, t)) {   // 3'lü aynı sayı peri: eksik iki renk birlikte konur
    const pair = setSwapPair(m, idx, handOf(P));
    const names = need.cols.map(c => faceName(c, need.n)).join(' ve ');
    if (!pair || !pair.includes(t)) return hProcess([t.id], m.id);   // tek taş: okey alınmaz, sadece işlenir
    const joker = swapOkey(ME, m, idx, pair[0], pair[1]);
    pair.forEach(x => { removeFromHand(P, x); noteUse(P, x); });
    giveTile(P, joker);
    logEv(ME, 'okey çaldı (' + names + ' koydu)');
    H.sfx('open'); H.render();
    return { ok: true, msg: 'Okey aldın! Yerine ' + names + ' konuldu.' };
  }
  if (!canSwapAt(m, idx, t)) {
    const it = m.items[idx], o = m.kind === 'pair' ? m.items[1 - idx] : it;
    return fail((it.t.gost ? 'Göstergeyi' : 'Okeyi') + ' almak için yerine tam olarak ' + faceName(o.c, o.n) + ' taşını koymalısın.');
  }
  const joker = swapOkey(ME, m, idx, t);
  removeFromHand(P, t); noteUse(P, t);
  giveTile(P, joker);
  logEv(ME, 'okey çaldı (' + tileName(t) + ' koydu)');
  H.sfx('open');
  H.render();
  return { ok: true, msg: 'Okey aldın! Yerine ' + tileName(t) + ' konuldu.' };
}
// Masada hem seri hem çift açan varsa seri açan da çift indirebilir
function canPairLay(P) { return !!P.opened && P.openKind === 'seri' && G.players.some(p => p !== P && p.opened && p.openKind === 'cift'); }
function hProcessPairs(tileIds) {
  if (tileIds) tileIds = [...new Set(tileIds)];   // aynı taş iki kez gönderilmesin
  const e = humanTurnErr('discard'); if (e) return e;
  const P = G.players[ME];
  const snap0 = takeSnap(P);
  if (!P.opened) return fail('Önce elini çift olarak açmalısın.');
  markTurn(P, snap0);
  if (P.openKind !== 'cift' && !canPairLay(P)) return fail('Seri açtığın için çift indiremezsin (masada çift açan yoksa); taşları perlere işle.');
  let pairs;
  if (tileIds && tileIds.length) {
    const tiles = tileIds.map(id => P.slots.find(x => x && x.id === id)).filter(Boolean);
    if (tiles.length < 2) return fail('Çift işlemek için en az iki taş seç.');
    pairs = bestPairs(tiles).pairs;
    if (!pairs.length) return fail('Seçtiğin taşlar çift oluşturmuyor (aynı renk ve sayı olmalı).');
  } else {
    pairs = rackAnalysis(P.slots).pairs;
    if (!pairs.length) return fail('İşlenecek çift yok. Istakada yan yana iki aynı taş dizmelisin.');
  }
  if (pairs.some(pr => yasakGrup(P, pr))) return fail(YASAK_MSG);
  let note = '';
  if (P.openKind !== 'cift') {
    // seri açan, masada çift açan varken istediği kadar çift indirebilir (yandan alınan taşın çifti önce)
    if (P.sideTile && !P.sideUsed) {
      const k = pairs.findIndex(pr => pr.includes(P.sideTile));
      if (k > 0) pairs.unshift(pairs.splice(k, 1)[0]);
    }
    P.pairsThisTurn = (P.pairsThisTurn || 0) + pairs.length;
  }
  addPairs(ME, pairs);
  H.sfx('open');
  if (handOf(P).length === 0) { restoreSnap(P, snap0); H.render(); return fail(LAST_MSG); }
  H.render();
  return { ok: true, msg: pairs.length + ' çift ' + (P.openKind === 'cift' ? 'işlendi' : 'indirildi') + '.' + note };
}
// Yandan alıp kullandığın taşın aynısı (eşi) elindeyse o tur onu sağına atamazsın
function yanEsiYasak(P, t) {
  const y = P.sideTile;
  return !!(y && P.sideUsed && t && t !== y && !t.wild && !y.wild && t.c === y.c && t.n === y.n && handOf(P).length > 1);
}
const YAN_ESI_MSG = t => 'Yandan aldığın ' + tileName(t) + ' taşının aynısını bu tur atamazsın. Başka bir taş at.';
// SÜRESİ DOLAN OYUNCU: çektiği taşı değil, elindeki EN KÜÇÜK taşı atar; işlek taş ve okey atılmaz (başka çare yoksa)
function otoSec(el) {
  const ts = el.filter(Boolean);
  const sira = (a, b) => (a.n - b.n) || (a.c - b.c);
  const temiz = ts.filter(t => !t.wild && !isWrongDiscard(t, G.table)).sort(sira);
  if (temiz.length) return temiz[0];
  const okeysiz = ts.filter(t => !t.wild).sort(sira);
  return okeysiz[0] || ts[0] || null;
}
// Süre dolunca sunucunun yaptığı hamle. Üst üste 2 kez dolan oyuncunun sonraki sırası 10 sn, ondan sonraki 5 sn;
// 4. kez de dolarsa masadan atılır, yerine el açmayan "kukla" bot geçer. Dönüş: atılan koltuk (yoksa null)
function otoHamle() {
  if (G.phase === 'over') { nextHand(); return null; }
  const i = G.turn, P = G.players[i];
  if (P.bot) return null;
  ME = i; G._oto = true;
  try {
    if (G.phase === 'draw') hDraw('deck');
    if (G.phase === 'discard' && G.turn === i) {
      if (P.pend || (P.sideTile && !P.sideUsed)) hRegather();
      if (P.sideTile && !P.sideUsed) { hReturnSide(); if (G.phase === 'draw') hDraw('deck'); }
    }
    if (G.phase === 'discard' && G.turn === i) {
      const el = handOf(P), ilk = otoSec(el);
      for (const t of [ilk, ...el.filter(x => x && x !== ilk)]) { if (!t) continue; const r = hDiscard(t.id); if (G.turn !== i || G.phase === 'over' || (r && r.ok !== false)) break; }
    }
  } finally { G._oto = false; }
  P.sureSay = (P.sureSay || 0) + 1;
  if (P.human && G.cfg.humans && P.sureSay < 4) H.toast(youTxt(P, 'Süren doldu, senin yerine oynandı (' + P.sureSay + '/4).' + (P.sureSay === 3 ? ' Bir daha dolarsa masadan kalkarsın!' : ' 4 kez dolarsa masadan kalkarsın.'), ''), 'bad');   // yalnız süresi dolana görünür
  if (P.sureSay >= 4 && P.human) {
    const ad = (P.name || 'Oyuncu') + ' (Bot)';
    if (P.slots) { P.hand = P.slots.filter(Boolean); P.slots = null; }
    P.human = false; P.bot = true; P.kukla = true; P.name = ad;
    G.cfg.humans = (G.cfg.humans || [true, true, true, true]).slice(); G.cfg.humans[i] = false;
    G.cfg.names = (G.cfg.names || []).slice(); G.cfg.names[i] = ad;
    G._hazir = (G._hazir || []).filter(x => x !== i);
    logEv(i, 'süresi 4 kez doldu, masadan atıldı');
    return { atildi: i, ad };
  }
  return null;
}
// Sıradaki oyuncunun süresi (sn): 2 kez dolduysa 10, 3 kez dolduysa 5
function sureSn(TUR) {
  const P = G && G.players[G.turn];
  const k = P && !P.bot ? (P.sureSay || 0) : 0;
  return k >= 3 ? 5 : k === 2 ? 10 : TUR;
}
function hDiscard(tileId) {
  const e = humanTurnErr('discard'); if (e) return e;
  const P = G.players[ME];
  if (!G._oto) P.sureSay = 0;   // oyuncu kendisi oynadı: süre sayacı sıfırlanır
  let t = P.slots.find(x => x && x.id === tileId);
  if (!t) return fail('Taş bulunamadı.');
  if (P.pend) {                                  // açılış tamamlanmadan taş atıldı: geri alınır, +101
    const pd = P.pend; P.pend = null;
    restoreSnap(P, pd.snap);
    const pen = penOn('yanlisAcma');
    if (pen) { addPenalty(P, 'badopen', 'Yanlış el açma', 101); H.banner(ozne(P, 'ELİNİ YANLIŞ AÇTI', 'ELİNİ YANLIŞ AÇTIN'), '+101 ceza', 'bad', { i: P.i }); H.sfx('penalty'); }
    logEv(ME, 'açılışı tamamlayamadı' + (pen ? ' (+101 ceza)' : ''));
    if (P.sideTile && !P.sideUsed) {
      returnSide(P); H.render();
      return fail('Açılışını tamamlamadan taş atamazsın' + (pen ? ': +101 ceza yedin' : '') + '. Yandan aldığın taş geri bırakıldı, desteden çekmelisin.');
    }
    H.toast(youTxt(P, 'Açılış tamamlanmadı' + (pen ? ': +101 ceza' : ''), pen ? P.name + ' açılışını tamamlayamadı: +101 ceza' : ''), 'bad');
    t = P.slots.find(x => x && x.id === tileId);
    if (!t) { H.render(); return fail('Taş bulunamadı.'); }
  }
  if (P.sideTile && !P.sideUsed) {
    const nm = tileName(P.sideTile);
    return fail(!P.opened ? 'Yandan aldığın ' + nm + ' taşıyla önce elini açmalısın. Açamayacaksan taşı Yan kutusuna geri sürükle.'
      : P.openKind === 'cift' ? 'Yandan aldığın ' + nm + ' taşıyla önce çift indirmelisin. Kullanamayacaksan taşı Yan kutusuna geri sürükle.'
      : 'Yandan aldığın ' + nm + ' taşını önce işlemeli ya da per indirmelisin. Kullanamayacaksan taşı Yan kutusuna geri sürükle.');
  }
  if (yanEsiYasak(P, t)) return fail(YAN_ESI_MSG(t));
  if (P.regathered && !P.opened && penOn('yanlisAcma')) {
    addPenalty(P, 'badopen', 'Yanlış el açma', 101);
    H.toast(youTxt(P, 'Elini geri toplayıp yeniden açamadın: +101 ceza', P.name + ' elini geri toplayıp açamadı: +101 ceza'), 'bad'); H.sfx('penalty');
    logEv(ME, 'geri topladığı eli yeniden açamadı (+101 ceza)');
    P.regathered = false;
  }
  const r = doDiscard(ME, t);
  H.sfx('discard');
  if (r === 'finish') return { ok: true, finished: true };
  advanceTurn();
  continueFlow();
  return { ok: true, wrong: r === 'wrong' };
}
function hReturnSide() {
  const e = humanTurnErr('discard'); if (e) return e;
  const P = G.players[ME];
  if (P.pend && P.sideTile) {   // yarım kalan açılış önce geri toplanır (taş iki kez geri bırakılmasın)
    restoreSnap(P, P.pend.snap); P.pend = null; P.regathered = true;
  }
  if (!P.sideTile || P.sideUsed) return fail('Geri bırakılacak yandan alınmış taş yok.');
  const nm = tileName(P.sideTile);
  returnSide(P);
  P.turnSnap = null; P.openSnap = null;   // eski anlık görüntüler yandaki taşı içerir: Geri Topla onu ikinci kez getirmesin
  logEv(ME, 'yandan aldığı taşı geri bıraktı: ' + nm);
  H.sfx('discard'); H.render();
  return { ok: true, msg: nm + ' geri bırakıldı. Bu turda desteden çekmelisin.' };
}
// ÇİFT AÇ'a basılınca inecek çiftlerden biri "yandan alınan taş + gösterge" mi ve bu masada o taşa ceza yazılabilir miydi?
// Evetse önce dayı sorar (App.js): ceza yazılmayacağını bilsin, hata sanmasın.
function gostSor() {
  const P = G && G.players[ME];
  if (!P || P.bot || !P.slots || G.turn !== ME || G.phase !== 'discard' || !P.sideTile || P.sideUsed) return false;
  if (!penOn(P.opened && !(P.sideRef && P.sideRef.entry) ? 'herTas' : 'yanAc')) return false;
  return rackAnalysis(P.slots).pairs.some(pr => gostYan(P, pr));
}
// Geri Topla: bu turda açılan el (ve sonrasındaki işlemler) geri alınır
function hRegather() {
  const e = humanTurnErr('discard'); if (e) return e;
  const P = G.players[ME];
  if (P.pend) {
    restoreSnap(P, P.pend.snap); P.pend = null; P.regathered = true;
    logEv(ME, 'elini geri topladı'); H.sfx('discard'); H.render();
    return { ok: true, msg: 'Elini geri topladın. Düzeltip yeniden açabilirsin.' + (penOn('yanlisAcma') ? ' Açamadan taş atarsan +101 ceza yersin.' : '') };
  }
  if (P.opened && !P.openedThisTurn && P.turnSnap) {   // önceden açık: bu turda işlenen/indirilen taşlar geri gelir, ceza yok
    restoreSnap(P, P.turnSnap); P.turnSnap = null;
    logEv(ME, 'bu turdaki işlemlerini geri topladı'); H.sfx('discard'); H.render();
    return { ok: true, msg: 'Bu turda işlediğin taşlar ıstakana geri geldi. İstediğin gibi yeniden oynayabilirsin.' };
  }
  if (!P.opened || !P.openedThisTurn || !P.openSnap) return fail('Geri toplanacak bu turda yapılmış bir işlem yok.');
  restoreSnap(P, P.openSnap);
  P.openSnap = null; P.regathered = true;
  logEv(ME, 'elini geri topladı');
  H.sfx('discard'); H.render();
  return { ok: true, msg: 'Elini geri topladın. Düzeltip yeniden açabilirsin.' + (penOn('yanlisAcma') ? ' Açamazsan +101 ceza yersin.' : '') };
}
function hArrange(kind) {
  if (!G || G.players[ME].bot) return;
  const P = G.players[ME], tiles = handOf(P);
  let groups;
  if (kind === 'seri') {
    const side = P.sideTile && !P.sideUsed && tiles.includes(P.sideTile) ? P.sideTile : undefined;
    const plan = bestSeries(tiles, side);
    if (side) forceTileIn(plan, side);
    groups = plan.melds.map(m => m.items.map(i => i.t));
    if (plan.leftover.length) groups.push(sortTiles(plan.leftover));
  } else if (kind === 'cift') {
    const sd = P.sideTile && !P.sideUsed && tiles.includes(P.sideTile) ? P.sideTile : null;
    const pw = sd ? pairsWith(tiles, sd, true) : null;
    const bp = pw ? { pairs: pw, leftover: tiles.filter(t => !pw.some(p => p.includes(t))) } : bestPairs(tiles);
    groups = bp.pairs.slice();
    if (bp.leftover.length) groups.push(sortTiles(bp.leftover));
  } else groups = groupByColor(tiles);
  P.slots = arrangeSlots(groups);
}
// Taşı bir yuvaya araya sokarak bırak: komşular boşluğa doğru kayar (değiş-tokuş yok)
function hInsert(from, s, after) { insertSlots(G.players[ME].slots, from, s, after); }
// taşı s yuvasının soluna/sağına yerleştir (dolu ise komşuları en yakın boşluğa kaydırır); saf dizi işlemi
function insertSlots(S, from, s, after) {
  const a = S[from];
  if (!a || from === s) return;
  S[from] = null;
  const row = Math.floor(s / COLS), lo = row * COLS, hi = lo + COLS - 1;
  if (!S[s]) { S[s] = a; return; }
  const left = after ? s : s - 1, right = after ? s + 1 : s;
  if (right <= hi && !S[right]) { S[right] = a; return; }
  if (left >= lo && !S[left]) { S[left] = a; return; }
  let eR = -1, eL = -1;
  for (let k = right; k <= hi; k++) if (!S[k]) { eR = k; break; }
  for (let k = left; k >= lo; k--) if (!S[k]) { eL = k; break; }
  const dR = eR >= 0 ? eR - right : 99, dL = eL >= 0 ? left - eL : 99;
  const sameRow = Math.floor(from / COLS) === row;
  const goLeft = sameRow ? from < s : dL < dR;
  if (eR >= 0 && !goLeft) { for (let k = eR; k > right; k--) S[k] = S[k - 1]; S[right] = a; return; }
  if (eL >= 0) { for (let k = eL; k < left; k++) S[k] = S[k + 1]; S[left] = a; return; }
  S[from] = a; // satır dolu: yer değiştir
  const b = S[s]; S[s] = a; S[from] = b;
}
function hMove(from, to) {
  const P = G.players[ME];
  if (from === to || !P.slots[from]) return;
  const a = P.slots[from]; P.slots[from] = P.slots[to]; P.slots[to] = a;
}

/* ---------- Bot ---------- */
function botDelay() {
  const f = G.cfg.speed === 'fast';
  return (f ? 400 : 800) + Math.floor(rand() * (f ? 200 : 400));
}
function countPairsOf(hand) { return bestPairs(hand).pairs.length; }
// Herkesin görebildiği yerlerde (atılanlar, masadaki perler, gösterge) bu yüzden kaç taş var
function gorunenSay(c, n, haric) {
  let k = 0;
  const say = t => { if (t && t !== haric && !t.wild && t.c === c && t.n === n) k++; };
  for (const p of G.players) for (const t of p.discards || []) say(t);
  for (const m of G.table) for (const x of m.items) say(x.t);
  say(G.gosterge);
  return k;
}
// taşın eşi (ikizi) çıktı mı: artık doğal çift yapılamaz
function ikizCikti(t) { return !!t && gorunenSay(t.c, t.n, t) >= 1; }
// OKEYİN EŞİ: bot çift açarken / indirirken okeyi elindeki hangi tek taşın yanına koysun? (herkesin gördüğü bilgi + kendi eli)
// 1) eşi çıkmış (okey çalınamaz) ve işlek değil  2) işlek ama eşi çıkmış (yine çalınamaz)  3) eşi çıkmamış, işlek değil  4) işlek.
// İşlek taş zaten perlere gidebilir, okeyi ona harcamaz; masadaki bir okeyi alabilecek taş en sona kalır. Aynı sırada yüksek taş önce.
function okeyEsPuan(t) { return G.table.some(m => findSwapIdx(m, t) >= 0) ? t.n - 100 : (ikizCikti(t) ? 200 : 0) + (isWrongDiscard(t, G.table) ? 0 : 100) + t.n; }
function okeyEsSira(P) {
  if (!oz(P, 'okeyEs')) return undefined;
  const m = new Map(), p = t => { let v = m.get(t); if (v === undefined) m.set(t, v = okeyEsPuan(t)); return v; };
  return (a, b) => p(b) - p(a);
}
// Yandan alınan taşı okeyle çift yapıp ceza yazdırmak: okey değerli, küçük taşa harcanmaz.
// 5 ve üstü: hemen kullan. 3–4: sadece eşi çıktıysa (doğal çift artık imkânsız). 1–2: daha büyük taşı bekle.
// Deste bitmek üzereyse (son tur fırsatları) her taşa kullan.
function okeyleYanUygun(t) {
  if (!t) return false;
  if (pj(t) || t.n >= 5) return true;
  if (G.deck.length <= 4) return true;
  return t.n >= 3 && ikizCikti(t);
}
// YAZBOZ: bot solundakiyle yarışıyor mu? (önceki ellerin toplamı + bu eldeki cezalar, herkesin gördüğü sayılar)
// Yazbozda en yakın rakibi solundakiyse ve arası kapanacak kadar yakınsa (250), diğer ikisi daha uzaktaysa (200) evet.
// Kalan el çoksa iki pay da büyür. Yazboz boşken (herkes eşit) yarış yoktur.
function solYaris(P) {
  const k = Math.sqrt(Math.max(1, (G.cfg.hands || 1) - G.hands.length));   // bu el dahil kalan el
  const puan = i => (G.totals[i] || 0) + (G.players[i].penalty || 0), fark = n => Math.abs(puan((P.i + n) % 4) - puan(P.i)), sol = fark(3), diger = Math.min(fark(1), fark(2));
  return sol <= 250 * k && diger >= 200 * k && sol < diger;
}
// Soldan gelen taşın eşi botun elinde yok, ancak OKEYLE çift olur: okeyi ona harcamasın mı? (bu tur eli bitiriyorsa bu kurala bakılmaz)
// - Ceza yazılamıyorsa (cezasız oyun) harcamaz. - Taşın eşi çıkmışsa okey garantidedir, harcayabilir.
// - Eşi çıkmamışsa yalnız 5 ve üstü taşta: eşlide kesin, teklide yazbozda solundakiyle yarışıyorsa.
function okeyYanBos(P, t) {
  if (!oz(P, 'okeyYan') || pj(t) || dogalEs(P.hand, t)) return false;
  if (!penOn(P.opened ? 'herTas' : 'yanAc')) return true;
  return !ikizCikti(t) && (t.n < 5 || !(G.cfg.team || solYaris(P)));
}
// EŞLİ + CEZALI: el açarken soldan gelen 5 ve üstü taşı okeyle çift yapıp cezayı kesin yazdırır
function okeyYanKesin(P, t) { return oz(P, 'okeyYan') && !!G.cfg.team && penOn('yanAc') && !pj(t) && t.n >= 5 && !dogalEs(P.hand, t) && P.hand.some(x => x.wild); }
function dogalEs(hand, t) { return hand.some(x => x !== t && !pj(x) && x.c === t.c && x.n === t.n); }
// okeyle çift yapmaya değer yan taş: eşi çıkmış (çalınamaz) ve yüksek (8+) ya da elin bitmesine yarayacak
function okeyCiftYan(P, t) { return !!t && !t.wild && !pj(t) && ikizCikti(t) && t.n >= 8; }
// Seri açmış bot okeyi elde tutsun mu? Deste bitmiyorsa ve kimse bitmeye yakın değilse (elinde 4'ten az taş kalan yok)
// okey elde kalınca 101 yeme riski düşük; okey elde esneklik sağlar (iki ayrı bekleyen per, soldan ceza yazdırma).
function eskiOkey(P) { return !!(ENV.OKT && G.cfg._deney && !G.cfg._deney[P.i]); }   // test: karşılaştırma için eski davranış
// CEZA YAZDIRMA akıl oyunları (test için ENV.CZ ile deney/kontrol ayrılır)
const CZS = globalThis.CZSAY || null;   // test sayacı
function czSay(k) { if (CZS) CZS[k] = (CZS[k] || 0) + 1; }
function cz(P) { return !(ENV.CZ && G.cfg._deney && !G.cfg._deney[P.i]); }
// Deneme özellikleri: OZ[ad] varsayılan (gerçek oyunda) açık mı. Testte ENV.F=ad → sadece deney koltuklarında açık, diğerlerinde kapalı.
const OZ = { okeyEs: true, okeyYan: true, teh2: true, deger: true, yeniPer: true, doymaYok: true, katAcele: true, ciftKoru: true, durum: true, esli: true, okeyKut: true, bitisKorku: true, ciftOkeyKorku: true, okeyElde: true, okeyCeza: true, okeyGuven: true, tecrube: true, yanPusu: true, sonTur: true, modAc: true, modCek: true, okSaygi: true, okSert: true, kopru: true, modAt: true, durumAc: true, bitir: true, sonHesap: true, yanBit: true, yanCift: true, ciftIn: true, kapi: true, umutsuz: true, temkin: true };
// katlamalıda beklemek pahalı: başkası açınca gereken yükselir. Biri açtıysa ya da çift açmaya yakınsa bekleme.
// ÇOK ELLİ OYUNDA DURUM: son ellerde sıralamaya göre oyun tarzı.
// 'koru': önde ve fark rahat → riske girme (rekor/pusu/okey beklemesi yok, hemen aç).
// 'atak': birincinin çok gerisinde → büyük vuruş kovala (rekoru daha uzaktan bekle, elden bitme pususu geniş).
function durum(P) {
  if (!oz(P, 'durum')) return null;
  const toplamEl = G.cfg.hands || 1; if (toplamEl <= 1) return null;
  const kalanEl = toplamEl - G.hands.length;                      // bu el dahil
  if (kalanEl > Math.max(1, Math.ceil(toplamEl / 4))) return null;   // sadece son çeyrek (4 elde son el, 8'de son 2, 12'de son 3)
  const tt = i => G.cfg.team ? G.totals[i] + G.totals[(i + 2) % 4] : G.totals[i];
  const ben = tt(P.i), rakip = [0, 1, 2, 3].filter(i => i !== P.i && !(G.cfg.team && i === (P.i + 2) % 4)).map(tt).sort((a, b) => a - b);
  const esik = 250 * kalanEl;
  // koru: en yakın rakipten bile çok önde (puanı az olan önde). atak: birincinin çok gerisinde; ama 2.'liği (bahsin geri dönmesi)
  // tehlikeye girecekse kumar oynamaz.
  const sira = rakip.filter(v => v < ben).length;
  let r = null;
  if (sira === 0 && ben + esik < rakip[0]) r = 'koru';
  else if (sira >= 1 && ben > rakip[0] + esik) r = (G.cfg.team || sira >= 2 || rakip[1] - ben > esik) ? 'atak' : null;
  if (r && CZS) czSay('durum_' + r);
  return r;
}
function katBekleme(P) { return (G.cfg.mode === 'katlamali' && oz(P, 'katAcele')) || durum(P) === 'koru'; }
function E_rand() { return (typeof rand === 'function') ? rand() : Math.random(); }
function oz(P, ad) {
  const f = ENV.F ? ENV.F.split(',') : null;
  if (f && f.includes(ad)) return !!(G.cfg._deney && G.cfg._deney[P.i]);
  return !!OZ[ad];
}
// sessiz deneme: hamleyi dener, sonucu döndürür, her şeyi geri alır (ekrana/olaylara yansımaz)
function sessizDene(P, fn) {
  const sn = takeSnap(P), logN = G.log.length, eseq = G.eSeq, ms = G.meldSeq, cy = G.cezaYaz && G.cezaYaz.slice(), sus = {};
  for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'ev']) { sus[k] = H[k]; H[k] = () => {}; }
  const bay = { _yeniPer: P._yeniPer, _dogalCift: P._dogalCift, _okeyCift: P._okeyCift, _okeyCeza: P._okeyCeza, _kopru: P._kopru, _hazirT: P._hazirT };
  let r; try { r = fn(); } catch (e) { r = undefined; }
  Object.assign(P, bay);
  for (const k in sus) H[k] = sus[k];
  restoreSnap(P, sn); G.log.length = Math.min(G.log.length, logN); G.eSeq = eseq; G.meldSeq = ms; if (cy) G.cezaYaz = cy;
  return r;
}
// masadaki bir okeyin yerini tutan taş mı (yandan alıp okeyi çalmak için)
function okeyCalar(P, t) {
  if (!t || t.wild || !penOn('okeyCal')) return false;
  return G.table.some(m => m.owner !== P.i && !(G.cfg.team && m.owner === (P.i + 2) % 4) && findSwapIdx(m, t) >= 0);
}
// yandan aldığı taşla elindeki taşlardan YENİ per kurabiliyor mu (her taş cezası: atana taşın sayısı ×10)
function yeniPerYan(P, t) {
  if (!t || t.wild || P.openKind !== 'seri') return false;
  const pl = bestSeries(P.hand.concat(P.hand.includes(t) ? [] : [t]), t);
  return !!(pl.usesMust && pl.melds.some(m => m.items.some(x => x.t === t) && m.items.every(x => !x.t.wild)));
}
// PUSU (kafa ×2): kimse açmamışken eli bitmeye çok yakın bot açmayı saklar, tek seferde açıp bitirmeyi dener
function kafaPusu(P, plan) {
  if (!cz(P)) return false;
  const d = durum(P);
  if (d === 'koru') return false;
  if (G.deck.length < (d === 'atak' ? 10 : 14)) return false;
  if (G.players.some(o => o !== P && o.opened)) return false;
  const laid = plan.melds.reduce((a, m) => a + m.items.length, 0);
  const kalan = P.hand.length - laid;
  return kalan >= 2 && kalan <= (d === 'atak' ? 6 : 4);
}
// OKEYLE CEZA PERİ (her taş cezalı, seri açmış): soldan gelen taş + elindeki bir taş + okey = 3'lü yeni per.
// Önce aynı sayı 3'lü (okeyi almak için eksik iki renk birden gerekir); seri ancak okeyin tuttuğu taş çalınamıyorsa ya da taş 9 ve üstüyse.
function okeyCezaPer(P, t) {
  if (eskiOkey(P) || !t || t.wild || pj(t) || P.hand.length < 3) return null;
  const ok = P.hand.find(x => x.wild); if (!ok) return null;
  const adaylar = [];
  for (const h of P.hand) {
    if (h.wild || pj(h) || h === t) continue;
    if (h.n === t.n && h.c !== t.c) adaylar.push({ h, set: true });
    else if (h.c === t.c && Math.abs(h.n - t.n) >= 1 && Math.abs(h.n - t.n) <= 2) adaylar.push({ h, set: false });
  }
  adaylar.sort((a, b) => (b.set - a.set) || (a.h.n - b.h.n));   // set önce; elde küçük taşı harca
  for (const { h } of adaylar) {
    if (yasakGrup(P, [t, h, ok]) || gostYan(P, [t, h, ok])) continue;
    const m = analyzeMeld([t, h, ok]); if (!m || m.kind !== 'series') continue;
    const w = m.items.find(x => x.t.wild);
    if (m.type === 'run') { const elde = P.hand.filter(x => !x.wild && x.c === w.c && x.n === w.n).length; if (gorunenSay(w.c, w.n) + elde < 2 && t.n < 9) continue; }
    return m;
  }
  return null;
}
// Bu tur botun son sırası mı: bu turdan sonra destede 3 ya da daha az taş kalırsa sıra ona bir daha gelmez
function sonSira() { return G.deck.length <= 3; }
// ÇİFT açmış bot okeyi CEZA için saklar (her taş cezalı): soldan 5+ taş ya da elindeki taşın eşi gelince çift indirip ceza yazdırır.
// Son sırasında ya da biri bitmek üzereyken (elinde 2 taş kalan) saklamayı bırakır.
function ciftOkeyTut(P) {
  if (eskiOkey(P) || P.openKind !== 'cift' || !penOn('herTas') || !P.hand.some(t => t.wild)) return false;
  if (sonSira() || P.hand.length <= 3) return false;                  // son sıra ya da okeyle el bitiyor
  if (G.players.some(p => p !== P && p.opened && handOf(p).length <= 3)) return false;   // biri "taş 3" dedi: okeyi garantiye al
  return true;
}
// Okeyi elden bırakma zamanı mı: son sıra, elini açmış bir rakip bitmek üzere (≤4 taş), ya da okeyi koyup son taşı atınca el bitiyor
function okeyBirak(P) {
  return sonSira() || P.hand.length <= 2 || G.players.some(o => o !== P && o.opened && handOf(o).length <= 4);
}
// Okeyi masaya ÇALINAMAZ bir yere işleme seçeneği: okeyin tuttuğu taşın iki kopyası da görünüyorsa (masa/yer/gösterge/kendi eli) kimse alamaz
function okeyGuvenliYer(P, ok) {
  for (const m of G.table) {
    const os = extOpts(P, m, ok); if (!os) continue;
    for (const o of os) {
      let c, n;
      if (m.type === 'run') { c = m.items[0].c; n = o.p; } else { c = o.c; n = m.items[0].n; }
      const elde = P.hand.filter(t => !t.wild && t.c === c && t.n === n).length;
      if (gorunenSay(c, n) + elde >= 2) return { m, o };
    }
  }
  return null;
}
// Okeyi bırakma zamanı geldiyse en kötü ihtimal: eşi çıkmış (en yüksek) taşla okeyi çift indir; yoksa en yüksek taşla
function okeyEsSec(P, sadeceGuvenli) {
  const ok = P.hand.find(t => t.wild); if (!ok) return null;
  const ad = P.hand.filter(t => !t.wild && !pj(t) && !yasakGrup(P, [t, ok]) && !gostYan(P, [t, ok]) && (!sadeceGuvenli || ikizCikti(t)))
    .sort(okeyEsSira(P) || ((x, y) => ((ikizCikti(y) ? 100 : 0) + y.n) - ((ikizCikti(x) ? 100 : 0) + x.n)));
  return ad.length ? [ad[0], ok] : null;
}
function okeyTut(P) {
  if (eskiOkey(P)) return false;
  if (P.openKind === 'cift') return ciftOkeyTut(P);
  if (P.openKind !== 'seri' || !P.hand.some(t => t.wild)) return false;
  if (G.deck.length < 6) return false;
  if (G.players.some(p => p !== P && p.opened && handOf(p).length <= 4)) return false;   // biri "taş 3/2/1" demek üzere
  const kalan = P.hand.filter(t => !t.wild).length;
  const bekle = kalan <= 4;                                                  // bitmeye yakın: okey bekleyen pere/bitişe saklanır
  const ceza = penOn('herTas') && canPairLay(P);                             // soldan gelecek taşla okeyli çift → ceza
  return bekle || ceza;
}
function botYanCiftOk(P, t) { return pj(t) || dogalEs(handOf(P), t) || okeyleYanUygun(t); }
// Okeyi boşa harcama: doğal çiftler yetiyorsa okeyli çiftleri indirme (el bitiyorsa hepsini indir)
function azOkey(pairs, need, handLen) {
  const used = pairs.length * 2;
  if (handLen !== undefined && handLen - used <= 1) return pairs;
  const nat = pairs.filter(p => !p.some(pj)), wp = pairs.filter(p => p.some(pj));
  if (nat.length >= need) return nat;
  return nat.concat(wp.slice(0, need - nat.length));
}
// Kaç çiftle açınca rekor ödülü alınır (0 = ödül yok)
function ciftRekor(k) { if (!penOn('rekor')) return 0; const cur = G.rec && G.rec.cift; return (cur && k <= cur.val) ? 0 : recTier('cift', k); }
// Bot elini (yandan taş almadan) çift açacaksa hangi çiftlerle açsın? null = bekle.
// - Doğal çiftler yetiyorsa onlarla açar, okeyi elde tutar (sonra yandan gelen 5+ taşa ceza yazdırmak için).
// - Okeyle rekor ödülü (7/8 çift) alacaksa okeyi kullanır.
// - Açmak için okey şartsa ve yandan açma cezası açıksa okeyi yandan gelecek taşa saklar (deste azalınca bekleme biter).
function ciftAcisPlani(P, hand, need) {
  const bp = bestPairs(hand, okeyEsSira(P)), nat = bp.pairs.filter(p => !p.some(pj)), wp = bp.pairs.filter(p => p.some(pj));
  if (bp.pairs.length < need) return null;
  if (hand.length - bp.pairs.length * 2 <= 1) return bp.pairs;        // el bitiyor
  const taban = Math.max(need, nat.length);
  if (ciftRekor(bp.pairs.length) > ciftRekor(taban)) {               // okeyle ödül
    let k = taban; while (ciftRekor(k) < ciftRekor(bp.pairs.length)) k++;
    return nat.concat(wp.slice(0, k - nat.length));
  }
  if (nat.length >= need) return nat;
  // okeyi yandan gelecek taşa sakla (sola ceza yazdırmak için). Ölçülü bekleme: sadece tek joker eksikse ve en çok 2 tur.
  const olcu = oz(P, 'ciftKoru');
  if (penOn('yanAc') && G.deck.length > 8 && !oz(P, 'ciftBekYok') && !katBekleme(P) && (!olcu || (nat.length + 1 >= need && (P._ciftBek || 0) < 2))) {
    if (olcu && P._ciftBekT !== G.turnNo && G.turn === P.i && G.phase !== 'draw') { P._ciftBekT = G.turnNo; P._ciftBek = (P._ciftBek || 0) + 1; }
    czSay('ciftBek'); return null;
  }
  return nat.concat(wp.slice(0, need - nat.length));
}
// yandan alınan taş seri açarak / perlere işleyerek kullanılabilir mi (çift dışı yol)
function yanSeriIle(P, side) {
  const hand = handOf(P).concat([side]);
  if (!P.opened) {
    const bs = bestSeries(hand, side), laid = bs.melds.reduce((a, m) => a + m.items.length, 0);
    return bs.usesMust && (bs.value >= seriesNeed(P.i) || (bs.melds.length > 0 && hand.length - laid === 1));
  }
  if (G.table.some(m => (m.kind === 'series' && extOpts(P, m, side)) || (!side.wild && findSwapIdx(m, side) >= 0))) return true;
  return P.openKind === 'seri' && bestSeries(hand, side).usesMust;
}

// Yandaki taş işlek mi (atana yanlışa atma 101'i yazıldı mı)
function islekYan(prev, t) { return !!t && (prev.penLog || []).some(x => x.k === 'wrong' && x.tileId === t.id); }
// Yandaki taşı alıp bu tur eli bitirebilir mi (deneme: her şey geri alınır, sesi/duyurusu çıkmaz)
function yanlaBiter(P) {
  const prev = G.players[(P.i + 3) % 4];
  const s = takeSnap(P), disc = prev.discards.slice(), ya = (P.yanAldi || []).slice(), acted = P.acted, ph = G.phase, eseq = G.eSeq, logN = G.log.length;
  const sus = {}; for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'ev']) { sus[k] = H[k]; H[k] = () => {}; }
  let biter = false;
  try {
    takeSide(P.i);
    botProcess(P);
    if (P.sideTile && !P.sideUsed) botLaySide(P);
    biter = P.sideUsed && handOf(P).length <= 1;
  } catch (e) { biter = false; }
  for (const k in sus) H[k] = sus[k];
  restoreSnap(P, s); prev.discards = disc; P.yanAldi = ya; P.acted = acted; G.phase = ph; G.eSeq = eseq; G.log.length = Math.min(G.log.length, logN);
  return biter;
}
// ================= MODA GÖRE YANDAN ALMA ZEKÂSI (el kapalıyken) =================
// Yandaki taşla açmak mı, desteden çekip beklemek mi daha kârlı: karar ağaçları (ZEKA.yan) moda göre ayrı ayrı karar verir.
function botChooseDraw(P) {
  const prev = G.players[(P.i + 3) % 4];
  const side = prev.discards[prev.discards.length - 1];
  if (!side) return 'deck';
  // SERİ AÇMIŞKEN ÇİFT: masada çift açan varsa soldaki taşın eşi elimdeyse alıp çift indiririm (her taş cezalıda solumdakine taş×10)
  if (oz(P, 'yanCift') && P.opened && P.openKind === 'seri' && !side.wild && canPairLay(P) && P.hand.length >= 2) {
    if (dogalEs(P.hand, side)) { czSay('yanCift'); P._dogalCift = side.id; return 'side'; }
    if (penOn('herTas') && P.hand.length >= 3 && P.hand.some(t => t.wild) && okeyCiftYan(P, side)) { czSay('yanOkeyCift'); P._okeyCift = side.id; return 'side'; }
  }
  if (!canUseSide(P, side)) {
    if (oz(P, 'kopru')) { const k = kopruBul(P, side, P.hand); if (k) { czSay('kopru'); P._kopru = { id: side.id, k }; return 'side'; } }
    return 'deck';
  }
  // İŞLEK: atanın 101'i silinmediği için eli açık bot işlek taşı da normal kurallarla alıp işleyebilir
  if (side.wild) return 'side';
  // OKEY GÜVENLİ AÇILIŞ: yandaki taşla açınca okey çalınabilir yerde kalacaksa (rekor/bitiş/son tur değilse) almaz
  if (!P.opened && oz(P, 'okeyGuven') && P.hand.some(t => t.wild)) {
    const pl = bestSeries(P.hand, side);
    if (pl.usesMust && pl.value >= seriesNeed(P.i) && okeyRiskli(P, pl)) {
      const kalan = P.hand.length + 1 - pl.melds.reduce((a, m) => a + m.items.length, 0);
      const pl0 = bestSeries(P.hand.filter(t => !t.wild), side);
      const guvenli = pl0.usesMust && pl0.value >= seriesNeed(P.i);
      if (!guvenli && !okeyAcikOlur(P, pl.value, kalan <= 1)) return 'deck';
    }
  }
  // REKOR: yandan taşla açılacak el rekora 10 puan yakınsa ve destede en az 8 taş varsa yandan alıp açmaz, desteden çekip rekoru kovalar
  // (bitirecekse açar)
  if (!P.opened && penOn('rekor')) {
    const pl = bestSeries(P.hand, side);
    const kalan = P.hand.length + 1 - pl.melds.reduce((a, m) => a + m.items.length, 0);
    if (pl.usesMust && pl.value >= seriesNeed(P.i) && kalan > 1 && rekorBekle(P, pl.value)) return 'deck';
  }
  if (!P.opened && G.turnNo > 4 && oz(P, 'modCek')) {   // moda göre: yandan açmak mı, beklemek mi
    const pw = botYanCiftOk(P, side) && !okeyYanBos(P, side) ? pairsWith(P.hand, side) : null, z = zekaYan(P, side), puan = agac(ZEKA.yan, z.x);
    if (!z.s && !(pw && pw.length >= pairsNeed(P.i))) return z.kal <= 1 ? 'side' : 'deck';
    if (pw && pw.length >= pairsNeed(P.i) && okeyYanKesin(P, side)) { czSay('okeyYanKesin'); return 'side'; }
    if ((z.s && z.kal <= 1) || puan > 0) { czSay('modYan'); return 'side'; }
    czSay('modYanBek'); return 'deck';
  }
  if (cz(P)) {
    // (6) okey avcılığı: yandaki taş masadaki bir rakip okeyinin yerini tutuyorsa al, okeyi çal (sahibine 101)
    if (P.opened && P.openKind === 'seri' && okeyCalar(P, side)) { czSay('avci'); return 'side'; }
    // (1) yandan açma: zaten açabilecekken soldakinin taşıyla aç, ona taşın sayısı ×10 ceza yazılsın
    if (!P.opened && G.turnNo > 4 && penOn('yanAc')) {
      const pl = bestSeries(P.hand, side);
      if (pl.usesMust && pl.value >= seriesNeed(P.i) && !pl.melds.some(m => m.items.some(x => x.t.fromPair)) && !okeyRiskli(P, pl)
        && P.hand.length + 1 - pl.melds.reduce((a, m) => a + m.items.length, 0) >= 1 && !kafaPusu(P, pl)) { czSay('yanAc'); return 'side'; }
      const pw = pairsWith(P.hand, side);
      if (pw && pw.length >= pairsNeed(P.i) && dogalEs(P.hand, side) && ciftAcisPlani(P, P.hand, pairsNeed(P.i))) { czSay('yanCift'); return 'side'; }
    }
    if (P.opened && penOn('herTas')) {
      // (2) yüksek taşla yeni per: soldakine taşın sayısı ×10 (13 → 130); en az 6 ise değer
      if (side.n >= 6 && yeniPerYan(P, side)) { czSay('yeniPer'); P._yeniPer = side.id; return 'side'; }
      // (2b) OKEYLE CEZA: seri açmış, elinde okey var: soldan gelen 5+ taş elindeki bir taş ve okeyle yeni per oluyorsa al, indir → ×10 ceza
      if (oz(P, 'okeyCeza') && P.openKind === 'seri' && side.n >= 5) { const m = okeyCezaPer(P, side); if (m) { czSay('okeyCeza'); P._okeyCeza = { id: side.id, m }; return 'side'; } }
      // (3) seri açmışken masada çift açıksa: eşi elindeki taşla çift indir (×10, çift açan ×20)
      if (P.openKind === 'seri' && canPairLay(P) && dogalEs(P.hand, side) && side.n >= 5) { czSay('dogalCift'); P._dogalCift = side.id; return 'side'; }
    }
  }
  const okYok = P.openKind === 'cift' && okeyYanBos(P, side), ciftOk = botYanCiftOk(P, side) && !okYok;
  if (!ciftOk && !yanSeriIle(P, side)) return 'deck';   // sadece okeyle çift yapıp ceza yazdırmak için almaz
  if (P.opened) {
    if (G.table.some(m => extOpts(P, m, side))) return 'side';
  }
  if (!P.opened || P.openKind === 'seri') {
    const base = bestSeries(P.hand).value;
    const withSide = bestSeries(P.hand.concat([side])).value;
    if (withSide > base) return 'side';
  }
  if (!P.opened) {
    const p0 = countPairsOf(P.hand);
    if (ciftOk && p0 >= 3 && countPairsOf(P.hand.concat([side])) > p0) return 'side';
    // doğal çiftler + yandan gelen taşın çifti (eşiyle ya da okeyle) açmaya yetiyorsa al: atana ceza yazılır
    const nat = bestPairs(P.hand.filter(x => !pj(x))).pairs.length;
    const es = dogalEs(P.hand, side) || (P.hand.some(pj) && okeyleYanUygun(side));
    if (es && nat + 1 >= pairsNeed(P.i)) return 'side';
  }
  // seri açmış, okeyi elde, masada çift açık ve her taş cezalı: soldan gelen eşi çıkmış yüksek taşı okeyle çift indirir
  // (okey çalınamaz yere gider, solundakine ceza yazılır)
  if (!eskiOkey(P) && P.openKind === 'seri' && penOn('herTas') && canPairLay(P) && P.hand.some(t => t.wild) && okeyCiftYan(P, side)) { P._okeyCift = side.id; return 'side'; }
  // çift açtıysa: eşi elindeyse ya da (her taş cezalıda) okeyle ceza yazdırmaya değerse al
  if (P.openKind === 'cift' && pairsWith(P.hand.concat([side]), side)) {
    if (dogalEs(P.hand, side)) return 'side';
    if (penOn('herTas') && P.hand.some(pj) && okeyleYanUygun(side) && !okYok) return 'side';
  }
  if (partnerScore(side, P.hand) >= 6 && (ciftOk || yanSeriIle(P, side))) return 'side';
  return 'deck';
}
// Plan, yandan alınan taşın kimliğini içersin (aynı yüzlü başka taşı onunla değiştir)
function forceTileIn(plan, tile) {
  if (plan.melds.some(m => m.items.some(x => x.t === tile))) return;
  // aynı yüzlü taşla yer değiştirir; çıkan taş artanlara geçer (taş iki yerde görünmesin)
  const swap = x => { const old = x.t; x.t = tile; const k = (plan.leftover || []).indexOf(tile); if (k >= 0) plan.leftover[k] = old; };
  for (const m of plan.melds) for (const x of m.items) {
    if (x.t !== tile && x.t.wild === tile.wild && x.t.c === tile.c && x.t.n === tile.n) { swap(x); return; }
    if (x.t.wild && tile.wild) { swap(x); return; }
  }
}
// Rekorlu masada açabilecek durumdaki bot, rekora (151 / 161) en fazla 10 puan kaldıysa ve destede en az 8 taş varsa
// açmayı bekleyip rekoru kovalar (başkası açsa bile). Eli bitirecekse beklemez.
const REKOR_BOSLUK = 10, REKOR_DESTE = 8;
function rekorBekle(P, v) {
  if (!penOn('rekor') || oz(P, 'rekorYok')) return false;
  const d = durum(P); if (d === 'koru') return false;
  const hedef = v < 151 ? 151 : v < 161 ? 161 : 0;
  if (!hedef || hedef - v > (d === 'atak' ? 20 : REKOR_BOSLUK) || G.deck.length < (d === 'atak' ? 6 : REKOR_DESTE)) return false;
  const cur = G.rec && G.rec.seri; if (cur && cur.val >= hedef) return false;   // o rekor zaten alınmış
  return true;
}
// açılış planında okey çalınabilir yerde mi: seride ya da 4'lü grupta okeyin tuttuğu taş tek bir taştır;
// o taşın iki kopyası da görünmüyorsa (masada/yerde/kendi elinde) biri koyup okeyi alabilir. 3'lü grupta iki renk birden gerekir: güvenli sayılır.
function okeyRiskli(P, plan) {
  if (eskiOkey(P)) return false;
  for (const m of plan.melds) for (const x of m.items) {
    if (!x.t.wild) continue;
    // 3'lü aynı sayı grubunda okey daha güvenlidir; okeyGuven: sadece 6 ve üstü sayılarda güvenli sayılır
    if (m.type === 'set' && m.items.length <= 3 && (!oz(P, 'okeyGuven') || x.n >= 6)) continue;
    const elde = P.hand.filter(t => !t.wild && t.c === x.c && t.n === x.n && !plan.melds.some(mm => mm.items.some(y => y.t === t))).length;
    if (gorunenSay(x.c, x.n) + elde < 2) return true;
  }
  return false;
}
// OKEY KÜTÜ: okeyi 3'lü aynı sayı perine (ör. K7-S7-okey) koyarak açmak: okeyi almak için eksik İKİ rengi birden koymak gerekir,
// çalınması çok zordur. Okeyin seride ya da 4'lü perde riskli durduğu plan yerine, yine 101'i geçen böyle bir plan arar.
function okeyGuvenliPlan(P) {
  const ok = P.hand.find(t => t.wild); if (!ok) return null;
  const rest = P.hand.filter(t => t !== ok), need = seriesNeed(P.i);
  let best = null;
  for (let n = oz(P, 'okeyGuven') ? 6 : 1; n <= 13; n++) {
    const by = {}; for (const t of rest) if (!t.wild && t.n === n && !by[t.c]) by[t.c] = t;
    const cols = Object.keys(by).map(Number); if (cols.length < 2) continue;
    for (let x = 0; x < cols.length; x++) for (let y = x + 1; y < cols.length; y++) {
      const a = by[cols[x]], b = by[cols[y]];
      const pl = bestSeries(rest.filter(t => t !== a && t !== b));
      if (pl.melds.some(m => m.items.some(z => z.t.fromPair)) || okeyRiskli(P, pl)) continue;
      const v = pl.value + 3 * n;
      if (v < need || (best && v <= best.v)) continue;
      const miss = [0, 1, 2, 3].find(c => c !== a.c && c !== b.c);
      const set = { kind: 'series', type: 'set', value: 3 * n, items: [{ t: a, c: a.c, n }, { t: b, c: b.c, n }, { t: ok, c: miss, n }].sort((u, w) => u.c - w.c) };
      best = { v, melds: pl.melds.concat([set]) };
    }
  }
  return best && best.melds;
}
// OKEY GÜVENLİ AÇILIŞ: okey çalınabilir yerde kalsa da açmaya değer mi: rekor alır, eli biter, son tur (destede 7 ve daha az taş) ya da rakibin 5 ve daha az taşı kaldı
function okeyAcikOlur(P, value, finish) {
  return !!finish || G.deck.length <= 7 || (penOn('rekor') && value >= 151)
    || G.players.some(o => o !== P && o.opened && handOf(o).length <= 5);   // rakip bitmek üzere: beklemeden aç
}
// okeyi korumak için açmayı ertelemek güvenli mi: deste uzun, kimse bitmeye yakın değil
function okeyBekleyebilir(P) {
  if (G.deck.length < 12 || durum(P) === 'koru') return false;
  return !G.players.some(o => o !== P && o.opened && handOf(o).length <= 6);
}
// ================= MODA GÖRE EL AÇMA ZEKÂSI =================
// 6 mod: katlamalı (her taş / yandan / cezasız), katlamasız (her taş / yandan / cezasız). Karar ağaçları, aynı anın "aç" ve "bekle"
// ile sonuna kadar oynatıldığı binlerce karşılaştırmadan öğrenildi. Sadece herkesin gördüğü bilgi + kendi eli kullanılır.
const ZEKA = {"seri":{"b":-0.0924,"t":[[4,3.5,25,2,0.5,23,4,2.5,21,19,0.5,19,4,0.5,17,-1,0.1926,-1,0.1434,-1,0.2364,-1,0.0945,-1,0.0689,8,129.5,40,1,0.5,33,-1,0.0001,13,0.5,38,-1,-0.0094,-1,-0.0254,8,160.5,55,1,0.5,48,-1,-0.0258,2,0.5,53,-1,-0.0576,-1,-0.0302,-1,0.0017],[4,3.5,25,2,0.5,23,4,2.5,21,19,0.5,19,4,0.5,17,-1,0.1832,-1,0.1362,-1,0.2249,-1,0.0898,-1,0.0655,8,127.5,40,12,0.5,33,-1,0.0016,1,0.5,38,-1,-0.0045,-1,-0.0194,1,0.5,45,-1,-0.0205,8,160.5,55,2,0.5,53,-1,-0.052,-1,-0.0279,-1,-0.0021],[4,3.5,25,2,0.5,23,4,2.5,16,19,0.5,14,-1,0.1406,-1,0.214,19,0.5,21,-1,0.0763,-1,0.1472,-1,0.0623,8,129.5,40,12,0.5,33,-1,0.001,1,0.5,38,-1,-0.0047,-1,-0.0192,8,160.5,55,1,0.5,48,-1,-0.0235,2,0.5,53,-1,-0.0521,-1,-0.0273,-1,0.0021],[4,3.5,25,2,0.5,23,4,2.5,21,19,0.5,19,4,0.5,17,-1,0.1673,-1,0.1225,-1,0.2036,-1,0.0811,-1,0.0592,8,129.5,40,1,0.5,33,-1,0.0004,13,0.5,38,-1,-0.008,-1,-0.0221,8,160.5,55,1,0.5,48,-1,-0.0223,2,0.5,53,-1,-0.0495,-1,-0.026,-1,0.002],[4,3.5,25,2,0.5,23,4,2.5,16,19,0.5,14,-1,0.127,-1,0.1937,19,0.5,21,-1,0.0685,-1,0.1365,-1,0.0562,8,127.5,35,12,0.5,33,-1,0.0017,-1,-0.012,1,0.5,40,-1,-0.0176,8,160.5,55,2,0.5,53,13,0.5,51,-1,-0.0346,-1,-0.0568,-1,-0.024,-1,-0.0022],[4,3.5,30,2,0.5,23,4,2.5,21,19,0.5,19,4,0.5,17,-1,0.1528,-1,0.1101,-1,0.1843,-1,0.0733,19,0.5,28,-1,0.0466,-1,0.1039,8,126.5,45,13,0.5,43,1,0.5,41,-1,0.0077,-1,-0.0065,-1,-0.0145,1,0.5,50,-1,-0.0165,4,10.5,55,-1,-0.0263,-1,-0.0449],[4,3.5,30,2,0.5,28,4,2.5,21,19,0.5,19,4,0.5,17,-1,0.1453,-1,0.1046,-1,0.1753,19,0.5,26,-1,0.0615,-1,0.1266,-1,0.0508,8,132.5,45,1,0.5,38,-1,0.0004,13,0.5,43,-1,-0.0075,-1,-0.0204,8,160.5,55,2,0.5,53,-1,-0.0384,-1,-0.0175,-1,0.0036],[4,3.5,30,2,0.5,23,4,2.5,16,19,0.5,14,-1,0.109,-1,0.1668,19,0.5,21,-1,0.0584,-1,0.1206,19,0.5,28,-1,0.0418,-1,0.0965,8,135.5,45,1,0.5,38,-1,0.0003,13,0.5,43,-1,-0.0077,-1,-0.0207,8,151.5,55,2,0.5,53,-1,-0.0454,-1,-0.0193,-1,-0.0096],[4,3.5,35,2,0.5,28,4,2.5,21,19,0.5,19,4,0.5,17,-1,0.1328,-1,0.094,-1,0.1587,19,0.5,26,-1,0.0555,-1,0.1149,19,0.5,33,-1,0.0397,-1,0.0919,8,124.5,45,13,0.5,43,-1,-0.0003,-1,-0.0122,1,0.5,50,-1,-0.0124,4,10.5,55,-1,-0.0222,-1,-0.0391],[4,3.5,20,2,0.5,18,4,1.5,11,-1,0.1188,19,0.5,16,-1,0.0657,-1,0.1259,-1,0.0436,8,129.5,35,12,0.5,28,-1,0.002,1,0.5,33,-1,-0.0031,-1,-0.014,8,160.5,55,2,0.5,53,8,136.5,46,-1,-0.0193,8,150.5,51,-1,-0.0439,-1,-0.0208,-1,-0.0132,-1,0.0049],[4,3.5,35,2,0.5,28,4,2.5,21,19,0.5,19,4,0.5,17,-1,0.1205,-1,0.0849,-1,0.1451,1,0.5,26,-1,0.0873,-1,0.0449,19,0.5,33,-1,0.0356,-1,0.0855,8,124.5,45,13,0.5,43,-1,-0.0002,-1,-0.0111,1,0.5,50,-1,-0.0109,4,10.5,55,-1,-0.0201,-1,-0.0361],[4,3.5,20,2,0.5,18,4,2.5,16,8,139.5,14,-1,0.0848,-1,0.1219,-1,0.0535,-1,0.0394,8,135.5,40,1,0.5,33,12,0.5,31,-1,0.0116,-1,-0.003,12,1.5,38,-1,-0.0089,-1,-0.0265,8,151.5,55,2,0.5,53,8,141.5,51,-1,-0.0281,-1,-0.0485,-1,-0.0156,-1,-0.0067],[4,3.5,25,2,0.5,18,4,1.5,11,-1,0.1029,19,0.5,16,-1,0.0555,-1,0.1109,19,0.5,23,-1,0.0318,-1,0.0795,8,136.5,45,12,0.5,33,-1,0.002,1,0.5,38,-1,-0.0031,2,0.5,43,-1,-0.0179,-1,-0.005,8,151.5,55,2,0.5,53,-1,-0.0382,-1,-0.0162,-1,-0.0063],[4,3.5,30,2,0.5,23,4,2.5,16,8,138.5,14,-1,0.0762,-1,0.1105,1,0.5,21,-1,0.0774,-1,0.037,19,0.5,28,-1,0.0303,-1,0.0757,8,124.5,40,13,0.5,38,-1,0.0003,-1,-0.0096,1,0.5,45,-1,-0.009,4,10.5,55,13,0.5,53,-1,-0.0098,-1,-0.0263,-1,-0.0326],[4,3.5,25,2,0.5,18,4,1.5,11,-1,0.0935,19,0.5,16,-1,0.0496,-1,0.1017,4,2.5,23,-1,0.0442,-1,0.0145,8,136.5,45,1,0.5,38,12,0.5,36,-1,0.0109,-1,-0.0026,12,1.5,43,-1,-0.0077,-1,-0.024,8,150.5,55,2,0.5,53,-1,-0.036,-1,-0.0147,-1,-0.006],[4,3.5,30,4,2.5,23,2,0.5,21,19,0.5,19,4,0.5,17,-1,0.0963,-1,0.065,-1,0.1168,-1,0.042,1,0.5,28,-1,0.0589,-1,0.0244,8,124.5,40,13,0.5,38,-1,0.0004,-1,-0.0087,1,0.5,50,7,11.5,48,-1,-0.0144,-1,0.0007,4,10.5,55,-1,-0.0156,-1,-0.0301],[4,3.5,20,19,0.5,18,4,2.5,16,2,0.5,14,-1,0.069,-1,0.0343,-1,0.0264,-1,0.0948,8,135.5,40,1,0.5,33,12,0.5,31,-1,0.0105,-1,-0.0019,8,114.5,38,-1,-0.0038,-1,-0.0132,8,160.5,55,2,0.5,53,13,0.5,51,-1,-0.0199,-1,-0.0367,-1,-0.0099,-1,0.0083],[4,3.5,30,2,0.5,23,4,1.5,11,-1,0.0811,19,0.5,21,1,0.5,19,-1,0.0639,-1,0.0352,-1,0.0886,4,2.5,28,-1,0.0379,-1,0.0105,8,130.5,40,12,0.5,38,-1,0.0023,-1,-0.0069,8,160.5,55,13,0.5,48,-1,-0.0117,2,0.5,53,-1,-0.0314,-1,-0.0127,-1,0.0079],[4,3.5,25,19,0.5,23,4,2.5,21,2,0.5,19,4,0.5,17,-1,0.0842,-1,0.0554,-1,0.0307,-1,0.0235,-1,0.0867,8,136.5,45,1,0.5,33,-1,0.0016,12,1.5,43,7,1.5,41,-1,0.0455,-1,-0.0066,-1,-0.0212,8,150.5,55,8,141.5,53,-1,-0.0148,-1,-0.0336,-1,-0.0039],[4,3.5,20,19,0.5,18,2,0.5,16,4,1.5,14,-1,0.0681,-1,0.0385,-1,0.0208,-1,0.0824,8,123.5,25,-1,-0.0023,1,0.5,35,5,0.5,33,-1,0.0026,-1,-0.012,7,1.5,40,-1,0.0536,2,0.5,55,13,0.5,53,11,5.5,51,-1,0.0005,-1,-0.0221,-1,-0.0313,-1,-0.0084],[4,3.5,25,4,2.5,18,2,0.5,16,11,7.5,14,-1,0.0708,-1,0.042,-1,0.0328,1,0.5,23,-1,0.0483,-1,0.0166,12,0.5,30,-1,0.0016,8,132.5,45,2,0.5,43,1,0.5,41,-1,-0.0027,-1,-0.0129,-1,0.0,8,160.5,55,1,0.5,53,-1,-0.0119,-1,-0.0265,-1,0.0065],[4,3.5,20,19,0.5,18,2,0.5,16,4,1.5,14,-1,0.0617,-1,0.0346,-1,0.0183,-1,0.0759,13,0.5,40,1,0.5,28,-1,0.0044,7,1.5,33,-1,0.0443,8,122.5,38,-1,-0.0017,-1,-0.0115,2,0.5,55,8,126.5,48,-1,-0.0104,8,160.5,53,-1,-0.0257,-1,0.003,-1,-0.0026],[4,3.5,25,19,0.5,23,4,2.5,16,2,0.5,14,-1,0.0512,-1,0.0257,1,0.5,21,-1,0.0388,-1,0.0109,-1,0.0722,8,137.5,45,13,0.5,38,1,0.5,36,-1,0.0062,-1,-0.0033,2,0.5,43,-1,-0.0119,-1,-0.0001,8,150.5,55,8,141.5,53,-1,-0.0124,-1,-0.0299,-1,-0.0022],[4,3.5,25,4,0.5,8,-1,0.0651,19,0.5,23,2,0.5,21,1,0.5,19,-1,0.0526,-1,0.0291,-1,0.0121,-1,0.0637,12,0.5,35,1,0.5,33,-1,0.0086,-1,-0.0016,8,128.5,40,-1,-0.0048,8,160.5,55,2,0.5,53,1,0.5,51,-1,-0.0126,-1,-0.0258,-1,-0.0064,-1,0.0064],[4,3.5,20,4,2.5,13,8,134.5,11,-1,0.0346,-1,0.0583,1,0.5,18,-1,0.04,-1,0.0119,8,137.5,45,1,0.5,33,11,7.5,31,-1,0.0077,-1,-0.0022,4,13.5,43,7,1.5,41,-1,0.04,-1,-0.0041,-1,-0.0137,8,150.5,55,8,141.5,53,-1,-0.0111,-1,-0.0277,-1,-0.0018],[4,3.5,20,2,0.5,18,8,124.5,11,-1,0.0279,4,1.5,16,-1,0.0666,-1,0.043,-1,0.0168,13,0.5,40,1,0.5,28,-1,0.0041,7,1.5,33,-1,0.0417,8,114.5,38,-1,0.0004,-1,-0.0083,2,0.5,55,6,0.5,53,8,126.5,51,-1,-0.0069,-1,-0.0171,-1,-0.0286,-1,-0.0018],[4,3.5,25,4,0.5,8,-1,0.0577,19,0.5,23,2,0.5,21,1,0.5,19,-1,0.0459,-1,0.0244,-1,0.009,-1,0.0564,12,0.5,30,-1,0.002,8,137.5,45,1,0.5,38,-1,-0.0006,2,0.5,43,-1,-0.011,-1,-0.0007,8,150.5,55,8,141.5,53,-1,-0.0122,-1,-0.0289,-1,-0.0025],[4,3.5,25,4,2.5,18,11,4.5,11,-1,0.0603,2,0.5,16,-1,0.0394,-1,0.0187,1,0.5,23,-1,0.0347,-1,0.0087,13,0.5,40,7,1.5,33,-1,0.0407,1,0.5,38,-1,0.0038,-1,-0.0042,2,0.5,55,6,0.5,53,1,0.5,51,-1,-0.0041,-1,-0.014,-1,-0.0268,-1,-0.0015],[4,3.5,20,19,0.5,18,4,0.5,11,-1,0.0489,2,0.5,16,-1,0.0268,-1,0.0076,-1,0.0564,8,123.5,25,-1,-0.0009,7,1.5,30,-1,0.0452,2,0.5,55,8,160.5,53,8,139.5,46,11,7.5,44,-1,-0.0052,-1,-0.018,19,0.5,51,-1,-0.0275,-1,-0.0091,-1,0.0101,-1,-0.0021],[4,3.5,25,4,2.5,18,11,7.5,16,2,0.5,14,-1,0.0487,-1,0.0253,-1,0.0198,1,0.5,23,-1,0.0317,-1,0.0071,14,13.5,55,8,128.5,33,-1,-0.0035,8,160.5,53,1,0.5,46,9,101.5,44,-1,0.0007,-1,-0.016,4,8.5,51,-1,-0.0104,-1,-0.024,-1,0.0067,-1,0.0021],[4,3.5,20,19,0.5,18,4,0.5,11,-1,0.0448,2,0.5,16,-1,0.0241,-1,0.0063,-1,0.052,12,1.5,55,7,1.5,28,-1,0.0395,1,0.5,38,9,101.5,36,-1,0.005,-1,-0.005,8,120.5,43,-1,-0.0015,11,6.5,48,-1,-0.0044,8,139.5,53,-1,-0.0119,-1,-0.0306,-1,-0.0134],[4,2.5,15,11,4.5,8,-1,0.0517,2,0.5,13,-1,0.0324,-1,0.0148,13,0.5,40,4,9.5,33,1,0.5,26,-1,0.0133,7,1.5,31,-1,0.0386,-1,0.0015,8,136.5,38,-1,-0.0018,-1,-0.0132,6,0.5,50,4,14.5,48,-1,-0.0033,-1,-0.0147,3,0.5,55,-1,-0.0228,-1,0.0082],[4,3.5,20,8,128.5,13,4,1.5,11,-1,0.0274,-1,0.0082,2,0.5,18,-1,0.0404,-1,0.0167,12,1.5,55,8,139.5,43,11,7.5,36,1,0.5,34,-1,0.0088,-1,0.0,8,114.5,41,-1,-0.0003,-1,-0.0085,8,151.5,53,11,4.5,51,-1,0.0016,-1,-0.0222,-1,0.0023,-1,-0.0124],[4,2.5,10,11,7.5,8,-1,0.035,-1,0.0153,13,0.5,25,4,9.5,23,11,5.5,21,-1,0.015,-1,0.0028,-1,-0.0033,6,0.5,50,1,0.5,43,9,101.5,36,-1,0.0051,4,3.5,41,-1,0.0404,-1,-0.0125,4,14.5,48,-1,-0.0059,-1,-0.0214,3,0.5,55,-1,-0.0215,-1,0.008],[4,3.5,25,19,0.5,23,4,0.5,11,-1,0.0382,2,0.5,21,13,0.5,19,-1,0.0267,-1,0.0092,-1,0.0038,-1,0.0452,8,122.5,35,11,7.5,33,-1,0.0046,-1,-0.0024,1,0.5,45,5,0.5,43,-1,0.0053,-1,-0.0069,4,12.5,55,7,1.5,53,-1,0.0429,-1,-0.0076,-1,-0.0211],[4,2.5,15,11,4.5,8,-1,0.0444,4,0.5,13,-1,0.0357,-1,0.0176,13,0.5,40,4,8.5,28,1,0.5,26,-1,0.0129,-1,0.0026,8,139.5,33,-1,-0.0011,8,151.5,38,-1,-0.0214,-1,0.004,6,0.5,50,4,14.5,48,-1,-0.0026,-1,-0.0131,3,0.5,55,-1,-0.0203,-1,0.0078],[4,3.5,15,2,0.5,13,8,124.5,11,-1,0.0148,-1,0.034,-1,0.0073,12,1.5,55,7,1.5,23,-1,0.036,1,0.5,38,9,102.5,36,4,9.5,34,-1,0.0146,-1,0.0025,-1,-0.0046,8,114.5,43,-1,0.0002,2,0.5,53,11,4.5,51,-1,0.001,-1,-0.0122,-1,-0.0003,-1,-0.0111],[4,2.5,10,11,7.5,8,-1,0.0296,-1,0.0117,7,3.5,15,-1,0.0113,1,0.5,40,9,101.5,28,4,9.5,26,-1,0.0145,-1,0.0013,4,3.5,33,-1,0.0224,13,0.5,38,-1,0.0004,-1,-0.0156,8,114.5,45,-1,-0.0012,4,14.5,55,2,0.5,53,-1,-0.0094,-1,-0.0007,-1,-0.0208],[4,2.5,15,19,0.5,13,2,0.5,11,-1,0.0243,-1,0.0091,-1,0.0438,13,0.5,40,11,5.5,23,-1,0.0097,8,139.5,33,7,3.5,31,-1,0.0134,-1,-0.0002,19,0.5,38,-1,-0.0181,-1,0.0024,6,0.5,50,4,14.5,48,-1,-0.0022,-1,-0.012,3,0.5,55,-1,-0.0191,-1,0.0073],[4,3.5,20,11,5.5,8,-1,0.0298,2,0.5,18,4,0.5,16,-1,0.035,-1,0.0139,-1,0.0017,8,139.5,40,11,7.5,33,1,0.5,31,-1,0.0071,-1,-0.0007,8,115.5,38,-1,-0.0005,-1,-0.0085,8,150.5,55,11,4.5,48,-1,-0.0041,2,0.5,53,-1,-0.0265,-1,-0.0089,-1,0.001],[4,3.5,25,19,0.5,23,4,0.5,11,-1,0.0301,13,0.5,21,2,0.5,19,-1,0.0212,-1,0.0044,-1,0.002,-1,0.0368,12,0.5,30,-1,0.0025,2,0.5,55,8,135.5,48,1,0.5,46,9,101.5,44,-1,0.0044,-1,-0.0084,-1,-0.0071,8,160.5,53,-1,-0.0161,-1,0.0106,-1,0.0006],[4,2.5,10,11,6.5,8,-1,0.0277,-1,0.0126,4,8.5,30,7,1.5,18,-1,0.0326,1,0.5,28,7,8.5,26,-1,0.0024,-1,0.015,-1,-0.001,8,137.5,45,11,7.5,38,-1,0.0017,8,113.5,43,-1,-0.0012,-1,-0.0101,8,150.5,55,8,145.5,53,-1,-0.012,-1,-0.0327,-1,-0.0012],[4,3.5,15,8,124.5,8,-1,0.0067,2,0.5,13,-1,0.0275,-1,0.0081,12,1.5,50,7,1.5,23,-1,0.0325,1,0.5,33,9,102.5,31,-1,0.0048,-1,-0.0037,8,132.5,43,4,13.5,41,-1,0.0003,-1,-0.0072,11,6.5,48,-1,-0.0035,-1,-0.019,2,0.5,55,-1,-0.0131,-1,-0.0017],[4,2.5,10,11,3.5,8,-1,0.0422,-1,0.0157,13,0.5,25,11,5.5,18,-1,0.0092,8,141.5,23,-1,0.0005,-1,-0.0115,6,0.5,50,1,0.5,43,9,106.5,36,-1,0.0043,11,5.5,41,-1,0.0088,-1,-0.0191,4,13.5,48,-1,-0.0036,-1,-0.0145,3,0.5,55,-1,-0.0179,-1,0.0068],[4,3.5,20,2,0.5,18,8,148.5,16,1,0.5,14,-1,0.0277,-1,0.0102,-1,0.0371,-1,0.0031,12,0.5,25,-1,0.0025,2,0.5,55,7,1.5,33,-1,0.0392,8,123.5,38,-1,-0.0027,8,160.5,53,8,141.5,46,-1,-0.0078,19,0.5,51,-1,-0.0252,-1,-0.0057,-1,0.0096,-1,0.0008],[4,2.5,10,11,7.5,8,-1,0.0213,-1,0.0064,7,3.5,15,-1,0.0102,1,0.5,40,9,101.5,28,4,9.5,26,-1,0.0135,-1,0.0016,11,5.5,33,-1,0.0072,13,0.5,38,-1,-0.0017,-1,-0.0159,12,1.5,55,8,132.5,48,-1,-0.0017,11,6.5,53,-1,-0.0035,-1,-0.0174,-1,-0.0129],[4,2.5,10,11,3.5,8,-1,0.0381,-1,0.0135,4,10.5,35,7,1.5,18,-1,0.0308,13,0.5,23,-1,0.0035,6,0.5,28,-1,-0.0,3,0.5,33,-1,-0.0163,-1,0.0082,8,122.5,45,11,7.5,43,-1,0.0056,-1,-0.0041,1,0.5,55,7,11.5,53,-1,-0.0142,-1,0.0023,-1,-0.0136],[4,3.5,20,2,0.5,18,8,120.5,11,-1,0.0067,8,153.5,16,-1,0.0192,-1,0.0389,-1,0.0019,12,1.5,55,7,1.5,28,-1,0.0283,8,139.5,43,11,7.5,36,-1,0.0033,8,118.5,41,-1,-0.0003,-1,-0.007,8,150.5,53,11,5.5,51,-1,-0.0004,-1,-0.0187,-1,0.0022,-1,-0.0083],[4,2.5,10,4,0.5,8,-1,0.0265,-1,0.0105,1,0.5,30,4,9.5,23,7,8.5,21,-1,0.0019,-1,0.0137,7,11.5,28,-1,-0.0088,-1,0.0031,7,4.5,35,-1,0.0084,2,0.5,55,14,10.5,43,-1,-0.0123,8,114.5,48,-1,-0.0007,11,7.5,53,-1,-0.0038,-1,-0.0125,-1,0.0002],[4,3.5,15,11,6.5,13,2,0.5,11,-1,0.0227,-1,0.0062,-1,0.0047,12,0.5,20,-1,0.0025,2,0.5,55,7,1.5,28,-1,0.0344,8,135.5,43,11,7.5,36,-1,0.0002,8,130.5,41,-1,-0.005,-1,-0.0226,19,0.5,53,8,146.5,51,-1,-0.0119,-1,-0.03,-1,0.0005,-1,0.0009],[4,2.5,10,4,0.5,8,-1,0.0246,-1,0.0095,1,0.5,35,4,3.5,18,-1,0.0193,9,101.5,28,4,9.5,26,-1,0.0117,-1,0.0017,13,0.5,33,-1,0.0023,-1,-0.0107,7,4.5,40,-1,0.0079,8,131.5,45,-1,-0.0024,4,7.5,50,-1,-0.0018,19,0.5,55,-1,-0.0163,-1,-0.0027],[4,2.5,15,11,3.5,8,-1,0.0331,4,0.5,13,-1,0.0214,-1,0.0071,4,10.5,45,7,1.5,23,-1,0.0269,1,0.5,33,5,0.5,31,-1,0.0164,-1,0.0022,13,0.5,38,-1,0.0014,6,0.5,43,-1,-0.002,-1,-0.0153,12,1.5,55,8,139.5,53,-1,-0.0014,-1,-0.0096,-1,-0.0121],[4,1.5,5,-1,0.016,4,7.5,30,11,3.5,13,-1,0.017,1,0.5,23,7,8.5,21,-1,0.0023,-1,0.0164,13,0.5,28,-1,0.0025,-1,-0.0043,8,141.5,45,11,7.5,38,-1,0.0018,8,113.5,43,-1,-0.0004,-1,-0.0081,10,49.5,55,1,0.5,53,-1,-0.0096,-1,-0.0261,-1,0.0],[4,3.5,25,2,0.5,23,1,0.5,16,5,1.5,14,-1,0.037,-1,0.0117,8,153.5,21,-1,0.0066,-1,0.031,-1,-0.0003,12,1.5,50,4,14.5,48,8,137.5,36,-1,0.0016,11,5.5,41,-1,0.0032,10,49.5,46,-1,-0.0124,-1,0.0029,-1,-0.0048,2,0.5,55,-1,-0.01,-1,-0.0005],[4,1.5,5,-1,0.0148,4,7.5,25,11,3.5,13,-1,0.016,13,0.5,18,-1,0.0042,6,0.5,23,-1,0.0013,-1,-0.0115,8,122.5,35,11,7.5,33,-1,0.0049,-1,-0.0022,1,0.5,45,7,10.5,43,-1,-0.01,-1,0.004,11,5.5,50,-1,-0.0023,2,0.5,55,-1,-0.0154,-1,-0.0036],[4,2.5,10,8,132.5,8,-1,0.0054,-1,0.0177,1,0.5,35,4,3.5,18,-1,0.0169,9,101.5,28,4,11.5,26,-1,0.0086,-1,0.0011,13,0.5,33,-1,0.0022,-1,-0.0099,7,4.5,40,-1,0.0073,2,0.5,50,14,10.5,48,-1,-0.0107,-1,-0.0035,4,15.5,55,-1,0.0015,-1,-0.0129],[4,1.5,5,-1,0.0135,13,0.5,30,11,5.5,13,-1,0.0091,8,141.5,18,-1,0.0008,4,4.5,23,-1,0.0105,10,49.5,28,-1,-0.0191,-1,0.0024,6,0.5,50,4,14.5,48,1,0.5,46,9,101.5,44,-1,0.0085,-1,-0.0027,-1,-0.0023,-1,-0.0086,3,0.5,55,-1,-0.0148,-1,0.0062],[4,7.5,30,11,3.5,13,7,5.5,11,-1,0.0305,-1,0.0106,4,0.5,18,-1,0.0172,1,0.5,28,7,8.5,26,-1,0.0023,-1,0.016,-1,0.0001,8,141.5,45,11,7.5,38,-1,0.0019,8,113.5,43,-1,-0.0002,-1,-0.0073,19,0.5,55,1,0.5,53,-1,-0.0084,-1,-0.0236,-1,-0.0005],[4,2.5,10,11,7.5,8,-1,0.0132,-1,0.0008,7,3.5,15,-1,0.0082,1,0.5,45,9,107.5,33,4,9.5,26,-1,0.0082,7,11.5,31,-1,-0.0056,-1,0.0032,11,5.5,38,-1,0.0061,13,0.5,43,-1,-0.0036,-1,-0.0192,2,0.5,55,14,10.5,53,-1,-0.0098,-1,-0.003,-1,0.0008],[4,7.5,35,11,3.5,8,-1,0.0169,4,0.5,13,-1,0.0159,8,160.5,33,13,0.5,21,-1,0.0038,6,0.5,26,-1,0.0008,3,0.5,31,-1,-0.0148,-1,0.0071,-1,0.0196,12,1.5,55,8,139.5,48,11,7.5,46,-1,0.0035,-1,-0.0024,8,160.5,53,-1,-0.0092,-1,0.0083,-1,-0.0087],[4,1.5,5,-1,0.0115,1,0.5,35,4,3.5,13,-1,0.0147,5,0.5,23,4,11.5,21,-1,0.0121,-1,0.0019,4,9.5,33,12,0.5,31,-1,0.0117,-1,-0.0011,-1,-0.0068,4,13.5,50,14,11.5,43,-1,-0.0039,11,3.5,48,-1,0.017,-1,0.0006,8,122.5,55,-1,-0.0034,-1,-0.0139],[4,7.5,30,11,3.5,8,-1,0.0158,4,0.5,13,-1,0.0146,8,160.5,28,13,0.5,21,-1,0.0035,6,0.5,26,-1,0.0007,-1,-0.0106,-1,0.0186,12,1.5,55,8,139.5,48,11,7.5,41,-1,0.0034,8,109.5,46,-1,0.0011,-1,-0.0047,8,160.5,53,-1,-0.0087,-1,0.008,-1,-0.0082],[4,1.5,5,-1,0.0106,1,0.5,25,4,3.5,13,-1,0.0139,5,0.5,23,4,11.5,21,-1,0.0116,-1,0.0019,-1,-0.0018,7,4.5,35,11,4.5,33,-1,0.0205,-1,0.0026,4,14.5,50,8,141.5,43,-1,-0.0009,19,0.5,48,-1,-0.0148,-1,0.0007,8,122.5,55,-1,-0.0041,-1,-0.0157],[4,7.5,30,11,3.5,8,-1,0.0148,8,160.5,28,4,0.5,16,-1,0.0126,13,0.5,21,-1,0.0033,4,4.5,26,-1,-0.0075,-1,0.0024,-1,0.0185,8,122.5,40,11,7.5,38,-1,0.0045,-1,-0.0015,1,0.5,50,7,10.5,48,-1,-0.0085,-1,0.0036,11,6.5,55,-1,-0.0031,-1,-0.0112],[4,3.5,15,2,0.5,13,8,120.5,11,-1,0.0017,-1,0.0148,-1,-0.0031,3,0.5,55,8,139.5,43,11,7.5,31,7,1.5,29,-1,0.038,-1,0.0017,8,113.5,36,-1,0.0005,4,13.5,41,-1,-0.0026,-1,-0.011,8,150.5,53,8,146.5,51,-1,-0.0067,-1,-0.0199,-1,0.001,-1,0.0077],[8,160.5,55,4,11.5,28,1,0.5,26,5,0.5,14,-1,0.0122,4,3.5,24,5,1.5,22,-1,0.0197,-1,0.0035,-1,-0.0003,-1,-0.0002,8,141.5,53,11,7.5,36,-1,0.0014,8,113.5,41,-1,-0.0011,16,3.5,51,13,0.5,49,-1,-0.005,-1,-0.016,-1,0.0064,-1,-0.0123,-1,0.0122],[4,1.5,20,7,4.5,13,11,5.5,11,-1,0.0181,-1,-0.0056,2,0.5,18,-1,0.0213,-1,-0.0004,13,0.5,30,11,5.5,28,-1,0.0079,-1,0.0001,6,0.5,45,4,14.5,38,-1,0.0001,8,128.5,43,-1,-0.0034,-1,-0.0149,3,0.5,55,5,2.5,53,-1,-0.0118,-1,-0.044,-1,0.0057],[8,160.5,50,13,0.5,23,11,5.5,11,-1,0.0078,8,142.5,16,-1,0.0009,4,4.5,21,-1,0.0089,-1,-0.0121,6,0.5,38,14,10.5,36,4,11.5,34,-1,-0.001,-1,-0.0079,-1,0.0015,3,0.5,48,4,0.5,46,-1,0.0166,-1,-0.0133,-1,0.0034,7,4.5,55,-1,0.0309,-1,0.0084],[4,7.5,25,11,3.5,13,7,5.5,11,-1,0.0244,-1,0.0067,1,0.5,23,7,7.5,21,-1,0.0009,-1,0.013,-1,0.0003,12,1.5,55,10,8.5,33,-1,0.0024,11,7.5,53,8,145.5,41,-1,0.0018,8,150.5,51,11,3.5,49,-1,0.0132,-1,-0.0219,-1,-0.0,-1,-0.0044,-1,-0.0073],[4,1.5,5,-1,0.0086,1,0.5,25,4,3.5,13,-1,0.012,9,101.5,18,-1,0.0034,12,0.5,23,-1,0.0068,-1,-0.0056,7,4.5,35,11,4.5,33,-1,0.0181,-1,0.0023,2,0.5,55,14,11.5,53,8,119.5,46,-1,-0.0027,11,6.5,51,-1,-0.0057,-1,-0.0154,-1,-0.0019,-1,0.0008],[8,160.5,55,4,14.5,53,10,40.5,46,11,4.5,14,-1,0.0083,5,0.5,29,1,0.5,27,11,8.5,25,-1,0.0126,-1,0.0023,-1,0.0006,13,0.5,34,-1,0.0012,3,0.5,44,4,0.5,42,-1,0.0174,-1,-0.0076,-1,0.006,4,4.5,51,-1,0.0044,-1,-0.0078,-1,-0.0045,-1,0.0108],[4,10.5,35,4,0.5,13,7,4.5,11,-1,0.0013,-1,0.0201,13,0.5,23,11,4.5,21,-1,0.0107,-1,0.002,6,0.5,28,-1,0.0009,3,0.5,33,-1,-0.0109,-1,0.005,12,1.5,55,11,7.5,48,8,126.5,46,-1,0.0048,-1,-0.0023,10,20.5,53,-1,-0.0015,-1,-0.0088,-1,-0.0082],[8,160.5,55,1,0.5,33,4,3.5,21,5,1.5,19,2,0.5,17,-1,0.0276,-1,-0.0023,-1,0.0022,9,101.5,26,-1,0.0031,12,0.5,31,-1,0.0061,-1,-0.0058,4,13.5,48,8,141.5,41,-1,0.0002,4,4.5,46,-1,0.0031,-1,-0.0099,8,122.5,53,-1,-0.0025,-1,-0.0117,-1,0.0102],[4,8.5,30,1,0.5,23,7,7.5,16,11,5.5,14,-1,0.0112,-1,-0.0017,4,3.5,21,-1,0.021,-1,0.0073,11,3.5,28,-1,0.009,-1,-0.0001,12,1.5,55,8,108.5,38,-1,0.0023,11,7.5,48,8,145.5,46,-1,0.0016,-1,-0.0058,8,132.5,53,-1,-0.0029,-1,-0.0132,-1,-0.0066],[8,160.5,55,1,0.5,33,4,3.5,21,5,1.5,19,2,0.5,17,-1,0.0257,-1,-0.0027,-1,0.0018,9,101.5,26,-1,0.003,13,0.5,31,-1,0.0013,-1,-0.0082,4,13.5,48,14,11.5,41,-1,-0.0029,11,3.5,46,-1,0.0155,-1,0.0005,8,122.5,53,-1,-0.0024,-1,-0.011,-1,0.0097],[4,1.5,20,7,4.5,13,11,5.5,11,-1,0.015,-1,-0.0061,2,0.5,18,-1,0.0183,-1,-0.0018,1,0.5,25,-1,0.0018,3,0.5,55,7,1.5,33,-1,0.0194,8,140.5,43,4,15.5,41,-1,-0.0008,-1,-0.0082,19,0.5,48,-1,-0.0127,17,3.5,53,-1,-0.0031,-1,0.0118,-1,0.007],[4,11.5,35,4,0.5,8,-1,0.0111,13,0.5,23,11,4.5,21,7,4.5,19,-1,0.0202,-1,0.0061,-1,0.0015,6,0.5,28,-1,0.001,3,0.5,33,-1,-0.0105,-1,0.0032,12,1.5,55,11,7.5,43,-1,0.0013,8,118.5,48,-1,-0.0014,16,3.5,53,-1,-0.0097,-1,0.0101,-1,-0.0078],[8,160.5,55,10,40.5,33,11,7.5,11,-1,0.0022,4,15.5,31,5,0.5,19,-1,0.0012,3,0.5,29,13,0.5,27,-1,-0.0018,-1,-0.0095,-1,0.004,-1,-0.0071,4,4.5,38,-1,0.0035,10,49.5,53,10,46.5,51,1,0.5,49,-1,0.0019,-1,-0.0121,-1,-0.0202,-1,-0.0011,-1,0.0089],[4,14.5,55,1,0.5,43,5,0.5,26,4,5.5,14,-1,0.0265,11,8.5,24,8,107.5,22,-1,0.0246,-1,0.0073,-1,0.0009,4,3.5,36,8,122.5,34,-1,-0.0036,-1,0.0142,8,123.5,41,-1,0.0027,-1,-0.004,5,2.5,48,-1,-0.0008,6,0.5,53,-1,0.027,-1,-0.001,-1,-0.0036],[8,160.5,55,12,0.5,13,11,5.5,11,-1,0.0096,-1,0.0012,4,0.5,18,-1,0.0121,8,141.5,43,4,15.5,41,5,0.5,29,-1,0.0017,3,0.5,39,11,3.5,37,-1,0.0131,-1,-0.004,-1,0.0043,-1,-0.0067,4,3.5,48,-1,0.0053,19,0.5,53,-1,-0.0115,-1,-0.0017,-1,0.0085],[4,10.5,40,1,0.5,28,7,7.5,21,11,4.5,19,4,6.5,17,-1,0.0181,-1,-0.0023,-1,-0.0021,4,3.5,26,-1,0.0183,-1,0.0061,5,2.5,33,-1,-0.0003,6,0.5,38,-1,0.0251,-1,-0.0005,12,1.5,55,11,7.5,53,8,126.5,51,-1,0.0043,-1,-0.0019,-1,-0.0025,-1,-0.0069],[1,0.5,35,4,3.5,18,2,0.5,16,5,1.5,14,-1,0.0236,-1,0.0035,-1,-0.0023,7,7.5,23,-1,-0.0032,11,8.5,33,10,7.5,31,-1,0.0147,-1,0.0033,-1,-0.0008,4,13.5,40,-1,-0.0003,8,113.5,45,-1,-0.0001,11,7.5,50,-1,-0.0031,2,0.5,55,-1,-0.0183,-1,-0.0014],[8,160.5,50,10,40.5,33,11,7.5,21,12,0.5,14,-1,0.0049,4,2.5,19,-1,0.0073,-1,0.0002,8,115.5,26,-1,0.0003,16,3.5,31,-1,-0.0046,-1,0.0044,4,4.5,38,-1,0.003,2,0.5,48,14,9.5,46,-1,-0.0178,-1,-0.0068,-1,0.0,7,4.5,55,-1,0.0252,-1,0.0052],[1,0.5,40,4,3.5,13,8,122.5,11,-1,-0.0021,-1,0.0132,5,0.5,28,11,8.5,26,11,3.5,24,-1,-0.011,-1,0.0072,-1,0.0,4,9.5,38,8,123.5,36,-1,0.0066,-1,-0.002,-1,-0.0053,5,2.5,50,4,15.5,48,-1,-0.0009,-1,-0.007,6,0.5,55,-1,0.0246,-1,-0.0012],[8,160.5,55,12,0.5,8,-1,0.002,4,0.5,13,-1,0.0109,8,141.5,18,-1,-0.0006,19,0.5,53,14,6.5,26,-1,-0.0301,11,3.5,36,0,0.5,34,-1,-0.0118,-1,0.0199,1,0.5,51,7,7.5,44,-1,-0.0143,8,147.5,49,-1,0.0133,-1,-0.0142,-1,-0.014,-1,0.0003,-1,0.0076],[4,11.5,35,1,0.5,33,5,0.5,16,4,5.5,14,-1,0.0239,-1,0.0072,11,4.5,31,4,6.5,29,6,0.5,27,-1,0.0239,-1,0.0039,-1,-0.0028,-1,0.0003,-1,0.0,12,1.5,55,16,3.5,53,11,7.5,46,-1,0.0009,8,118.5,51,-1,-0.0015,-1,-0.0084,-1,0.0053,-1,-0.0067],[13,0.5,20,11,5.5,18,5,2.5,16,2,0.5,14,-1,0.0077,-1,-0.0012,-1,0.0226,-1,0.0002,6,0.5,40,14,10.5,38,11,6.5,31,-1,0.0004,8,129.5,36,-1,-0.0035,-1,-0.0135,-1,0.0019,8,160.5,55,3,0.5,53,12,1.5,51,-1,-0.007,-1,-0.019,-1,0.0021,-1,0.0119],[4,14.5,55,1,0.5,43,5,0.5,21,4,5.5,14,-1,0.0227,11,10.5,19,-1,0.006,-1,-0.0069,4,9.5,41,5,1.5,29,-1,0.0052,13,0.5,39,11,3.5,37,-1,0.0319,-1,0.0006,-1,-0.0089,-1,-0.0042,5,2.5,48,-1,-0.0007,6,0.5,53,-1,0.0228,-1,-0.0012,-1,-0.003],[4,0.5,15,7,3.5,8,-1,-0.0046,3,0.5,13,-1,0.0184,-1,-0.0116,13,0.5,30,11,5.5,28,2,0.5,26,-1,0.008,-1,-0.0009,-1,0.0002,6,0.5,45,14,10.5,43,16,3.5,41,-1,-0.0036,-1,0.0064,-1,0.0015,3,0.5,55,12,1.5,53,-1,-0.0063,-1,-0.0177,-1,0.0035],[4,14.5,55,8,160.5,53,8,144.5,36,11,4.5,14,-1,0.0068,5,0.5,34,1,0.5,27,11,8.5,25,-1,0.0101,-1,0.0016,2,0.5,32,-1,-0.0012,-1,0.0043,-1,-0.0012,4,3.5,41,-1,0.0062,19,0.5,51,14,9.5,49,-1,-0.0227,-1,-0.0075,-1,-0.0016,-1,0.0074,-1,-0.0029],[4,10.5,10,13,0.5,8,-1,0.0023,-1,-0.0006,8,122.5,20,11,7.5,18,-1,0.0039,-1,-0.0013,2,0.5,55,12,1.5,28,-1,-0.0043,8,151.5,53,8,135.5,51,0,0.5,39,-1,0.0121,18,-1.5,44,-1,-0.0341,1,0.5,49,-1,0.0153,-1,-0.0265,-1,-0.0268,-1,0.004,-1,0.002],[1,0.5,25,7,7.5,18,11,4.5,16,6,0.5,14,-1,0.0136,-1,-0.0048,-1,-0.0034,4,6.5,23,-1,0.0105,-1,0.0018,3,0.5,55,4,0.5,38,7,4.5,36,-1,-0.0049,-1,0.0206,7,1.5,48,5,2.5,46,-1,0.0036,-1,0.036,14,11.5,53,-1,-0.0034,-1,-0.0004,-1,0.0047],[8,160.5,50,10,40.5,18,11,7.5,11,-1,0.0017,9,105.5,16,-1,-0.0005,-1,-0.0074,4,4.5,23,-1,0.0025,2,0.5,48,10,49.5,41,11,5.5,39,10,47.5,37,-1,0.0023,-1,-0.0254,-1,-0.0171,11,3.5,46,-1,-0.0197,-1,0.0013,-1,0.0004,7,4.5,55,-1,0.0225,-1,0.004],[1,0.5,40,4,3.5,18,2,0.5,16,5,1.5,14,-1,0.0206,-1,0.0023,-1,-0.0033,9,107.5,23,-1,0.0021,7,3.5,33,8,135.5,31,-1,0.0172,-1,-0.0028,13,0.5,38,-1,-0.0011,-1,-0.0116,4,15.5,50,2,0.5,48,-1,-0.0014,-1,0.0015,14,11.5,55,-1,-0.0133,-1,-0.0009],[12,0.5,10,0,1.5,8,-1,0.0005,-1,0.0059,4,0.5,15,-1,0.01,18,-1.5,30,10,14.5,23,-1,0.0002,4,3.5,28,-1,0.0031,-1,-0.0039,10,49.5,55,10,46.5,48,7,11.5,46,11,4.5,44,-1,0.012,-1,-0.0033,-1,0.003,4,7.5,53,-1,-0.0057,-1,-0.0364,-1,0.0095],[4,11.5,5,-1,0.0009,16,3.5,55,10,8.5,13,-1,0.0009,11,7.5,43,8,126.5,21,-1,0.0027,2,0.5,41,8,164.5,39,8,145.5,32,-1,-0.0046,10,50.5,37,-1,-0.0238,-1,-0.0035,-1,0.0149,-1,0.0024,14,10.5,53,0,1.5,51,-1,-0.0167,-1,-0.0012,-1,-0.0042,-1,0.0046],[1,0.5,25,7,7.5,18,11,4.5,16,6,0.5,14,-1,0.0127,-1,-0.0048,-1,-0.0032,4,9.5,23,-1,0.0071,-1,0.0011,5,2.5,45,16,3.5,43,4,13.5,36,-1,-0.0008,8,110.5,41,-1,0.0006,-1,-0.0066,-1,0.0031,6,0.5,55,11,5.5,53,-1,0.0387,-1,0.0118,-1,-0.0016],[12,0.5,20,11,5.5,8,-1,0.0079,0,1.5,13,-1,-0.0003,8,134.5,18,-1,0.0063,-1,-0.0098,4,0.5,25,-1,0.0095,18,-1.5,30,-1,-0.0018,10,49.5,55,10,46.5,48,7,11.5,46,11,4.5,44,-1,0.0112,-1,-0.0031,-1,0.0028,4,7.5,53,-1,-0.0055,-1,-0.0346,-1,0.0089],[1,0.5,35,7,7.5,18,11,4.5,16,4,6.5,14,-1,0.0137,-1,-0.0019,-1,-0.003,4,6.5,23,-1,0.0094,11,8.5,33,11,3.5,31,-1,-0.0098,-1,0.0045,-1,-0.0012,3,0.5,55,4,0.5,48,7,4.5,46,-1,-0.0054,-1,0.0188,7,1.5,53,-1,0.0132,-1,-0.0015,-1,0.0043],[4,14.5,55,6,0.5,23,5,2.5,16,1,0.5,14,-1,0.0028,-1,-0.0001,11,4.5,21,-1,0.0432,-1,0.0102,13,0.5,28,-1,0.0014,8,160.5,53,8,131.5,46,4,5.5,39,-1,-0.0113,4,8.5,44,-1,0.009,-1,-0.0053,4,2.5,51,-1,0.0009,-1,-0.0167,-1,0.0113,-1,-0.0025],[8,163.5,55,10,40.5,23,11,7.5,11,-1,0.0016,8,132.5,16,-1,-0.0005,16,2.5,21,-1,-0.0139,-1,0.0031,4,3.5,33,2,0.5,31,-1,0.0091,-1,-0.0058,10,49.5,48,10,46.5,46,11,4.5,44,-1,0.0042,-1,-0.0075,-1,-0.0148,11,3.5,53,-1,-0.0115,-1,0.0025,-1,0.0067],[12,0.5,15,0,1.5,8,-1,0.0004,10,15.5,13,-1,0.0087,-1,0.0012,4,0.5,20,-1,0.0085,18,-1.5,30,10,14.5,28,-1,0.0003,-1,-0.0027,10,49.5,55,10,46.5,48,7,11.5,46,11,4.5,44,-1,0.0104,-1,-0.003,-1,0.0027,4,7.5,53,-1,-0.0049,-1,-0.0323,-1,0.0083],[4,12.5,40,1,0.5,38,7,7.5,26,11,2.5,14,-1,0.0229,13,0.5,24,11,3.5,22,-1,0.018,-1,0.0006,-1,-0.0047,11,10.5,36,4,2.5,34,-1,0.0166,-1,0.0048,-1,-0.0063,-1,-0.0001,16,3.5,55,8,122.5,48,-1,-0.0007,2,0.5,53,-1,-0.0063,-1,0.0012,-1,0.0047],[4,14.5,55,6,0.5,23,5,2.5,16,1,0.5,14,-1,0.0026,-1,-0.0001,11,4.5,21,-1,0.0412,-1,0.0097,13,0.5,28,-1,0.0013,6,1.5,53,8,160.5,51,8,131.5,39,-1,-0.0023,4,2.5,44,-1,0.003,7,7.5,49,-1,-0.0264,-1,-0.0093,-1,0.0127,-1,-0.0203,-1,-0.0023],[4,10.5,5,-1,0.0008,12,1.5,20,11,7.5,13,-1,0.0012,8,133.5,18,-1,-0.0012,-1,-0.0101,6,0.5,55,11,3.5,28,-1,-0.0195,9,106.5,53,1,0.5,36,-1,0.0031,0,0.5,41,-1,0.0037,8,113.5,46,-1,0.0045,2,0.5,51,-1,-0.0211,-1,-0.0038,-1,-0.0199,-1,-0.0157],[8,163.5,55,8,144.5,23,11,7.5,11,-1,0.0016,8,132.5,16,-1,-0.0005,16,2.5,21,-1,-0.0131,-1,-0.0001,19,0.5,48,14,6.5,31,-1,-0.0374,11,3.5,41,7,5.5,39,-1,0.0281,-1,-0.0015,4,6.5,46,-1,-0.002,-1,-0.0124,18,-1.5,53,-1,-0.0017,-1,0.0086,-1,0.0062],[1,0.5,40,7,7.5,18,11,4.5,16,6,0.5,14,-1,0.011,-1,-0.0052,-1,-0.0029,11,8.5,38,10,7.5,26,-1,0.0116,11,3.5,31,-1,-0.0079,10,13.5,36,-1,-0.0041,-1,0.0051,-1,-0.0004,3,0.5,45,-1,-0.001,4,3.5,55,5,1.5,53,-1,-0.0199,-1,0.0043,-1,0.0088],[12,0.5,10,0,1.5,8,-1,0.0003,-1,0.0051,4,0.5,15,-1,0.008,3,0.5,55,6,0.5,28,17,3.5,26,-1,-0.0014,-1,0.0014,13,0.5,38,10,17.5,36,-1,0.0064,-1,-0.0037,5,2.5,53,12,1.5,51,4,5.5,49,-1,-0.0106,-1,-0.0001,-1,-0.014,-1,-0.0299,-1,0.0033],[4,7.5,15,11,2.5,13,7,8.5,11,-1,0.0305,-1,-0.0107,-1,0.0009,7,3.5,20,-1,0.0084,12,1.5,25,-1,-0.0003,0,0.5,50,8,135.5,43,10,19.5,36,-1,-0.0025,5,0.5,41,-1,0.0233,-1,-0.0047,14,8.5,48,-1,-0.0257,-1,0.0006,11,3.5,55,-1,-0.0235,-1,-0.0064],[1,0.5,50,7,9.5,33,4,8.5,11,-1,0.0019,10,22.5,16,-1,-0.0016,11,5.5,26,6,0.5,24,-1,0.0067,-1,-0.0206,9,107.5,31,-1,-0.0061,-1,-0.0323,4,6.5,38,-1,0.0112,11,8.5,48,11,3.5,46,-1,-0.0079,-1,0.0047,-1,-0.0006,4,15.5,55,-1,-0.0004,-1,-0.005],[8,163.5,55,10,40.5,8,-1,0.0002,4,3.5,18,2,0.5,16,-1,0.0085,-1,-0.0058,2,0.5,53,10,49.5,46,14,9.5,29,-1,-0.0188,11,3.5,34,-1,0.0125,8,146.5,44,11,6.5,42,-1,0.0067,-1,-0.0119,-1,-0.0177,11,3.5,51,-1,-0.0156,-1,0.0024,-1,0.0007,-1,0.0059],[4,14.5,50,6,0.5,18,5,2.5,11,-1,0.0007,11,4.5,16,-1,0.0387,-1,0.0089,13,0.5,23,-1,0.0011,6,1.5,48,8,160.5,46,8,131.5,34,-1,-0.002,4,2.5,39,-1,0.0029,7,7.5,44,-1,-0.0245,-1,-0.0083,-1,0.0121,-1,-0.0189,11,3.5,55,-1,-0.0167,-1,-0.0017],[1,0.5,45,11,10.5,43,7,9.5,36,4,8.5,14,-1,0.002,10,22.5,19,-1,-0.0013,11,5.5,29,6,0.5,27,-1,0.0064,-1,-0.0194,9,107.5,34,-1,-0.0057,-1,-0.0307,4,6.5,41,-1,0.0113,-1,0.0026,-1,-0.0048,3,0.5,50,-1,-0.0009,4,3.5,55,-1,-0.0028,-1,0.0082],[12,0.5,10,11,5.5,8,-1,0.0069,-1,0.0007,4,0.5,15,-1,0.0073,18,-1.5,40,10,14.5,23,-1,0.0003,4,3.5,33,2,0.5,31,-1,0.0074,-1,-0.0067,3,0.5,38,-1,-0.0037,-1,0.006,7,11.5,55,7,4.5,53,11,7.5,51,-1,0.0097,-1,-0.0035,-1,-0.003,-1,0.0025],[4,13.5,35,11,5.5,18,13,0.5,16,2,0.5,14,-1,0.0078,-1,-0.0012,-1,-0.0003,5,0.5,23,-1,0.0015,3,0.5,33,13,0.5,31,-1,-0.0004,-1,-0.005,-1,0.0032,16,3.5,55,18,-0.5,53,9,101.5,51,7,6.5,49,-1,0.0109,-1,-0.0017,-1,-0.0113,-1,-0.0121,-1,0.0067],[1,0.5,55,7,7.5,43,11,5.5,21,9,105.5,14,-1,-0.0079,4,4.5,19,-1,0.0142,-1,0.0022,8,129.5,26,-1,0.0002,4,5.5,36,8,150.5,34,-1,-0.0044,-1,0.0165,7,3.5,41,-1,0.0036,-1,-0.0167,4,9.5,48,-1,0.0057,7,11.5,53,-1,-0.0032,-1,0.0018,-1,-0.0006],[8,160.5,55,8,145.5,33,11,7.5,11,-1,0.0014,8,132.5,16,-1,-0.0004,7,6.5,21,-1,-0.0174,1,0.5,26,-1,0.0045,4,9.5,31,-1,0.0001,-1,-0.0162,19,0.5,48,11,3.5,46,12,1.5,44,-1,0.0153,-1,-0.0134,-1,-0.0101,0,0.5,53,-1,0.0073,-1,-0.0029,-1,0.0047],[4,12.5,50,6,0.5,18,5,2.5,11,-1,0.0009,11,4.5,16,-1,0.0353,-1,0.0078,13,0.5,23,-1,0.0012,6,1.5,48,10,52.5,46,8,131.5,39,4,5.5,37,-1,-0.008,-1,0.0031,4,2.5,44,-1,0.0024,-1,-0.016,-1,0.0077,-1,-0.0184,16,3.5,55,-1,-0.0017,-1,0.0044],[1,0.5,55,11,10.5,53,5,1.5,31,4,5.5,14,-1,0.0084,9,123.5,29,2,0.5,22,-1,0.0029,10,33.5,27,-1,-0.0038,-1,0.008,-1,-0.0173,13,0.5,46,11,3.5,39,-1,0.022,18,-4.5,44,-1,-0.0142,-1,0.0022,9,127.5,51,-1,-0.0102,-1,0.0135,-1,-0.0046,-1,-0.0006],[14,10.5,55,13,0.5,8,-1,0.0039,2,0.5,53,4,3.5,21,8,124.5,19,-1,-0.0094,-1,0.0113,7,2.5,26,-1,0.0142,9,118.5,51,4,4.5,39,7,10.5,37,-1,-0.0282,-1,-0.0052,16,3.5,44,-1,-0.0055,10,5.5,49,-1,-0.0135,-1,0.0096,-1,-0.0272,-1,0.0006,-1,0.0005]]},"cift":{"b":-0.4694,"t":[[4,3.5,15,4,2.5,13,2,0.5,11,-1,0.0963,-1,0.0567,-1,0.0537,10,12.5,40,10,-15.5,33,15,0.5,26,-1,0.0181,0,1.5,31,-1,-0.0047,-1,0.0162,17,6.5,38,-1,-0.0157,-1,0.0279,17,6.5,55,2,0.5,53,10,38.5,51,-1,-0.0735,-1,-0.139,-1,-0.0352,-1,0.0427],[4,3.5,10,4,2.5,8,-1,0.0812,-1,0.0511,10,12.5,40,10,-15.5,33,15,0.5,26,17,5.5,24,-1,0.0216,-1,0.001,0,1.5,31,-1,-0.0045,-1,0.0154,18,1.5,38,-1,-0.0149,-1,0.0285,17,6.5,55,2,0.5,53,8,142.5,51,-1,-0.0711,-1,-0.1368,-1,-0.0335,-1,0.0407],[4,3.5,5,-1,0.0679,10,12.5,35,10,-17.5,23,17,5.5,21,15,0.5,19,-1,0.0207,-1,0.0055,-1,-0.0015,17,6.5,33,2,0.5,31,-1,-0.0189,-1,0.0005,-1,0.0266,10,38.5,50,17,6.5,48,2,0.5,46,-1,-0.0663,-1,-0.0235,-1,0.0543,2,0.5,55,-1,-0.1221,-1,-0.0552],[4,3.5,10,4,2.5,8,-1,0.0738,-1,0.0452,10,12.5,35,10,-11.5,28,15,0.5,21,-1,0.0153,0,1.5,26,-1,-0.0051,-1,0.0139,18,1.5,33,-1,-0.0156,-1,0.028,10,38.5,50,17,6.5,48,2,0.5,46,-1,-0.063,-1,-0.0223,-1,0.0519,2,0.5,55,-1,-0.1162,-1,-0.0525],[4,3.5,10,2,0.5,8,-1,0.0697,-1,0.0402,10,12.5,35,10,-11.5,33,17,5.5,26,15,0.5,24,-1,0.0186,-1,0.0041,17,6.5,31,-1,-0.0077,-1,0.0248,-1,-0.0127,17,6.5,55,8,139.5,48,2,0.5,46,-1,-0.0594,-1,-0.0203,2,0.5,53,-1,-0.1121,-1,-0.0542,-1,0.037],[4,3.5,10,4,2.5,8,-1,0.0671,-1,0.04,10,12.5,35,10,-17.5,23,17,5.5,21,-1,0.0127,-1,-0.0017,17,6.5,33,2,0.5,31,-1,-0.017,-1,0.0014,-1,0.0247,10,38.5,50,17,6.5,48,2,0.5,46,-1,-0.0569,-1,-0.0202,-1,0.0478,2,0.5,55,-1,-0.1053,-1,-0.0478],[4,3.5,10,2,0.5,8,-1,0.0634,-1,0.0354,10,12.5,35,10,-10.5,28,15,0.5,21,-1,0.0131,0,1.5,26,-1,-0.0052,-1,0.0129,17,6.5,33,-1,-0.015,-1,0.0273,10,31.5,50,17,6.5,48,2,0.5,46,-1,-0.0489,-1,-0.0168,-1,0.0496,2,0.5,55,-1,-0.0897,-1,-0.0392],[4,3.5,15,4,2.5,13,2,0.5,11,-1,0.0706,-1,0.0361,-1,0.0353,10,12.5,35,10,-5.5,33,15,0.5,26,-1,0.0124,0,1.5,31,-1,-0.0053,-1,0.0105,-1,-0.0144,17,6.5,55,8,142.5,48,2,0.5,46,-1,-0.0519,-1,-0.0186,2,0.5,53,-1,-0.1041,-1,-0.0484,-1,0.0342],[4,3.5,10,2,0.5,8,-1,0.0573,-1,0.0319,10,12.5,35,10,-15.5,33,4,6.5,21,-1,0.0211,17,5.5,26,-1,0.0084,17,6.5,31,-1,-0.0105,-1,0.0219,-1,-0.0092,10,31.5,50,17,6.5,48,2,0.5,46,-1,-0.0439,-1,-0.0151,-1,0.0458,2,0.5,55,-1,-0.0816,-1,-0.0358],[4,3.5,15,4,2.5,13,2,0.5,11,-1,0.0642,-1,0.0328,-1,0.0311,12,0.5,30,10,-26.5,28,17,5.5,26,-1,0.0125,-1,-0.0016,-1,-0.0024,10,29.5,45,17,6.5,43,2,0.5,41,-1,-0.0347,-1,-0.01,-1,0.0425,2,0.5,55,19,0.5,53,-1,-0.0689,-1,-0.1105,-1,-0.0357],[4,3.5,15,9,101.5,13,4,2.5,11,-1,0.0471,-1,0.021,-1,0.0646,8,120.5,40,10,-5.5,33,15,0.5,26,-1,0.0111,0,1.5,31,-1,-0.0052,-1,0.0098,17,6.5,38,-1,-0.017,-1,0.0295,2,0.5,55,10,41.5,53,18,0.5,51,-1,-0.0567,-1,-0.0221,-1,-0.0875,-1,-0.0214],[4,3.5,10,9,101.5,8,-1,0.0366,-1,0.0615,10,12.5,40,10,-17.5,28,4,6.5,21,-1,0.0195,17,5.5,26,-1,0.0076,-1,-0.005,2,0.5,38,17,6.5,36,-1,-0.0139,-1,0.0276,-1,0.0035,17,6.5,55,8,148.5,53,2,0.5,51,-1,-0.0453,-1,-0.0157,-1,-0.084,-1,0.0332],[4,3.5,15,4,2.5,13,2,0.5,11,-1,0.0564,-1,0.0267,-1,0.026,12,0.5,35,4,6.5,23,-1,0.0141,10,-28.5,33,17,5.5,31,-1,0.0093,-1,-0.004,-1,-0.0044,10,29.5,50,17,6.5,48,2,0.5,46,-1,-0.0302,-1,-0.0084,-1,0.0384,2,0.5,55,-1,-0.0719,-1,-0.0314],[4,3.5,10,9,101.5,8,-1,0.0328,-1,0.0564,8,120.5,35,10,-5.5,28,15,0.5,21,-1,0.01,0,1.5,26,-1,-0.0051,-1,0.0091,17,6.5,33,-1,-0.0147,-1,0.0258,18,1.5,55,2,0.5,53,19,0.5,51,7,4.5,49,-1,-0.0044,-1,-0.0514,-1,-0.0906,-1,-0.0204,-1,0.03],[4,3.5,15,2,0.5,13,4,2.5,11,-1,0.0516,-1,0.0252,-1,0.0214,12,0.5,30,1,0.5,23,-1,0.0086,7,8.5,28,-1,0.011,-1,-0.0041,8,128.5,45,17,6.5,43,2,0.5,41,-1,-0.026,-1,-0.0059,-1,0.0372,8,148.5,55,16,4.5,53,-1,-0.0458,-1,0.0014,-1,-0.0774],[4,3.5,15,9,101.5,13,4,2.5,11,-1,0.0369,-1,0.0141,-1,0.0518,14,13.5,45,10,29.5,38,17,6.5,36,2,0.5,34,7,4.5,32,-1,0.0082,-1,-0.0286,-1,-0.0067,-1,0.0338,2,0.5,43,-1,-0.063,-1,-0.0265,4,10.5,50,-1,0.008,10,-23.5,55,-1,0.0032,-1,-0.0086],[4,3.5,5,-1,0.0334,8,120.5,40,10,-5.5,33,4,6.5,16,-1,0.0152,15,0.5,26,17,5.5,24,-1,0.0103,-1,-0.0056,0,1.5,31,-1,-0.007,-1,0.0064,17,6.5,38,-1,-0.0127,-1,0.0222,18,1.5,55,2,0.5,53,8,142.5,51,-1,-0.0388,-1,-0.0707,-1,-0.0171,-1,0.0299],[4,3.5,15,2,0.5,13,4,1.5,11,-1,0.0526,-1,0.0282,-1,0.017,10,12.5,35,15,0.5,23,-1,0.0078,18,1.5,33,1,0.5,31,-1,0.0014,-1,-0.0087,-1,0.0182,17,6.5,55,8,148.5,53,2,0.5,51,7,4.5,49,-1,0.0063,-1,-0.0371,-1,-0.0111,-1,-0.0658,-1,0.0297],[4,3.5,15,1,0.5,8,-1,0.0443,4,2.5,13,-1,0.0314,-1,0.0091,12,0.5,30,1,0.5,23,-1,0.0077,7,8.5,28,-1,0.01,-1,-0.004,8,127.5,40,16,4.5,38,-1,-0.0179,-1,0.0111,16,4.5,55,8,148.5,53,2,0.5,51,-1,-0.0465,-1,-0.0181,-1,-0.0718,-1,0.001],[4,3.5,15,2,0.5,13,1,0.5,11,-1,0.0515,-1,0.0269,-1,0.0147,12,0.5,30,4,10.5,23,-1,0.0072,10,-23.5,28,-1,0.0026,-1,-0.008,8,128.5,45,17,6.5,43,2,0.5,41,-1,-0.0209,-1,-0.0035,-1,0.0314,16,4.5,55,8,148.5,53,-1,-0.0365,-1,-0.0683,-1,-0.0013],[4,3.5,5,-1,0.0273,8,120.5,35,10,-10.5,28,17,5.5,21,7,5.5,19,-1,0.0193,-1,0.0048,18,1.5,26,-1,-0.0077,-1,0.0204,17,6.5,33,-1,-0.0096,-1,0.0214,18,1.5,55,2,0.5,53,19,0.5,51,7,4.5,49,-1,0.0018,-1,-0.0383,-1,-0.0681,-1,-0.013,-1,0.0273],[4,3.5,10,4,1.5,8,-1,0.0368,-1,0.019,12,0.5,30,4,6.5,18,-1,0.0115,0,1.5,28,15,0.5,26,-1,0.0026,-1,-0.0066,-1,0.0067,10,29.5,50,16,4.5,48,7,4.5,41,-1,0.012,2,0.5,46,-1,-0.0243,-1,-0.0077,-1,0.0111,2,0.5,55,-1,-0.0488,-1,-0.0194],[4,3.5,5,-1,0.0246,8,127.5,40,10,-5.5,28,4,6.5,16,-1,0.013,17,5.5,21,-1,0.0037,18,1.5,26,-1,-0.0098,-1,0.02,17,5.5,38,2,0.5,36,-1,-0.0193,-1,-0.0024,-1,0.0019,12,0.5,45,-1,0.0015,16,4.5,55,8,148.5,53,-1,-0.0318,-1,-0.0607,-1,0.0027],[4,3.5,20,2,0.5,18,1,0.5,11,-1,0.0452,4,2.5,16,-1,0.0301,-1,0.0049,-1,0.0101,10,12.5,35,15,0.5,28,-1,0.0065,1,0.5,33,-1,0.0023,-1,-0.0065,17,6.5,55,8,142.5,53,7,4.5,46,-1,0.0113,2,0.5,51,-1,-0.0276,-1,-0.0084,-1,-0.0447,-1,0.0274],[4,3.5,15,17,5.5,13,10,-3.5,11,-1,0.0258,-1,0.0026,-1,0.0353,12,0.5,30,1,0.5,23,-1,0.0067,7,8.5,28,-1,0.0086,-1,-0.004,16,4.5,55,8,127.5,43,7,3.5,41,-1,0.019,-1,-0.015,2,0.5,53,8,147.5,51,-1,-0.0357,-1,-0.0639,-1,-0.0169,-1,0.0087],[4,2.5,10,2,0.5,8,-1,0.0331,-1,0.0103,10,12.5,35,15,0.5,23,7,9.5,21,-1,0.0133,-1,0.0025,17,6.5,33,1,0.5,31,-1,0.0015,-1,-0.0069,-1,0.0157,17,6.5,55,8,147.5,53,7,4.5,46,-1,0.0096,2,0.5,51,-1,-0.0261,-1,-0.0074,-1,-0.044,-1,0.0284],[4,3.5,15,4,0.5,8,-1,0.0393,7,8.5,13,-1,0.0218,-1,0.0035,12,0.5,35,0,1.5,33,4,14.5,31,4,5.5,29,-1,0.0109,-1,0.0,-1,-0.0097,-1,0.0076,16,4.5,55,8,127.5,43,-1,-0.0125,2,0.5,53,8,147.5,51,-1,-0.0328,-1,-0.0587,-1,-0.0153,-1,0.0083],[4,2.5,5,-1,0.0242,8,125.5,45,10,-20.5,28,17,5.5,21,4,6.5,19,-1,0.018,-1,0.0053,17,6.5,26,-1,-0.0066,-1,0.0199,17,6.5,43,3,0.5,41,4,10.5,39,-1,-0.0025,-1,-0.0117,-1,0.0159,-1,0.0208,17,6.5,55,2,0.5,53,-1,-0.031,-1,-0.0104,-1,0.0203],[4,3.5,15,17,5.5,13,6,0.5,11,-1,0.021,-1,-0.0025,-1,0.031,12,0.5,35,1,0.5,28,4,10.5,26,-1,0.011,-1,0.0026,7,8.5,33,-1,0.0076,-1,-0.0038,8,142.5,55,16,4.5,53,7,4.5,46,-1,0.0103,2,0.5,51,-1,-0.0207,-1,-0.006,-1,0.0101,-1,-0.0385],[4,2.5,20,2,0.5,18,17,5.5,16,6,0.5,14,-1,0.0299,-1,0.0025,-1,0.0451,-1,0.0067,8,113.5,40,15,0.5,33,7,9.5,31,-1,0.012,-1,0.0023,1,0.5,38,-1,0.0026,-1,-0.0053,18,0.5,50,2,0.5,48,-1,-0.0269,-1,-0.0091,18,1.5,55,-1,-0.0048,-1,0.0278],[4,2.5,10,2,0.5,8,-1,0.0268,-1,0.0064,8,125.5,45,7,5.5,18,-1,0.0111,10,-20.5,28,17,5.5,26,-1,0.0053,-1,-0.0036,17,6.5,43,2,0.5,41,1,0.5,39,-1,-0.0026,-1,-0.0146,-1,0.0013,-1,0.0164,17,6.5,55,2,0.5,53,-1,-0.0275,-1,-0.009,-1,0.0187],[4,3.5,15,1,0.5,8,-1,0.0276,17,5.5,13,-1,0.0063,-1,0.0251,8,127.5,45,10,-17.5,33,17,5.5,26,-1,0.0057,17,6.5,31,-1,-0.007,-1,0.0175,2,0.5,43,17,6.5,41,-1,-0.0095,-1,0.0227,-1,0.0029,12,0.5,50,-1,0.0058,8,148.5,55,-1,-0.0185,-1,-0.0405],[4,2.5,15,2,0.5,13,17,5.5,11,-1,0.0183,-1,0.0403,-1,0.0053,14,13.5,40,16,4.5,38,8,148.5,36,7,3.5,29,-1,0.0197,2,0.5,34,-1,-0.0182,-1,-0.0054,-1,-0.0401,-1,0.0085,4,6.5,45,-1,0.0097,0,1.5,55,4,14.5,53,-1,-0.0005,-1,-0.0092,-1,0.0055],[17,6.5,50,12,0.5,28,4,5.5,16,6,0.5,14,-1,0.0163,-1,0.0025,17,5.5,26,0,1.5,24,-1,-0.0009,-1,0.0084,-1,-0.0072,4,2.5,33,-1,0.01,8,142.5,48,7,4.5,41,-1,0.0124,2,0.5,46,-1,-0.0157,-1,-0.0028,-1,-0.0328,4,4.5,55,-1,0.0751,-1,0.0153],[17,6.5,50,10,-10.5,28,4,5.5,11,-1,0.0141,17,5.5,26,0,1.5,24,15,0.5,22,-1,0.0049,-1,-0.0043,-1,0.0095,-1,-0.0081,4,2.5,33,-1,0.0091,10,30.5,48,2,0.5,46,7,4.5,44,-1,0.01,-1,-0.0115,-1,0.0006,-1,-0.0221,4,4.5,55,-1,0.0717,-1,0.0145],[17,6.5,50,12,0.5,28,4,6.5,11,-1,0.0096,17,5.5,26,10,-30.5,19,-1,0.0054,3,0.5,24,-1,-0.0038,-1,0.022,-1,-0.0072,4,2.5,33,-1,0.0091,8,142.5,48,7,4.5,41,-1,0.0117,2,0.5,46,-1,-0.0143,-1,-0.0025,-1,-0.0301,4,4.5,55,-1,0.0684,-1,0.0138],[4,2.5,10,2,0.5,8,-1,0.0216,-1,0.0032,8,124.5,45,1,0.5,23,4,10.5,21,-1,0.01,-1,0.0014,7,8.5,28,-1,0.0056,17,6.5,43,8,93.5,41,17,5.5,39,-1,-0.001,-1,-0.0115,-1,-0.0117,-1,0.0136,18,1.5,55,2,0.5,53,-1,-0.0219,-1,-0.0055,-1,0.0206],[17,6.5,50,8,107.5,23,7,7.5,11,-1,0.0088,1,0.5,21,4,6.5,19,-1,0.019,-1,0.0028,-1,-0.0039,4,1.5,28,-1,0.0128,10,38.5,48,3,0.5,46,18,0.5,44,4,14.5,42,-1,-0.0102,-1,-0.0255,-1,-0.0003,-1,0.0104,-1,-0.0226,4,4.5,55,-1,0.0647,-1,0.0127],[4,3.5,10,4,0.5,8,-1,0.0285,-1,0.0093,8,127.5,40,1,0.5,18,-1,0.0038,7,7.5,23,-1,0.0053,17,6.5,38,8,60.5,31,-1,0.001,2,0.5,36,-1,-0.0107,-1,0.0004,-1,0.0129,14,13.5,55,8,158.5,53,7,4.5,51,-1,0.0111,-1,-0.0177,-1,-0.0418,-1,0.0071],[17,6.5,50,10,-10.5,28,4,5.5,11,-1,0.0118,17,5.5,26,0,1.5,24,15,0.5,22,-1,0.0043,-1,-0.0042,-1,0.0087,-1,-0.0074,7,4.5,33,-1,0.0072,8,131.5,38,-1,-0.0056,4,10.5,48,6,0.5,46,-1,-0.0047,-1,-0.0256,-1,-0.0285,4,4.5,55,-1,0.0613,-1,0.0117],[7,5.5,15,17,6.5,13,8,138.5,11,-1,0.0087,-1,-0.01,-1,0.0483,8,113.5,45,1,0.5,28,4,4.5,26,-1,0.0209,-1,0.0032,17,6.5,43,4,8.5,36,-1,0.001,11,15.5,41,-1,-0.0073,-1,0.0022,-1,0.013,18,0.5,55,4,10.5,53,-1,-0.0097,-1,-0.0228,-1,0.0027],[4,2.5,10,2,0.5,8,-1,0.0188,-1,0.0015,10,-5.5,40,4,6.5,18,-1,0.0084,17,5.5,28,15,0.5,26,-1,0.0056,-1,-0.0015,18,1.5,38,2,0.5,36,-1,-0.0114,-1,0.0021,-1,0.0117,18,0.5,55,2,0.5,53,10,29.5,51,-1,-0.0107,-1,-0.0239,-1,-0.002,-1,0.0021],[17,6.5,50,8,107.5,23,4,10.5,21,7,3.5,14,-1,0.0143,1,0.5,19,-1,0.009,-1,0.0007,-1,-0.0021,4,1.5,28,-1,0.011,8,147.5,48,3,0.5,46,6,0.5,44,4,10.5,42,-1,-0.0011,-1,-0.0125,-1,-0.0199,-1,0.009,-1,-0.0228,4,4.5,55,-1,0.0571,-1,0.0103],[4,2.5,15,2,0.5,13,4,0.5,11,-1,0.0333,-1,0.0126,-1,0.001,8,128.5,45,7,5.5,23,-1,0.0075,1,0.5,33,15,0.5,31,-1,0.0073,-1,0.0001,8,95.5,38,-1,-0.0014,4,14.5,43,-1,-0.0056,-1,-0.0196,6,0.5,55,4,8.5,53,-1,0.0003,-1,-0.0178,-1,-0.0255],[17,6.5,50,10,-28.5,18,17,5.5,16,4,9.5,14,-1,0.0107,-1,0.0029,-1,-0.0039,4,14.5,38,3,0.5,36,4,0.5,29,-1,0.0237,10,31.5,34,-1,-0.0023,-1,-0.0138,-1,0.0098,2,0.5,43,-1,-0.0176,16,3.5,48,-1,-0.0166,-1,0.0074,4,4.5,55,-1,0.0542,-1,0.0098],[17,6.5,50,10,-10.5,28,17,5.5,26,4,5.5,19,6,0.5,17,-1,0.0156,-1,0.0001,0,1.5,24,-1,0.0,-1,0.0079,-1,-0.0048,7,4.5,33,-1,0.0064,2,0.5,48,4,1.5,41,-1,0.0194,8,130.5,46,-1,-0.0075,-1,-0.0196,-1,-0.0004,4,4.5,55,-1,0.0517,-1,0.0094],[17,6.5,50,10,-28.5,18,17,5.5,16,9,106.5,14,-1,0.0037,-1,0.0127,-1,-0.0035,4,14.5,43,3,0.5,41,4,0.5,29,-1,0.022,10,31.5,34,-1,-0.0021,6,0.5,39,-1,-0.0082,-1,-0.0262,-1,0.0093,2,0.5,48,-1,-0.0165,-1,-0.0009,4,4.5,55,-1,0.0494,-1,0.0089],[7,5.5,15,17,6.5,13,8,138.5,11,-1,0.0069,-1,-0.0086,-1,0.0405,8,113.5,45,1,0.5,28,4,6.5,26,-1,0.0132,-1,0.0024,17,6.5,43,4,8.5,36,-1,0.0006,11,15.5,41,-1,-0.0063,-1,0.002,-1,0.0095,18,0.5,55,4,14.5,53,-1,-0.0097,-1,-0.0255,-1,0.0031],[4,1.5,10,2,0.5,8,-1,0.0208,-1,0.001,10,38.5,55,7,5.5,23,17,6.5,21,-1,0.0054,-1,0.0329,8,94.5,43,0,1.5,41,15,0.5,34,-1,0.0023,7,11.5,39,-1,-0.0122,-1,-0.0016,-1,0.0049,18,0.5,53,4,14.5,51,-1,-0.0058,-1,-0.0162,-1,0.0025,-1,-0.0148],[4,3.5,20,6,0.5,13,2,0.5,11,-1,0.0189,-1,-0.0007,17,5.5,18,-1,-0.0077,-1,0.0136,12,1.5,50,4,14.5,38,6,0.5,36,3,0.5,34,-1,0.0019,-1,0.017,-1,-0.0056,2,0.5,48,10,-67.5,46,-1,0.0085,-1,-0.0103,-1,0.004,17,6.5,55,-1,-0.013,-1,0.0129],[17,6.5,50,8,107.5,33,4,10.5,16,1,0.5,14,-1,0.008,-1,0.0018,16,5.5,26,15,0.5,24,-1,0.0028,-1,-0.0036,8,36.5,31,-1,0.0029,-1,-0.0254,18,0.5,48,6,0.5,46,4,10.5,44,-1,-0.0004,-1,-0.0124,-1,-0.0169,-1,0.0011,4,4.5,55,-1,0.0454,-1,0.0077],[4,1.5,5,-1,0.0138,10,38.5,55,18,1.5,43,1,0.5,21,8,125.5,19,-1,0.0035,-1,-0.0093,7,8.5,26,-1,0.003,2,0.5,41,8,60.5,34,-1,0.001,4,14.5,39,-1,-0.0072,-1,-0.017,-1,0.0005,2,0.5,53,4,6.5,51,-1,0.0388,-1,0.0117,-1,-0.001,-1,-0.0137],[4,1.5,10,2,0.5,8,-1,0.0184,-1,0.0003,10,38.5,55,7,5.5,23,17,6.5,21,-1,0.0048,-1,0.0296,1,0.5,48,5,1.5,46,4,10.5,44,9,104.5,37,-1,0.012,11,9.5,42,-1,-0.0138,-1,0.007,-1,0.0003,-1,-0.0118,2,0.5,53,-1,-0.0045,-1,0.0006,-1,-0.013],[17,6.5,50,10,-28.5,18,17,5.5,16,0,1.5,14,-1,0.0027,-1,0.0094,-1,-0.0037,3,0.5,48,4,0.5,26,-1,0.0184,12,1.5,31,-1,-0.0027,4,3.5,36,-1,0.0086,11,6.5,46,10,22.5,44,-1,-0.0033,-1,-0.0296,-1,-0.0083,-1,0.0083,4,4.5,55,-1,0.0421,-1,0.0069],[4,10.5,35,6,0.5,23,4,1.5,16,2,0.5,14,-1,0.0246,-1,0.0022,7,2.5,21,-1,0.0158,-1,0.0027,8,129.5,33,17,6.5,31,-1,-0.0027,-1,0.0175,-1,-0.0165,10,12.5,45,8,24.5,43,-1,0.0097,-1,-0.002,16,3.5,50,-1,-0.02,10,20.5,55,-1,0.0043,-1,-0.0114],[17,6.5,50,10,-29.5,13,17,5.5,11,-1,0.0047,-1,-0.0036,2,0.5,48,4,14.5,46,4,0.5,24,-1,0.0205,6,0.5,39,4,7.5,32,-1,0.0035,5,1.5,37,-1,-0.0052,-1,0.0177,8,117.5,44,-1,-0.0055,-1,-0.0221,-1,-0.0128,-1,0.002,4,4.5,55,-1,0.0397,-1,0.0065],[7,3.5,5,-1,0.0086,4,0.5,10,-1,0.0212,8,131.5,45,1,0.5,28,0,1.5,26,15,0.5,24,-1,0.0054,-1,-0.0016,-1,0.0069,17,6.5,43,15,1.5,41,0,1.5,39,-1,-0.0036,-1,0.0016,-1,-0.0091,-1,0.0102,6,0.5,55,4,11.5,53,-1,-0.0006,-1,-0.0178,-1,-0.0203],[4,10.5,40,6,0.5,28,4,1.5,16,2,0.5,14,-1,0.0226,-1,0.0016,7,2.5,21,-1,0.0144,8,155.5,26,-1,0.0029,-1,-0.0138,8,135.5,38,17,6.5,36,-1,-0.0029,-1,0.0175,-1,-0.0165,10,12.5,50,8,24.5,48,-1,0.009,-1,-0.0018,16,3.5,55,-1,-0.0183,-1,-0.0044],[18,1.5,50,12,1.5,38,7,3.5,11,-1,0.0077,1,0.5,21,4,3.5,19,-1,0.0133,-1,0.0019,2,0.5,36,8,58.5,29,-1,0.0027,4,14.5,34,-1,-0.0043,-1,-0.0148,-1,0.002,4,8.5,48,7,16.5,46,-1,-0.0056,-1,0.0103,-1,-0.0137,4,4.5,55,-1,0.0354,-1,0.0074],[4,3.5,20,2,0.5,18,6,0.5,11,-1,0.0151,17,5.5,16,-1,-0.0084,-1,0.0141,-1,-0.0021,12,1.5,50,6,0.5,48,3,0.5,46,4,14.5,34,-1,0.0016,2,0.5,44,10,-67.5,42,-1,0.0077,-1,-0.0086,-1,0.0039,-1,0.0147,-1,-0.005,11,6.5,55,-1,-0.018,-1,-0.0039],[18,1.5,45,10,-28.5,13,17,5.5,11,-1,0.004,-1,-0.0034,3,0.5,43,19,0.5,41,4,10.5,24,-1,-0.0003,5,1.5,39,12,1.5,37,2,0.5,35,-1,-0.0063,-1,0.0019,-1,-0.0137,-1,0.0149,-1,-0.0152,-1,0.0078,2,0.5,55,4,6.5,53,-1,0.0388,-1,0.0097,-1,-0.003],[4,1.5,5,-1,0.0102,19,0.5,55,4,14.5,53,6,0.5,51,3,0.5,49,17,6.5,47,7,3.5,25,-1,0.0084,8,86.5,45,11,9.5,33,-1,0.0149,17,5.5,38,-1,0.0032,8,40.5,43,-1,0.0096,-1,-0.0081,-1,-0.0019,-1,0.0143,-1,0.0123,-1,-0.0042,-1,-0.0044,-1,-0.0149],[17,6.5,50,8,107.5,28,4,10.5,11,-1,0.0029,16,5.5,21,8,24.5,19,-1,0.0095,-1,-0.0012,8,36.5,26,-1,0.0023,-1,-0.0233,18,0.5,43,6,0.5,41,4,14.5,39,-1,-0.0021,-1,-0.0147,-1,-0.0136,10,8.5,48,-1,-0.0119,-1,0.0045,4,4.5,55,-1,0.0344,-1,0.0048],[4,2.5,10,17,5.5,8,-1,0.0029,-1,0.0179,8,147.5,55,7,1.5,18,-1,0.0196,1,0.5,23,-1,0.002,7,8.5,28,-1,0.0022,2,0.5,53,8,83.5,41,11,9.5,39,-1,0.0178,-1,-0.0023,5,1.5,51,17,6.5,49,-1,-0.0086,-1,0.0129,-1,-0.0282,-1,0.0004,-1,-0.0137],[4,0.5,5,-1,0.0151,19,0.5,55,7,3.5,13,-1,0.0069,1,0.5,33,4,3.5,21,-1,0.0125,9,103.5,26,-1,0.0034,15,0.5,31,-1,0.0046,-1,-0.0066,17,6.5,53,2,0.5,51,8,58.5,44,-1,0.0022,4,14.5,49,-1,-0.0043,-1,-0.0126,-1,0.0007,-1,0.0074,-1,-0.0131],[4,10.5,35,6,0.5,23,4,1.5,16,2,0.5,14,-1,0.0191,-1,-0.0001,7,1.5,21,-1,0.0189,-1,0.0023,14,13.5,33,18,0.5,31,-1,-0.0139,-1,0.0024,-1,-0.0002,10,20.5,55,0,1.5,53,0,0.5,46,-1,0.0,1,0.5,51,-1,-0.0008,-1,-0.0091,-1,0.002,-1,-0.0107],[18,1.5,45,12,1.5,33,6,0.5,26,16,5.5,24,3,0.5,22,4,7.5,20,-1,0.0046,-1,-0.0001,-1,0.0124,-1,-0.0087,10,16.5,31,-1,-0.0022,-1,-0.0148,4,3.5,38,-1,0.0089,11,6.5,43,-1,-0.0174,-1,-0.0042,2,0.5,55,4,6.5,53,-1,0.035,-1,0.0082,-1,-0.0039],[4,14.5,45,6,0.5,38,17,6.5,31,3,0.5,29,4,0.5,17,-1,0.0182,10,-34.5,27,8,65.5,25,-1,0.0018,-1,0.0105,-1,-0.0007,-1,0.0112,2,0.5,36,-1,0.0195,-1,-0.0022,8,135.5,43,-1,-0.0023,-1,-0.0149,11,8.5,50,-1,-0.0136,2,0.5,55,-1,-0.0052,-1,0.0038],[4,0.5,5,-1,0.0135,19,0.5,45,7,3.5,13,-1,0.0062,1,0.5,43,4,3.5,21,-1,0.0115,9,103.5,31,4,10.5,29,-1,0.0083,-1,0.0013,15,0.5,36,-1,0.0042,0,1.5,41,-1,-0.0108,-1,0.0019,-1,-0.002,5,0.5,50,-1,-0.0019,14,11.5,55,-1,-0.0309,-1,-0.0047],[4,14.5,55,18,1.5,43,6,0.5,36,3,0.5,34,4,1.5,17,-1,0.0114,12,1.5,27,16,5.5,25,-1,0.0016,-1,-0.0077,4,3.5,32,-1,0.0157,-1,-0.0071,-1,0.0105,8,118.5,41,-1,-0.0019,-1,-0.011,2,0.5,53,4,6.5,51,-1,0.0329,-1,0.0104,-1,-0.0035,-1,-0.0039],[4,10.5,35,6,0.5,23,4,1.5,16,2,0.5,14,-1,0.0166,-1,-0.0016,7,1.5,21,-1,0.0174,-1,0.0019,14,13.5,33,18,0.5,31,-1,-0.0121,-1,0.0028,-1,0.0001,8,132.5,50,8,24.5,43,-1,0.0077,16,5.5,48,-1,-0.0012,-1,-0.009,0,1.5,55,-1,-0.007,-1,-0.0256],[17,6.5,50,10,-28.5,28,0,1.5,26,15,0.5,24,16,5.5,17,-1,0.0035,8,43.5,22,-1,0.0064,-1,-0.0107,-1,-0.0051,-1,0.0059,2,0.5,48,11,12.5,46,19,0.5,44,4,0.5,42,-1,0.0161,-1,-0.0017,-1,-0.0157,-1,-0.0092,-1,0.0019,4,4.5,55,-1,0.0299,-1,0.0036],[4,14.5,40,18,1.5,28,6,0.5,26,3,0.5,24,4,6.5,17,-1,0.0038,12,1.5,22,-1,0.0005,-1,-0.0075,-1,0.0098,-1,-0.0035,2,0.5,38,4,6.5,36,-1,0.0304,-1,0.0099,-1,-0.0036,8,113.5,55,2,0.5,53,10,-67.5,51,-1,0.0064,-1,-0.0062,-1,0.0041,-1,-0.0118],[4,0.5,5,-1,0.0119,19,0.5,50,9,130.5,48,7,1.5,16,-1,0.0159,9,126.5,46,1,0.5,34,11,6.5,32,12,0.5,30,-1,0.0137,-1,-0.0165,-1,0.0025,7,8.5,39,-1,0.0023,8,19.5,44,-1,0.0113,-1,-0.003,-1,-0.0143,-1,0.0093,7,16.5,55,-1,-0.0189,-1,-0.0009],[17,6.5,50,10,-28.5,33,17,5.5,16,0,1.5,14,-1,0.0013,-1,0.007,8,39.5,21,-1,0.0062,8,65.5,31,2,0.5,29,-1,-0.0151,-1,0.0009,-1,0.0008,2,0.5,48,11,12.5,46,19,0.5,44,-1,-0.0012,-1,-0.0144,-1,-0.0087,-1,0.0018,4,4.5,55,-1,0.0278,-1,0.0032],[4,14.5,45,6,0.5,43,17,6.5,36,3,0.5,34,4,5.5,22,2,0.5,20,-1,0.0061,-1,-0.0032,12,1.5,32,16,5.5,30,-1,0.001,-1,-0.0081,-1,-0.0059,-1,0.0091,2,0.5,41,-1,0.0164,-1,-0.0024,-1,-0.003,11,8.5,50,-1,-0.0119,2,0.5,55,-1,-0.0044,-1,0.0035],[4,0.5,5,-1,0.0112,6,0.5,50,4,14.5,43,17,6.5,36,3,0.5,34,10,-34.5,27,8,65.5,25,-1,0.0013,-1,0.0094,16,5.5,32,-1,-0.0002,-1,-0.0143,-1,0.0094,2,0.5,41,-1,0.0148,-1,-0.0025,8,26.5,48,-1,0.0094,-1,-0.0039,8,129.5,55,-1,-0.0023,-1,-0.0123],[4,10.5,40,8,158.5,38,17,6.5,21,6,0.5,19,16,5.5,17,-1,0.0027,-1,-0.0063,-1,-0.0021,2,0.5,36,4,4.5,29,-1,0.0425,8,104.5,34,-1,-0.0076,-1,0.0229,-1,-0.0077,-1,-0.0119,8,132.5,45,-1,-0.001,0,1.5,55,1,0.5,53,-1,0.0045,-1,-0.0136,-1,-0.0235],[4,0.5,5,-1,0.0106,9,130.5,55,7,1.5,13,-1,0.015,9,126.5,53,8,148.5,51,1,0.5,44,9,103.5,37,4,10.5,35,2,0.5,33,-1,0.0134,-1,0.0006,-1,0.0015,15,0.5,42,-1,0.0046,-1,-0.0051,7,8.5,49,-1,0.002,-1,-0.0025,-1,-0.0089,-1,-0.0141,-1,0.0084],[4,14.5,55,6,0.5,53,17,6.5,51,3,0.5,44,10,-34.5,32,8,65.5,30,11,12.5,23,-1,0.0086,15,0.5,28,-1,0.0019,-1,-0.0063,-1,0.009,16,5.5,42,4,7.5,40,-1,0.0026,-1,-0.0015,-1,-0.0131,4,6.5,49,-1,0.001,-1,0.0146,-1,0.0095,-1,-0.0027,-1,-0.003],[4,1.5,15,2,0.5,13,5,1.5,11,-1,0.0212,-1,0.0039,-1,-0.0034,8,158.5,50,7,1.5,23,-1,0.0128,9,130.5,48,9,126.5,46,1,0.5,44,11,6.5,42,12,0.5,40,-1,0.0111,-1,-0.0149,-1,0.0021,-1,-0.0014,-1,-0.0135,-1,0.0091,5,0.5,55,-1,0.0002,-1,-0.0262],[17,6.5,50,8,93.5,33,18,0.5,16,11,8.5,14,-1,0.0155,-1,0.0017,8,39.5,21,-1,0.0069,2,0.5,31,4,9.5,29,-1,-0.0016,-1,-0.0151,-1,0.0016,18,0.5,38,-1,-0.0036,9,102.5,48,1,0.5,46,-1,0.0166,-1,0.0024,-1,-0.0102,4,4.5,55,-1,0.0247,-1,0.0024],[4,14.5,45,6,0.5,43,17,6.5,36,3,0.5,29,16,5.5,27,10,-17.5,20,-1,0.0026,9,103.5,25,-1,0.0005,-1,-0.008,-1,-0.006,4,6.5,34,-1,0.0009,-1,0.0139,2,0.5,41,-1,0.0139,-1,-0.0026,-1,-0.0025,11,8.5,50,-1,-0.0106,0,1.5,55,-1,-0.0041,-1,0.0032],[4,0.5,5,-1,0.0097,8,158.5,55,7,3.5,13,-1,0.0046,1,0.5,53,9,103.5,26,4,10.5,24,-1,0.0072,-1,0.0013,15,0.5,31,-1,0.0037,0,1.5,46,9,111.5,39,-1,-0.0162,8,122.5,44,-1,-0.0076,-1,0.0126,8,120.5,51,-1,0.0063,-1,-0.0166,-1,-0.0016,-1,-0.0117],[4,2.5,10,17,5.5,8,-1,0.0003,-1,0.0147,7,1.5,15,-1,0.0145,8,158.5,55,9,130.5,53,9,126.5,51,15,1.5,49,0,1.5,47,13,0.5,45,8,103.5,38,-1,-0.0011,18,0.5,43,-1,-0.011,-1,0.004,-1,0.0066,-1,0.0027,-1,-0.0035,-1,-0.0139,-1,0.0088,-1,-0.0135],[4,10.5,15,6,0.5,8,-1,0.002,8,53.5,13,-1,0.0068,-1,-0.0027,10,12.5,35,16,5.5,23,-1,0.0001,8,36.5,28,-1,0.0037,17,6.5,33,-1,-0.0195,-1,-0.0018,16,3.5,50,10,18.5,43,-1,-0.0259,11,6.5,48,-1,-0.0164,-1,-0.0013,10,20.5,55,-1,0.0064,-1,-0.0061],[4,0.5,10,2,0.5,8,-1,0.0147,-1,-0.0058,6,0.5,30,4,14.5,18,-1,0.0011,8,26.5,23,-1,0.009,2,0.5,28,-1,-0.0051,-1,0.0019,8,116.5,55,8,111.5,53,15,0.5,41,-1,0.001,0,1.5,51,7,7.5,49,-1,0.0028,-1,-0.0146,-1,0.0015,-1,0.0149,-1,-0.0084],[17,6.5,45,16,5.5,43,10,-28.5,31,0,1.5,29,15,0.5,17,-1,0.0027,2,0.5,27,8,65.5,25,-1,-0.0081,-1,0.0036,-1,-0.0118,-1,0.0057,3,0.5,41,11,12.5,39,-1,-0.0008,-1,-0.0055,-1,0.0066,-1,-0.0055,2,0.5,55,4,4.5,53,-1,0.0386,-1,0.0053,-1,-0.0062],[17,6.5,35,16,5.5,33,8,92.5,26,0,1.5,24,11,11.5,17,-1,0.004,15,0.5,22,-1,0.0012,-1,-0.0053,-1,0.0047,18,0.5,31,-1,-0.0031,-1,0.0039,-1,-0.0052,2,0.5,55,4,4.5,43,-1,0.0369,8,106.5,53,7,11.5,51,-1,-0.0149,-1,0.0095,-1,0.0169,-1,-0.0059],[4,0.5,10,5,1.5,8,-1,0.0199,-1,0.0015,6,0.5,40,4,14.5,18,-1,0.001,11,8.5,23,-1,-0.0102,2,0.5,38,16,5.5,36,10,-67.5,34,-1,0.0095,-1,-0.0036,-1,-0.0169,-1,0.0042,8,116.5,55,8,111.5,53,15,0.5,51,-1,0.0009,-1,-0.0055,-1,0.0141,-1,-0.008],[17,6.5,45,3,0.5,43,10,-28.5,31,17,5.5,19,2,0.5,17,-1,0.0037,-1,-0.0029,8,39.5,24,-1,0.0057,8,65.5,29,-1,-0.0102,-1,0.0009,11,11.5,41,8,85.5,39,-1,0.0079,-1,-0.0015,-1,-0.0044,-1,0.0043,2,0.5,55,4,4.5,53,-1,0.0352,-1,0.0049,-1,-0.0056],[4,10.5,25,6,1.5,23,17,6.5,11,-1,0.001,2,0.5,21,4,6.5,19,-1,0.0262,-1,0.0033,-1,-0.0072,-1,-0.0066,8,132.5,45,16,5.5,33,-1,-0.0003,8,36.5,38,-1,0.0038,17,6.5,43,-1,-0.0165,-1,-0.0011,0,1.5,55,14,9.5,53,-1,-0.017,-1,0.0022,-1,-0.0209],[1,0.5,50,8,147.5,48,4,3.5,16,2,0.5,14,-1,0.0141,-1,-0.0051,9,101.5,36,4,10.5,34,2,0.5,27,-1,0.0136,15,0.5,32,-1,0.014,-1,-0.0041,-1,0.0017,17,5.5,46,10,-17.5,44,-1,0.0026,-1,-0.0058,-1,-0.0082,-1,-0.0121,7,3.5,55,-1,0.0059,-1,-0.0014],[18,1.5,45,12,1.5,33,0,1.5,31,13,0.5,29,16,3.5,22,8,126.5,20,-1,0.0012,-1,0.0274,10,3.5,27,-1,-0.0013,-1,-0.0097,-1,0.0059,-1,0.0023,4,8.5,43,5,0.5,41,-1,0.0112,-1,-0.0034,-1,-0.0081,7,5.5,50,-1,0.0204,15,0.5,55,-1,0.0144,-1,-0.0004],[4,0.5,15,2,0.5,13,7,5.5,11,-1,0.0041,-1,0.025,-1,-0.006,6,0.5,50,4,14.5,23,-1,0.001,2,0.5,38,10,-73.5,31,-1,0.0079,16,5.5,36,-1,-0.0039,-1,-0.0194,16,3.5,43,-1,-0.0082,11,12.5,48,-1,0.0136,-1,-0.0009,8,129.5,55,-1,-0.0016,-1,-0.0096],[8,158.5,50,18,1.5,48,3,0.5,46,4,0.5,19,5,1.5,17,-1,0.0227,-1,-0.0001,5,2.5,44,6,0.5,42,16,5.5,40,12,1.5,33,-1,0.0007,0,1.5,38,-1,-0.0008,-1,-0.0113,-1,-0.0074,-1,-0.0046,-1,0.0072,-1,0.0042,-1,0.0054,4,6.5,55,-1,0.0013,-1,-0.019],[1,0.5,45,8,147.5,43,4,3.5,16,2,0.5,14,-1,0.0132,-1,-0.005,9,101.5,36,4,10.5,34,2,0.5,27,-1,0.0129,15,0.5,32,-1,0.0133,-1,-0.004,-1,0.0017,17,5.5,41,-1,0.0,-1,-0.0078,-1,-0.0113,7,3.5,55,14,12.5,53,-1,0.0159,-1,0.0023,-1,-0.0013],[9,130.5,55,9,126.5,53,7,1.5,11,-1,0.0112,1,0.5,51,11,6.5,29,12,0.5,22,-1,0.0121,0,0.5,27,-1,0.0034,-1,-0.0202,13,0.5,39,14,11.5,37,-1,-0.0203,-1,0.0016,4,10.5,44,-1,0.0146,4,12.5,49,-1,-0.0105,-1,0.0082,-1,-0.0009,-1,-0.0106,-1,0.0059],[4,14.5,30,18,1.5,13,6,0.5,11,-1,0.0008,-1,-0.0021,2,0.5,28,8,107.5,26,11,10.5,24,-1,-0.0085,-1,0.0106,-1,0.0219,-1,-0.003,2,0.5,45,10,-49.5,43,18,0.5,41,-1,0.0057,-1,-0.0099,-1,-0.0054,16,3.5,50,-1,-0.0082,11,12.5,55,-1,0.0119,-1,-0.0007],[0,1.5,40,13,0.5,28,16,3.5,16,8,126.5,14,-1,0.0001,-1,0.0208,15,0.5,26,10,-1.5,24,-1,0.0013,-1,-0.0144,-1,-0.0043,16,3.5,38,4,6.5,36,-1,0.0061,-1,-0.0078,-1,0.0064,8,127.5,45,-1,0.0026,1,0.5,50,-1,-0.0204,7,6.5,55,-1,0.015,-1,-0.0102],[8,158.5,50,4,10.5,8,-1,0.001,11,5.5,13,-1,-0.013,6,0.5,43,8,24.5,21,-1,0.0069,3,0.5,41,17,6.5,39,16,5.5,32,-1,-0.0009,10,-56.5,37,-1,0.0024,-1,-0.0157,-1,0.0063,-1,0.0098,18,0.5,48,-1,-0.001,-1,-0.0196,5,0.5,55,-1,0.0027,-1,-0.0176],[9,130.5,55,9,125.5,48,7,1.5,11,-1,0.0109,1,0.5,46,9,101.5,19,-1,0.0029,4,3.5,24,-1,0.0102,8,127.5,44,0,1.5,42,17,5.5,40,15,0.5,38,-1,0.004,-1,-0.0062,-1,-0.0122,-1,0.0051,-1,-0.0177,-1,-0.0009,11,9.5,53,-1,-0.0212,-1,-0.0034,-1,0.0056],[4,14.5,55,18,1.5,43,12,0.5,21,16,3.5,19,10,8.5,17,-1,0.0022,-1,0.0358,-1,0.0003,13,0.5,26,-1,-0.0056,16,3.5,41,10,9.5,34,-1,0.0069,4,6.5,39,-1,0.0024,-1,-0.0115,-1,0.0035,2,0.5,53,10,1.5,51,-1,0.0036,-1,0.0199,-1,-0.0029,-1,-0.0021],[8,158.5,50,4,10.5,8,-1,0.001,11,5.5,13,-1,-0.0122,6,0.5,28,8,24.5,21,-1,0.0065,3,0.5,26,-1,-0.0008,-1,0.0093,18,0.5,48,10,8.5,46,8,82.5,44,7,10.5,42,-1,0.0041,-1,-0.0117,-1,0.0143,-1,-0.0117,-1,-0.0187,5,0.5,55,-1,0.0026,-1,-0.0167],[0,1.5,35,13,0.5,23,16,3.5,21,8,126.5,19,8,97.5,17,-1,0.0047,-1,-0.0089,-1,0.0197,-1,-0.0018,16,3.5,28,-1,-0.003,4,4.5,33,-1,-0.0046,-1,0.0088,8,127.5,40,-1,0.0024,1,0.5,45,-1,-0.019,7,6.5,50,-1,0.0144,8,135.5,55,-1,-0.0199,-1,0.0002],[1,0.5,45,9,101.5,8,-1,0.0028,4,3.5,13,-1,0.0077,8,127.5,38,0,1.5,36,15,0.5,29,9,105.5,27,-1,-0.0118,-1,0.0045,14,11.5,34,-1,0.0092,-1,-0.0104,-1,0.0036,0,0.5,43,-1,-0.0001,-1,-0.0241,7,7.5,50,-1,0.0021,2,0.5,55,-1,-0.0028,-1,0.0011],[6,0.5,55,4,14.5,8,-1,0.0009,11,8.5,13,-1,-0.0086,2,0.5,53,16,5.5,51,15,0.5,24,-1,0.0028,8,56.5,29,-1,-0.0165,10,-37.5,34,-1,0.015,8,102.5,49,16,3.5,42,-1,0.0017,10,-28.5,47,-1,0.0008,-1,-0.0148,-1,0.0031,-1,-0.015,-1,0.0039,-1,-0.002],[17,6.5,30,3,0.5,23,10,-29.5,11,-1,0.0009,11,11.5,21,8,92.5,19,-1,0.0051,-1,-0.0015,-1,-0.0038,4,12.5,28,-1,0.0022,-1,0.0158,2,0.5,50,4,4.5,38,-1,0.0309,8,106.5,48,7,11.5,46,-1,-0.0146,-1,0.0084,-1,0.0141,4,8.5,55,-1,-0.0147,-1,0.0021],[4,0.5,15,2,0.5,13,7,5.5,11,-1,0.0028,-1,0.023,-1,-0.0064,6,0.5,20,-1,0.0003,8,116.5,55,8,111.5,53,15,0.5,31,-1,0.0011,8,60.5,36,-1,-0.0203,0,1.5,46,7,7.5,44,-1,0.0046,-1,-0.0108,10,-3.5,51,-1,0.0091,-1,-0.0088,-1,0.0136,-1,-0.0068],[8,158.5,50,17,6.5,33,16,5.5,21,3,0.5,19,10,-28.5,17,-1,0.0013,-1,-0.001,-1,0.0043,8,44.5,26,-1,0.0041,4,9.5,31,-1,-0.0026,-1,-0.0163,4,4.5,38,-1,0.0181,8,107.5,48,7,11.5,46,-1,-0.0121,-1,0.0047,-1,0.0103,4,6.5,55,-1,0.0022,-1,-0.0169],[4,14.5,55,6,0.5,53,11,12.5,41,8,89.5,29,16,5.5,27,11,8.5,25,7,8.5,23,-1,0.0028,-1,0.0293,-1,0.0041,-1,-0.0097,17,5.5,34,-1,-0.0007,11,10.5,39,-1,0.0022,-1,0.0149,8,84.5,46,-1,0.0003,2,0.5,51,-1,-0.0121,-1,0.0068,-1,-0.0017,-1,-0.0019],[9,130.5,55,9,126.5,53,7,1.5,11,-1,0.0098,1,0.5,51,9,101.5,29,4,10.5,27,2,0.5,25,-1,0.0121,-1,-0.001,-1,0.0014,4,3.5,34,-1,0.009,10,23.5,49,0,1.5,47,17,5.5,45,-1,-0.0011,-1,-0.0111,-1,0.0031,-1,-0.0191,-1,-0.0008,-1,-0.0098,-1,0.005],[4,0.5,10,5,1.5,8,-1,0.0163,-1,-0.0001,8,158.5,50,3,0.5,48,5,2.5,46,6,0.5,44,17,6.5,42,16,5.5,30,-1,0.0002,2,0.5,40,8,43.5,38,-1,0.0012,-1,-0.0154,-1,0.004,-1,0.0051,-1,-0.0036,-1,0.0078,-1,0.0031,5,0.5,55,-1,0.0021,-1,-0.0165],[4,14.5,25,18,1.5,8,-1,0.0002,7,5.5,13,-1,0.0182,15,0.5,18,-1,0.014,4,8.5,23,-1,-0.0086,-1,0.0056,2,0.5,50,16,5.5,48,10,-47.5,41,15,0.5,39,-1,0.0074,-1,-0.0076,1,0.5,46,-1,-0.0008,-1,-0.0072,-1,-0.0135,15,1.5,55,-1,0.0039,-1,-0.0093],[0,1.5,40,13,0.5,28,16,3.5,21,8,126.5,19,8,97.5,17,-1,0.0045,-1,-0.0082,-1,0.0191,15,0.5,26,-1,0.0001,-1,-0.0038,16,3.5,33,-1,-0.0026,4,5.5,38,-1,-0.0029,-1,0.0091,8,127.5,45,-1,0.0021,1,0.5,50,-1,-0.0176,7,6.5,55,-1,0.0137,-1,-0.0088],[9,130.5,55,9,125.5,48,7,1.5,11,-1,0.0095,1,0.5,46,11,4.5,19,-1,-0.0126,9,103.5,24,-1,0.0025,15,0.5,34,8,58.5,32,-1,-0.003,-1,0.0071,4,6.5,39,-1,0.0024,16,4.5,44,-1,-0.0038,-1,-0.0162,-1,-0.0008,11,9.5,53,-1,-0.0198,-1,-0.0031,-1,0.0047],[4,14.5,5,-1,0.0004,8,113.5,50,0,1.5,48,0,0.5,41,10,-67.5,19,-1,0.0138,16,3.5,24,-1,0.0107,2,0.5,39,10,-34.5,32,-1,-0.0002,17,5.5,37,-1,-0.0186,-1,0.004,-1,0.0033,12,0.5,46,-1,-0.0069,-1,0.0058,-1,0.0033,17,5.5,55,-1,-0.0108,-1,0.0059],[6,1.5,45,4,3.5,23,2,0.5,16,18,0.5,14,-1,0.0035,-1,0.0156,5,1.5,21,-1,-0.0107,-1,0.002,12,1.5,28,-1,0.0001,11,6.5,33,-1,-0.0096,10,18.5,38,-1,-0.0061,7,7.5,43,-1,0.0245,-1,0.0004,10,-22.5,50,-1,0.0039,7,7.5,55,-1,-0.0009,-1,-0.0183],[17,6.5,25,16,5.5,13,3,0.5,11,-1,-0.0002,-1,0.0037,8,44.5,18,-1,0.0039,4,9.5,23,-1,-0.0024,-1,-0.0149,2,0.5,50,4,4.5,33,-1,0.0281,8,106.5,48,11,10.5,41,-1,-0.0169,10,-38.5,46,-1,-0.0054,-1,0.015,-1,0.0128,4,8.5,55,-1,-0.0143,-1,0.0015],[6,0.5,55,11,12.5,43,10,-36.5,11,-1,0.0059,0,0.5,21,14,7.5,19,-1,0.0171,-1,0.002,4,8.5,41,7,8.5,29,-1,-0.0013,16,3.5,39,0,1.5,37,-1,0.0227,-1,0.0017,-1,0.0032,-1,-0.0026,0,1.5,53,8,81.5,51,-1,-0.0011,-1,-0.0077,-1,0.0024,-1,-0.0017]]},"gizli":{"b":-0.5623,"t":[[4,3.5,10,17,6.5,8,-1,0.0764,-1,0.1556,8,129.5,30,4,10.5,23,18,1.5,21,-1,0.0008,-1,0.0326,0,0.5,28,-1,0.0054,-1,-0.02,2,0.5,35,-1,-0.0753,-1,-0.0202],[4,3.5,10,17,6.5,8,-1,0.0727,-1,0.1489,8,129.5,35,2,0.5,33,4,10.5,26,17,6.5,24,-1,-0.0043,-1,0.0323,17,6.5,31,-1,-0.0116,-1,-0.0499,-1,0.0096,-1,-0.057],[4,3.5,10,17,6.5,8,-1,0.0692,-1,0.1426,8,129.5,30,2,0.5,28,4,10.5,21,-1,0.002,17,6.5,26,-1,-0.011,-1,-0.0475,-1,0.0092,18,1.5,35,-1,-0.0653,-1,-0.0046],[4,3.5,10,17,6.5,8,-1,0.0659,-1,0.1365,8,129.5,35,2,0.5,33,4,10.5,26,17,6.5,24,-1,-0.0041,-1,0.0307,17,6.5,31,-1,-0.0105,-1,-0.0453,-1,0.0087,-1,-0.0516],[4,3.5,10,17,6.5,8,-1,0.0627,-1,0.1307,8,127.5,25,4,10.5,18,-1,0.0055,0,0.5,23,-1,0.0068,-1,-0.0173,2,0.5,35,18,1.5,33,-1,-0.0721,-1,-0.0048,-1,-0.0102],[4,3.5,10,17,6.5,8,-1,0.0597,-1,0.1251,8,129.5,35,2,0.5,33,4,10.5,26,17,6.5,24,-1,-0.0041,-1,0.029,17,6.5,31,-1,-0.0095,-1,-0.0426,-1,0.0084,-1,-0.0469],[4,3.5,10,17,6.5,8,-1,0.0569,-1,0.1197,8,127.5,25,2,0.5,23,4,10.5,21,-1,0.002,-1,-0.0145,-1,0.0081,2,0.5,35,18,1.5,33,-1,-0.0667,-1,-0.003,-1,-0.008],[4,3.5,10,17,6.5,8,-1,0.0541,-1,0.1146,8,129.5,30,2,0.5,28,4,10.5,21,-1,0.0015,17,6.5,26,-1,-0.0082,-1,-0.0399,-1,0.0076,2,0.5,35,-1,-0.0561,-1,-0.0091],[4,3.5,10,17,6.5,8,-1,0.0515,-1,0.1097,8,127.5,25,2,0.5,23,4,10.5,21,-1,0.0018,-1,-0.0131,-1,0.0073,18,1.5,35,2,0.5,33,-1,-0.0611,-1,-0.0129,-1,0.0036],[4,3.5,10,17,6.5,8,-1,0.049,-1,0.105,10,38.5,35,2,0.5,33,4,10.5,31,18,1.5,29,12,0.5,27,-1,0.0058,-1,-0.0256,-1,0.0317,-1,-0.0149,-1,0.0065,-1,-0.0565],[4,3.5,10,17,6.5,8,-1,0.0467,-1,0.1006,8,127.5,30,0,0.5,18,-1,0.0076,4,10.5,28,17,6.5,26,-1,-0.0043,-1,0.0373,-1,-0.0145,18,1.5,35,-1,-0.0444,-1,0.0041],[4,3.5,10,17,6.5,8,-1,0.0444,-1,0.0963,10,38.5,35,2,0.5,33,10,-17.5,26,16,5.5,24,-1,0.0053,-1,-0.0316,18,1.5,31,-1,-0.0176,-1,0.0051,-1,0.0063,-1,-0.0523],[4,3.5,10,17,6.5,8,-1,0.0423,-1,0.0922,10,38.5,35,16,4.5,23,12,1.5,21,-1,-0.0033,-1,-0.0272,4,10.5,28,-1,0.0097,17,6.5,33,-1,0.0015,-1,-0.0286,-1,-0.0498],[4,3.5,5,-1,0.0519,8,127.5,30,0,0.5,18,8,113.5,16,-1,0.0116,-1,-0.0174,4,10.5,28,17,6.5,26,-1,-0.0041,-1,0.0351,-1,-0.0134,2,0.5,35,-1,-0.0429,-1,-0.0026],[4,3.5,10,17,6.5,8,-1,0.0378,-1,0.086,10,38.5,30,2,0.5,28,10,-17.5,26,16,5.5,24,-1,0.0051,-1,-0.0296,-1,-0.0124,-1,0.0062,2,0.5,35,-1,-0.0619,-1,-0.0068],[4,3.5,10,2,0.5,8,-1,0.0597,-1,0.0191,10,38.5,35,0,0.5,23,10,12.5,21,-1,0.011,-1,-0.0152,4,10.5,33,17,6.5,31,-1,-0.0052,-1,0.0352,-1,-0.0143,-1,-0.044],[4,2.5,5,-1,0.0566,10,47.5,35,4,6.5,23,18,1.5,21,10,-6.5,19,-1,0.0189,-1,-0.008,-1,0.04,0,0.5,28,-1,0.0052,8,127.5,33,-1,-0.0079,-1,-0.0353,-1,-0.0538],[4,3.5,10,17,6.5,8,-1,0.032,-1,0.0783,8,129.5,25,2,0.5,23,5,1.5,21,-1,-0.0067,-1,0.0129,-1,0.0064,18,1.5,35,2,0.5,33,-1,-0.0475,-1,-0.0071,-1,0.0083],[4,2.5,5,-1,0.052,10,47.5,35,4,6.5,23,18,1.5,21,12,0.5,19,-1,0.015,-1,-0.0103,-1,0.0373,0,0.5,28,-1,0.0052,0,1.5,33,-1,-0.0161,-1,-0.0017,-1,-0.0504],[4,2.5,5,-1,0.0495,10,47.5,35,4,6.5,23,18,1.5,21,10,-6.5,19,-1,0.0171,-1,-0.0074,-1,0.0356,0,0.5,28,-1,0.0049,0,1.5,33,-1,-0.0153,-1,-0.0016,-1,-0.0482],[4,3.5,10,2,0.5,8,-1,0.0496,-1,0.0118,8,127.5,20,2,0.5,18,-1,-0.0041,-1,0.0063,18,1.5,35,2,0.5,33,12,1.5,31,-1,-0.0209,-1,-0.0599,-1,-0.0042,-1,0.009],[4,2.5,5,-1,0.0454,10,38.5,35,4,10.5,28,18,1.5,21,15,1.5,19,-1,0.0044,-1,-0.0157,0,0.5,26,-1,-0.0032,-1,0.0361,0,0.5,33,-1,0.0056,-1,-0.012,-1,-0.0342],[4,3.5,10,17,6.5,8,-1,0.0242,-1,0.0682,8,127.5,20,2,0.5,18,-1,-0.0039,-1,0.006,18,1.5,35,2,0.5,33,12,1.5,31,-1,-0.0194,-1,-0.0563,-1,-0.0033,-1,0.0089],[4,2.5,5,-1,0.0417,10,47.5,35,14,6.5,13,-1,-0.0396,4,8.5,18,-1,0.0063,2,0.5,33,10,12.5,31,16,5.5,29,-1,-0.0013,-1,-0.0349,-1,-0.0283,-1,0.0053,-1,-0.0429],[4,2.5,10,2,0.5,8,-1,0.0524,-1,0.0085,10,47.5,35,14,6.5,18,-1,-0.0379,4,6.5,28,18,1.5,26,-1,0.0039,-1,0.031,0,0.5,33,-1,0.0051,-1,-0.0069,-1,-0.041],[4,3.5,10,17,6.5,8,-1,0.0204,-1,0.0628,8,127.5,25,0,0.5,18,-1,0.0058,0,1.5,23,-1,-0.0097,-1,0.0034,18,1.5,35,2,0.5,33,-1,-0.0366,-1,-0.0024,-1,0.0092],[4,2.5,5,-1,0.0366,8,150.5,35,16,4.5,18,12,1.5,16,-1,-0.0016,-1,-0.0189,4,10.5,23,-1,0.0084,17,6.5,28,-1,0.003,2,0.5,33,-1,-0.0341,-1,-0.0005,-1,-0.0411],[4,2.5,5,-1,0.0349,8,150.5,35,14,6.5,13,-1,-0.0347,4,8.5,18,-1,0.0057,2,0.5,33,10,12.5,31,16,5.5,29,-1,-0.001,-1,-0.0318,-1,-0.0267,-1,0.0051,-1,-0.0393],[4,3.5,10,17,6.5,8,-1,0.0172,-1,0.0582,10,38.5,35,16,4.5,23,12,1.5,21,-1,-0.0014,-1,-0.0196,12,1.5,33,17,6.5,31,-1,0.0036,-1,-0.0111,-1,0.0284,-1,-0.0279],[4,2.5,10,2,0.5,8,-1,0.0443,-1,0.0028,8,150.5,35,14,6.5,18,-1,-0.0329,4,10.5,28,18,1.5,26,-1,0.0004,-1,0.0219,0,0.5,33,-1,0.0056,-1,-0.0097,-1,-0.0365],[4,3.5,5,-1,0.0244,10,12.5,25,0,0.5,18,16,5.5,16,-1,0.0123,-1,-0.0213,0,1.5,23,-1,-0.0096,-1,0.0038,17,6.5,35,2,0.5,33,-1,-0.0283,-1,-0.0015,-1,0.0203],[4,2.5,10,2,0.5,8,-1,0.0411,-1,0.0017,10,47.5,35,14,6.5,18,-1,-0.0322,4,6.5,23,-1,0.0077,2,0.5,33,10,12.5,31,-1,-0.0031,-1,-0.0187,-1,0.0051,-1,-0.0329],[4,2.5,10,2,0.5,8,-1,0.0392,-1,0.0016,8,139.5,35,4,10.5,23,18,1.5,21,-1,-0.0,-1,0.0213,17,6.5,33,8,73.5,31,-1,0.0111,-1,-0.0071,-1,-0.0199,-1,-0.0228],[4,3.5,10,17,6.5,8,-1,0.0124,-1,0.0518,2,0.5,35,8,122.5,28,10,-26.5,26,17,6.5,24,-1,0.0096,-1,-0.0231,-1,-0.0058,7,5.5,33,-1,0.0128,-1,-0.0298,-1,0.005],[4,2.5,10,2,0.5,8,-1,0.0365,-1,0.0007,8,150.5,35,14,6.5,18,-1,-0.0296,4,8.5,23,-1,0.005,0,0.5,33,8,107.5,31,-1,0.0097,-1,-0.0118,-1,-0.0067,-1,-0.0317],[4,2.5,5,-1,0.0246,16,4.5,15,12,1.5,13,-1,-0.0014,-1,-0.0179,4,10.5,30,18,1.5,23,-1,0.0024,0,0.5,28,-1,-0.0087,-1,0.0307,17,6.5,35,-1,0.003,-1,-0.0202],[4,3.5,10,17,6.5,8,-1,0.0103,-1,0.048,2,0.5,35,10,38.5,33,10,-17.5,31,17,6.5,24,-1,0.0063,4,10.5,29,-1,0.0136,-1,-0.0311,-1,-0.0077,-1,-0.0341,-1,0.0048],[4,2.5,10,2,0.5,8,-1,0.0328,-1,-0.001,8,150.5,35,14,6.5,18,-1,-0.0278,4,10.5,33,18,1.5,26,-1,0.0003,0,0.5,31,-1,-0.0085,-1,0.0285,-1,-0.0036,-1,-0.0291],[4,2.5,10,2,0.5,8,-1,0.0313,-1,-0.001,16,4.5,25,8,105.5,23,11,15.5,21,-1,0.0028,-1,-0.0302,-1,-0.0147,12,1.5,35,17,6.5,33,-1,0.0027,-1,-0.0072,-1,0.0196],[4,3.5,10,17,6.5,8,-1,0.0085,-1,0.0446,2,0.5,35,8,122.5,28,10,-26.5,26,17,6.5,24,-1,0.0087,-1,-0.0205,-1,-0.005,7,5.5,33,-1,0.0135,-1,-0.0263,-1,0.0047],[4,2.5,10,2,0.5,8,-1,0.0292,-1,-0.0016,10,47.5,35,14,6.5,18,-1,-0.0272,4,6.5,23,-1,0.0066,0,0.5,28,-1,0.005,0,1.5,33,-1,-0.0102,-1,0.0011,-1,-0.0256],[4,2.5,10,2,0.5,8,-1,0.0278,-1,-0.0015,8,150.5,35,14,6.5,18,-1,-0.0251,4,10.5,33,18,1.5,26,-1,0.0003,0,0.5,31,-1,-0.0081,-1,0.0272,-1,-0.0032,-1,-0.0261],[4,3.5,10,17,6.5,8,-1,0.0068,-1,0.0413,0,0.5,15,-1,0.0045,8,140.5,35,0,1.5,23,-1,-0.0081,10,-14.5,28,-1,0.011,18,1.5,33,-1,-0.009,-1,0.0174,-1,-0.0303],[4,2.5,5,-1,0.0175,16,4.5,25,12,1.5,18,11,15.5,16,-1,0.0013,-1,-0.0291,2,0.5,23,-1,-0.0213,-1,-0.0004,12,1.5,35,17,6.5,33,-1,0.0026,-1,-0.007,-1,0.0185],[4,3.5,10,17,6.5,8,-1,0.0059,-1,0.0391,2,0.5,35,8,122.5,28,16,5.5,21,-1,-0.0003,4,9.5,26,-1,0.0133,-1,-0.0284,7,5.5,33,-1,0.0135,-1,-0.0239,-1,0.0045],[4,2.5,5,-1,0.0162,0,0.5,20,8,107.5,18,17,6.5,16,-1,0.013,-1,-0.0119,-1,-0.0056,8,140.5,35,4,10.5,33,17,6.5,31,-1,-0.0027,-1,0.0255,-1,-0.0072,-1,-0.0266],[4,2.5,10,2,0.5,8,-1,0.0238,-1,-0.0039,16,4.5,30,12,1.5,23,11,15.5,21,-1,0.0013,-1,-0.0279,2,0.5,28,-1,-0.0197,-1,-0.0003,12,1.5,35,-1,0.0006,-1,0.0174],[4,6.5,20,17,6.5,8,-1,0.0017,2,0.5,18,7,8.5,16,-1,0.053,-1,0.0091,-1,-0.0014,0,0.5,25,-1,0.0045,0,1.5,30,-1,-0.0104,10,-14.5,35,-1,0.0093,-1,-0.0075],[4,6.5,15,17,6.5,8,-1,0.0016,7,8.5,13,-1,0.0389,-1,0.0028,0,0.5,25,9,107.5,23,-1,0.0066,-1,-0.018,0,1.5,30,-1,-0.0099,10,-14.5,35,-1,0.0089,-1,-0.0071],[4,2.5,5,-1,0.014,14,6.5,10,-1,-0.0244,2,0.5,35,10,47.5,33,5,1.5,31,10,12.5,29,16,5.5,27,-1,0.0009,-1,-0.0183,-1,-0.0131,-1,0.0121,-1,-0.0329,-1,0.0045]]},"yan":{"b":0.1055,"t":[[13,0.5,30,4,4.5,13,16,4.5,11,-1,0.0898,-1,0.019,15,0.5,23,8,102.5,21,-1,0.0249,-1,0.0578,14,12.5,28,-1,0.0141,-1,-0.0124,9,150.5,55,12,138.5,48,9,50.5,41,-1,-0.0475,12,128.5,46,-1,-0.0082,-1,-0.0293,2,0.5,53,-1,-0.0755,-1,-0.0355,-1,0.0343],[13,0.5,30,4,4.5,13,16,4.5,11,-1,0.0853,-1,0.0181,15,0.5,23,4,9.5,21,-1,0.0448,-1,0.0194,14,12.5,28,-1,0.0134,-1,-0.0118,9,150.5,50,12,141.5,48,12,128.5,46,14,10.5,44,-1,-0.0074,-1,-0.0391,-1,-0.0312,-1,-0.068,12,150.5,55,-1,0.0504,-1,0.0084],[13,0.5,30,4,4.5,18,16,4.5,16,2,0.5,14,-1,0.0933,-1,0.0455,-1,0.0172,15,0.5,23,-1,0.0279,14,12.5,28,-1,0.0127,-1,-0.0112,9,150.5,50,12,141.5,48,12,128.5,46,14,10.5,44,-1,-0.0071,-1,-0.0371,-1,-0.0296,-1,-0.0646,12,150.5,55,-1,0.0479,-1,0.0079],[13,0.5,35,4,4.5,18,16,4.5,16,2,0.5,14,-1,0.0886,-1,0.0433,-1,0.0163,15,0.5,28,5,0.5,26,-1,0.0145,-1,0.0385,14,12.5,33,-1,0.0121,-1,-0.0106,9,150.5,55,12,141.5,53,12,129.5,51,14,10.5,49,-1,-0.0073,-1,-0.0357,-1,-0.0298,-1,-0.0614,-1,0.0294],[13,0.5,25,4,4.5,13,16,4.5,11,-1,0.0732,-1,0.0155,15,0.5,23,8,102.5,21,-1,0.0197,-1,0.05,-1,-0.0029,9,150.5,55,12,138.5,43,9,50.5,36,-1,-0.0397,12,124.5,41,-1,-0.0054,-1,-0.0212,2,0.5,53,12,150.5,51,-1,-0.0513,-1,-0.0952,-1,-0.0255,-1,0.028],[13,0.5,35,4,4.5,18,14,10.5,16,2,0.5,14,-1,0.0882,-1,0.0386,-1,0.0228,15,0.5,28,4,9.5,26,-1,0.0382,-1,0.0147,14,12.5,33,-1,0.0116,-1,-0.01,9,150.5,50,12,141.5,48,12,128.5,46,-1,-0.0086,-1,-0.0255,-1,-0.0556,12,150.5,55,-1,0.0427,-1,0.0047],[13,0.5,30,4,4.5,13,16,4.5,11,-1,0.0665,-1,0.0133,15,0.5,23,8,102.5,21,-1,0.0175,-1,0.0461,9,50.5,28,-1,-0.0095,-1,0.011,9,151.5,50,12,144.5,48,12,129.5,46,14,10.5,44,-1,-0.006,-1,-0.0318,-1,-0.0264,-1,-0.0588,12,151.5,55,-1,0.0416,-1,0.0045],[13,0.5,30,4,8.5,23,16,4.5,21,4,4.5,19,2,0.5,17,-1,0.0737,-1,0.0325,-1,0.0327,-1,0.0059,15,0.5,28,-1,0.0143,-1,-0.0082,9,150.5,50,12,135.5,43,9,50.5,41,-1,-0.0349,-1,-0.0079,12,150.5,48,-1,-0.0336,-1,-0.0717,12,150.5,55,-1,0.0388,-1,0.0042],[13,0.5,30,14,9.5,18,4,4.5,16,2,0.5,14,-1,0.0805,-1,0.0328,-1,0.0227,15,0.5,28,4,8.5,26,-1,0.0343,-1,0.0088,-1,-0.0047,9,150.5,55,12,144.5,48,12,124.5,41,-1,-0.0063,2,0.5,46,-1,-0.0282,-1,-0.0052,2,0.5,53,-1,-0.0659,-1,-0.0247,-1,0.0229],[13,0.5,25,4,8.5,18,16,4.5,16,4,4.5,14,-1,0.0575,-1,0.03,-1,0.0053,15,0.5,23,-1,0.0128,-1,-0.0078,9,153.5,55,12,144.5,53,14,1.5,36,-1,0.0962,4,4.5,46,4,3.5,44,-1,-0.0089,-1,0.0186,12,129.5,51,-1,-0.0103,-1,-0.0303,-1,-0.049,-1,0.0254],[15,0.5,25,4,4.5,13,13,0.5,11,-1,0.0598,-1,0.0176,13,0.5,23,14,5.5,21,-1,0.0623,-1,0.0163,-1,-0.0018,14,1.5,30,-1,0.0866,12,120.5,40,4,4.5,38,-1,0.0162,-1,-0.0057,9,150.5,55,12,147.5,53,2,0.5,51,-1,-0.0275,-1,-0.0054,-1,-0.0572,-1,0.014],[13,0.5,20,14,9.5,13,4,4.5,11,-1,0.0603,-1,0.0204,15,0.5,18,-1,0.0155,-1,-0.0044,9,160.5,50,12,149.5,48,14,4.5,36,14,1.5,34,-1,0.0862,-1,0.0052,12,124.5,41,-1,-0.0074,2,0.5,46,-1,-0.03,-1,-0.0062,-1,-0.0484,12,154.5,55,-1,0.0531,-1,0.0066],[15,0.5,15,4,4.5,8,-1,0.044,8,102.5,13,-1,0.0067,-1,0.0335,14,2.5,20,-1,0.0457,12,129.5,35,4,4.5,28,-1,0.0123,1,0.5,33,-1,0.0015,-1,-0.0129,9,150.5,55,2,0.5,53,12,150.5,46,-1,-0.0329,4,7.5,51,-1,-0.0966,-1,-0.025,-1,-0.0109,-1,0.0078],[13,0.5,25,4,8.5,18,16,3.5,16,2,0.5,14,-1,0.0541,-1,0.0186,-1,0.013,15,0.5,23,-1,0.0099,-1,-0.0069,9,150.5,55,12,135.5,38,14,12.5,36,-1,-0.0055,-1,-0.0311,2,0.5,53,12,150.5,46,-1,-0.0324,4,7.5,51,-1,-0.0915,-1,-0.0239,-1,-0.0122,-1,0.0189],[15,0.5,15,4,4.5,8,-1,0.0408,8,102.5,13,-1,0.006,-1,0.0311,14,1.5,20,-1,0.0773,12,120.5,35,4,4.5,28,-1,0.014,1,0.5,33,-1,0.0031,-1,-0.0105,9,150.5,50,12,144.5,48,4,4.5,46,-1,-0.0014,-1,-0.0223,-1,-0.0432,12,155.5,55,-1,0.0231,-1,-0.0171],[13,0.5,30,14,7.5,13,4,4.5,11,-1,0.0571,-1,0.0227,4,8.5,23,15,0.5,21,-1,0.0284,-1,0.0053,12,75.5,28,-1,0.0055,-1,-0.0107,14,4.5,40,14,1.5,38,-1,0.0735,-1,0.006,12,141.5,55,9,150.5,53,0,1.5,51,-1,-0.0058,-1,-0.0196,-1,0.0361,-1,-0.0331],[15,0.5,25,5,0.5,8,-1,0.0019,13,0.5,23,2,0.5,21,14,8.5,19,-1,0.0547,-1,0.0275,-1,0.0111,-1,0.0066,14,2.5,30,-1,0.0404,12,129.5,45,4,4.5,38,-1,0.0106,1,0.5,43,-1,0.0017,-1,-0.0113,9,150.5,55,2,0.5,53,-1,-0.0335,-1,-0.008,-1,0.0059],[13,0.5,25,14,9.5,13,4,4.5,11,-1,0.0487,-1,0.0168,0,1.5,23,7,6.5,21,-1,0.004,-1,0.0334,-1,-0.0072,9,160.5,50,12,150.5,48,14,4.5,36,-1,0.008,0,1.5,46,7,4.5,44,-1,-0.0119,-1,0.0032,-1,-0.0196,-1,-0.0434,12,160.5,55,-1,0.0388,-1,-0.0153],[15,0.5,15,4,4.5,8,-1,0.0351,1,0.5,13,-1,0.0187,-1,0.0021,14,1.5,20,-1,0.0674,4,4.5,35,7,4.5,33,12,149.5,31,-1,-0.006,-1,-0.0491,-1,0.0155,12,122.5,45,1,0.5,43,-1,0.0029,-1,-0.0093,9,160.5,55,2,0.5,53,-1,-0.0285,-1,-0.0086,-1,0.0084],[15,0.5,25,6,16.5,23,13,0.5,21,2,0.5,19,14,5.5,17,-1,0.0722,-1,0.031,-1,0.0088,-1,0.0058,-1,0.0014,14,2.5,30,-1,0.0368,12,131.5,45,4,4.5,38,-1,0.0093,1,0.5,43,-1,0.0018,-1,-0.0104,9,150.5,55,2,0.5,53,-1,-0.0311,-1,-0.0075,-1,0.0047],[13,0.5,30,14,10.5,23,4,4.5,16,2,0.5,14,-1,0.0528,-1,0.0133,12,89.5,21,-1,0.0285,-1,0.0068,12,67.5,28,-1,0.0111,-1,-0.0075,14,4.5,40,14,1.5,38,-1,0.0626,-1,0.0058,12,141.5,55,9,50.5,53,2,0.5,51,-1,-0.0435,-1,0.0042,-1,-0.0063,-1,-0.0281],[15,0.5,15,4,8.5,13,13,0.5,11,-1,0.0304,-1,0.0054,-1,0.003,14,4.5,30,14,1.5,23,-1,0.0594,7,6.5,28,-1,-0.0038,-1,0.0203,12,113.5,40,4,8.5,38,-1,0.0063,-1,-0.0064,2,0.5,55,9,150.5,53,12,147.5,51,-1,-0.0194,-1,-0.051,-1,0.0117,-1,-0.004],[13,0.5,30,14,7.5,18,2,0.5,16,4,4.5,14,-1,0.0557,-1,0.0247,-1,0.0039,4,8.5,28,0,1.5,26,-1,0.0189,-1,-0.0,-1,-0.0032,9,160.5,50,12,150.5,48,14,4.5,41,-1,0.0073,0,1.5,46,-1,-0.0043,-1,-0.0173,-1,-0.0376,12,160.5,55,-1,0.0347,-1,-0.0169],[15,0.5,20,6,10.5,18,14,4.5,11,-1,0.0484,13,0.5,16,-1,0.0227,-1,0.0019,-1,0.002,14,2.5,25,-1,0.0319,12,135.5,45,4,4.5,38,7,3.5,36,-1,-0.0099,-1,0.0139,1,0.5,43,-1,0.0013,-1,-0.01,9,141.5,55,2,0.5,53,-1,-0.0355,-1,-0.0082,-1,-0.0036],[17,0.5,40,4,4.5,18,7,4.5,11,-1,0.0017,0,1.5,16,-1,0.0376,-1,0.0144,12,111.5,33,14,5.5,26,-1,0.0346,1,0.5,31,-1,0.0126,-1,-0.0005,14,4.5,38,-1,0.0121,-1,-0.0124,14,1.5,45,-1,0.0607,2,0.5,55,12,139.5,53,-1,-0.01,-1,-0.0255,-1,0.0001],[15,0.5,15,4,8.5,13,13,0.5,11,-1,0.0264,-1,0.0048,-1,0.0024,14,4.5,30,14,1.5,23,-1,0.0522,5,1.5,28,-1,-0.0016,-1,0.0229,12,120.5,45,0,1.5,43,7,6.5,41,-1,-0.0008,-1,0.0191,-1,-0.0081,2,0.5,55,9,150.5,53,-1,-0.0235,-1,0.0096,-1,-0.003],[17,0.5,30,5,1.5,13,1,0.5,11,-1,0.0095,-1,-0.0041,14,4.5,18,-1,0.0374,13,0.5,28,14,10.5,26,-1,0.0306,-1,0.0068,-1,0.0016,14,1.5,35,-1,0.0553,12,133.5,40,-1,-0.0053,9,150.5,55,4,7.5,48,-1,-0.0332,6,5.5,53,-1,-0.0535,-1,0.0029,-1,0.0002],[13,0.5,20,14,5.5,8,-1,0.0418,16,4.5,18,4,8.5,16,-1,0.0203,-1,0.0023,-1,-0.0053,9,160.5,55,12,150.5,53,14,10.5,46,4,4.5,39,4,3.5,37,-1,-0.0026,-1,0.0208,12,128.5,44,-1,-0.0021,-1,-0.0158,2,0.5,51,-1,-0.0377,-1,0.0032,-1,-0.0335,-1,0.022],[17,0.5,40,4,4.5,18,7,4.5,11,-1,0.0013,0,1.5,16,-1,0.034,-1,0.0119,12,111.5,33,14,5.5,26,-1,0.0309,1,0.5,31,-1,0.0111,-1,-0.0007,14,4.5,38,-1,0.0107,-1,-0.0112,14,1.5,45,-1,0.0524,2,0.5,55,1,0.5,53,-1,-0.0042,-1,-0.0159,-1,0.0007],[15,0.5,25,5,0.5,8,-1,0.0001,2,0.5,23,13,0.5,21,14,3.5,19,-1,0.0958,-1,0.0243,-1,0.0065,-1,0.0017,4,4.5,40,7,4.5,38,4,3.5,36,-1,-0.0178,-1,0.0094,-1,0.0131,14,1.5,45,-1,0.0529,12,131.5,55,1,0.5,53,-1,0.0023,-1,-0.0078,-1,-0.0172],[13,0.5,25,14,5.5,8,-1,0.0381,4,8.5,23,16,4.5,21,8,102.5,19,-1,0.0132,-1,0.032,-1,0.0003,-1,-0.0019,9,160.5,50,12,144.5,48,14,8.5,36,-1,-0.0004,2,0.5,46,9,50.5,44,-1,-0.0368,-1,-0.0132,-1,-0.0005,-1,-0.0231,12,154.5,55,-1,0.0382,-1,-0.0021],[17,0.5,35,5,1.5,13,1,0.5,11,-1,0.0083,-1,-0.0038,14,4.5,18,-1,0.033,13,0.5,33,14,10.5,31,2,0.5,29,-1,0.0335,-1,0.0027,-1,0.005,-1,0.0017,14,1.5,40,-1,0.0477,2,0.5,55,1,0.5,48,-1,-0.0038,12,139.5,53,-1,-0.0115,-1,-0.028,-1,0.0009],[12,113.5,40,14,7.5,18,7,5.5,11,-1,0.0049,2,0.5,16,-1,0.0269,-1,0.0038,0,1.5,33,7,6.5,31,12,71.5,29,-1,0.0125,-1,-0.0029,-1,0.0261,9,50.5,38,-1,-0.0134,-1,0.0013,9,141.5,55,12,135.5,53,14,8.5,51,-1,-0.0027,-1,-0.0177,-1,-0.0217,-1,0.0077],[4,4.5,20,7,4.5,13,4,3.5,11,-1,-0.013,-1,0.0115,0,1.5,18,-1,0.0246,-1,0.0058,12,113.5,35,16,4.5,33,1,0.5,31,-1,0.013,-1,0.0002,-1,-0.0069,14,1.5,40,-1,0.049,14,4.5,45,-1,0.0002,0,1.5,55,4,7.5,53,-1,-0.0175,-1,-0.0014,-1,-0.0216],[17,0.5,40,4,8.5,33,13,0.5,21,14,9.5,19,2,0.5,17,-1,0.0353,-1,0.0036,-1,0.0064,9,160.5,31,12,150.5,29,-1,0.0036,-1,-0.0342,-1,0.0355,1,0.5,38,-1,0.0052,-1,-0.0061,14,2.5,45,-1,0.0245,2,0.5,55,12,144.5,53,-1,-0.0081,-1,-0.0245,-1,0.0013],[15,0.5,15,8,102.5,13,5,1.5,11,-1,0.0016,-1,0.0143,-1,0.0227,14,3.5,25,12,156.5,23,-1,0.0174,-1,-0.0146,15,1.5,55,0,1.5,38,7,6.5,36,-1,-0.0018,-1,0.0152,12,113.5,48,9,50.5,46,-1,-0.0134,-1,0.0055,9,150.5,53,-1,-0.0181,-1,0.0107,-1,-0.0141],[4,4.5,10,7,3.5,8,-1,-0.0076,-1,0.0131,12,90.5,30,14,10.5,23,2,0.5,21,-1,0.0276,-1,-0.0025,12,67.5,28,-1,0.0077,-1,-0.0062,14,12.5,55,14,1.5,38,-1,0.0472,12,128.5,43,-1,-0.0008,9,160.5,53,4,7.5,51,-1,-0.0231,-1,-0.0071,-1,0.0072,-1,-0.0201],[12,93.5,20,14,10.5,13,2,0.5,11,-1,0.0258,-1,-0.0018,0,1.5,18,-1,0.0072,-1,-0.0078,14,5.5,35,7,4.5,28,-1,-0.003,13,0.5,33,-1,0.0342,-1,0.0089,0,1.5,45,7,4.5,43,-1,-0.0071,-1,0.006,9,50.5,50,-1,-0.0326,12,113.5,55,-1,-0.0024,-1,-0.0175],[4,4.5,30,12,150.5,28,9,150.5,26,13,0.5,19,16,3.5,17,-1,0.0289,-1,0.0065,4,3.5,24,-1,-0.0074,-1,0.0154,-1,0.043,-1,-0.024,1,0.5,45,12,95.5,43,16,4.5,41,-1,0.0186,-1,-0.0025,-1,-0.0002,12,123.5,50,-1,-0.0031,14,1.5,55,-1,0.0486,-1,-0.016],[17,0.5,25,4,8.5,18,8,102.5,16,9,50.5,14,-1,-0.0043,-1,0.0087,-1,0.0186,1,0.5,23,-1,0.0045,-1,-0.0056,14,2.5,30,-1,0.0215,2,0.5,55,12,144.5,43,9,150.5,41,-1,-0.008,-1,0.0257,4,7.5,53,9,160.5,51,-1,-0.0471,-1,0.0178,-1,0.0004,-1,0.0018],[12,90.5,25,14,11.5,13,2,0.5,11,-1,0.0267,-1,-0.0009,0,1.5,23,8,102.5,21,-1,0.0035,-1,0.0219,-1,-0.0069,14,8.5,45,17,0.5,38,4,4.5,36,-1,0.0161,-1,0.0022,14,1.5,43,-1,0.0376,-1,-0.0054,0,1.5,55,7,3.5,53,-1,-0.0143,-1,0.0038,-1,-0.019],[15,1.5,55,14,4.5,13,13,0.5,11,-1,0.0365,-1,0.0093,12,113.5,43,4,11.5,41,1,0.5,34,2,0.5,32,16,4.5,30,-1,0.0292,-1,0.0066,-1,0.003,0,1.5,39,-1,0.0076,-1,-0.0027,-1,-0.0028,0,1.5,48,-1,-0.0019,9,150.5,53,-1,-0.018,-1,0.0115,-1,-0.0105],[4,4.5,40,12,150.5,33,9,150.5,31,4,3.5,24,13,0.5,22,9,50.5,20,-1,-0.0015,-1,0.0222,-1,-0.007,0,1.5,29,-1,0.0232,-1,0.0022,-1,0.0398,9,154.5,38,-1,-0.0404,-1,0.0049,1,0.5,45,-1,0.0033,12,123.5,50,-1,-0.0027,14,1.5,55,-1,0.0444,-1,-0.0148],[17,0.5,45,14,5.5,13,13,0.5,11,-1,0.0346,-1,0.0084,12,114.5,38,4,11.5,36,0,1.5,29,7,6.5,27,-1,0.0063,-1,0.028,9,50.5,34,-1,-0.0091,-1,0.0068,-1,-0.0022,9,137.5,43,-1,-0.0103,-1,0.0069,2,0.5,55,14,2.5,53,-1,0.0265,-1,-0.0083,-1,0.0022],[1,0.5,20,15,0.5,18,4,11.5,16,2,0.5,14,-1,0.0277,-1,0.0027,-1,0.004,-1,0.0019,4,4.5,35,4,3.5,33,7,4.5,31,-1,-0.0125,-1,0.0046,-1,0.0141,12,123.5,45,6,4.5,43,-1,0.0085,-1,-0.0041,9,141.5,55,2,0.5,53,-1,-0.024,-1,-0.003,-1,-0.0012],[15,1.5,55,14,4.5,13,13,0.5,11,-1,0.0327,-1,0.0087,12,114.5,43,4,11.5,41,1,0.5,34,2,0.5,32,16,4.5,30,-1,0.0257,-1,0.0058,-1,0.0022,0,1.5,39,-1,0.0067,-1,-0.003,-1,-0.0026,0,1.5,48,-1,-0.0018,9,150.5,53,-1,-0.0168,-1,0.0104,-1,-0.0097],[12,86.5,15,14,11.5,8,-1,0.0207,0,1.5,13,-1,0.0081,-1,-0.0052,14,8.5,45,12,149.5,38,9,160.5,36,4,4.5,29,-1,0.0104,12,128.5,34,-1,0.003,-1,-0.0083,-1,0.04,9,160.5,43,-1,-0.0217,-1,0.0037,0,1.5,55,7,3.5,53,-1,-0.0137,-1,0.0035,-1,-0.0161],[1,0.5,25,15,0.5,23,2,0.5,21,7,5.5,14,-1,0.0065,13,0.5,19,-1,0.0309,-1,-0.0011,-1,-0.0008,-1,0.0019,4,4.5,35,4,3.5,33,-1,-0.0011,-1,0.0132,14,1.5,40,-1,0.048,12,139.5,55,12,71.5,48,-1,0.0054,14,12.5,53,-1,-0.0027,-1,-0.0152,-1,-0.0191],[15,1.5,55,14,5.5,13,13,0.5,11,-1,0.0266,-1,0.0059,0,1.5,28,7,6.5,26,12,57.5,24,-1,0.013,-1,-0.0016,-1,0.0162,12,113.5,53,9,50.5,41,12,67.5,39,-1,0.0005,-1,-0.0164,2,0.5,51,1,0.5,49,-1,0.0194,-1,0.0016,-1,-0.0084,-1,-0.0142,-1,-0.0089],[8,114.5,55,17,0.5,38,14,8.5,21,12,91.5,19,2,0.5,17,-1,0.0286,-1,0.0003,-1,0.0034,12,78.5,26,-1,0.005,9,101.5,36,2,0.5,34,-1,-0.0268,-1,-0.0002,-1,-0.0035,2,0.5,53,14,2.5,46,-1,0.0229,12,73.5,51,-1,0.0047,-1,-0.0102,-1,0.0021,-1,0.0109],[7,3.5,15,12,68.5,8,-1,0.006,4,1.5,13,-1,-0.0379,-1,-0.0061,0,1.5,25,7,8.5,23,-1,0.0048,-1,0.0226,14,5.5,35,13,0.5,33,-1,0.0265,-1,0.0032,12,113.5,55,9,50.5,43,-1,-0.0112,2,0.5,53,1,0.5,51,-1,0.0206,-1,0.0006,-1,-0.0088,-1,-0.0146],[4,4.5,20,12,150.5,18,9,160.5,16,4,3.5,14,-1,0.0021,-1,0.0146,-1,0.0583,-1,-0.0209,12,89.5,30,16,4.5,28,-1,0.0093,-1,-0.0039,9,50.5,40,2,0.5,38,-1,-0.0218,-1,0.002,14,1.5,45,-1,0.0372,12,138.5,50,-1,-0.0008,4,7.5,55,-1,-0.0206,-1,-0.0032],[1,0.5,15,8,127.5,13,16,4.5,11,-1,0.0052,-1,-0.004,-1,0.0184,4,4.5,40,4,1.5,28,12,100.5,26,-1,0.0085,-1,-0.0279,9,151.5,38,12,150.5,36,-1,0.0054,-1,-0.032,-1,0.0276,12,129.5,50,6,2.5,48,-1,0.0147,-1,-0.0033,9,141.5,55,-1,-0.019,-1,-0.0013],[14,3.5,10,13,0.5,8,-1,0.0439,-1,0.0088,12,114.5,30,4,11.5,28,0,1.5,26,7,8.5,24,-1,0.0062,-1,0.0252,-1,0.0,-1,-0.0029,9,125.5,35,-1,-0.0111,12,150.5,50,4,4.5,48,9,151.5,46,-1,0.0071,-1,0.0371,-1,-0.003,4,7.5,55,-1,-0.0258,-1,0.0066],[15,1.5,55,14,5.5,13,13,0.5,11,-1,0.023,-1,0.0055,0,1.5,28,7,6.5,26,12,57.5,24,-1,0.0115,-1,-0.0012,-1,0.0141,12,111.5,53,14,17.0,46,2,0.5,44,12,88.5,42,-1,0.0183,-1,0.0016,-1,-0.0076,12,67.5,51,-1,0.0004,-1,-0.0144,-1,-0.0122,-1,-0.008],[1,0.5,20,8,129.5,18,16,4.5,16,12,95.5,14,-1,0.0142,-1,0.0014,-1,-0.0035,-1,0.0182,4,4.5,30,4,3.5,28,-1,-0.0015,-1,0.0114,14,1.5,35,-1,0.0429,12,139.5,55,9,150.5,53,6,2.5,46,-1,0.0118,12,71.5,51,-1,0.0038,-1,-0.0054,-1,0.0303,-1,-0.0164],[14,3.5,10,12,156.5,8,-1,0.0159,-1,-0.0147,12,114.5,30,4,11.5,23,8,117.5,21,-1,0.0034,-1,0.0181,14,8.5,28,-1,0.0039,-1,-0.0058,9,135.5,45,2,0.5,43,14,10.5,41,-1,-0.0099,-1,-0.0336,-1,0.0006,12,150.5,55,9,160.5,53,-1,0.0031,-1,0.0292,-1,-0.0124],[1,0.5,35,8,129.5,33,14,8.5,21,12,92.5,19,2,0.5,17,-1,0.0389,-1,-0.001,-1,0.0045,12,80.5,31,16,4.5,29,-1,0.0156,-1,-0.0001,-1,-0.0061,-1,0.0169,17,0.5,45,5,1.5,43,-1,-0.0027,-1,0.0071,14,1.5,50,-1,0.0393,2,0.5,55,-1,-0.0092,-1,0.0006],[7,3.5,15,4,1.5,8,-1,-0.0333,12,68.5,13,-1,0.0049,-1,-0.0051,0,1.5,25,7,8.5,23,-1,0.0045,-1,0.0195,14,7.5,45,12,93.5,43,2,0.5,41,1,0.5,39,-1,0.0427,-1,0.0134,-1,-0.004,-1,-0.001,12,90.5,55,9,50.5,53,-1,-0.0065,-1,0.0081,-1,-0.0135],[15,1.5,55,9,160.5,43,12,139.5,41,14,5.5,14,-1,0.0101,0,1.5,29,7,6.5,27,12,57.5,25,-1,0.0103,-1,-0.0007,-1,0.0138,9,50.5,34,-1,-0.0086,12,90.5,39,-1,0.0087,-1,-0.0044,-1,-0.01,12,159.5,53,2,0.5,51,-1,0.0396,-1,0.0036,-1,-0.0132,-1,-0.0073],[1,0.5,15,12,133.5,13,4,8.5,11,-1,0.0108,-1,0.0016,-1,-0.0031,12,160.5,55,9,160.5,53,12,140.5,51,4,12.5,49,9,140.5,47,12,57.5,35,-1,0.0129,0,1.5,45,7,6.5,43,-1,-0.0009,-1,0.0095,-1,-0.0051,-1,0.0133,-1,-0.007,-1,-0.0129,-1,0.0244,-1,-0.0296],[14,3.5,5,-1,0.0108,12,120.5,15,4,11.5,13,-1,0.0037,-1,-0.0028,9,50.5,20,-1,-0.0343,2,0.5,55,9,151.5,48,4,7.5,36,12,147.5,34,-1,-0.0102,-1,-0.0419,6,5.5,41,-1,-0.0213,17,0.5,46,-1,-0.0094,-1,0.013,12,141.5,53,-1,0.0365,-1,0.0009,-1,0.003],[1,0.5,5,-1,0.0033,4,4.5,25,4,3.5,18,12,155.5,16,-1,-0.0004,-1,-0.0337,0,1.5,23,-1,0.017,-1,-0.0008,14,1.5,30,-1,0.0385,12,139.5,55,6,3.5,38,-1,0.007,4,5.5,48,12,95.5,46,-1,0.0026,-1,-0.0198,4,12.5,53,-1,0.0003,-1,-0.007,-1,-0.0145],[17,0.5,45,14,7.5,18,12,97.5,16,2,0.5,14,-1,0.021,-1,-0.0045,-1,0.004,12,78.5,28,14,10.5,26,-1,0.0217,-1,0.0026,9,50.5,43,8,124.5,41,2,0.5,39,-1,-0.0233,-1,0.0011,-1,0.0166,-1,-0.0022,0,1.5,55,2,0.5,53,-1,-0.0032,-1,0.0063,-1,-0.008],[9,160.5,50,12,141.5,43,8,112.5,41,14,8.5,19,12,91.5,17,-1,0.014,-1,0.0013,12,78.5,24,-1,0.0035,10,0.5,39,2,0.5,37,12,122.5,35,-1,-0.0172,-1,-0.0524,-1,0.004,-1,-0.0029,-1,0.0098,4,7.5,48,-1,-0.0166,-1,-0.0003,12,160.5,55,-1,0.022,-1,-0.0176],[0,1.5,15,7,6.5,13,7,2.5,11,-1,-0.0063,-1,0.0019,-1,0.0123,14,5.5,25,12,126.5,23,-1,0.0142,-1,-0.0009,12,136.5,55,9,50.5,38,12,73.5,36,-1,-0.0012,-1,-0.0162,12,86.5,48,2,0.5,46,-1,0.0155,-1,-0.0068,9,150.5,53,-1,-0.0039,-1,0.0364,-1,-0.0209],[15,1.5,55,9,160.5,43,12,120.5,31,14,5.5,14,-1,0.0131,8,117.5,29,12,78.5,22,-1,0.0044,14,12.5,27,-1,0.0009,-1,-0.0102,-1,0.0127,2,0.5,41,9,141.5,39,-1,-0.0101,-1,0.0038,-1,0.0032,12,154.5,53,2,0.5,51,-1,0.0423,-1,0.0008,-1,-0.001,-1,-0.0065],[0,1.5,20,7,6.5,13,7,2.5,11,-1,-0.0059,-1,0.0019,4,4.5,18,-1,0.0186,-1,0.0074,14,5.5,30,12,139.5,28,-1,0.0105,-1,-0.0047,12,136.5,55,9,50.5,43,12,87.5,41,-1,-0.0043,-1,-0.0194,12,80.5,48,-1,0.0124,9,150.5,53,-1,-0.0031,-1,0.0344,-1,-0.0197],[12,150.5,40,9,160.5,33,0,1.5,21,7,3.5,14,-1,-0.0028,7,8.5,19,-1,0.0042,-1,0.0152,14,5.5,26,-1,0.0063,12,131.5,31,-1,-0.0033,-1,-0.0185,2,0.5,38,-1,0.0409,-1,-0.002,4,7.5,55,9,160.5,53,2,0.5,51,-1,-0.0418,-1,-0.0023,-1,0.007,-1,0.0018],[1,0.5,20,16,5.5,18,12,95.5,11,-1,0.009,9,122.5,16,-1,-0.0036,-1,0.0057,-1,-0.0075,12,160.5,55,9,160.5,53,12,142.5,51,0,1.5,44,7,7.5,42,7,2.5,40,-1,-0.0065,-1,0.0011,-1,0.0116,14,5.5,49,-1,0.0047,-1,-0.0061,-1,-0.0114,-1,0.0205,-1,-0.0263],[4,4.5,15,4,3.5,13,7,5.5,11,-1,-0.0073,-1,0.0054,-1,0.0116,12,131.5,25,14,3.5,23,-1,0.017,-1,-0.0004,4,6.5,35,9,160.5,33,-1,-0.0192,-1,0.0163,6,5.5,45,9,140.5,43,-1,-0.0318,-1,0.0042,14,1.5,50,-1,0.0434,0,1.5,55,-1,0.0052,-1,-0.0103],[1,0.5,20,8,129.5,18,16,4.5,16,12,95.5,14,-1,0.0112,-1,0.0011,-1,-0.003,-1,0.0142,12,160.5,55,9,160.5,53,0,1.5,36,7,8.5,34,-1,-0.001,-1,0.0121,12,132.5,51,14,7.5,44,-1,0.0012,12,66.5,49,-1,0.0031,-1,-0.0092,-1,-0.0157,-1,0.0192,-1,-0.0251],[15,1.5,55,14,4.5,18,6,5.5,11,-1,0.0162,14,1.5,16,-1,0.047,-1,0.0005,0,1.5,33,7,6.5,26,-1,0.0004,13,0.5,31,-1,0.015,-1,0.0024,12,113.5,53,14,12.5,51,2,0.5,49,1,0.5,47,-1,0.0148,-1,0.0029,-1,-0.0065,-1,-0.0061,-1,-0.0088,-1,-0.0059],[12,150.5,40,9,153.5,28,12,120.5,21,14,3.5,14,-1,0.0239,4,11.5,19,-1,0.003,-1,-0.0023,9,50.5,26,-1,-0.0276,-1,-0.0029,2,0.5,38,4,5.5,36,-1,0.0426,-1,0.0116,-1,-0.0018,4,7.5,55,9,160.5,53,2,0.5,51,-1,-0.0389,-1,-0.0012,-1,0.0056,-1,0.002],[12,159.5,55,9,160.5,53,12,126.5,46,9,129.5,44,12,86.5,27,16,3.5,25,2,0.5,23,-1,0.0212,-1,-0.0044,-1,0.0018,9,101.5,42,8,124.5,40,2,0.5,38,-1,-0.0151,-1,0.0022,-1,0.0145,-1,-0.0,-1,0.0105,14,12.5,51,-1,-0.0037,-1,-0.0321,-1,0.0174,-1,-0.0187],[1,0.5,10,16,5.5,8,-1,0.0035,-1,-0.0068,4,4.5,30,4,1.5,23,12,100.5,21,-1,0.0047,-1,-0.0248,9,150.5,28,-1,0.0031,-1,0.021,4,5.5,40,17,0.5,38,-1,-0.0027,-1,-0.0221,14,1.5,45,-1,0.0354,4,12.5,55,12,49.5,53,-1,0.015,-1,-0.0008,-1,-0.0058],[0,1.5,25,7,3.5,13,4,1.5,11,-1,-0.0278,-1,-0.0023,7,8.5,23,12,36.5,21,-1,0.0258,-1,0.0031,-1,0.0134,14,7.5,45,12,136.5,38,14,3.5,36,-1,0.0206,-1,0.0024,9,142.5,43,-1,-0.0232,-1,-0.0021,12,90.5,50,-1,-0.0013,9,50.5,55,-1,-0.018,-1,-0.0074],[12,150.5,40,9,153.5,28,0,1.5,16,7,3.5,14,-1,-0.0023,-1,0.0047,12,136.5,26,14,7.5,24,-1,0.0031,-1,-0.0049,-1,-0.0166,2,0.5,38,4,5.5,36,-1,0.0398,-1,0.0104,-1,-0.0024,4,7.5,55,9,160.5,53,2,0.5,51,-1,-0.0366,-1,-0.0007,-1,0.0048,-1,0.002],[1,0.5,5,-1,0.0027,12,164.5,55,9,140.5,53,12,119.5,36,14,5.5,19,-1,0.0085,12,66.5,24,-1,0.0048,14,12.5,29,-1,-0.0004,16,5.5,34,-1,-0.0099,-1,0.0075,2,0.5,51,14,10.5,49,7,7.5,47,-1,-0.0065,-1,-0.0216,-1,-0.0437,-1,0.0017,-1,0.0061,-1,-0.0262],[4,4.5,20,4,3.5,13,7,5.5,11,-1,-0.0064,-1,0.0043,0,1.5,18,-1,0.0157,-1,0.0017,12,78.5,30,16,4.5,28,-1,0.0082,-1,-0.0025,14,9.5,45,4,5.5,43,17,0.5,41,-1,0.001,-1,-0.019,-1,0.0006,2,0.5,55,8,124.5,53,-1,-0.0113,-1,0.0116,-1,0.0019],[12,159.5,55,9,160.5,53,12,124.5,36,9,127.5,34,12,86.5,32,16,3.5,25,2,0.5,23,-1,0.0197,-1,-0.0045,0,0.5,30,-1,0.0091,-1,-0.0014,-1,-0.0017,-1,0.009,2,0.5,51,9,141.5,49,14,12.5,47,-1,-0.009,-1,-0.0379,-1,0.0028,-1,0.003,-1,0.0156,-1,-0.0171],[1,0.5,10,8,129.5,8,-1,0.0019,-1,0.0126,12,169.5,55,9,141.5,53,12,119.5,36,14,5.5,29,6,2.5,27,-1,0.0299,-1,0.0051,0,0.5,34,-1,0.0029,-1,-0.0028,2,0.5,51,14,10.5,49,7,7.5,47,-1,-0.0062,-1,-0.0195,-1,-0.0399,-1,0.002,-1,0.0054,-1,-0.0331],[12,150.5,40,9,160.5,33,0,1.5,21,7,2.5,14,-1,-0.0043,4,4.5,19,-1,0.0086,-1,0.002,12,136.5,31,14,7.5,29,-1,0.003,-1,-0.0046,-1,-0.0135,2,0.5,38,-1,0.0326,-1,-0.0056,4,7.5,55,10,54.5,53,2,0.5,51,-1,-0.0347,-1,-0.0017,-1,0.0024,-1,0.0021],[17,0.5,45,14,8.5,28,2,0.5,26,12,96.5,14,-1,0.0164,12,151.5,24,9,151.5,22,-1,0.0036,-1,0.0262,-1,-0.0134,-1,-0.0019,12,39.5,33,-1,0.0105,4,12.5,38,-1,0.0001,12,111.5,43,-1,-0.0059,-1,-0.0236,2,0.5,55,14,2.5,53,-1,0.0176,-1,-0.0049,-1,0.0025],[1,0.5,15,16,5.5,8,-1,0.0031,15,0.5,13,-1,0.0359,-1,-0.01,12,172.5,55,14,1.5,28,6,8.5,26,-1,-0.0007,-1,0.0542,6,10.5,48,17,0.5,46,14,3.5,44,2,0.5,42,-1,0.0292,-1,-0.0109,-1,0.0025,-1,-0.0041,12,31.5,53,-1,0.0147,-1,-0.0039,-1,-0.0378],[0,1.5,20,7,5.5,13,4,1.5,11,-1,-0.0187,-1,-0.0001,4,4.5,18,-1,0.0129,-1,0.0036,9,50.5,30,12,73.5,28,-1,-0.0006,-1,-0.012,12,113.5,50,2,0.5,48,1,0.5,46,12,91.5,44,-1,0.0264,-1,0.0086,-1,0.0029,-1,-0.0069,9,128.5,55,-1,-0.0109,-1,-0.0015],[15,1.5,55,8,117.5,48,9,160.5,41,12,66.5,14,-1,0.0051,14,12.5,29,12,90.5,27,2,0.5,25,-1,0.0129,-1,-0.0072,-1,-0.0003,2,0.5,39,12,119.5,37,-1,-0.0102,-1,-0.0408,-1,0.0034,12,160.5,46,-1,0.0168,-1,-0.0122,13,0.5,53,-1,0.0116,-1,-0.0031,-1,-0.0049],[12,144.5,50,9,150.5,43,0,1.5,16,7,2.5,14,-1,-0.0042,-1,0.0035,14,3.5,21,-1,0.0136,12,113.5,41,9,50.5,29,-1,-0.0056,2,0.5,39,1,0.5,37,-1,0.0127,-1,0.0018,-1,-0.0065,-1,-0.0074,2,0.5,48,-1,0.0242,-1,-0.0019,10,19.5,55,-1,-0.0206,-1,-0.0028],[4,4.5,20,4,3.5,13,12,155.5,11,-1,0.0005,-1,-0.0249,0,1.5,18,-1,0.0144,-1,0.0017,12,131.5,30,14,3.5,28,-1,0.013,-1,-0.0002,4,6.5,40,9,150.5,38,-1,-0.0186,-1,0.0024,6,5.5,50,9,140.5,48,-1,-0.0282,-1,0.0023,7,6.5,55,-1,0.0057,-1,-0.009],[8,114.5,55,12,73.5,8,-1,0.0039,9,50.5,28,2,0.5,26,12,122.5,24,6,8.5,22,-1,-0.0031,-1,-0.0163,-1,-0.0438,-1,0.005,17,0.5,33,-1,0.0017,4,7.5,48,9,149.5,46,12,148.5,44,-1,-0.0068,-1,-0.028,-1,0.0067,6,5.5,53,-1,-0.0127,-1,0.0069,-1,0.0058],[0,1.5,25,7,3.5,18,4,1.5,11,-1,-0.0237,4,16.5,16,-1,-0.0007,-1,-0.0119,7,9.5,23,-1,0.0029,-1,0.0127,14,6.5,35,12,93.5,33,-1,0.0159,-1,-0.0001,12,111.5,55,16,3.5,53,12,79.5,51,2,0.5,49,-1,0.0219,-1,-0.0072,-1,-0.0,-1,-0.0043,-1,-0.0095],[12,160.5,55,9,160.5,48,12,138.5,41,9,135.5,34,12,86.5,22,16,4.5,20,-1,0.0063,-1,-0.0016,9,101.5,32,4,12.5,30,-1,-0.0032,-1,-0.0167,-1,-0.0003,6,8.5,39,-1,0.0129,-1,-0.0005,2,0.5,46,-1,-0.0092,-1,0.0032,2,0.5,53,-1,0.02,-1,-0.0047,-1,-0.0163],[1,0.5,5,-1,0.0022,4,1.5,15,12,100.5,13,-1,0.0032,-1,-0.0219,4,4.5,25,9,131.5,23,-1,0.0011,-1,0.0108,4,5.5,35,6,8.5,33,-1,-0.0025,-1,-0.0193,14,1.5,40,-1,0.0308,4,12.5,55,12,139.5,48,-1,0.0011,0,0.5,53,-1,0.0061,-1,-0.0141,-1,-0.0046],[0,1.5,15,7,6.5,13,7,1.5,11,-1,-0.0079,-1,0.0008,-1,0.0071,12,136.5,50,14,3.5,23,-1,0.0167,9,50.5,33,12,93.5,31,-1,-0.0032,-1,-0.0157,2,0.5,48,12,103.5,46,1,0.5,44,-1,0.0158,-1,0.0022,-1,-0.0025,-1,-0.0047,10,40.5,55,-1,-0.017,-1,-0.0023],[8,124.5,55,12,64.5,8,-1,0.005,14,10.5,38,12,95.5,26,2,0.5,24,1,0.5,22,-1,0.0187,-1,0.0061,-1,-0.0064,10,17.5,31,-1,-0.003,12,160.5,36,-1,0.002,-1,-0.0152,2,0.5,53,12,122.5,51,4,9.5,49,-1,-0.0027,-1,-0.0128,-1,-0.0358,-1,0.0029,-1,0.0088],[0,1.5,25,7,3.5,13,4,1.5,11,-1,-0.0217,-1,-0.0014,8,128.5,23,7,9.5,21,-1,0.0023,-1,0.0105,-1,0.0191,12,136.5,50,14,3.5,33,-1,0.0157,14,7.5,38,-1,0.0015,12,78.5,48,16,3.5,46,-1,0.0147,-1,-0.0014,-1,-0.0059,10,40.5,55,-1,-0.0162,-1,-0.0022],[12,150.5,30,9,160.5,18,1,0.5,16,9,122.5,14,-1,0.0007,-1,0.0059,-1,-0.0012,2,0.5,28,4,6.5,26,-1,0.0428,-1,0.0112,-1,-0.0059,4,7.5,45,9,160.5,43,2,0.5,41,-1,-0.0305,-1,0.0009,-1,0.0041,6,5.5,50,-1,-0.0178,9,150.5,55,-1,0.0269,-1,-0.0051],[4,4.5,10,4,3.5,8,-1,-0.0006,-1,0.0091,12,131.5,15,-1,0.0001,4,7.5,25,14,2.5,23,-1,0.018,-1,-0.0117,6,5.5,35,9,140.5,33,-1,-0.0276,-1,0.0061,7,7.5,55,17,0.5,48,9,140.5,46,-1,-0.0114,-1,0.0156,10,35.5,53,-1,0.025,-1,0.0014,-1,-0.0124],[12,73.5,5,-1,0.0039,14,10.5,40,17,0.5,13,-1,0.002,4,7.5,28,9,149.5,26,12,148.5,24,-1,-0.0057,-1,-0.0247,-1,0.0072,6,5.5,33,-1,-0.0111,7,7.5,38,-1,0.0095,-1,-0.0057,2,0.5,55,8,117.5,53,12,122.5,51,-1,-0.0097,-1,-0.0364,-1,0.0074,-1,0.0043],[0,1.5,20,7,2.5,8,-1,-0.0035,7,8.5,18,12,36.5,16,-1,0.0176,-1,0.0015,-1,0.0094,14,5.5,30,12,93.5,28,-1,0.0214,-1,0.001,12,111.5,50,16,3.5,48,2,0.5,46,12,79.5,44,-1,0.0176,-1,0.0029,-1,-0.0063,-1,-0.0036,10,17.5,55,-1,-0.0136,-1,-0.003],[12,159.5,55,9,160.5,43,12,120.5,31,9,118.5,24,12,86.5,22,16,4.5,20,-1,0.0056,-1,-0.0014,-1,-0.0023,14,3.5,29,-1,0.0237,-1,0.0043,2,0.5,41,9,141.5,39,-1,-0.0073,-1,0.0027,-1,0.003,2,0.5,53,6,4.5,51,-1,0.0394,-1,0.0098,-1,-0.0052,-1,-0.0133],[0,1.5,25,7,3.5,18,4,1.5,11,-1,-0.02,4,16.5,16,-1,-0.0004,-1,-0.0108,8,128.5,23,-1,0.0028,-1,0.0176,12,139.5,50,14,5.5,43,2,0.5,41,17,0.5,39,-1,0.0162,-1,-0.0001,-1,-0.0028,9,150.5,48,-1,-0.0025,-1,0.0227,10,19.5,55,-1,-0.025,-1,-0.0056],[4,4.5,10,4,3.5,8,-1,-0.0005,-1,0.0087,6,1.5,15,-1,0.0141,14,1.5,25,6,10.5,23,-1,-0.0037,-1,0.0572,12,132.5,30,-1,-0.0003,4,7.5,35,-1,-0.0107,6,5.5,45,9,140.5,43,-1,-0.032,-1,0.0096,7,7.5,55,14,3.5,53,-1,-0.015,-1,0.0111,-1,-0.0129],[12,160.5,55,9,160.5,43,12,120.5,31,9,118.5,24,12,86.5,22,16,4.5,20,-1,0.0053,-1,-0.0014,-1,-0.0023,2,0.5,29,-1,0.0078,-1,-0.002,2,0.5,41,14,10.5,39,-1,-0.0039,-1,-0.0254,-1,0.0028,2,0.5,53,6,4.5,51,-1,0.0378,-1,0.0088,-1,-0.0041,-1,-0.0138],[0,1.5,20,7,1.5,8,-1,-0.0069,7,8.5,18,12,32.5,16,-1,0.0162,-1,0.0009,-1,0.0085,14,2.5,25,-1,0.0121,12,139.5,55,14,8.5,53,17,0.5,46,2,0.5,44,1,0.5,42,-1,0.0142,-1,0.0033,-1,-0.0051,6,3.5,51,-1,0.0101,-1,-0.0066,-1,-0.0036,-1,-0.0088],[1,0.5,5,-1,0.0019,4,1.5,15,12,100.5,13,-1,0.0025,-1,-0.0199,4,4.5,25,9,131.5,23,-1,0.0008,-1,0.0096,4,5.5,40,6,8.5,38,15,1.5,36,-1,0.0006,-1,-0.0225,-1,-0.0178,14,1.5,45,-1,0.027,4,8.5,55,12,139.5,53,-1,0.0032,-1,-0.007,-1,-0.0026],[15,1.5,55,4,12.5,53,12,57.5,11,-1,0.0088,9,130.5,41,12,118.5,34,1,0.5,32,2,0.5,30,16,5.5,28,-1,0.0102,-1,-0.0088,-1,-0.0021,-1,-0.0006,2,0.5,39,-1,-0.0081,-1,0.0025,12,141.5,51,9,153.5,49,-1,0.0057,-1,0.0247,-1,-0.001,-1,-0.002,-1,-0.0037],[0,1.5,50,7,2.5,8,-1,-0.003,4,4.5,33,4,3.5,26,13,0.5,24,8,116.5,22,-1,0.0035,-1,0.025,-1,-0.0021,3,0.5,31,-1,0.0154,-1,-0.0035,4,5.5,43,6,5.5,41,-1,0.0064,-1,-0.0124,12,31.5,48,-1,0.0213,-1,0.0017,14,2.5,55,-1,0.0113,-1,-0.0019],[12,159.5,45,9,160.5,33,12,78.5,11,-1,0.0029,14,9.5,16,-1,0.0004,2,0.5,31,8,117.5,29,10,0.5,27,-1,-0.0122,-1,-0.0024,-1,0.0071,-1,0.0024,2,0.5,43,6,4.5,41,-1,0.0352,-1,0.0091,-1,-0.0047,4,7.5,55,9,157.5,53,-1,-0.0419,-1,-0.0052,-1,0.0003],[0,1.5,25,7,1.5,8,-1,-0.0063,7,9.5,18,12,57.5,16,-1,0.0079,-1,0.0007,14,4.5,23,-1,0.0243,-1,0.006,12,136.5,50,14,3.5,38,10,16.5,36,-1,0.0325,-1,0.0064,9,50.5,48,12,93.5,46,-1,-0.0025,-1,-0.013,-1,0.0001,10,40.5,55,-1,-0.0136,-1,-0.0019],[12,150.5,30,9,160.5,18,1,0.5,11,-1,0.0019,6,10.5,16,-1,0.0007,-1,-0.0026,2,0.5,28,4,6.5,26,-1,0.0367,-1,0.0088,-1,-0.0053,4,7.5,45,10,54.5,43,2,0.5,41,-1,-0.0273,-1,0.0016,-1,0.002,6,5.5,50,-1,-0.0162,9,150.5,55,-1,0.0256,-1,-0.0044],[6,1.5,5,-1,0.0084,12,86.5,20,4,16.5,18,16,4.5,16,-1,0.0058,-1,-0.0008,-1,-0.0092,9,101.5,40,2,0.5,38,8,124.5,36,12,130.5,34,-1,-0.0097,-1,-0.0388,-1,0.0088,-1,0.003,4,4.5,45,-1,0.0032,4,5.5,55,17,0.5,53,-1,-0.0011,-1,-0.0165,-1,-0.0001],[0,1.5,20,7,5.5,13,4,1.5,11,-1,-0.0139,-1,0.0002,4,4.5,18,-1,0.0089,-1,0.0019,12,139.5,50,14,5.5,43,2,0.5,41,17,0.5,34,-1,0.0144,6,3.5,39,-1,0.0243,-1,-0.0049,-1,-0.0028,9,150.5,48,-1,-0.0022,-1,0.0207,10,19.5,55,-1,-0.022,-1,-0.0047],[12,160.5,55,9,160.5,48,12,126.5,16,9,130.5,14,-1,-0.0,-1,0.0074,2,0.5,46,14,11.5,44,7,7.5,37,4,7.5,30,-1,-0.0062,6,5.5,35,-1,-0.0173,-1,0.0073,9,136.5,42,-1,-0.0214,-1,-0.004,-1,-0.0276,-1,0.0028,4,6.5,53,-1,0.0189,-1,0.0011,-1,-0.0121],[8,129.5,55,12,66.5,8,-1,0.0036,10,0.5,28,2,0.5,26,4,9.5,24,12,125.5,22,-1,-0.0007,-1,-0.0284,-1,-0.0119,-1,0.0025,17,0.5,33,-1,0.0018,4,7.5,43,9,149.5,41,-1,-0.007,-1,0.0059,6,5.5,48,-1,-0.0103,9,134.5,53,-1,0.0103,-1,-0.0017,-1,0.0085],[4,16.5,55,12,39.5,8,-1,0.0096,14,2.5,13,-1,0.009,12,144.5,48,9,149.5,36,0,1.5,24,-1,0.0012,12,113.5,34,14,12.5,32,-1,0.0018,-1,-0.0038,-1,-0.0051,4,11.5,46,2,0.5,44,-1,0.0217,-1,0.0013,-1,-0.021,10,16.5,53,-1,-0.017,-1,-0.0029,-1,-0.0055],[1,0.5,5,-1,0.0016,12,172.5,55,4,1.5,18,12,100.5,16,-1,0.002,-1,-0.0182,4,4.5,23,-1,0.0028,4,5.5,48,12,95.5,31,-1,0.0048,9,152.5,46,17,0.5,39,-1,-0.0064,2,0.5,44,-1,-0.0285,-1,-0.006,-1,0.0111,14,1.5,53,-1,0.0277,-1,-0.0008,-1,-0.0313],[0,0.5,5,-1,0.0019,9,50.5,15,12,41.5,13,-1,0.0067,-1,-0.0048,17,0.5,55,2,0.5,48,12,115.5,36,1,0.5,34,4,10.5,32,-1,0.0214,-1,0.0064,-1,0.0037,9,137.5,41,-1,-0.0056,12,150.5,46,-1,0.011,-1,-0.0134,13,0.5,53,-1,-0.0101,-1,0.0015,-1,-0.0028],[6,1.5,5,-1,0.0078,12,86.5,20,4,16.5,18,16,4.5,16,-1,0.0053,-1,-0.0007,-1,-0.0084,8,140.5,55,9,101.5,53,16,6.5,51,2,0.5,44,12,122.5,42,4,12.5,40,-1,-0.0046,-1,-0.0156,-1,-0.0314,15,0.5,49,-1,-0.0191,-1,0.0053,-1,0.0341,-1,-0.0002,-1,0.0323],[0,1.5,45,7,1.5,8,-1,-0.0058,4,4.5,28,4,3.5,21,7,5.5,19,-1,-0.0035,-1,0.005,3,0.5,26,-1,0.0136,-1,-0.0022,4,5.5,38,6,5.5,36,-1,0.0057,-1,-0.012,12,32.5,43,-1,0.0152,-1,0.0011,12,136.5,55,14,3.5,53,-1,0.0119,-1,-0.0012,-1,-0.006]]}};
function agac(M, x) { let s = M.b; for (const T of M.t) { let i = 0; while (T[i] >= 0) i = x[T[i]] <= T[i + 1] ? i + 3 : T[i + 2]; s += T[i + 1]; } return s; }
function zekaBas(P) { return [penOn('herTas') ? 0 : penOn('yanAc') ? 1 : 2, G.cfg.mode === 'katlamali' ? 0 : 1, G.cfg.team ? 1 : 0, G.cfg.team && G.players[(P.i + 2) % 4].opened ? 1 : 0]; }
// açma kararının özellikleri (plan: seri planı ya da null; tp: çift, np: okeysiz çift, pn: gereken çift)
function zekaAc(P, plan, S, tp, np, pn) {
  const { d, oa, oc, mh } = acOrtak(P), need = seriesNeed(P.i), v = plan.value, ok = S ? plan.melds.reduce((a, m) => a.concat(m.items.filter(y => y.t.wild)), []) : [];
  const kal = P.hand.length - plan.melds.reduce((a, m) => a + m.items.length, 0);
  return zekaBas(P).concat([d, oa, oc, mh, v, need, v - need, kal, ok.length, S && okeyRiskli(P, plan) ? 1 : 0, Math.min(14, ...ok.map(x => x.n)), P.hand.filter(t => t.wild).length, np, tp, tp - pn, v >= 151 && v > G.maxSeries ? 1 : 0]);
}
function zekaYan(P, y) {
  const { d, oa, mh } = acOrtak(P), need = seriesNeed(P.i), hand = P.hand, pl = bestSeries(hand.concat([y]), y), v0 = bestSeries(hand).value, v = pl.value, s = pl.usesMust && v >= need ? 1 : 0;
  const nw = hand.filter(t => t.wild).length, kal = hand.length + 1 - pl.melds.reduce((a, m) => a + m.items.length, 0);
  return { s, kal, x: zekaBas(P).concat([d, oa, mh, y.n, need, s ? v : 0, s ? v - need : -99, s, v0, v0 >= need ? 1 : 0, s ? kal : 21, nw, bestPairs(hand).pairs.length, nw && pl.usesMust && okeyRiskli(P, pl) ? 1 : 0]) };
}
function modNo() { return (G.cfg.mode === 'katlamali' ? 0 : 3) + (penOn('herTas') ? 0 : penOn('yanAc') ? 1 : 2); }
function acOrtak(P) {
  const o = G.players.filter(x => x !== P && x.opened);
  return { d: G.deck.length, oa: o.length, oc: o.filter(x => x.openKind === 'cift').length, mh: Math.min(21, ...o.map(x => handOf(x).length)) };
}
const nokta = (w, x) => { let r = 0; for (let i = 0; i < x.length; i++) r += w[i] * +x[i]; return r; };
// null: bekle · { melds } · { pairs }
function acSec(P) {
  const plan = bestSeries(P.hand), bp = bestPairs(P.hand, okeyEsSira(P)).pairs, pn = pairsNeed(P.i), son = G.deck.length < 4;
  const per = plan.melds.length && !plan.melds.some(m => m.items.some(x => x.t.fromPair)), S = per && plan.value >= seriesNeed(P.i), C = bp.length >= pn;
  if (per && P.hand.length - plan.melds.reduce((a, x) => a + x.items.length, 0) === 1) return { melds: plan.melds };   // el bitiyor
  if (C && P.hand.length - bp.length * 2 <= 1) return { pairs: bp };
  if (!S && !C) return null;
  const nat = bp.filter(p => !p.some(pj)), wp = bp.filter(p => p.some(pj)), hok = P.hand.filter(t => t.wild).length;
  const giz = nat.length >= pn && wp.length ? { pairs: nat, hd: hok } : wp.length > 1 && nat.length + 1 >= pn ? { pairs: nat.concat(wp.slice(0, 1)), hd: hok - 1 } : null;
  const sec = [];
  if (S) {   // OKEY SAYGISI: okeyi çalınacak yere koyarak ya da iki okeyi düşük bir el için harcayarak açmaz (rekor, son tur, rakip bitiyor hariç)
    let pl = plan;
    const serbest = okeyAcikOlur(P, plan.value, false), sert = oz(P, 'okSert') && G.deck.length > 3 && !G.players.some(o => o !== P && o.opened && handOf(o).length <= 5);
    if (oz(P, 'okSaygi') && (!serbest || sert)) {
      const okl = q => q.melds.reduce((z, m) => z.concat(m.items.filter(x => x.t.wild)), []), iki = q => { const k = okl(q); return (k.length >= 2 && q.value < 130) || (sert && k.length === 1 && q.value < 112 && k[0].n <= 5); };
      if ((!serbest && okeyRiskli(P, plan)) || iki(plan)) {
        const alt = okeyGuvenliPlan(P), av = alt ? { melds: alt, value: alt.reduce((z, m) => z + m.value, 0) } : null;
        pl = av && !iki(av) ? av : null; czSay(pl ? 'okSaygiAlt' : 'okSaygi');
      }
    }
    if (pl) sec.push([agac(ZEKA.seri, zekaAc(P, pl, true, bp.length, nat.length, pn)) + (son ? 1 : 0), 'modSeri', { melds: pl.melds }]);
  }
  if (C) sec.push([agac(ZEKA.cift, zekaAc(P, plan, S, bp.length, nat.length, pn)) + (son ? 0.5 : 0), 'modCift', { pairs: bp }]);
  if (giz) sec.push([agac(ZEKA.gizli, zekaAc(P, plan, S, bp.length, nat.length, pn).concat([giz.hd]))   /* gizli okey: okeyi elde saklayarak çift açmak */ + (son ? 0.5 : 0), 'modGizli', giz]);
  if (oz(P, 'durumAc')) { const dr = durum(P), ek = dr === 'koru' ? 0.3 : dr === 'atak' ? -0.2 : 0; if (ek) for (const x of sec) x[0] += ek; }
  sec.sort((a, b) => b[0] - a[0]);
  if (!sec.length || sec[0][0] <= 0) { czSay('modBekle'); return null; }
  czSay(sec[0][1]); return sec[0][2];
}
function botTryOpen(P) {
  const side = P.sideTile && !P.sideUsed ? P.sideTile : null;
  if (!side && oz(P, 'modAc')) { const z = acSec(P); if (!z) return null; if (z.melds) { openSeries(P.i, z.melds); return 'seri'; } openPairs(P.i, z.pairs); return 'cift'; }
  const plan = bestSeries(P.hand, side || undefined);
  const laidB = plan.melds.reduce((a, m) => a + m.items.length, 0);
  const finishOpen = plan.melds.length > 0 && P.hand.length - laidB === 1;
  if (plan.melds.length && (plan.value >= seriesNeed(P.i) || finishOpen) && (!side || plan.usesMust) && !plan.melds.some(m => m.items.some(x => x.t.fromPair))) {
    if (!finishOpen && !side && !oz(P, 'rekorYok') && rekorBekle(P, plan.value)) { czSay('rekorBek'); return null; }
    if (!finishOpen && !side && !oz(P, 'pusuYok') && !katBekleme(P) && kafaPusu(P, plan)) { czSay('pusu'); return null; }   // (9) elden bitme pususu
    // YAN PUSUSU: açabilecekken bekle; soldan gelen taşla açarsa soldakine taş×10 ceza yazılır.
    // Deste azalınca (katlamasızda 6, katlamalıda 10 taş altı) ya da elini açmış birinin 7 ve daha az taşı kalınca beklemeyi bırakır.
    if (!finishOpen && !side && oz(P, 'yanPusu') && penOn('yanAc') && G.deck.length >= (G.cfg.mode === 'katlamali' ? 10 : 6)
      && !G.players.some(o => o !== P && o.opened && handOf(o).length <= 7)) { czSay('yanPusu'); return null; }
    // OKEY KORUMA: okeyi çalınabilecek bir yere (seride ya da 4'lü grupta tek eksik taşın yerine) koyarak açma.
    // Okeysiz de açabiliyorsa okeyi elde tutar (sonra güvenli yere işler); açamıyorsa ve deste daha uzunsa bekler.
    if (oz(P, 'okeyGuven') && okeyRiskli(P, plan) && !okeyAcikOlur(P, plan.value, finishOpen)) {
      // okeyi açıkta bırakmadan açabiliyorsa öyle açar, yoksa bekler (yandan alınan taş geri bırakılır)
      const yalin = P.hand.filter(t => !t.wild);
      const plan0 = bestSeries(yalin, side || undefined);
      if (plan0.melds.length && plan0.value >= seriesNeed(P.i) && (!side || plan0.usesMust) && !plan0.melds.some(m => m.items.some(x => x.t.fromPair))) {
        if (side) forceTileIn(plan0, side);
        openSeries(P.i, plan0.melds); return 'seri';
      }
      if (!side && oz(P, 'okeyKut')) { const alt = okeyGuvenliPlan(P); if (alt) { czSay('okeyKut'); openSeries(P.i, alt); return 'seri'; } }
      czSay('okeyGuven'); return null;
    }
    if (!oz(P, 'okeyGuven') && !finishOpen && !side && okeyRiskli(P, plan)) {
      const yalin = P.hand.filter(t => !t.wild);
      const plan0 = bestSeries(yalin);
      if (plan0.melds.length && plan0.value >= seriesNeed(P.i) && !plan0.melds.some(m => m.items.some(x => x.t.fromPair))) { openSeries(P.i, plan0.melds); return 'seri'; }
      if (oz(P, 'okeyKut')) { const alt = okeyGuvenliPlan(P); if (alt) { czSay('okeyKut'); openSeries(P.i, alt); return 'seri'; } }
      if (!oz(P, 'okeyBekYok') && !(katBekleme(P) && G.players.some(o => o !== P && o.opened)) && okeyBekleyebilir(P)) { czSay('okeyBek'); return null; }
    }
    if (side && !finishOpen && !oz(P, 'rekorYok') && rekorBekle(P, plan.value)) return null;   // yandan alınmış olsa da rekoru bekle (taş geri bırakılır)
    if (side) forceTileIn(plan, side);
    openSeries(P.i, plan.melds); return 'seri';
  }
  if (side) {
    const pw = pairsWith(P.hand, side, false, okeyEsSira(P)), need = pairsNeed(P.i);
    if (pw && pw.length >= need && botYanCiftOk(P, side)) {
      const sec = pw.length * 2 >= P.hand.length - 1 ? pw : [pw[0]].concat(azOkey(pw.slice(1), need - 1));
      openPairs(P.i, sec); return 'cift';
    }
    return null;
  }
  const plan2 = ciftAcisPlani(P, P.hand, pairsNeed(P.i));
  if (plan2) { openPairs(P.i, plan2); return 'cift'; }
  return null;
}
// Eli açık bot, yandan aldığı taşı işleyemediyse yeni per / çift indirir
function botLaySide(P) {
  const t = P.sideTile;
  if (!t || P.sideUsed) return;
  if (P.openKind === 'cift') {
    const pw = pairsWith(P.hand, t);
    if (pw && botYanCiftOk(P, t)) addPairs(P.i, [pw[0]]);
    return;
  }
  const plan = bestSeries(P.hand, t);
  if (!plan.usesMust) return;
  forceTileIn(plan, t);
  const ms = plan.melds.filter(m => m.items.some(x => x.t === t));
  if (ms.length) layMelds(P.i, ms);
}
function botProcessLimited(P) {
  const s = takeSnap(P);
  const n = botProcess(P, true);
  if (P.hand.length === 0) { restoreSnap(P, s); return 0; }
  return n;
}
// Kendi okeyini "satmak": okeyli 3'lü grubuna (ör. 2-2-okey) 4. rengi işleyince okeyin yerini belli eder ve çalınabilir olur
function okeySatar(P, m, t) {
  if (m.owner !== P.i || m.kind === 'pair' || t.wild) return false;
  const nat = m.items.filter(x => !x.t.wild), w = m.items.filter(x => x.t.wild);
  if (!w.length || !nat.length || !nat.every(x => x.t.n === nat[0].t.n)) return false;   // sadece okeyli gruplar
  return m.items.length + 1 >= 4;
}
function botProcess(P, keep, noPair, satabilir, okeySakla) {
  let count = 0, satis = satabilir ? true : null;   // null: henüz bakılmadı
  if (P._kopru) {   // köprü: önce aradaki taş(lar), sonra yandan alınan taş
    const { id, k } = P._kopru; P._kopru = null;
    const m = G.table.find(x => x.id === k.mid);
    if (P.sideTile && !P.sideUsed && P.sideTile.id === id && m) {
      for (const q of k.tas.concat([id])) { const t = P.hand.find(x => x.id === q); if (!t || P.hand.length < 2) break; const o = extOpts(P, m, t); if (!o) break; processTile(P.i, t, m, o[0]); count++; }
    }
  }
  // okeyi satmak ancak eli bitirecekse ya da deste bittiyse (sıra kimseye geçmeyecekse) serbest
  const satisSerbest = () => {
    if (satis !== null) return satis;
    if (G.deck.length === 0) return (satis = true);
    const sn = takeSnap(P), logN = G.log.length, eseq = G.eSeq, ms = G.meldSeq, sus = {}; for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'ev']) { sus[k] = H[k]; H[k] = () => {}; }
    let biter = false;
    try { botProcess(P, keep, noPair, true); biter = P.hand.length <= 1; } catch (e) { biter = false; }
    for (const k in sus) H[k] = sus[k];
    restoreSnap(P, sn); G.log.length = Math.min(G.log.length, logN); G.eSeq = eseq; G.meldSeq = ms;
    return (satis = biter);
  };
  if (P.openKind === 'cift') {
    const sd = P.sideTile && !P.sideUsed ? P.sideTile : null;
    const direct = sd && G.table.some(m => m.kind === 'series' && extOpts(P, m, sd));
    if (!direct) {
      const pw = sd && botYanCiftOk(P, sd) ? pairsWith(P.hand, sd, false, okeyEsSira(P)) : null;
      const all = pw || bestPairs(P.hand, okeyEsSira(P)).pairs;
      // okeyi elde tut: sadece doğal çiftleri indir (yandan alınan taşın çifti hariç); el bitiyorsa hepsi
      const sona = penOn('herTas') && P.hand.some(t => t.wild) ? false : G.deck.length <= 10;   // her taş cezalıda okey cezaya saklanır (bırakma aşağıda)
      const sec = (sona || all.length * 2 >= P.hand.length - 1) ? all : (pw ? [pw[0]].concat(azOkey(pw.slice(1), 0)) : azOkey(all, 0));
      if (sec.length) { addPairs(P.i, sec); count = sec.length; }
    }
  }
  // ÇİFT BOŞALTMA: seri açmış bot, masada çift açan varsa per olmayan doğal çiftlerini indirir
  if (P.openKind === 'seri' && !noPair && oz(P, 'ciftIn') && canPairLay(P) && P.hand.length >= 3) {
    const yan = P.sideTile && !P.sideUsed ? P.sideTile : null, el = P.hand.filter(t => t !== yan && !pj(t)), per = new Set(); for (const m of bestSeries(el).melds) for (const x of m.items) per.add(x.t);
    for (const pr of bestPairs(el.filter(t => !per.has(t))).pairs) if (P.hand.length >= 3 + (yan ? 1 : 0)) { addPairs(P.i, [pr]); czSay('ciftIn'); count++; }
  }
  // (3) yandan doğal çift için alındıysa: taş + elindeki eşi çift indir (solundakine ceza)
  if (P.sideTile && !P.sideUsed && P._dogalCift === P.sideTile.id) {
    P._dogalCift = null;
    const es = P.hand.find(x => x !== P.sideTile && !pj(x) && x.c === P.sideTile.c && x.n === P.sideTile.n);
    if (es && !yasakGrup(P, [P.sideTile, es]) && !gostYan(P, [P.sideTile, es])) { addPairs(P.i, [[P.sideTile, es]]); if (P.sideUsed) count++; }
  }
  // (2) yandan yüksek taşla yeni per için alındıysa: önce yeni per indir (işlemek yerine) → her taş cezası
  if (P.sideTile && !P.sideUsed && P._yeniPer === P.sideTile.id) {
    P._yeniPer = null;
    const h0 = P.hand.length; botLaySide(P); if (P.hand.length < h0) count++;
  }
  // yandan okeyle ceza peri için alındıysa: taş + eldeki taş + okey indir (solundakine ×10 ceza)
  if (P.sideTile && !P.sideUsed && P._okeyCeza && P._okeyCeza.id === P.sideTile.id) {
    const m = P._okeyCeza.m; P._okeyCeza = null;
    if (m.items.every(x => P.hand.includes(x.t))) { const h0 = P.hand.length; layMelds(P.i, [m]); if (P.hand.length < h0) count++; }
  }
  // yandan okeyli çift için alındıysa: taş + okey çift indir (solundakine ceza)
  if (P.sideTile && !P.sideUsed && P._okeyCift === P.sideTile.id) {
    const ok = P.hand.find(t => t.wild);
    P._okeyCift = null;
    if (ok && !yasakGrup(P, [P.sideTile, ok]) && !gostYan(P, [P.sideTile, ok])) { addPairs(P.i, [[P.sideTile, ok]]); if (P.sideUsed) count++; }
  }
  // Yandan alınan taş doğrudan işlenemiyorsa, diğer taşlar seçenekleri tüketmeden yeni per indir
  if (P.sideTile && !P.sideUsed) {
    const t = P.sideTile;
    const direct = G.table.some(m => extOpts(P, m, t) || (!t.wild && findSwapIdx(m, t) >= 0));
    if (!direct) { botLaySide(P); count++; }
  }
  let changed = true, guard = 0;
  while (changed && guard++ < 60) {
    if (keep && P.hand.length <= 1) break;
    changed = false;
    // 1) doğal taşları işle
    // (okey satma denemesi masayı yeniden kurar: döngüye girmeden önce yapılır, eski masa nesneleriyle işlem yapılmasın)
    if (satis === null && P.hand.some(t => !t.wild && G.table.some(m => okeySatar(P, m, t) && extOpts(P, m, t)))) satisSerbest();
    const hs = P.hand.slice();
    if (P.sideTile && !P.sideUsed) { const k = hs.indexOf(P.sideTile); if (k > 0) { hs.splice(k, 1); hs.unshift(P.sideTile); } }
    for (const t of hs) {
      if (t.wild && t !== P.sideTile) continue;
      for (const m of G.table) {
        const o = extOpts(P, m, t);
        if (o && okeySatar(P, m, t) && !satis) continue;   // kendi okeyini satma (bitirmiyorsa)
        if (o) { processTile(P.i, t, m, o[0]); count++; changed = true; break; }
      }
      if (changed) break;
    }
    if (changed) continue;
    // 2) okey çal
    {
    const hs2 = P.hand.slice();
    if (P.sideTile && !P.sideUsed) { const k = hs2.indexOf(P.sideTile); if (k > 0) { hs2.splice(k, 1); hs2.unshift(P.sideTile); } }
    for (const t of hs2) {
      if (t.wild) continue;
      for (const m of G.table) {
        const idx = findSwapIdx(m, t);
        if (idx >= 0) {
          const joker = swapOkey(P.i, m, idx, t);
          removeFromHand(P, t); noteUse(P, t); P.hand.push(joker);
          logEv(P.i, 'okey çaldı (' + tileName(t) + ' koydu)');
          count++; changed = true; break;
        }
      }
      if (changed) break;
    }
    }
    if (changed) continue;
    if (okeySakla) break;   // (7) okeyle bitme denemesi: okeye dokunma
    // 3-) okeyi elde tutmaya değerse (ve okeyle el şimdi bitmiyorsa) okeye dokunma
    if (!noPair && okeyTut(P)) {
      const sn = takeSnap(P), logN = G.log.length, eseq = G.eSeq, ms = G.meldSeq, sus = {}; for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'ev']) { sus[k] = H[k]; H[k] = () => {}; }
      let biter = false;
      try { botProcess(P, keep, true, true); biter = P.hand.length <= 1; } catch (e) { biter = false; }
      for (const k in sus) H[k] = sus[k];
      restoreSnap(P, sn); G.log.length = Math.min(G.log.length, logN); G.eSeq = eseq; G.meldSeq = ms;
      if (!biter) break;
    }
    // 3c) çift açmış, her taş cezalı: okeyi asla pere işleme; bırakma zamanı geldiyse eşi çıkmış taşla çift indir
    if (P.openKind === 'cift' && penOn('herTas') && !eskiOkey(P) && P.hand.some(t => t.wild)) {
      if (noPair || (keep && P.hand.length <= 2)) break;
      // garanti yer sırası: eşi çıkmış taşla çift → çalınamaz pere işle → en yüksek taşla çift
      const ok = P.hand.find(t => t.wild);
      const pr = okeyEsSec(P, true), gy = pr ? null : okeyGuvenliYer(P, ok), pr2 = pr || gy ? null : okeyEsSec(P);
      const once = P.hand.length;
      if (pr || pr2) addPairs(P.i, [pr || pr2]); else if (gy) processTile(P.i, ok, gy.m, gy.o);
      if (P.hand.length < once) { count++; changed = true; continue; }
      break;
    }
    // 3a) seri açmış ve masada çift açılmışsa: okeyi rastgele bir pere işlemek yerine EŞİ ÇIKMIŞ bir taşla çift indir
    //     (o çiftteki okey çalınamaz). Okeyle eli bitirebiliyorsa onu yapar; eşi çıkmış taş yoksa normal işler.
    if (!noPair && P.openKind === 'seri' && canPairLay(P) && !(keep && P.hand.length <= 2)) {
      const ok = P.hand.find(t => t.wild);
      if (ok) {
        const geri = P.hand.filter(t => t !== ok);
        const perde = new Set(); for (const m of bestSeries(geri).melds) for (const x of m.items) perde.add(x.t);
        const ad = geri.filter(t => !t.wild && ikizCikti(t) && !yasakGrup(P, [t, ok]) && !gostYan(P, [t, ok]))
          .sort((x, y) => ((perde.has(x) ? 100 : 0) - x.n) - ((perde.has(y) ? 100 : 0) - y.n));
        let biter = false;
        if (ad.length) {   // okeyi normal işleyince el bitiyor mu? (deneme, geri alınır)
          const sn = takeSnap(P), logN = G.log.length, eseq = G.eSeq, ms = G.meldSeq, sus = {}; for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'ev']) { sus[k] = H[k]; H[k] = () => {}; }
          try { botProcess(P, keep, true, true); biter = P.hand.length <= 1; } catch (e) { biter = false; }
          for (const k in sus) H[k] = sus[k];
          restoreSnap(P, sn); G.log.length = Math.min(G.log.length, logN); G.eSeq = eseq; G.meldSeq = ms;
        }
        if (ad.length && !biter && !(oz(P, 'okeyElde') && !okeyBirak(P))) {   // bırakma zamanı değilse okey elde kalır
          const once = P.hand.length;
          addPairs(P.i, [[ad[0], ok]]);
          if (P.hand.length < once) { count++; changed = true; continue; }
        }
      }
    }
    // 3) elindeki okeyi işle: önce çalınamaz bir yere
    if (!eskiOkey(P)) {
      const ok = P.hand.find(t => t.wild);
      // OKEY DEĞERLİDİR: boş yere (ör. serinin ucuna 1 olarak) işlenmez, elde tutulur; ileride per tamamlar, eli bitirir.
      // Sadece bırakma zamanı gelince (son sıra, biri bitmek üzere, okeyle el bitiyor) önce çalınamaz bir yere konur.
      if (ok && oz(P, 'okeyElde') && !okeyBirak(P)) break;
      const gy = ok && okeyGuvenliYer(P, ok);
      if (gy) { processTile(P.i, ok, gy.m, gy.o); count++; changed = true; continue; }
    }
    for (const t of P.hand.slice()) {
      if (!t.wild) continue;
      for (const m of G.table) {
        const o = extOpts(P, m, t);
        if (o) { processTile(P.i, t, m, o[0]); count++; changed = true; break; }
      }
      if (changed) break;
    }
  }
  if (!P._yeniPerIc && oz(P, 'yeniPer')) {
    const n = yeniPerIndir(P, okeySakla, noPair);
    if (n) { count += n; P._yeniPerIc = true; try { count += botProcess(P, keep, noPair, satabilir, okeySakla); } finally { P._yeniPerIc = false; } }
  }
  if (count) logEv(P.i, count + ' taş işledi');
  return count;
}
// EL AÇIKKEN YENİ PER İNDİR: elde biriken perleri (ör. K8-K9-K10) masaya indirir; eldeki puan düşer, el bitebilir.
// Elde en az 1 taş kalır (atmak için). Bütün eli perlere bölebiliyorsa bir taşı dışarıda bırakıp onu atarak BİTİRİR.
// Okeyli per: okey saklanıyorsa ya da çalınabilir yere gidecekse (el bitmiyorsa) indirmez.
function yeniPerIndir(P, okeySakla, noPair) {
  if (!P.opened || P.openKind !== 'seri' || P.hand.length < 4) return 0;
  const gecerli = pl => pl.melds.filter(m => !m.items.some(x => x.t.fromPair));
  let plan = bestSeries(P.hand), melds = gecerli(plan);
  if (!melds.length) return 0;
  const say = ms => ms.reduce((a, m) => a + m.items.length, 0);
  let kalan = P.hand.length - say(melds);
  if (kalan === 0) {
    // tüm el per: bir taşı dışarıda bırakınca geri kalan yine tamamen per oluyorsa onu atıp biter
    let en = null;
    for (const t of P.hand) {
      const pl = bestSeries(P.hand.filter(x => x !== t)), ms = gecerli(pl);
      if (say(ms) === P.hand.length - 1) { en = ms; break; }
    }
    if (en) { melds = en; kalan = 1; }
    else { melds = melds.slice().sort((a, b) => a.items.length - b.items.length).slice(1); kalan = P.hand.length - say(melds); }   // en küçük peri elde tut
  }
  const biter = kalan === 1;
  if (!biter) {
    const okeyiTut = okeySakla || okeyTut(P) || (oz(P, 'okeyElde') && !okeyBirak(P));
    melds = melds.filter(m => !m.items.some(x => x.t.wild) || (!okeyiTut && !okeyRiskli(P, { melds: [m] })));
    if (!melds.length) return 0;
  }
  const once = P.hand.length;
  layMelds(P.i, melds);
  return once - P.hand.length;
}
// ================= MODA GÖRE TAŞ ATMA ZEKÂSI: özellikler (hepsi herkesin gördüğü bilgi + kendi eli) =================
function atOzet(P, sag) {
  const oz1 = tehOzet(P, sag), rk = G.players.filter(o => o !== P && !(G.cfg.team && o.i === (P.i + 2) % 4)), ac = rk.filter(o => o.opened);
  return { oz: oz1, ceza: sag.opened ? penOn('herTas') : penOn('yanAc'), d: G.deck.length / 21, mh: Math.min(21, ...ac.map(o => handOf(o).length)), oa: ac.length, sag };
}
// il: açmadan önce açmaya ilerleme (0..1+), açtıktan sonra elde kalacak yük / 100
function atOzellik(o, P, t, il, hand) {
  const p = tehIht(o.oz, P, o.sag, t), n = t.n / 13, c = o.ceza ? p * t.n * TEC[o.oz.dn][33] / 100 : 0, h = o.ceza ? 0 : p, d = o.d;
  const es = hand.some(x => x !== t && !x.wild && x.c === t.c && x.n === t.n) ? 1 : 0, ps = Math.min(30, partnerScore(t, hand)) / 10;
  const bit = o.mh <= 3 ? 1 : 0;
  return [il, il * d, c, c * d, h, h * (o.oz.dn === 0 ? 1 : 0), h * d, n, n * d, es, es * d, ps, ps * d, n * bit, il * bit, p, ikizCikti(t) ? 1 : 0, c * c];
}
// ÇİFT açtıktan sonra moda göre taş seçimi (ölçümde fark eden modlar: katlamalı her taş / yandan, katlamasız her taş)
const MOD_AT = [[0.0, 0.0, -0.598, -0.829, -0.371, -0.139, -0.131, 0.099, 0.248, 0.0, 0.0, -0.028, 0.105, 0.082, 0.0, 0.32, 0.048, 0.007], [0.0, 0.0, -0.639, -0.958, -0.338, -0.139, -0.079, 0.07, 0.185, 0.0, 0.0, -0.044, 0.06, 0.01, 0.0, 0.316, 0.018, -0.056], null, [0.0, 0.0, -0.601, -1.013, -0.371, -0.139, -0.131, 0.074, 0.177, 0.0, 0.0, -0.016, 0.07, 0.013, 0.0, 0.371, 0.014, 0.19], null, null];
// TEMKİN: eli açık bot, ceza yazılabilecekken yüksek taşı elden çıkarmak için riske girmez. Beklenen ceza (ihtimal × sayı × çarpan)
// en az olan taşı atar; yalnız biri bitmek üzereyse (≤2 taş) elde kalacak sayı da hesaba katılır. Ölçüldü: yenen ceza üçte bir azaldı, puan düzeldi.
const TEMKIN_SON = 2, TEMKIN_SERI = 2;   // son turlarda ve seri açmışken tehlike tahmininin katsayısı
function temkinli(P, sag) { return oz(P, 'temkin') && !!(sag.opened ? penOn('herTas') : penOn('yanAc')); }
function temkinPuan(o, P, sag, t, hand) {   // büyük olan atılır (MOD_AT ile aynı ölçek: puan / 100)
  const bitecek = G.players.some(r => r !== P && !(G.cfg.team && r.i === (P.i + 2) % 4) && r.opened && handOf(r).length <= 2);
  const es = hand.some(x => x !== t && !x.wild && x.c === t.c && x.n === t.n) ? 60 : 0;
  if (yeniTeh(P)) return ((bitecek ? 2 : 0) * t.n + TW.ciftSayi * t.n - teh2(o, P, sag, t) * (sag.opened ? 1 : 1 + TW.yar / (13.5 * t.n)) - es - t.n / 1000) / 100;   // elde kalan sayı çiftte 2 yazılır; kapalı sağdakine el açtırmanın ceza dışındaki zararı da sayılır
  return ((bitecek ? 2 * t.n : 0) - tehIht(o, P, sag, t) * t.n * TEC[o.dn][33] - es - t.n / 1000) / 100;
}
function modAtSec(P, sag, hand, sec) {
  if (yeniTeh(P) && !temkinli(P, sag)) {   // bu taşa ceza yazılmaz: büyük taş gider, sağdakine yarayacaksa biraz geri durur
    const o = tehOzet(P, sag), h = hand.filter(t => !t.wild && !isWrongDiscard(t, G.table) && !yanEsiYasak(P, t)); if (!h.length) return null;
    const m = new Map(h.map(t => [t, t.n * 1.5 - teh2(o, P, sag, t) / (13.5 * t.n) * 15])); return h.sort((a, b) => m.get(b) - m.get(a))[0];
  }
  if (temkinli(P, sag)) {
    const o = tehOzet(P, sag), h = hand.filter(t => !t.wild && !isWrongDiscard(t, G.table) && !yanEsiYasak(P, t)); if (!h.length) return null;
    const m = new Map(h.map(t => [t, temkinPuan(o, P, sag, t, hand)])); czSay('temkin'); return h.sort((a, b) => m.get(b) - m.get(a))[0];
  }
  const w = MOD_AT[modNo()]; if (!w || sec.length < 2) return null;
  const o = atOzet(P, sag), d = new Map(sec.map(t => [t, nokta(w, atOzellik(o, P, t, 0, hand))]));
  czSay('modAt'); return sec.slice().sort((a, b) => d.get(b) - d.get(a))[0];
}
// UMUTSUZ EL savunması hangi modlarda açık (sıra VERME ile aynı) ve hangi açma ihtimalinin altında başlar
const UMUTSUZ = [1, 1, 1, 0, 0, 1], UMUT_ESIK = 0.025;
// Bitiş kapısının puan karşılığı; VERME: moda göre [katlamalı her taş, yandan, cezasız, katlamasız her taş, yandan, cezasız]
const KAPI_PUAN = 130, VERME = [0, 0, 18, 0, 0, 0];
function botPickDiscard(P) {
  const hand = P.hand;
  if (hand.length === 1) return hand[0];
  if (G.cfg._islekAt && G.cfg._islekAt[P.i]) { const w = hand.find(t => !t.wild && isWrongDiscard(t, G.table)); if (w) return w; }   // test: bilerek işlek atar
  const slip = false;                               // profesyonel: dikkatsizlik yok
  const plan = P.openKind === 'cift' ? { leftover: hand.slice() } : bestSeries(hand);
  // CEZA RİSKİ: atılan taşı sağdaki kullanırsa ceza yenir (açmadıysa "yandan açma", açtıysa "her taş").
  // Risk = taş sayısı × çarpan (13'lü işlenirse 130 ceza). Taş hiçbir şekilde kullanılamıyorsa ("ölü") risk yok.
  const sag = G.players[(P.i + 1) % 4];
  const cezaAcik = sag.opened ? penOn('herTas') : penOn('yanAc');
  const carpan = sag.opened ? (sag.openKind === 'cift' ? 20 : 10) : 12;
  const az = (c, n) => n >= 1 && n <= 13 && gorunenSay(c, n) < 2;          // bu taştan hâlâ ele geçebilecek var mı
  const RENK = [0, 1, 2, 3];
  const olu = t => {
    if (pj(t)) return false;
    if (!ikizCikti(t)) return false;                                      // çift yapılabilir
    if (RENK.filter(c => c !== t.c && az(c, t.n)).length >= 2) return false;   // aynı sayı farklı renk (üçlü/dörtlü)
    const { c, n } = t;
    if ((az(c, n - 2) && az(c, n - 1)) || (az(c, n - 1) && az(c, n + 1)) || (az(c, n + 1) && az(c, n + 2))) return false;   // sıralı seri
    return true;
  };
  // HAFIZA: sağdakinin yandan aldıkları (ihtiyacı olan bölge) ve attıkları (ihtiyacı olmayan bölge) — herkesin gördüğü bilgi.
  // ihtimal: atılan taşı sağdakinin kullanma olasılığı tahmini (0,05–1).
  const v2 = G.cfg._bot2 && G.cfg._bot2[P.i];
  const F = (G.cfg._ileriYok && G.cfg._ileriYok[P.i]) ? '' : ((G.cfg._deney && G.cfg._deney[P.i] && ENV.FEAT) || DENEY.feat);
  const ihtimal = t => {
    if (v2) return 1;
    let p = sag.opened ? 0.45 : 0.3;
    for (const a of sag.yanAldi || []) {
      if (a.c === t.c && a.n === t.n) p += 0.35;
      else if (a.c === t.c && Math.abs(a.n - t.n) <= 2) p += 0.25;
      else if (a.n === t.n) p += 0.25;
    }
    if (F.includes('hafiza')) for (const a of sag.almadi || []) {
      if (a.c === t.c && a.n === t.n) p -= 0.25;
      else if (a.c === t.c && Math.abs(a.n - t.n) === 1) p -= 0.08;
    }
    for (const x of sag.discards || []) {
      if (x.wild) continue;
      if (x.n === t.n && x.c !== t.c) p -= 0.08;
      if (x.c === t.c && Math.abs(x.n - t.n) <= 1) p -= 0.08;
    }
    if (sag.opened && sag.openKind === 'cift') {
      // çift açmış rakip okeyi saklıyor olabilir: 5 ve üstü taşı okeyle çift yapıp ceza yazdırır (küçük taşı son sıraya kadar beklemez)
      let oi = okeyIht;
      if (oz(P, 'ciftOkeyKorku') && gizliOkey) oi = Math.min(0.7, okeyIht * 2.5) * (t.n <= 4 && G.deck.length > 4 ? 0.3 : 1);
      p = ikizCikti(t) ? Math.max(p * 0.2, oi * 0.9) : Math.max(p, 0.6);
    }
    if (G.deck.length <= 15) p *= 1.4;     // sona doğru herkes daha çok taşa ihtiyaç duyar
    return Math.max(0.05, Math.min(1, p));
  };
  // OKEY: eşi çıkmış "ölü" taş bile okeyle çift/per yapılabilir (çift açan 13'lüyü okeyle indirirse 260 ceza).
  // Sağdakinin elinde okey olma ihtimali: görünmeyen okey sayısı ve onun elindeki taş sayısından.
  const gorunurOkey = hand.filter(x => x.wild).length + G.table.reduce((a, m) => a + m.items.filter(x => x.t && x.t.wild).length, 0)
    + G.players.reduce((a, p) => a + (p.discards || []).filter(x => x.wild).length, 0);
  const gizliOkey = Math.max(0, 2 - gorunurOkey);
  const gorunmeyen = Math.max(1, G.deck.length + G.players.filter(p => p !== P).reduce((a, p) => a + handOf(p).length, 0));
  let okeyIht = gizliOkey ? 1 - Math.pow(1 - Math.min(1, handOf(sag).length / gorunmeyen), gizliOkey) : 0;
  // HAFIZA: sağdaki masadan okey çaldıysa (herkes gördü) ve o kadar okeyi masaya geri koymadıysa elinde okey VAR
  if (oz(P, 'ciftOkeyKorku') && sag.calOkey) {
    const koydu = G.table.reduce((a, m) => a + m.items.filter(x => x.t && x.t.wild && x.by === sag.i).length, 0);
    if (sag.calOkey > koydu) okeyIht = 1;
  }
  let risk = t => {
    if (!cezaAcik || t.wild) return 0;
    if (!olu(t)) return t.n * carpan * ihtimal(t);
    if (!v2 && oz(P, 'ciftOkeyKorku') && sag.opened && sag.openKind === 'cift' && gizliOkey) return t.n * carpan * ihtimal(t) * 0.8;
    return v2 ? 0 : t.n * carpan * okeyIht * 0.8;   // ölü taş: ancak okeyle kullanılabilir
  };
  // TECRÜBE TABLOSU: elle yazılmış tahmin yerine binlerce elin istatistiği (sadece herkesin gördüğü bilgi: yerdekiler, masa, taş sayıları)
  const tec = oz(P, 'tecrube') && cezaAcik && !v2 ? tehOzet(P, sag) : null, yt = !!tec && yeniTeh(P) && !(P.opened && P.openKind === 'seri' && G.deck.length >= TW.erken);
  if (tec) { const mem = new Map(); risk = t => { if (t.wild) return 0; let v = mem.get(t); if (v === undefined) { v = yt ? teh2(tec, P, sag, t) * (sag.opened ? 1 : 1 + TW.yar / (13.5 * t.n)) : tehIht(tec, P, sag, t) * t.n * TEC[tec.dn][33]; mem.set(t, v); } return v; }; }   // yar: kapalı sağdakine el açtırmanın ceza dışındaki zararı
  // taşın el için değeri: açmadan önce büyük taş 101'e ulaşmak için değerli. Açtıktan sonra eldeki taş ceza sayılır,
  // ama büyük taşı ancak ceza riski yoksa atar (13 sayıdan kurtulayım derken 130 ceza yemek olmaz). Çift toplayanda sayı önemsiz.
  const ciftci = P.openKind === 'cift' || (!P.opened && countPairsOf(hand) >= 4);
  const DW = v2 ? 0.15 : 0.15;
  let deger = t => (t.wild || ciftci) ? 0 : (!P.opened ? t.n * DW : ((tec ? risk(t) > 3 : risk(t)) ? 0 : -t.n * DW)), korkuEk = () => 0;
  if (P.opened && oz(P, 'bitisKorku')) {
    // BİTİŞ KORKUSU: elini açmış bir rakip bitmek üzereyse (≤2 taş) eldeki her taş yazılacak (çift açtıysan ×2): büyük taşlardan kurtul.
    // Çift açmış botun eli 100'ü geçerse rakip bitince +101 ceza da var: toplamı 100'ün altında tut.
    const bitecek = G.players.some(o => o !== P && !(G.cfg.team && o.i === (P.i + 2) % 4) && o.opened && handOf(o).length <= 2);
    const top = hand.reduce((a, t) => a + (t.wild ? 0 : t.n), 0);
    const kat = (P.openKind === 'cift' ? 2 : 1) * (bitecek ? 0.5 : (P.openKind === 'cift' && top > 85 ? 0.3 : 0));
    if (kat) { const d0 = deger; deger = t => t.wild ? 0 : d0(t) - t.n * kat; korkuEk = t => t.wild ? 0 : -t.n * kat * 2; }
  }
  // ceza açık değilse bile çift açmış sağdakine çift verecek taşı pek atma (eli bitirmesine yardım eder)
  const ciftVer = t => (!cezaAcik && sag.opened && sag.openKind === 'cift' && !pj(t) && !ikizCikti(t)) ? 2 : 0;
  // ceza olmasa da sağdakine yarayacak taşı vermek onun eli bitirmesine yardım eder
  const yardim = t => (!cezaAcik && !v2 && !t.wild && !olu(t)) ? ihtimal(t) * 3 : 0;
  // ÇİFT YOLU: açmamış ve çiftle açmaya seriden daha yakınsa doğal çiftlerin taşını bozma
  let ciftYolu = false;
  if (!P.opened && oz(P, 'ciftKoru')) { const pc = countPairsOf(hand), sv = bestSeries(hand).value; ciftYolu = pc >= 4 && pc / pairsNeed(P.i) >= sv / seriesNeed(P.i); }
  const ciftTasi = t => ciftYolu && !pj(t) && hand.some(x => x !== t && !x.wild && x.c === t.c && x.n === t.n) ? 60 : 0;
  // EŞLİ: eşim bitirmek üzereyse (elinde 2 ya da daha az taş) eş bitirince benim cezalarım silinir: ceza riskini daha az önemse
  if (G.cfg.team && oz(P, 'esli')) { const es = G.players[(P.i + 2) % 4]; if (es.opened && handOf(es).length <= 2) { const r0 = risk; risk = t => r0(t) * 0.5; } }
  const score = t => partnerScore(t, hand) + (t.wild ? 1000 : 0) + risk(t) * (v2 ? 0.025 : 0.2) + deger(t) + ciftVer(t) + yardim(t) + ciftTasi(t);
  const sorter = (a, b) => (score(a) - score(b)) || (risk(a) - risk(b)) || (P.opened ? b.n - a.n : a.n - b.n);
  if (G.cfg._eskiBot && G.cfg._eskiBot[P.i]) {   // karşılaştırma testi için eski atma mantığı
    const eski = t => partnerScore(t, hand) + (t.wild ? 1000 : 0) + ((pj(t) || ikizCikti(t)) ? 0 : (sag.opened ? (sag.openKind === 'cift' ? 4 : 0) : 1));
    const es = (a, b) => (eski(a) - eski(b)) || (b.n - a.n);
    const c0 = (plan.leftover.length ? plan.leftover : hand).filter(t => !yanEsiYasak(P, t)).sort(es);
    return c0.find(t => !isWrongDiscard(t, G.table)) || c0[0] || hand[0];
  }
  let cands = plan.leftover.filter(t => !yanEsiYasak(P, t));
  if (!cands.length) cands = hand.filter(t => !yanEsiYasak(P, t));
  if (!cands.length) cands = hand.slice();
  cands.sort(sorter);
  if (ENV.KESIF && oz(P, 'kesif')) { const k = cands.filter(t => !t.wild && !isWrongDiscard(t, G.table)).sort((a, b) => b.n - a.n); if (k.length) return k[Math.floor(E_rand() * Math.min(3, k.length))]; }
  if (oz(P, 'sonTur') && !v2) { const st = sonTurAt(P, sag, hand, cezaAcik, risk); if (st) return st; }
  // MODA GÖRE 'VERME': sağdaki henüz açmadıysa ona el açtıracak taşı verme; ceza yazılmasa bile (ihtimal × puan karşılığı)
  const vk = sag.opened ? 0 : VERME[modNo()], vOz = vk ? tehOzet(P, sag) : null, vMem = new Map(), ver = t => { if (!vk || t.wild) return 0; let v = vMem.get(t); if (v === undefined) { v = tehIht(vOz, P, sag, t) * vk; vMem.set(t, v); } return v; };
  const D = !(G.cfg._ileriYok && G.cfg._ileriYok[P.i]) && !(ENV.ILERI_SEYREK && G.turnNo % 8);   // testler hızlı koşsun diye seyrek
  if (D && P.opened && P.openKind === 'seri' && F.includes('acik') && cands.length > 1) {
    // AÇTIKTAN SONRA İLERİ BAKIŞ: hangi taşı atarsam önümüzdeki çekişlerle elde en az taş/sayı kalır (bitirmeye yaklaşma)
    const sec = cands.filter(t => !t.wild && !isWrongDiscard(t, G.table)).slice(0, DENEY.aday);
    if (hand.length <= 7) for (const t of hand) if (!t.wild && !sec.includes(t) && !isWrongDiscard(t, G.table) && !yanEsiYasak(P, t)) sec.push(t);
    if (sec.length > 1) {
      const kal = acikIleri(P, hand, sec), kp = olmazsa(() => kapilar(P, hand, sec), null);   // kp: bitiş kapıları
      const sk = t => kal.get(t) + risk(t) * (tec ? 1 : DENEY.riskW) * (yt ? (sag.opened ? TW.seriAcik : TW.seri) : oz(P, 'temkin') ? TEMKIN_SERI : 1) + korkuEk(t) + ver(t) - (kp ? kp.get(t) * KAPI_PUAN : 0);
      sec.sort((a, b) => sk(a) - sk(b));
      return sec[0];
    }
  }
  // UMUTSUZ EL (moda göre): artık açma ihtimali kalmadıysa kendi elini kovalamaz; perini bozup sağındakine en az yarayan taşı atar
  const dg = !P.opened && !v2 && oz(P, 'deger') && cezali();   // yeni kapalı el hesabı (umutsuz eli kendiliğinden tanır: değer çizgisi düzleşince güvenli taş kazanır)
  if (D && !dg && !P.opened && UMUTSUZ[modNo()] && G.turnNo > 8 && olmazsa(() => acmaIhti(P, hand), 1) <= UMUT_ESIK) {
    const uz = cezaAcik ? null : tehOzet(P, sag), zr = t => (cezaAcik ? risk(t) : tehIht(uz, P, sag, t) * 25), sec = hand.filter(t => !t.wild && !isWrongDiscard(t, G.table) && !yanEsiYasak(P, t));
    if (sec.length) { czSay('umutsuz'); const m = new Map(sec.map(t => [t, zr(t)])); return sec.sort((a, b) => (m.get(a) - m.get(b)) || (score(a) - score(b)))[0]; }
  }
  if (D && !P.opened && cands.length > 1) {
    // İLERİ BAKIŞ: her aday için "bu taşı atarsam sonraki çekişte açmaya ne kadar yaklaşırım" (beklenen değer)
    const sec = cands.filter(t => !t.wild && !isWrongDiscard(t, G.table)).slice(0, dg ? 21 : DENEY.aday);
    if (dg) for (const t of hand) if (sec.length < 21 && !t.wild && !sec.includes(t) && !isWrongDiscard(t, G.table) && !yanEsiYasak(P, t)) sec.push(t);   // perin içindeki taş da aday: umutsuz elde en güvenlisi o olabilir
    if (sec.length > 1) {
      const ileri = acmaIleri(P, hand, sec), ger = seriesNeed(P.i);
      const w = tec ? (yt ? 1 : 0.8) : DENEY.riskW;
      const kp = olmazsa(() => kapilar(P, hand, sec), null);
      const sk = t => (dg ? kapaliDeger(ileri.get(t) / ger, ...ileri.pay.get(t)) : -ileri.get(t) + ciftTasi(t)) + risk(t) * w + (DENEY.ps ? partnerScore(t, hand) * DENEY.ps : 0) + ver(t) - (kp ? kp.get(t) * KAPI_PUAN : 0);
      sec.sort((a, b) => sk(a) - sk(b));
      return sec[0];
    }
  }
  if (P.openKind === 'cift' && D) { const sec = hand.filter(t => !t.wild && !isWrongDiscard(t, G.table) && !yanEsiYasak(P, t)), kp = sec.length > 1 ? olmazsa(() => kapilar(P, hand, sec), null) : null;
    if (kp) { const tk = temkinli(P, sag) ? tehOzet(P, sag) : null, w = MOD_AT[modNo()], o = w ? atOzet(P, sag) : null, d = new Map(sec.map(t => [t, (tk ? temkinPuan(tk, P, sag, t, hand) : w ? nokta(w, atOzellik(o, P, t, 0, hand)) : -score(t) / 40) + kp.get(t) * KAPI_PUAN / 100])); return sec.sort((a, b) => d.get(b) - d.get(a))[0]; } }
  if (P.openKind === 'cift' && D && oz(P, 'modAt')) { const z = modAtSec(P, sag, hand, cands.filter(t => !t.wild && !isWrongDiscard(t, G.table)).slice(0, 8)); if (z) return z; }
  if (!slip) {
    const safe = cands.filter(t => !isWrongDiscard(t, G.table));
    if (safe.length) return safe[0];
    const any = hand.slice().sort(sorter).filter(t => !isWrongDiscard(t, G.table) && !yanEsiYasak(P, t));
    if (any.length) return any[0];
  }
  return cands[0];
}
// SON TUR AKLI: deste biterken taşı "ileride işime yarar mı" diye değil, SIRALAMAYA göre atar.
// - Bu atıştan sonra el bitiyorsa sağdaki taşı alamaz: ceza korkusu yok, en büyük taş gider.
// - Oyunun son elindeyse her aday için 1.lik / 2.lik ihtimali hesaplanır (rakibin açık cezaları, taş SAYISI, önceki eller — kapalı taşları değil).
function sonTurAt(P, sag, hand, cezaAcik, risk) {
  const L = G.deck.length; if (L > 7) return null;
  const cek = Math.floor(L / 4 + 0.25); if (!P.opened && cek > 0) return null;      // hâlâ açabilir: açmaya bak
  const ad = hand.filter(t => !t.wild && !isWrongDiscard(t, G.table) && !yanEsiYasak(P, t)); if (ad.length < 2) return null;
  const son = G.hands.length + 1 >= (G.cfg.hands || 1), kat = P.openKind === 'cift' ? 2 : 1;
  const top = hand.reduce((a, t) => a + (t.wild ? 101 : t.n), 0), yuk = t => P.opened ? (top - t.n) * kat : 202;
  const ozet = L > 0 && cezaAcik ? tehOzet(P, sag) : null, bos = oz(P, 'teh2') && !P.opened, oz0 = bos && !ozet && L > 0 && !sag.opened ? tehOzet(P, sag) : null;   // bos: kapalı elde hangi taş atılırsa atılsın puan aynı
  const ort = 7.7,   // rakibin elinde kalan taşın ortalama sayısı (ölçüldü)
    cdf = z => 1 / (1 + Math.exp(-1.7 * z));
  const rak = G.players.filter(o => o !== P).map(o => { const el = handOf(o).length, k = o.openKind === 'cift' ? 2 : 1; return { i: o.i, m: (son ? G.totals[o.i] : 0) + o.penalty + (o.opened ? el * ort * k : 202), s: o.opened ? (4 + el * 1.6) * k : 1 }; });
  const ben = (son ? G.totals[P.i] : 0) + P.penalty;
  const U = v => {   // beklenen pay (bahis cinsinden)
    const T = ben + v;
    if (G.cfg.team) { const es = rak.find(r => r.i === (P.i + 2) % 4), rk = rak.filter(r => r !== es); return 1.86 * cdf((rk[0].m + rk[1].m - T - es.m) / Math.sqrt(es.s ** 2 + rk[0].s ** 2 + rk[1].s ** 2)); }
    const q = rak.map(r => cdf((r.m - T) / r.s)), p1 = q[0] * q[1] * q[2], p2 = (1 - q[0]) * q[1] * q[2] + q[0] * (1 - q[1]) * q[2] + q[0] * q[1] * (1 - q[2]);
    return 2.79 * p1 + p2;
  };
  // ÇİFT açmışken: attığım taş sağdakine elini açtırırsa o 202 yerine elinde kalanla yazılır; sıralama o ihtimalle yeniden hesaplanır
  const cf = ozet && P.openKind === 'cift' && yeniTeh(P), rak0 = rak.slice(), rak2 = cf ? rak.map(o => (o.i !== sag.i ? o : sag.opened ? Object.assign({}, o, { m: o.m - 8 * (sag.openKind === 'cift' ? 2 : 1) }) : { i: o.i, m: o.m - 202 + 50, s: 26 })) : null;
  const U2 = v => { rak.splice(0, 3, ...rak2); try { return U(v); } finally { rak.splice(0, 3, ...rak0); } };
  const deg = t => {
    if (bos && yeniTeh(P)) return -(ozet ? teh2(ozet, P, sag, t) * (sag.opened ? 1 : 1 + TW.yar / (13.5 * t.n)) : oz0 ? teh2(oz0, P, sag, t) / (13.5 * t.n) * TW.yar : 0) - t.n * 0.02;   // açamadı: puanı zaten aynı, cezası en az olan taş gider
    if (cf) {
      const v = yuk(t), c = t.n * TEC[ozet.dn][33], p = Math.min(0.95, teh2(ozet, P, sag, t) * TW.ciftP / c), puan = v + p * c;
      return son ? (1 - p) * U(v) + p * U2(v + c) - 0.0015 * puan : -puan - p * (sag.opened ? 12 : TW.yar);
    }
    const v = yuk(t), c = ozet ? t.n * TEC[ozet.dn][33] : 0, pr = ozet ? Math.min(1, yeniTeh(P) ? teh2(ozet, P, sag, t) * (sag.opened ? TW.sonAcik : L <= 3 ? TW.son3 : TW.sonSeri) / c : tehIht(ozet, P, sag, t) * (oz(P, 'temkin') ? TEMKIN_SON : 1)) : 0;
    const puan = v + pr * c + (bos ? t.n * 0.02 + (oz0 ? teh2(oz0, P, sag, t) / (3 * t.n) : 0) : 0);   // eşitlikte sağdakine yaramayan, sonra küçük taş
    if (!son) return -puan;
    return (1 - pr) * U(v) + pr * U(v + c) - 0.0015 * puan;
  };
  czSay('sonTur'); const d = new Map(ad.map(t => [t, deg(t)]));
  return ad.sort((a, b) => d.get(b) - d.get(a))[0];
}
// Deney ayarları (bot_analiz ile ölçülür)
const ENV = globalThis.BOT_ENV || {};   // sadece testler doldurur (sunucuda process.env okunmaz)
const DENEY = { aday: 6, riskW: 0.5, ps: 0, ciftW: 1.0, cekis: +ENV.CEKIS || 4, ornek: 30, feat: 'acik,hafiza' };
if (ENV.CIFTW) DENEY.ciftW = +ENV.CIFTW;
// Açmaya ilerleme: seri değeri / gereken, çift sayısı / gereken (çift biraz daha az tercih edilir). 0..1
function ilerleme(P, h) { return ilerHes(P, seriDeger(h), seriesNeed(P.i), ciftSay(h), pairsNeed(P.i)); }
function ilerHes(P, sv, sn, pc, pn) {
  const cw = (G.cfg._deney && G.cfg._deney[P.i] && ENV.CW) ? +ENV.CW : (G.cfg._deney && G.cfg._deney[P.i] && DENEY.feat.includes('cift') && ENV.CIFTW2) ? +ENV.CIFTW2 : DENEY.ciftW;
  if (oz(P, 'doymaYok')) {   // gerekeni aşan çift/seri de biraz değerli: fazla çifti bozmasın (rekor, el bitirme)
    const s = sv >= sn ? 1 + 0.002 * (sv - sn) : sv / sn, c = pc >= pn ? 1 + 0.04 * (pc - pn) : pc / pn;
    return Math.max(s, c * cw);
  }
  return Math.max(Math.min(1, sv / sn), Math.min(1, pc / pn) * cw);
}
// kalan çekişlerde el açma ihtimali (iyimser: çekilen taşların hepsi elde kalıyor sayılır)
function acmaIhti(P, hand) {
  const gz = gorunmeyen(P), torba = []; for (let f = 0; f < 52; f++) for (let q = 0; q < gz.g[f]; q++) torba.push({ c: (f / 13) | 0, n: f % 13 + 1, wild: false }); for (let q = 0; q < gz.ok; q++) torba.push({ c: 0, n: 1, wild: true });
  let r = (G.turnNo * 2654435761 + P.i * 313 + 3) >>> 0; const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296), cek = Math.floor(G.deck.length / 4), sn = seriesNeed(P.i), pn = pairsNeed(P.i), S = 40; let ac = 0;
  if (seriDeger(hand) >= sn || bestPairs(hand).pairs.length >= pn) return 1; if (!cek) return 0;
  for (let q = 0; q < S; q++) { const h = hand.slice(); for (let z = 0; z < cek; z++) h.push(torba[Math.floor(rnd() * torba.length)]); if (seriDeger(h) >= sn || bestPairs(h).pairs.length >= pn) { ac++; if (ac / S > 0.16) return 1; } }
  return ac / S;
}
// Her aday taş için: atınca kalan elin, görünmeyen taşlardan biri çekilince beklenen ilerlemesi (seri puanı ölçeğinde)
function acmaIleri(P, hand, sec) {
  const kalan = new Map();   // yüz -> görünmeyen adet
  let okeyGiz = 2;
  for (const p of G.players) for (const t of p.discards || []) if (t.wild) okeyGiz--;
  for (const m of G.table) for (const x of m.items) if (x.t && x.t.wild) okeyGiz--;
  for (const t of hand) if (t.wild) okeyGiz--;
  for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) {
    let k = 2 - gorunenSay(c, n) - hand.filter(t => !t.wild && t.c === c && t.n === n).length;
    if (G.okey && G.okey.c === c && G.okey.n === n) k = 0;
    if (k > 0) kalan.set(c * 13 + n, k);
  }
  let top = 0; for (const v of kalan.values()) top += v; top += Math.max(0, okeyGiz);
  const out = new Map(), sn = seriesNeed(P.i);
  if (DENEY.cekis > 1) {
    // çok adımlı: görünmeyen taşlardan rastgele "cekis" taş çekilmiş gelecekler örneklenir (her aday aynı örneklerle)
    const torba = []; for (const [f, k] of kalan) for (let q = 0; q < k; q++) torba.push({ c: f % 13 === 0 ? f / 13 - 1 : Math.floor(f / 13), n: f % 13 || 13, wild: false });
    for (let q = 0; q < okeyGiz; q++) torba.push({ c: G.okey ? G.okey.c : 0, n: G.okey ? G.okey.n : 1, wild: true });
    let r = (G.turnNo * 2654435761 + P.i * 97) >>> 0; const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
    const kalanCek = Math.max(1, Math.min(DENEY.cekis, Math.ceil(G.deck.length / 4)));
    const ornek = []; for (let q = 0; q < DENEY.ornek; q++) { const o = []; for (let z = 0; z < kalanCek && torba.length; z++) o.push(torba[Math.floor(rnd() * torba.length)]); ornek.push(o); }
    // örnekler adaylara sırayla uygulanır; süre bütçesi biterse (sunucuda CPU sınırı) eldeki örneklerle karar verilir
    const hs = sec.map(t => hand.filter(x => x !== t)), es = sec.map(() => 0), sA = sec.map(() => 0), cA = sec.map(() => 0), pn = pairsNeed(P.i), bit = Date.now() + ileriButce();
    let say = 0;
    for (const o of ornek) { for (let j = 0; j < sec.length; j++) { const h = hs[j].concat(o), sv = seriDeger(h), pc = ciftSay(h); es[j] += ilerHes(P, sv, sn, pc, pn); if (sv >= sn) sA[j]++; else if (pc >= pn) cA[j]++; } say++; if (say >= 3 && Date.now() > bit) break; }
    sec.forEach((t, j) => out.set(t, (0.3 * ilerleme(P, hs[j]) + 0.7 * es[j] / say) * sn));
    out.pay = new Map(sec.map((t, j) => [t, [sA[j] / say, cA[j] / say]]));   // denenen geleceklerin kaçında seriyle / çiftle açıyor
    return out;
  }
  for (const t of sec) {
    const h = hand.filter(x => x !== t);
    const taban = ilerleme(P, h);
    let e = 0, kapsanan = 0;
    for (const [f, k] of kalan) {
      const c = Math.floor(f / 13), n = f % 13 || 13, cc = f % 13 === 0 ? c - 1 : c;
      const x = { c: cc, n, wild: false };
      if (!h.some(y => !y.wild && ((y.c === x.c && Math.abs(y.n - x.n) <= 2) || y.n === x.n || (y.c === x.c && Math.abs(y.n - x.n) === 12)))) continue;
      e += k * ilerleme(P, h.concat([x])); kapsanan += k;
    }
    if (okeyGiz > 0) { e += okeyGiz * ilerleme(P, h.concat([{ c: G.okey ? G.okey.c : 0, n: G.okey ? G.okey.n : 1, wild: true }])); kapsanan += okeyGiz; }
    e += (top - kapsanan) * taban;
    out.set(t, (taban * 0.5 + 0.5 * e / Math.max(1, top)) * sn);
  }
  out.pay = new Map(sec.map(t => [t, [0, 0]]));
  return out;
}
// Açık (seri) elde kalan yük: per olamayan ve masaya işlenemeyen taşların sayısı + adet cezası (bitirmek için hepsi gitmeli)
// ileri bakış süre bütçesi (ms): sunucu botu CPU sınırına takılmasın diye kısa tutar (globalThis.BOT_BUTCE)
function ileriButce() { return +(globalThis.BOT_BUTCE || 1500); }
function acikYuk(P, h) {
  const bs = bestSeries(h), yer = new Set();
  for (const m of bs.melds) for (const x of m.items) yer.add(x.t);
  let y = 0;
  for (const t of h) {
    if (yer.has(t)) continue;
    if (!t.wild && G.table.some(m => extOpts(P, m, t))) continue;
    y += (t.wild ? 25 : t.n) + 12;
  }
  return y;
}
function acikIleri(P, hand, sec) {
  const torba = [];
  for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) {
    let k = 2 - gorunenSay(c, n) - hand.filter(t => !t.wild && t.c === c && t.n === n).length;
    if (G.okey && G.okey.c === c && G.okey.n === n) k = 0;
    for (let q = 0; q < k; q++) torba.push({ c, n, wild: false });
  }
  let r = (G.turnNo * 2654435761 + P.i * 131) >>> 0; const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
  const cek = Math.max(1, Math.min(DENEY.cekis, Math.ceil(G.deck.length / 4)));
  const ornek = []; for (let q = 0; q < DENEY.ornek; q++) { const o = []; for (let z = 0; z < cek && torba.length; z++) o.push(torba[Math.floor(rnd() * torba.length)]); ornek.push(o); }
  const out = new Map();
  const hs = sec.map(t => hand.filter(x => x !== t)), es = sec.map(() => 0), bit = Date.now() + ileriButce();
  let say = 0;
  for (const o of ornek) { for (let j = 0; j < sec.length; j++) es[j] += acikYuk(P, hs[j].concat(o)); say++; if (say >= 3 && Date.now() > bit) break; }
  sec.forEach((t, j) => out.set(t, 0.4 * acikYuk(P, hs[j]) + 0.6 * es[j] / say));
  return out;
}
// ---- HERKESE AÇIK BİLGİDEN TAŞ TEHLİKESİ ÖZELLİKLERİ (rakibin eli okunmaz; sadece yerdekiler, masa, kendi eli, taş SAYISI) ----
function tehOzet(P, sag) {   // tur başına bir kez
  const g = new Int8Array(56);   // görünmeyen adet
  for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) g[c * 14 + n] = 2;
  const gor = t => { if (t && !t.wild) g[t.c * 14 + t.n]--; };
  for (const p of G.players) for (const t of p.discards || []) gor(t);
  for (const m of G.table) for (const x of m.items) gor(x.t);
  gor(G.gosterge); for (const t of P.hand) gor(t);
  if (G.okey) g[G.okey.c * 14 + G.okey.n] = 0;
  let ok = 2; for (const p of G.players) for (const t of p.discards || []) if (t.wild) ok--;
  for (const m of G.table) for (const x of m.items) if (x.t && x.t.wild) ok--;
  for (const t of P.hand) if (t.wild) ok--;
  const el = handOf(sag).length, gz = Math.max(1, G.deck.length + G.players.filter(p => p !== P).reduce((a, p) => a + handOf(p).length, 0));
  return { g, ok: Math.max(0, ok), el, q: Math.min(1, el / gz), dn: sag.opened ? (sag.openKind === 'cift' ? 2 : 1) : 0 };
}
function tehOzellik(o, P, sag, t) {
  const { g, q } = o, A = (c, n) => (n >= 1 && n <= 13 ? Math.max(0, g[c * 14 + n]) : 0), { c, n } = t;
  const p1 = k => 1 - Math.pow(1 - q, k);              // sağdakinin elinde en az bir tane olma ihtimali
  const run = p1(A(c, n - 2)) * p1(A(c, n - 1)) + p1(A(c, n - 1)) * p1(A(c, n + 1)) + p1(A(c, n + 1)) * p1(A(c, n + 2));
  const s = [0, 1, 2, 3].filter(x => x !== c).map(x => p1(A(x, n))), set = s[0] * s[1] + s[0] * s[2] + s[1] * s[2];
  const tek = p1(A(c, n - 1)) + p1(A(c, n + 1)) + .5 * p1(A(c, n - 2)) + .5 * p1(A(c, n + 2)) + s[0] + s[1] + s[2];
  const es = p1(A(c, n)), okp = p1(o.ok);
  let al = 0, gec = 0, at = 0;
  for (const a of sag.yanAldi || []) { if (a.c === c && Math.abs(a.n - n) <= 2) al++; else if (a.n === n) al++; }
  for (const a of sag.almadi || []) { if (a.c === c && a.n === n) gec += 1; else if (a.c === c && Math.abs(a.n - n) === 1) gec += .5; else if (a.n === n) gec += .5; }
  for (const x of sag.discards || []) { if (x.wild) continue; if (x.c === c && Math.abs(x.n - n) <= 1) at++; else if (x.n === n) at++; }
  const need = G.cfg.mode === 'katlamali' ? Math.max(101, G.maxSeries + 1) : 101;
  return [1, run, set, tek * okp, es, okp, n / 13, Math.min(3, al), Math.min(3, gec), Math.min(4, at), G.deck.length / 21, o.el / 21, (need - 101) / 40, G.cfg.mode === 'katlamali' ? 1 : 0, Math.min(1, G.turnNo / 80), G.players.filter(p => p.opened && p.openKind === 'cift').length ? 1 : 0];
}
const TEC = [[-2.074, 0.123, 0.086, 0.135, 0.018, 0.701, 0.939, 1.078, -0.731, -0.323, -0.279, -0.027, -1.345, -0.126, 0.46, -0.047, 0.13, 0.396, 0.084, 0.02, 0.571, 0.324, -0.253, -0.29, -0.21, -0.372, -0.383, 0.246, -0.189, -0.298, -0.027, 0.127, 0.135, 13.34], [-1.256, 0.674, -0.083, 0.052, -0.933, 2.867, 1.957, -0.281, -0.275, -0.019, 0.25, 0.689, -0.092, -0.135, 0.574, 0.093, -0.344, 1.729, 0.502, 0.026, 0.379, -1.698, -1.086, 0.556, 0.723, 0.105, -0.218, -1.069, -0.238, -0.15, -0.132, 0.215, -0.301, 10.05], [-2.184, 0.384, 0.278, 1.122, 1.539, 4.709, 3.046, 0.121, -0.086, -0.37, 0.036, -0.091, 0.088, -0.087, -0.45, -0.004, -1.228, 2.921, -0.126, 0.43, -0.161, -2.311, -1.298, 0.772, 0.44, -7.052, 1.539, -0.981, -0.08, 0.442, -1.1, -0.54, -0.793, 20.12]];
function tehIht(o, P, sag, t) {   // sağdakinin bu taşı alıp ceza yazdırma ihtimali (binlerce elin istatistiği)
  const F = tehOzellik(o, P, sag, t), run = F[1], set = F[2], es = F[4], olu = run < 1e-9 && set < 1e-9 && es < 1e-9 ? 1 : 0, L = v => Math.log(v + .01);
  const X = F.concat([olu, olu * F[5], L(run + set), L(es), L(run + set + es), F[6] * F[6], F[10] * F[10], Math.sqrt(run), Math.sqrt(set), es * F[5], es * F[15], run * F[6], run * F[10], set * F[10], F[11] * F[11], F[14] * F[14], F[3] * F[11]]);
  const w = TEC[o.dn]; let z = 0; for (let i = 0; i < X.length; i++) z += w[i] * X[i];
  return 1 / (1 + Math.exp(-z));
}
// ================= YENİ TEHLİKE HESABI (25 Aralık 2026) =================
// Atılan taşın yazdıracağı BEKLENEN CEZA (puan). 260 bin atışın sonucundan öğrenildi. tehIht'ten farkı: destede tam kaç taş kaldığını,
// sağdakinin kaç taşı geri çevirdiğini, elinde okey olma belirtilerini (açışı, taş sayısı, çaldığı okey), masadaki alınabilir okeyleri
// ve "köprü"yü (masadaki serinin bir taş ötesi) hesaba katar. Yalnız herkesin gördüğü bilgi + kendi eli; rakibin eli okunmaz.
const TEH2 = {"b":-0.02218,"t":[[26,0.5,25,5,4.5,13,3,0.0682,11,-1,-0.0656,-1,-0.0116,3,0.1,18,-1,0.0133,29,4.5,23,-1,0.1001,-1,0.3581,15,1.5,30,-1,0.3862,5,2.5,35,-1,0.5656,-1,1.5901],[5,3.5,15,3,0.0682,8,-1,-0.0671,15,1.5,13,-1,-0.0226,-1,0.2277,2,0.0801,25,3,0.0682,23,-1,-0.0492,-1,0.0385,13,13.5,30,-1,0.0411,25,0.5,35,-1,0.9067,-1,0.1384],[5,3.5,15,3,0.0682,8,-1,-0.0648,15,1.5,13,-1,-0.0209,-1,0.1612,4,0.1296,25,3,0.0682,23,-1,-0.0486,-1,0.0317,15,1.5,35,5,6.5,33,-1,0.0317,-1,0.0948,-1,0.2185],[5,2.5,10,3,0.0682,8,-1,-0.0737,-1,-0.0226,15,1.5,25,4,0.4983,23,3,0.0682,21,-1,-0.0187,-1,0.0276,-1,0.0829,3,0.1556,35,4,0.0545,33,-1,-0.0573,-1,0.1271,-1,0.2418],[5,4.5,15,15,1.5,13,3,0.0682,11,-1,-0.06,-1,-0.0151,-1,0.0632,2,0.1282,25,3,0.0682,23,-1,-0.0386,-1,0.0318,13,16.5,30,-1,0.0442,11,108.5,35,-1,0.1524,-1,0.05],[5,2.5,10,3,0.0682,8,-1,-0.0702,-1,-0.0198,15,1.5,25,2,1.1831,23,11,112.5,21,-1,0.0184,-1,-0.0253,-1,0.0768,3,0.0313,35,4,0.0545,33,-1,-0.0757,-1,0.0849,-1,0.1434],[5,2.5,15,3,0.0682,8,-1,-0.068,10,16.5,13,-1,0.066,-1,-0.0257,5,6.5,25,15,1.5,23,-1,-0.0016,-1,0.0678,4,0.2593,30,-1,0.0095,9,13.5,35,-1,0.086,-1,0.0386],[5,2.5,15,3,0.0682,13,9,4.5,11,-1,-0.0412,-1,-0.0792,-1,-0.0167,3,0.1,25,4,0.0769,23,-1,-0.0475,-1,0.0141,13,12.5,30,-1,0.0141,12,0.5,35,-1,0.085,-1,0.0311],[5,4.5,15,15,1.5,13,3,0.0682,11,-1,-0.0516,-1,-0.0123,-1,0.046,11,111.5,35,9,17.5,33,25,0.5,31,13,4.5,29,-1,0.0131,-1,0.2227,-1,0.0386,-1,-0.0259,-1,-0.0079],[5,2.5,15,3,0.0682,13,9,4.5,11,-1,-0.038,-1,-0.0765,-1,-0.0145,13,12.5,20,-1,-0.0014,2,0.0882,30,3,0.0682,28,-1,-0.0419,-1,0.0204,25,0.5,35,-1,0.2271,-1,0.0429],[5,2.5,20,3,0.0313,13,9,4.5,11,-1,-0.0361,-1,-0.0747,10,16.5,18,-1,0.0564,-1,-0.0204,5,6.5,25,-1,0.0011,11,122.5,35,31,6.5,33,-1,0.0448,-1,-0.0131,-1,-0.0247],[5,3.5,15,15,1.5,13,3,0.0682,11,-1,-0.0527,-1,-0.0119,-1,0.0427,9,17.5,35,25,0.5,28,13,4.5,26,-1,0.0076,-1,0.1414,3,0.1207,33,-1,-0.0034,-1,0.029,-1,-0.0353],[13,16.5,15,5,4.5,13,3,0.0682,11,-1,-0.0515,-1,-0.0123,-1,0.0103,4,0.1642,25,3,0.0682,23,-1,-0.0496,-1,0.0231,25,3.5,30,-1,0.1151,12,0.5,35,-1,0.073,-1,0.0231],[5,2.5,20,26,0.5,13,3,0.0313,11,-1,-0.0567,-1,-0.0109,13,17.5,18,-1,0.0921,-1,0.5586,9,17.5,35,25,0.5,33,13,4.5,31,-1,0.0054,-1,0.1165,-1,0.0092,-1,-0.0321],[13,16.5,25,5,4.5,23,3,0.0682,16,5,2.5,14,-1,-0.0677,-1,-0.0292,29,2.5,21,-1,-0.017,-1,0.0427,-1,0.0081,4,0.1296,35,3,0.0682,33,-1,-0.0514,-1,0.0165,-1,0.0467],[9,4.5,20,4,0.1429,13,3,0.0682,11,-1,-0.0485,-1,0.0175,6,0.5,18,-1,0.0442,-1,0.1922,8,0.5,35,9,17.5,33,25,0.5,31,-1,0.0505,-1,0.0041,-1,-0.0143,-1,-0.0293],[5,1.5,10,3,0.0682,8,-1,-0.0598,-1,-0.016,9,17.5,35,3,0.1091,23,4,0.0769,21,-1,-0.0412,-1,0.0052,29,2.5,33,5,8.5,31,-1,0.0052,-1,0.042,-1,0.0528,-1,-0.0298],[13,14.5,10,8,0.5,8,-1,-0.0031,-1,-0.0316,12,0.5,25,4,0.3684,23,3,0.1379,21,-1,-0.0115,-1,0.0346,-1,0.0556,15,1.5,35,2,0.7139,33,-1,-0.0313,-1,0.0112,-1,0.0459],[5,6.5,35,29,2.5,28,6,0.5,26,2,0.5702,19,3,0.2561,17,-1,-0.0531,-1,-0.0193,9,4.5,24,-1,0.0335,-1,-0.0121,-1,0.1305,10,6.5,33,-1,-0.0206,-1,0.0414,-1,0.0157],[13,12.5,15,3,0.0682,8,-1,-0.0319,29,2.5,13,-1,-0.0078,-1,0.035,12,0.5,25,1,0.396,23,-1,0.0125,-1,0.0482,25,2.5,30,-1,0.0421,26,0.5,35,-1,-0.0147,-1,0.0912],[5,1.5,5,-1,-0.0247,9,17.5,35,25,0.5,23,13,4.5,16,-1,0.0011,29,3.5,21,-1,0.1298,-1,0.0138,3,0.1091,33,4,0.0769,31,-1,-0.0379,-1,-0.0002,-1,0.0113,-1,-0.026],[9,4.5,20,4,0.2037,8,-1,-0.0079,25,3.5,18,5,2.5,16,-1,0.2739,-1,0.0695,-1,0.0232,3,0.0682,30,5,2.5,28,-1,-0.0613,-1,-0.0107,29,2.5,35,-1,-0.0031,-1,0.0288],[5,7.5,30,29,2.5,23,2,0.6852,16,3,0.253,14,-1,-0.0424,-1,-0.0128,9,4.5,21,-1,0.0267,-1,-0.006,10,6.5,28,-1,-0.0181,-1,0.0317,1,0.1285,35,-1,-0.0065,-1,0.0261],[5,6.5,30,29,2.5,23,6,0.5,21,2,0.4659,14,-1,-0.0307,3,0.3333,19,-1,-0.0109,-1,0.0184,-1,0.0942,10,6.5,28,-1,-0.017,-1,0.028,11,129.5,35,-1,0.015,-1,-0.0392],[2,1.0328,35,3,0.0682,28,4,0.0893,21,0,0.0181,19,1,0.0164,17,-1,-0.0816,-1,-0.045,-1,-0.0246,13,16.5,26,-1,-0.023,-1,-0.0074,13,8.5,33,-1,-0.0074,-1,0.0067,-1,0.0176],[9,4.5,15,4,0.3281,8,-1,-0.0003,25,3.5,13,-1,0.0983,-1,0.0209,8,0.5,25,9,17.5,23,-1,0.0066,-1,-0.0103,5,2.5,35,3,0.0682,33,-1,-0.0715,-1,-0.0207,-1,-0.0103],[12,0.5,20,3,0.3443,18,27,1.5,16,5,6.5,14,-1,-0.0123,-1,0.0143,-1,0.0164,-1,0.0359,29,2.5,35,14,0.5,33,3,0.2593,31,-1,-0.0194,-1,0.0104,-1,-0.0431,-1,0.0109],[26,0.5,30,3,0.1091,23,2,0.6905,21,24,0.5,19,4,0.1053,17,-1,-0.0477,-1,-0.02,-1,-0.0144,-1,-0.0045,13,10.5,28,-1,-0.0042,-1,0.0135,21,0.5,35,-1,0.081,-1,0.0205],[5,8.5,30,29,2.5,13,2,0.5702,11,-1,-0.0209,-1,-0.0016,1,0.0612,23,10,7.5,21,-1,-0.0183,-1,0.0189,31,101.5,28,-1,0.0197,-1,0.0822,1,0.1285,35,-1,-0.0068,-1,0.0231],[12,0.5,15,27,1.5,8,-1,-0.0018,10,4.5,13,-1,-0.0334,-1,0.0239,29,2.5,30,14,0.5,28,3,0.2561,26,-1,-0.0182,-1,0.0082,-1,-0.0404,3,0.1892,35,-1,0.0023,-1,0.0615],[8,0.5,25,9,14.5,23,25,0.5,16,29,3.5,14,-1,0.1028,-1,-0.0034,12,0.5,21,-1,0.0155,-1,-0.0028,-1,-0.0034,5,1.5,35,9,4.5,33,-1,-0.0034,-1,-0.0481,-1,-0.0048],[9,4.5,25,4,0.3559,8,-1,-0.0012,5,2.5,23,25,3.5,16,-1,0.1874,28,13.5,21,-1,0.0467,-1,0.2653,-1,0.0178,8,1.5,35,3,0.0682,33,-1,-0.0133,-1,0.0022,-1,-0.0436],[10,3.5,5,-1,-0.0526,5,8.5,30,29,2.5,28,6,0.5,26,2,0.5702,24,3,0.2561,22,-1,-0.0369,-1,-0.011,-1,-0.0023,-1,0.0702,-1,0.0148,11,122.5,35,-1,0.0165,-1,-0.0245],[10,3.5,5,-1,-0.05,13,12.5,20,33,0.0196,18,8,0.5,16,-1,-0.0029,-1,-0.0277,-1,0.0283,12,0.5,25,-1,0.0141,25,2.5,35,29,3.5,33,-1,0.0858,-1,0.0115,-1,-0.0083],[8,1.5,35,13,8.5,8,-1,-0.0072,25,0.5,23,29,3.5,21,5,3.5,19,-1,0.2851,-1,0.0838,-1,0.0044,12,0.5,33,3,0.3889,31,-1,0.0069,-1,0.0375,-1,-0.0039,-1,-0.0228],[1,0.7811,35,10,3.5,8,-1,-0.0475,29,2.5,33,2,0.4659,21,11,110.5,19,-1,-0.0113,-1,-0.0461,5,7.5,31,9,4.5,29,-1,0.0104,-1,-0.0065,-1,0.0104,-1,0.0086,-1,0.0221],[8,0.5,20,9,17.5,18,25,0.5,11,-1,0.0307,12,0.5,16,-1,0.0089,-1,-0.0028,-1,-0.0028,5,1.5,35,9,4.5,28,-1,-0.0028,3,0.0682,33,-1,-0.076,-1,-0.0237,-1,-0.0036],[4,0.6179,35,8,1.5,23,3,0.0313,16,26,0.5,14,-1,-0.0115,-1,-0.0023,9,14.5,21,-1,0.0075,-1,-0.0023,15,1.5,33,4,0.3621,31,-1,-0.0513,-1,-0.0155,-1,-0.0115,-1,0.0276],[10,2.5,5,-1,-0.0676,9,4.5,15,11,122.5,13,-1,0.0134,-1,-0.0174,8,1.5,35,3,0.1091,28,2,0.8803,26,-1,-0.0162,-1,-0.004,33,0.1343,33,-1,0.0005,-1,0.0289,-1,-0.0362],[26,0.5,30,3,0.1207,23,0,0.0244,21,4,0.0545,19,1,0.0071,17,-1,-0.0774,-1,-0.0332,-1,-0.014,-1,-0.003,29,2.5,28,-1,-0.0004,-1,0.0131,21,0.5,35,-1,0.0606,-1,0.0131],[6,1.5,35,1,0.6514,28,10,2.5,11,-1,-0.0631,29,2.5,26,2,0.4659,24,12,0.5,22,-1,-0.0088,-1,-0.0306,-1,0.0001,-1,0.0056,5,9.5,33,-1,0.0061,-1,0.0394,-1,0.1212],[4,0.6094,30,8,0.5,18,9,17.5,16,1,0.0784,14,-1,-0.0033,-1,0.0071,-1,-0.0033,5,1.5,28,15,1.5,26,-1,-0.0388,-1,-0.0033,-1,-0.0041,5,2.5,35,-1,0.0674,-1,0.0161],[9,7.5,25,4,0.3684,13,3,0.1633,11,-1,-0.0104,-1,0.0057,5,2.5,23,6,0.5,21,-1,0.0337,-1,0.1828,-1,0.0089,7,0.25,30,-1,-0.0008,3,0.0877,35,-1,-0.0446,-1,-0.0086],[1,0.9074,35,10,2.5,8,-1,-0.0603,27,2.5,33,5,9.5,26,25,0.5,24,9,17.5,22,-1,0.0119,-1,-0.0098,-1,-0.0063,31,101.5,31,-1,0.0119,-1,-0.0285,-1,0.0119,-1,0.0245],[32,0.1667,35,26,0.5,33,3,0.0313,31,2,0.0729,29,1,0.0322,27,0,0.009,25,4,0.122,23,-1,-0.0829,-1,-0.0511,-1,-0.0346,-1,-0.0168,-1,-0.0032,-1,0.0021,-1,0.0227,-1,0.0511],[13,8.5,20,31,101.5,13,8,0.5,11,-1,-0.0044,-1,-0.0288,5,4.5,18,-1,0.0633,-1,-0.0255,25,1.5,35,29,3.5,33,21,0.5,31,-1,0.1308,-1,0.0407,-1,0.0078,-1,0.0009],[9,4.5,30,11,122.5,28,31,6.5,26,5,2.5,24,4,0.1296,17,-1,-0.0406,10,10.5,22,-1,0.2189,-1,0.0536,-1,0.0094,-1,-0.0126,-1,-0.0169,8,1.5,35,-1,-0.0009,-1,-0.032],[6,0.5,35,5,9.5,33,29,2.5,31,11,112.5,19,0,0.1995,17,-1,-0.0108,-1,0.0018,14,0.5,29,4,0.3333,27,-1,-0.0305,-1,0.0101,-1,-0.0552,-1,0.0074,-1,0.0083,-1,0.0208],[1,0.9074,35,10,2.5,8,-1,-0.0557,27,2.5,33,2,1.0044,31,7,0.25,19,-1,-0.001,3,0.1091,29,9,4.5,27,-1,-0.0146,-1,-0.0405,-1,-0.006,-1,0.0063,-1,0.0105,-1,0.0215],[9,17.5,35,25,0.5,23,13,4.5,11,-1,-0.0002,29,3.5,21,21,0.5,19,-1,0.1197,-1,0.0465,-1,0.0005,5,8.5,33,29,2.5,31,-1,-0.0072,-1,0.0078,-1,0.008,-1,-0.0101],[32,0.1667,35,10,3.5,13,3,0.0313,11,-1,-0.0638,-1,0.0164,13,8.5,18,-1,-0.0048,25,1.5,23,-1,0.0204,1,0.5433,28,-1,-0.0021,11,106.5,33,-1,0.0173,-1,0.004,-1,0.041],[4,0.6179,35,8,1.5,23,3,0.3443,21,7,0.25,19,9,14.5,17,-1,0.0036,-1,-0.0036,-1,-0.008,-1,0.0082,4,0.122,28,-1,-0.0458,13,16.5,33,-1,-0.0269,-1,-0.008,-1,0.0174],[6,1.5,35,10,1.5,8,-1,-0.0964,27,2.5,33,22,1.5,31,0,0.2215,29,3,0.1379,27,9,4.5,25,-1,-0.0162,-1,-0.0395,-1,-0.0071,-1,0.0019,-1,0.0011,-1,0.0095,-1,0.0716],[11,129.5,25,1,0.8518,23,9,4.5,11,-1,0.0066,8,0.5,16,-1,0.0006,0,0.2916,21,-1,-0.0191,-1,-0.0051,-1,0.0189,10,11.5,30,-1,0.0247,3,0.2625,35,-1,-0.0535,-1,-0.015],[10,1.5,5,-1,-0.0961,9,17.5,35,25,0.5,28,13,4.5,16,-1,0.0011,29,3.5,26,11,111.5,24,-1,0.045,-1,0.1288,-1,0.0003,13,10.5,33,-1,-0.0074,-1,0.0021,-1,-0.0085],[0,0.9663,35,33,0.1479,33,11,111.5,11,-1,0.0007,10,11.5,16,-1,0.0054,14,0.5,31,4,0.3134,29,3,0.0,27,-1,-0.0587,-1,-0.0135,-1,0.0054,-1,-0.0503,-1,0.0118,-1,0.0267],[32,0.1667,25,10,3.5,13,3,0.0313,11,-1,-0.0606,-1,0.0144,6,0.5,23,8,1.5,21,-1,0.0005,-1,-0.0152,-1,0.0155,21,0.5,35,16,0.5,33,-1,0.2205,-1,0.0172,-1,0.0172],[10,1.5,5,-1,-0.0955,4,0.6179,35,22,1.5,33,0,0.2237,31,3,0.1296,29,4,0.0545,27,31,55.0,25,-1,-0.0726,-1,-0.0285,-1,-0.0116,-1,-0.0031,-1,0.0043,-1,0.0013,-1,0.0148],[9,17.5,35,25,0.5,23,13,4.5,11,-1,0.0008,29,3.5,21,21,0.5,19,-1,0.0815,-1,0.0314,-1,-0.0005,5,9.5,28,-1,-0.0026,1,0.357,33,-1,-0.0028,-1,0.0228,-1,-0.0078],[33,0.1479,35,11,122.5,18,9,7.5,11,-1,0.0048,7,0.75,16,-1,-0.0018,-1,-0.0345,10,11.5,23,-1,0.0052,14,0.5,33,3,0.3387,31,-1,-0.025,-1,0.0052,-1,-0.0567,-1,0.011],[10,1.5,5,-1,-0.0951,26,0.5,30,3,0.1296,28,5,1.5,16,-1,-0.032,29,4.5,26,11,124.5,24,-1,-0.0016,-1,-0.0316,-1,-0.0171,-1,0.002,21,0.5,35,-1,0.0424,-1,0.0071],[0,0.8931,30,33,0.0196,28,4,0.3333,26,7,0.75,24,9,17.5,22,8,0.5,20,-1,-0.0013,-1,-0.0121,-1,-0.0161,-1,-0.0285,-1,0.0022,-1,0.008,12,0.5,35,-1,0.0361,-1,0.0094],[10,1.5,5,-1,-0.0946,27,2.5,10,-1,-0.0005,32,0.0,30,3,0.0,28,4,0.122,26,29,4.5,24,-1,-0.0166,-1,-0.07,-1,0.0045,-1,0.0149,21,0.5,35,-1,0.1217,-1,0.0345],[5,11.5,15,33,0.0196,8,-1,-0.0015,29,4.5,13,-1,0.0306,-1,0.0041,1,0.1111,20,-1,-0.0101,21,0.5,35,11,117.5,33,13,7.5,31,-1,0.0035,-1,0.0668,-1,0.0035,-1,0.0091],[1,1.2465,35,10,1.5,8,-1,-0.0941,6,0.5,33,8,1.5,16,-1,0.0003,13,16.5,26,15,0.5,24,-1,-0.0419,-1,-0.0061,4,0.1143,31,-1,-0.044,-1,-0.0061,-1,0.0126,-1,0.0314],[9,4.5,35,5,2.5,23,4,0.2037,11,-1,-0.0347,15,1.5,16,-1,0.0363,22,0.5,21,-1,0.2756,-1,0.1023,11,130.5,28,-1,0.0029,10,9.5,33,-1,0.0267,-1,-0.0537,-1,-0.0011],[10,1.5,5,-1,-0.0936,9,14.5,25,25,0.5,23,5,6.5,21,10,11.5,19,-1,0.0048,-1,0.0624,-1,-0.0133,-1,0.0008,31,8.5,30,-1,-0.0054,5,6.5,35,-1,0.0507,-1,-0.0466],[22,1.5,15,0,0.2237,13,3,0.1379,11,-1,-0.0159,-1,-0.0021,-1,0.0038,31,116.5,25,3,0.6,23,-1,0.0007,-1,0.0569,1,0.04,30,-1,-0.0057,16,0.5,35,-1,0.0942,-1,0.0274],[5,11.5,15,33,0.1479,8,-1,-0.0012,3,0.2115,13,-1,0.0062,-1,0.0418,1,0.1111,25,14,0.5,23,-1,-0.0318,-1,0.0025,21,0.5,35,11,117.5,33,-1,0.0455,-1,0.0031,-1,0.0081],[4,0.7046,35,10,1.5,8,-1,-0.0929,27,2.5,33,22,1.5,31,0,0.2215,29,9,4.5,22,-1,-0.0055,3,0.1379,27,-1,-0.0342,-1,-0.0055,-1,0.0007,-1,0.0008,-1,0.0066,-1,0.0278],[12,0.5,20,28,3.5,8,-1,-0.0073,29,4.5,13,-1,0.01,14,0.5,18,-1,-0.0356,-1,-0.0005,14,0.5,30,3,0.2561,28,-1,-0.0061,-1,0.0096,10,16.5,35,-1,0.0135,-1,-0.0338],[1,0.9074,25,0,0.6269,23,23,1.5,21,4,0.3443,19,14,0.5,17,-1,-0.0129,-1,-0.0026,-1,0.0011,-1,0.0021,-1,0.006,11,117.5,35,5,10.5,33,-1,0.0152,-1,0.0531,-1,0.006],[32,0.1667,25,10,2.5,13,3,0.0313,11,-1,-0.0745,-1,0.0121,26,0.5,23,10,7.5,21,-1,-0.0102,-1,0.0005,-1,0.0111,21,0.5,35,16,0.5,33,-1,0.1485,-1,0.0121,-1,0.0121],[6,1.5,35,27,1.5,13,3,0.3443,11,-1,-0.0031,-1,0.012,12,0.5,23,29,4.5,21,-1,0.0137,-1,-0.0007,29,2.5,33,14,0.5,31,-1,0.0001,-1,-0.0362,-1,0.0135,-1,0.0442],[0,0.9663,25,5,11.5,23,29,2.5,21,11,112.5,14,-1,-0.0005,14,0.5,19,-1,-0.0055,-1,-0.0451,-1,0.0042,-1,0.0064,5,8.5,35,5,3.5,33,-1,0.0747,-1,0.0086,-1,0.0513],[10,1.5,5,-1,-0.0918,4,0.6179,25,8,1.5,13,-1,0.0002,4,0.0545,18,-1,-0.0387,13,16.5,23,-1,-0.0216,-1,-0.0046,5,2.5,35,9,1.5,33,-1,0.005,-1,0.0599,-1,0.0054],[5,3.5,30,3,0.3443,28,29,2.5,26,8,0.5,14,-1,0.0029,9,4.5,19,-1,-0.0073,0,0.1979,24,-1,-0.0448,-1,-0.0087,-1,0.0121,-1,0.0241,11,129.5,35,-1,-0.0003,-1,-0.0209],[13,3.5,10,11,101.5,8,-1,-0.0023,-1,-0.0396,25,0.5,25,13,4.5,18,-1,0.0016,29,3.5,23,-1,0.0356,-1,-0.0024,9,14.5,30,-1,0.0005,3,0.0313,35,-1,-0.0358,-1,-0.0062],[10,1.5,5,-1,-0.0911,5,3.5,35,3,0.3443,33,29,2.5,31,8,0.5,19,-1,0.0028,9,4.5,24,-1,-0.0064,0,0.1979,29,-1,-0.0423,-1,-0.0079,-1,0.0107,-1,0.0211,-1,-0.0012],[5,10.5,15,31,5.5,8,-1,-0.0016,1,0.1382,13,-1,0.0012,-1,0.0692,15,0.5,30,11,135.5,28,9,16.5,26,-1,0.0157,-1,-0.0143,-1,-0.0543,14,0.5,35,-1,-0.0356,-1,0.0011],[4,0.7046,35,22,1.5,18,9,4.5,11,-1,0.0026,3,0.1458,16,-1,-0.0188,-1,0.0018,31,101.5,23,-1,0.0002,1,0.0291,33,14,0.5,31,-1,-0.0431,-1,-0.0022,-1,0.011,-1,0.0221],[5,3.5,35,9,4.5,18,4,0.2037,11,-1,-0.021,25,2.5,16,-1,0.1359,-1,0.0287,31,8.5,33,3,0.1207,31,5,2.5,29,-1,-0.0518,-1,-0.0137,-1,0.0039,-1,0.0321,-1,-0.0011],[1,1.2465,30,10,1.5,8,-1,-0.0902,0,0.6269,28,23,1.5,26,4,0.3443,24,3,0.1296,22,-1,-0.0114,-1,-0.0021,-1,0.001,-1,0.0024,-1,0.0055,5,3.5,35,-1,0.0931,-1,0.0143],[13,3.5,10,11,101.5,8,-1,-0.0022,-1,-0.0371,25,0.5,35,13,13.5,28,9,13.5,26,2,0.1176,24,-1,-0.0213,-1,0.073,-1,0.0111,5,3.5,33,-1,0.1129,-1,-0.0323,-1,-0.0005],[32,0.1667,25,22,1.5,23,0,0.0519,21,4,0.1803,19,3,0.0313,17,-1,-0.0451,-1,-0.0133,-1,-0.0043,-1,0.0011,-1,0.0011,21,0.5,35,16,0.5,33,-1,0.1163,-1,0.0099,-1,0.0099],[5,11.5,25,33,0.0196,8,-1,-0.0011,11,118.5,13,-1,0.003,1,0.0291,18,-1,0.0048,13,15.5,23,-1,0.0761,-1,0.0274,2,0.4321,35,9,13.5,33,-1,0.0009,-1,-0.0389,-1,0.0129],[13,19.5,35,4,0.7046,33,31,101.5,21,14,0.5,14,-1,0.0014,12,0.5,19,-1,0.0016,-1,-0.0189,5,6.5,26,-1,0.0186,14,0.5,31,-1,-0.0297,-1,0.0152,-1,0.0378,-1,0.0051],[27,1.5,20,10,7.5,8,-1,-0.0255,14,0.5,13,-1,0.0013,12,0.5,18,-1,-0.0003,-1,-0.0205,5,2.5,30,28,17.5,28,-1,0.0122,-1,0.0748,12,0.5,35,-1,0.0047,-1,-0.0062],[5,10.5,30,29,2.5,18,14,0.5,11,-1,0.0005,12,0.5,16,-1,0.005,-1,-0.0314,11,118.5,28,29,3.5,26,-1,0.0397,-1,-0.0006,-1,0.0207,1,1.0887,35,-1,0.0035,-1,0.0597],[13,8.5,5,-1,-0.0024,25,1.5,35,13,11.5,23,1,0.357,16,-1,0.0204,16,1.5,21,-1,0.1139,-1,0.0443,5,3.5,33,4,0.1803,31,-1,-0.0332,-1,0.0742,-1,-0.0133,-1,0.0001],[10,1.5,5,-1,-0.0892,0,0.6269,10,-1,-0.0004,21,0.5,35,11,104.5,33,16,0.5,31,5,8.5,29,9,6.5,27,-1,0.0941,-1,0.0024,-1,0.1987,-1,0.0254,-1,0.0024,-1,0.0024],[5,2.5,35,3,0.3333,28,10,16.5,11,-1,0.0132,8,0.5,16,-1,0.0042,9,4.5,21,-1,-0.0078,3,0.0,26,-1,-0.0599,-1,-0.0157,8,0.5,33,-1,0.0564,-1,0.0143,-1,-0.0008],[10,1.5,5,-1,-0.0883,5,10.5,10,-1,-0.0006,1,1.0887,35,13,3.5,18,-1,-0.0203,10,16.5,28,26,0.5,26,-1,-0.0118,-1,0.0268,11,135.5,33,-1,0.0108,-1,-0.0512,-1,0.0503],[5,3.5,35,9,4.5,18,4,0.2195,11,-1,-0.0175,15,1.5,16,-1,0.0194,-1,0.0731,3,0.1091,33,31,8.5,31,5,2.5,29,-1,-0.0478,-1,-0.0058,-1,-0.0058,-1,0.004,-1,-0.0011],[7,0.25,10,0,0.8931,8,-1,0.0007,-1,0.0153,5,4.5,25,9,8.5,23,31,6.5,21,-1,-0.0009,-1,-0.0283,-1,-0.0073,11,113.5,30,-1,-0.0083,10,10.5,35,-1,-0.0009,-1,-0.0405],[5,2.5,35,3,0.3231,28,10,16.5,11,-1,0.0113,8,0.5,16,-1,0.0038,9,4.5,21,-1,-0.007,3,0.0,26,-1,-0.0553,-1,-0.0154,8,0.5,33,-1,0.042,-1,0.0113,-1,-0.0007],[13,3.5,10,16,1.5,8,-1,-0.0162,-1,0.0028,25,0.5,30,13,13.5,23,13,4.5,21,-1,0.001,-1,0.0269,5,3.5,28,-1,0.0771,-1,-0.0291,9,14.5,35,-1,0.0005,-1,-0.0097],[8,2.5,30,5,2.5,28,3,0.3387,16,10,16.5,14,-1,0.0115,-1,-0.0019,8,0.5,26,22,1.5,24,-1,0.0265,-1,0.0621,-1,0.012,-1,-0.0006,2,0.0439,35,-1,-0.0591,-1,-0.0093],[22,1.5,5,-1,-0.0025,31,116.5,10,-1,0.0006,14,0.5,30,1,0.0322,18,-1,-0.0344,5,4.5,28,21,0.5,26,-1,0.1473,-1,0.0187,-1,-0.0052,19,1.5,35,-1,0.0356,-1,0.1217],[0,0.0312,5,-1,-0.0028,31,8.5,10,-1,-0.0003,14,0.5,35,21,0.5,33,5,2.5,26,0,0.0519,24,-1,0.0548,-1,0.2702,1,0.1348,31,-1,0.0142,-1,0.1236,-1,-0.001,-1,0.0546],[5,11.5,20,31,138.5,8,-1,-0.0005,19,1.5,18,23,1.5,16,-1,-0.02,-1,0.0928,-1,0.0926,0,0.2575,25,-1,0.0007,19,0.5,35,1,0.5861,33,-1,0.0333,-1,0.0908,-1,0.0088],[10,1.5,5,-1,-0.0873,13,10.5,35,31,101.5,13,-1,-0.0028,5,4.5,33,21,0.5,26,1,0.0256,24,-1,-0.0199,-1,0.1524,14,0.5,31,-1,0.0001,-1,0.0831,-1,-0.0179,-1,0.0013],[1,0.3857,5,-1,-0.0012,21,0.5,35,11,107.5,33,16,0.5,31,5,9.5,29,5,3.5,22,-1,0.0004,1,0.5389,27,-1,0.0048,-1,0.0766,-1,0.1368,-1,0.0129,-1,0.0004,-1,0.0004],[10,1.5,5,-1,-0.0863,7,0.75,15,9,1.5,13,-1,0.0086,-1,-0.0,4,0.1373,30,3,0.0,28,0,0.009,26,-1,-0.0799,-1,-0.0365,-1,-0.0181,13,16.5,35,-1,-0.0171,-1,-0.003],[5,2.5,35,3,0.1556,28,9,4.5,16,4,0.1296,14,-1,-0.0597,-1,-0.0002,31,8.5,26,1,0.3857,24,-1,-0.0504,-1,-0.0121,-1,-0.0002,8,0.5,33,-1,0.0109,-1,-0.0002,-1,-0.0007],[9,17.5,30,25,0.5,18,11,102.5,11,-1,0.006,10,11.5,16,-1,0.0044,-1,0.0464,9,14.5,23,-1,0.0004,3,0.0313,28,-1,-0.0289,-1,-0.0047,4,0.3684,35,-1,-0.0146,-1,0.0027],[5,2.5,35,9,4.5,23,31,7.5,21,4,0.1296,14,-1,-0.0285,21,0.5,19,-1,0.0646,-1,0.0097,-1,-0.0596,3,0.1091,33,31,8.5,31,-1,-0.0414,-1,-0.0091,-1,0.0055,-1,-0.0007],[32,0.1667,25,10,7.5,23,14,0.5,16,1,0.0256,14,-1,-0.0423,-1,-0.004,3,0.0313,21,-1,-0.0153,-1,0.0079,-1,0.0005,21,0.5,35,16,0.5,33,-1,0.0913,-1,0.0094,-1,0.0079],[13,3.5,10,11,101.5,8,-1,-0.0017,-1,-0.0335,25,0.5,35,13,13.5,28,13,4.5,21,-1,-0.0,29,3.5,26,-1,0.034,-1,0.001,5,3.5,33,-1,0.06,-1,-0.0279,-1,-0.0003],[13,10.5,35,31,7.5,8,-1,-0.0027,5,6.5,33,21,0.5,26,1,0.0164,19,-1,-0.0309,5,2.5,24,-1,0.1544,-1,0.0377,14,0.5,31,-1,-0.001,-1,0.068,-1,-0.0261,-1,0.0013],[5,2.5,35,28,17.5,33,8,0.5,16,3,0.2561,14,-1,0.0008,-1,0.0154,9,4.5,21,-1,0.0008,3,0.0682,31,31,7.5,29,-1,-0.0564,-1,-0.0217,-1,-0.0046,-1,0.0552,-1,-0.0006],[5,10.5,25,31,138.5,18,10,3.5,11,-1,-0.0321,33,0.0196,16,-1,-0.0011,-1,0.0062,3,0.0313,23,-1,-0.0131,-1,0.0593,31,120.5,35,13,3.5,33,-1,-0.0173,-1,0.0059,-1,-0.032],[3,0.4667,20,0,0.0312,18,1,0.0612,16,14,0.5,14,-1,-0.0269,-1,-0.0056,-1,-0.0013,-1,0.0007,5,3.5,35,9,7.5,33,3,0.6,31,-1,0.0039,-1,0.0483,-1,0.0768,-1,0.0039],[13,10.5,35,31,7.5,8,-1,-0.0025,5,6.5,33,21,0.5,26,1,0.117,24,5,3.5,22,-1,0.0595,-1,-0.022,-1,0.1584,14,0.5,31,-1,-0.0008,-1,0.0568,-1,-0.0236,-1,0.0013],[5,2.5,35,9,4.5,23,31,7.5,21,4,0.1296,14,-1,-0.0273,21,0.5,19,-1,0.0541,-1,0.0073,-1,-0.0561,3,0.1091,33,31,8.5,31,-1,-0.0371,-1,-0.0077,-1,0.0046,-1,-0.0006],[8,2.5,20,5,3.5,18,13,16.5,11,-1,0.0003,4,0.2383,16,-1,-0.0077,-1,0.0207,-1,-0.0008,13,16.5,30,0,0.2359,28,-1,-0.085,-1,-0.0083,4,0.1143,35,-1,-0.0574,-1,-0.0083],[20,1.5,5,-1,-0.001,9,14.5,35,19,1.5,18,28,13.5,16,-1,-0.001,-1,0.0203,5,2.5,28,3,0.3281,26,-1,0.0168,-1,0.0636,31,125.5,33,-1,0.0056,-1,0.0898,-1,-0.0032],[5,11.5,10,31,131.5,8,-1,-0.0005,-1,0.0206,2,0.4321,25,9,13.5,18,-1,0.0012,2,0.1389,23,-1,-0.0611,-1,-0.0036,19,0.5,35,0,0.2794,33,-1,0.0128,-1,0.0522,-1,0.0033],[11,129.5,5,-1,0.0004,10,11.5,15,1,0.0256,13,-1,0.001,-1,0.0332,5,3.5,30,4,0.2727,28,1,0.5954,26,-1,-0.0611,-1,-0.0054,-1,0.024,25,3.5,35,-1,-0.0167,-1,-0.0496],[10,1.5,5,-1,-0.0844,27,3.5,30,26,0.5,18,10,7.5,16,-1,-0.0092,-1,0.0004,21,0.5,28,10,5.5,26,-1,0.1058,-1,0.0273,-1,0.0044,3,0.2838,35,-1,-0.0029,-1,0.0401],[32,0.0,15,10,2.5,13,3,0.0313,11,-1,-0.0872,-1,0.0061,-1,-0.0,22,0.5,20,-1,0.109,10,2.5,25,-1,0.1478,19,0.5,30,-1,0.0435,5,2.5,35,-1,0.0584,-1,0.0061],[22,1.5,5,-1,-0.0023,3,0.6,35,31,104.5,23,11,138.5,16,-1,0.0004,23,1.5,21,-1,0.0003,-1,-0.0442,1,0.04,33,14,0.5,31,-1,-0.028,-1,0.0063,-1,0.0191,-1,0.0394],[0,0.6269,15,23,1.5,13,0,0.3009,11,-1,-0.0034,-1,0.0019,-1,0.0019,21,0.5,35,11,104.5,33,16,0.5,31,9,6.5,29,-1,0.1037,-1,0.0153,-1,0.0217,-1,0.0019,-1,0.0019],[8,3.5,35,5,2.5,33,28,17.5,31,8,0.5,24,11,127.5,22,3,0.2561,20,-1,0.0007,-1,0.0115,-1,0.0433,9,4.5,29,-1,0.0007,-1,-0.0109,-1,0.0446,-1,-0.0007,-1,-0.0637],[5,8.5,15,31,5.5,8,-1,-0.0017,0,0.0573,13,-1,-0.0032,-1,0.0303,11,141.5,35,0,0.4377,23,-1,-0.0,21,0.5,33,16,0.5,31,-1,0.0806,-1,0.02,-1,0.0058,-1,-0.04],[5,11.5,35,17,0.5,8,-1,0.0015,25,3.5,28,4,0.6636,26,13,3.5,24,2,0.5743,22,-1,-0.043,-1,-0.0046,-1,0.0003,-1,0.0598,11,129.5,33,-1,-0.0051,-1,-0.0441,-1,0.004],[20,1.5,15,1,0.5954,8,-1,-0.0022,18,0.5,13,-1,0.0168,-1,0.001,9,14.5,35,5,2.5,33,29,5.5,31,7,0.75,29,-1,0.0187,-1,-0.0089,-1,-0.0495,-1,0.0023,-1,-0.0031],[8,3.5,35,27,3.5,18,22,1.5,11,-1,-0.0026,3,0.6,16,-1,0.0005,-1,0.034,3,0.2838,33,4,0.2625,31,31,104.5,29,-1,-0.0302,-1,0.001,-1,0.016,-1,0.035,-1,-0.0615],[10,1.5,5,-1,-0.0824,5,7.5,20,33,0.0,13,-1,-0.0017,11,151.5,18,-1,0.0064,-1,0.0863,11,129.5,35,1,0.18,28,-1,-0.0037,21,0.5,33,-1,0.0185,-1,0.0026,-1,-0.0228],[5,3.5,20,1,1.0887,18,0,0.5026,16,17,0.5,14,-1,0.0021,-1,-0.0083,-1,0.0141,-1,0.0569,7,0.75,35,13,4.5,28,-1,-0.0092,5,6.5,33,-1,-0.0026,-1,0.0025,-1,-0.0183],[25,0.5,35,13,4.5,8,-1,-0.002,13,13.5,28,29,3.5,26,11,115.5,24,16,1.5,22,-1,0.0518,-1,0.0094,-1,0.136,-1,0.0011,5,3.5,33,-1,0.0475,-1,-0.0263,-1,-0.0006],[13,10.5,35,25,0.5,23,13,4.5,11,-1,-0.0018,1,0.2801,16,-1,0.0012,11,111.5,21,-1,0.0224,-1,0.1095,33,0.0196,33,3,0.1379,31,-1,-0.0172,-1,-0.0029,-1,0.0155,-1,0.001],[20,1.5,5,-1,-0.001,9,14.5,35,14,0.5,23,10,8.5,16,-1,-0.0159,11,130.5,21,-1,0.0084,-1,-0.0173,31,101.5,33,9,1.5,31,-1,0.0216,-1,-0.0048,-1,0.0349,-1,-0.0026],[10,1.5,5,-1,-0.0811,27,3.5,25,26,0.5,13,-1,-0.0004,21,0.5,23,10,6.5,21,-1,0.0714,-1,0.0219,-1,0.0035,3,0.2838,35,28,24.5,33,-1,0.006,-1,-0.0277,-1,0.0306],[8,3.5,35,5,3.5,8,-1,0.0015,11,129.5,28,5,7.5,16,-1,-0.0026,1,0.18,21,-1,-0.0037,21,0.5,26,-1,0.0163,-1,0.0022,10,10.5,33,-1,0.0122,-1,-0.0246,-1,-0.0594],[0,0.9663,20,1,0.3857,13,25,4.5,11,-1,-0.0008,-1,-0.0113,21,0.5,18,-1,0.0045,-1,0.0001,5,8.5,30,5,3.5,28,-1,0.0465,-1,0.0045,16,0.5,35,-1,0.0625,-1,0.0164],[32,0.0,20,10,2.5,13,3,0.0313,11,-1,-0.0856,-1,0.005,25,0.5,18,-1,0.0023,-1,-0.0007,27,2.5,25,-1,0.005,21,0.5,35,13,20.5,33,-1,0.0374,-1,0.1461,-1,0.005],[18,0.5,35,15,1.5,28,22,1.5,21,0,0.2916,19,25,0.5,17,-1,0.0048,-1,-0.0142,-1,0.021,8,0.5,26,-1,0.0061,-1,-0.006,11,138.5,33,-1,0.0082,-1,0.069,-1,-0.0009],[13,10.5,35,31,7.5,8,-1,-0.0022,5,4.5,28,21,0.5,21,1,0.0164,19,-1,-0.0378,-1,0.0802,14,0.5,26,-1,-0.0022,-1,0.0482,14,0.5,33,-1,-0.0235,-1,0.0258,-1,0.0009],[14,0.5,15,10,7.5,13,1,0.0037,11,-1,-0.0478,-1,-0.0081,-1,0.0019,31,55.0,30,12,0.5,23,-1,0.0017,10,11.5,28,-1,0.0052,-1,-0.0254,3,0.0313,35,-1,-0.0069,-1,0.034],[4,0.7046,20,0,0.0312,18,3,0.1892,16,4,0.0545,14,-1,-0.0233,-1,-0.0044,-1,-0.001,-1,0.0005,9,3.5,30,28,10.5,28,-1,0.0394,-1,0.0063,17,0.5,35,-1,0.0099,-1,0.0588],[5,11.5,30,31,131.5,8,-1,-0.0005,19,1.5,18,1,0.045,16,-1,-0.0155,-1,0.0352,28,9.5,28,24,0.5,26,-1,-0.015,-1,0.0586,-1,0.1123,31,131.5,35,-1,0.004,-1,-0.0518],[18,0.5,5,-1,0.0016,31,107.5,15,11,123.5,13,-1,-0.0007,-1,-0.0124,14,0.5,35,21,0.5,28,1,0.0784,26,-1,0.0055,-1,0.0689,0,0.0386,33,-1,-0.0396,-1,0.0006,-1,0.03],[13,8.5,5,-1,-0.0016,25,1.5,35,21,0.5,23,4,0.0545,16,-1,-0.0371,11,124.5,21,-1,0.0344,-1,0.1329,13,11.5,33,5,4.5,31,-1,0.001,-1,0.0293,-1,-0.0161,-1,-0.0002],[0,0.2021,5,-1,-0.0011,21,0.5,35,13,14.5,13,-1,-0.0,11,111.5,33,16,0.5,26,1,0.5016,24,-1,0.0186,-1,0.0931,25,3.5,31,-1,0.0323,-1,0.0077,-1,-0.0,-1,-0.0],[8,3.5,35,5,3.5,33,13,16.5,16,8,0.5,14,-1,0.0033,-1,-0.0079,4,0.2195,21,-1,-0.0082,15,1.5,26,-1,0.0097,5,1.5,31,-1,0.0919,-1,0.0252,-1,-0.0008,-1,-0.0569],[20,1.5,25,1,0.8043,8,-1,-0.0015,5,4.5,23,19,0.5,21,28,7.5,19,-1,0.1434,-1,0.036,-1,0.0138,-1,0.0026,13,20.5,30,-1,0.0008,11,126.5,35,-1,0.0201,-1,-0.0415],[7,0.75,10,9,1.5,8,-1,0.0068,-1,-0.0001,4,0.1373,30,3,0.0313,28,0,0.009,26,1,0.0071,24,-1,-0.0945,-1,-0.053,-1,-0.0312,-1,-0.0144,28,4.5,35,-1,-0.0144,-1,-0.0023],[14,0.5,10,10,8.5,8,-1,-0.0127,-1,0.0019,31,55.0,30,12,0.5,18,-1,0.0014,10,11.5,23,-1,0.0047,0,0.2794,28,-1,-0.0346,-1,-0.0117,3,0.0313,35,-1,-0.0059,-1,0.0291],[18,0.5,10,1,0.6657,8,-1,0.0004,-1,0.0125,15,1.5,30,26,0.5,28,21,0.5,26,11,107.5,24,-1,0.0087,-1,-0.0082,-1,-0.0017,-1,0.09,11,113.5,35,-1,-0.0121,-1,0.018],[3,0.4667,5,-1,-0.0002,5,3.5,25,9,7.5,18,3,0.6,16,-1,0.0029,-1,0.0351,25,2.5,23,-1,0.0353,-1,0.0946,9,1.5,35,12,0.5,33,-1,0.0401,-1,0.0029,-1,0.0029],[5,11.5,5,-1,-0.0004,28,21.5,35,10,16.5,28,11,114.5,16,-1,-0.0132,13,10.5,21,-1,-0.0745,1,0.0037,26,-1,-0.0227,-1,0.0452,11,125.5,33,-1,0.0082,-1,-0.0331,-1,0.0487],[33,0.1479,25,0,0.2021,23,8,0.5,11,-1,-0.0005,9,4.5,16,-1,-0.0033,29,2.5,21,-1,-0.0194,-1,-0.0033,-1,0.001,3,0.2115,35,29,4.5,33,-1,0.0125,-1,0.0018,-1,0.0233],[5,2.5,35,3,0.3333,8,-1,0.0005,14,0.5,33,4,0.0,16,-1,0.0072,24,0.5,31,9,3.5,24,-1,0.0225,23,0.5,29,-1,0.0972,-1,0.0479,-1,0.0225,-1,0.0072,-1,-0.0006],[10,1.5,5,-1,-0.0781,31,139.5,10,-1,-0.0001,5,7.5,30,8,1.5,28,11,152.5,26,0,0.0244,24,-1,-0.0045,-1,0.0721,-1,0.0933,-1,-0.0791,14,0.5,35,-1,-0.0755,-1,0.0013],[18,0.5,35,15,1.5,28,1,0.4815,26,2,0.1616,24,1,0.0037,22,0,0.0181,20,-1,-0.0322,-1,-0.0133,-1,-0.0046,-1,0.0002,-1,0.007,11,138.5,33,-1,0.0067,-1,0.0562,-1,-0.0008],[13,1.5,25,11,101.5,18,2,0.3415,16,30,0.5,14,-1,-0.0201,-1,-0.0673,-1,-0.002,2,0.561,23,-1,-0.0879,-1,-0.0217,9,19.5,30,-1,0.0001,18,1.5,35,-1,0.0785,-1,-0.0192],[5,12.5,10,31,5.5,8,-1,-0.0007,-1,0.004,1,0.105,25,4,0.1915,23,32,0.0,21,-1,-0.0373,-1,-0.0154,-1,-0.0007,0,0.2794,35,11,110.5,33,-1,0.0144,-1,-0.0007,-1,0.0487],[0,0.5251,5,-1,-0.0005,23,1.5,30,17,1.5,28,11,109.5,26,30,0.5,19,-1,0.0282,21,0.5,24,-1,0.0245,-1,0.0019,-1,0.0009,-1,0.0009,13,19.5,35,-1,0.0009,-1,0.0293],[5,3.5,30,31,123.5,23,13,16.5,11,-1,-0.0008,4,0.0769,21,3,0.1091,19,-1,-0.0548,-1,-0.0006,-1,0.0127,16,0.5,28,-1,0.0582,-1,-0.0006,7,0.75,35,-1,-0.0004,-1,-0.0161],[8,3.5,35,18,0.5,8,-1,0.0014,31,107.5,28,5,7.5,26,14,0.5,19,-1,-0.0009,12,0.5,24,-1,-0.0031,-1,-0.0161,-1,0.0022,0,0.0312,33,-1,-0.0073,-1,0.0179,-1,-0.0546],[20,1.5,5,-1,-0.0009,9,14.5,20,11,159.5,13,-1,0.0027,0,0.5251,18,-1,0.0082,-1,0.1046,13,7.5,35,28,10.5,28,-1,-0.0026,0,0.2794,33,-1,0.0067,-1,0.1113,-1,-0.0603],[25,4.5,35,13,20.5,8,-1,-0.0002,5,2.5,18,4,0.2195,16,-1,-0.008,-1,0.0907,29,3.5,23,-1,0.0345,3,0.1296,28,-1,-0.0115,16,0.5,33,-1,0.0312,-1,-0.0001,-1,-0.0051],[8,2.5,20,5,3.5,18,9,8.5,11,-1,0.0061,31,8.5,16,-1,-0.0022,-1,0.0168,-1,-0.0008,13,16.5,30,0,0.2359,28,-1,-0.083,-1,-0.0063,4,0.1143,35,-1,-0.0508,-1,-0.0063],[7,0.25,5,-1,0.0005,5,4.5,10,-1,-0.0007,11,113.5,25,15,1.5,18,-1,-0.0046,3,0.1091,23,-1,-0.0549,-1,-0.006,28,9.5,30,-1,-0.0426,5,6.5,35,-1,-0.0355,-1,-0.0007],[10,1.5,5,-1,-0.0763,32,0.0,10,-1,-0.0001,22,0.5,15,-1,0.0867,10,2.5,20,-1,0.141,19,0.5,25,-1,0.0367,5,2.5,35,31,110.5,33,-1,0.0966,-1,0.0043,-1,0.0043],[22,1.5,35,16,1.5,28,32,0.1667,26,0,0.0573,24,4,0.1803,22,3,0.0313,20,-1,-0.0345,-1,-0.0079,-1,-0.0011,-1,0.0039,-1,0.0385,4,0.3,33,-1,-0.0406,-1,-0.0046,-1,0.0006],[28,9.5,20,10,7.5,18,24,0.5,11,-1,-0.0284,11,120.5,16,-1,-0.0134,-1,0.0332,-1,0.0,31,5.5,35,12,0.5,28,-1,0.0037,10,11.5,33,-1,0.009,-1,-0.0196,-1,0.0092],[29,5.5,10,33,0.0568,8,-1,-0.0002,-1,0.0059,3,0.253,35,23,0.5,28,4,0.0,26,3,0.0313,24,-1,-0.0824,-1,-0.0074,-1,0.0076,5,2.5,33,-1,-0.0436,-1,-0.0086,-1,0.0215],[28,25.5,35,27,3.5,18,22,1.5,16,30,0.5,14,-1,0.0047,-1,-0.0038,-1,0.0006,3,0.2838,33,31,6.5,31,20,0.5,29,-1,-0.0243,-1,0.0133,-1,0.0174,-1,0.0314,-1,-0.0179],[5,11.5,5,-1,-0.0003,28,21.5,35,31,131.5,33,9,12.5,26,0,0.2877,19,-1,0.0017,19,0.5,24,-1,0.0504,-1,0.0099,4,0.1642,31,-1,-0.0432,-1,0.0008,-1,-0.0517,-1,0.0462],[18,0.5,35,1,0.6514,8,-1,0.0004,19,0.5,33,12,0.5,31,16,0.5,24,9,6.5,22,-1,0.1444,-1,0.0112,28,8.5,29,-1,0.08,-1,0.0076,-1,0.0052,-1,0.0052,-1,-0.0007],[20,1.5,35,25,0.5,28,5,6.5,26,13,9.5,19,2,0.8214,17,-1,-0.0008,-1,0.019,13,13.5,24,-1,0.0688,-1,0.0212,-1,-0.007,13,12.5,33,-1,-0.0056,-1,0.0003,-1,0.0012],[25,3.5,5,-1,0.0006,11,141.5,30,13,19.5,28,5,4.5,26,28,15.5,24,11,120.5,22,-1,0.0068,-1,-0.026,-1,0.0554,-1,-0.01,-1,0.0045,4,0.4561,35,-1,-0.0505,-1,0.0296],[25,4.5,5,-1,0.0002,10,3.5,10,-1,0.0612,1,0.2801,15,-1,-0.0141,16,0.5,35,21,0.5,33,5,5.5,26,-1,-0.0054,11,116.5,31,-1,0.1194,-1,-0.0054,-1,0.0024,-1,-0.0054],[5,11.5,5,-1,-0.0003,31,131.5,35,32,0.0,28,2,0.4321,26,9,13.5,19,-1,0.0005,2,0.1389,24,-1,-0.054,-1,-0.0018,-1,0.006,33,0.0288,33,-1,0.0201,-1,0.0899,-1,-0.0453],[0,0.3843,5,-1,-0.0006,5,1.5,10,-1,0.1134,21,0.5,35,13,14.5,18,-1,0.0004,25,3.5,28,9,4.5,26,-1,0.0785,-1,0.02,16,0.5,33,-1,0.0395,-1,0.003,-1,0.0004],[25,4.5,5,-1,0.0002,11,103.5,15,20,1.5,13,-1,-0.0052,-1,0.0195,10,8.5,20,-1,0.0191,22,1.5,25,-1,-0.0421,5,6.5,35,5,4.5,33,-1,0.0015,-1,-0.0705,-1,0.0136],[28,25.5,35,27,3.5,8,-1,-0.0001,29,4.5,13,-1,0.0446,25,2.5,18,-1,-0.0179,5,4.5,28,13,20.5,26,-1,0.0955,-1,0.0135,29,5.5,33,-1,-0.0133,-1,0.025,-1,-0.0168],[8,3.5,35,5,2.5,33,9,4.5,21,31,7.5,19,4,0.1296,17,-1,-0.0194,-1,0.0223,-1,-0.0257,3,0.1207,31,31,8.5,29,-1,-0.0257,-1,-0.0064,-1,0.0037,-1,-0.0005,-1,-0.0514],[10,1.5,5,-1,-0.0743,31,139.5,10,-1,-0.0001,5,7.5,30,8,1.5,28,16,0.5,26,3,0.0,24,-1,-0.0039,-1,0.0866,-1,0.0133,-1,-0.0773,14,0.5,35,-1,-0.0727,-1,0.0053],[13,1.5,10,11,101.5,8,-1,-0.003,-1,-0.0491,25,0.5,35,13,13.5,28,13,4.5,21,-1,-0.0006,10,7.5,26,-1,-0.0274,-1,0.0189,5,3.5,33,-1,0.031,-1,-0.0257,-1,-0.0004],[5,12.5,10,31,5.5,8,-1,-0.0007,-1,0.0034,1,0.105,25,4,0.1915,23,9,2.5,21,-1,-0.0138,-1,-0.0362,-1,-0.0006,0,0.2794,35,11,110.5,33,-1,0.0127,-1,-0.0006,-1,0.0358],[0,0.6269,5,-1,-0.0003,5,9.5,35,17,0.5,33,9,7.5,31,22,1.5,19,-1,0.0104,28,8.5,24,-1,0.007,18,1.5,29,-1,0.0368,-1,0.0995,-1,0.0012,-1,0.0012,-1,0.0155],[25,3.5,20,11,150.5,13,11,146.5,11,-1,0.0003,-1,-0.0547,5,7.5,18,-1,0.041,-1,-0.0225,11,141.5,35,13,19.5,33,5,4.5,31,-1,0.0046,-1,-0.0093,-1,0.004,-1,-0.0347],[25,4.5,5,-1,0.0001,28,9.5,10,-1,-0.0204,1,0.0071,15,-1,-0.0131,16,0.5,35,17,0.5,33,30,0.5,26,-1,-0.0033,19,0.5,31,-1,0.0971,-1,0.0298,-1,-0.0003,-1,-0.0033],[14,0.5,5,-1,0.0006,31,55.0,25,12,0.5,13,-1,0.001,15,0.5,23,5,3.5,21,-1,-0.0376,-1,-0.0132,-1,0.004,26,0.5,35,3,0.0313,33,-1,-0.0178,-1,0.0236,-1,0.0705],[0,0.2021,5,-1,-0.001,23,0.5,35,14,0.5,33,9,12.5,31,9,3.5,19,-1,0.0035,2,0.4219,24,-1,-0.0001,5,4.5,29,-1,0.0745,-1,0.0244,-1,-0.0001,-1,0.0003,-1,0.0],[18,0.5,5,-1,0.0012,15,1.5,20,26,0.5,18,21,0.5,16,-1,0.0039,-1,-0.0016,-1,0.0698,11,113.5,25,-1,-0.0106,11,123.5,35,0,0.1316,33,-1,0.0089,-1,0.069,-1,-0.0023],[8,1.5,5,-1,0.0002,21,0.5,20,4,0.0545,18,29,4.5,16,-1,-0.0234,-1,-0.0838,-1,-0.002,23,0.5,30,28,4.5,28,-1,-0.0402,-1,-0.002,10,8.5,35,-1,-0.002,-1,-0.0339],[16,1.5,25,9,17.5,23,25,0.5,21,4,0.2625,14,-1,0.0041,11,122.5,19,-1,0.0246,-1,0.1246,-1,0.0004,-1,-0.0109,12,0.5,30,-1,-0.0045,27,0.5,35,-1,0.0079,-1,-0.002],[10,1.5,5,-1,-0.0728,13,10.5,30,11,165.5,28,11,151.5,21,7,0.75,19,-1,-0.0009,-1,-0.0243,5,4.5,26,-1,0.1164,-1,-0.0182,-1,-0.0588,9,12.5,35,-1,0.0006,-1,0.0522],[5,2.5,35,8,0.5,13,3,0.2561,11,-1,0.0008,-1,0.0108,10,11.5,18,-1,0.0008,9,7.5,28,9,1.5,26,-1,-0.0395,-1,0.0008,0,0.2125,33,-1,-0.0243,-1,0.0003,-1,-0.0005],[18,0.5,35,23,1.5,33,15,1.5,31,4,0.3333,29,1,0.0037,27,0,0.0181,25,3,0.0313,23,-1,-0.0584,-1,-0.0233,-1,-0.0121,-1,-0.0034,-1,0.0019,-1,0.0067,-1,0.0051,-1,-0.0006],[5,11.5,5,-1,-0.0002,28,21.5,35,17,0.5,23,1,0.0071,21,4,0.1803,19,-1,-0.0619,-1,-0.0121,-1,0.0005,9,13.5,28,-1,0.0075,4,0.1724,33,-1,-0.055,-1,-0.0002,-1,0.0402],[28,25.5,35,27,3.5,8,-1,-0.0,28,20.5,13,-1,0.0317,25,2.5,18,-1,-0.0236,5,4.5,23,-1,0.0346,29,5.5,28,-1,-0.0173,22,0.5,33,-1,0.0776,-1,0.0073,-1,-0.016],[29,5.5,5,-1,0.0002,11,130.5,20,3,0.253,18,4,0.0545,16,-1,-0.0172,-1,-0.0033,-1,0.0175,24,0.5,35,13,15.5,28,-1,-0.0102,28,12.5,33,-1,0.1237,-1,0.0239,-1,-0.0247],[16,1.5,30,13,3.5,13,5,1.5,11,-1,0.0008,-1,-0.0189,25,0.5,28,2,0.3861,21,-1,0.0019,23,1.5,26,-1,0.035,-1,0.0117,-1,0.0005,12,0.5,35,-1,-0.0041,-1,0.0026],[8,3.5,35,20,1.5,8,-1,-0.0006,9,14.5,33,11,159.5,31,11,130.5,24,29,5.5,22,-1,0.0037,-1,-0.0116,10,8.5,29,-1,0.0266,-1,-0.0243,-1,0.0367,-1,-0.0022,-1,-0.0486],[28,9.5,30,10,7.5,28,24,0.5,11,-1,-0.0257,11,120.5,16,-1,-0.012,9,13.5,26,5,6.5,24,-1,0.0839,-1,-0.0049,-1,-0.0252,-1,0.0,31,5.5,35,-1,-0.0003,-1,0.008],[28,25.5,35,27,3.5,8,-1,-0.0001,31,104.5,23,3,0.1892,21,4,0.1579,19,-1,-0.0566,-1,0.0013,-1,0.0167,31,122.5,33,17,0.5,31,-1,0.02,-1,0.0692,-1,-0.0117,-1,-0.0153],[5,12.5,5,-1,-0.0002,10,11.5,25,2,0.0439,13,-1,-0.0325,25,1.5,18,-1,0.0362,10,6.5,23,-1,0.0294,-1,-0.0159,11,114.5,35,21,0.5,33,-1,0.0279,-1,0.0066,-1,-0.0135],[5,2.5,35,16,1.5,13,28,17.5,11,-1,0.0037,-1,0.0382,31,6.5,33,9,4.5,21,-1,0.0183,7,0.75,26,-1,-0.0017,3,0.3043,31,-1,-0.0678,-1,-0.024,-1,-0.0384,-1,-0.0004],[0,0.3843,5,-1,-0.0005,5,1.5,10,-1,0.0904,5,8.5,15,-1,0.0004,25,0.5,20,-1,0.0004,21,0.5,35,16,0.5,33,11,118.5,31,-1,0.0671,-1,0.0004,-1,0.0136,-1,0.0055],[25,3.5,5,-1,0.0004,11,152.5,35,13,19.5,33,5,4.5,31,11,120.5,24,28,15.5,22,-1,0.0053,-1,0.0501,22,0.5,29,-1,0.0538,-1,-0.0333,-1,-0.0086,-1,0.0036,-1,-0.0433],[25,4.5,10,9,1.5,8,-1,0.0081,-1,-0.0001,10,3.5,15,-1,0.0508,0,0.6758,30,28,9.5,23,-1,-0.0278,1,0.0612,28,-1,-0.0166,-1,0.0001,17,0.5,35,-1,0.0389,-1,0.0003],[22,1.5,20,16,1.5,8,-1,0.0004,4,0.4561,13,-1,-0.0217,19,0.5,18,-1,0.0166,-1,-0.007,3,0.5,25,-1,0.0002,19,0.5,35,12,0.5,33,-1,0.0512,-1,0.0077,-1,0.0077],[25,4.5,5,-1,0.0001,20,1.5,30,28,9.5,23,19,0.5,21,20,0.5,19,-1,-0.0316,-1,0.0484,-1,-0.0378,1,0.2663,28,-1,-0.0123,-1,0.0052,11,102.5,35,-1,0.0179,-1,-0.0161],[10,1.5,5,-1,-0.0709,31,5.5,10,-1,-0.0003,1,0.175,35,14,0.5,33,21,0.5,31,1,0.0037,29,0,0.0123,27,-1,-0.0676,-1,-0.0017,-1,0.0194,-1,-0.0202,-1,0.0085,-1,0.0416],[29,5.5,5,-1,0.0002,3,0.0313,20,4,0.0,18,32,0.0,16,-1,-0.0852,-1,-0.041,-1,-0.0049,16,0.5,35,8,0.5,33,25,1.5,31,-1,0.018,-1,0.0507,-1,-0.0049,-1,-0.0049],[14,0.5,5,-1,0.0006,31,55.0,35,12,0.5,13,-1,0.001,15,0.5,28,2,0.8021,26,0,0.2794,24,-1,-0.0378,-1,-0.017,-1,-0.0059,3,0.1892,33,-1,-0.0018,-1,0.0231,-1,0.0118],[18,0.5,5,-1,0.0011,15,1.5,15,26,0.5,13,-1,-0.0002,-1,0.0582,11,113.5,25,10,6.5,23,-1,0.0178,-1,-0.0108,11,123.5,35,0,0.1348,33,-1,0.0083,-1,0.0576,-1,-0.0027],[9,3.5,30,21,0.5,23,4,0.0,16,15,1.5,14,-1,-0.0034,-1,-0.0685,25,2.5,21,-1,0.0504,-1,0.0051,13,19.5,28,-1,-0.0141,-1,0.0002,4,0.7046,35,-1,0.0002,-1,0.0282],[8,3.5,35,28,25.5,33,18,0.5,31,15,1.5,24,1,0.4815,17,-1,-0.002,3,0.6,22,-1,0.0045,-1,0.0422,11,134.5,29,-1,0.0051,-1,0.0386,-1,-0.0005,-1,-0.0145,-1,-0.0468],[29,5.5,5,-1,0.0002,23,0.5,10,-1,0.0047,5,2.5,15,-1,-0.0374,11,110.5,25,9,7.5,23,-1,-0.0195,-1,0.0071,3,0.0313,30,-1,-0.018,13,18.5,35,-1,0.0056,-1,0.0604],[0,0.2021,5,-1,-0.0009,31,6.5,35,23,0.5,33,14,0.5,26,9,12.5,24,9,3.5,22,-1,0.0031,-1,0.0289,-1,-0.0001,10,10.5,31,-1,0.0323,-1,-0.0001,-1,-0.0,-1,0.0367],[5,11.5,5,-1,-0.0003,28,21.5,35,31,131.5,33,24,1.5,31,10,16.5,29,28,9.5,22,-1,-0.0255,11,120.5,27,-1,-0.0002,-1,0.0455,-1,0.0062,-1,-0.0086,-1,-0.0451,-1,0.0363],[5,2.5,35,33,0.0,28,3,0.1633,26,9,4.5,19,31,7.5,17,-1,-0.0025,-1,-0.0631,0,0.0123,24,-1,-0.0463,-1,-0.0112,-1,0.003,5,1.5,33,-1,0.0058,-1,0.0227,-1,-0.0005],[25,4.5,5,-1,0.0002,5,3.5,35,29,4.5,33,22,1.5,26,4,0.6011,24,28,10.5,22,-1,-0.0959,-1,-0.0402,-1,0.0029,3,0.3818,31,-1,-0.0599,-1,0.0511,-1,0.0207,-1,-0.0013],[5,2.5,35,11,126.5,8,-1,0.0007,27,2.5,28,19,0.5,16,-1,0.0319,8,0.5,21,-1,0.0163,11,139.5,26,-1,-0.0021,-1,-0.0612,28,15.5,33,-1,0.1218,-1,0.0224,-1,-0.0004],[11,111.5,5,-1,0.0004,29,2.5,35,14,0.5,33,4,0.3281,21,3,0.0,19,-1,-0.0403,-1,-0.0051,23,0.5,26,-1,0.0397,3,0.3443,31,-1,-0.0033,-1,0.0174,-1,-0.0286,-1,0.0066],[0,0.2916,5,-1,-0.0007,21,0.5,35,11,114.5,33,16,0.5,26,1,0.5661,19,-1,0.0091,5,3.5,24,-1,0.0355,-1,0.0718,30,0.5,31,-1,0.017,-1,0.0029,-1,0.0001,-1,0.0001],[22,1.5,35,16,1.5,23,32,0.0,16,0,0.0573,14,-1,-0.0051,-1,0.0028,16,0.5,21,-1,0.0524,-1,0.0141,4,0.3,28,-1,-0.0351,11,134.5,33,-1,-0.0049,-1,0.0732,-1,0.0004],[18,0.5,5,-1,0.001,5,5.5,30,9,3.5,18,11,140.5,16,-1,-0.0119,-1,-0.0686,31,105.5,23,-1,-0.0022,0,0.117,28,-1,0.0083,-1,0.0556,7,0.75,35,-1,0.0013,-1,-0.025],[5,3.5,30,0,0.5251,8,-1,0.0004,1,0.3313,13,-1,0.0058,9,9.5,18,-1,0.0147,9,11.5,23,-1,0.1014,27,0.5,28,-1,0.0538,-1,0.0147,7,0.75,35,-1,-0.0003,-1,-0.0131],[13,10.5,30,11,165.5,28,11,150.5,16,25,0.5,14,-1,0.0013,-1,-0.0031,4,0.3231,26,11,155.5,24,-1,0.0361,-1,-0.0461,-1,0.1127,-1,-0.0568,9,12.5,35,-1,0.0005,-1,0.0448],[10,1.5,5,-1,-0.0689,13,1.5,20,11,101.5,18,22,1.5,16,-1,0.0525,-1,-0.0034,-1,-0.0456,9,19.5,25,-1,0.0,16,1.5,35,5,1.5,33,-1,0.1206,-1,0.0262,-1,-0.0208],[20,1.5,5,-1,-0.0007,9,14.5,20,11,165.5,18,11,130.5,16,-1,0.0026,-1,-0.014,-1,0.0408,13,7.5,35,28,10.5,28,-1,-0.0023,28,11.5,33,-1,0.0682,-1,-0.0203,-1,-0.0582],[5,12.5,5,-1,-0.0002,1,0.105,25,4,0.1915,23,27,1.5,16,-1,-0.066,8,0.5,21,-1,-0.0119,-1,-0.0667,-1,-0.0005,0,0.2794,35,11,110.5,33,-1,0.0103,-1,-0.0005,-1,0.0284],[5,2.5,35,3,0.6,33,8,0.5,16,3,0.2561,14,-1,0.0005,-1,0.0087,10,11.5,21,-1,0.0005,4,0.3134,31,11,106.5,29,-1,-0.0127,-1,-0.0488,-1,-0.0036,-1,0.0456,-1,-0.0005],[8,3.5,35,13,8.5,8,-1,-0.0011,25,1.5,33,13,11.5,21,1,0.7174,19,-1,0.0169,-1,0.0846,21,0.5,31,5,3.5,29,-1,0.0448,-1,-0.0026,-1,-0.0153,-1,-0.0003,-1,-0.0443],[10,1.5,5,-1,-0.0673,13,10.5,25,11,165.5,23,11,151.5,16,-1,-0.001,5,4.5,21,-1,0.0824,-1,-0.0185,-1,-0.0549,25,2.5,30,-1,0.0036,19,1.5,35,-1,-0.0022,-1,0.0031],[11,177.5,35,11,140.5,8,-1,0.0,29,4.5,33,23,1.5,31,16,1.5,29,13,13.5,27,3,0.3387,25,-1,-0.0222,-1,0.084,-1,-0.0354,-1,0.0699,-1,-0.0382,-1,0.0176,-1,0.0325],[29,5.5,5,-1,0.0002,23,0.5,35,28,13.5,28,13,19.5,21,11,123.5,19,-1,-0.006,-1,0.0683,4,0.0984,26,-1,-0.0099,-1,0.074,31,120.5,33,-1,-0.0011,-1,-0.0744,-1,-0.0078],[9,7.5,15,31,155.5,8,-1,0.0007,1,0.0037,13,-1,-0.024,-1,0.0965,7,0.75,25,1,0.0223,23,-1,-0.0066,-1,0.0003,27,0.5,30,-1,-0.051,2,0.0729,35,-1,-0.0408,-1,-0.009],[18,0.5,5,-1,0.001,5,5.5,35,9,3.5,18,11,140.5,16,-1,-0.0109,-1,-0.0661,31,105.5,28,28,17.5,26,-1,-0.0024,-1,0.0316,0,0.117,33,-1,0.0075,-1,0.0473,-1,0.001],[28,25.5,35,27,3.5,8,-1,-0.0001,28,20.5,18,5,5.5,16,-1,0.0524,-1,0.0056,10,7.5,33,13,17.5,26,-1,0.0703,3,0.1379,31,-1,-0.0173,-1,0.0232,-1,-0.0086,-1,-0.0133],[5,2.5,35,22,0.5,28,15,1.5,21,0,0.5389,19,4,0.3684,17,-1,-0.0312,-1,0.0091,-1,0.0906,9,4.5,26,-1,0.0587,-1,-0.0086,8,0.5,33,-1,0.0035,-1,-0.005,-1,-0.0004],[0,0.2021,5,-1,-0.0008,23,0.5,35,5,4.5,33,2,0.4321,16,-1,-0.0001,9,3.5,21,-1,0.0101,14,0.5,31,25,1.5,29,-1,0.0101,-1,0.0597,-1,0.0101,-1,-0.0001,-1,0.0001],[22,1.5,35,30,0.5,28,11,106.5,11,-1,0.009,4,0.2727,16,-1,-0.0491,23,0.5,26,14,0.5,24,-1,0.0468,-1,-0.0251,-1,-0.0166,16,1.5,33,-1,-0.0004,-1,-0.0106,-1,0.0004],[5,11.5,5,-1,-0.0003,9,13.5,20,17,0.5,18,8,0.5,16,-1,-0.0005,-1,-0.0348,-1,0.0067,2,0.1389,25,-1,-0.0503,14,0.5,35,3,0.0,33,-1,-0.0254,-1,0.0003,-1,0.0273],[10,1.5,5,-1,-0.0656,8,3.5,35,20,1.5,13,-1,-0.0006,9,14.5,33,5,2.5,31,29,5.5,29,11,130.5,27,-1,0.0119,-1,-0.0211,-1,-0.0211,-1,0.001,-1,-0.0019,-1,-0.0422],[22,1.5,10,30,0.5,8,-1,0.0037,-1,-0.0025,3,0.4667,20,13,23.5,18,-1,0.0002,-1,-0.027,13,13.5,25,-1,0.04,9,1.5,30,-1,0.0338,5,3.5,35,-1,0.0342,-1,0.0055],[9,7.5,5,-1,0.0007,7,0.75,25,1,0.0223,13,-1,-0.0062,31,5.5,18,-1,-0.0004,21,0.5,23,-1,0.0268,-1,0.0017,27,0.5,30,-1,-0.0487,2,0.0729,35,-1,-0.0382,-1,-0.0081],[25,3.5,5,-1,0.0004,11,152.5,35,5,1.5,33,11,135.5,31,31,7.5,29,4,0.1509,27,1,0.2518,25,-1,-0.0598,-1,0.0015,-1,0.0272,-1,-0.0589,-1,0.1574,-1,-0.0017,-1,-0.0386],[11,170.5,20,11,145.5,8,-1,0.0,25,3.5,18,11,150.5,16,-1,-0.0433,-1,0.0179,-1,-0.035,5,7.5,35,24,0.5,33,13,16.5,31,-1,0.102,-1,0.0145,-1,-0.0104,-1,-0.0428],[12,0.5,15,28,3.5,8,-1,-0.0059,10,10.5,13,-1,-0.0038,-1,0.0032,28,3.5,20,-1,0.0067,13,3.5,25,-1,-0.0275,11,101.5,35,0,0.7803,33,-1,-0.0113,-1,0.0464,-1,0.0005],[5,12.5,5,-1,-0.0002,10,11.5,20,2,0.0439,13,-1,-0.029,25,1.5,18,-1,0.0351,-1,-0.0078,16,0.5,30,13,15.5,28,-1,-0.003,-1,0.0572,2,0.4321,35,-1,-0.0234,-1,0.0076],[18,0.5,35,23,1.5,33,15,1.5,26,19,1.5,14,-1,-0.0056,4,0.6094,19,-1,0.0019,28,10.5,24,-1,0.0567,-1,0.0166,25,3.5,31,-1,0.001,-1,0.0163,-1,0.0041,-1,-0.0005],[25,3.5,5,-1,0.0004,13,19.5,35,11,129.5,28,5,4.5,26,19,1.5,24,4,0.3818,22,-1,-0.0148,-1,0.0089,-1,0.0174,-1,-0.007,31,101.5,33,-1,-0.0426,-1,0.0338,-1,0.0031],[25,4.5,5,-1,0.0001,10,3.5,10,-1,0.0473,20,1.5,30,1,0.7811,28,24,0.5,26,1,0.2482,24,-1,-0.0142,-1,-0.0016,-1,-0.0336,-1,0.0082,11,127.5,35,-1,0.0108,-1,-0.0476],[9,7.5,5,-1,0.0008,10,3.5,10,-1,-0.0366,31,101.5,15,-1,-0.0012,1,0.175,35,5,7.5,33,21,0.5,26,-1,0.0252,14,0.5,31,-1,-0.0078,-1,0.0263,-1,-0.0161,-1,0.0486],[5,6.5,35,25,0.5,33,21,0.5,16,2,0.1078,14,-1,-0.0137,-1,0.0232,5,4.5,26,5,3.5,24,-1,0.0005,-1,-0.0202,17,1.5,31,-1,0.0324,-1,0.0015,-1,-0.0017,-1,0.0009],[13,1.5,35,11,101.5,23,0,0.0656,11,-1,-0.0272,22,1.5,16,-1,0.0575,18,0.5,21,-1,0.0062,-1,-0.0082,2,0.561,28,-1,-0.0848,16,1.5,33,-1,0.0613,-1,-0.0467,-1,0.0001],[10,1.5,5,-1,-0.0638,5,10.5,10,-1,-0.0003,26,0.5,35,31,120.5,28,13,3.5,26,19,0.5,24,-1,0.0064,-1,-0.0256,-1,0.0024,13,15.5,33,-1,-0.0666,-1,-0.0099,-1,0.0217],[0,0.2916,5,-1,-0.0006,21,0.5,35,11,114.5,33,18,0.5,26,1,0.2801,19,-1,0.0063,28,8.5,24,-1,0.1192,-1,0.0294,5,6.5,31,-1,0.0018,-1,0.0136,-1,0.0001,-1,0.0001],[25,4.5,35,13,20.5,8,-1,-0.0001,27,1.5,13,-1,0.0613,5,2.5,28,4,0.1296,26,28,16.5,24,-1,-0.0789,-1,0.014,-1,0.048,24,0.5,33,-1,0.0049,-1,-0.0147,-1,-0.0036],[31,125.5,5,-1,-0.0001,19,1.5,35,16,0.5,33,5,7.5,31,19,0.5,24,11,101.5,22,-1,-0.0591,-1,0.0435,28,11.5,29,-1,0.0308,-1,0.1147,-1,-0.0384,-1,-0.0193,-1,0.0301],[8,2.5,5,-1,0.0,13,16.5,20,0,0.2359,18,10,8.5,16,-1,-0.0424,-1,-0.0939,-1,-0.0043,2,0.0439,35,11,112.5,33,28,11.5,31,-1,-0.085,-1,-0.0199,-1,-0.0199,-1,-0.0043],[11,170.5,20,9,3.5,13,11,156.5,11,-1,-0.0011,-1,-0.0504,4,0.7046,18,-1,0.0001,-1,0.0238,5,7.5,35,24,0.5,33,0,0.0059,31,-1,-0.0006,-1,0.0795,-1,-0.0091,-1,-0.04],[16,1.5,30,9,17.5,28,25,0.5,26,2,0.3861,14,-1,0.0009,11,121.5,24,23,1.5,22,-1,0.0298,-1,0.0104,-1,0.0732,-1,0.0003,-1,-0.0092,21,0.5,35,-1,0.0044,-1,-0.0026],[5,3.5,35,32,0.1667,33,25,4.5,31,9,4.5,29,31,7.5,22,21,0.5,20,-1,0.0197,-1,-0.0032,0,0.0181,27,-1,-0.0601,-1,0.0197,-1,-0.0001,-1,-0.0168,-1,0.0388,-1,-0.0005],[22,1.5,35,16,1.5,8,-1,0.0004,2,0.2139,18,26,0.5,16,-1,-0.0414,-1,-0.0138,19,0.5,33,4,0.5351,26,-1,-0.007,25,2.5,31,-1,0.0738,-1,0.0123,-1,-0.0075,-1,0.0003],[31,5.5,5,-1,-0.0003,1,0.175,35,14,0.5,33,21,0.5,26,19,0.5,24,1,0.0071,22,-1,-0.0697,-1,0.0076,-1,0.0157,0,0.0312,31,-1,-0.037,-1,-0.0065,-1,0.0073,-1,0.0317],[29,5.5,5,-1,0.0002,3,0.0313,20,4,0.0,18,32,0.0,16,-1,-0.0833,-1,-0.0392,-1,-0.004,16,0.5,35,8,0.5,33,19,1.5,31,-1,0.0236,-1,0.0632,-1,-0.004,-1,-0.004],[31,116.5,5,-1,-0.0001,0,0.1012,35,1,0.04,33,19,0.5,21,31,120.5,19,-1,-0.0006,-1,-0.0364,14,0.5,31,31,141.5,29,-1,-0.0259,-1,0.002,-1,0.002,-1,0.0114,-1,0.0374],[31,123.5,5,-1,-0.0001,19,1.5,35,1,0.045,23,19,0.5,21,11,101.5,19,-1,-0.0506,-1,-0.0109,-1,-0.0004,17,0.5,33,21,0.5,31,-1,0.08,-1,0.0154,-1,-0.0004,-1,0.0246],[5,2.5,35,16,1.5,8,-1,0.0036,11,101.5,28,0,0.4471,21,1,0.6108,19,-1,-0.0024,-1,0.0222,13,9.5,26,-1,0.0363,-1,0.1162,13,3.5,33,-1,-0.0665,-1,-0.0117,-1,-0.0004],[12,0.5,5,-1,-0.0006,14,0.5,25,4,0.3443,18,11,107.5,16,-1,0.0028,-1,-0.0084,23,0.5,23,-1,0.03,-1,0.005,10,16.5,30,-1,0.0052,5,1.5,35,-1,-0.0549,-1,-0.0129],[31,116.5,5,-1,-0.0001,0,0.1417,35,1,0.04,28,14,0.5,21,0,0.0386,19,-1,-0.0277,-1,0.0018,3,0.0313,26,-1,-0.0208,-1,0.0028,16,0.5,33,-1,0.0257,-1,0.0028,-1,0.0497],[31,123.5,5,-1,-0.0001,19,1.5,35,17,0.5,23,1,0.045,21,13,19.5,19,-1,0.0037,-1,-0.0423,-1,0.029,9,7.5,33,31,155.5,31,-1,-0.0038,-1,0.0691,-1,-0.0416,-1,0.0213],[5,10.5,5,-1,-0.0002,10,3.5,25,5,12.5,18,3,0.0313,16,-1,0.0103,-1,0.09,1,0.0071,23,-1,-0.0545,-1,0.0392,1,1.0887,35,31,119.5,33,-1,0.0011,-1,-0.0228,-1,0.0244],[18,0.5,5,-1,0.0009,5,5.5,35,9,3.5,28,17,0.5,26,0,0.4377,24,15,1.5,22,-1,-0.0229,-1,0.0051,-1,0.0232,-1,-0.021,31,117.5,33,-1,-0.0014,-1,0.0167,-1,0.001],[0,0.3843,5,-1,-0.0004,5,1.5,10,-1,0.0663,5,8.5,15,-1,0.0003,25,0.5,20,-1,0.0003,17,0.5,25,-1,0.0003,25,3.5,35,13,12.5,33,-1,0.0052,-1,0.0225,-1,0.003],[17,0.5,5,-1,0.0007,5,9.5,10,-1,-0.0018,25,0.5,15,-1,-0.0065,11,122.5,35,1,0.3662,23,-1,0.0006,21,0.5,33,16,0.5,31,-1,0.0627,-1,0.0158,-1,0.0068,-1,-0.0143],[28,25.5,35,28,22.5,18,22,1.5,11,-1,-0.0012,3,0.6,16,-1,0.0002,-1,0.0197,23,0.5,33,8,0.5,31,10,5.5,29,-1,0.0208,-1,0.0527,-1,0.0007,-1,-0.0156,-1,-0.012],[12,0.5,10,28,3.5,8,-1,-0.0052,-1,0.0012,14,0.5,15,-1,0.0031,10,16.5,20,-1,0.0047,18,1.5,35,21,0.5,33,1,0.0962,31,-1,-0.0264,-1,0.0148,-1,-0.0301,-1,0.0012],[20,1.5,35,28,4.5,33,7,0.75,26,12,0.5,19,0,0.4589,17,-1,-0.007,-1,0.0043,0,0.1118,24,-1,-0.0057,-1,0.0045,9,2.5,31,-1,-0.0669,-1,-0.0217,-1,0.0005,-1,0.0008],[5,3.5,35,1,1.0887,28,25,4.5,26,9,4.5,24,21,0.5,22,4,0.0769,20,-1,-0.0406,-1,0.017,-1,-0.0037,-1,-0.0,-1,-0.0165,19,0.5,33,-1,0.071,-1,0.017,-1,-0.0005],[29,5.5,5,-1,0.0002,10,6.5,35,3,0.1458,33,19,1.5,31,4,0.0,24,3,0.0313,22,-1,-0.065,-1,-0.0149,13,13.5,29,-1,-0.0149,-1,0.0196,-1,0.0204,-1,0.0434,-1,-0.0065],[18,0.5,5,-1,0.0009,15,1.5,15,26,0.5,13,-1,-0.0002,-1,0.0498,11,113.5,20,-1,-0.0077,11,123.5,30,0,0.1316,28,-1,0.0058,-1,0.0465,20,0.5,35,-1,0.0199,-1,-0.0205],[11,111.5,5,-1,0.0003,29,2.5,30,14,0.5,23,3,0.3333,21,4,0.0,19,-1,-0.0287,-1,-0.0043,-1,0.0111,13,16.5,28,-1,-0.0446,-1,-0.0075,0,0.1417,35,-1,0.0018,-1,0.0264],[11,111.5,5,-1,0.0003,30,0.5,35,25,0.5,28,2,0.5461,16,-1,-0.0706,11,116.5,21,-1,-0.003,11,129.5,26,-1,0.1112,-1,0.0195,5,3.5,33,-1,0.0009,-1,-0.0194,-1,0.0009],[8,3.5,35,29,5.5,8,-1,0.0002,11,130.5,33,23,0.5,31,11,111.5,29,9,2.5,27,28,14.5,25,-1,0.074,-1,0.0084,-1,0.0004,-1,-0.0165,-1,-0.0082,-1,0.0206,-1,-0.0394],[28,9.5,20,10,8.5,18,0,0.0123,16,11,115.5,14,-1,-0.0391,-1,-0.0149,-1,-0.0039,-1,0.0001,28,10.5,35,19,1.5,28,-1,0.0007,11,108.5,33,-1,0.0222,-1,0.0021,-1,-0.0007],[5,12.5,5,-1,-0.0001,10,11.5,20,32,0.0,18,4,0.0984,16,-1,-0.0409,-1,0.0011,-1,0.0394,16,0.5,35,13,11.5,28,-1,-0.0186,1,0.3234,33,-1,0.0079,-1,0.0634,-1,0.0039],[18,0.5,35,23,1.5,8,-1,-0.0005,17,1.5,33,11,124.5,16,-1,0.0042,3,0.3621,31,10,8.5,24,-1,0.0524,13,14.5,29,-1,0.0189,-1,-0.0577,-1,0.0958,-1,-0.0069,-1,-0.0005],[11,177.5,35,11,172.5,33,11,170.5,31,9,3.5,24,11,156.5,17,-1,-0.001,10,8.5,22,-1,0.0094,-1,-0.0772,4,0.7046,29,-1,0.0002,-1,0.0208,-1,0.0284,-1,-0.0289,-1,0.0255],[9,1.5,35,5,6.5,33,29,4.5,16,5,3.5,14,-1,-0.0346,-1,-0.0044,19,1.5,31,5,3.5,29,4,0.1509,27,-1,0.0111,-1,0.086,-1,0.0059,-1,-0.0334,-1,0.0105,-1,-0.0001],[20,1.5,35,28,4.5,33,7,0.75,26,1,0.0543,14,-1,-0.0145,33,0.1212,19,-1,-0.0012,23,1.5,24,-1,0.0146,-1,0.0527,9,2.5,31,-1,-0.0645,-1,-0.0202,-1,0.0005,-1,0.0007],[24,0.5,10,1,0.3933,8,-1,0.0,-1,0.0153,31,5.5,15,-1,-0.0012,21,0.5,35,5,2.5,23,-1,0.0748,1,0.1453,33,9,9.5,31,-1,0.0213,-1,-0.0275,-1,0.0458,-1,-0.0008],[25,3.5,5,-1,0.0003,13,19.5,35,11,129.5,28,5,4.5,26,28,15.5,24,27,0.5,22,-1,0.0251,-1,-0.0005,-1,0.0388,-1,-0.0066,31,101.5,33,-1,-0.0395,-1,0.0297,-1,0.0029],[0,0.2021,5,-1,-0.0007,31,6.5,35,23,0.5,33,13,14.5,16,-1,-0.0,25,3.5,26,20,0.5,24,-1,0.0623,-1,0.0232,16,0.5,31,-1,0.0176,-1,-0.0,-1,0.0,-1,0.0241],[28,15.5,5,-1,0.0002,16,0.5,25,3,0.0313,18,15,1.5,16,-1,-0.0027,-1,-0.0651,10,9.5,23,-1,0.0258,-1,-0.0,23,0.5,35,5,7.5,33,-1,-0.0088,-1,0.0239,-1,-0.0172],[28,25.5,35,28,22.5,23,22,1.5,21,30,0.5,19,11,106.5,17,-1,0.0073,-1,-0.0094,-1,-0.0025,-1,0.0004,15,1.5,33,9,2.5,31,-1,0.0661,-1,0.0192,-1,0.0005,-1,-0.012],[10,1.5,5,-1,-0.0607,12,0.5,10,-1,-0.0005,14,0.5,20,3,0.2658,18,-1,-0.001,-1,0.0071,10,16.5,25,-1,0.0038,5,3.5,35,1,1.0005,33,-1,-0.0317,-1,0.0704,-1,-0.0063],[5,3.5,35,34,0.0,33,3,0.253,21,0,0.009,19,9,4.5,17,-1,-0.0038,-1,-0.0182,-1,0.0004,8,0.5,31,9,11.5,29,-1,0.0151,-1,0.003,-1,0.0004,-1,0.0361,-1,-0.0005],[18,0.5,25,1,0.6514,8,-1,0.0002,19,0.5,23,13,19.5,21,28,4.5,19,-1,0.0495,-1,0.0034,-1,0.0531,-1,0.0034,15,1.5,35,26,0.5,33,-1,-0.0002,-1,0.0425,-1,-0.0042],[24,0.5,20,1,0.3933,8,-1,0.0,11,105.5,18,28,8.5,16,-1,0.0634,-1,0.0144,-1,0.007,8,1.5,25,-1,-0.0003,10,9.5,30,-1,-0.0087,2,0.7055,35,-1,-0.0489,-1,-0.0108],[9,3.5,35,21,0.5,33,32,0.0,26,4,0.0,19,29,4.5,17,-1,-0.006,-1,-0.0688,23,0.5,24,-1,0.0149,-1,-0.001,9,1.5,31,-1,0.0944,-1,0.0221,-1,-0.0042,-1,0.0003]]};
// KAPALI ELİN DEĞERİ: [katlamalı / katlamasız] açmaya ilerleme (I) × destede kalan taş (L) → el sonunda beklenen puan; A/B: seriyle / çiftle açma payının etkisi (280 bin an)
const DGR = {"I":[0.3,0.5,0.6,0.7,0.78,0.85,0.9,0.95,1.0,1.04,1.1,1.2,1.4],"L":[1,3,4,6,8,12,16,21],"kat":[[206.7,202.3,202.1,201.9,202.8,204.1,206.9,206.9,186.9,144.7,52.9,-128.7,-515.0],[204.6,202.5,204.0,202.2,198.4,202.2,208.1,200.7,167.9,122.2,30.9,-145.6,-523.6],[210.0,204.6,203.1,203.2,202.0,188.5,177.7,168.5,135.9,80.9,-8.2,-170.8,-541.7],[211.7,207.1,208.0,206.5,200.9,189.6,183.6,177.2,145.2,88.1,-11.2,-198.9,-576.8],[216.9,206.9,207.1,205.4,197.5,180.2,163.5,150.1,120.5,68.2,-35.8,-231.7,-612.8],[217.7,206.3,206.7,202.6,201.8,183.2,159.4,148.3,125.1,84.7,-20.6,-237.0,-644.9],[226.7,209.2,214.0,208.0,196.6,178.1,155.4,139.6,120.6,92.2,-14.0,-249.3,-667.6],[232.1,212.0,205.9,191.8,176.8,154.3,135.3,123.9,108.1,75.2,-28.3,-245.2,-670.8]],"katA":[-8.6,-26.4,-55.5,-31.1,-20.1,-22.4,-24.8,-35.6],"katB":[-7.5,-7.8,-4.9,1.5,13.1,12.4,16.7,12.6],"kla":[[201.5,202.0,203.2,202.7,203.0,204.4,205.9,205.4,189.4,150.5,61.2,-123.4,-529.5],[201.2,202.6,204.0,201.8,195.4,193.3,196.2,192.8,173.0,134.6,48.0,-135.5,-543.4],[201.3,206.6,205.5,201.0,184.9,170.9,164.6,154.9,126.5,90.5,23.4,-160.7,-572.5],[203.8,209.1,211.5,210.0,202.1,187.5,177.0,166.2,134.9,104.5,37.5,-167.6,-618.0],[213.3,218.6,213.2,204.3,194.0,168.7,156.6,134.0,107.2,81.2,-4.4,-243.0,-678.7],[223.9,221.8,215.7,205.3,188.6,161.4,141.3,128.7,103.2,79.6,-3.4,-269.3,-723.9],[237.6,225.0,211.0,199.2,186.8,156.3,135.9,112.4,95.0,86.1,-9.4,-266.8,-740.6],[232.5,216.9,205.9,170.9,155.9,118.9,100.7,96.6,84.5,73.2,-24.2,-265.3,-742.5]],"klaA":[-0.6,-14.9,-58.7,-37.4,-24.1,-20.3,-24.9,-40.2],"klaB":[-0.8,-3.0,-1.8,15.7,28.1,40.9,45.9,56.6]};
// ağırlıklar: aynı anda farklı taş atılarak sonuna kadar oynatılan ~11 bin andan ölçüldü (değer ve tehlike katsayısı 1 çıktı)
const TW = { yar: 60, seri: 8, seriAcik: 4, sonSeri: 6, son3: 4.5, sonAcik: 3, ciftSayi: 0.7, ciftP: 3, erken: 13 };   // …Acik: sağdaki elini açmışken (ona yarayan taş daha az zarar verir, bitirme şansı öne geçer)
function cezali() { return penOn('herTas') || penOn('yanAc'); }   // yandan taşa ceza yazılan modlar (cezasız modlarda eski hesap sürer: ölçümde fark etmedi)
function yeniTeh(P) { return oz(P, 'teh2') && cezali(); }
function masaOkeyi(sag, o) {   // masadaki okeylerin karşılığı olan taş sağdakinde olabilir mi (değiştirip okeyi eline alır)
  if (!sag.opened) return 0; const p1 = k => 1 - Math.pow(1 - o.q, Math.max(0, k)); let s = 0;
  for (const m of G.table) for (let ix = 0; ix < m.items.length; ix++) { const it = m.items[ix]; if (!it.t || !it.t.wild) continue;
    if (m.kind === 'pair') { const e = m.items[1 - ix]; if (e && e.t && !e.t.wild && !e.t.gost && !e.t.fake) s += p1(o.g[e.t.c * 14 + e.t.n]); continue; }
    if (m.kind !== 'series') continue; if (m.type === 'run') { s += p1(o.g[it.c * 14 + it.n]); continue; }
    const nd = setSwapNeed(m, ix); if (nd) s += nd.cols.reduce((a, c) => a * p1(o.g[c * 14 + nd.n]), 1); else for (let c = 0; c < 4; c++) if (canSwapAt(m, ix, { c, n: m.items[0].n })) s += p1(o.g[c * 14 + m.items[0].n]); }
  return s;
}
function teh2Oz(o, P, sag, t) {   // TEH2'nin baktığı sayılar (sırası değişmez)
  if (o.mb === undefined) { o.mb = masaOkeyi(sag, o); let k = 0; for (const m of G.table) for (const x of m.items) if (x.t && x.t.wild && (x.by !== undefined ? x.by : m.owner) === sag.i) k++; o.cal = Math.max(0, (sag.calOkey || 0) - k); o.acan = G.players.filter(p => p.opened).length; o.sagPer = G.table.filter(m => m.owner === sag.i).length; }
  const F = tehOzellik(o, P, sag, t), { g, q } = o, A = (c, n) => (n >= 1 && n <= 13 ? Math.max(0, g[c * 14 + n]) : -1), p1 = k => 1 - Math.pow(1 - q, Math.max(0, k)), { c, n } = t, S = [0, 1, 2, 3].filter(x => x !== c).map(x => A(x, n)).sort((a, b) => b - a);
  let k1 = 0, k2 = 0; if (sag.opened) for (const m of G.table) { if (m.kind !== 'series' || m.type !== 'run' || m.items[0].c !== c) continue; const lo = m.items[0].p, hi = m.items[m.items.length - 1].p;   // köprü: aradaki taş ondaysa ikisini birden işler
    if (n === hi + 2) k1 = Math.max(k1, p1(A(c, n - 1))); if (n === lo - 2) k1 = Math.max(k1, p1(A(c, n + 1))); if (n === hi + 3) k2 = Math.max(k2, p1(A(c, n - 1)) * p1(A(c, n - 2))); if (n === lo - 3) k2 = Math.max(k2, p1(A(c, n + 1)) * p1(A(c, n + 2))); }
  return [F[1], F[2], F[3], F[4], F[5], n, F[7], F[8], F[9], G.deck.length, o.el, Math.round(F[12] * 40 + 101), F[13], G.turnNo, F[15], o.dn, o.ok, A(c, n - 2), A(c, n - 1), A(c, n + 1), A(c, n + 2), A(c, n), S[0], S[1], S[2], (sag.almadi || []).length, o.cal, o.acan, G.table.length, o.sagPer, penOn('herTas') ? 1 : 0, sag.opened ? (sag.openVal || 0) : 0, k1, o.mb, k2];
}
// KESİN GÜVENLİ TAŞ: iki okey de görünüyor, masadan geri alınabilecek okey yok, taşın eşi çıkmış; per ya da köprü tamamlayacak taş da kalmamış.
// Sağdaki onu hiçbir yolla kullanamaz (denendi: 574 atışın hiçbirine ceza yazılmadı): 13 bile olsa rahat atılır
function olmaz(o, P, sag, t) {
  if (o.ok > 0 || t.wild || t.fake || !G.okey) return false;
  if (o.mbA === undefined) { o.mbA = masaOkeyi({ opened: true }, o); o.sh = 2; for (const p of G.players) for (const x of p.discards || []) if (x.fake) o.sh--; for (const m of G.table) for (const x of m.items) if (x.t && x.t.fake) o.sh--; for (const x of P.hand) if (x.fake) o.sh--; }   // sh: görünmeyen sahte okey (okeyin kendi sayısı yerine geçer)
  if (o.mbA > 0) return false;
  const { g } = o, { c, n } = t, A = (c, n) => n >= 1 && n <= 13 && (c === G.okey.c && n === G.okey.n ? o.sh > 0 : g[c * 14 + n] > 0); if (A(c, n)) return false;
  if (!(sag.opened && sag.openKind === 'cift')) {   // çift açan yeni seri per indiremez, yalnız işler
    if ((A(c, n - 2) && A(c, n - 1)) || (A(c, n - 1) && A(c, n + 1)) || (A(c, n + 1) && A(c, n + 2))) return false;
    if ([0, 1, 2, 3].filter(x => x !== c && A(x, n)).length >= 2) return false;
  }
  if (sag.opened) for (const m of G.table) { if (m.kind !== 'series' || m.type !== 'run' || m.items[0].c !== c) continue; const lo = m.items[0].p, hi = m.items[m.items.length - 1].p, bos = (a, b) => { for (let k = a; k < b; k++) if (!A(c, k)) return false; return true; };
    if ((n > hi && bos(hi + 1, n)) || (n < lo && bos(n + 1, lo))) return false; }
  return true;
}
function teh2(o, P, sag, t) { return t.wild || olmaz(o, P, sag, t) ? 0 : Math.exp(agac(TEH2, teh2Oz(o, P, sag, t))) * t.n; }
function kapaliDeger(il, a_, b_) {   // il: açmaya ilerleme (1 = yeter), a_ / b_: denenen geleceklerde seriyle / çiftle açma payı. Küçük olan iyi
  const md = G.cfg.mode === 'katlamali' ? 'kat' : 'kla', K = DGR.I, Y = DGR.L, W = DGR[md], A = DGR[md + 'A'], B = DGR[md + 'B'], L = Math.max(Y[0], Math.min(Y[Y.length - 1], G.deck.length)), x = Math.max(K[0], Math.min(K[K.length - 1], il));
  let a = 0; while (a < K.length - 2 && x >= K[a + 1]) a++; let b = 0; while (b < Y.length - 2 && L >= Y[b + 1]) b++;
  const u = (x - K[a]) / (K[a + 1] - K[a]), v = (L - Y[b]) / (Y[b + 1] - Y[b]);
  return (W[b][a] * (1 - u) + W[b][a + 1] * u) * (1 - v) + (W[b + 1][a] * (1 - u) + W[b + 1][a + 1] * u) * v + a_ * (A[b] * (1 - v) + A[b + 1] * v) + b_ * (B[b] * (1 - v) + B[b + 1] * v);
}
// ================= BİRLEŞİK HAMLE HESABI =================
// Bot hamlelerini tek tek değil ZİNCİR olarak düşünür: aç → taş işle → okeyi al → yeni per kur → çift indir → son taşı at.
// 'bitir': bu tur eli bitiren bir zincir var mı? 'az': son sıramda elde en az puan bırakan dizilim hangisi?
// Sadece kendi eli, masadaki perler ve herkesin gördüğü sayılar kullanılır; rakip eli ve destedeki taş okunmaz.
const BOS = () => {};
const BH_A = new Int32Array(60), BH_B = new Int32Array(60); { let r = 123456789; const x = () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return r | 0; }; for (let i = 0; i < 60; i++) { BH_A[i] = x(); BH_B[i] = x(); } }
const c0 = (c, n) => c * 13 + n - 1;   // taş yüzü → 0..51
const BH = { n: 0, son: Infinity };   // n: bakılan durum sayısı, son: süre sınırı (sunucu takılmasın)
const araTemiz = pl => !pl.melds.some(m => m.items.some(x => x.t.fromPair));
// oyunun deneme kopyası: denenen hamle gerçek oyunu değiştirmez
function simKlon(g) {
  const em = new Map(), ce = e => { if (!e) return e; let x = em.get(e); if (!x) { x = Object.assign({}, e); em.set(e, x); } return x; };
  const c = Object.assign({}, g);
  c.players = g.players.map(p => Object.assign({}, p, { hand: p.human ? p.slots.filter(Boolean) : p.hand.slice(), slots: null, human: false, bot: true, discards: p.discards.slice(), penLog: p.penLog.map(ce),
    yanAldi: (p.yanAldi || []).slice(), almadi: (p.almadi || []).slice(), sideRef: p.sideRef ? Object.assign({}, p.sideRef, { entry: ce(p.sideRef.entry) }) : null, yerden: p.yerden ? { turn: p.yerden.turn, ids: p.yerden.ids.slice() } : null, openSnap: null, turnSnap: null, pend: null }));
  c.table = g.table.map(m => Object.assign({}, m, { items: m.items.map(x => Object.assign({}, x)), lim: m.lim ? Object.assign({}, m.lim) : undefined }));
  c.rec = { seri: g.rec.seri ? Object.assign({}, g.rec.seri, { entry: ce(g.rec.seri.entry) }) : null, cift: g.rec.cift ? Object.assign({}, g.rec.cift, { entry: ce(g.rec.cift.entry) }) : null };
  c.deck = g.deck.slice(); c.hands = g.hands.slice(); c.totals = g.totals.slice(); c.cezaYaz = (g.cezaYaz || [0, 0, 0, 0]).slice(); c.log = [];
  return c;
}
function araPuan(P) {   // atıştan sonra bana yazılacak (elde kalan); bitiyorsa eksi
  if (P.sideTile && !P.sideUsed) return 1e6;
  if (!P.opened) return 202;
  const h = P.hand, kat = P.openKind === 'cift' ? 2 : 1;
  if (h.length === 1) return -101 * (h[0].wild ? 2 : 1) * kat * (P.openedThisTurn && !G.players.some(o => o !== P && o.opened) ? 2 : 1);
  const top = h.reduce((a, t) => a + (t.wild ? 101 : t.n), 0); let en = 1e9;
  for (const t of h) { if (yanEsiYasak(P, t)) continue; const v = (top - (t.wild ? 101 : t.n)) * kat + (t.wild || isWrongDiscard(t, G.table) ? 101 : 0); if (v < en) en = v; }
  if (P.openKind === 'cift' && top > 100) en += 40;
  return en + araRisk(P);
}
function araRisk(P) {   // masaya koyduğum okeylerin alınma riski (puan)
  if (!G.deck.length) return 0; const rt = okeyRiskTab(P); let r = 0;
  for (const m of G.table) for (const x of m.items) { if (!x.t.wild || (x.by !== undefined ? x.by : m.owner) !== P.i) continue;
    let c = x.c, n = x.n; if (m.kind === 'pair') { const o = m.items.find(y => y !== x); if (!o || o.t.wild) continue; c = o.t.c; n = o.t.n; } else if (m.type === 'set' && m.items.length === 3) { r += m.items.filter(y => y.t.wild).length > 1 ? rt[2] : 4; continue; }
    r += rt[Math.max(0, 2 - gorunenSay(c, n) - P.hand.filter(t => !t.wild && t.c === c && t.n === n).length)] || 0; }
  return r;
}
// Masaya koyduğum okeyin benden sonra oynayacaklarca alınma ihtimalinin puan karşılığı: [0, 1, 2 kopyası görünmüyorsa]
function okeyRiskTab(P) {
  const L = G.deck.length, r = [0, 0, 0]; if (!L) return r; const ceza = penOn('okeyCal') ? 101 : 25;
  let gz = L; for (const o of G.players) if (o !== P) gz += handOf(o).length;
  for (let u = 1; u < 3; u++) { let yok = 1; for (let k = 1; k <= Math.min(3, L); k++) { const o = G.players[(P.i + k) % 4]; if (G.cfg.team && k === 2) continue; const h = handOf(o).length / gz; yok *= 1 - (o.opened ? 1 : G.cfg.mode === 'katlamali' ? 0.25 : 0.5) * (1 - Math.pow(1 - h, u)); } r[u] = ceza * (1 - yok); }
  return r;
}
// çekirdek arama: tas (eldeki taşlar), masa (G.table biçimi), mod S seri / C çift, need: açılış şartı (0: zaten açık)
function bhAra(P, tas, masa, mod, need, amac, sinir, ust) {
  const side = P.sideTile && !P.sideUsed && tas.includes(P.sideTile) ? P.sideTile : null, bitir = amac === 'bitir', planlar = [];
  const cnt = new Int8Array(53); let Wh = 0, gf = -1;
  for (const t of tas) { if (t.wild) Wh++; else { const f = t.c * 13 + t.n - 1; cnt[f]++; if (t.gost) gf = f; } }
  const sf = side && !side.wild ? side.c * 13 + side.n - 1 : -1, cntS = sf >= 0 ? cnt[sf] : 0, kat = mod === 'C' ? 2 : 1;
  const pairOk = mod === 'C' || G.players.some(p => p !== P && p.opened && p.openKind === 'cift');
  const cnt0 = cnt.slice(), rt = bitir ? [0, 0, 0] : okeyRiskTab(P), risk = rt[1] > 0, rsk = (c, n) => (risk ? rt[Math.max(0, 2 - gorunenSay(c, n) - (cnt0[c * 13 + n - 1] || 0))] || 0 : 0);
  const runs = [], sets = [], prs = []; let pot = 0, gpot = 0;
  for (const m of masa) {
    if (m.kind === 'series') {
      if (m.type === 'run') { const lo = m.items[0].p, hi = m.items[m.items.length - 1].p, c = m.items[0].c, w = []; for (const x of m.items) if (x.t.wild) w.push(x.p); const L = m.lim && m.lim.turn === G.turnNo && m.lim.by === P.i ? m.lim : null;
        for (const p of w) if (cnt[c * 13 + p - 1]) pot++;
        runs.push({ id: m.id, c, lo, hi, w, sl: L ? L.lo : 0, sh: L ? L.hi : 0 }); }
      else { let mask = 0, w = 0; for (const x of m.items) if (x.t.wild) w++; else mask |= 1 << x.c; const n = m.items[0].n, k = m.items.length;
        if (w) { let v = 0; for (let c = 0; c < 4; c++) if (!(mask & (1 << c)) && cnt[c * 13 + n - 1]) v++; pot += k === 4 || w > 1 ? Math.min(v, w) : v > 1 ? 1 : 0; }
        sets.push({ id: m.id, n, mask, k, w, b: w === 1 && k === 3 && m.items.some(x => x.t.wild && (x.by !== undefined ? x.by : m.owner) === P.i) ? 1 : 0 }); }
    } else { const a = m.items[0].t, b = m.items[1].t, j = pj(a) && !pj(b) ? [a, b] : pj(b) && !pj(a) ? [b, a] : null; if (j) { const f = j[1].c * 13 + j[1].n - 1; prs.push({ id: m.id, f, w: j[0].wild ? 1 : 0, al: 0 }); if (cnt[f]) { if (j[0].wild) pot++; else gpot++; } } }
  }
  const Wcap = Wh + pot;
  if (bitir) {   // ön eleme: hiçbir yere gidemeyen en az iki taş varsa bitmez
    let bos = 0, okeyle = 0;
    for (let f = 0; f < 52 && bos < 2; f++) for (let q = 0; q < cnt[f]; q++) {
      const c = (f / 13) | 0, n = f % 13 + 1; let ok = 0;   // 2: okeysiz yer var, 1: ancak okeyle
      if (pairOk && (cnt[f] > 1 || (gf >= 0 && gf !== f) || gpot)) ok = 2;
      for (const r of runs) { if (ok > 1) break; if (r.c !== c) continue; if (r.w.includes(n)) ok = 2; let ek = 0; if (n > r.hi) { for (let p = r.hi + 1; p < n; p++) if (!cnt[c * 13 + p - 1]) ek++; } else if (n < r.lo) { for (let p = n + 1; p < r.lo; p++) if (!cnt[c * 13 + p - 1]) ek++; } else continue; if (!ek) ok = 2; else if (ek <= Wcap) ok = Math.max(ok, 1); }
      if (ok < 2) for (const s of sets) if (s.n === n && !(s.mask & (1 << c)) && (s.k < 4 || s.w)) { ok = 2; break; }
      if (ok < 2) for (const p of prs) if (p.f === f) { ok = 2; break; }
      if (ok < 2 && mod === 'S') {
        let r = 0; for (let x = 0; x < 4; x++) if (cnt[x * 13 + n - 1]) r++; if (r >= 3) ok = 2; else if (r + Wcap >= 3) ok = Math.max(ok, 1);
        for (let a = Math.max(1, n - 2); a <= Math.min(n, 11) && ok < 2; a++) { let v = 0; for (let p = a; p < a + 3; p++) if (cnt[c * 13 + p - 1]) v++; if (v === 3) ok = 2; else if (v + Wcap >= 3) ok = Math.max(ok, 1); }
      }
      if (ok < 2 && pairOk && Wcap) ok = Math.max(ok, 1);
      if (!ok) bos++; else if (ok === 1) okeyle++;
    }
    if (bos > 1 || okeyle > 2 * Wcap + (1 - bos)) return planlar;
  }
  let nodes = 0, enIyi = ust === undefined ? 1e9 : ust, used = 0, gain = 0, gG = 0, gUsed = 0, gRes = 0, ktop = 0, kmax = 0, rk = 0; const keep = [], ops = [];
  const wYer = () => {   // artan okey için yer: 0 güvenli, 1 riskli, -1 yok
    let en = -1; const bak = (c, n) => { if (en === 0) return; const x = rsk(c, n); if (en < 0 || x < en) en = x; };
    for (const r of runs) { if (r.hi < 13 && (mod === 'S' || r.sh < 2)) bak(r.c, r.hi + 1); if (r.lo > 1 && (mod === 'S' || r.sl < 2)) bak(r.c, r.lo - 1); }
    for (const s of sets) if (s.k < 4) bak([0, 1, 2, 3].find(c => !(s.mask & (1 << c))), s.n);
    for (const o of ops) { if (o[0] === 'run') { if (o[2] > 1) bak(o[1], o[2] - 1); if (o[2] + o[3] - 1 < 13) bak(o[1], o[2] + o[3]); } else if (o[0] === 'set' && o[2].length + o[3] < 4) bak([0, 1, 2, 3].find(c => !o[2].includes(c)), o[1]); }
    return en;
  };
  const islek = f => { const c = (f / 13) | 0, n = f % 13 + 1;   // son durumda bu taş işlek mi (atılırsa 101)
    for (const r of runs) if (r.c === c && ((r.hi < 13 && n === r.hi + 1) || (r.lo > 1 && n === r.lo - 1) || r.w.includes(n))) return true;
    for (const x of sets) if (x.n === n && !(x.mask & (1 << c)) && (x.k < 4 || x.w)) return true;
    for (const p of prs) if (p.f === f && !p.al) return true;
    for (const o of ops) { if (o[0] === 'run' && o[1] === c) { if (n === o[2] - 1 || n === o[2] + o[3] || (o[6] & (1 << n)) || SERI_BOL[o[3]].some(b => n === o[2] + b || n === o[2] + b - 1)) return true; } else if (o[0] === 'set' && o[1] === n && !o[2].includes(c)) return true; else if (o[0] === 'cift' && o[1] === f && o[2] !== 'es') return true; }
    return false; };
  const leaf = () => {
    const bal = Wh + gain - used; if (bal < 0) return;
    let kt = ktop, km = kmax, kn = keep.length; if (gRes > gUsed) { const gn = gf % 13 + 1; kt += gn; km = Math.max(km, gn); kn++; }
    if (bitir && kn > 1) return;
    if (kn === 0 && bal === 0) return;                 // atacak taş kalmaz
    if (side && (sf < 0 ? bal > 0 : keep.filter(x => x === sf).length >= (kn === 1 ? 1 : cntS))) return;   // yandan alınan taş kullanılmalı (eşi de bu tur atılamaz)
    let atW = false, bosta = 0, ek = 0; if (bal > 0) { if (kn === 0) atW = true; bosta = bal - (atW ? 1 : 0); if (bosta) { const y = wYer(); if (y < 0) { if (bitir) return; kt += 101 * bosta; } else { ek = y; bosta = 0; } } }
    if (need) {   // açılış: sadece eldeki okeylerle kurulan perler/çiftler sayılır
      if (mod === 'S') {
        const ms = []; let tw = 0; for (const o of ops) if (o[0] === 'run' || o[0] === 'set') { const r = o[0] === 'run', w = r ? o[5] : o[3]; tw += w; const x = { o, w, v: o[4], son: false, seg: null, sv: 0, s: sf >= 0 && (r ? (o[1] === ((sf / 13) | 0) && sf % 13 + 1 >= o[2] && sf % 13 + 1 < o[2] + o[3] && !(o[6] & (1 << (sf % 13 + 1)))) : (o[1] === sf % 13 + 1 && o[2].includes((sf / 13) | 0))) };
          if (w) {   // okeysiz kısmı tek başına per mi: açılışta o kısım iner, okey masadan alınınca uzatılır
            if (!r) { if (o[2].length >= 3) { x.seg = [0, 0]; x.sv = o[1] * o[2].length; } }
            else for (let p = o[2], bs = 0, v = 0; p <= o[2] + o[3]; p++) { if (p === o[2] + o[3] || (o[6] & (1 << p))) { if (bs && p - bs >= 3 && v > x.sv) { x.sv = v; x.seg = [bs, p - 1]; } bs = 0; v = 0; } else { if (!bs) bs = p; v += p; } }
          }
          ms.push(x); }
        if (tw > Wh) { for (const x of ms.slice().sort((q, z) => (q.s - z.s) || ((q.v - q.sv) / Math.max(1, q.w) - (z.v - z.sv) / Math.max(1, z.w)))) { if (tw <= Wh) break; if (x.w) { x.son = true; tw -= x.w; } } if (tw > Wh) return; }
        let v = 0; for (const x of ms) v += x.son ? x.sv : x.v; if (v < need) return;
        if (side && !ms.some(x => x.s && (!x.son || (x.seg && (x.o[0] === 'set' || (sf % 13 + 1 >= x.seg[0] && sf % 13 + 1 <= x.seg[1])))))) return;
        for (const x of ms) { x.o.son = x.son; x.o.seg = x.son ? x.seg : null; }
      } else { const cf = ops.filter(o => o[0] === 'cift'), jw = cf.filter(o => o[2] === 'w').length; if (cf.length - Math.max(0, jw - Wh) < need) return; if (side && !cf.some(o => o[1] === sf)) return; }
    }
    let v; if (kn === 0 || (kn === 1 && !bosta)) v = -101 * (atW ? 2 : 1);
    else { let at = -101; const kl = gRes > gUsed ? keep.concat(gf) : keep; for (const f of kl) { const n = f % 13 + 1; if (n > at && f !== sf && !islek(f)) at = n; } v = (kt - Math.max(0, at)) * kat + (at < 0 ? 101 - Math.min(...kl.map(f => f % 13 + 1)) * 0 : 0) + rk + ek; }
    if (v >= enIyi + (planlar.length < 3 && !bitir ? 6 : 0)) return;
    if (v < enIyi) enIyi = v; planlar.push({ v, mod, atW, ops: ops.map(o => { const q = o.slice(); q.son = o.son; q.seg = o.seg; return q; }) }); planlar.sort((a, b) => a.v - b.v); if (planlar.length > 4) planlar.pop();
  };
  // aynı duruma ikinci kez girme (farklı sırayla gelinen aynı masa + aynı kalan el)
  const gorulen = new Map();
  const tekrar = f => {
    let a = f * 97 + keep.length, b = used * 31 + gain;
    for (let k = f; k < 52; k++) if (cnt[k]) { a = (Math.imul(a, 31) + BH_A[k] * cnt[k]) | 0; b = (Math.imul(b, 37) + BH_B[k] * cnt[k]) | 0; }
    for (const r of runs) { let w = 0; for (const x of r.w) w |= 1 << x; const z = r.lo * 14 + r.hi + r.sl * 200 + r.sh * 600; a = (Math.imul(a, 33) ^ z) | 0; b = (Math.imul(b, 41) + z * 7 + w) | 0; }
    for (const x of sets) { const z = x.mask * 50 + x.k * 5 + x.w; a = (Math.imul(a, 35) ^ z) | 0; b = (Math.imul(b, 43) + z) | 0; }
    let pa = 0; for (const p of prs) pa = pa * 2 + p.al; a = (Math.imul(a, 29) + pa * 11 + gRes * 5 + gUsed * 3 + gG) | 0;
    if (need) { let v = 0; for (const o of ops) if (mod === 'S' ? o[0] === 'run' || o[0] === 'set' : o[0] === 'cift') v += mod === 'S' ? o[4] : 1; b = (Math.imul(b, 47) + Math.min(need + 40, v)) | 0; }
    const k = (a >>> 0) * 2097152 + (b >>> 11), g = gorulen.get(k);
    if (bitir) { if (g) return true; gorulen.set(k, 1); return false; }
    if (g && g[0] <= ktop + rk && g[1] >= kmax) return true; if (!g || (ktop + rk <= g[0] && kmax >= g[1])) gorulen.set(k, [ktop + rk, kmax]); return false;
  };
  const dfs = f => {
    if (++nodes > sinir || (bitir && enIyi < -101 - (Wcap ? 100 : 0))) return;
    if (!(nodes & 511) && Date.now() > BH.son) { sinir = 0; return; }
    while (f < 52 && !cnt[f]) f++;
    if (f >= 52) { leaf(); return; }
    if (tekrar(f)) return;
    const c = (f / 13) | 0, n = f % 13 + 1, W = Wcap - used; cnt[f]--;
    for (const r of runs) { if (r.c !== c) continue;   // masadaki seriler
      if (r.w.includes(n)) { const w0 = r.w; r.w = w0.filter(x => x !== n); gain++; ops.push(['cal', r.id, f]); dfs(f); ops.pop(); gain--; r.w = w0; }
      if (n > r.hi) { const g = n - r.hi - 1; if (g <= W && (mod === 'S' || r.sh + g + 1 <= 2)) { const h0 = r.hi; let rr = 0; if (g && risk) for (let p = r.hi + 1; p < n; p++) rr += rsk(c, p); r.hi = n; r.sh += g + 1; used += g; rk += rr; ops.push(['uzat', r.id, 'hi', h0 + 1, n, g]); dfs(f); ops.pop(); rk -= rr; used -= g; r.sh -= g + 1; r.hi = h0; } }
      else if (n < r.lo) { const l0 = r.lo, al = []; let g = 0; for (let p = n + 1; p < l0; p++) { const x = c * 13 + p - 1; if (cnt[x]) { cnt[x]--; al.push(x); } else g++; }
        if (g <= W && (mod === 'S' || r.sl + l0 - n <= 2)) { let rr = 0; if (g && risk) for (let p = n + 1; p < l0; p++) if (!al.includes(c * 13 + p - 1)) rr += rsk(c, p); r.lo = n; r.sl += l0 - n; used += g; rk += rr; ops.push(['uzat', r.id, 'lo', l0 - 1, n, g]); dfs(f); ops.pop(); rk -= rr; used -= g; r.sl -= l0 - n; r.lo = l0; }
        for (const x of al) cnt[x]++; } }
    for (const s of sets) { if (s.n !== n || (s.mask & (1 << c))) continue;
      if (s.k < 4) { s.mask |= 1 << c; s.k++; let rr = 0; if (s.b && risk) { for (let x = 0; x < 4; x++) if (!(s.mask & (1 << x))) rr = rsk(x, n); } rk += rr; ops.push(['kut', s.id, f]); dfs(f); ops.pop(); rk -= rr; s.k--; s.mask &= ~(1 << c); }
      if (s.w && (s.k === 4 || s.w > 1)) { s.mask |= 1 << c; s.w--; gain++; ops.push(['cal', s.id, f]); dfs(f); ops.pop(); gain--; s.w++; s.mask &= ~(1 << c); } }
    for (const p of prs) if (p.f === f && !p.al) { p.al = 1; if (p.w) gain++; else gG++; ops.push(['cal', p.id, f]); dfs(f); ops.pop(); if (p.w) gain--; else gG--; p.al = 0; }
    if (mod === 'S') {
      const av = []; for (let x = c + 1; x < 4; x++) if (cnt[x * 13 + n - 1]) av.push(x);
      for (let mk = (1 << av.length) - 1; mk >= 0; mk--) { const cs = [c]; for (let b = 0; b < av.length; b++) if (mk & (1 << b)) cs.push(av[b]); const k = cs.length;
        for (let wu = Math.max(0, 3 - k); wu <= Math.min(W, 4 - k); wu++) { let rr = 0; if (wu && risk) { if (k + wu === 4) { for (let x = 0; x < 4; x++) if (!cs.includes(x)) rr += rsk(x, n); } else if (wu > 1) rr = rt[2]; else rr = 4; } for (let q = 1; q < k; q++) cnt[cs[q] * 13 + n - 1]--; used += wu; rk += rr; ops.push(['set', n, cs, wu, n * (k + wu)]); dfs(f); ops.pop(); rk -= rr; used -= wu; for (let q = 1; q < k; q++) cnt[cs[q] * 13 + n - 1]++; } }
      for (let a = n; a >= Math.max(1, n - W); a--) { let wu = n - a, val = 0, len = 0, wm = 0; for (let p = a; p <= n; p++) { val += p; len++; if (p < n) wm |= 1 << p; } const al = [];
        const koy = () => { let rr = 0; if (wm && risk) for (let p = a; p < a + len; p++) if (wm & (1 << p)) rr += rsk(c, p); used += wu; rk += rr; ops.push(['run', c, a, len, val, wu, wm]); dfs(f); ops.pop(); rk -= rr; used -= wu; };
        if (len >= 3) koy();
        for (let p = n + 1; p <= 13; p++) { const x = c * 13 + p - 1; if (cnt[x]) { cnt[x]--; al.push(x); } else if (wu < W) { wu++; wm |= 1 << p; } else break; val += p; len++; if (len >= 3) koy(); }
        for (const x of al) cnt[x]++; }
    }
    if (pairOk) {
      if (cnt[f]) { cnt[f]--; ops.push(['cift', f, 'es']); dfs(f); ops.pop(); cnt[f]++; }
      if (gf >= 0 && f !== gf && f !== sf) { if (gRes > gUsed) { gUsed++; ops.push(['cift', f, 'g']); dfs(f); ops.pop(); gUsed--; } else if (f < gf && !gRes && cnt[gf]) { cnt[gf]--; gRes++; gUsed++; ops.push(['cift', f, 'g']); dfs(f); ops.pop(); gUsed--; gRes--; cnt[gf]++; } }
      if (gG > 0 && f !== sf) { gG--; ops.push(['cift', f, 'g']); dfs(f); ops.pop(); gG++; }
      if (W > 0) { const rr = risk ? rsk(c, n) : 0; used++; rk += rr; ops.push(['cift', f, 'w']); dfs(f); ops.pop(); rk -= rr; used--; }
      if (f === gf && !gRes) { gRes++; dfs(f); gRes--; }
    }
    if (bitir ? keep.length + (gRes > gUsed ? 1 : 0) < 1 : (ktop + n - Math.max(kmax, n)) * kat < enIyi + (planlar.length < 3 ? 6 : 0)) { const k0 = kmax; keep.push(f); ktop += n; if (n > kmax) kmax = n; dfs(f); keep.pop(); ktop -= n; kmax = k0; }
    cnt[f]++;
  };
  dfs(0); BH.n += nodes;
  return planlar;
}
// bu tur için en iyi plan adayları
function birlesikAra(P, amac, sinir) {
  BH.n = 0; BH.son = Date.now() + ileriButce(); const side = P.sideTile && !P.sideUsed ? P.sideTile : null; if (side && side.wild) return [];
  if (P.opened) { const pl = bhAra(P, P.hand, G.table, P.openKind === 'cift' ? 'C' : 'S', 0, amac, sinir); return amac === 'az' && !side ? pl.concat({ v: 1e6, mod: P.openKind === 'cift' ? 'C' : 'S', atW: false, ops: [] }) : pl; }
  const sn = seriesNeed(P.i), pn = pairsNeed(P.i), sv = bestSeries(P.hand).value, pc = bestPairs(P.hand).pairs.length;
  let pl = [];
  if (amac === 'bitir') { if (sv >= sn) pl = bhAra(P, P.hand, G.table, 'S', sn, amac, sinir); if (pc >= pn && !(pl.length && pl[0].v < -101)) pl = pl.concat(bhAra(P, P.hand, G.table, 'C', pn, amac, sinir)); return pl.sort((a, b) => a.v - b.v).slice(0, 4); }
  // 'az': önce açılış adayları (bazı taşlar masaya işlenecek / çift inecek diye dışarıda bırakılır), sonra artan taşların en iyi dağılımı
  const ek = (o, ms) => { for (const p of o) { p.ac = ms; pl.push(p); } }; let ust = 1e9;
  if (sv >= sn) {
    const D = [], yer = t => !t.wild && G.table.some(m => (m.kind === 'series' && extendOptions(m, t)) || findSwapIdx(m, t) >= 0), cy = canPairLay({ opened: true, openKind: 'seri', i: P.i }) || G.players.some(p => p !== P && p.opened && p.openKind === 'cift');
    const zincir = new Set(); for (const m of G.table) if (m.kind === 'series' && m.type === 'run') { const c = m.items[0].c; for (const y of [1, -1]) for (let p = (y > 0 ? m.items[m.items.length - 1].p : m.items[0].p) + y; p >= 1 && p <= 13; p += y) { const t = P.hand.find(z => !z.wild && z.c === c && z.n === p); if (!t) break; zincir.add(t); } }
    for (const t of P.hand) if (t !== side && (zincir.has(t) || yer(t))) D.push([t]);
    if (cy) for (const pr of bestPairs(P.hand.filter(t => !pj(t))).pairs) if (!pr.includes(side)) D.push(pr);
    const kum = [[]]; for (const a of D) kum.push(a); if (D.length > 1) { kum.push([...new Set(D.flat())]); for (let x = 0; x < D.length; x++) for (let y = x + 1; y < D.length; y++) kum.push([...new Set(D[x].concat(D[y]))]); if (D.length <= 7) for (let x = 0; x < D.length; x++) for (let y = x + 1; y < D.length; y++) for (let z = y + 1; z < D.length; z++) kum.push([...new Set(D[x].concat(D[y], D[z]))]); }
    const ws = P.hand.filter(t => t.wild); if (ws.length) { const n0 = Math.min(kum.length, 24); for (let q = 0; q < n0; q++) kum.push(kum[q].concat(ws[0])); }
    if (ws.length && G.deck.length) { const w = ws[0], kalan0 = P.hand.filter(t => t !== w && t !== side); for (let n = 1; n <= 13; n++) { const by = [null, null, null, null]; for (const t of kalan0) if (!t.wild && t.n === n && !by[t.c]) by[t.c] = t; for (let x = 0; x < 4; x++) for (let y = x + 1; y < 4; y++) if (by[x] && by[y]) kum.push({ kut: [by[x], by[y], w], n, x, y }); } }
    const gor = new Set(); for (const k of kum) { if (gor.size > 110) break; const dis = k.kut || k, kalan = P.hand.filter(t => !dis.includes(t)), p = bestSeries(kalan, side || undefined); if (k.kut) { const mis = [0, 1, 2, 3].find(c => c !== k.x && c !== k.y); p.melds.push({ kind: 'series', type: 'set', value: 3 * k.n, items: [{ t: k.kut[0], c: k.x, n: k.n }, { t: k.kut[1], c: k.y, n: k.n }, { t: k.kut[2], c: mis, n: k.n }].sort((a, b) => a.c - b.c) }); p.value += 3 * k.n; } if (!p.melds.length || p.value < sn || (side && !p.usesMust) || !araTemiz(p)) continue; if (side) forceTileIn(p, side);
      const ic = new Set(); for (const m of p.melds) for (const x of m.items) ic.add(x.t); const art = P.hand.filter(t => !ic.has(t)); if (!art.length) continue; const an = art.map(t => t.id).sort((a, b) => a - b).join(); if (gor.has(an)) continue; gor.add(an);
      const acik = p.melds.reduce((a, m) => a.concat(seriBol(m)), []), yeni = acik.map((m, q) => ({ id: -1 - q, kind: 'series', type: m.type, items: m.items, owner: P.i })), su = P.sideUsed; P.sideUsed = P.sideUsed || !!side; const o = bhAra(P, art, G.table.concat(yeni), 'S', 0, 'az', Math.max(300, sinir >> 4), ust); P.sideUsed = su; ek(o, acik); if (o.length && o[0].v < ust) ust = o[0].v; }
  }
  if (pc >= pn) { const tum = side ? pairsWith(P.hand, side, false, okeyEsSira(P)) : bestPairs(P.hand, okeyEsSira(P)).pairs; if (tum) for (let k = pn; k <= tum.length; k++) { const prs = tum.slice(0, k); if (P.hand.length - k * 2 < 1) break; const ic = new Set(prs.flat()), art = P.hand.filter(t => !ic.has(t)); const o = bhAra(P, art, G.table, 'C', 0, 'az', Math.max(300, sinir >> 3), ust); for (const p of o) { p.acC = prs; pl.push(p); } if (o.length && o[0].v < ust) ust = o[0].v; } }
  return pl.sort((a, b) => a.v - b.v).slice(0, 5);
}
// Planı gerçek kurallarla uygular (kopyada ya da gerçek oyunda). Olmayan adım varsa false.
function birlesikUygula(P, pl, sadeceAc) {
  const side = () => (P.sideTile && !P.sideUsed ? P.sideTile : null), al = (f, haric) => { const c = (f / 13) | 0, n = f % 13 + 1, s = side(); if (s && !s.wild && s.c === c && s.n === n && P.hand.includes(s) && !(haric && haric.includes(s))) return s; const u = P.hand.filter(t => !t.wild && t.c === c && t.n === n && !(haric && haric.includes(t))); return u.find(t => !t.gost) || u[0]; };
  const ms0 = G.meldSeq, okey = (haric, yan) => { const u = P.hand.filter(t => t.wild && !haric.includes(t)); return (yan ? u.find(t => !yerdenOkey(P, t)) : u.find(t => yerdenOkey(P, t))) || (yan ? null : u[0]); }, M = id => { const q = id < 0 ? ms0 - 1 - id : id; return G.table.find(m => m.id === q); };
  const per = (o, kul) => { const its = [], s = side(), nat = [];
    if (o[0] === 'run') { for (let k = 0, p = o[2]; k < o[3]; k++, p++) { if (o[6] & (1 << p)) its.push({ c: o[1], n: p, p, w: 1 }); else { const t = al(o[1] * 13 + p - 1, kul); if (!t) return null; kul.push(t); nat.push(t); its.push({ t, c: o[1], n: p, p }); } } }
    else { const mis = [0, 1, 2, 3].filter(c => !o[2].includes(c)); for (const c of o[2]) { const t = al(c * 13 + o[1] - 1, kul); if (!t) return null; kul.push(t); nat.push(t); its.push({ t, c, n: o[1] }); } for (let q = 0; q < o[3]; q++) its.push({ c: mis[q], n: o[1], w: 1 }); its.sort((a, b) => a.c - b.c); }
    for (const x of its) if (x.w) { const w = okey(kul, s && nat.includes(s)); if (!w) return null; kul.push(w); x.t = w; delete x.w; }
    return { kind: 'series', type: o[0], items: its, value: o[4] }; };
  let kalan = pl.ops.slice();
  if (!P.opened) {
    if (pl.ac) openSeries(P.i, pl.ac.map(m => Object.assign({}, m, { items: m.items.slice() })));
    else if (pl.acC) openPairs(P.i, pl.acC.map(p => p.slice()));
    else if (pl.mod === 'S') { const ac = kalan.filter(o => (o[0] === 'run' || o[0] === 'set') && (!o.son || o.seg)), kul = [], ms = [], ek = [];
      for (const o of ac) { let q = o; if (o.son) { if (o[0] === 'set') q = ['set', o[1], o[2], 0, o[1] * o[2].length]; else { const [x, y] = o.seg; let v = 0; for (let p = x; p <= y; p++) v += p; q = ['run', o[1], x, y - x + 1, v, 0, 0]; } }
        const m = per(q, kul); if (!m) return false; const par = seriBol(m), ilk = -1 - ms.length, sonu = ilk - par.length + 1;   // uzun seri masaya parça parça iner: sola ilk, sağa son parça uzatılır
        if (o.son) { if (o[0] === 'set') ek.push(['kutw', ilk]); else { const [x, y] = o.seg, son = o[2] + o[3] - 1; if (y < son) ek.push(['uzat2', sonu, 1, y + 1, son, o[6]]); if (x > o[2]) ek.push(['uzat2', ilk, -1, x - 1, o[2], o[6]]); } } ms.push(...par); }
      if (!ms.length || ms.some(m => m.items.some(x => x.t.fromPair))) return false; openSeries(P.i, ms); kalan = kalan.filter(o => !ac.includes(o)).concat(ek); }
    else { const kul = [], prs = [], ac = []; for (const o of kalan.filter(o => o[0] === 'cift').sort((a, b) => (a[2] === 'w') - (b[2] === 'w'))) { const a = al(o[1], kul); if (!a) return false; const b = o[2] === 'es' ? al(o[1], kul.concat(a)) : o[2] === 'g' ? P.hand.find(t => t.gost && !t.wild && !kul.includes(t)) : okey(kul.concat(a), false); if (!b) continue; kul.push(a, b); prs.push([a, b]); ac.push(o); } if (prs.length < pairsNeed(P.i)) return false; openPairs(P.i, prs); kalan = kalan.filter(o => !ac.includes(o)); }
    if (!P.opened) return false;
    if (sadeceAc) return true;
  }
  for (let tur = 0; kalan.length && tur < 40; tur++) {
    let oldu = false;
    for (const o of kalan.slice()) {
      const h0 = P.hand.length; let t = null, bit = false;
      if (o[0] === 'cal') { t = al(o[2]); const m = M(o[1]), ix = m && t ? findSwapIdx(m, t) : -1; if (ix >= 0) { const j = swapOkey(P.i, m, ix, t); removeFromHand(P, t); noteUse(P, t); P.hand.push(j); bit = true; } }
      else if (o[0] === 'kut') { t = al(o[2]); const m = M(o[1]), x = m && t && extOpts(P, m, t); if (x) { processTile(P.i, t, m, x[0]); bit = true; } }
      else if (o[0] === 'uzat') { const m = M(o[1]), yon = o[2] === 'hi' ? 1 : -1; if (m && (o[5] === 0 || P.hand.filter(z => z.wild).length >= o[5])) { bit = true; for (let p = o[3]; yon > 0 ? p <= o[4] : p >= o[4]; p += yon) { const son = p === o[4], q = al(m.items[0].c * 13 + p - 1), z = q || okey([], false); if (!z || (son && !q)) { bit = false; break; } const x = extOpts(P, m, z), y = x && x.find(u => u.p === p); if (!y) { bit = false; break; } processTile(P.i, z, m, y); } if (!bit) return false; } }
      else if (o[0] === 'kutw') { const m = M(o[1]), z = okey([], false), x = m && z && P.hand.length > 1 && extOpts(P, m, z); if (x) { processTile(P.i, z, m, x[0]); bit = true; } }
      else if (o[0] === 'uzat2') { const m = M(o[1]); let gw = 0; for (let p = o[3]; o[2] > 0 ? p <= o[4] : p >= o[4]; p += o[2]) if (o[5] & (1 << p)) gw++; if (m && P.hand.filter(z => z.wild).length >= gw) { bit = true; for (let p = o[3]; o[2] > 0 ? p <= o[4] : p >= o[4]; p += o[2]) { const z = o[5] & (1 << p) ? okey([], false) : al(m.items[0].c * 13 + p - 1), x = z && extOpts(P, m, z), y = x && x.find(u => u.p === p); if (!y) return false; processTile(P.i, z, m, y); } } }
      else if (o[0] === 'cift') { const a = al(o[1]); const b = !a ? null : o[2] === 'es' ? al(o[1], [a]) : o[2] === 'g' ? P.hand.find(z => z.gost && !z.wild && z !== a) : okey([a], a === side()); if (a && b && !yasakGrup(P, [a, b]) && !gostYan(P, [a, b])) { addPairs(P.i, [[a, b]]); bit = P.hand.length < h0; } }
      else { const m = per(o, []); if (m && !yasakGrup(P, m.items.map(x => x.t)) && P.hand.length > m.items.length) { layMelds(P.i, [m]); bit = P.hand.length < h0; } }
      if (bit) { kalan.splice(kalan.indexOf(o), 1); oldu = true; }
    }
    if (!oldu) return false;
  }
  // artan okey(ler): bitirirken okey atılmıyorsa çalınamaz yere, yoksa herhangi bir uca
  for (let q = 0; q < 3; q++) { const ws = P.hand.filter(t => t.wild); if (P.hand.length < 2 || !ws.length || (pl.atW && ws.length === 1)) break; const w = ws[0], gy = okeyGuvenliYer(P, w); if (gy) { processTile(P.i, w, gy.m, gy.o); continue; } let k = false; for (const m of G.table) { const x = extOpts(P, m, w); if (x) { processTile(P.i, w, m, x[0]); k = true; break; } } if (!k) break; }
  return true;
}
// Planları kopyada gerçek kurallarla dener; en iyi geçerli planı döndürür: { v, pl }
function birlesik(P, amac, sinir) {
  const pls = birlesikAra(P, amac, sinir || 4000); if (!pls.length) return null;
  const g0 = G, i = P.i, sus = {}, gt = []; for (const k of Object.keys(H)) if (typeof H[k] === 'function' && k !== 'wait') { sus[k] = H[k]; H[k] = BOS; } for (const t of P.hand) if (isGostTwin(t)) gt.push([t, t.gost]);
  let en = null;
  try { for (const pl of pls) { G = simKlon(g0); const Q = G.players[i]; let ok = false; try { ok = birlesikUygula(Q, pl); } catch (e) { ok = false; } if (!ok) { continue; } const v = araPuan(Q); if (!en || v < en.v) en = { v, pl }; if (amac === 'bitir' && v < 0) break; } }
  finally { G = g0; for (const k in sus) H[k] = sus[k]; for (const [t, q] of gt) t.gost = q; }
  return en;
}
// normal işleme adımı
function botIsle(P) {
  const sp = takeSnap(P), ob = cz(P) && P.openKind === 'seri' && P.hand.some(t => t.wild) && sessizDene(P, () => { botProcess(P, false, true, true, true); return P.hand.length === 1 && P.hand[0].wild; });
  let n = ob ? botProcess(P, false, true, true, true) : botProcess(P); if (n && P.hand.length === 0) { restoreSnap(P, sp); n = botProcessLimited(P); } return n;
}
// normal aklın aynı anda yapacağının puanı (atıştan önceki el üzerinden, aynı formülle); destedeki taşa bakmaz
function araBot(P, adim) {
  const g0 = G, i = P.i, sus = {}, gt = []; for (const k of Object.keys(H)) if (typeof H[k] === 'function' && k !== 'wait') { sus[k] = H[k]; H[k] = BOS; } for (const t of P.hand) if (isGostTwin(t)) gt.push([t, t.gost]);
  let v = 1e6;
  try { G = simKlon(g0); const Q = G.players[i]; if (adim <= 2 && !Q.opened) { const sn = takeSnap(Q), k = botTryOpen(Q); if (k && Q.hand.length === 0) restoreSnap(Q, sn); } if (Q.opened) { botIsle(Q); if (Q.sideTile && !Q.sideUsed) { const sl = takeSnap(Q); botLaySide(Q); if (Q.hand.length === 0) restoreSnap(Q, sl); } } v = araPuan(Q); }
  finally { G = g0; for (const k in sus) H[k] = sus[k]; for (const [t, q] of gt) t.gost = q; }
  return v;
}
// soldaki taşı alırsam bu tur bitirebiliyor muyum
function yanBiter(P) {
  const pv = G.players[(P.i + 3) % 4], y = pv.discards[pv.discards.length - 1]; if (!y || y.wild || G.turnNo <= 4) return false;
  if (!P.opened && bestSeries(P.hand.concat(y), y).value < seriesNeed(P.i) && bestPairs(P.hand.concat(y)).pairs.length < pairsNeed(P.i)) return false;
  const g0 = G, i = P.i, sus = {}; for (const k of Object.keys(H)) if (typeof H[k] === 'function' && k !== 'wait') { sus[k] = H[k]; H[k] = BOS; } let r = null;
  try { G = simKlon(g0); takeSide(i); r = birlesik(G.players[i], 'bitir', 20000); } finally { G = g0; for (const k in sus) H[k] = sus[k]; }
  if (r && r.v < 0) { return true; } return false;
}
// AÇARKEN: bu tur eli bitiren zincir varsa ya da son sıramda en az puan bırakan dizilim varsa onunla açar (gerisi akilliIsle)
function akilliAc(P) {
  const yan = P.sideTile && !P.sideUsed; if (P.opened || G.turnNo <= 4) return false;
  if (!yan && bestSeries(P.hand).value < seriesNeed(P.i) && bestPairs(P.hand).pairs.length < pairsNeed(P.i)) return false;
  if (oz(P, 'bitir')) { const r = birlesik(P, 'bitir', 20000); if (r && r.v < 0) { return birlesikUygula(P, r.pl, true); } }
  if (oz(P, 'sonHesap') && G.deck.length <= 3 && !yan) { const r = birlesik(P, 'az', 20000); if (r && r.v < 202 && r.v < araBot(P, 2) - 0.5) { return birlesikUygula(P, r.pl, true); } }
  return false;
}
// AÇIKKEN: eli bitiren zincir ya da son sırada en az puan bırakan dizilim. Dönen: yerleşen taş (0: normal akıl oynasın, -1: bu tur zaten yapıldı)
function akilliIsle(P) {
  const h0 = P.hand.length; if (P._hazirT === G.turnNo) return -1; if (h0 < 2) return 0;
  if (oz(P, 'bitir')) { const r = birlesik(P, 'bitir', 20000); if (r && r.v < 0) { if (birlesikUygula(P, r.pl)) { logEv(P.i, (h0 - P.hand.length) + ' taş işledi'); P._hazirT = G.turnNo; return h0 - P.hand.length; } } }
  if (oz(P, 'sonHesap') && G.deck.length <= 3) { const r = birlesik(P, 'az', 20000); if (r && r.pl.ops.length && r.v < araBot(P, 3) - 0.5) { if (birlesikUygula(P, r.pl)) { logEv(P.i, (h0 - P.hand.length) + ' taş işledi'); P._hazirT = G.turnNo; return h0 - P.hand.length; } } }
  return 0;
}
// BİTİŞ KAPILARI: bu taşlarla (atıştan sonraki el) bir sonraki çekişte HANGİ taş gelirse el biter? { hepsi } ya da { yuz[52] }
function bhKapi(P, tas, masa, mod, need, sinir) {
  const R = { hepsi: false, yuz: new Uint8Array(52), n: 0 }, yuz = R.yuz;
  const cnt = new Int8Array(53); let Wh = 0, gf = -1;
  for (const t of tas) { if (t.wild) Wh++; else { const f = t.c * 13 + t.n - 1; cnt[f]++; if (t.gost) gf = f; } }
  const pairOk = mod === 'C' || G.players.some(p => p !== P && p.opened && p.openKind === 'cift');
  const runs = [], sets = [], prs = []; let pot = 0;
  for (const m of masa) {
    if (m.kind === 'series') {
      if (m.type === 'run') { const lo = m.items[0].p, hi = m.items[m.items.length - 1].p, c = m.items[0].c, w = []; for (const x of m.items) if (x.t.wild) w.push(x.p); for (const p of w) if (cnt[c * 13 + p - 1]) pot++; runs.push({ c, lo, hi, w, sl: 0, sh: 0 }); }
      else { let mask = 0, w = 0; for (const x of m.items) if (x.t.wild) w++; else mask |= 1 << x.c; const n = m.items[0].n, k = m.items.length; if (w) { let v = 0; for (let c = 0; c < 4; c++) if (!(mask & (1 << c)) && cnt[c * 13 + n - 1]) v++; pot += k === 4 || w > 1 ? Math.min(v, w) : v > 1 ? 1 : 0; } sets.push({ n, mask, k, w }); }
    } else { const a = m.items[0].t, b = m.items[1].t, j = pj(a) && !pj(b) ? [a, b] : pj(b) && !pj(a) ? [b, a] : null; if (j && j[0].wild) { const f = j[1].c * 13 + j[1].n - 1; prs.push({ f, al: 0 }); if (cnt[f]) pot++; } }
  }
  let Wc0 = Wh + pot;
  { // ön eleme: X ile birlikte bile yeri olmayan taş en fazla 1
    const Wc = Wc0 + 1; let bos = 0, dar = 0;
    for (let f = 0; f < 52 && bos < 2; f++) for (let q = 0; q < cnt[f]; q++) {
      const c = (f / 13) | 0, n = f % 13 + 1; let ok = 0;
      if (pairOk) ok = cnt[f] > 1 ? 2 : 1;
      for (const r of runs) { if (ok > 1) break; if (r.c !== c) continue; if (r.w.includes(n)) ok = 2; let ek = 0; if (n > r.hi) { for (let p = r.hi + 1; p < n; p++) if (!cnt[c * 13 + p - 1]) ek++; } else if (n < r.lo) { for (let p = n + 1; p < r.lo; p++) if (!cnt[c * 13 + p - 1]) ek++; } else continue; if (!ek) ok = 2; else if (ek <= Wc) ok = Math.max(ok, 1); }
      if (ok < 2) for (const s of sets) if (s.n === n && !(s.mask & (1 << c)) && (s.k < 4 || s.w)) { ok = 2; break; }
      if (ok < 2) for (const p of prs) if (p.f === f) { ok = 2; break; }
      if (ok < 2 && mod === 'S') { let r = 0; for (let x = 0; x < 4; x++) if (cnt[x * 13 + n - 1]) r++; if (r >= 3) ok = 2; else if (r + Wc >= 3) ok = Math.max(ok, 1);
        for (let a = Math.max(1, n - 2); a <= Math.min(n, 11) && ok < 2; a++) { let v = 0; for (let p = a; p < a + 3; p++) if (cnt[c * 13 + p - 1]) v++; if (v === 3) ok = 2; else if (v + Wc >= 3) ok = Math.max(ok, 1); } }
      if (!ok) bos++; else if (ok === 1) dar++;
    }
    if (bos > 1 || dar > 2 * Wc + (1 - bos)) return R;
  }
  let nodes = 0, used = 0, gain = 0, gUsed = 0, gRes = 0, kn0 = 0, xf = -1; const ops = [], gorulen = new Set();
  const ekle = (c, n) => { if (n >= 1 && n <= 13) yuz[c * 13 + n - 1] = 1; };
  const leaf = () => {
    const bal = Wh + gain - used; if (bal < 0) return; const kn = kn0 + (gRes > gUsed ? 1 : 0); if (kn > 1) return;
    if (xf >= 0 && !(kn === 1 || bal >= 1)) return;
    if (need) {
      if (mod === 'S') { let tw = 0, v = 0; const ms = []; for (const o of ops) if (o[0] === 'run' || o[0] === 'set') { const w = o[1]; tw += w; ms.push(o); v += o[2]; } if (tw > Wh) { for (const x of ms.slice().sort((q, z) => (q[2] - q[3]) / Math.max(1, q[1]) - (z[2] - z[3]) / Math.max(1, z[1]))) { if (tw <= Wh) break; if (x[1]) { tw -= x[1]; v -= x[2] - x[3]; } } if (tw > Wh) return; } if (v < need) return; }
      else { let k = 0, jw = 0; for (const o of ops) if (o[0] === 'cift') { k++; jw += o[1]; } if (k - Math.max(0, jw - Wh) < need) return; }
    }
    if (xf >= 0) { yuz[xf] = 1; return; }
    if (kn === 0 || (bal > 0 && pairOk)) { R.hepsi = true; return; }
    for (const r of runs) { if (mod === 'S' || r.sh < 2) ekle(r.c, r.hi + 1); if (mod === 'S' || r.sl < 2) ekle(r.c, r.lo - 1); for (const p of r.w) ekle(r.c, p); if (bal > 0) { ekle(r.c, r.hi + 2); ekle(r.c, r.lo - 2); } }
    for (const s of sets) if (s.k < 4 || s.w) for (let c = 0; c < 4; c++) if (!(s.mask & (1 << c))) ekle(c, s.n);
    for (const p of prs) if (!p.al) yuz[p.f] = 1;
    for (const o of ops) { if (o[0] === 'run') { ekle(o[4], o[5] - 1); ekle(o[4], o[6] + 1); } else if (o[0] === 'set' && o[5].length + o[1] < 4) for (let c = 0; c < 4; c++) if (!o[5].includes(c)) ekle(c, o[4]); }
  };
  const tekrar = f => {
    let a = f * 97 + kn0, b = used * 31 + gain + xf * 1009;
    for (let k = f; k < 52; k++) if (cnt[k]) { a = (Math.imul(a, 31) + BH_A[k] * cnt[k]) | 0; b = (Math.imul(b, 37) + BH_B[k] * cnt[k]) | 0; }
    for (const r of runs) { let w = 0; for (const x of r.w) w |= 1 << x; const z = r.lo * 14 + r.hi + r.sl * 200 + r.sh * 600; a = (Math.imul(a, 33) ^ z) | 0; b = (Math.imul(b, 41) + z * 7 + w) | 0; }
    for (const x of sets) { const z = x.mask * 50 + x.k * 5 + x.w; a = (Math.imul(a, 35) ^ z) | 0; b = (Math.imul(b, 43) + z) | 0; }
    let pa = 0; for (const p of prs) pa = pa * 2 + p.al; a = (Math.imul(a, 29) + pa * 11 + gRes * 5 + gUsed * 3) | 0;
    if (need) { let v = 0; for (const o of ops) if (mod === 'S' ? o[0] !== 'cift' : o[0] === 'cift') v += mod === 'S' ? o[2] : 1; b = (Math.imul(b, 47) + Math.min(need + 40, v)) | 0; }
    if (xf < 0) for (const o of ops) if (o[0] === 'run') a = (a + BH_A[(o[4] * 13 + o[5]) % 60] * 3 + BH_B[(o[4] * 13 + o[6]) % 60]) | 0; else if (o[0] === 'set' && o[5].length + o[1] < 4) b = (b + BH_A[o[4]] * 5) | 0;   // kapı yerleri de durumun parçası
    const k = (a >>> 0) * 2097152 + (b >>> 11); if (gorulen.has(k)) return true; gorulen.add(k); return false;
  };
  const dfs = f => {
    if (R.hepsi || ++nodes > sinir) return; if (!(nodes & 511) && Date.now() > BH.son) { sinir = 0; R.kesildi = true; return; }
    while (f < 52 && !cnt[f]) f++;
    if (f >= 52) { leaf(); return; }
    if (tekrar(f)) return;
    const c = (f / 13) | 0, n = f % 13 + 1, W = Wc0 - used; cnt[f]--;
    for (const r of runs) { if (r.c !== c) continue;
      if (r.w.includes(n)) { const w0 = r.w; r.w = w0.filter(x => x !== n); gain++; dfs(f); gain--; r.w = w0; }
      if (n > r.hi) { const g = n - r.hi - 1, h0 = r.hi; if (mod === 'S' || r.sh + g + 1 <= 2) { r.hi = n; r.sh += g + 1; if (g <= W) { used += g; dfs(f); used -= g; } if (g >= 1 && xf < 0 && g - 1 <= W) { used += g - 1; for (let p = h0 + 1; p < n; p++) { xf = c * 13 + p - 1; dfs(f); } xf = -1; used -= g - 1; } r.sh -= g + 1; r.hi = h0; } }
      else if (n < r.lo) { const l0 = r.lo, al = [], bo = []; for (let p = n + 1; p < l0; p++) { const x = c * 13 + p - 1; if (cnt[x]) { cnt[x]--; al.push(x); } else bo.push(x); } const g = bo.length;
        if (mod === 'S' || r.sl + l0 - n <= 2) { r.lo = n; r.sl += l0 - n; if (g <= W) { used += g; dfs(f); used -= g; } if (g >= 1 && xf < 0 && g - 1 <= W) { used += g - 1; for (const x of bo) { xf = x; dfs(f); } xf = -1; used -= g - 1; } r.sl -= l0 - n; r.lo = l0; }
        for (const x of al) cnt[x]++; } }
    for (const s of sets) { if (s.n !== n || (s.mask & (1 << c))) continue;
      if (s.k < 4) { s.mask |= 1 << c; s.k++; dfs(f); s.k--; s.mask &= ~(1 << c); }
      if (s.w && (s.k === 4 || s.w > 1)) { s.mask |= 1 << c; s.w--; gain++; dfs(f); gain--; s.w++; s.mask &= ~(1 << c); } }
    for (const p of prs) if (p.f === f && !p.al) { p.al = 1; gain++; dfs(f); gain--; p.al = 0; }
    if (mod === 'S') {
      const av = []; for (let x = c + 1; x < 4; x++) if (cnt[x * 13 + n - 1]) av.push(x);
      for (let mk = (1 << av.length) - 1; mk >= 0; mk--) { const cs = [c]; for (let b = 0; b < av.length; b++) if (mk & (1 << b)) cs.push(av[b]); const k = cs.length; for (let q = 1; q < k; q++) cnt[cs[q] * 13 + n - 1]--;
        for (let wu = Math.max(0, 3 - k); wu <= 4 - k; wu++) {
          if (wu <= W) { used += wu; ops.push(['set', wu, n * (k + wu), k >= 3 ? n * k : 0, n, cs]); dfs(f); ops.pop(); used -= wu; }
          if (wu >= 1 && xf < 0 && wu - 1 <= W) { used += wu - 1; for (let x = 0; x < 4; x++) if (!cs.includes(x)) { xf = x * 13 + n - 1; const c2 = cs.concat(x); ops.push(['set', wu - 1, n * (k + wu), k + 1 >= 3 ? n * (k + 1) : 0, n, c2]); dfs(f); ops.pop(); } xf = -1; used -= wu - 1; } }
        for (let q = 1; q < k; q++) cnt[cs[q] * 13 + n - 1]++; }
      const X1 = xf < 0 ? 1 : 0;
      for (let a = n; a >= Math.max(1, n - W - X1); a--) { let val = 0, len = 0; const al = [], bo = []; for (let p = a; p <= n; p++) { val += p; len++; if (p < n) bo.push(p); }
        const segV = (son, xp) => { let en = 0, bs = 0, v = 0; for (let p = a; p <= son + 1; p++) { if (p > son || (bo.includes(p) && p !== xp)) { if (bs && p - bs >= 3 && v > en) en = v; bs = 0; v = 0; } else { if (!bs) bs = p; v += p; } } return en; };
        const koy = () => { const son = a + len - 1, wu = bo.length; if (wu <= W) { used += wu; ops.push(['run', wu, val, wu ? segV(son, 0) : val, c, a, son]); dfs(f); ops.pop(); used -= wu; }
          if (wu >= 1 && X1 && xf < 0 && wu - 1 <= W) { used += wu - 1; for (const p of bo.slice()) { xf = c * 13 + p - 1; ops.push(['run', wu - 1, val, wu > 1 ? segV(son, p) : val, c, a, son]); dfs(f); ops.pop(); } xf = -1; used -= wu - 1; } };
        if (len >= 3) koy();
        for (let p = n + 1; p <= 13; p++) { const x = c * 13 + p - 1; if (cnt[x]) { cnt[x]--; al.push(x); } else if (bo.length < W + X1) bo.push(p); else break; val += p; len++; if (len >= 3) koy(); }
        for (const x of al) cnt[x]++; }
    }
    if (pairOk) {
      if (cnt[f]) { cnt[f]--; ops.push(['cift', 0]); dfs(f); ops.pop(); cnt[f]++; }
      if (xf < 0) { xf = f; ops.push(['cift', 0]); dfs(f); ops.pop(); xf = -1; }
      if (gf >= 0 && f !== gf) { if (gRes > gUsed) { gUsed++; ops.push(['cift', 0]); dfs(f); ops.pop(); gUsed--; } else if (f < gf && !gRes && cnt[gf]) { cnt[gf]--; gRes++; gUsed++; ops.push(['cift', 0]); dfs(f); ops.pop(); gUsed--; gRes--; cnt[gf]++; } }
      if (W > 0) { used++; ops.push(['cift', 1]); dfs(f); ops.pop(); used--; }
      if (f === gf && !gRes) { gRes++; dfs(f); gRes--; }
    }
    if (kn0 + (gRes > gUsed ? 1 : 0) < 1) { kn0++; dfs(f); kn0--; }
    cnt[f]++;
  };
  dfs(0);
  // çekilen taş masadaki bir okeyin yerini tutarsa: okey bana gelir
  if (!R.hepsi) { Wc0++;
    for (const r of runs) for (const p of r.w.slice()) { const g = c0(r.c, p); if (yuz[g] || cnt[g]) continue; const w0 = r.w; r.w = w0.filter(x => x !== p); gain++; xf = g; dfs(0); xf = -1; gain--; r.w = w0; }
    for (const s of sets) if (s.w && (s.k === 4 || s.w > 1)) for (let c = 0; c < 4; c++) if (!(s.mask & (1 << c)) && !yuz[c0(c, s.n)]) { s.mask |= 1 << c; s.w--; gain++; xf = c0(c, s.n); dfs(0); xf = -1; gain--; s.w++; s.mask &= ~(1 << c); }
    for (const p of prs) if (!yuz[p.f]) { p.al = 1; gain++; xf = p.f; dfs(0); xf = -1; gain--; p.al = 0; }
  }
  R.n = nodes; return R;
}
// Bu taşı atarsam sonraki çekişte bitirme ihtimalim: görünmeyen taşlardan kapı olanların payı (-1: süre yetmedi)
function kapiIht(P, H, gz, sinir) {
  const mod = P.opened ? [P.openKind === 'cift' ? 'C' : 'S'] : [], sn = P.opened ? 0 : seriesNeed(P.i), pn = P.opened ? 0 : pairsNeed(P.i); let y = null;
  if (!P.opened) { mod.push('S'); if (bestPairs(H).pairs.length >= pn - 1) mod.push('C'); }
  for (const m of mod) { const r = bhKapi(P, H, G.table, m, m === 'S' ? sn : pn, sinir || 6000); if (r.kesildi) return -1; if (r.hepsi) return 1; if (!y) y = r.yuz; else for (let f = 0; f < 52; f++) if (r.yuz[f]) y[f] = 1; }
  let v = 0, var_ = 0; for (let f = 0; f < 52; f++) if (y[f]) { v += gz.g[f]; var_ = 1; }
  if (var_) v += gz.ok;   // okey gelirse de biter (kapı varsa okey o kapının yerini tutar)
  return Math.min(1, v / gz.top);
}
// görünmeyen taşlar: yüz başına adet, okey sayısı, toplam (herkesin gördüğü bilgiden)
function gorunmeyen(P) {
  const g = new Int8Array(52).fill(2); let ok = 2; const gor = t => { if (!t) return; if (t.wild) ok--; else g[t.c * 13 + t.n - 1]--; };
  for (const p of G.players) for (const t of p.discards || []) gor(t); for (const m of G.table) for (const x of m.items) gor(x.t); gor(G.gosterge); for (const t of P.hand) gor(t);
  let top = ok; for (let f = 0; f < 52; f++) { if (g[f] < 0) g[f] = 0; top += g[f]; }
  return { g, ok: Math.max(0, ok), top: Math.max(1, top) };
}
// hangi taşı atarsam bir sonraki çekişte elimi en çok sayıda taşla bitirebilirim (null: hiçbirinde kapı yok)
function kapilar(P, hand, sec) {
  if (!oz(P, 'kapi') || G.deck.length < 4 || G.turnNo <= 4) return null;
  const gz = gorunmeyen(P), m = new Map(), bt = ileriButce(); let var_ = false; const sd = P.sideTile; P.sideTile = null; BH.son = Date.now() + (bt > 1e8 ? bt : Math.min(150, bt * 0.4));
  try { for (const t of sec) { const v = kapiIht(P, hand.filter(x => x !== t), gz, 6000); if (v < 0) return null; m.set(t, v); if (v > 0) var_ = true; } } finally { P.sideTile = sd; }
  if (var_) return var_ ? m : null;
}
// yeni akılda beklenmedik bir hata olursa oyun takılmasın: her şeyi geri al, eski akılla oyna
function guvenli(P, fn, yedek) {
  const g0 = G, sus = Object.assign({}, H), sn = takeSnap(P), iz = () => [handOf(P).length, G.table.length, G.table.reduce((a, m) => a + m.items.length, 0), P.opened, P.calOkey, P.swapThisTurn].join(), a = iz(), geri = () => { G = g0; Object.assign(H, sus); restoreSnap(P, sn); };
  try { const r = fn(); if (r) return r; if (G !== g0 || iz() !== a) geri(); return yedek; } catch (e) { geri(); return yedek; }
}
// sadece hesap yapan (hiçbir şeyi değiştirmeyen) adımlar için hata koruması
function olmazsa(fn, yedek) { try { return fn(); } catch (e) { return yedek; } }
// ---------- İŞLEKLERİ TEK TEK OYNAT ----------
// Bot ne yapacağına eskisi gibi bir kerede karar verir (hamleler değişmez). Yaptıkları geri alınıp sıraya konur ve masaya
// 1,5 saniyede bir tane konur. Sıra oyuncunun gizli durumunda durur (viewFor siler), sunucu yeniden başlasa da kaldığı yerden sürer.
const ISLEK_MS = 1500;
const islekVar = P => !!(P._sira && P._sira.t === G.turnNo && P._sira.h === G.hands.length && P._sira.q.length);
const masaImza = P => JSON.stringify([G.table, handOf(P).map(t => t.id).sort((a, b) => a - b), G.players.map(p => [p.penalty, p.penLog.map(e => [e.type, e.amt])]), P.sideUsed, P.openVal, P.swapThisTurn, P.yerden, P.calOkey, G.cezaYaz, G.maxSeries, G.maxPairs, G.clk, G.meldSeq]);
function birIslek(P, is) {
  const al = id => P.hand.find(t => t.id === id), M = id => G.table.find(m => m.id === id), [ne, a, b, c] = is;
  if (ne === 'isle') { const t = al(a), m = M(b), o = t && m && extOpts(P, m, t), x = o && o.find(u => u.side === c.side && u.p === c.p && u.c === c.c); if (!x) return false; processTile(P.i, t, m, x); return true; }
  if (ne === 'cal') { const t = al(a), m = M(b), ix = t && m ? findSwapIdx(m, t) : -1; if (ix < 0) return false; const j = swapOkey(P.i, m, ix, t); removeFromHand(P, t); noteUse(P, t); P.hand.push(j); return true; }
  if (ne === 'cift') { const pr = a.map(al), h0 = P.hand.length; if (!pr.every(Boolean)) return false; addPairs(P.i, [pr]); return P.hand.length < h0; }
  if (ne === 'per') { const m = Object.assign({}, a, { items: a.items.map(x => Object.assign({}, x, { t: al(x.t) })) }), h0 = P.hand.length; if (!m.items.every(x => x.t)) return false; layMelds(P.i, [m]); return P.hand.length < h0; }
  return false;
}
// fn(): botun işleme aklı (yerleşen taş sayısını döndürür). Sonuç: sıraya konan taş sayısı; 0: yapacak bir şey yok; -1: sıraya konamadı
function islekPlan(P, fn) {
  const sus = {}, sessiz = () => { for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'ev']) { sus[k] = H[k]; H[k] = BOS; } }, ses = () => { for (const k in sus) H[k] = sus[k]; };
  const sn = takeSnap(P), logN = G.log.slice(), es = { eSeq: G.eSeq, clk: G.clk, clkTurn: G.clkTurn }, ps = { yerden: P.yerden, calOkey: P.calOkey, turnSnap: P.turnSnap };
  const geri = () => { restoreSnap(P, sn); G.log = logN.slice(); Object.assign(G, es); Object.assign(P, ps); };
  let n = 0, q = null, tamam = false; const not = {}; for (const k in P) if (k[0] === '_') not[k] = P[k];
  sessiz();
  try {
    KAYIT = []; KAYIT_G = G;
    try { n = fn(); q = KAYIT; } finally { KAYIT = null; KAYIT_G = null; }
    if (n && q.length) {   // prova: tek tek oynatınca sonuç birebir aynı mı
      const son = masaImza(P);
      geri(); q = JSON.parse(JSON.stringify(q));
      tamam = q.every(x => birIslek(P, x)) && masaImza(P) === son;
      geri();
    }
  } finally { ses(); }
  if (!n) return 0;
  if (!tamam) { for (const k in P) if (k[0] === '_') delete P[k]; Object.assign(P, not); return -1; }   // beklenmedik fark: eskisi gibi tek seferde yapılsın
  P._sira = { t: G.turnNo, h: G.hands.length, q };
  return n;
}
async function botTurn(i) {
  const ep = G.epoch, P = G.players[i];
  const alive = () => ep === G.epoch && G.phase !== 'over' && !G.dur;
  if (G.cfg.botOyna) { await G.cfg.botOyna(i, G); return; }   // eğitim: bot sadece senaryodaki hamleyi yapar
  if (P.kukla) {   // süresi dolduğu için masadan atılan oyuncunun yerindeki bot: el açmaz, işlemez; yerden çeker, en küçük işlek olmayan taşı atar
    await H.wait(botDelay()); if (!alive()) return;
    if (G.phase === 'draw') { if (!G.deck.length) { endHandDraw(); return; } drawFromDeck(i); H.sfx('draw'); H.render(); }
    if (G.phase !== 'discard' || G.turn !== i) return;
    const t = otoSec(P.hand); if (!t || doDiscard(i, t) === 'finish') return;
    H.sfx('discard'); H.render();
    advanceTurn();   // sıra mutlaka geçer: geçmezse kukla bütün taşlarını atıp eli kazanıyordu
    return;
  }
  // normal hızda: taş atma ~3 sn sürer; her işlek +1,5 sn, el açınca +1 sn
  const t0 = Date.now(); let extra = 0;
  await H.wait(botDelay()); if (!alive()) return;
  if (canAnnounce(P)) announceGost(i);
  if (G.phase === 'draw') {
    if (!G.deck.length) { endHandDraw(); return; }
    const ch = olmazsa(() => oz(P, 'yanBit') && yanBiter(P), false) ? 'side' : botChooseDraw(P);
    if (ch === 'side') { const t = takeSide(i); logEv(i, 'yandan aldı: ' + tileName(t)); }
    else { drawFromDeck(i); logEv(i, 'yerden taş çekti'); }
    H.sfx('draw'); H.render();
    await H.wait(botDelay()); if (!alive()) return;
  }
  if (!P.opened && G.turnNo > 4) {   // ilk turda el açmaz
    const snapB = takeSnap(P);
    let k = guvenli(P, () => akilliAc(P), false) ? P.openKind : botTryOpen(P);
    if (k && P.hand.length === 0) { restoreSnap(P, snapB); k = null; }
    if (k) {
      extra += 1000;
      H.sfx('open');
      H.render();
      await H.wait(botDelay()); if (!alive()) return;
    }
  }
  if (P.opened) {
    const isle = () => { const n = guvenli(P, () => akilliIsle(P), 0) || botIsle(P); return n < 0 ? 0 : n; };   // önce zincir: bu tur bitiyor mu / son sıram mı
    if (!islekVar(P) && islekPlan(P, isle) < 0 && isle()) { extra += ISLEK_MS; H.sfx('open'); H.render(); await H.wait(ISLEK_MS, 'islek'); if (!alive()) return; }
    while (islekVar(P)) {   // her 1,5 saniyede bir işlek
      const ok = birIslek(P, P._sira.q.shift()); if (!ok || !P._sira.q.length) P._sira = null;
      if (!ok) break;
      extra += ISLEK_MS; H.sfx('open'); H.render(); await H.wait(ISLEK_MS, 'islek'); if (!alive()) return;
    }
  }
  if (P.opened && P.sideTile && !P.sideUsed) {
    const snapL = takeSnap(P);
    botLaySide(P);
    if (P.hand.length === 0) restoreSnap(P, snapL);
    if (P.sideUsed) { extra += ISLEK_MS; H.sfx('open'); H.render(); await H.wait(ISLEK_MS, 'islek'); if (!alive()) return; }
  }
  if (P.sideTile && !P.sideUsed) {
    // son taş kuralı yüzünden kullanamadı: taşı geri bırakıp desteden çeker (ceza yok)
    returnSide(P);
    if (G.deck.length) { drawFromDeck(i); logEv(i, 'yerden taş çekti'); }
    else { endHandDraw(); return; }
  }
  if (G.cfg.speed !== 'fast') {
    const left = 3000 + extra - (Date.now() - t0);
    if (left > 0) { await H.wait(left); if (!alive()) return; }
  }
  const t = botPickDiscard(P);
  const r = doDiscard(i, t);
  if (r === 'finish') return;
  H.sfx('discard'); H.render();
  advanceTurn();
}
async function continueFlow() {
  const ep = G.epoch;
  while (ep === G.epoch && G.phase !== 'over' && !G.dur && G.players[G.turn].bot) {
    await botTurn(G.turn);
  }
  if (ep === G.epoch) H.render();
}

/* ---------- Sunucu için durum kaydet / yükle ----------
   JSON'a çevrilince aynı taş birden çok yerde ayrı nesne olur; yüklerken taşlar (id) ve ceza kayıtları (eid)
   tek nesneye bağlanır. Anlık görüntülerdeki ceza kopyaları (vals) bilerek ayrı kalır. */
function exportState() { return JSON.stringify(G); }
function linkState(g) {
  const tiles = new Map(), ents = new Map(), seen = new Set();
  const isTile = o => typeof o.id === 'number' && 'c' in o && typeof o.n === 'number' && 'fake' in o && !o.items;
  const walk = (o, key) => {
    if (!o || typeof o !== 'object' || seen.has(o)) return o;
    if (!Array.isArray(o) && isTile(o)) { const k = o.id; if (tiles.has(k)) return tiles.get(k); tiles.set(k, o); seen.add(o); return o; }
    if (!Array.isArray(o) && typeof o.eid === 'number' && key !== 'vals') { if (ents.has(o.eid)) return ents.get(o.eid); ents.set(o.eid, o); }
    seen.add(o);
    if (Array.isArray(o)) { for (let j = 0; j < o.length; j++) o[j] = walk(o[j], key); }
    else for (const k of Object.keys(o)) o[k] = walk(o[k], k);
    return o;
  };
  // önce canlı yerler (el, masa, deste), sonra anlık görüntüler: kanonik nesne canlı olan olsun
  for (const P of g.players) { if (P.slots) walk(P.slots, 'slots'); if (P.hand) walk(P.hand, 'hand'); walk(P.penLog, 'penLog'); }
  walk(g.table, 'table'); walk(g.deck, 'deck');
  walk(g, '');
  return g;
}
// ---------- GÖREVLER (sunucu sayar): oyun olaylarından koltuk başına sayaçlar ----------
function gorevSay(gs, ev) {
  gs = Array.isArray(gs) && gs.length === 4 ? gs.map(o => Object.assign({}, o)) : [{}, {}, {}, {}];
  const b = (i, k) => { if (i === undefined || i === null || !gs[i]) return; gs[i][k] = (gs[i][k] || 0) + 1; };
  for (const e of ev || []) {
    if (!e || e.t !== 'ev' || !e.args) continue;
    const n = e.args[0], d = e.args[1]; if (!d) continue;
    if (n === 'open') {
      if (d.kind === 'cift') { b(d.i, 'open_cift'); if (d.val >= 7) b(d.i, 'open_cift7'); }
      else { b(d.i, 'open_seri'); if (d.val >= 150) b(d.i, 'open150'); if (d.val >= 200) b(d.i, 'open200'); }
    } else if (n === 'swap' && !d.gost) b(d.i, 'swap');
    else if (n === 'gost') b(d.i, 'gost');
    else if (n === 'record') b(d.i, 'record');
    else if (n === 'process') b(d.i, 'process');
    else if (n === 'finish') {
      b(d.i, 'finish'); if (d.cift) b(d.i, 'finish_cift'); if (d.okey) b(d.i, 'finish_okey');
      if (d.elden) b(d.i, 'finish_kafa'); if (d.elden && d.okey) b(d.i, 'finish_okeykafa');
    } else if (n === 'penalty' && d.amt > 0) {
      b(d.i, 'ceza_ye');
      if (d.by !== undefined && d.by !== d.i) { b(d.by, 'ceza_yaz'); if (d.k === 'side') b(d.by, 'ceza_yan'); }
    }
  }
  return gs;
}
// oyun sonu: koltuk k için görev sayaçları (salonId: kurallar.salonOf(salon).id, net: kazandığı çip − bahis)
function gorevOyunSonu(g, k, salonId, net, ozel) {
  const c = g.cfg || {}, gs = (g._gs || [])[k] || {}, a = {}, win = net > 0;
  for (const x in gs) if (x !== 'ceza_ye') a[x] = gs[x];
  a.games = 1; a['g_' + salonId] = 1;
  if (!gs.ceza_ye) a.clean = 1;
  if (win) {
    a.wins = 1; a['w_' + salonId] = 1;
    if (c.team) a.wins_esli = 1;
    a[c.mode === 'katlamali' ? 'wins_kat' : 'wins_klasik'] = 1;
    if (c.hard) a.wins_hard = 1;
    if (c.pen && c.pen.herTas) a.wins_hertas = 1;
    if (!ozel) a.won = net;
    // geriden gelen: son elden önce sondaydı (en az 2 elli oyun)
    const h = g.hands || [], son = h[h.length - 1];
    if (h.length >= 2 && son && son.per) {
      const once = [0, 1, 2, 3].map(i => (g.totals[i] || 0) - ((son.per[i] && son.per[i].total) || 0));
      const tt = i => c.team ? once[i] + once[(i + 2) % 4] : once[i];
      const say = [0, 1, 2, 3].map(tt), en = Math.max(...say);
      if (say[k] === en && Math.min(...say) < en) a.comeback = 1;
    }
  }
  return a;
}
function importState(str) { G = linkState(typeof str === 'string' ? JSON.parse(str) : str); return G; }


// Sunucudaki tam oyun durumundan (G) bir oyuncunun görmesi gereken kısmı çıkarır.
// Görünüm, oyuncu 0 numaralı koltukta oturuyormuş gibi döndürülür: telefondaki masa ekranı hiç değişmeden çalışır.
// Başkalarının taşları, deste ve anlık görüntüler gizlenir; sadece sayıları gider.
function viewFor(G, seat) {
  const rot = x => (typeof x === 'number' && x >= 0 && x < 4) ? (x - seat + 4) % 4 : x;
  const turnArr = a => Array.isArray(a) && a.length === 4 ? [0, 1, 2, 3].map(k => a[(k + seat) % 4]) : a;
  const ph = (n, base) => Array.from({ length: n }, (_, k) => ({ id: -(base + k + 1), c: 0, n: 0, fake: false, wild: false, hidden: true }));
  const V = JSON.parse(JSON.stringify(G));
  delete V._ev; delete V._evno; delete V._v;
  V.net = true; V.seat = seat;
  V.cfg.names = turnArr(V.cfg.names); V.cfg.humans = turnArr(V.cfg.humans);
  V.turn = rot(V.turn); V.starter = rot(V.starter); V.startOff = 0;
  V.totals = turnArr(V.totals);
  V.hands = (V.hands || []).map(h => Object.assign(h, { winner: h.winner === null ? null : rot(h.winner), per: turnArr(h.per), penalties: turnArr(h.penalties), opened: turnArr(h.opened) }));
  if (V.rec) for (const k of ['seri', 'cift']) if (V.rec[k]) V.rec[k] = { by: rot(V.rec[k].by), val: V.rec[k].val };
  V.deck = ph(G.deck.length, 1000);
  V.table = V.table.map(m => Object.assign(m, { owner: rot(m.owner), lim: m.lim ? Object.assign(m.lim, { by: rot(m.lim.by) }) : m.lim }));
  V.players = turnArr(V.players).map((P, k) => {
    P.i = k;
    P.sideRef = null; delete P._sira;   // botun sıradaki hamleleri gizli
    P.openSnap = !!P.openSnap; P.turnSnap = !!P.turnSnap;
    if (P.pend) P.pend = { kind: P.pend.kind, val: P.pend.val };
    if (k === 0) { P.human = true; P.bot = false; P.hand = []; }
    else {
      const n = (P.slots || P.hand || []).filter(Boolean).length;
      P.sunucuBot = !!P.bot;   // telefondaki saat: sadece sunucu botu için kısa süre yerine normal tur saati gösterilir
      P.human = false; P.bot = false; P.slots = null; P.hand = ph(n, 100 * k);
    }
    return P;
  });
  const mine = new Set(V.players[0].slots.filter(Boolean).map(t => t.id));
  if (!mine.has(V.freshId)) V.freshId = null;
  return V;
}
// Olayları (duyuru, ses, efekt) görünüme göre çevir: koltuk numaraları döner, "sen / isim" metni seçilir
function eventFor(e, seat) {
  const rot = x => (typeof x === 'number' && x >= 0 && x < 4) ? (x - seat + 4) % 4 : x;
  const txt = v => (v && typeof v === 'object' && 'a' in v) ? (v.s === seat ? v.a : v.b) : v;
  const o = Object.assign({}, e);
  if (o.args) o.args = o.args.map(a => {
    if (a && typeof a === 'object' && 'a' in a && 's' in a) return txt(a);
    if (a && typeof a === 'object' && !Array.isArray(a) && 'i' in a) return Object.assign({}, a, { i: rot(a.i) });
    return a;
  });
  return o;
}

// Sunucudaki çip kuralları (telefondaki mobil/src/lobby.js ile aynı değerler — biri değişirse öbürü de değişmeli)
const SALONS = [
  { id: 'caylak', name: 'Çaylaklar', min: 1000, max: 10000, step: 1000, hands: [1], maxIn: 25000 },
  { id: 'cayci', name: 'Çaycılar', min: 5000, max: 30000, step: 2500, hands: [1], maxIn: 75000 },
  { id: 'usta', name: 'Ustalar', min: 20000, max: 100000, step: 10000, hands: [1, 2], maxIn: 250000 },
  { id: 'pro', name: 'Profesyoneller', min: 75000, max: 300000, step: 25000, hands: [1, 2, 4], maxIn: 750000 },
  { id: 'efsane', name: 'Efsaneler', min: 250000, max: 1000000, step: 50000, hands: [1, 2, 4], maxIn: 5000000 },
  { id: 'kral', name: 'Krallar', min: 1000000, max: 25000000, step: 1000000, hands: [1, 2, 4, 8] },
  { id: 'vip', name: 'VİPler', min: 25000000, max: 250000000, step: 25000000, hands: [1, 2, 4, 8, 12] },
];
const START_CHIPS = 50000, TABLE_FEE = 0.07;   // online yeni oyuncu 50.000 çiple başlar
const DAILY_STREAK = [10000, 15000, 20000, 25000, 30000, 35000, 50000];
const TURN_SEC = 45, HAND_GAP_SEC = 10;
// 1. ortadakinden (2.'nin iadesi düşüldükten sonra) kalanı alır, 2. bahsini geri alır, kazanandan %7 masa ücreti
function payouts(totals, bet, team, opened) {   // opened: oyun boyunca elini en az bir kez açan oyuncular
  const pot = bet * 4, pay = [0, 0, 0, 0], fee = [0, 0, 0, 0];
  const cut = (i, amt) => { const f = Math.round(amt * TABLE_FEE); fee[i] = f; pay[i] = amt - f; };
  if (team) {
    const A = totals[0] + totals[2], B = totals[1] + totals[3];
    if (A === B) return { pay: [bet, bet, bet, bet], fee };
    (A < B ? [0, 2] : [1, 3]).forEach(i => cut(i, pot / 2));
    return { pay, fee };
  }
  const order = [0, 1, 2, 3].sort((a, b) => totals[a] - totals[b]);
  const best = totals[order[0]], firsts = order.filter(i => totals[i] === best);
  // sadece birinci elini açtıysa ve açamayan üç kişi eşit kaldıysa (kimse ceza yemediyse) ortadakinin hepsi birincinin
  if (opened && firsts.length === 1 && opened.filter(Boolean).length === 1 && opened[order[0]]) {
    const rest = order.slice(1);
    if (rest.every(i => totals[i] === totals[rest[0]])) { cut(order[0], pot); return { pay, fee }; }
  }
  if (firsts.length > 1) { firsts.forEach(i => cut(i, Math.round(pot / firsts.length))); return { pay, fee }; }
  const rest = order.filter(i => totals[i] !== best), second = totals[rest[0]], seconds = rest.filter(i => totals[i] === second);
  seconds.forEach(i => { pay[i] = Math.round(bet / seconds.length); });
  cut(order[0], pot - bet);
  return { pay, fee };
}
// masa ayarını güvenli hale getir (telefondan gelen veri)
// Kendi Kahvehanen: arkadaşlarla özel, çipsiz masa (salon numarası 7). Masayı kuran her ayarı seçer, 1–12 el.
const KAHVE_SALON = 7;
const KAHVE = { id: 'kahve', name: 'Kendi Kahvehanen', ozel: true, min: 0, max: 0, step: 0, hands: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] };
const salonOf = i => (+i === KAHVE_SALON ? KAHVE : SALONS[i]);
function cleanCfg(salon, a) {
  const s = salonOf(salon); a = a || {};
  const pen = {}; for (const k of ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge']) pen[k] = !(a.pen && a.pen[k] === false);
  if (pen.herTas) pen.yanAc = true;
  return { mode: a.mode === 'klasik' ? 'klasik' : 'katlamali', hands: s.hands.includes(+a.hands) ? +a.hands : s.hands[0], team: !!a.team, hard: !!a.hard, pen };
}
// oyun sonunda kime ne yazılacağı: veritabanındaki oyun_bitir işlemine tek seferde gider (iki sunucu da bunu kullanır)
// m: masa satırı; s: { totals, ever: elini en az bir kez açanlar, g: görev sayımı için oyun }
function oyunSonu(m, s) {
  const team = !!(m.ayar && m.ayar.team), T = s.totals;
  const { pay, fee } = m.ozel ? { pay: [0, 0, 0, 0], fee: 0 } : payouts(T, m.bahis, team, s.ever);   // Kendi Kahvehanen çipsiz ama DP var
  const v = [0, 1, 2, 3].map(i => team ? (T[i] || 0) + (T[(i + 2) % 4] || 0) : (T[i] || 0)), en = Math.min(...v), berabere = v.every(x => x === en);   // çipsiz masada birinci: en az puan
  const oyuncular = [], botlar = [];
  for (let k = 0; k < 4; k++) {
    const net = m.ozel ? 0 : (pay[k] || 0) - m.bahis, birinci = m.ozel ? v[k] === en : net > 0;
    if (m.koltuk[k]) oyuncular.push({ id: m.koltuk[k], cip: pay[k] || 0, xp: 20 + (birinci ? 30 : 0), oyun: 1, galibiyet: birinci && !berabere ? 1 : 0,   // Kendi Kahvehanen de profildeki oyun ve galibiyete sayılır; herkes berabereyse kazanan yok
      kazandi: m.ozel ? null : net > 0, artis: gorevOyunSonu(s.g, k, salonOf(m.salon).id, net, !!m.ozel), diger: m.koltuk.filter((x, j) => x && j !== k) });
    else if (!m.ozel && m.isim[k] && !/\(Bot\)$/.test(m.isim[k])) botlar.push({ ad: m.isim[k], fark: net, kazandi: net > 0 });   // masadan kalkanın yerindeki "(Bot)" sayılmaz
  }
  return { sonuc: { toplam: T, odeme: pay, ucret: fee }, oyuncular, botlar };
}
// masadaki hediyenin üstüne yenisi konabilir mi (telefondaki giftBlock ile aynı): '' ya da nedeni
function hediyeEngel(cur, it) {
  if (!cur || it.forever) return '';
  if (cur.tur === 'kalici') return 'Bu oyuncunun üzerinde kalıcı hediye var. Sadece Kalıcı bölümünden hediye gönderebilirsin.';
  return it.p > cur.p ? '' : 'Oyuncunun üzerindeki hediyeden daha pahalı bir hediye seçmelisin.';
}

// Küfür süzgeci (sohbet, mesaj, isim). Aynı desenler ve kurallar veritabanında da var (supabase/migrations/004: kufur_temizle, kufur_var);
// ikisinin aynı sonucu verdiğini test/kufur.js denetler. Amaç: açık küfrü yakalamak, masum kelimeye dokunmamak
// ("eksiktir", "sıkıldım", "götür", "yaramaz" serbest). Desenler sadeleştirilmiş kelimeye uygulanır: küçük harf, rakamla
// yazılan harfler geri çevrilmiş, noktalama atılmış, 3 ve üstü tekrar teke inmiş.
const KUFUR = [
  '^s+i+k+(tir|tır|tur)[a-zçğıöşü]*$', '^h?a?[sz]*s+i+k+tir[a-zçğıöşü]*$',
  '^s+i+k+(er|ey|iyo|iyim|ic(em|ez)|ice[mz]|ece[gğkmz]|em|en|ene|ik|im|imi|ime|imde|ini|ine|iş|iser|isel|işiyo|ti[gğkmr]|tim|tin|tiler|miş|mek|me|se[mnk]|e)[a-zçğıöşü]*$',
  '^s+i+k+[ei]?$', '^si?kti?r(git|lan)?$', '(sikeyim|sikerim|sikiyim|sikicem|sikecem|sikerler|dalyarak|motherfuck)',
  '^(amk|amq|aq|amk[a-zçğıöşü]*)$', '^am[ıi]nako[a-zçğıöşü]*$', '^amın[aı]$', '^am[cç][ıiuü][kgğ][a-zçğıöşü]*$',
  '(orospu|orosbu|oruspu|orusbu)', '^o[çc](lar|ları|sun)?$', '^pi[çc](ler|lik|in|i|e|sin|siniz|leri|lerin|kurusu)?$',
  '^göt(ü|ün|ünü|üne|ünden|ünüze|ten|ler|lek|lük|oş|veren)?$', '^got(unu|une|lek|os|veren)$', '^g[öo]tveren[a-zçğıöşü]*$',
  '^yar+a[kğg][a-zçğıöşü]*$', '^yarram[a-zçğıöşü]*$', '^ta[şs]+a[kğg](ı|i|ım|im|ını|ini|lar|lar[ıi]|l[ıi]|s[ıi]z)?$',
  '^(ibne|ipne|gavat|kavat|pezeven[kg]|kahpe|kahbe|kaltak|s[üu]rt[üu]k|fahi[şs]e|yav[şs]ak|kanc[ıi]k|o[ğg]lanc[ıi]|[şs]erefsiz|domal)[a-zçğıöşü]*$',
  '^pu[şs]t(lar|luk|un|u)?$', '^bok(u|un|unu|una|lu|tan|yiyen|yeme|ye)?$', '^s[ıi][çc](ar[ıi]m|ay[ıi]m|t[ıi][mnkr]?)$',
  '^(fuck|fck|bitch|asshole|dickhead|pussy|cunt|nigger|nigga|faggot)[a-zçğıöşü]*$', '^fuk(yu|u)?$',
];
const KUFUR_MASUM = '^(sikke|siklet|siklon|sikayet|sikinti|sikil|sikis[tiı]|sikisik)';
const KUFUR_R = KUFUR.map(x => new RegExp(x)), KUFUR_MASUM_R = new RegExp(KUFUR_MASUM);
const KUFUR_RAKAM = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
function kufurSade(k) {
  let s = String(k).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
  if (/[a-zçğıöşü]/.test(s)) s = s.replace(/[013457@$]/g, c => KUFUR_RAKAM[c]);
  return s.replace(/[^a-zçğıöşü]/g, '').replace(/(.)\1{2,}/g, '$1');
}
const kufurMu = s => !!s && !KUFUR_MASUM_R.test(s) && KUFUR_R.some(r => r.test(s));
// yazıdaki küfürlü kelimeleri yıldızlar
function kufurTemizle(metin) {
  const p = String(metin).match(/\s+|\S+/g) || [], kel = [], boz = new Set();
  p.forEach((x, i) => { if (/\S/.test(x)) kel.push(i); });
  const s = kel.map(i => kufurSade(p[i]));
  kel.forEach((i, n) => {
    if (kufurMu(s[n]) || p[i].split(/[.,;:!?/_-]+/).some(y => y.length > 2 && kufurMu(kufurSade(y)))) boz.add(i);
    if (n + 1 < kel.length && /^am[ıi]n[aıi]$/.test(s[n]) && /^(ko[dyi]|s+i+k)/.test(s[n + 1])) { boz.add(i); boz.add(kel[n + 1]); }   // "amina koyim"
  });
  for (let n = 0; n < kel.length;) {   // "s i k t i r" gibi harf harf yazılan
    let m = n; while (m < kel.length && s[m].length === 1) m++;
    if (m - n >= 3 && kufurMu(kufurSade(s.slice(n, m).join('')))) for (let q = n; q < m; q++) boz.add(kel[q]);
    n = Math.max(m, n + 1);
  }
  for (const i of boz) p[i] = '*'.repeat(Math.min(8, p[i].length));
  return p.join('');
}
// isim için: yıldızlanacak bir şey var mı ya da boşluksuz okununca küfür mü
const kufurVar = metin => kufurTemizle(metin) !== String(metin) || kufurMu(kufurSade(String(metin).replace(/[\s._-]+/g, '')));

const HEDIYELER = {"Çay":{"p":250,"cat":"kahve","perm":false},"Türk Kahvesi":{"p":500,"cat":"kahve","perm":false},"Ayran":{"p":300,"cat":"kahve","perm":false},"Gazoz":{"p":400,"cat":"kahve","perm":false},"Salep":{"p":750,"cat":"kahve","perm":false},"Limonata":{"p":600,"cat":"kahve","perm":false},"Maden Suyu":{"p":350,"cat":"kahve","perm":false},"Boza":{"p":800,"cat":"kahve","perm":false},"Şalgam":{"p":450,"cat":"kahve","perm":false},"Ihlamur":{"p":550,"cat":"kahve","perm":false},"Menengiç Kahvesi":{"p":900,"cat":"kahve","perm":false},"Simit":{"p":250,"cat":"yemek","perm":false},"Lokum":{"p":500,"cat":"yemek","perm":false},"Tost":{"p":400,"cat":"yemek","perm":false},"Kumpir":{"p":1000,"cat":"yemek","perm":false},"Baklava":{"p":1500,"cat":"yemek","perm":false},"Dondurma":{"p":750,"cat":"yemek","perm":false},"Gül":{"p":2500,"cat":"gonul","perm":false},"Nazar Boncuğu":{"p":1500,"cat":"gonul","perm":false},"Dört Yapraklı Yonca":{"p":2500,"cat":"gonul","perm":false},"Kalp":{"p":5000,"cat":"gonul","perm":false},"Pırlanta":{"p":25000,"cat":"gonul","perm":false},"Yüzük":{"p":10000,"cat":"gonul","perm":false},"Terlik":{"p":750,"cat":"takil","perm":false},"Domates":{"p":300,"cat":"takil","perm":false},"Biberon":{"p":1000,"cat":"takil","perm":false},"Kaplumbağa":{"p":1500,"cat":"takil","perm":false},"Mendil":{"p":500,"cat":"takil","perm":false},"Salyangoz":{"p":1000,"cat":"takil","perm":false},"Palyaço":{"p":2000,"cat":"takil","perm":false},"Uyku":{"p":750,"cat":"takil","perm":false},"Taç":{"p":25000,"cat":"kalici","perm":true},"Fötr Şapka":{"p":15000,"cat":"kalici","perm":true},"Güneş Gözlüğü":{"p":10000,"cat":"kalici","perm":true},"Kupa":{"p":50000,"cat":"kalici","perm":true},"Madalya":{"p":20000,"cat":"kalici","perm":true},"Yıldız":{"p":30000,"cat":"kalici","perm":true},"Tespih":{"p":12000,"cat":"kalici","perm":true},"Kol Saati":{"p":40000,"cat":"kalici","perm":true},"Altın Kolye":{"p":35000,"cat":"kalici","perm":true},"Papyon":{"p":8000,"cat":"kalici","perm":true},"Çiçek Buketi":{"p":18000,"cat":"kalici","perm":true},"Sarı-Kırmızı Forma":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Sarı-Lacivert Forma":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Siyah-Beyaz Forma":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Bordo-Mavi Forma":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Kırmızı-Yeşil Forma":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Kırmızı-Beyaz Forma":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Yeşil-Beyaz Forma":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Gelinlik":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Damatlık":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Altın Semaver":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Elmas Okey Taşı":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Kahvehane Tapusu":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Elmas Bardakta Çay":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Lüks Otomobil":{"p":1000000,"cat":"ozel","perm":true,"forever":true},"Lüks Yat":{"p":1000000,"cat":"ozel","perm":true,"forever":true}};
export { HEDIYELER, viewFor, eventFor, SALONS, KAHVE, KAHVE_SALON, salonOf, START_CHIPS, DAILY_STREAK, TURN_SEC, HAND_GAP_SEC, payouts, cleanCfg, oyunSonu, hediyeEngel, kufurTemizle, kufurVar, H, everOpened, setMe, exportState, importState, newGame, nextHand, setRng, mulberry, handOf, seriesNeed, pairsNeed, tileName, isGostTwin, canAnnounce, announceGost, canPairLay,
  hDraw, hOpen, hProcess, hSwap, hProcessPairs, hProcessAll, hLay, hRegather, hReturnSide, hDiscard, hArrange, hMove, hInsert, scoreHand, botTurn, otoHamle, otoSec, sureSn, gorevSay, gorevOyunSonu };
export const getG = () => G;
