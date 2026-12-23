#!/bin/bash
# yerel deneme veritabanını sıfırdan kurar: ./yeniden.sh <ad> [003] [004]
export PGHOST=/tmp PGPORT=5544 PGUSER=postgres; D=$1; shift
dropdb --if-exists $D; createdb $D; psql -q -d $D -v ON_ERROR_STOP=1 -f /home/claude/hazir/supabase/yapi_2026-12-23.sql >/dev/null || exit 1
psql -q -d $D -c "create table if not exists auth.identities(id uuid, user_id uuid, provider text)" >/dev/null; psql -q -d $D -c "create table if not exists cron.job(jobname text, schedule text, command text); create function cron.schedule(a text, b text, c text) returns bigint language sql as 'insert into cron.job values (a,b,c); select 1::bigint'" >/dev/null
[ -n "$ONCE" ] && psql -q -d $D -v ON_ERROR_STOP=1 -c "$ONCE"
for m in "$@"; do psql -q -d $D -v ON_ERROR_STOP=1 -1 -f /home/claude/hazir/supabase/migrations/${m}_*.sql || exit 1; done; echo "$D hazır: $*"
