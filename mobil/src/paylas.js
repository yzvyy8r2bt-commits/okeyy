// Oyunu ya da masa kodunu arkadaşa gönderme: telefonun kendi paylaşma penceresi açılır (WhatsApp, mesaj…)
import { Share } from 'react-native';

export const SITE = 'https://kahveusulu101.com';   // sayfada App Store ve Google Play düğmeleri var
const yolla = message => Share.share({ message }).catch(() => {});
export const kodPaylas = kod => yolla('Kahve Usulü 101 Okey\'de kahvehaneme gel! Oyunda "Kendi Kahvehanen" > "Koda Katıl" deyip şu kodu yaz: ' + kod + '\n\nOyun sende yoksa buradan indir: ' + SITE);
export const oyunPaylas = ad => yolla('Kahve Usulü 101 Okey oynuyorum, sen de gel! Buradan indir: ' + SITE + '\n\nGirince Arkadaşlar\'a benim adımı yazıp ekle: ' + ad);
