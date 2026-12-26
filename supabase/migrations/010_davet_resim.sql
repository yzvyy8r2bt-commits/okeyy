-- davet penceresinde davet edenin profil resmi görünsün diye resmi de gider
create or replace function public.davetlerim() returns json
language sql security definer set search_path to 'public' as $function$
  select coalesce(json_agg(json_build_object('id', d.id, 'kimden', o.ad, 'foto', o.foto, 'masa', d.masa, 'kod', d.kod, 'ozel', m.ozel, 'bahis', m.bahis, 'ayar', m.ayar, 'zaman', d.zaman) order by d.zaman desc), '[]'::json)
  from davetler d join oyuncular o on o.id = d.kimden join masalar m on m.id = d.masa
  where d.kime = auth.uid() and not d.kapali and m.durum = 'bekliyor' and d.zaman > now() - interval '30 minutes';
$function$;
