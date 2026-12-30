import { botLv } from './gifts';
// Lobi mantığı: salonlar, masalar, çip, seviye, günlük hediye (web sürümüyle aynı kurallar)
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEV_NAME } from './media';

export const SALONS = [
  { id: 'caylak', name: 'Çaylaklar', sub: 'Yeni başlayanlar', min: 1000, max: 10000, step: 1000, hands: [1], maxIn: 25000, hue: ['#1f8f86', '#0b3d3a'] },
  { id: 'cayci', name: 'Çaycılar', sub: 'Çay ocağının dostları', min: 5000, max: 30000, step: 2500, hands: [1], maxIn: 75000, hue: ['#1f7a3c', '#0d3b1c'] },
  { id: 'usta', name: 'Ustalar', sub: 'Masanın ağır topları', min: 20000, max: 100000, step: 10000, hands: [1, 2], maxIn: 250000, hue: ['#3c47b8', '#161b55'] },
  { id: 'pro', name: 'Profesyoneller', sub: 'İşin erbabı', min: 75000, max: 300000, step: 25000, hands: [1, 2, 4], maxIn: 750000, hue: ['#7a2fb0', '#2c0d45'] },
  { id: 'efsane', name: 'Efsaneler', sub: 'Sadece büyükler', min: 250000, max: 1000000, step: 50000, hands: [1, 2, 4], maxIn: 5000000, hue: ['#b8860b', '#4a2d00'] },
  { id: 'kral', name: 'Krallar', sub: 'Kahvenin sahipleri', min: 1000000, max: 25000000, step: 1000000, hands: [1, 2, 4, 8], hue: ['#a0182e', '#3d0610'] },
  { id: 'vip', name: 'VİPler', sub: 'Seçkinler', min: 25000000, max: 250000000, step: 25000000, hands: [1, 2, 4, 8, 12], hue: ['#2a2a2a', '#000000'] },
];
// Kendi Kahvehanen: arkadaşlarla özel, çipsiz masa (sunucuda salon 7). Masayı kuran her ayarı seçer, 1–12 el.
export const KAHVE_SALON = 7;
export const KAHVE = { id: 'kahve', name: 'Kendi Kahvehanen', sub: 'Arkadaşlarınla özel masa', ozel: true, min: 0, max: 0, step: 0, hands: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], hue: ['#7a4a1c', '#2e1606'] };
export const salonOf = i => (+i === KAHVE_SALON ? KAHVE : SALONS[i]);
export const START_CHIPS = 25000, ENTRY_MULT = 1, TABLE_FEE = 0.07;
export const DAILY_STREAK = [10000, 15000, 20000, 25000, 30000, 35000, 50000];
// Botlar gerçek kullanıcı adı gibi görünür (fırtınamehmet55 tarzı)
export const BOT_NAMES = ['taskiran', 'okeybaba', 'fatih1453', 'bozkurt1071', 'okeykrali', 'kanuni34', 'cilginokeyci', 'karadutt', 'kanarya1907', 'karakartal34', 'limonata', 'kartal1903', 'kahve_dostu', 'kraliceee', 'kartalgoz', 'kralbenim', 'perci101', 'okeymatik', 'elifsu', 'volkan07', 'yasarabi', 'papatya35', 'gokkusagi', 'ciftci7', 'cemilusta', 'yagmursuz', 'bakkalamca', 'aslanparcasi', 'okeyavcisi', 'sampiyonnn', 'zeytindali', 'joker101', 'aga61', 'nermincan', 'firtina55', 'biberli', 'zeynep1907', 'sahteokey', 'tarcinli', 'burak16', 'dertsiz', 'hanimefendi', 'bordomavi1967', 'kemal06', 'ayse1983', 'keyifci', 'merve34', 'beyazkugu', 'mavikelebek', 'gulumsee', 'incir35', 'kurtadam34', 'sessizadam', 'pro_okeyci', 'samanyolu', 'tatlicadi', 'hepkazanan', 'ahmetabi', 'sarilacivert', 'pamukprenses', 'yavuzz', 'fatos35', 'sevimli61', 'ceza101', 'boga16', 'okyanus35', 'cilekk', 'sultankaya', 'bayramci', 'timsah61', 'cayliksiz', 'aslan1905', 'karakedi', 'osmanbey', 'denizkizi', 'kutupyildizi', 'caydemli', 'gecekusu', 'portakal07', 'emre55', 'efsanevi07', 'cayocagi34', 'gececi1903', 'aysafak', 'beyefendi', 'okeyustasi', 'ruzgargulu', 'berberbaba', 'ayisigi', 'osmanli1299', 'gunesli06', 'sanslikedi', 'mehmet1907', 'tavlaci61', 'tespihci', 'reis1453', 'sarikiz06', 'simitcay', 'nane34', 'hasanreis', 'tilkikafa', 'kirmizigul', 'asilkiz34', 'deliyurek', 'denizyildizi', 'karsiyakali35', 'rekorcu', 'yildiztozu', 'muhtarim', 'recepdayi', 'boncukgoz', 'gececikedi', 'kekikk', 'sessizgemi', 'maviboncuk', 'yalnizkurt', 'minikserce', 'sarikanarya', 'halilbaba', 'hayatsızzz22', 'C84700087', 'C90552815', 'C74315788', 'C57866880', 'C83526008', 'C16561596', 'C84416889', 'C49207934', 'C85698815', 'C78695681', 'C90668968', 'C67102035', 'C28909714', 'C60512102', 'C40135217', 'C25988000', 'C13405927', 'C58793812', 'C39968745', 'C24862807', 'C77962320', 'C52880483', 'C80224935', 'C48601278', 'C20243483', 'C75805171', 'C67634371', 'C44714533', 'C87500451', 'C82217824', 'C69202768', 'C20834547', 'C59505484', 'C63313617', 'C88613714', 'C66366902', 'C63438575', 'C71397604', 'C95592988', 'C84819744', 'C78846905', 'C71884106', 'C55686986', 'C87244482', 'C75888073', 'C42203407', 'C52175656', 'C23160265', 'C92437103', 'C22034628', 'C38215876', 'C63522449', 'C99990712', 'C79523069', 'C13320452', 'C25629378', 'C11542004', 'C76901508', 'C88721495', 'C23767568', 'C66453983', 'C75905026', 'C10340220', 'C80417695', 'C78932553', 'C70351650', 'C93414184', 'C43757517', 'C93524993', 'C86848884', 'C96542925', 'C48552728', 'C27313932', 'C51473104', 'C23775684', 'C77446522', 'C56661846', 'C96865468', 'C22171427', 'C66669073'];
export const MODE_CHIPS = [
  ['pen.rekor', 'Rekorlu', '151+ seri ya da 7 çift −101, 161+ ya da 8+ çift −202 ödül'],
  ['pen.okeyCal', 'Okey çaldırma cezası', 'Okeyi çalınan oyuncuya +101 ceza'],
  ['pen.herTas', 'Her taş cezası', 'Açtıktan sonra yandan alıp indirince: atana taş×10 (çift açmışsa ×20)'],
  ['pen.yanAc', 'Yandan açtırma cezası', 'Yandan alınan taşla el açılırsa: atana taş×10 (çift açarsa ×20)'],
  ['hard', 'Yardımsız', 'İşlek taş işareti ve ipuçları gösterilmez'],
  ['pen.gosterge', 'Gösterge', 'Eşi elinde olan başta söyler, çiftte joker olur'],
];

