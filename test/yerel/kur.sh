#!/bin/bash
# canlı yapının boş kopyası + bütün göçler: ./kur.sh <ad> <son göç no>
export PGHOST=/tmp PGPORT=5544 PGUSER=postgres; D=$1; SON=${2:-017}
dropdb --if-exists $D; createdb $D; psql -q -d $D -v ON_ERROR_STOP=1 -f $(dirname $0)/../../supabase/yapi_2026-12-23.sql >/dev/null || exit 1
psql -q -d $D -c "create table if not exists auth.identities(id uuid, user_id uuid, provider text)" >/dev/null
psql -q -d $D -c "create table if not exists cron.job(jobname text, schedule text, command text); create function cron.schedule(a text, b text, c text) returns bigint language sql as 'insert into cron.job values (a,b,c); select 1::bigint'" >/dev/null 2>&1
psql -q -d $D -c "create schema if not exists storage; create table if not exists storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid, metadata jsonb); create table if not exists storage.buckets(id text, name text, public boolean); alter table storage.objects enable row level security; create or replace function storage.foldername(name text) returns text[] language sql as 'select string_to_array(name, chr(47))'" >/dev/null 2>&1
for f in $(dirname $0)/../../supabase/migrations/*.sql; do n=$(basename $f | cut -c1-3); [ "$n" \< "003" ] && continue; [ "$n" \> "$SON" ] && continue; psql -q -d $D -v ON_ERROR_STOP=1 -1 -f $f >/tmp/goc_$n.log 2>&1 || { echo "GÖÇ HATASI $n"; tail -5 /tmp/goc_$n.log; exit 1; }; done; echo "$D hazır ($SON)"
