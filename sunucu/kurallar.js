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
if (typeof module !== 'undefined' && module.exports) module.exports = { SALONS, KAHVE, KAHVE_SALON, salonOf, START_CHIPS, TABLE_FEE, DAILY_STREAK, TURN_SEC, HAND_GAP_SEC, payouts, cleanCfg, oyunSonu, hediyeEngel };
