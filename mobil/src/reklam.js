// Ödüllü reklam (Google AdMob). Reklam kütüphanesi yalnızca yeni uygulama sürümünde var;
// eski sürümlerde bu dosya sessizce "reklam yok" der (güncelleme aynı kodla iki sürüme de gider).
// Çipi telefon vermez: reklam sonuna kadar izlenince Google sunucumuza imzalı haber yollar, çipi sunucu ekler.
import { Platform, NativeModules, TurboModuleRegistry } from 'react-native';

const IOS_UNIT = 'ca-app-pub-2899763394218544/2259790538';
const ANDROID_UNIT = null;   // Android reklam birimi henüz yok (deneme reklamı gösterilir)

let A = null, hazir = null;
function lib() {
  if (A !== null) return A;
  A = false;
  try {
    let yerli = null;
    try { yerli = TurboModuleRegistry && TurboModuleRegistry.get && TurboModuleRegistry.get('RNGoogleMobileAdsModule'); } catch { yerli = null; }
    if (!yerli) yerli = NativeModules.RNGoogleMobileAdsModule;
    if (yerli) A = require('react-native-google-mobile-ads');
  } catch { A = false; }
  return A;
}
export const reklamVar = () => { const x = lib(); return !!(x && x.RewardedAd); };

export function baslat() {
  if (hazir) return hazir;
  hazir = (async () => {
    const x = lib(); if (!x) return false;
    if (Platform.OS === 'ios') {   // Apple: izin sorusu reklamdan önce sorulmalı
      try {
        const T = require('expo-tracking-transparency');
        const r = await T.getTrackingPermissionsAsync();
        if (r && r.status === 'undetermined') await T.requestTrackingPermissionsAsync();
      } catch { /* izin modülü yok */ }
    }
    await (x.default || x.MobileAds)().initialize();
    return true;
  })().catch(() => { hazir = null; return false; });
  return hazir;
}

// sonuç: 'odul' (sonuna kadar izlendi) | 'kapandi' (yarıda kapatıldı) | 'yok' (reklam gelmedi)
export async function izlet(uid, deneme) {
  const x = lib();
  if (!x || !(await baslat())) return 'yok';
  const birim = deneme || __DEV__ ? x.TestIds.REWARDED : (Platform.OS === 'ios' ? IOS_UNIT : ANDROID_UNIT || x.TestIds.REWARDED);
  const ad = x.RewardedAd.createForAdRequest(birim, uid ? { serverSideVerificationOptions: { userId: uid } } : {});
  return new Promise(res => {
    let bitti = false, kazandi = false;
    const subs = [];
    const fin = r => { if (bitti) return; bitti = true; clearTimeout(t); subs.forEach(f => { try { f(); } catch { /* */ } }); res(r); };
    const t = setTimeout(() => fin('yok'), 25000);
    subs.push(ad.addAdEventListener(x.RewardedAdEventType.LOADED, () => { clearTimeout(t); ad.show().catch(() => fin('yok')); }));
    subs.push(ad.addAdEventListener(x.RewardedAdEventType.EARNED_REWARD, () => { kazandi = true; }));
    subs.push(ad.addAdEventListener(x.AdEventType.CLOSED, () => fin(kazandi ? 'odul' : 'kapandi')));
    subs.push(ad.addAdEventListener(x.AdEventType.ERROR, () => fin(kazandi ? 'odul' : 'yok')));
    try { ad.load(); } catch { fin('yok'); }
  });
}