// misafir kimliği: C + 6 rakam (ör. C37274815)
export function guestName() { return 'C' + String(Math.floor(10000000 + Math.random() * 90000000)); }
export function chipFmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
export function chipShort(n) {
  const f = (v) => (Math.round(v * 10) / 10).toString().replace('.', ',');
  return n >= 1e6 ? f(n / 1e6) + ' Mn' : n >= 1000 ? f(n / 1000) + ' B' : String(n);
}
const dkey = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
export const today = () => dkey(new Date());
export const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dkey(d); };
const rnd = a => a[Math.floor(Math.random() * a.length)];

// ---------- cüzdan ----------
export const W = { w: null };
const WKEY = 'okey101.wallet';
function fresh() {
  const d = new Date();
  return { chips: START_CHIPS, gift: '', gs: 0, name: guestName(), since: d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(), st: { games: 0, wins: 0, won: 0, best: 0, xp: 0 } };
}
export async function loadWallet() {
  let w = null;
  try { w = JSON.parse((await AsyncStorage.getItem(WKEY)) || 'null'); } catch (e) { w = null; }
  if (!w || typeof w.chips !== 'number') w = fresh();
  if (!w.st) w.st = fresh().st;
  // eğitim zorunlu: yeni oyuncular için; daha önce oyun oynamış olanlar muaf
  if (w.egitim === undefined) w.egitim = (w.st.games || 0) > 0;
  // misafir adı değiştirilemez ve herkese ayrı verilir (ör. C37274815)
  if (w.name === 'C323107') w.name = 'C03031903';
  if (!/^C\d{8}$/.test(w.name || '') && !(w.onl && w.onl.ad && w.onl.ad === w.name)) w.name = guestName();   // online hesabın adı korunur
  if (DEV_NAME) w.name = DEV_NAME;   // yalnız Expo Go denemesinde
  W.w = w;
  saveWalletNow(w);
  return w;
}
function saveWalletNow(w) { AsyncStorage.setItem(WKEY, JSON.stringify(w)).catch(() => {}); }
export const wallet = () => W.w || (W.w = fresh());
export function saveWallet() { AsyncStorage.setItem(WKEY, JSON.stringify(wallet())).catch(() => {}); }
export function addChips(n) { if (MODE.offline) return; const w = wallet(); w.chips = Math.max(0, Math.round(w.chips + n)); saveWallet(); }

