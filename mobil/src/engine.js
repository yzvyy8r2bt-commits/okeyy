'use strict';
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    COLOR_NAMES, COLS, ROWS, setRng, rand, mulberry, shuffle, tileName, faceName, makeDeck, dealHand,
    analyzeRun, analyzeSet, analyzeMeld, rackMeld, seriBol, SERI_BOL, parseGroup, isPair, pj, parsePairsInGroup, bestPairs, ciftSay,
    rackAnalysis, bestSeries, seriDeger, runBounds, extendOptions, applyExtend, canSwapAt, findSwapIdx, doSwap, setSwapNeed, setSwapPair, doSwap2,
    isWrongDiscard, layoutGroups, arrangeSlots, sortTiles, groupByColor, partnerScore, scoreHand
  };
}
