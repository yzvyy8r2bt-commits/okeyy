-- Efsaneler salonunda en fazla 4 el (8 el kalktı); öteki her şey aynı
create or replace function public.lobi_doldur()
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  s record; n int; k int; bet bigint; steps int; h int; isim text[]; dolu int; idx int[]; j int;
  herTas boolean; yanAc boolean; kat boolean; pen jsonb; hedef int; ad text;
begin
  -- salona göre farklı sayıda hazır masa (her dakika ±1 oynar: hepsi aynı sayıda görünmez)
  for s in select * from (values
    (0, 1000::bigint, 10000::bigint, 1000::bigint, array[1], 11),
    (1, 5000, 30000, 2500, array[1], 14),
    (2, 20000, 100000, 10000, array[1,2], 12),
    (3, 75000, 300000, 25000, array[1,2,4], 9),
    (4, 250000, 1000000, 50000, array[1,2,4], 8),
    (5, 1000000, 25000000, 1000000, array[1,2,4,8], 6),
    (6, 25000000, 250000000, 25000000, array[1,2,4,8,12], 5)
  ) as t(salon, mn, mx, st, hs, taban) loop
    select count(*) into n from masalar where salon = s.salon and durum = 'bekliyor' and not ozel
      and coalesce(array_length(array_remove(koltuk, null), 1), 0) = 0;
    hedef := s.taban + floor(random() * 3)::int - 1;
    for k in 1 .. greatest(0, hedef - n) loop
      steps := ((s.mx - s.mn) / s.st)::int;
      bet := s.mn + s.st * floor(random() * (steps + 1) * (case when random() < 0.6 then 0.3 else 1 end))::bigint;
      bet := least(bet, s.mx);
      h := s.hs[1 + floor(random() * array_length(s.hs, 1))::int];
      isim := array[null, null, null, null]::text[];
      dolu := 1 + floor(random() * 3)::int;
      select array_agg(x order by random()) into idx from generate_series(1, 4) x;
      for j in 1 .. dolu loop ad := bot_sec(s.salon, isim, bet); if ad is not null then isim[idx[j]] := ad; end if; end loop;
      if array_length(array_remove(isim, null), 1) is null then continue; end if;
      -- modlar: %80 katlamalı; katlamalıda %50 her taş cezalı, %80 yandan açma cezalı; okey çalma hep; %60 yardımsız; %20 göstergeli
      kat := random() < 0.8;
      if kat then herTas := random() < 0.5; yanAc := herTas or random() < 0.6;
      else herTas := random() < 0.4; yanAc := herTas or random() < 0.6; end if;
      pen := jsonb_build_object('rekor', true, 'okeyCal', true, 'herTas', herTas, 'yanAc', yanAc, 'gosterge', random() < 0.2);
      insert into masalar (salon, bahis, ayar, durum, koltuk, isim)
      values (s.salon, bet, jsonb_build_object('mode', case when kat then 'katlamali' else 'klasik' end, 'hands', h, 'team', random() < 0.25, 'hard', random() < 0.6, 'pen', pen),
              'bekliyor', array[null, null, null, null]::uuid[], isim);
    end loop;
  end loop;
end $function$;
-- kimsenin oturmadığı bekleyen 8 elli Efsaneler masaları 4 ele iner
update masalar set ayar = jsonb_set(ayar, '{hands}', '4'::jsonb)
 where salon = 4 and durum = 'bekliyor' and not ozel and (ayar->>'hands')::int > 4
   and coalesce(array_length(array_remove(koltuk, null), 1), 0) = 0;
