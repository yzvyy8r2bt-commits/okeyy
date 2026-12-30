// Telefonun kimliği: ilk alışveriş fırsatı aynı telefonda yeni hesap açılarak tekrar tekrar alınmasın diye.
// Android: telefonun bu oyuna özel numarası (oyun silinse, verileri temizlense de değişmez). iPhone: ilk seferde üretilip telefonda saklanan rastgele kod.
// Sunucu kimliğin kendisini saklamaz, yalnız geri çözülemeyen özetini satın alma kaydına yazar.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TKEY = 'okey101.telefon';
const BOZUK = '9774d56d682e549c';   // bazı eski telefonlarda herkese aynı verilen numara: kimlik sayılmaz
export function androidNo() {
  if (Platform.OS !== 'android') return null;
  try {
    const RN = require('react-native'), m = RN.TurboModuleRegistry && RN.TurboModuleRegistry.get('PlatformConstants');
    const no = m && m.getAndroidID ? String(m.getAndroidID() || '') : '';
    return /^[0-9a-f]{8,32}$/i.test(no) && no.toLowerCase() !== BOZUK ? no.toLowerCase() : null;
  } catch (e) { return null; }
}
const rastgele = () => { let s = Date.now().toString(36); while (s.length < 32) s += Math.floor(Math.random() * 0x7fffffff).toString(36); return s.slice(0, 32); };
let soz = null;
export function telefonKimligi() {
  if (!soz) soz = (async () => {
    const a = androidNo(); if (a) return 'a:' + a;
    try {
      let k = await AsyncStorage.getItem(TKEY);
      if (!k || !/^[a-z0-9]{16,64}$/.test(k)) { k = rastgele(); await AsyncStorage.setItem(TKEY, k); }
      return 'r:' + k;
    } catch (e) { return null; }
  })().then(k => { if (!k) soz = null; return k; });   // okunamadıysa bir dahakine yeniden denenir
  return soz;
}
