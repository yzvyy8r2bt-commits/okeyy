// Masada ve bekleme odasında telefonun ekranı kendiliğinden kararıp kilitlenmesin.
// Kilitlenince bağlantı kopuyor, oyuncunun süresi doluyordu (4 kez dolunca masadan atılıyor).
// "ExpoKeepAwake" modülü Expo'nun ana paketiyle gelir; telefondaki pakette yoksa hiçbir şey yapılmaz, oyun etkilenmez.
import { useEffect } from 'react';
let M;   // undefined: bakılmadı, null: bu pakette yok
function modul() {
  if (M !== undefined) return M;
  try { M = require('expo-modules-core').requireOptionalNativeModule('ExpoKeepAwake') || null; } catch { M = null; }
  return M;
}
const yap = async (ne, ad) => { try { const m = modul(); if (m && m[ne]) await m[ne](ad); } catch { /* ekran ayarı değişmedi: önemli değil */ } };
export function useEkranAcik(ad) {
  useEffect(() => { yap('activate', ad); return () => { yap('deactivate', ad); }; }, [ad]);
}
