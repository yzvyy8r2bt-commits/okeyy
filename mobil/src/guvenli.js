// Ekranın güvenli kenar payları (çentik, gezinme tuşları). Bütün ekranlar payı buradan alır.
// Android 10 ve öncesinde sistem, tam ekranda GİZLENEN gezinme tuşlarının ve saat çubuğunun payını vermeye devam ediyor:
// sağda (ya da altta) boş bir şerit kalıyordu. Tuşlar gizliyse bu pay sayılmaz; kameranın çentik payı (40'tan küçük) korunur.
import { useMemo } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets as ham } from 'react-native-safe-area-context';
import { tusGizli } from './ekran';
const TUS = 40;   // gezinme tuşlarının payı 42-48; kamera çentiği bundan küçük
export function payDuzelt(i) {
  const sol = i.left || 0, sag = i.right || 0;
  // iki yan birden büyükse hangisinin tuş, hangisinin çentik olduğu bilinmez: dokunma
  const iki = sol >= TUS && sag >= TUS;
  return { top: 0, bottom: (i.bottom || 0) >= TUS ? 0 : i.bottom || 0, left: !iki && sol >= TUS ? 0 : sol, right: !iki && sag >= TUS ? 0 : sag };
}
export function useSafeAreaInsets() {
  const i = ham();
  return useMemo(() => (Platform.OS === 'android' && Platform.Version < 30 && tusGizli() ? payDuzelt(i) : i), [i.top, i.bottom, i.left, i.right]);
}
