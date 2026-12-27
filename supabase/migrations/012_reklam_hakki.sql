-- Günlük ödüllü reklam hakkı 10'dan 5'e (telefondaki AD_DAILY ile aynı)
create or replace function public.reklam_odul(p_oyuncu uuid, p_islem text)
 returns json
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare bugun_ date := bugun(); n int; miktar bigint := 2500;
begin
  if not exists (select 1 from oyuncular where id = p_oyuncu) then return json_build_object('ok', false, 'msg', 'oyuncu yok'); end if;
  if exists (select 1 from reklam_izleme where islem = p_islem) then return json_build_object('ok', true, 'tekrar', true); end if;
  perform 1 from oyuncular where id = p_oyuncu for update;
  select count(*) into n from reklam_izleme where oyuncu = p_oyuncu and (zaman at time zone 'Europe/Istanbul')::date = bugun_;
  if n >= 5 then return json_build_object('ok', false, 'msg', 'gunluk sinir'); end if;
  insert into reklam_izleme (islem, oyuncu, miktar) values (p_islem, p_oyuncu, miktar);
  update oyuncular set cip = cip + miktar where id = p_oyuncu;
  return json_build_object('ok', true, 'miktar', miktar);
end $function$;
