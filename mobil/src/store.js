// Çip satın alma (App Store / Google Play). Satın alma sunucuda doğrulanır, sonra çip eklenir.
// Not: eski sürümlerde (bu özellikten önce yapılmış paketlerde) mağaza modülü yoktur;
// o zaman hiçbir şey çökmeden "yeni sürümle gelecek" denir.
import { Platform } from 'react-native';
import { SB_URL, oturum, ilkAlimDurumu } from './net';
import { telefonBilgisi, ilkAlimIsaretle } from './telefon';
import { wallet, saveWallet, chipFmt, onlAcik, ONL } from './lobby';

// Android'de 250 bin çipin kimliği farklı: ilk kimlik Play Console'da silindi, Google silinen kimliği tekrar kullandırmıyor
const CIP_250 = Platform.OS === 'android' ? 'cip_250bin_2' : 'cip_250bin';

export const PAKETLER = [
  { id: 'cip_50bin', cip: 50_000, fiyat: '39,99 ₺' },
  { id: CIP_250, cip: 250_000, fiyat: '89,99 ₺' },
  { id: 'cip_500bin', cip: 500_000, fiyat: '169,99 ₺' },
  { id: 'cip_1_5mn', cip: 1_500_000, fiyat: '349,99 ₺' },
  { id: 'cip_5mn', cip: 5_000_000, fiyat: '719,99 ₺', etiket: 'Popüler' },
  { id: 'cip_25mn', cip: 25_000_000, fiyat: '1.499 ₺' },
  { id: 'cip_100mn', cip: 100_000_000, fiyat: '2.500 ₺', etiket: 'En avantajlı' },
];

// isim değiştirme kartı (gerçek parayla; online hesaba 1 isim değiştirme hakkı ekler)
export const ISIM_KARTI = { id: 'isim_karti', fiyat: '99,99 ₺' };
// Kendi Kahvehanen: 3 özel masa kurma hakkı (online hesaba)
export const KAHVE_PAKET = { id: 'kahvehane_3', fiyat: '29,99 ₺' };

let IAP = null;
function mod() {
  if (IAP !== null) return IAP || null;
  try {
    if (Platform.OS === 'web') throw new Error('web');
    const { requireOptionalNativeModule } = require('expo-modules-core');
    if (!requireOptionalNativeModule('ExpoIap')) throw new Error('modül yok');
    IAP = require('expo-iap');
  } catch (e) { IAP = false; }
  return IAP || null;
}
export const magazaVar = () => !!mod();

const S = { bagli: false, fiyat: {}, dinle: null, cb: null, isliyor: new Set(), kat: 1 };   // kat: pakete basıldığında pencerede yazan kat

