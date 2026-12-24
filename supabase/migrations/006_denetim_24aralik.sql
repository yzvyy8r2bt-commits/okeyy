-- ONAY BEKLİYOR (canlıya uygulanmadı): masadaki "Engeli Kaldır" sunucudaki engeli de kaldırır.
-- Önceden yalnız telefondaki kayıt siliniyordu; o oyuncu hâlâ istek ve davet gönderemiyordu.
create or replace function public.engel_kaldir(kim_ uuid) returns json
language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  delete from engeller where engelleyen = auth.uid() and engellenen = kim_;
  return json_build_object('ok', true);
end $$;
revoke execute on function public.engel_kaldir(uuid) from public, anon;
grant execute on function public.engel_kaldir(uuid) to authenticated;

-- Boşta bot kalmazsa: lobide kimsenin oturmadığı hazır (vitrin) masalardan biri kalkıp bekleyen gerçek oyuncunun masasına gelir.
-- Önceden vitrin masaları botların çoğunu tutuyordu; aynı anda çok oyuncu gelince masalar bot bulamayıp bekleyecekti.
create or replace function public.bot_bul(salon_ integer, haric text[], bahis_ bigint) returns text
language plpgsql security definer set search_path to 'public' as $$
declare a text; r record; hr text[] := array_remove(coalesce(haric, '{}'), null);
begin
  a := bot_sec(salon_, haric, bahis_);
  if a is not null then return a; end if;
  for r in select m.id, i.ad, i.k from masalar m cross join lateral unnest(m.isim) with ordinality i(ad, k) join bot_oyuncu b on b.ad = i.ad
           where m.durum = 'bekliyor' and not m.ozel and coalesce(array_length(array_remove(m.koltuk, null), 1), 0) = 0
             and b.cip >= greatest(coalesce(bahis_, 0), 1) and not (b.ad = any(hr)) order by random() limit 6 loop
    update masalar set isim[r.k] = null, surum = surum + 1 where id = r.id and durum = 'bekliyor' and isim[r.k] = r.ad and coalesce(array_length(array_remove(koltuk, null), 1), 0) = 0;
    if found then
      delete from masalar where id = r.id and durum = 'bekliyor' and coalesce(array_length(array_remove(isim, null), 1), 0) = 0 and coalesce(array_length(array_remove(koltuk, null), 1), 0) = 0;
      return r.ad;
    end if;
  end loop;
  return null;
end $$;
revoke execute on function public.bot_bul(integer, text[], bigint) from public, anon, authenticated;
grant execute on function public.bot_bul(integer, text[], bigint) to service_role;
