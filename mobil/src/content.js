// Web sürümündeki Kurallar ve Nasıl Oynanır metinleri (aynen)
export const HOWTO = [
 "Amaç: Taşlarını per (aynı renk sıralı ya da farklı renk aynı sayı) ve çift yapıp elini açmak, sonra elindeki taşları bitirmek. Puanı en düşük olan kazanır.",
 "Sıran gelince: Desteden ya da solundaki oyuncunun attığı taşı ıstakana sürükle, sonra bir taşı sağ alttaki AT kutusuna sürükle.",
 "El açmak: Perlerini ıstakada yan yana diz, Seri Aç de (101 puan ve üstü) ya da 5 çift dizip Çift Aç de. Katlamalıda masadaki limiti geçmelisin.",
 "İşlemek: Elini açtıktan sonra taşı masadaki perin ucuna sürükle.",
 "Okey: Göstergenin bir üstü okeydir, her taşın yerine geçer. Okeye basılı tutunca ters döner.",
 "Dikkat: Masadaki bir pere işlenebilecek taşı atarsan (işlek) 101 ceza yersin."
];
export const RULES = [
 {
  "t": "Taşlar",
  "i": [
   "1-13 arası 4 renk, ikişer takım ve 2 sahte okey: 106 taş.",
   "Gösterge açılır, bir üstü Okey olur (13 ise 1). Gerçek okey her taşın yerine geçer. Sahte okey, üzerinde sayı yerine renkli halkalar olan taştır; okey taşının kendi sayısı ve rengi yerine geçer, joker değildir. Gerçek okey ise sıradan taş gibi görünür; basılı tutunca hafifçe kalkıp ters döner (beyaz yüz), 0,6 saniye tutarsan ters kalır.",
   "Başlayana 22, diğerlerine 21 taş verilir. Başlayan çekmeden taş atar."
  ]
 },
 {
  "t": "El açma",
  "i": [
   "Seri: en az 3 taşlı perlerle (aynı renk ardışık ya da farklı renkte aynı sayı) en az 101 puan. 1 taşı yalnızca başta (1-2-3) kullanılır ve 1 puandır; 12-13-1 per olmaz.",
   "Elinden indirdiğin 6 ve üzeri taşlı seri masada ikiye bölünür: siyah 1-2-3-4-5-6, masada 1-2-3 ve 4-5-6 olur (11 ve üzeri taş üçe bölünür). Puanın değişmez. Masadaki seri taş işlenerek uzarsa bölünmez.",
   "Çift: en az 5 çift. Çift açan hem çift hem seri perlere işleyebilir; ama bir turda bir perin her ucuna (sağ ve sol) en fazla 2 taş işleyebilir, okey çalabilir.",
   "Katlamalı modda masadaki en yüksek açılışı geçmek gerekir (seri puanı ya da çift sayısı). Eşli oyunda eşinin açılışı sayılmaz, yalnız rakiplerin açılışını geçmen yeterlidir. Elini açtığın turda, taş atmadan sonradan indirdiğin per ve çiftler de açılışına eklenir ve limit buna göre yükselir. O turda okey ya da gösterge çaldıktan sonra indirdiklerin eklenmez.",
   "Istakada yan yana (boşluksuz) duran taşlar bir per sayılır. Yardımlı oyunda işlek taşın altında mor ünlem olur: onu atarsan 101 ceza yersin.",
   "Bir perin son taşını sağ üst köşesinden tutup çekersen perin bütün taşları birlikte taşınır."
  ]
 },
 {
  "t": "İşleme ve okey çalma",
  "i": [
   "Elini açtıysan yerdeki perlere taş işleyebilirsin: taşı perin ucuna sürükle. Yardımlı oyunda Taşları İşle düğmesi, işlenebilen bütün taşları işler ve alınabilen okeyi alır.",
   "Yandan aldığın taşı mutlaka kullanmalısın: elin kapalıysa onunla el açarsın, açıksa pere işler ya da yeni per (çift açtıysan çift) indirirsin. Kullanamayacağını anlarsan taşı Yan kutusuna geri sürükle: ceza yok, ama o turda desteden çekersin.",
   "Yandan aldığın taşla açmaya başlayıp limiti tamamlayamazsan taş geri gider ve +101 ceza yersin. Istakada hiç per ya da çift dizili değilken Seri Aç'a ya da Çift Aç'a basmak da yanlış el açmadır: +101.",
   "Yandan aldığın taşı, aynı turda yerden aldığın okeyle birlikte per ya da çift yapamazsın. Okeyi önceki bir turda aldıysan yapabilirsin.",
   "Masada hem seri hem çift açan varsa, seri açan oyuncu da elindeki çiftleri Çift Aç düğmesiyle indirebilir. Her taş cezası olan masada, yandan aldığı taşla çift indirirse taşı atana ×10 ceza yazılır (çift açan çift indirirse ×20).",
   "Her taş cezası olan masada: elini açtıktan sonra yandan aldığın taşla yeni per ya da çift indirirsen o taşı atan oyuncu taş sayısı ×10 ceza yer (çift açtıysan ve çift indirirsen ×20). Yandan aldığın taşı elindeki taşla bağlayıp (örneğin yerde kırmızı 3-4-5, elinde 6, yandan 7) pere işlersen de ceza yazılır; çift açan bunu yaparsa ×10, çift indirirse ×20 yazılır. Taşı göstergeyle çift yaparsan ceza yazılmaz.",
   "Yandan açtırma cezası olan masada: yandan aldığın taşla el açarsan o taşı atan oyuncu, taş sayısı ×10 (çift açtıysan ×20) ceza yer. Her taş cezası olan masada bu ceza da her zaman vardır. Taşı göstergeyle çift yaparak açarsan ceza yazılmaz.",
   "Yandan aldığın taşı kullandığın turda, elinde o taşın aynısı varsa onu sağına atamazsın (örneğin yandan sarı 7 alıp açtıysan elindeki diğer sarı 7'yi o tur atamazsın).",
   "Yan oyuncu işlek taş atıp 101 ceza yediyse ve o taşı yandan alan oyuncu onunla elini açarsa, yeni per indirirse ya da çift açarsa: atanın 101 cezası durur, üstüne yandan açtırma cezası da yazılır (seri ×10, çift ×20). Taşı sadece masadaki pere işlerse ya da hiç kullanmazsa atanın 101 cezası olduğu gibi kalır (silinmez).",
   "Okey çaldırma cezası olan masada: bir oyuncunun perde bıraktığı okeyi çalarsan ona 101 ceza yazılır. Kendi okeyini ya da eşinin okeyini alırsan ceza yoktur.",
   "Perdeki okeyi almak için yerine tam olarak temsil ettiği taşı koymalısın; okey ıstakana gelir. Çiftteki okey de, çiftin eşi olan taşla alınabilir (eşin değilse okeyi bırakana 101 ceza).",
   "Aynı sayı perinde (küt) 1 okey varsa okeyin rengi belli değildir: örneğin siyah 13, mavi 13 ve okey perinde okeyi almak için sarı 13 ve kırmızı 13 birlikte konmalı. Tek taş konursa okey alınmaz, taş sadece pere işlenir. 4'lü kütte (rengi belli) tek taş yeter.",
   "1 taş ve 2 okeyle per indirirken taşın yeri perin türünü belirler. Taş en soldaysa yukarı doğru seri olur (siyah 10, okey, okey = siyah 10-11-12): okeyleri siyah 11 ve siyah 12 alır. Taş ortada ya da sağdaysa küt olur (10'lu): ilk konan farklı renk 10 bir okeyi alır, kalan okey için kalan iki renk birlikte konmalı.",
   "Masadaki bir okeyin (seri ya da çift) yerini tutan taşı atmak işlek sayılır: atan 101 ceza yer."
  ]
 },
 {
  "t": "Ceza ve puan",
  "i": [
   "Yanlışa taş atma: attığın taş masadaki bir pere işleniyorsa +101 ceza.",
   "El sonunda eli açmamış oyuncuya 202. Eli açan, kalan taşlarının toplamını yazar; elinde kalan okey 101 sayılır (okeyin yüz değeri eklenmez).",
   "Bitiren −101 alır. Kafa (kimse el açmamışken eli açıp aynı turda son taşı atarak bitirmek) ×2, okey atarak bitme ×2, ikisi birlikte (okey kafa) ×4 çarpan uygular. Başkası açtıktan sonra aynı turda açıp bitirmek normal bitiştir. Çift açıp bitiren −202 alır, rakiplerin kalan puanı ×2 olur. Eli bitirmeden okey atmak 101 cezadır. Bu çarpanlar rakiplerin kalan puanına da uygulanır (açamayanın 202'si dahil).",
   "Dört oyuncu da çift açarsa kimse bitemez (çift açan seriye işlemeden bitemez): el deste bitene kadar oynanır, sonra herkesin elinde kalan puan yazılır; en az puanı kalan kazançlı çıkar.",
   "Deste biterse el berabere biter: açan kalan taşını (çift açan 2 katını), açamayan 202 yazar."
  ]
 },
 {
  "t": "Oyun modları",
  "i": [
   "Rekorlu, Okey çaldırma cezası, Her taş cezası, Yandan açtırma cezası, Gösterge ve Yardımsız seçenekleri masa açılırken seçilir. Kapalı olan kural o masada uygulanmaz.",
   "Her masanın kuralları salonda masanın üstünde yazar: ✓ açık, ✕ kapalı. Oyun sırasında Ayarlar düğmesinden de bakabilirsin. Masa Filtrele ile yalnız istediğin kurallardaki masaları görürsün.",
   "Her taş cezası açıksa yandan açtırma cezası da kendiliğinden açıktır."
  ]
 },
 {
  "t": "El açma ve bitirme",
  "i": [
   "Rekor ödülü: 151–160 puanla seri ya da 7 çiftle açan −101, 161 ve üzeri puanla ya da 8 ve üzeri çiftle açan −202 kazanır. Seri ve çift için ödül ayrıdır. Daha yüksek açan olursa ödül ona geçer, öncekinin ödülü silinir.",
   "Elindeki bütün taşları (bitiş taşı hariç) tek seferde perlere dizip açabiliyorsan, sayın 101'i tutmasa bile (katlamalıda rakibin sayısını geçmese bile) eli açıp o son taşı atarak bitirebilirsin. Yere işleme yapılmaz. Bu normal bitiş sayılır (kimse açmamışsa kafa).",
   "Eli açarken tüm taşlarını indiremezsin: elinde en az bir taş kalmalı. Eli son taşını sağına atarak bitirirsin. Kimse açmadan aynı turda açıp bitirmek kafadır.",
   "Limit tutmasa da perlerini indirebilirsin: aynı turda, taş atmadan indirdiğin perler (ya da çiftler) toplanır, toplam limite ulaşınca elin açılmış olur. Tamamlamadan taş atarsan indirdiklerin geri gelir ve +101 yanlış açma cezası yazılır. Geri Topla ile indirdiklerini geri alıp düzeltebilirsin; yine açamadan taş atarsan ceza aynıdır.",
   "El açtığın turda Geri Topla düğmesiyle indirdiklerini geri alabilirsin. Düzeltip yeniden açabilirsen ceza yok; açamazsan ya da açmadan taş atarsan +101 yanlış el açma cezası yazılır.",
   "Elin daha önceki bir turda açıksa, bu turda işlediğin, indirdiğin ya da okey/gösterge almak için koyduğun taşları taş atmadan önce Geri Topla ile ıstakana geri alabilirsin. Bunun cezası yoktur; taşı attıktan sonra geri alınamaz.",
   "Çift açan oyuncu eli bitirememişse kalan taşının 2 katı yazılır. Rakip okeyle ya da çiftle bitirirse bu 4 kata, seri açanın cezası 2 kata çıkar. Rakip bitirdiğinde çift açanın elinde 100'ü geçen sayı kalmışsa ayrıca +101 ceza yazılır."
  ]
 },
 {
  "t": "Eşli oyun",
  "i": [
   "Eşli masada karşılıklı oturan iki oyuncu bir takımdır.",
   "Eşinin perde bıraktığı okeyi çalarsan eşine ceza yazılmaz.",
   "Eşin eli bitirince senin o elki puanın 0 yazılır, o elde yediğin cezalar da silinir; rekor gibi ödüllerin kalır. Rakiplere olağan puanlar yazılır.",
   "Oyun sonunda iki oyuncunun toplamı takım puanıdır; düşük olan takım kazanır. El sayısı masa açılırken seçilir; salon büyüdükçe daha uzun oyunlar açılabilir (Tek oyunda da)."
  ]
 },
 {
  "t": "Gösterge",
  "i": [
   "Gösterge açık masada, ortadaki göstergenin eşi elinde olan oyuncu elin başında, ilk taşını çekmeden önce o taşa basılı tutarak (başlayan oyuncu ilk taşını attıktan sonra da, çekmeden önce söyleyebilir) \"Gösterge bende\" der. Herkese bildirim gider.",
   "Söylenen gösterge yalnızca çiftte joker gibidir: her taşla çift olur. Seri perde sıradan taş olarak kullanılır.",
   "Seri açtıysan ve masada çift açan varsa, çift indirirken göstergeyi kullanabilirsin.",
   "Yandan aldığın taşı göstergeyle çift yapabilirsin: onunla çift açabilir, çift indirebilirsin. Ama göstergeyle birleştirdiğin taş için rakibine ceza yazılmaz. Ceza yazdırmak için taşın eşini ya da okeyi kullanmalısın.",
   "Masada gösterge + X çifti varsa, eli açık olan ve X’i olan oyuncu X’i koyup göstergeyi alır ve başka taşla yeniden çift indirebilir. Göstergeyi almanın cezası yoktur; ama çiftten alınan gösterge ile seri açılamaz. O X taşını atmak işlek sayılır (101).",
   "El sonunda elde kalan gösterge kendi sayısı kadar yazılır; atılan gösterge sıradan taşa döner."
  ]
 },
 {
  "t": "Yardımsız mod",
  "i": [
   "Masa açılırken seçilir, Katlamasız ve Katlamalı ile birlikte oynanır. Dizme düğmeleri ve Taşları İşle yoktur, işlek taşlar işaretlenmez. Perleri kendin dizer, işleyeceğin taşı kendin bulursun."
  ]
 },
 {
  "t": "Tur süresi",
  "i": [
   "Her turda 45 saniyen var; süre ıstakanın üstünde görünür. Son 10 saniyede kırmızıya döner, 10 ve 5 kala ses gelir, son saniyelerde telefon titrer.",
   "El açtığında, taş işlediğinde, per ya da çift indirdiğinde veya okey/gösterge aldığında süre baştan başlar. Bu hak her turda yalnızca bir kezdir: aynı turda sonraki işlemlerde süre yenilenmez.",
   "Süre dolarsa senin yerine desteden taş çekilir ve elindeki en küçük taş atılır; işlek taş ve okey atılmaz (başka taş yoksa atılır). Çevrimiçi oyunda menü, yazboz ya da sohbet açıkken de süre işler.",
   "Süren üst üste 2 kez dolarsa sonraki sıran 10 saniye, 3 kez dolarsa 5 saniye olur. 4. kez de dolarsa masadan kaldırılırsın: yerine bilgisayar oynar, ortaya koyduğun çip geri gelmez. Bir turu kendin oynayınca süren yeniden 45 saniye olur.",
   "Oyunu kapatan ya da interneti kesilen oyuncunun süresi bir kez dolduysa, sonraki sırası 45 değil 30 saniyedir. Geri dönerse süresi 45 saniyeye tamamlanır."
  ]
 },
 {
  "t": "Kontroller",
  "i": [
   "Taşa dokun: seç. Sürükle: yerleştir; taşı atmak için sağ alttaki AT kutusuna, işlemek için pere bırak.",
   "Seri Diz ve Çift Diz, ıstakayı en iyi dizilimle düzenler."
  ]
 },
 {
  "t": "Masalar ve oyuncular",
  "i": [
   "Masada boş koltuk kalırsa oyun beklemeden başlasın diye boş yerlere bilgisayar oyuncuları oturabilir.",
   "Bilgisayar oyuncularının da kendi çipi vardır ve liderlik sıralamasında yer alırlar."
  ]
 }
];

