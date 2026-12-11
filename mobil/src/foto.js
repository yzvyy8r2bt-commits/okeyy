// Profil fotoğrafı: galeriden seç, kare kırp, sunucuya yükle.
// Galeri modülü yeni uygulama sürümüyle gelir; eski sürümde nazikçe "güncelle" der.
import { Platform } from 'react-native';
import * as N from './net';

let IP = null;
function mod() {
  if (IP !== null) return IP || null;
  try {
    if (Platform.OS === 'web') throw new Error('web');
    const { requireOptionalNativeModule } = require('expo-modules-core');
    if (!requireOptionalNativeModule('ExponentImagePicker')) throw new Error('modül yok');
    IP = require('expo-image-picker');
  } catch (e) { IP = false; }
  return IP || null;
}
export const fotoVar = () => !!mod();

export async function fotoSec() {
  const M = mod();
  if (!M) return { ok: false, msg: 'Fotoğraf seçme yeni sürümle gelecek. Mağazadan oyunu güncelle.' };
  try {
    const izin = await M.requestMediaLibraryPermissionsAsync();
    if (izin && izin.granted === false) return { ok: false, msg: 'Galerine erişim izni verilmedi. Telefon Ayarları → Kahve Usulü 101 Okey → Fotoğraflar.' };
    const r = await M.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.35 });
    if (!r || r.canceled || !r.assets || !r.assets[0]) return { ok: false, iptal: true };
    const a = r.assets[0];
    if (a.fileSize && a.fileSize > 2 * 1024 * 1024) return { ok: false, msg: 'Fotoğraf çok büyük, daha küçük bir alan seç.' };
    return await N.fotoYukle(a.uri, a.mimeType === 'image/png' ? 'image/png' : 'image/jpeg');
  } catch (e) { return { ok: false, msg: 'Fotoğraf seçilemedi.' }; }
}
