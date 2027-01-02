-- İade borcu: mağaza parayı geri verdiğinde harcanmış olduğu için geri alınamayan çip, satın alanın hesabına borç yazılır.
-- Borç bitene kadar KAZANDIĞI çipin yarısı kesilir (oyun kazancı, günlük hediye, görev, reklam, süre ve seviye ödülü, arkadaşın günlük hediyesi).
-- Kesilmeyenler: parayla alınan çip, arkadaşının parayla yolladığı çip, geri verilen bahis. Bakiye hiçbir zaman eksiye düşmez.
-- Borcu olmayan oyuncuda tetikleyici hiç çalışmaz.
alter table public.oyuncular add column if not exists borc bigint not null default 0 check (borc >= 0);

create or replace function public.borc_kes() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare kazanc bigint := new.cip - old.cip - coalesce(nullif(current_setting('okey.muaf', true), '')::bigint, 0); kes bigint;
begin
  if kazanc <= 0 or new.borc <= 0 then return new; end if;
  kes := least(new.borc, (kazanc + 1) / 2);
  new.cip := new.cip - kes; new.borc := new.borc - kes;
  if new.borc = 0 then insert into haberler (oyuncu, tur, cip) values (new.id, 'borc_bitti', kes); end if;
  return new;
end $$;
revoke execute on function public.borc_kes() from public, anon, authenticated;
-- adı "oyuncular_seviye"den sonra gelir: seviye ödülü de hesaba katılır
drop trigger if exists oyuncular_zborc on public.oyuncular;
create trigger oyuncular_zborc before update on public.oyuncular for each row when (old.borc > 0) execute function public.borc_kes();

-- satın alınan çip ve geri verilen bahis bu yoldan geçer: kesilmez
create or replace function public.cip_degistir(kim uuid, miktar bigint) returns bigint
language plpgsql security definer set search_path to 'public' as $$
declare yeni bigint;
begin
  perform set_config('okey.muaf', greatest(miktar, 0)::text, true);
  update oyuncular set cip = cip + miktar where id = kim and cip + miktar >= 0 returning cip into yeni;
  perform set_config('okey.muaf', '0', true);
  if yeni is null then raise exception 'yetersiz cip'; end if;
  return yeni;
end $$;

-- arkadaşın parayla yolladığı çip kesilmez, günlük hediyesi kesilir
create or replace function public.cip_topla(kimden_ uuid default null, yerel boolean default false) returns json
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); top bigint := 0; parali bigint := 0; adet int := 0; bugun int; h record; yeni bigint;
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  perform 1 from oyuncular where id = me for update;
  select count(*) into bugun from cip_hediyeleri where kime = me and tur = 'gunluk' and toplandi > now() - interval '24 hours';
  for h in select * from cip_hediyeleri where kime = me and toplandi is null and (kimden_ is null or kimden = kimden_) order by id for update loop
    if h.tur = 'gunluk' then
      if bugun >= 40 then continue; end if;
      if not arkadas_mi(me, h.kimden) then continue; end if;
      bugun := bugun + 1;
    end if;
    update cip_hediyeleri set toplandi = now() where id = h.id;
    top := top + h.miktar; adet := adet + 1;
    if h.tur = 'satin' then parali := parali + h.miktar; end if;
  end loop;
  if adet = 0 then return json_build_object('ok', false, 'msg', case when bugun >= 40 then 'Bugünlük hediye toplama sınırına ulaştın (40). Yarın tekrar dene.' else 'Toplanacak hediye yok.' end); end if;
  if not yerel then
    perform set_config('okey.muaf', parali::text, true);
    update oyuncular set cip = cip + top where id = me returning cip into yeni;
    perform set_config('okey.muaf', '0', true);
  end if;
  return json_build_object('ok', true, 'miktar', top, 'adet', adet, 'cip', yeni, 'msg', '+' || top || ' hediye çip eklendi!');
end $$;