// açılışta (giriş beklemesinde) gösterilen ipuçları
export const TIPS = [
  'Gösterge elindeyse ilk taşını çekmeden göstergeye basılı tut, "Gösterge bende" de. Böylece gösterge çift indirirken her taşla eş olur!',
  'Rekorlu oyunlarda 151 ve üzeri seri ya da 7 çiftle açarsan rekor ödülü kazanırsın: −101. 161+ ya da 8+ çiftte −202!',
  'Yandan aldığın taşı göstergeyle çift yapıp açabilirsin, ama o taş için rakibine ceza yazılmaz. Ceza yazdırmak istiyorsan taşın eşini ya da okeyi kullan!',
  'Okey çaldırma cezası olan masada, perdeki okeyini başkası alırsa sana 101 ceza yazılır. Okeyli per indirirken iki kez düşün!',
  'Her taş cezası olan masada, elini açmış biri senin attığın taşı yandan alıp yeni per ya da çift indirirse sana taş sayısı ×10 ceza yazılır (çift açmış oyuncu çift indirirse ×20).',
  'Yandan açtırma cezası olan masada, attığın taşı alan oyuncu onunla elini açarsa sana taş sayısı ×10 ceza yazılır (çift açarsa ×20).',
  'Cezalı modların hepsini oynamak zorunda değilsin: masa kurarken istemediğin cezaları kapatabilir, masa ararken Masa Filtrele ya da Ayarlar\'daki Hemen Oyna Ayarları ile sadece istediğin kurallardaki masaları bulabilirsin.',
];