// Seviye: n'den n+1'e geçmek için n×100 DP; seviye atlayınca seviye×1000 çip
export function levelInfo(xp) { let lv = 1, need = 100, rest = xp; while (rest >= need) { rest -= need; lv++; need = lv * 100; } return { lv, rest, need }; }
export const lvReward = lv => lv * 1000;
export function addXP(n) {
  const s = wallet().st, before = levelInfo(s.xp).lv;
  s.xp += n; const after = levelInfo(s.xp).lv;
  let r = 0;
  if (after > before) { for (let v = before + 1; v <= after; v++) r += lvReward(v); addChips(r); }
  saveWallet();
  return after > before ? { lv: after, reward: r } : null;
}
// oyun sonu: her oyun +5 DP, kazanılan oyun +10 DP
export function recordGame(win, gain) {
  if (MODE.offline) return null;
  const s = wallet().st; s.games++;
  if (win) s.wins++;
  if (gain > 0) { s.won += gain; s.best = Math.max(s.best, gain); }
  saveWallet();
  return addXP(5 + (win ? 10 : 0));
}

export const salonEntry = s => s.min * ENTRY_MULT;
export const OYUN_SONU = { yeni: false };   // çevrimiçi bir oyun yeni bitti: lobiye dönünce fırsat penceresi çıkabilir
// çevrimdışı oyun: çip yok, bütün salon ve masalar açık, ilerleme (istatistik, görev, seviye) sayılmaz
export const MODE = { offline: false };
// Online deneme hesabı: lobi online çiplerle çalışır, salona girince online masaya gider
export const ONL = { on: false, cip: 0 };
export const onlAcik = () => ONL.on && !MODE.offline;   // çevrimdışı oynarken online deneme kapalı
export const cips = () => (onlAcik() ? ONL.cip : wallet().chips);
// kendi seviyem ve istatistiklerim: çevrimiçi hesapta sunucudaki gerçek değerler, yoksa telefondaki
export const benimYaz = p => { if (!p) return; ONL.kaliciHediye = 'hediye' in p; ONL.egitimOdul = 'egitim_odul' in p && !p.egitim_odul; ONL.korumaOdul = 'koruma_odul' in p && !p.koruma_odul; ONL.ben = { xp: p.xp || 0, oyun: p.oyun || 0, galibiyet: p.galibiyet || 0, uye: p.olusturma || p.uye || null }; };
export const EGITIM_ODUL = 25000;   // eğitimi bitirene bir kez (sunucudaki egitim_odul_al ile aynı)
export const egitimOdulVar = () => onlAcik() && !!ONL.egitimOdul;
// ödülü ister; sonuç: { n } alındı, 'eski' daha önce alınmış, 'hata' internet yok (lobiye dönünce yeniden denenir)
export async function egitimOdulAl(iste) {
  if (!egitimOdulVar()) return null;
  const w = wallet(), r = await iste().catch(() => null);
  if (r && (r.ok || r.alindi)) { ONL.egitimOdul = false; w.egitimBek = false; if (r.ok) { ONL.cip = r.cip; if (w.onl) w.onl.cip = r.cip; } saveWallet(); return r.ok ? { n: r.miktar } : 'eski'; }
  w.egitimBek = true; saveWallet(); return 'hata';
}
export const benim = () => {
  const w = wallet(), o = onlAcik() ? (ONL.ben || (w.onl && w.onl.ben)) : null;
  return o ? { xp: o.xp, games: o.oyun, wins: o.galibiyet, uye: o.uye } : { xp: w.st.xp, games: w.st.games, wins: w.st.wins, uye: null };
};
// masadakilerin gerçek seviyesi: sunucudan bir kez sorulur, sonra hatırlanır
const SEV = {};
export const seviyeYaz = (ad, xp) => { SEV[ad] = levelInfo(xp || 0).lv; };
export const seviyeVar = ad => ad in SEV;
export const seviye = ad => (ad in SEV ? SEV[ad] : botLv(ad));
// Yönetici hesabı (sadece ismail) kontrol için bütün salonlara girebilir
let YONETICI = false;
export const yoneticiAyarla = v => { YONETICI = !!v; };
export const yoneticiMi = () => YONETICI;
export const tooRich = s => !MODE.offline && !YONETICI && !!s.maxIn && cips() > s.maxIn;
export const canEnter = s => MODE.offline || YONETICI || (cips() >= salonEntry(s) && !tooRich(s));
export const enterMsg = s => (tooRich(s) ? s.name + ' salonuna en fazla ' + chipFmt(s.maxIn) + ' çiple girilebilir. Daha üst bir salonda oyna.' : s.name + ' salonuna girmek için en az ' + chipFmt(salonEntry(s)) + ' çip gerekir.');
export const canSit = bet => MODE.offline || cips() >= bet * ENTRY_MULT;

// ---------- günlük hediye (7 günlük seri) ----------
export const giftReady = () => wallet().gift !== today();
export const nextGiftDay = () => { const w = wallet(); return w.gift === yesterday() ? (w.gs || 0) % 7 + 1 : 1; };
export const shownDay = () => (giftReady() ? nextGiftDay() : (wallet().gs || 1));
export function takeGift() {
  if (!giftReady()) return null;
  const day = nextGiftDay(), amt = DAILY_STREAK[day - 1], w = wallet();
  w.gs = day; w.gift = today(); addChips(amt);
  bump('gift'); const msgs = checkTasks();
  return { day, amt, msgs };
}

