-- Davet: aynı kişi 7 saniyede bir yeniden davet edilebilir; "Bu kişiden bugün bir daha davet isteği gelmesin" (1 gün)
create table if not exists public.davet_sus (
  kime uuid not null references public.oyuncular(id) on delete cascade,
  kimden uuid not null references public.oyuncular(id) on delete cascade,
  bitis timestamptz not null,
  primary key (kime, kimden)
);
alter table public.davet_sus enable row level security;
revoke all on public.davet_sus from anon, authenticated;

create or replace function public.davet_sustur(id_ bigint) returns json
language plpgsql security definer set search_path to 'public' as $function$
declare ben uuid := auth.uid(); k uuid;
begin
  if ben is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  select kimden into k from davetler where id = id_ and kime = ben;
  if k is null then return json_build_object('ok', false, 'msg', 'Davet bulunamadı.'); end if;
  insert into davet_sus (kime, kimden, bitis) values (ben, k, now() + interval '1 day')
    on conflict (kime, kimden) do update set bitis = excluded.bitis;
  update davetler set kapali = true where kime = ben and kimden = k and not kapali;
  return json_build_object('ok', true);
end $function$;
revoke execute on function public.davet_sustur(bigint) from public, anon;
grant execute on function public.davet_sustur(bigint) to authenticated, service_role;

create or replace function public.davet_gonder(kime_ uuid, masa_ bigint, koltuk_ smallint default null::smallint) returns json
language plpgsql security definer set search_path to 'public' as $function$
declare ben uuid := auth.uid(); m record; arkadas boolean; lobide boolean; k smallint := koltuk_;
begin
  select * into m from masalar where id = masa_;
  if m.id is null or m.durum <> 'bekliyor' or not (ben = any(m.koltuk)) then
    return json_build_object('ok', false, 'msg', 'Masa davet için uygun değil.'); end if;
  if exists (select 1 from engeller where engelleyen = kime_ and engellenen = ben) then
    return json_build_object('ok', false, 'msg', 'Bu oyuncuya davet gönderemezsin.'); end if;
  -- davet edilen, bu kişiden bugün davet almak istemiyor
  if exists (select 1 from davet_sus where kime = kime_ and kimden = ben and bitis > now()) then
    return json_build_object('ok', false, 'kapali', true, 'msg', 'Bu oyuncu bugün davet almak istemiyor.'); end if;
  arkadas := exists (select 1 from arkadaslar where durum = 'kabul' and ((kimden = ben and kime = kime_) or (kimden = kime_ and kime = ben)));
  lobide := exists (select 1 from oyuncular where id = kime_ and son_gorulme > now() - interval '5 minutes');
  if not arkadas and not lobide then return json_build_object('ok', false, 'msg', 'Bu oyuncu şu an lobide değil.'); end if;
  -- aynı kişiye 7 saniyede bir (1 saniye pay: telefon süreyi cevap gelince saymaya başlar)
  if exists (select 1 from davetler where kimden = ben and kime = kime_ and zaman > now() - interval '6 seconds') then
    return json_build_object('ok', false, 'msg', 'Biraz bekle: aynı kişiyi 7 saniyede bir davet edebilirsin.'); end if;
  if (select count(*) from davetler where kimden = ben and zaman > now() - interval '1 minute') >= 15 then
    return json_build_object('ok', false, 'msg', 'Çok fazla davet gönderdin, biraz bekle.'); end if;
  if k is not null and (m.koltuk[k + 1] is not null or m.isim[k + 1] is not null
      or exists (select 1 from davetler where masa = masa_ and koltuk = k and kime <> kime_ and not kapali and zaman > now() - interval '3 minutes')) then
    k := null; end if;
  if exists (select 1 from davetler where kimden = ben and kime = kime_ and masa = masa_ and not kapali) then
    update davetler set koltuk = coalesce(k, koltuk), zaman = now() where kimden = ben and kime = kime_ and masa = masa_ and not kapali;
    return json_build_object('ok', true, 'msg', 'Davet yeniden gönderildi.'); end if;
  insert into davetler (kimden, kime, masa, kod, koltuk) values (ben, kime_, masa_, m.kod, k);
  return json_build_object('ok', true, 'msg', 'Davet gönderildi.');
end $function$;

-- yenilenen davette telefon yeniden ses çıkarsın diye davetin zamanı da gider
create or replace function public.davetlerim() returns json
language sql security definer set search_path to 'public' as $function$
  select coalesce(json_agg(json_build_object('id', d.id, 'kimden', o.ad, 'masa', d.masa, 'kod', d.kod, 'ozel', m.ozel, 'bahis', m.bahis, 'zaman', d.zaman) order by d.zaman desc), '[]'::json)
  from davetler d join oyuncular o on o.id = d.kimden join masalar m on m.id = d.masa
  where d.kime = auth.uid() and not d.kapali and m.durum = 'bekliyor' and d.zaman > now() - interval '30 minutes';
$function$;

-- botlar da aynı kuralla yeniden davet edilebilir
create or replace function public.bot_davet(ad_ text, masa_ bigint, koltuk_ integer default null::integer) returns json
language plpgsql security definer set search_path to 'public' as $function$
declare m record; z timestamptz := now() + (4 + random() * 9) * interval '1 second'; bc bigint;
begin
  if auth.uid() is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  select * into m from masalar where id = masa_;
  if m.id is null or m.durum <> 'bekliyor' or not (auth.uid() = any(m.koltuk)) then return json_build_object('ok', false, 'msg', 'Masa davet için uygun değil.'); end if;
  select cip into bc from bot_oyuncu where ad = ad_;
  if bc is null then return json_build_object('ok', false, 'msg', 'Oyuncu bulunamadı.'); end if;
  if exists (select 1 from bot_davetler where masa = masa_ and ad = ad_) then return json_build_object('ok', true, 'msg', 'Davet yeniden gönderildi.'); end if;
  -- çipi masaya yetmeyen davetli gelmez (kabul etmez)
  insert into bot_davetler (masa, ad, koltuk, zaman, kabul) values (masa_, ad_, koltuk_, z, random() < 0.6 and (m.ozel or bc >= m.bahis));
  update masalar set son_tarih = least(coalesce(son_tarih, z), z) where id = masa_;
  return json_build_object('ok', true, 'msg', 'Davet gönderildi.');
end $function$;

create or replace function public.eski_kayit_temizle() returns void
language sql security definer set search_path to 'public' as $function$
  delete from davetler where zaman < now() - interval '2 days';
  delete from davet_sus where bitis < now();
  delete from bot_davetler where zaman < now() - interval '1 day';
  delete from haberler where olusma < now() - interval '60 days';
  delete from hesap_kurtarma where olusma < now() - interval '30 days';
$function$;
