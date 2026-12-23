#!/bin/bash
# 004 denemeleri: ./dene4.sh <db>
export PGHOST=/tmp PGPORT=5544 PGUSER=postgres; D=${1:-yeni}; Q="psql -At -q -d $D"
A=11111111-1111-1111-1111-111111111111; B=22222222-2222-2222-2222-222222222222; C=33333333-3333-3333-3333-333333333333
$Q -c "truncate auth.users cascade" -c "truncate satin_alimlar, bot_oyuncu, masalar, geri_bildirim, haberler cascade" >/dev/null 2>&1
$Q <<S
insert into auth.users(id) values ('$A'),('$B'),('$C');
insert into oyuncular(id,ad,cip,yonetici,isim_hakki) values ('$A','ali',10000,true,5),('$B','veli',3000000,false,5),('$C','deli',1000,false,5);
insert into arkadaslar(kimden,kime,durum) values ('$A','$B','kabul');
insert into bot_oyuncu(ad,cip,lv) values ('taskiran',50000,9),('okeybaba',50000,9);
S
T=0; H=0; ok() { T=$((T+1)); if [ "$2" = "$3" ]; then echo "  ✓ $1"; else H=$((H+1)); echo "  HATA $1: beklenen [$3] gelen [$2]"; fi; }
echo "küfür"
U() { $Q -c "set role authenticated; set test.uid='$1'; $2" 2>&1 | tail -1; }
U $A "select mesaj_gonder('$B','selam amk nasılsın')" >/dev/null
ok "mesajda yıldızlanır" "$($Q -c "select metin from mesajlar order by id desc limit 1")" "selam *** nasılsın"
ok "küfürlü isim alınamaz" "$(U $A "select isim_degistir('0rospu_cocugu')->>'msg'")" "Bu isim kullanılamaz, başka bir isim seç."
ok "küfürlü isim alınamaz 2" "$(U $A "select isim_degistir('s1kt1r_git')->>'msg'")" "Bu isim kullanılamaz, başka bir isim seç."
ok "normal isim alınır, hak düşer" "$(U $A "select isim_degistir('Kaptan 34')")" '{"ok" : true, "ad" : "Kaptan 34", "hak" : 4}'
echo "oyun sonu"
$Q -c "insert into masalar(id,salon,bahis,ayar,durum,koltuk,isim) values (10,1,1000,'{}','oynaniyor',array['$A','$C',null,null]::uuid[],array['ali','deli','taskiran','okeybaba']) on conflict do nothing"
BIT="select oyun_bitir(10,'{\"toplam\":[1,2,3,4],\"odeme\":[3600,0,0,0],\"ucret\":400}','[{\"id\":\"$A\",\"cip\":3600,\"xp\":50,\"oyun\":1,\"galibiyet\":1,\"kazandi\":true,\"artis\":{\"games\":1,\"wins\":1},\"diger\":[\"$C\"]},{\"id\":\"$C\",\"cip\":0,\"xp\":20,\"oyun\":1,\"galibiyet\":0,\"kazandi\":false,\"artis\":{\"games\":1},\"diger\":[\"$A\"]}]','[{\"ad\":\"taskiran\",\"fark\":-1000,\"kazandi\":false},{\"ad\":\"okeybaba\",\"fark\":-1000,\"kazandi\":false}]')"
for i in 1 2 3 4 5 6; do $Q -c "$BIT" >/dev/null 2>/tmp/bit$i.txt & done; wait
ok "6 eşzamanlı çağrıda bir kez ödenir" "$($Q -c "select cip>=13600 and cip<20000, xp>=50, oyun, galibiyet from oyuncular where id='$A'")" "t|t|1|1"
ok "kaybeden" "$($Q -c "select oyun, galibiyet, xp>=20 from oyuncular where id='$C'")" "1|0|t"
ok "botlar" "$($Q -c "select string_agg(ad||':'||cip||':'||oyun, ',' order by ad) from bot_oyuncu")" "okeybaba:49000:1,taskiran:49000:1"
ok "masa bitti, sonuç yazıldı" "$($Q -c "select durum, sonuc->'odeme'->>0, son_tarih is null from masalar where id=10")" "bitti|3600|t"
ok "görev sayacı" "$($Q -c "select string_agg(anahtar||'='||deger, ',' order by anahtar) from gorev_sayac where oyuncu='$A' and anahtar in ('games','wins','streak')")" "games=1,streak=1,wins=1"
cat /tmp/bit*.txt | sort | uniq -c
$Q -c "insert into masalar(id,salon,bahis,ayar,durum,koltuk,isim) values (11,1,1000,'{}','oynaniyor',array['$A',null,null,null]::uuid[],array['ali','x','y','z'])"
$Q -c "delete from auth.users where id='$C'"; $Q -c "select oyun_bitir(11,'{}','[{\"id\":\"$C\",\"cip\":5,\"xp\":5,\"oyun\":1},{\"id\":\"$A\",\"cip\":7,\"xp\":0,\"oyun\":1,\"kazandi\":null}]','[]')" >/dev/null
ok "hesabını silen oyuncu ödemeyi bozmaz" "$($Q -c "select oyun from oyuncular where id='$A'")" "2"
echo "seviye"
C0=$($Q -c "select cip from oyuncular where id='$B'")
$Q -c "update oyuncular set xp = xp + 100 where id='$B'"; ok "2. seviye +2.000" "$($Q -c "select cip-$C0, seviye_odul from oyuncular where id='$B'")" "2000|2"
$Q -c "update oyuncular set xp = xp + 500 where id='$B'"; ok "3 ve 4. seviye birlikte +7.000" "$($Q -c "select cip-$C0, seviye_odul from oyuncular where id='$B'")" "9000|4"
$Q -c "update oyuncular set xp = xp + 1 where id='$B'"; ok "atlama yoksa ödül yok" "$($Q -c "select cip-$C0, seviye_odul from oyuncular where id='$B'")" "9000|4"
ok "haber okunur" "$(U $B "select haberlerim()")" '[{"tur" : "seviye", "deger" : 2, "cip" : 2000}, {"tur" : "seviye", "deger" : 4, "cip" : 7000}]'
ok "ikinci okumada boş" "$(U $B "select haberlerim()")" '[]'
ok "başkasının haberini göremez" "$(U $B "select count(*) from haberler" | grep -c 'permission denied')" "1"
echo "hesap koruma"
C0=$($Q -c "select cip from oyuncular where id='$B'")
ok "ilk bağlamada 10.000" "$($Q -c "select koruma_odulu('$B')")" "10000"; ok "ikinci kez yok" "$($Q -c "select koruma_odulu('$B')")" "0"; ok "çip" "$($Q -c "select cip-$C0 from oyuncular where id='$B'")" "10000"
echo "hediye"
HT() { $Q -c "select hediye_tak('$1',$2,$3,'$4',$5,$6)->>'$7'"; }
ok "çipi yetmeyen gönderemez" "$(HT $A "'$B'" null 'Lüks Yat' 1000000 true msg)" "Bu hediye için yeterli çipin yok."
ok "günlük" "$(HT $B "'$A'" null 'Taç' 25000 false ok)" "true"
ok "ucuz günlük reddedilir" "$(HT $B "'$A'" null 'Papyon' 8000 false msg)" "Oyuncunun üzerindeki hediyeden daha pahalı bir hediye seçmelisin."
ok "pahalı günlük geçer" "$(HT $B "'$A'" null 'Kupa' 50000 false ok)" "true"
ok "kalıcı" "$(HT $B "'$A'" null 'Damatlık' 1000000 true ok)" "true"
ok "kalıcının üstüne günlük olmaz" "$(HT $B "'$A'" null 'Kupa' 50000 false msg)" "Bu oyuncunun üzerinde kalıcı hediye var. Sadece Kalıcı bölümünden hediye gönderebilirsin."
ok "kalıcının yerine yeni kalıcı" "$(HT $B "'$A'" null 'Lüks Yat' 1000000 true ok)" "true"
ok "bota kalıcı" "$(HT $B null "'taskiran'" 'Taç' 25000 false ok)" "true"
ok "kahvehane botuna olmaz" "$(HT $B null "'Bot1'" 'Taç' 25000 false msg)" "Bu oyuncuya bu hediye gönderilemez."
ok "kendine" "$(HT $B "'$B'" null 'Tespih' 12000 false ok)" "true"
ok "çip toplamı doğru" "$($Q -c "select $C0 + 10000 - 25000 - 50000 - 2000000 - 25000 - 12000 - cip from oyuncular where id='$B'")" "0"
ok "oyun başında okunur" "$($Q -c "select masa_hediyeleri(array['$A',null,'$B',null]::uuid[], array['ali','taskiran','veli','okeybaba'])")" '{"0": {"p": 1000000, "ad": "Lüks Yat", "tur": "kalici"}, "1": {"p": 25000, "ad": "Taç", "tur": "gun"}, "2": {"p": 12000, "ad": "Tespih", "tur": "gun"}}'
$Q -c "update oyuncular set hediye = jsonb_set(hediye,'{bitis}',to_jsonb(now()-interval '1 minute')) where id='$B'"
ok "süresi geçen görünmez" "$($Q -c "select masa_hediyeleri(array[null,null,'$B',null]::uuid[], array[null,null,'veli',null])")" '{}'
ok "süresi geçenin yerine ucuz gelir" "$(HT $B "'$B'" null 'Papyon' 8000 false ok)" "true"
for i in 1 2 3 4 5 6 7 8; do if [ $((i%2)) = 0 ]; then HT $A "'$B'" null 'Lüks Yat' 1 true ok & else HT $B "'$A'" null 'Lüks Yat' 1 true ok & fi; done 2>&1 | sort | uniq -c | tr -s ' '; wait
echo "iade"
S() { $Q -c "select satin_al_isle('$1','ios','$2',$3,'tel','P','$A',$4,$5,$6)" >/dev/null; }; I() { $Q -c "select iade_isle('$1')->>'$2'"; }; CIP() { $Q -c "select cip from oyuncular where id='$1'"; }
$Q -c "update oyuncular set cip=1000 where id='$A'"
S i1 cip_50bin 50000 true null null; ok "satın alınca" "$(CIP $A)" "51000"; ok "iade" "$(I i1 alinan)" "50000"; ok "çip geri alındı" "$(CIP $A)" "1000"; ok "ikinci iade bildirimi işlenmez" "$(I i1 islendi)" "false"; ok "çip değişmedi" "$(CIP $A)" "1000"
S i2 cip_50bin 50000 true null null; $Q -c "update oyuncular set cip=300 where id='$A'"; ok "harcadıysa sıfırın altına inmez" "$(I i2 alinan)|$(CIP $A)" "300|0"
S i3 isim_karti 0 true null null; H0=$($Q -c "select isim_hakki from oyuncular where id='$A'"); I i3 ok >/dev/null; ok "isim kartı hakkı geri alınır" "$($Q -c "select $H0-isim_hakki from oyuncular where id='$A'")" "1"
S i4 cip_50bin 50000 true "'$B'" null; B0=$(CIP $B); ok "toplanmamış hediye geri çekilir" "$(I i4 hediye)|$($Q -c "select count(*) from cip_hediyeleri where kime='$B' and tur='satin' and toplandi is null")|$(( $(CIP $B)-B0 ))" "true|0|0"
S i5 cip_50bin 50000 false null null; A0=$(CIP $A); ok "hesaba eklenmemiş çip düşülmez" "$(I i5 alinan)|$(( $(CIP $A)-A0 ))" "0|0"
S i6 cip_50bin 50000 true null "'taskiran'"; ok "bota giden çip oyuncudan alınmaz" "$(I i6 alinan)" "0"
ok "bilinmeyen makbuz" "$(I yok kayit)" "false"
ok "yöneticiye not" "$($Q -c "select count(*), min(metin) from geri_bildirim where metin like '%İade%'")" "6|[otomatik] İade: cip_50bin (ios). Mağaza parayı geri verdi, 0 / 50000 çip geri alındı."
ok "oyuncuya haber" "$($Q -c "select string_agg(tur||':'||cip, ',' order by id) from haberler where oyuncu='$A' and tur='iade'")" "iade:50000,iade:300"
echo "temizlik ve yetki"
$Q -c "insert into davetler(kimden,kime,masa,zaman) values ('$A','$B',1,now()-interval '3 days'),('$A','$B',2,now())"; $Q -c "select eski_kayit_temizle()" >/dev/null; ok "eski davet silinir, yenisi kalır" "$($Q -c "select count(*) from davetler")" "1"
for f in "oyun_bitir(1,'{}','[]','[]')" "koruma_odulu('$A')" "iade_isle('x')" "hediye_tak('$A','$B',null,'x',1,true)" "eski_kayit_temizle()" "masa_hediyeleri(array[]::uuid[],array[]::text[])"; do ok "oyuncu çağıramaz: ${f%%(*}" "$(U $A "select $f" | grep -c 'permission denied')" "1"; done
ok "girişsiz haber yok" "$($Q -c "set role anon; select haberlerim()" 2>&1 | grep -c 'permission denied')" "1"
echo "TOPLAM $T, HATA $H"
