// Apple ile giriş (iOS). Yerel modül yalnızca yeni sürümde var: eski sürümde güvenle "yok" der.
import { Platform } from 'react-native';

function modul() {
  if (Platform.OS !== 'ios') return null;
  try { return require('expo-apple-authentication'); } catch (e) { return null; }
}
export async function appleVar() {
  const A = modul(); if (!A) return false;
  try { return await A.isAvailableAsync(); } catch (e) { return false; }
}
// Apple penceresini açar; kimlik jetonunu döndürür (vazgeçerse null)
export async function appleJeton() {
  const A = modul(); if (!A) throw new Error('Apple ile giriş için uygulamanın yeni sürümü gerekiyor.');
  try {
    const r = await A.signInAsync({ requestedScopes: [A.AppleAuthenticationScope.FULL_NAME, A.AppleAuthenticationScope.EMAIL] });
    return r && r.identityToken;
  } catch (e) {
    if (e && (e.code === 'ERR_REQUEST_CANCELED' || e.code === 'ERR_CANCELED')) return null;
    throw new Error('Apple girişi açılamadı.');
  }
}
// hesap silinirken: Apple bağlantısını iptal etmek için tek kullanımlık kod (vazgeçerse null, silme yine sürer)
export async function appleKod() {
  const A = modul(); if (!A) return null;
  try { const r = await A.signInAsync({ requestedScopes: [] }); return (r && r.authorizationCode) || null; } catch { return null; }
}
