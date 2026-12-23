#!/bin/bash
# 003 denemeleri: ./dene.sh <db>
export PGHOST=/tmp PGPORT=5544 PGUSER=postgres; D=$1; Q="psql -At -q -d $D"
A=11111111-1111-1111-1111-111111111111; B=22222222-2222-2222-2222-222222222222; C=33333333-3333-3333-3333-333333333333
$Q -c "truncate auth.users cascade" -c "truncate satin_alimlar, bot_oyuncu, masalar cascade" >/dev/null 2>&1
$Q <<S
insert into auth.users(id) values ('$A'),('$B'),('$C');
insert into oyuncular(id,ad,cip,yonetici) values ('$A','ali',1000,true),('$B','veli',1000,false),('$C','deli',1000,false);
insert into arkadaslar(kimden,kime,durum) values ('$A','$B','kabul');
insert into bot_oyuncu(ad,cip) values ('taskiran',5000);
S
ok() { if [ "$2" = "$3" ]; then echo "  ✓ $1"; else echo "  HATA $1: beklenen [$3] gelen [$2]"; fi; }
if [ "$D" = yeni ]; then
 echo "satın alma"
 S() { $Q -c "select satin_al_isle('$1','ios','$2',$3,'$4','P',$5,$6,$7,$8)"; }
 ok "çip eklendi" "$(S m1 cip_250bin 250000 tel1 "'$A'" true null null | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d["ok"],d["bakiye"])')" "True 251000"
 ok "aynı makbuz ikinci kez çip vermez" "$(S m1 cip_250bin 250000 tel1 "'$A'" true null null | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d["ok"],d.get("tekrar"),d["bakiye"])')" "True True 251000"
 ok "başka telefon kullanamaz" "$(S m1 cip_250bin 250000 tel2 "'$B'" true null null | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d["ok"])')" "False"
 S m2 isim_karti 0 tel1 "'$A'" true null null >/dev/null; S m3 kahvehane_3 0 tel1 "'$A'" true null null >/dev/null
 ok "isim kartı ve kahvehane hakkı" "$($Q -c "select isim_hakki, kahvehane_hakki from oyuncular where id='$A'")" "2|4"
 S m4 cip_50bin 50000 tel1 "'$A'" true "'$B'" null >/dev/null
 ok "arkadaşa hediye bekleyen hediyeye yazılır" "$($Q -c "select o.cip, h.miktar, h.tur, h.toplandi is null from oyuncular o, cip_hediyeleri h where o.id='$B' and h.kime='$B'")" "1000|50000|satin|t"
 S m5 cip_50bin 50000 tel1 "'$A'" true "'$C'" null >/dev/null
 ok "arkadaş olmayana doğrudan" "$($Q -c "select cip from oyuncular where id='$C'")" "51000"
 S m6 cip_50bin 50000 tel1 "'$A'" true null "'taskiran'" >/dev/null
 ok "bota hediye (5. madde değişmedi)" "$($Q -c "select cip from bot_oyuncu where ad='taskiran'")" "55000"
 S m7 cip_50bin 50000 tel1 "'$A'" true "'99999999-9999-9999-9999-999999999999'" null >/dev/null
 ok "olmayan alıcı: alana eklenir" "$($Q -c "select cip from oyuncular where id='$A'")" "301000"
 $Q -c "alter table oyuncular add constraint dene check (cip < 400000)" ; S m8 cip_500bin 500000 tel1 "'$A'" true null null >/dev/null 2>&1; $Q -c "alter table oyuncular drop constraint dene"
 ok "çip eklenemezse makbuz da kaydedilmez" "$($Q -c "select count(*) from satin_alimlar where id='m8'")" "0"
 ok "yeniden denenince çip gelir" "$(S m8 cip_500bin 500000 tel1 "'$A'" true null null | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d["ok"],d["bakiye"])')" "True 801000"
fi
echo "fotoğraf"
F() { $Q -c "set test.uid='$A'; select foto_kaydet('$1')->>'ok'" | tail -1; }
ok "kendi resmi" "$(F "https://auldmowasprpkdlbnhnj.supabase.co/storage/v1/object/public/profil/$A/foto.jpg?v=1766500000000")" "true"
ok "başka site" "$(F "https://kotu.site/storage/v1/object/public/profil/$A/foto.jpg")" "false"
ok "başkasının resmi" "$(F "https://auldmowasprpkdlbnhnj.supabase.co/storage/v1/object/public/profil/$B/foto.jpg")" "false"
echo "şikâyet"
$Q -c "set test.uid='$B'; select oyuncu_bildir('$C','Küfür / hakaret','a | b')" >/dev/null
ok "yönetici görür" "$($Q -c "set test.uid='$A'; select count(*) from json_array_elements(geri_bildirimler()) x where x->>'tur'='sikayet' and x->>'metin' like '%deli%Küfür%'" | tail -1)" "1"
ok "yönetici olmayan göremez" "$($Q -c "set test.uid='$B'; select geri_bildirimler() is null" | tail -1)" "t"
$Q -c "set test.uid='$A'; select geri_bildirim_isaretle((select (x->>'id')::bigint from json_array_elements(geri_bildirimler()) x where x->>'tur'='sikayet' limit 1),'okundu')" >/dev/null
ok "okundu işaretlenir" "$($Q -c "select durum from bildirimler")" "okundu"
echo "özel masa"
$Q -c "insert into masalar(id,salon,bahis,ayar,ozel,kod,koltuk) values (1,7,0,'{}',true,'ABCDE',array['$A',null,null,null]::uuid[]),(2,1,5000,'{}',false,null,array[null,null,null,null]::uuid[]) on conflict do nothing"
G() { $Q -c "set role authenticated; set test.uid='$1'; select string_agg(id::text, ',' order by id) from masalar" | tail -1; }
ok "oturan görür" "$(G $A)" "1,2"; ok "oturmayan görmez" "$(G $B)" "2"
echo "yetki"
ok "girişsiz çağrı kapalı" "$($Q -c "set role anon; select fotolar(array[]::uuid[])" 2>&1 | grep -c 'permission denied')" "1"
ok "oyuncu satın alma işlemini çağıramaz" "$($Q -c "set role authenticated; select satin_al_isle('x','ios','cip_50bin',50000,'t','P',null,false,null,null)" 2>&1 | grep -c 'permission denied')" "1"