-- oyun sonu: oyuncunun kendi koyduğu bahis kazanç sayılmaz
create or replace function public.oyun_bitir(p_masa bigint, p_sonuc jsonb, p_oyuncular jsonb, p_botlar jsonb default '[]'::jsonb) returns json
language plpgsql security definer set search_path to 'public' as $$
declare r jsonb; bahis_ bigint;
begin
  update masalar set durum = 'bitti', sonuc = p_sonuc, son_tarih = null where id = p_masa and durum = 'oynaniyor' returning coalesce(bahis, 0) into bahis_;
  if not found then return json_build_object('ok', true, 'zaten', true); end if;
  perform 1 from oyuncular where id in (select (x->>'id')::uuid from jsonb_array_elements(coalesce(p_oyuncular, '[]')) x) order by id for update;
  for r in select x from jsonb_array_elements(coalesce(p_oyuncular, '[]')) x loop
    perform set_config('okey.muaf', least(bahis_, coalesce((r->>'cip')::bigint, 0))::text, true);
    update oyuncular set cip = cip + coalesce((r->>'cip')::bigint, 0), xp = xp + coalesce((r->>'xp')::int, 0),
      oyun = oyun + coalesce((r->>'oyun')::int, 0), galibiyet = galibiyet + coalesce((r->>'galibiyet')::int, 0) where id = (r->>'id')::uuid;
    if not found then perform set_config('okey.muaf', '0', true); continue; end if;   -- oyun sürerken hesabını silmiş
    perform set_config('okey.muaf', '0', true);
    begin
      perform gorev_isle((r->>'id')::uuid, coalesce(r->'artis', '{}'::jsonb), (r->>'kazandi')::boolean,
        array(select y::uuid from jsonb_array_elements_text(coalesce(r->'diger', '[]'::jsonb)) y));
    exception when others then raise warning 'görev sayımı, masa %: %', p_masa, sqlerrm;   -- görev hatası ödemeyi bozmasın
    end;
  end loop;
  for r in select x from jsonb_array_elements(coalesce(p_botlar, '[]')) x order by x->>'ad' loop
    perform bot_odeme(r->>'ad', (r->>'fark')::bigint, (r->>'kazandi')::boolean);
  end loop;
  return json_build_object('ok', true);
end $$;

-- iade: kalan çip geri alınır, yetmeyen kısmı satın alana borç yazılır
create or replace function public.iade_isle(p_id text) returns json
language plpgsql security definer set search_path to 'public' as $$
declare s satin_alimlar%rowtype; hedef uuid; alinan bigint := 0; eksik bigint := 0; silindi boolean := false;
begin
  update satin_alimlar set iade = now() where id = p_id and iade is null returning * into s;
  if not found then return json_build_object('ok', true, 'islendi', false, 'kayit', exists (select 1 from satin_alimlar where id = p_id)); end if;
  if s.cip > 0 and s.hediye_kime is not null then
    delete from cip_hediyeleri where id = (select id from cip_hediyeleri where kimden = s.oyuncu and kime = s.hediye_kime and tur = 'satin' and miktar = s.cip and toplandi is null order by id limit 1);
    if found then silindi := true; alinan := s.cip; else hedef := s.hediye_kime; end if;   -- henüz toplanmadıysa hediye geri çekilir
  elsif s.cip > 0 and s.hesaba and s.hediye_bot is null then hedef := s.oyuncu;
  end if;
  if hedef is not null then
    perform 1 from oyuncular where id in (hedef, s.oyuncu) order by id for update;
    select least(cip, s.cip) into alinan from oyuncular where id = hedef;
    alinan := coalesce(alinan, 0);
    if alinan > 0 then
      update oyuncular set cip = cip - alinan where id = hedef;
      insert into haberler (oyuncu, tur, cip) values (hedef, 'iade', alinan);
    end if;
    eksik := s.cip - alinan;
    if eksik > 0 then
      update oyuncular set borc = borc + eksik where id = s.oyuncu;
      if found then insert into haberler (oyuncu, tur, cip) values (s.oyuncu, 'borc', eksik); else eksik := 0; end if;   -- hesabını silmiş
    end if;
  end if;
  if s.urun = 'isim_karti' then update oyuncular set isim_hakki = greatest(0, isim_hakki - 1) where id = s.oyuncu; end if;
  if s.urun = 'kahvehane_3' then update oyuncular set kahvehane_hakki = greatest(0, kahvehane_hakki - 3) where id = s.oyuncu; end if;
  update satin_alimlar set iade_cip = alinan where id = p_id;
  insert into geri_bildirim (kimden, ad, tur, metin) values ((select id from oyuncular where id = s.oyuncu), (select ad from oyuncular where id = s.oyuncu), 'hata',
    '[otomatik] İade: ' || s.urun || ' (' || s.platform || '). Mağaza parayı geri verdi' ||
    case when s.cip > 0 then ', ' || alinan || ' / ' || s.cip || ' çip geri alındı' || case when eksik > 0 then ', ' || eksik || ' çip borç yazıldı.' else '.' end else ', hak geri alındı.' end);
  return json_build_object('ok', true, 'islendi', true, 'alinan', alinan, 'borc', eksik, 'hediye', silindi);
end $$;
