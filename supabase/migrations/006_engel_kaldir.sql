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