// ---------- masalar (botlar oturuyor) ----------
const TABLES = {};
export function genTables(si) {
  const s = SALONS[si], out = [], steps = Math.round((s.max - s.min) / s.step);
  const used = new Set();
  for (let k = 0; k < 8; k++) {
    const bet = s.min + s.step * Math.floor(Math.random() * (steps + 1) * (Math.random() < 0.6 ? 0.5 : 1));
    const seats = [null, null, null, null], filled = 1 + Math.floor(Math.random() * 3);
    const idx = [0, 1, 2, 3].sort(() => Math.random() - 0.5).slice(0, filled);
    for (const i of idx) { let n; do { n = rnd(BOT_NAMES); } while (used.has(n) && used.size < BOT_NAMES.length - 4); used.add(n); seats[i] = n; }
    out.push({
      id: si + '-' + k + '-' + Date.now(), salon: si, bet: Math.min(bet, s.max),
      hands: rnd(s.hands), team: Math.random() < 0.3, mode: Math.random() < 0.7 ? 'katlamali' : 'klasik', hard: Math.random() < 0.3,
      pen: { gosterge: Math.random() < 0.6, rekor: Math.random() < 0.7, okeyCal: true, yanAc: Math.random() < 0.8, herTas: Math.random() < 0.6 },
      seats,
    });
  }
  return (TABLES[si] = out.sort((a, b) => a.bet - b.bet));
}
export const tablesOf = si => TABLES[si] || genTables(si);

// masaya oturunca oyun ayarı: boş yerlere bot gelir
// koltuk: masada oturulan yer (t.seats sırası). Masadakiler aynı yerlerinde kalır: sağın, karşın, solun değişmez
export function tableCfg(t, myName, koltuk) {
  const S = t.seats || [null, null, null, null];
  const k = Number.isInteger(koltuk) && !S[koltuk] ? koltuk : Math.max(0, S.findIndex(x => !x));
  const pool = BOT_NAMES.filter(n => !S.includes(n));
  const names = [myName || 'Sen'];
  for (let j = 1; j < 4; j++) { let n = S[(k + j) % 4]; if (!n) { n = rnd(pool); pool.splice(pool.indexOf(n), 1); } names.push(n); }
  return { mode: t.mode, hands: t.hands, team: t.team, speed: t.speed || 'normal', hard: t.hard, pen: { ...t.pen }, names };
}
export function modeList(pen) {
  const p = pen || {}, on = k => p[k] !== false || (k === 'yanAc' && p.herTas !== false);
  return [['Rekorlu', on('rekor')], ['Okey çaldırma cezası', on('okeyCal')], ['Her taş cezası', on('herTas')], ['Yandan açtırma cezası', on('yanAc')], ['Gösterge', on('gosterge')]];
}
export function tableTags(t) {
  return [t.team ? 'Eşli' : 'Tek', t.hands + ' El', t.mode === 'katlamali' ? 'Katlamalı' : 'Katlamasız', t.hard ? 'Yardımsız' : 'Yardımlı'];
}
export function payInfo(t) {
  const fee = Math.round(TABLE_FEE * 100), pot = t.bet * 4;
  if (t.team) {
    const half = pot / 2, cut = Math.round(half * TABLE_FEE);
    return '🏆 Kazanan takımdaki iki oyuncu ortadaki çipi paylaşır, her biri ' + chipFmt(half - cut) + ' çip alır. Bu paydan %' + fee + ' masa ücreti düşülmüştür.';
  }
  const win = pot - t.bet, cut = Math.round(win * TABLE_FEE);
  return '🏆 Birinci ortadaki çiplerin kalanını kazanır. Kazancından %' + fee + ' masa ücreti kesilir, eline ' + chipFmt(win - cut) + ' çip geçer.\n🥈 İkinci yatırdığı ' + chipFmt(t.bet) + ' çipi geri alır (eşitse paylaşılır).\n☝️ Sadece birinci elini açtıysa ve diğer üçü eşit kaldıysa ortadakinin hepsi birincinin.';
}

