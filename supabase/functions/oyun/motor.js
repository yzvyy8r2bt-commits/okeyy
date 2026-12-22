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
      if (a && dp[j] + a.value > dp[i]) { dp[i] = dp[j] + a.value; from[i] = { j, a }; }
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
const SD_C = new Uint8Array(53), SD_N = 1 << 18, SD_K1 = new Int32Array(SD_N), SD_K2 = new Int32Array(SD_N), SD_V = new Float64Array(SD_N);
const SD_A = new Int32Array(60), SD_B = new Int32Array(60); { let r = 987654321; const x = () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return r | 0; }; for (let i = 0; i < 60; i++) { SD_A[i] = x() | 1; SD_B[i] = x() | 1; } }
function seriDeger(tiles) {
  const C = SD_C; C.fill(0); let h = 0, q = 0, w0 = 0;
  for (const t of tiles) { if (t.wild) w0++; else { const i = t.c * 13 + t.n - 1; C[i]++; h = (h + SD_A[i]) | 0; q = (q + SD_B[i]) | 0; } }
  const solve = (w, st, h, q) => {
    let f = st; while (f < 52 && C[f] === 0) f++;
    if (f >= 52) return 0;
    const k1 = (h + w * 40503) | 0, k2 = (q + w * 30011 + 1) | 0, ix = (k1 ^ (k1 >>> 15)) & (SD_N - 1); if (SD_K1[ix] === k1 && SD_K2[ix] === k2 && SD_V[ix] > 0) return SD_V[ix] - 1;
    C[f]--; const hf = (h - SD_A[f]) | 0, qf = (q - SD_B[f]) | 0; let best = solve(w, f, hf, qf), v;
    const c = (f / 13) | 0, n = f % 13 + 1;
    // aynı sayı
    let a = -1, b = -1, d = -1;
    for (let c2 = c + 1; c2 < 4; c2++) { const x = c2 * 13 + n - 1; if (C[x] > 0) { if (a < 0) a = x; else if (b < 0) b = x; else d = x; } }
    const set = (x, y, z) => { const kk = 1 + (x >= 0) + (y >= 0) + (z >= 0); if (kk + w < 3) return; let g = hf, e = qf;
      if (x >= 0) { C[x]--; g = (g - SD_A[x]) | 0; e = (e - SD_B[x]) | 0; } if (y >= 0) { C[y]--; g = (g - SD_A[y]) | 0; e = (e - SD_B[y]) | 0; } if (z >= 0) { C[z]--; g = (g - SD_A[z]) | 0; e = (e - SD_B[z]) | 0; }
      for (let wu = Math.max(0, 3 - kk); wu <= Math.min(w, 4 - kk); wu++) { v = n * (kk + wu) + 0.001 * (kk + wu) + solve(w - wu, f, g, e); if (v > best) best = v; }
      if (x >= 0) C[x]++; if (y >= 0) C[y]++; if (z >= 0) C[z]++; };
    if (w > 1) set(-1, -1, -1);
    if (a >= 0) { set(a, -1, -1); if (b >= 0) { set(b, -1, -1); set(a, b, -1); if (d >= 0) { set(d, -1, -1); set(a, d, -1); set(b, d, -1); set(a, b, d); } } }
    // seri
    for (let s0 = n; s0 >= Math.max(1, n - w); s0--) {
      let wu = n - s0, val = 0, len = 0, g = hf, e = qf; for (let p = s0; p <= n; p++) { val += p; len++; }
      if (len >= 3) { v = val + 0.001 * len + solve(w - wu, f, g, e); if (v > best) best = v; }
      let al = 0;
      for (let p = n + 1; p <= 13; p++) {
        const x = c * 13 + p - 1;
        if (C[x] > 0) { C[x]--; g = (g - SD_A[x]) | 0; e = (e - SD_B[x]) | 0; al |= 1 << p; } else if (wu < w) wu++; else break;
        val += p; len++;
        if (len >= 3) { v = val + 0.001 * len + solve(w - wu, f, g, e); if (v > best) best = v; }
      }
      for (let p = n + 1; p <= 13; p++) if (al & (1 << p)) C[c * 13 + p - 1]++;
    }
    C[f]++; SD_K1[ix] = k1; SD_K2[ix] = k2; SD_V[ix] = best + 1; return best;
  };
  return Math.floor(solve(w0, 0, h, q) + 1e-6);
}
function bestPairs(tiles) {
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
  singles.sort((a, b) => b.n - a.n);
  const w = wilds.slice();
  while (w.length && singles.length) pairs.push([singles.shift(), w.pop()]);
  if (w.length >= 2) pairs.push([w.pop(), w.pop()]);
  return { pairs, leftover: singles.concat(w) };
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
// yandan alınan taş / her taş cezası: taş × 10, çiftte × 20
function sidePenalty(n, kind) { return n * (kind === 'cift' ? 20 : 10); }
// gösterge ödülü (4 el ve üstü): göstergenin 10 katı silinir
function gostReward(n, hands) { return (hands || 1) >= 4 ? -10 * n : 0; }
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
  ['yanAc', 'Yandan taş alıp açma', 'Yandan alınan taşla açılırsa taşı atana taş×10 (çiftte ×20) ceza'],
  ['herTas', 'Her taş ceza', 'Elini açtıktan sonra yandan alıp per veya çift indirdiğin taşın sahibine taş×10 (çiftte ×20) ceza']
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
  if ((G.cfg.hands || 1) >= 4) addPenalty(P, 'gost', 'Gösterge ödülü', -10 * G.gosterge.n);   // göstergenin 10 katı silme: sadece 4 el ve üstü oyunlarda
  logEv(i, 'Gösterge bende');
  H.toast(youTxt(P, 'Gösterge bende! ' + tileName(t) + ' çiftte her taşla eşleşir.', P.name + ': Gösterge bende'), 'info');   // büyük duyuru masanın ortasında (H.ev gost)
  H.render();
  return { ok: true, msg: 'Gösterge bende' };
}
const LAST_MSG = 'Elini bitirmek için son taşını atmalısın: elinde en az bir taş kalmalı.';
// Geri alma / son taş koruması için anlık görüntü
function takeSnap(P) {
  return {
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
// yandan alınan (bu tur kullanılmamış) taş göstergeyle çift yapılamaz
const GOST_YAN_MSG = 'Yandan aldığın taşı göstergeyle çift yapamazsın.';
function gostYan(P, pr) { return !!(P && P.sideTile && !P.sideUsed && pr.includes(P.sideTile) && pr.some(x => x !== P.sideTile && x.gost && !x.wild)); }
function pairsWith(hand, tile) {
  const rest = hand.filter(x => x !== tile);
  let partner = null;
  if (!pj(tile)) partner = rest.find(x => !pj(x) && x.c === tile.c && x.n === tile.n) || rest.find(x => x.wild);   // yandan alınan taş göstergeyle çift olmaz
  else partner = rest.find(x => !pj(x)) || rest.find(x => pj(x));
  if (!partner) return null;
  const rem = rest.filter(x => x !== partner);
  return [[tile, partner]].concat(bestPairs(rem).pairs);
}
// Elinde (taş dahil) yandan alınan taşı bu turda kullanma imkanı var mı?
function canUseSide(P, tile) {
  const cur = handOf(P), hand = cur.includes(tile) ? cur : cur.concat([tile]);
  if (!P.opened) {
    const bs = bestSeries(hand, tile);
    const laidS = bs.melds.reduce((a, m) => a + m.items.length, 0);
    if (bs.usesMust && (bs.value >= seriesNeed(P.i) || (bs.melds.length && hand.length - laidS === 1))) return true;
    const pw = pairsWith(hand, tile);
    return !!(pw && pw.length >= pairsNeed(P.i));
  }
  if (P.openKind === 'cift') return !!pairsWith(hand, tile) || G.table.some(m => (m.kind === 'series' && extOpts(P, m, tile)) || (!tile.wild && findSwapIdx(m, tile) >= 0));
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
// Açtığı turda, okey/gösterge çalmadan indirdiği her per/çift açılış sayısına eklenir (limit buna göre yükselir)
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
  openCharge(P, melds.reduce((a, m) => a.concat(m.items.map(x => x.t)), []), 'seri', 'herTas');
  for (const a of melds) {
    for (const it of a.items) { removeFromHand(P, it.t); noteUse(P, it.t); }
    G.table.push({ id: G.meldSeq++, owner: i, kind: 'series', type: a.type, items: okTag(a.items.map(x => Object.assign({ by: i }, x)), 'per') });
  }
  bumpClock();
  growOpen(P, 'seri', melds.reduce((s, a) => s + (a.value || a.items.reduce((v, x) => v + (x.p || x.n || 0), 0)), 0));
  logEv(i, melds.length + ' per indirdi');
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
  for (const a of melds) {
    pts += a.value;
    for (const it of a.items) { removeFromHand(P, it.t); noteUse(P, it.t); }
    G.table.push({ id: G.meldSeq++, owner: i, kind: 'series', type: a.type, items: okTag(a.items.map(x => Object.assign({ by: i }, x)), 'acis') });
  }
  P.opened = true; P.openKind = 'seri'; P.openVal = pts; P.openedThisTurn = true; bumpClock(); H.ev('open', { i, kind: 'seri', val: pts });
  if (pts > G.maxSeries) { G.maxSeries = pts; G.maxSeriesBy = P.name; }
  awardRecord(P, 'seri', pts);
  logEv(i, 'El açtı: ' + melds.length + ' per, ' + pts + ' puan');
  return pts;
}
function openPairs(i, pairs) {
  const P = G.players[i];
  pairs = pairs.filter(pr => !gostYan(P, pr));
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
  pairs = pairs.filter(pr => !yasakGrup(P, pr) && !gostYan(P, pr));
  if (!pairs.length) return;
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
  const P = G.players[i]; bumpClock(); H.ev('process', { i });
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
  an.pairs = an.pairs.filter(pr => !gostYan(P, pr));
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
        G.table.push({ id: G.meldSeq++, owner: ME, kind: 'series', type: a.type, items: a.items.map(x => Object.assign({ by: ME }, x)) });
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
        H.toast('Yanlış el açma! +101 ceza', 'bad');
        H.banner(ozne(G.players[ME], 'ELİNİ YANLIŞ AÇTI', 'ELİNİ YANLIŞ AÇTIN'), '+101 ceza', 'bad', { i: ME }); H.sfx('penalty');
        logEv(ME, 'yanlış el açtı (+101 ceza)');
        return ' Yanlış el açtığın için +101 ceza yedin.';
      }
      const nm = tileName(P.sideTile);
      returnSide(P);
      if (!penOn('yanlisAcma')) return ' Yandan aldığın taş geri bırakıldı.';
      addPenalty(P, 'badopen', 'Yanlış el açma', 101);
      H.toast('Yanlış el açma! Yandan aldığın taş geri gitti, +101 ceza', 'bad');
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
  if (an.melds.some(m => yasakGrup(P, m.items.map(x => x.t)))) return fail(YASAK_MSG);
  layMelds(ME, an.melds);
  H.sfx('open');
  if (handOf(P).length === 0) { restoreSnap(P, snap0); H.render(); return fail(LAST_MSG); }
  H.render();
  return { ok: true, msg: an.melds.length + ' per indirdin.' };
}
// Perdeki okeyi gerçek taşla değiş: okeyi perde bırakan oyuncuya 101 ceza yazılır
function swapOkey(i, m, idx, t, t2) {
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
    for (const t of P.slots.filter(Boolean)) {
      if (t.wild) continue;
      for (const m of G.table) {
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
  if (!count) return fail(P.openKind === 'cift' ? 'İşlenebilecek taş yok (bir turda perin her ucuna en fazla 2 taş işlenir).' : 'İşlenebilecek taş yok.');
  H.sfx('open');
  if (handOf(P).length === 0) { restoreSnap(P, snap0); H.render(); return fail(LAST_MSG); }
  H.render();
  return { ok: true, count, msg: swaps ? (count - swaps ? (count - swaps) + ' taş işlendi, ' : '') + 'okey aldın!' : count + ' taş işlendi.' };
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
  if (pairs.some(pr => gostYan(P, pr))) return fail(GOST_YAN_MSG);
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
    H.toast('Açılış tamamlanmadı' + (pen ? ': +101 ceza' : ''), 'bad');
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
    H.toast('Elini geri toplayıp yeniden açamadın: +101 ceza', 'bad'); H.sfx('penalty');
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
    const pw = sd ? pairsWith(tiles, sd) : null;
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
// Yandan alınan taşı okeyle çift yapıp ceza yazdırmak: okey değerli, küçük taşa harcanmaz.
// 5 ve üstü: hemen kullan. 3–4: sadece eşi çıktıysa (doğal çift artık imkânsız). 1–2: daha büyük taşı bekle.
// Deste bitmek üzereyse (son tur fırsatları) her taşa kullan.
function okeyleYanUygun(t) {
  if (!t) return false;
  if (pj(t) || t.n >= 5) return true;
  if (G.deck.length <= 4) return true;
  return t.n >= 3 && ikizCikti(t);
}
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
const OZ = { yeniPer: true, doymaYok: true, katAcele: true, ciftKoru: true, durum: true, esli: true, okeyKut: true, bitisKorku: true, ciftOkeyKorku: true, okeyElde: true, okeyCeza: true, okeyGuven: true, tecrube: true, yanPusu: true, sonTur: true };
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
  const bay = { _yeniPer: P._yeniPer, _dogalCift: P._dogalCift, _okeyCift: P._okeyCift, _okeyCeza: P._okeyCeza };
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
    .sort((x, y) => ((ikizCikti(y) ? 100 : 0) + y.n) - ((ikizCikti(x) ? 100 : 0) + x.n));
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
  const bp = bestPairs(hand), nat = bp.pairs.filter(p => !p.some(pj)), wp = bp.pairs.filter(p => p.some(pj));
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
function botChooseDraw(P) {
  const prev = G.players[(P.i + 3) % 4];
  const side = prev.discards[prev.discards.length - 1];
  if (!side) return 'deck';
  if (!canUseSide(P, side)) return 'deck';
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
  const ciftOk = botYanCiftOk(P, side);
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
    if (penOn('herTas') && P.hand.some(pj) && okeyleYanUygun(side)) return 'side';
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
function botTryOpen(P) {
  const side = P.sideTile && !P.sideUsed ? P.sideTile : null;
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
    const pw = pairsWith(P.hand, side), need = pairsNeed(P.i);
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
      const pw = sd && botYanCiftOk(P, sd) ? pairsWith(P.hand, sd) : null;
      const all = pw || bestPairs(P.hand).pairs;
      // okeyi elde tut: sadece doğal çiftleri indir (yandan alınan taşın çifti hariç); el bitiyorsa hepsi
      const sona = penOn('herTas') && P.hand.some(t => t.wild) ? false : G.deck.length <= 10;   // her taş cezalıda okey cezaya saklanır (bırakma aşağıda)
      const sec = (sona || all.length * 2 >= P.hand.length - 1) ? all : (pw ? [pw[0]].concat(azOkey(pw.slice(1), 0)) : azOkey(all, 0));
      if (sec.length) { addPairs(P.i, sec); count = sec.length; }
    }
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
  const tec = oz(P, 'tecrube') && cezaAcik && !v2 ? tehOzet(P, sag) : null;
  if (tec) { const mem = new Map(); risk = t => { if (t.wild) return 0; let v = mem.get(t); if (v === undefined) { v = tehIht(tec, P, sag, t) * t.n * TEC[tec.dn][33]; mem.set(t, v); } return v; }; }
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
  const D = !(G.cfg._ileriYok && G.cfg._ileriYok[P.i]) && !(ENV.ILERI_SEYREK && G.turnNo % 8);   // testler hızlı koşsun diye seyrek
  if (D && P.opened && P.openKind === 'seri' && F.includes('acik') && cands.length > 1) {
    // AÇTIKTAN SONRA İLERİ BAKIŞ: hangi taşı atarsam önümüzdeki çekişlerle elde en az taş/sayı kalır (bitirmeye yaklaşma)
    const sec = cands.filter(t => !t.wild && !isWrongDiscard(t, G.table)).slice(0, DENEY.aday);
    if (sec.length > 1) {
      const kal = acikIleri(P, hand, sec);
      const sk = t => kal.get(t) + risk(t) * (tec ? 1 : DENEY.riskW) + korkuEk(t);
      sec.sort((a, b) => sk(a) - sk(b));
      return sec[0];
    }
  }
  if (D && !P.opened && cands.length > 1) {
    // İLERİ BAKIŞ: her aday için "bu taşı atarsam sonraki çekişte açmaya ne kadar yaklaşırım" (beklenen değer)
    const sec = cands.filter(t => !t.wild && !isWrongDiscard(t, G.table)).slice(0, DENEY.aday);
    if (sec.length > 1) {
      const ileri = acmaIleri(P, hand, sec);
      const w = tec ? 0.8 : DENEY.riskW;
      const sk = t => -ileri.get(t) + risk(t) * w + (DENEY.ps ? partnerScore(t, hand) * DENEY.ps : 0) + ciftTasi(t);
      sec.sort((a, b) => sk(a) - sk(b));
      return sec[0];
    }
  }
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
  const ozet = L > 0 && cezaAcik ? tehOzet(P, sag) : null;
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
  const deg = t => {
    const v = yuk(t), pr = ozet ? tehIht(ozet, P, sag, t) : 0, c = ozet ? t.n * TEC[ozet.dn][33] : 0, puan = v + pr * c;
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
function ilerleme(P, h) {
  const sv = seriDeger(h), sn = seriesNeed(P.i);
  const pc = bestPairs(h).pairs.length, pn = pairsNeed(P.i);
  const cw = (G.cfg._deney && G.cfg._deney[P.i] && ENV.CW) ? +ENV.CW : (G.cfg._deney && G.cfg._deney[P.i] && DENEY.feat.includes('cift') && ENV.CIFTW2) ? +ENV.CIFTW2 : DENEY.ciftW;
  if (oz(P, 'doymaYok')) {   // gerekeni aşan çift/seri de biraz değerli: fazla çifti bozmasın (rekor, el bitirme)
    const s = sv >= sn ? 1 + 0.002 * (sv - sn) : sv / sn, c = pc >= pn ? 1 + 0.04 * (pc - pn) : pc / pn;
    return Math.max(s, c * cw);
  }
  return Math.max(Math.min(1, sv / sn), Math.min(1, pc / pn) * cw);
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
    const hs = sec.map(t => hand.filter(x => x !== t)), es = sec.map(() => 0), bit = Date.now() + ileriButce();
    let say = 0;
    for (const o of ornek) { for (let j = 0; j < sec.length; j++) es[j] += ilerleme(P, hs[j].concat(o)); say++; if (say >= 3 && Date.now() > bit) break; }
    sec.forEach((t, j) => out.set(t, (0.3 * ilerleme(P, hs[j]) + 0.7 * es[j] / say) * sn));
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
async function botTurn(i) {
  const ep = G.epoch, P = G.players[i];
  const alive = () => ep === G.epoch && G.phase !== 'over' && !G.dur;
  if (G.cfg.botOyna) { await G.cfg.botOyna(i, G); return; }   // eğitim: bot sadece senaryodaki hamleyi yapar
  if (P.kukla) {   // süresi dolduğu için masadan atılan oyuncunun yerindeki bot: el açmaz, işlemez; yerden çeker, en küçük işlek olmayan taşı atar
    await H.wait(botDelay()); if (!alive()) return;
    if (G.phase === 'draw') { if (!G.deck.length) { endHandDraw(); return; } drawFromDeck(i); H.sfx('draw'); H.render(); }
    if (G.phase !== 'discard' || G.turn !== i) return;
    const t = otoSec(P.hand); if (t) doDiscard(i, t);
    return;
  }
  // normal hızda: taş atma ~3 sn sürer; işlenen/indirilen her taş +0,5 sn, el açınca +1 sn
  const t0 = Date.now(); let extra = 0;
  await H.wait(botDelay()); if (!alive()) return;
  if (canAnnounce(P)) announceGost(i);
  if (G.phase === 'draw') {
    if (!G.deck.length) { endHandDraw(); return; }
    const ch = botChooseDraw(P);
    if (ch === 'side') { const t = takeSide(i); logEv(i, 'yandan aldı: ' + tileName(t)); }
    else { drawFromDeck(i); logEv(i, 'yerden taş çekti'); }
    H.sfx('draw'); H.render();
    await H.wait(botDelay()); if (!alive()) return;
  }
  if (!P.opened && G.turnNo > 4) {   // ilk turda el açmaz
    const snapB = takeSnap(P);
    let k = botTryOpen(P);
    if (k && P.hand.length === 0) { restoreSnap(P, snapB); k = null; }
    if (k) {
      extra += 1000;
      H.sfx('open');
      H.render();
      await H.wait(botDelay()); if (!alive()) return;
    }
  }
  if (P.opened) {
    const snapP = takeSnap(P), h0 = P.hand.length;
    // (7) OKEYLE BİTME (×2): okeye dokunmadan diğer her şeyi işleyince elde sadece okey kalıyorsa, son taş olarak okeyi at
    const okeyBiter = cz(P) && P.openKind === 'seri' && P.hand.some(t => t.wild) &&
      sessizDene(P, () => { botProcess(P, false, true, true, true); return P.hand.length === 1 && P.hand[0].wild; });
    if (okeyBiter) czSay('okeyBit');
    let n = okeyBiter ? botProcess(P, false, true, true, true) : botProcess(P);
    if (n && P.hand.length === 0) { restoreSnap(P, snapP); n = botProcessLimited(P); }
    if (n) {
      extra += 500 * Math.max(0, h0 - P.hand.length);
      H.sfx('open'); H.render();
      await H.wait(botDelay()); if (!alive()) return;
    }
  }
  if (P.opened && P.sideTile && !P.sideUsed) {
    const snapL = takeSnap(P), h1 = P.hand.length;
    botLaySide(P);
    if (P.hand.length === 0) restoreSnap(P, snapL);
    if (P.sideUsed) extra += 500 * Math.max(0, h1 - P.hand.length + 1);
    if (P.sideUsed) { H.sfx('open'); H.render(); await H.wait(botDelay()); if (!alive()) return; }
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
    P.sideRef = null;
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
  { id: 'efsane', name: 'Efsaneler', min: 250000, max: 1000000, step: 50000, hands: [1, 2, 4, 8], maxIn: 5000000 },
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

const HEDIYELER = {"Çay":{"p":250,"cat":"kahve","perm":false},"Türk Kahvesi":{"p":500,"cat":"kahve","perm":false},"Ayran":{"p":300,"cat":"kahve","perm":false},"Gazoz":{"p":400,"cat":"kahve","perm":false},"Salep":{"p":750,"cat":"kahve","perm":false},"Limonata":{"p":600,"cat":"kahve","perm":false},"Maden Suyu":{"p":350,"cat":"kahve","perm":false},"Boza":{"p":800,"cat":"kahve","perm":false},"Şalgam":{"p":450,"cat":"kahve","perm":false},"Ihlamur":{"p":550,"cat":"kahve","perm":false},"Menengiç Kahvesi":{"p":900,"cat":"kahve","perm":false},"Simit":{"p":250,"cat":"yemek","perm":false},"Lokum":{"p":500,"cat":"yemek","perm":false},"Tost":{"p":400,"cat":"yemek","perm":false},"Kumpir":{"p":1000,"cat":"yemek","perm":false},"Baklava":{"p":1500,"cat":"yemek","perm":false},"Dondurma":{"p":750,"cat":"yemek","perm":false},"Gül":{"p":2500,"cat":"gonul","perm":false},"Nazar Boncuğu":{"p":1500,"cat":"gonul","perm":false},"Dört Yapraklı Yonca":{"p":2500,"cat":"gonul","perm":false},"Kalp":{"p":5000,"cat":"gonul","perm":false},"Pırlanta":{"p":25000,"cat":"gonul","perm":false},"Yüzük":{"p":10000,"cat":"gonul","perm":false},"Terlik":{"p":750,"cat":"takil","perm":false},"Domates":{"p":300,"cat":"takil","perm":false},"Biberon":{"p":1000,"cat":"takil","perm":false},"Kaplumbağa":{"p":1500,"cat":"takil","perm":false},"Mendil":{"p":500,"cat":"takil","perm":false},"Salyangoz":{"p":1000,"cat":"takil","perm":false},"Palyaço":{"p":2000,"cat":"takil","perm":false},"Uyku":{"p":750,"cat":"takil","perm":false},"Taç":{"p":25000,"cat":"kalici","perm":true},"Fötr Şapka":{"p":15000,"cat":"kalici","perm":true},"Güneş Gözlüğü":{"p":10000,"cat":"kalici","perm":true},"Kupa":{"p":50000,"cat":"kalici","perm":true},"Madalya":{"p":20000,"cat":"kalici","perm":true},"Yıldız":{"p":30000,"cat":"kalici","perm":true},"Tespih":{"p":12000,"cat":"kalici","perm":true},"Kol Saati":{"p":40000,"cat":"kalici","perm":true},"Altın Kolye":{"p":35000,"cat":"kalici","perm":true},"Papyon":{"p":8000,"cat":"kalici","perm":true},"Çiçek Buketi":{"p":18000,"cat":"kalici","perm":true},"Sarı-Kırmızı Forma":{"p":1000000,"cat":"ozel","perm":true},"Sarı-Lacivert Forma":{"p":1000000,"cat":"ozel","perm":true},"Siyah-Beyaz Forma":{"p":1000000,"cat":"ozel","perm":true},"Bordo-Mavi Forma":{"p":1000000,"cat":"ozel","perm":true},"Kırmızı-Yeşil Forma":{"p":1000000,"cat":"ozel","perm":true},"Kırmızı-Beyaz Forma":{"p":1000000,"cat":"ozel","perm":true},"Yeşil-Beyaz Forma":{"p":1000000,"cat":"ozel","perm":true},"Gelinlik":{"p":1000000,"cat":"ozel","perm":true},"Damatlık":{"p":1000000,"cat":"ozel","perm":true},"Altın Semaver":{"p":1000000,"cat":"ozel","perm":true},"Elmas Okey Taşı":{"p":1000000,"cat":"ozel","perm":true},"Kahvehane Tapusu":{"p":1000000,"cat":"ozel","perm":true},"Elmas Bardakta Çay":{"p":1000000,"cat":"ozel","perm":true},"Lüks Otomobil":{"p":1000000,"cat":"ozel","perm":true},"Lüks Yat":{"p":1000000,"cat":"ozel","perm":true}};
export { HEDIYELER, viewFor, eventFor, SALONS, KAHVE, KAHVE_SALON, salonOf, START_CHIPS, DAILY_STREAK, TURN_SEC, HAND_GAP_SEC, payouts, cleanCfg, H, everOpened, setMe, exportState, importState, newGame, nextHand, setRng, mulberry, handOf, seriesNeed, pairsNeed, tileName, isGostTwin, canAnnounce, announceGost, canPairLay,
  hDraw, hOpen, hProcess, hSwap, hProcessPairs, hProcessAll, hLay, hRegather, hReturnSide, hDiscard, hArrange, hMove, hInsert, scoreHand, botTurn, otoHamle, otoSec, sureSn, gorevSay, gorevOyunSonu };
export const getG = () => G;
