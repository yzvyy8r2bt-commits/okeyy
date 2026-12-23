#!/bin/bash
# aynı anda 24 istek × 40 tur: ödül kaç kez veriliyor
export PGHOST=/tmp PGPORT=5544 PGUSER=postgres; D=$1; A=11111111-1111-1111-1111-111111111111; B=22222222-2222-2222-2222-222222222222
Q="psql -At -q -d $D"
$Q -c "delete from gorev_tanim; insert into gorev_tanim(id,ad,sayac,hedefler,zorluk) values ('t1','deneme','oyun',array[1],1)" 2>/dev/null || $Q -c "\d gorev_tanim"
# 24 bağlantı aynı anda (ortak bir saniyeyi bekleyip birlikte) çağırır
ayni() { T=$(python3 -c "import datetime as d;print((d.datetime.now(d.timezone.utc)+d.timedelta(milliseconds=600)).isoformat())"); for i in $(seq 1 24); do $Q -c "$1" -c "select pg_sleep(greatest(0, extract(epoch from (timestamptz '$T' - clock_timestamp()))))" -c "$2" >/dev/null 2>&1 & done; wait; }
f1=0; f2=0; f3=0
for t in $(seq 1 ${2:-40}); do
 $Q -c "truncate cip_hediyeleri; delete from gorev_asama; delete from gorev_sayac; insert into gorev_sayac values ('$A','oyun',1); update oyuncular set cip=0, xp=0, hediye_gun=null, hediye_seri=0 where id='$A'"
 ayni "set test.uid='$A'" "select cip_gonder('$B')"
 n=$($Q -c "select count(*) from cip_hediyeleri"); [ "$n" -gt 1 ] && f1=$((f1+1))
 ayni "select 1" "select gorev_kontrol('$A')"
 c=$($Q -c "select cip from oyuncular where id='$A'"); [ "$c" -gt 1000 ] && f2=$((f2+1))
 if [ "$D" = yeni ]; then $Q -c "update oyuncular set cip=0 where id='$A'"; ayni "select 1" "select gunluk_hediye_al('$A', array[10000,15000,20000,25000,30000,35000,50000]::bigint[])"; c=$($Q -c "select cip from oyuncular where id='$A'"); [ "$c" != 10000 ] && f3=$((f3+1)); fi
done
echo "$D: fazladan arkadaş çipi $f1, fazladan görev ödülü $f2, fazladan günlük hediye $f3 (${2:-40} tur)"
