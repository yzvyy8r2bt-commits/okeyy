Bu klasör yalnız geliştirici denemeleri içindir, canlı oyuna ve telefonlara gitmez.

- `yeniden.sh ad 003 004`: yerel Postgres'te (port 5544) canlı yapının boş kopyasını kurar.
- `dene3.sh`, `dene4.sh`, `yaris.sh`: veritabanı işlemleri. `uctan.mjs`: "oyun" fonksiyonu. `canlisql.mjs`: canlı sunucu, çökme ve ödeme.
- `iade.mjs`, `satinal.mjs`, `reklam.mjs`: iade, satın alma, reklam izni. `karisma.mjs`: aynı anda birden çok masa.
- `deneme.sh`: uygulamanın web derlemesi. `h.mjs`, `hepsi.mjs`, `yeni.mjs`: ekran denemeleri.
- `eposta.mjs`, `eposta_ekran.mjs`: yeni e-posta bağlama (sunucu adımı ve ekran).
- `bot/`: bir masadaki anı yeniden kurma (`kur.mjs`), eski ve yeni botu aynı dağıtımda karşılaştırma (`yaris4.mjs`, `topla3.py`), yüksek taş sayımı (`sayim.mjs`), kapalı taş denetimi (`hile.mjs`).
- `elsonu.mjs`: el sonu kartları (ilk el, ilerleyen el, eşli, berabere, çift/elden), karta dokununca ayrıntı, geri sayım
- `sonel.mjs`: son elde önce kartlar sonra sonuç, yeni el başlayınca kartlar kapanır · `kalkonay.mjs`: geri sayımda sormadan kalkma (ekran) · `kalkiade.mjs`: geri sayımda kalkanın çipi geri gelir (sunucu, yerel Postgres)
- `../kalk_canli.js`: aynı kural canlı sunucuda, iki geçici hesapla (biterken silinir); "deneme" dalında gecikme.yml ile çalışır
- `dayisoz.mjs`: el başında Dayı'nın "Masadaki cezalar / ödüller" balonu, biri açınca kaybolması
- `sagkutu.mjs`, `sagdegis.mjs`: sıra bendeyken sağdaki oyuncunun küçük kutusu
- `islekbak.mjs`: ıstakada işlek taşı olan bir anın resmi (yalnız altta mor ünlem olmalı, çerçeve olmamalı). `engine.js` kopyası `engine_kopya.cjs` adıyla yanına konur.
- `fotobak.mjs`: profil fotoğrafını büyütme (lobi, masa, profil penceresi; X, boşluk, geri tuşu; süre durmaz). Örnek resimler `/home/claude/denet/foto` içinde.
- `yarisotur.mjs`: aynı anda kalkma ve oturma, çipi yetmeyende masanın devam etmesi · `karmasa.mjs [tur]`: üç oyuncu rastgele aç/otur/kalk, çip ve koltuk sayımı (`ATLA=1`: yavaş sunucu) · `inceleme.mjs [boylar]`: mağaza incelemecisinin ekran yolu
- `kur.sh ad [017]`: canlı yapının boş kopyası + bütün göçler · `ilk_alim_vt.mjs [tohum]`: ilk çip alışverişine 3 kat, veritabanı kuralı (aynı anda alışveriş, iade, hediye, yetki, 6.000 rastgele işlem) · `ilk_alim_uctan.mjs`: telefon + sunucu işlevi + veritabanı baştan sona · `ilk_alim_ekran.mjs`: mağaza penceresi · `ilk_alim_pencere.mjs`: oyundan lobiye dönünce çıkan resimli 3 kat penceresi (yedi ekran boyu ve çıkmaması gereken durumlar)