// Hemen Oyna: tüm çipi tek masaya yatırmamak için bahsi çipin 1/5'ini geçmeyen en yüksek salon;
// Ayarlar'daki "Hemen Oyna ayarlarına" uyan masa seçilir, yoksa o özelliklerle yeni masa açılır (web ile aynı)
const QP_PEN_KEYS = ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge'];
// Hemen Oyna ölçüsü: ayarlardaki seçimler (el, tek/eşli, yardım, katlama, cezalar) ve bahis en fazla çipin beşte biri
const qpAny = v => v === 'any' || v === undefined;
const hemenSec = st => ({ hands: 'any', team: 'any', hard: 'any', mode: 'any', pen: {}, ...(st.qp || {}) });
const hemenEl = (q, s) => (qpAny(q.hands) ? null : (s.hands.filter(h => h <= q.hands).pop() || s.hands[0]));
export function hemenUygun(st, si, t) {
  const q = hemenSec(st), s = SALONS[si], hands = hemenEl(q, s), p = t.pen || {};
  return t.bet <= Math.max(s.min, cips() / 5) && (hands === null || t.hands === hands) && (qpAny(q.team) || !!t.team === q.team) && (qpAny(q.hard) || !!t.hard === q.hard) && (qpAny(q.mode) || t.mode === q.mode) &&
    QP_PEN_KEYS.every(k => qpAny(q.pen[k]) || (p[k] !== false) === q.pen[k]);
}
export function quickPick(st, inSalon) {   // inSalon: salonun içindeyken yalnız o salondan masa
  const q = hemenSec(st);
  let si = -1;
  if (inSalon !== undefined && inSalon !== null && SALONS[inSalon] && canEnter(SALONS[inSalon])) si = inSalon;
  // çipinin en az beş oyuna yettiği en üst salon; yoksa girebildiğin en düşük salon
  if (si < 0) for (let i = SALONS.length - 1; i >= 0; i--) if (canEnter(SALONS[i]) && SALONS[i].min * 5 <= cips()) { si = i; break; }
  if (si < 0) for (let i = 0; i < SALONS.length; i++) if (canEnter(SALONS[i]) && canSit(SALONS[i].min)) { si = i; break; }
  if (si < 0) return null;
  const s = SALONS[si], hands = hemenEl(q, s);
  const ok = onlAcik() ? [] : tablesOf(si).filter(t => canSit(t.bet) && t.seats.some(x => !x) && hemenUygun(st, si, t));   // çevrimiçinde gerçek masalar sunucudan sorulur
  if (ok.length) return rnd(ok);
  const pen = { ...(st.pen || {}) };
  QP_PEN_KEYS.forEach(k => { if (q.pen[k] === true || q.pen[k] === false) pen[k] = q.pen[k]; });
  return { id: 'q' + Date.now(), salon: si, bet: s.min, hands: hands === null ? rnd(s.hands) : hands, team: qpAny(q.team) ? false : q.team, mode: qpAny(q.mode) ? 'katlamali' : q.mode, hard: qpAny(q.hard) ? false : q.hard, pen, seats: [null, null, null, null] };
}

