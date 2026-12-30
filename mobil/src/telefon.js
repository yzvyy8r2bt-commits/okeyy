// İlk alışveriş fırsatı aynı telefonda yeni hesap açılarak tekrar tekrar alınmasın diye telefonun ne bildiği.
// Android: telefonun bu oyuna özel numarası (oyun silinse, verileri temizlense de değişmez). Sunucu numarayı saklamaz, geri çözülemeyen özetini satın alma kaydına yazar.
// iPhone (ve numarasını vermeyen Android): hiçbir kimlik gönderilmez; telefonda yalnız "bu telefonda kullanıldı" işareti durur.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ISARET = 'okey101.ilkalim';
const ORTAK = '9774d56d682e549c';   // bazı eski telefonlarda herkese aynı verilen numara: kimlik sayılmaz
export function androidNo() {
  if (Platform.OS !== 'android') return null;
  try {
    const RN = require('react-native'), m = RN.TurboModuleRegistry && RN.TurboModuleRegistry.get('PlatformConstants');
    const no = m && m.getAndroidID ? String(m.getAndroidID() || '').toLowerCase() : '';
    return /^[0-9a-f]{8,32}$/.test(no) && no !== ORTAK ? no : null;
  } catch (e) { return null; }
}
// 'a:<numara>' · 'kullanildi' (bu telefonda fırsat kullanılmış) · null (bilinmiyor: yalnız hesaba bakılır)
export async function telefonBilgisi() {
  const no = androidNo(); if (no) return 'a:' + no;
  try { return (await AsyncStorage.getItem(ISARET)) ? 'kullanildi' : null; } catch (e) { return null; }
}
export const ilkAlimIsaretle = () => AsyncStorage.setItem(ISARET, '1').catch(() => {});
