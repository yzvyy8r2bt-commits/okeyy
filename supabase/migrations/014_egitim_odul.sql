-- Ceza/ödül eğitimini bitirene BİR KEZ 25.000 çip
alter table public.oyuncular add column if not exists egitim_odul timestamptz;   -- ne zaman aldığı; boşsa henüz almadı
create or replace function public.egitim_odul_al()
 returns json
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare miktar bigint := 25000; yeni bigint;
begin
  if auth.uid() is null then return json_build_object('ok', false, 'msg', 'Önce giriş yapmalısın.'); end if;
  -- tek işlem: aynı anda gelen iki istekten yalnız biri alır
  update oyuncular set cip = cip + miktar, egitim_odul = now() where id = auth.uid() and egitim_odul is null returning cip into yeni;
  if yeni is not null then return json_build_object('ok', true, 'miktar', miktar, 'cip', yeni); end if;
  if exists (select 1 from oyuncular where id = auth.uid()) then return json_build_object('ok', false, 'alindi', true, 'msg', 'Eğitim ödülünü daha önce aldın.'); end if;
  return json_build_object('ok', false, 'msg', 'Oyuncu bulunamadı.');
end $function$;
revoke execute on function public.egitim_odul_al() from public, anon;
grant execute on function public.egitim_odul_al() to authenticated;