// Ödül: 1. ortadakinden (2.'nin iadesi düşüldükten sonra) kalanı alır, 2. bahsini geri alır, kazanandan %7 masa ücreti
export function payouts(totals, bet, team, opened) {   // opened: oyun boyunca elini en az bir kez açan oyuncular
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

// ---------- görevler (web sürümüyle aynı zincirler ve ödüller) ----------
export const TASK_CATS = [
  { id: 'gunluk', name: 'Günlük' }, { id: 'oyun', name: 'Oyun' }, { id: 'acma', name: 'El Açma' }, { id: 'bitirme', name: 'Bitirme' }, { id: 'okey', name: 'Okey' },
  { id: 'ceza', name: 'Ceza' }, { id: 'salon', name: 'Salonlar' }, { id: 'sosyal', name: 'Sosyal' }, { id: 'usta', name: 'Ustalık' }
];
// [kimlik, kategori, sayaç, hedefler, zorluk (1 kolay · 2 orta · 3 zor), simge, başlık, açıklama ({n} = hedef)]
export const CHAINS = [
  ['masa', 'oyun', 'games', [1, 5, 10, 25, 50, 100, 250, 500, 1000], 1, '☕', 'Kahvehane Sakini', '{n} oyun bitir.'],
  ['kazan', 'oyun', 'wins', [1, 3, 10, 25, 50, 100, 250, 500], 2, '🏅', 'Galibiyet Defteri', '{n} oyun kazan.'],
  ['seri', 'oyun', 'streak', [2, 3, 5, 7, 10], 3, '🔥', 'Durdurulamaz', 'Üst üste {n} oyun kazan.'],
  ['takim', 'oyun', 'wins_esli', [1, 5, 10, 25, 50, 100], 2, '🤝', 'Can Yoldaşı', 'Eşli oyunda {n} kez kazan.'],
  ['katla', 'oyun', 'wins_kat', [1, 5, 15, 40, 100, 250], 2, '📈', 'Katla Katla', 'Katlamalı oyunda {n} kez kazan.'],
  ['klasik', 'oyun', 'wins_klasik', [1, 5, 15, 40, 100, 250], 2, '🎴', 'Eski Usul', 'Katlamasız 101\'de {n} kez kazan.'],
  ['yardimsiz', 'oyun', 'wins_hard', [1, 5, 15, 40, 100], 3, '🐺', 'Gözü Kapalı', 'Yardımsız modda {n} kez kazan.'],
  ['acan', 'acma', 'open_seri', [10, 20, 30, 50, 100, 250, 500, 1000], 1, '🃏', 'Per Ustası', '{n} kez seri el aç.'],
  ['ciftac', 'acma', 'open_cift', [5, 10, 20, 40, 80, 150, 300], 1, '👯', 'İkiz Taşlar', '{n} kez çift aç.'],
  ['yuzelli', 'acma', 'open150', [1, 5, 15, 40, 100, 250], 2, '💯', 'Yüz Elli Hanesi', '150 ve üzeri puanla {n} kez el aç.'],
  ['ikiyuz', 'acma', 'open200', [1, 3, 10, 25, 50], 3, '🚀', 'İki Yüz Hanesi', '200 ve üzeri puanla {n} kez el aç.'],
  ['yedicift', 'acma', 'open_cift7', [1, 5, 15, 40, 100], 2, '7️⃣', 'Yedi Kardeş', '7 ve üzeri çiftle {n} kez aç.'],
  ['rekor', 'acma', 'record', [1, 5, 15, 40, 100], 2, '🏆', 'Tahtanın Rekoru', '{n} kez rekor ödülü al.'],
  ['isle', 'acma', 'process', [50, 100, 250, 500, 1000, 2500, 5000], 1, '🧱', 'Taş Döşeyen', 'Perlere toplam {n} taş işle.'],
  ['bitir', 'bitirme', 'finish', [1, 5, 10, 25, 50, 100, 250], 1, '✋', 'Son Taş', '{n} el bitir.'],
  ['dugun', 'bitirme', 'finish_cift', [1, 5, 10, 25, 50, 100], 2, '💍', 'Çiftle Veda', 'Çift açıp {n} el bitir.'],
  ['okeyat', 'bitirme', 'finish_okey', [1, 3, 10, 25, 50], 3, '🌟', 'Okeyle Veda', 'Okey atarak {n} el bitir.'],
  ['kafa', 'bitirme', 'finish_kafa', [1, 3, 10, 25], 3, '💥', 'Kafadan Bitir', 'Kimse açmadan {n} kez kafa at.'],
  ['okeykafa', 'bitirme', 'finish_okeykafa', [1, 3, 10], 3, '⚡', 'Şimşek Kafa', 'Kafa atarken okeyle {n} kez bitir.'],
  ['avci', 'okey', 'swap', [1, 3, 10, 25, 50, 100, 250], 2, '🎯', 'Okey Kapan', 'Masadan {n} kez okey çal.'],
  ['gosterge', 'okey', 'gost', [1, 3, 10, 25, 50, 100], 1, '👁', 'Göz Kulak', '{n} kez "Gösterge bende" de.'],
  ['geriden', 'oyun', 'comeback', [1, 3, 10, 25], 3, '🏃', 'Geriden Gelen', 'Son elden önce sondayken {n} oyun kazan.'],
  ['cezaci', 'ceza', 'ceza_yaz', [1, 5, 15, 40, 100, 250, 500], 1, '🔨', 'Cezacı', 'Rakiplere {n} kez ceza yazdır.'],
  ['yandan', 'ceza', 'ceza_yan', [1, 5, 15, 40, 100, 250], 2, '🫳', 'Yandan Yakala', 'Rakibin attığı taşı alıp açarak {n} kez ceza yazdır.'],
  ['temiz', 'ceza', 'clean', [1, 5, 15, 40, 100], 2, '🛡', 'Temiz Sicil', 'Hiç ceza yemeden {n} oyun bitir.'],
  ['hertas', 'ceza', 'wins_hertas', [1, 5, 15, 40, 100], 2, '🚨', 'Her Taş Ceza', 'Her taş cezası olan masada {n} kez kazan.'],
  ['caylak', 'salon', 'g_caylak', [5, 10, 25, 50, 100], 1, '🌱', 'Çaylak Masası', 'Çaylaklar salonunda {n} oyun oyna.'],
  ['cayci', 'salon', 'g_cayci', [5, 10, 25, 50, 100], 1, '🫖', 'Çay Ocağı', 'Çaycılar salonunda {n} oyun oyna.'],
  ['kahveci', 'salon', 'g_kahve', [1, 5, 10, 25, 50, 100], 1, '☕', 'Türk Kahvesi', 'Kendi Kahvehanende arkadaşlarınla {n} oyun oyna.'],
  ['ustasalon', 'salon', 'g_usta', [5, 10, 25, 50, 100], 2, '🎩', 'Ustaların Masası', 'Ustalar salonunda {n} oyun oyna.'],
  ['profesyonel', 'salon', 'w_pro', [1, 5, 10, 25, 50], 2, '🎲', 'İşin Erbabı', 'Profesyoneller salonunda {n} oyun kazan.'],
  ['efsane', 'salon', 'w_efsane', [1, 5, 10, 25, 50], 3, '🔥', 'Altın Masa', 'Efsaneler salonunda {n} oyun kazan.'],
  ['kral', 'salon', 'w_kral', [1, 3, 10, 25], 3, '🦁', 'Tahtın Sahibi', 'Krallar salonunda {n} oyun kazan.'],
  ['vip', 'salon', 'w_vip', [1, 3, 10, 25], 3, '💎', 'Seçkinler Locası', 'VİP salonunda {n} oyun kazan.'],
  ['arkadas', 'sosyal', 'friends', [1, 3, 5, 10, 25, 50], 1, '🤝', 'Arkadaş Canlısı', '{n} arkadaş edin.'],
  ['davetci', 'sosyal', 'g_arkadas', [1, 5, 10, 25, 50, 100], 1, '💌', 'Davetçi', 'Arkadaşınla aynı masada {n} oyun oyna.'],
  ['kazanc', 'usta', 'won', [10000, 50000, 100000, 500000, 1000000, 10000000, 100000000], 2, '💰', 'Çip Kesesi', 'Masalardan toplam {n} çip kazan.'],
  ['seviye', 'usta', 'level', [5, 10, 20, 30, 50], 3, '⭐', 'Merdiven', '{n}. seviyeye ulaş.'],
  ['comert', 'sosyal', 'gift_sent', [1, 5, 25, 100, 500], 1, '💝', 'Gönlü Zengin', 'Masadakilere {n} hediye gönder.'],
  ['gunluk', 'usta', 'gift', [1, 7, 30, 100, 365], 1, '🎁', 'Her Sabah Bir Çay', '{n} kez günlük hediye al.']
];
export const DIFF = { 1: { dp: 20, chip: 1000, name: 'Kolay' }, 2: { dp: 40, chip: 2500, name: 'Orta' }, 3: { dp: 80, chip: 5000, name: 'Zor' } };
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
// aşama k (0'dan): DP ve çip her aşamada büyür
export function stageReward(diff, k) {
  const d = DIFF[diff];
  return { dp: Math.round(d.dp * Math.pow(1.6, k) / 5) * 5, chip: Math.round(d.chip * Math.pow(1.8, k) / 500) * 500 };
}
export function tstate() { const st = wallet().st; if (!st.c) st.c = {}; if (!st.stage) st.stage = {}; return st; }
export function bump(key, n) { const st = tstate(); st.c[key] = (st.c[key] || 0) + (n || 1); }
function setMax(key, v) { const st = tstate(); st.c[key] = Math.max(st.c[key] || 0, v); }
// çevrimiçi hesap: görev sayaçları ve aşamaları sunucudan gelir (N.gorevlerim)
export let GSRV = null;
export function setGSRV(d) { if (d && d.c) GSRV = d; return GSRV; }
export const gstage = () => (GSRV ? GSRV.stage || {} : tstate().stage);
// iki sunucu cevabı arasında tamamlananlar (oyun sonunda bildirim için)
export function gorevFark(eski, yeni) {
  if (!eski || !yeni || !yeni.stage) return [];
  const m = [];
  for (const ch of CHAINS) {
    const a = (eski.stage || {})[ch[0]] || 0, b = yeni.stage[ch[0]] || 0;
    for (let k = a; k < b; k++) { const r = stageReward(ch[4], k); m.push('Görev: ' + ch[6] + ' ' + ROMAN[k] + ' tamamlandı · +' + r.dp + ' DP · +' + chipFmt(r.chip) + ' çip'); }
  }
  const once = new Set((eski.gunluk || []).filter(x => x.tamam).map(x => x.id));
  for (const g of yeni.gunluk || []) if (g.tamam && !once.has(g.id)) m.push('Günlük görev tamam: ' + g.metin + ' · +30 DP · +2.000 çip');
  if (yeni.bonus && !eski.bonus) m.push('Bugünün bütün görevleri tamam! Bonus · +50 DP · +5.000 çip');
  return m;
}
export function chainVal(ch) { if (GSRV) return (GSRV.c || {})[ch[2]] || 0; const st = tstate(); return ch[2] === 'level' ? levelInfo(st.xp).lv : ch[2] === 'won' ? (st.won || 0) : (st.c[ch[2]] || 0); }
export function checkTasks() {
  const msgs = [];
  const st = tstate();
  let guard = 0, again = true;
  while (again && guard++ < 20) {               // seviye görevi DP ile tetiklenebilir: birkaç tur dön
    again = false;
    for (const ch of CHAINS) {
      let k = st.stage[ch[0]] || 0;
      while (k < ch[3].length && chainVal(ch) >= ch[3][k]) {
        const r = stageReward(ch[4], k);
        st.stage[ch[0]] = ++k;
        addChips(r.chip); addXP(r.dp); again = true;
        msgs.push('Görev: ' + ch[6] + ' ' + ROMAN[k - 1] + ' tamamlandı · +' + r.dp + ' DP · +' + chipFmt(r.chip) + ' çip');
      }
    }
  }
  saveWallet();
  return msgs;
}

// oyun içi olaylar (sadece masadaki sen) — web ile aynı
export function taskEv(name, d) {
  if (MODE.offline) return [];
  if (!d || d.i !== 0) return [];
  if (name === 'open') {
    if (d.kind === 'cift') { bump('open_cift'); if (d.val >= 7) bump('open_cift7'); }
    else { bump('open_seri'); if (d.val >= 150) bump('open150'); if (d.val >= 200) bump('open200'); }
  }
  else if (name === 'swap' && !d.gost) bump('swap');
  else if (name === 'gost') bump('gost');
  else if (name === 'record') bump('record');
  else if (name === 'process') bump('process');
  else if (name === 'finish') {
    bump('finish');
    if (d.cift) bump('finish_cift');
    if (d.okey) bump('finish_okey');
    if (d.elden) bump('finish_kafa');
    if (d.elden && d.okey) bump('finish_okeykafa');
  } else return [];
  return checkTasks();
}
// oyun sonu
export function taskGame(salonId, win, cfg) {
  if (MODE.offline) return [];
  const st = tstate();
  bump('games'); bump('g_' + salonId);
  if (win) {
    bump('wins'); bump('w_' + salonId);
    if (cfg.team) bump('wins_esli');
    bump(cfg.mode === 'katlamali' ? 'wins_kat' : 'wins_klasik');
    if (cfg.hard) bump('wins_hard');
    st.streak = (st.streak || 0) + 1; setMax('streak', st.streak);
  } else st.streak = 0;
  return checkTasks();
}

// ---------- oyun süresi ödülleri (web ile aynı): sadece masada oyun oynarken süre işler ----------
export const PT_GOALS = [
  [60, 1000], [600, 2000], [1800, 5000], [3600, 10000], [7200, 25000], [14400, 50000], [25200, 75000],
  [36000, 100000], [43200, 150000], [86400, 250000], [129600, 375000], [172800, 500000], [345600, 750000],
  [604800, 1000000], [1209600, 2000000], [2592000, 5000000]
];
export function ptLabel(s) {
  if (s < 3600) return (s / 60) + ' dakika';
  if (s < 604800) return (s / 3600) + ' saat';
  if (s === 604800) return '1 hafta'; if (s === 1209600) return '2 hafta'; if (s === 2592000) return '1 ay';
  return (s / 86400) + ' gün';
}
export function ptFmt(s) { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? h + ' sa ' + m + ' dk' : m ? m + ' dk ' + x + ' sn' : x + ' sn'; }
export function ptState() { const w = wallet(); if (!w.pt) w.pt = { sec: 0, got: 0 }; return w.pt; }
let ptSaveN = 0;
// sıradaki süre ödülü doldu mu? (otomatik verilmez; oyuncu "Ödülü Al" düğmesine basar)
export function ptReady() { const p = ptState(), g = PT_GOALS[p.got]; return !!g && p.sec >= g[0]; }
// her saniye çağrılır (masada, oyun sürerken); ödül hazır olduğunda bir kez haber verir
export function ptTick(dt) {
  if (MODE.offline) return [];
  const p = ptState(), msgs = [];
  if (!ptReady()) p.sec += dt;                  // ödül alınana kadar sayaç bekler
  if (ptReady() && p.bildi !== p.got + ':' + (p.round || 1)) {
    p.bildi = p.got + ':' + (p.round || 1);
    msgs.push('Süre ödülün hazır! Üstteki "Ödülü Al" düğmesine bas.');
  }
  if (msgs.length || ++ptSaveN % 15 === 0) saveWallet();
  return msgs;
}
// hazır ödülü verir; verilen çipi döndürür (hazır değilse 0)
export function ptClaim() {
  if (!ptReady()) return 0;
  const p = ptState(), g = PT_GOALS[p.got]; p.got++;
  addChips(g[1]);
  if (p.got >= PT_GOALS.length) { p.sec = 0; p.got = 0; p.round = (p.round || 1) + 1; }
  saveWallet();
  return g[1];
}

// ---------- ödüllü reklam (web ile aynı kurallar; şimdilik deneme reklamı, mağaza sürümünde AdMob) ----------
export const AD_REWARD = 2500, AD_DAILY = 5, AD_COOL = 0, AD_LEN = 15;
const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
export function adState() { const w = wallet(); if (!w.ad || w.ad.day !== todayKey()) w.ad = { day: todayKey(), n: 0, last: 0 }; return w.ad; }
export function adLeft() { return Math.max(0, AD_DAILY - adState().n); }
export function adWait() { return Math.max(0, adState().last + AD_COOL - Date.now()); }
export function adClaim() { const s = adState(); s.n++; s.last = Date.now(); addChips(AD_REWARD); saveWallet(); }

/* ---------- arkadaşlar / engellenenler (yerel) ---------- */
const SKEY = 'okey101.social';
let SOC = { friends: [], blocked: [], reports: [] };
AsyncStorage.getItem(SKEY).then(v => { try { const o = JSON.parse(v || 'null'); if (o) SOC = { friends: o.friends || [], blocked: o.blocked || [], reports: o.reports || [] }; } catch (e) {} }).catch(() => {});
export function social() { return SOC; }
export function toggleSocial(key, name) {
  const has = SOC[key].includes(name);
  SOC = { ...SOC, [key]: has ? SOC[key].filter(x => x !== name) : SOC[key].concat(name) };
  AsyncStorage.setItem(SKEY, JSON.stringify(SOC)).catch(() => {});
  return SOC;
}
// bot oyuncuların görünen istatistikleri: isme göre sabit (her açılışta aynı)
export function botStats(name) {
  let h = 7; for (const c of name) h = (h * 131 + c.charCodeAt(0)) % 1000003;
  const r = k => ((h * (k * 2654435761 % 1000)) % 1000) / 1000;
  const lv = botLv(name), winPct = 18 + Math.floor(r(2) * 22);
  const games = Math.max(1, Math.round((50 * (lv - 1) * lv + r(1) * lv * 90) / (20 + 0.3 * winPct)));   // seviyeyle uyumlu az oyun
  return { games, winPct, finish: Math.round(games / (6 + r(3) * 3)), okey: Math.round(games / (150 + r(4) * 50)),   // el bitirme 6-9 oyunda bir, okey atma 150-200 oyunda bir
    best: 151 + Math.floor(r(5) * 120) };
}
// bildirimler şimdilik cihazda saklanır; online sürümde sunucuya gönderilecek
export function addReport(name, why) {
  SOC = { ...SOC, reports: (SOC.reports || []).concat({ name, why, at: Date.now() }).slice(-50) };
  AsyncStorage.setItem(SKEY, JSON.stringify(SOC)).catch(() => {});
}
