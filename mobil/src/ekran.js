// Masada ve bekleme odasında telefonun ekranı kendiliğinden kararıp kilitlenmesin.
// Kilitlenince bağlantı kopuyor, oyuncunun süresi doluyordu (4 kez dolunca masadan atılıyor).
// "ExpoKeepAwake" modülü Expo'nun ana paketiyle gelir; telefondaki pakette yoksa hiçbir şey yapılmaz, oyun etkilenmez.
import { useEffect } from 'react';
import { StatusBar } from 'react-native';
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

// TAM EKRAN (yalnız Android): saat çubuğu ve ekrandaki geri/ana ekran tuşları oyun sırasında gizli; kenardan kaydırınca görünür, sonra yine gizlenir.
// Tuşların gizlenmesi "ExpoNavigationBar" modülü olan pakette çalışır (paket 9 ve sonrası); eski pakette bu satır hiçbir şey yapmaz.
let NB;
function tusModul() { if (NB !== undefined) return NB; try { NB = require('expo-modules-core').requireOptionalNativeModule('ExpoNavigationBar') || null; } catch { NB = null; } return NB; }
export const tusGizli = () => !!(tusModul() && tusModul().setHidden);   // bu pakette tuşlar gizleniyor mu
export function tamEkran() {
  try { StatusBar.setHidden(true); } catch { /* önemsiz */ }
  try { const m = tusModul(); if (m && m.setHidden) Promise.resolve(m.setHidden(true)).catch(() => {}); } catch { /* önemsiz */ }
}