// sunucuya makbuzu göster, onaylanırsa çipi ekle (aynı satın alma iki kez eklenmez)
async function isle(p) {
  const key = p.id || p.purchaseToken;
  if (!key || S.isliyor.has(key)) return;
  S.isliyor.add(key);
  try {
    const w = wallet();
    const body = Platform.OS === 'ios'
      ? { platform: 'ios', token: p.purchaseToken, cihaz: w.name }
      : { platform: 'android', data: p.dataAndroid, imza: p.signatureAndroid, cihaz: w.name };
    const hed = w.hediyeHedef;   // arkadaşa hediye çip alınıyorsa (oyun kapanıp açılsa da hatırlanır)
    if (hed && hed.kime) body.hediye_kime = hed.kime;
    else if (hed && hed.bot) body.hediye_bot = hed.bot;
    if (onlAcik()) body.online = true;   // çip online hesaba eklensin
    const tel = await telefonBilgisi(); if (tel) body.telefon = tel;   // ilk alışveriş fırsatı telefon başına bir kez
    const tok = await oturum();
    const r = await fetch(SB_URL + '/functions/v1/satin-al', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (j.ok && j.hediye) {
      w.hediyeHedef = null; saveWallet();
      await mod().finishTransaction({ purchase: p, isConsumable: true }).catch(() => {});
      S.cb && S.cb({ ok: true, hediye: true, msg: j.tekrar ? 'Bu satın alma zaten eklenmiş' : (hed && hed.ad ? hed.ad : 'Arkadaşın') + ' için ' + chipFmt(j.cip) + ' hediye çip gönderildi!' + (j.dogrudan ? ' Çipler hesabına eklendi.' : ' "Topla" deyince hesabına geçecek.') });
    } else if (j.ok && j.urun === 'kahvehane_3') {
      await mod().finishTransaction({ purchase: p, isConsumable: true }).catch(() => {});
      S.cb && S.cb({ ok: true, kahve: true, msg: j.tekrar ? 'Bu satın alma zaten eklenmiş' : '3 masa kurma hakkı eklendi! Kendi Kahvehanen\'den masa kurabilirsin.' });
    } else if (j.ok && j.urun === 'isim_karti') {
      await mod().finishTransaction({ purchase: p, isConsumable: true }).catch(() => {});
      S.cb && S.cb({ ok: true, isim: true, msg: j.tekrar ? 'Bu satın alma zaten eklenmiş' : 'İsim değiştirme hakkın eklendi! Profilden ismini değiştirebilirsin.' });
    } else if (j.ok && j.hesap) {   // çevrimiçi hesap: çip sunucuda eklendi
      if (w.hediyeHedef) { w.hediyeHedef = null; saveWallet(); }
      if (j.bakiye !== null && j.bakiye !== undefined) ONL.cip = j.bakiye;
      // kat her zaman sunucudan. Yalnız oyunu silip aynı App Store hesabıyla üçüncü kez deneyende pencere 3 kat gösterip 1 kat yüklenebilir: nedeni söylenir
      const kat = j.kat || 1, on = j.tekrar ? '' : kat > 1 ? 'İlk alışverişine özel ' + kat + ' kat: ' : S.kat > 1 ? 'Bu mağaza hesabı ilk alışveriş fırsatını daha önce kullanmış: ' : ''; S.kat = 1;
      if (kat > 1) await ilkAlimIsaretle();   // bu telefonda kullanıldı (alışveriş kapatılmadan önce yazılır: arada kapanırsa bir dahakine yine yazılır)
      await mod().finishTransaction({ purchase: p, isConsumable: true }).catch(() => {});
      S.cb && S.cb({ ok: true, cip: j.tekrar ? 0 : j.cip, msg: j.tekrar ? 'Bu satın alma zaten eklenmiş' : on + '+' + chipFmt(j.cip) + ' çip hesabına eklendi' });
    } else if (j.ok) {
      if (w.hediyeHedef) { w.hediyeHedef = null; saveWallet(); }
      if (!w.iap) w.iap = [];
      let eklendi = 0;
      if (!w.iap.includes(j.id)) { w.iap.push(j.id); w.chips = Math.round(w.chips + j.cip); eklendi = j.cip; saveWallet(); }
      await mod().finishTransaction({ purchase: p, isConsumable: true }).catch(() => {});
      S.cb && S.cb({ ok: true, cip: eklendi, msg: eklendi ? '+' + chipFmt(eklendi) + ' çip hesabına eklendi' : 'Bu satın alma zaten eklenmiş' });
    } else if (j.msg === 'Bu satın alma daha önce kullanılmış') {
      await mod().finishTransaction({ purchase: p, isConsumable: true }).catch(() => {});
      S.cb && S.cb({ ok: false, msg: j.msg });
    } else {
      // doğrulanamadı: işlemi kapatma, oyun bir dahaki açılışta tekrar dener
      S.cb && S.cb({ ok: false, msg: 'Satın alma doğrulanamadı, oyun tekrar deneyecek.' });
    }
  } catch (e) {
    S.cb && S.cb({ ok: false, msg: 'Bağlantı yok, satın alma bir sonraki açılışta eklenecek.' });
  } finally { S.isliyor.delete(key); }
}

// oyun açılınca bir kez: mağazaya bağlan, yarım kalmış satın almaları tamamla
export async function magazaBaslat() {
  const M = mod();
  if (!M || S.bagli) return S.bagli;
  try {
    await M.initConnection();
    S.bagli = true;
    S.dinle = [
      M.purchaseUpdatedListener(p => { isle(p); }),
      M.purchaseErrorListener(e => { if (S.cb && e && e.code !== 'user-cancelled' && e.code !== 'E_USER_CANCELLED') S.cb({ ok: false, msg: 'Satın alma tamamlanamadı.' }); else S.cb && S.cb({ ok: false, iptal: true }); }),
    ];
    try { const ps = await M.getAvailablePurchases(); (ps || []).forEach(isle); } catch (e) { /* yok */ }
  } catch (e) { S.bagli = false; }
  return S.bagli;
}

// mağazadaki gerçek fiyatlar (yerel para birimiyle)
export async function fiyatlariAl() {
  const M = mod();
  if (!M || !(await magazaBaslat())) return {};
  try {
    const ps = await M.fetchProducts({ skus: PAKETLER.map(p => p.id).concat([ISIM_KARTI.id, KAHVE_PAKET.id]), type: 'in-app' });
    (ps || []).forEach(p => { S.fiyat[p.id] = p.displayPrice || p.localizedPrice || ''; });
  } catch (e) { /* ağ yok */ }
  return S.fiyat;
}

// İLK ÇİP ALIŞVERİŞİNE ÖZEL KAT (1: fırsat yok, null: cevap gelmedi). Kararı sunucu verir; pencerede yazan kat ile yüklenen kat aynı işlevden gelir
export async function ilkKat() {
  if (!onlAcik()) return 1;
  const tel = await telefonBilgisi(); if (tel === 'kullanildi') return 1;
  const k = await ilkAlimDurumu(Platform.OS, tel);
  if (k === null) return null;
  return typeof k === 'number' && k > 1 && k <= 5 ? k : 1;
}

export function sonucDinle(cb) { S.cb = cb; return () => { if (S.cb === cb) S.cb = null; }; }

export async function satinAl(id, hediye, kat) {   // hediye: { kime: arkadaşın hesap kimliği, ad } → çip arkadaşa gider; kat: pencerede yazan kat (yalnız mesaj için, yüklenecek katı sunucu bilir)
  const M = mod(); S.kat = hediye ? 1 : kat || 1;
  { const w = wallet(); w.hediyeHedef = hediye && (hediye.kime || hediye.bot) ? { kime: hediye.kime || null, bot: hediye.bot || null, ad: hediye.ad || '' } : null; saveWallet(); }
  if (!M) return { ok: false, msg: 'Çip satın alma yeni sürümle gelecek. Mağazadan oyunu güncelle.' };
  if (!(await magazaBaslat())) return { ok: false, msg: 'Mağazaya bağlanılamadı.' };
  if (!S.fiyat[id]) await fiyatlariAl();
  if (!S.fiyat[id]) return { ok: false, msg: 'Bu paket şu an satışta değil.' };
  try {
    await M.requestPurchase({ request: { apple: { sku: id, quantity: 1 }, google: { skus: [id] } }, type: 'in-app' });
    return { ok: true, bekle: true };
  } catch (e) { return { ok: false, msg: 'Satın alma başlatılamadı.' }; }
}
