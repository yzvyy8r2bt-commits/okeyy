-- 23 Aralık 2026 denetiminin kalan maddeleri (20, 21, 22, 24, 28, 29, 31, 33).
-- 003'ten SONRA, yeni "oyun" / "satin-al" fonksiyonları ile yeni canlı sunucudan ÖNCE uygulanır.

-- 1) GÜNLÜK KOPYA (21): her gece hesapların, çiplerin ve arkadaşlıkların kopyası veritabanının içindeki kapalı "yedek" bölümüne alınır, 7 gün saklanır.
--    Yanlış silme / bozulmaya karşıdır; Supabase projesinin tamamı kaybolursa korumaz. Oyuncular ve telefonlar bu bölüme erişemez.
--    Geri alma örneği: insert into public.oyuncular select * from jsonb_populate_recordset(null::public.oyuncular,
--      (select satirlar from yedek.kopya where gun = '2027-01-05' and tablo = 'public.oyuncular')) on conflict (id) do nothing;
create schema if not exists yedek;
revoke all on schema yedek from public, anon, authenticated;
create table if not exists yedek.kopya (gun date not null, tablo text not null, adet int not null, satirlar jsonb not null, zaman timestamptz not null default now(), primary key (gun, tablo));
create or replace function yedek.al() returns int
language plpgsql security definer set search_path to 'public' as $$
declare t text; n int := 0; g date := bugun();
begin
  foreach t in array array['auth.users', 'auth.identities', 'public.oyuncular', 'public.bot_oyuncu', 'public.arkadaslar', 'public.engeller', 'public.mesajlar', 'public.cip_hediyeleri',
    'public.satin_alimlar', 'public.hesap_eposta', 'public.hesap_baglanti', 'public.gorev_asama', 'public.gorev_sayac', 'public.geri_bildirim', 'public.bildirimler'] loop
    execute format('insert into yedek.kopya (gun, tablo, adet, satirlar) select $1, $2, count(*), coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from %s x
      on conflict (gun, tablo) do update set adet = excluded.adet, satirlar = excluded.satirlar, zaman = now()', t) using g, t;
    n := n + 1;
  end loop;
  delete from yedek.kopya where gun < g - 7;
  return n;
end $$;
revoke execute on function yedek.al() from public, anon, authenticated;
select cron.schedule('gece-kopyasi', '17 1 * * *', 'select yedek.al()');
select yedek.al();   -- ilk kopya hemen: aşağıdaki değişikliklerden önceki hal

-- 2) KÜFÜR SÜZGECİ (20): mesajda yıldızlanır, isim olarak alınamaz. Masa sohbetini sunucular sunucu/kufur.js ile süzer (aynı desenler).
create or replace function public.kufur_sade(k text) returns text
language plpgsql immutable set search_path to 'public' as $$
declare s text := lower(translate(coalesce(k, ''), 'İIÇĞÖŞÜ', 'iıçğöşü'));
begin
  if s ~ '[a-zçğıöşü]' then s := translate(s, '013457@$', 'oieastas'); end if;
  return regexp_replace(regexp_replace(s, '[^a-zçğıöşü]', '', 'g'), '(.)\1{2,}', '\1', 'g');
end $$;
create or replace function public.kufur_mu(s text) returns boolean
language sql immutable set search_path to 'public' as $$
  select coalesce(s, '') <> '' and s !~ '^(sikke|siklet|siklon|sikayet|sikinti|sikil|sikis[tiı]|sikisik)' and s ~ any (array[
    '^s+i+k+(tir|tır|tur)[a-zçğıöşü]*$',
    '^h?a?[sz]*s+i+k+tir[a-zçğıöşü]*$',
    '^s+i+k+(er|ey|iyo|iyim|ic(em|ez)|ice[mz]|ece[gğkmz]|em|en|ene|ik|im|imi|ime|imde|ini|ine|iş|iser|isel|işiyo|ti[gğkmr]|tim|tin|tiler|miş|mek|me|se[mnk]|e)[a-zçğıöşü]*$',
    '^s+i+k+[ei]?$',
    '^si?kti?r(git|lan)?$',
    '(sikeyim|sikerim|sikiyim|sikicem|sikecem|sikerler|dalyarak|motherfuck)',
    '^(amk|amq|aq|amk[a-zçğıöşü]*)$',
    '^am[ıi]nako[a-zçğıöşü]*$',
    '^amın[aı]$',
    '^am[cç][ıiuü][kgğ][a-zçğıöşü]*$',
    '(orospu|orosbu|oruspu|orusbu)',
    '^o[çc](lar|ları|sun)?$',
    '^pi[çc](ler|lik|in|i|e|sin|siniz|leri|lerin|kurusu)?$',
    '^göt(ü|ün|ünü|üne|ünden|ünüze|ten|ler|lek|lük|oş|veren)?$',
    '^got(unu|une|lek|os|veren)$',
    '^g[öo]tveren[a-zçğıöşü]*$',
    '^yar+a[kğg][a-zçğıöşü]*$',
    '^yarram[a-zçğıöşü]*$',
    '^ta[şs]+a[kğg](ı|i|ım|im|ını|ini|lar|lar[ıi]|l[ıi]|s[ıi]z)?$',
    '^(ibne|ipne|gavat|kavat|pezeven[kg]|kahpe|kahbe|kaltak|s[üu]rt[üu]k|fahi[şs]e|yav[şs]ak|kanc[ıi]k|o[ğg]lanc[ıi]|[şs]erefsiz|domal)[a-zçğıöşü]*$',
    '^pu[şs]t(lar|luk|un|u)?$',
    '^bok(u|un|unu|una|lu|tan|yiyen|yeme|ye)?$',
    '^s[ıi][çc](ar[ıi]m|ay[ıi]m|t[ıi][mnkr]?)$',
    '^(fuck|fck|bitch|asshole|dickhead|pussy|cunt|nigger|nigga|faggot)[a-zçğıöşü]*$',
    '^fuk(yu|u)?$']);
$$;
create or replace function public.kufur_temizle(metin text) returns text
language plpgsql immutable set search_path to 'public' as $$
declare p text[]; kel int[]; s text[]; boz boolean[]; i int; n int; m int; k int; bir text;
begin
  select array_agg(x[1] order by o) into p from regexp_matches(coalesce(metin, ''), '\s+|\S+', 'g') with ordinality t(x, o);
  if p is null then return coalesce(metin, ''); end if;
  select array_agg(o order by o), array_agg(kufur_sade(x) order by o) into kel, s from unnest(p) with ordinality t(x, o) where x ~ '\S';
  if kel is null then return metin; end if;
  k := array_length(kel, 1); boz := array_fill(false, array[k]);
  for n in 1 .. k loop
    if kufur_mu(s[n]) or exists (select 1 from regexp_split_to_table(p[kel[n]], '[.,;:!?/_-]+') y where length(y) > 2 and kufur_mu(kufur_sade(y))) then boz[n] := true; end if;
    if n < k and s[n] ~ '^am[ıi]n[aıi]$' and s[n + 1] ~ '^(ko[dyi]|s+i+k)' then boz[n] := true; boz[n + 1] := true; end if;   -- "amina koyim"
  end loop;
  n := 1;
  while n <= k loop   -- "s i k t i r" gibi harf harf yazılan
    m := n; while m <= k and length(s[m]) = 1 loop m := m + 1; end loop;
    if m - n >= 3 then
      bir := array_to_string(s[n:m - 1], '');
      if kufur_mu(kufur_sade(bir)) then for i in n .. m - 1 loop boz[i] := true; end loop; end if;
    end if;
    n := greatest(m, n + 1);
  end loop;
  for n in 1 .. k loop if boz[n] then p[kel[n]] := repeat('*', least(8, length(p[kel[n]]))); end if; end loop;
  return array_to_string(p, '');
end $$;
create or replace function public.kufur_var(metin text) returns boolean
language sql immutable set search_path to 'public' as $$
  select kufur_temizle(metin) <> coalesce(metin, '') or kufur_mu(kufur_sade(regexp_replace(coalesce(metin, ''), '[\s._-]+', '', 'g')));
$$;
create or replace function public.mesaj_gonder(kime_ uuid, metin_ text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); m text := btrim(coalesce(metin_, '')); n int;
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  if not arkadas_mi(me, kime_) then return json_build_object('ok', false, 'msg', 'Sadece arkadaşlarına mesaj atabilirsin.'); end if;
  if m = '' then return json_build_object('ok', false, 'msg', 'Mesaj boş.'); end if;
  m := kufur_temizle(left(m, 300));
  select count(*) into n from mesajlar where kimden = me and olusturma > now() - interval '1 minute';
  if n >= 20 then return json_build_object('ok', false, 'msg', 'Çok hızlı mesaj atıyorsun, biraz bekle.'); end if;
  insert into mesajlar (kimden, kime, metin) values (me, kime_, m);
  return json_build_object('ok', true);
end $$;

create or replace function public.isim_degistir(yeni text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare r oyuncular%rowtype; t text := btrim(coalesce(yeni, ''));
begin
  select * into r from oyuncular where id = auth.uid() for update;
  if not found then return json_build_object('ok', false, 'msg', 'Oyuncu bulunamadı.'); end if;
  if char_length(t) < 3 or char_length(t) > 14 then return json_build_object('ok', false, 'msg', 'İsim 3 ile 14 harf arasında olmalı.'); end if;
  if t !~ '^[A-Za-z0-9ÇĞİÖŞÜçğıöşü ._-]+$' then return json_build_object('ok', false, 'msg', 'İsimde sadece harf, rakam, boşluk, nokta, tire ve alt çizgi olabilir.'); end if;
  if lower(t) = lower(r.ad) then return json_build_object('ok', false, 'msg', 'Bu zaten senin ismin.'); end if;
  if kufur_var(t) then return json_build_object('ok', false, 'msg', 'Bu isim kullanılamaz, başka bir isim seç.', 'hak', r.isim_hakki); end if;
  if exists (select 1 from bot_adlari where lower(ad) = lower(t)) then return json_build_object('ok', false, 'msg', 'Bu kullanıcı adı zaten kullanılıyor.', 'hak', r.isim_hakki); end if;
  if r.isim_hakki <= 0 then return json_build_object('ok', false, 'msg', 'İsim değiştirme hakkın kalmadı.', 'hak', 0); end if;
  if exists (select 1 from oyuncular where lower(ad) = lower(t) and id <> r.id) then
    return json_build_object('ok', false, 'msg', 'Bu kullanıcı adı zaten kullanılıyor.', 'hak', r.isim_hakki);
  end if;
  begin
    update oyuncular set ad = t, isim_hakki = isim_hakki - 1 where id = r.id;
  exception when unique_violation then
    return json_build_object('ok', false, 'msg', 'Bu kullanıcı adı zaten kullanılıyor.', 'hak', r.isim_hakki);
  end;
  return json_build_object('ok', true, 'ad', t, 'hak', r.isim_hakki - 1);
end $$;

-- 3) OYUN SONU TEK İŞLEM (22): masa kapanır, çipler, DP, görevler ve bot çipleri birlikte yazılır; ikinci çağrı hiçbir şey yapmaz.
--    Eskiden tek tek yazılıyordu, arada sunucu kapanırsa ödeme yarım kalıyordu.
create or replace function public.oyun_bitir(p_masa bigint, p_sonuc jsonb, p_oyuncular jsonb, p_botlar jsonb default '[]'::jsonb)
returns json language plpgsql security definer set search_path to 'public' as $$
declare r jsonb;
begin
  update masalar set durum = 'bitti', sonuc = p_sonuc, son_tarih = null where id = p_masa and durum = 'oynaniyor';
  if not found then return json_build_object('ok', true, 'zaten', true); end if;
  perform 1 from oyuncular where id in (select (x->>'id')::uuid from jsonb_array_elements(coalesce(p_oyuncular, '[]')) x) order by id for update;
  for r in select x from jsonb_array_elements(coalesce(p_oyuncular, '[]')) x loop
    update oyuncular set cip = cip + coalesce((r->>'cip')::bigint, 0), xp = xp + coalesce((r->>'xp')::int, 0),
      oyun = oyun + coalesce((r->>'oyun')::int, 0), galibiyet = galibiyet + coalesce((r->>'galibiyet')::int, 0) where id = (r->>'id')::uuid;
    if not found then continue; end if;   -- oyun sürerken hesabını silmiş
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

-- 4) HABERLER: oyuncuya bir kez gösterilecek kısa notlar (seviye ödülü, hesap koruma hediyesi, iade). Okununca silinir.
create table if not exists public.haberler (
  id bigint generated always as identity primary key,
  oyuncu uuid not null references public.oyuncular(id) on delete cascade,
  tur text not null, deger int, cip bigint not null default 0, olusma timestamptz not null default now()
);
alter table public.haberler enable row level security;
create index if not exists haberler_oyuncu on public.haberler (oyuncu);
create or replace function public.haberlerim() returns json
language sql security definer set search_path to 'public' as $$
  with s as (delete from haberler where oyuncu = auth.uid() returning id, tur, deger, cip)
  select coalesce(json_agg(json_build_object('tur', tur, 'deger', deger, 'cip', cip) order by id), '[]'::json) from s;
$$;

-- 5) SEVİYE ÖDÜLÜ (29): seviye atlayınca seviye × 1000 çip kendiliğinden eklenir (uygulamada yazan miktar)
alter table public.oyuncular add column if not exists seviye_odul integer not null default 1;   -- ödülü verilmiş son seviye
create or replace function public.seviye_odulu() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare lv int := gorev_lv(new.xp); odul bigint;
begin
  if lv > new.seviye_odul then
    odul := 500::bigint * (lv::bigint * (lv + 1) - new.seviye_odul::bigint * (new.seviye_odul + 1));   -- aradaki seviyelerin toplamı × 1000
    new.cip := new.cip + odul; new.seviye_odul := lv;
    insert into haberler (oyuncu, tur, deger, cip) values (new.id, 'seviye', lv, odul);
  end if;
  return new;
end $$;
drop trigger if exists oyuncular_seviye on public.oyuncular;
create trigger oyuncular_seviye before update of xp on public.oyuncular for each row execute function public.seviye_odulu();
-- birikmiş ödüller (şimdiye kadar yazıp verilmeyenler)
update public.oyuncular set xp = xp where gorev_lv(xp) > seviye_odul;
update public.haberler set tur = 'seviye_birikmis' where tur = 'seviye';

-- 6) HESAP KORUMA HEDİYESİ (31): e-postasını ya da Apple hesabını ilk kez bağlayana bir kez 10.000 çip
alter table public.oyuncular add column if not exists koruma_odul timestamptz;
create or replace function public.koruma_odulu(p_oyuncu uuid) returns bigint
language plpgsql security definer set search_path to 'public' as $$
begin
  update oyuncular set cip = cip + 10000, koruma_odul = now() where id = p_oyuncu and koruma_odul is null;
  return case when found then 10000 else 0 end;
end $$;

-- 7) GÜNLÜK VE KALICI HEDİYELER (33): oyuncunun (ya da botun) üstünde kalan hediye; sonraki oyunlarda da görünür
alter table public.oyuncular add column if not exists hediye jsonb;    -- { ad, p: fiyat, bitis: null = kalıcı }
alter table public.bot_oyuncu add column if not exists hediye jsonb;
create or replace function public.hediye_tak(p_kimden uuid, p_kime uuid, p_bot text, p_ad text, p_fiyat bigint, p_kalici boolean)
returns json language plpgsql security definer set search_path to 'public' as $$
declare h jsonb; bakiye_ bigint; yeni jsonb := jsonb_build_object('ad', p_ad, 'p', p_fiyat, 'bitis', case when p_kalici then null else now() + interval '24 hours' end);
begin
  perform 1 from oyuncular where id in (p_kimden, p_kime) order by id for update;
  if p_kime is not null then select hediye into h from oyuncular where id = p_kime; else select hediye into h from bot_oyuncu where ad = p_bot for update; end if;
  if not found then return json_build_object('ok', false, 'msg', 'Bu oyuncuya bu hediye gönderilemez.'); end if;
  if (h->>'bitis')::timestamptz <= now() then h := null; end if;
  if h is not null and not p_kalici then
    if h->>'bitis' is null then return json_build_object('ok', false, 'msg', 'Bu oyuncunun üzerinde kalıcı hediye var. Sadece Kalıcı bölümünden hediye gönderebilirsin.'); end if;
    if p_fiyat <= (h->>'p')::bigint then return json_build_object('ok', false, 'msg', 'Oyuncunun üzerindeki hediyeden daha pahalı bir hediye seçmelisin.'); end if;
  end if;
  update oyuncular set cip = cip - p_fiyat where id = p_kimden and cip >= p_fiyat returning cip into bakiye_;
  if not found then return json_build_object('ok', false, 'msg', 'Bu hediye için yeterli çipin yok.'); end if;
  if p_kime is not null then update oyuncular set hediye = yeni where id = p_kime; else update bot_oyuncu set hediye = yeni where ad = p_bot; end if;
  return json_build_object('ok', true, 'cip', bakiye_);
end $$;
-- masadakilerin üstündeki hediyeler, koltuk sırasıyla (oyun başlarken okunur)
create or replace function public.masa_hediyeleri(p_koltuk uuid[], p_isim text[]) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(k - 1, h - 'bitis' || jsonb_build_object('tur', case when h->>'bitis' is null then 'kalici' else 'gun' end)), '{}'::jsonb) from (
    select k, case when p_koltuk[k] is not null then (select hediye from oyuncular where id = p_koltuk[k]) else (select hediye from bot_oyuncu where ad = p_isim[k]) end h
    from generate_series(1, 4) k) x where h is not null and (h->>'bitis' is null or (h->>'bitis')::timestamptz > now());
$$;

-- 8) İADE (24): mağaza parayı geri verirse çip (ya da hak) hesaptan düşülür, sıfırın altına inmez; yöneticiye not düşer
alter table public.satin_alimlar add column if not exists iade timestamptz;
alter table public.satin_alimlar add column if not exists iade_cip bigint;
create or replace function public.iade_isle(p_id text) returns json
language plpgsql security definer set search_path to 'public' as $$
declare s satin_alimlar%rowtype; hedef uuid; alinan bigint := 0; silindi boolean := false;
begin
  update satin_alimlar set iade = now() where id = p_id and iade is null returning * into s;
  if not found then return json_build_object('ok', true, 'islendi', false, 'kayit', exists (select 1 from satin_alimlar where id = p_id)); end if;
  if s.cip > 0 and s.hediye_kime is not null then
    delete from cip_hediyeleri where id = (select id from cip_hediyeleri where kimden = s.oyuncu and kime = s.hediye_kime and tur = 'satin' and miktar = s.cip and toplandi is null order by id limit 1);
    if found then silindi := true; alinan := s.cip; else hedef := s.hediye_kime; end if;   -- henüz toplanmadıysa hediye geri çekilir
  elsif s.cip > 0 and s.hesaba and s.hediye_bot is null then hedef := s.oyuncu;
  end if;
  if hedef is not null then
    select least(cip, s.cip) into alinan from oyuncular where id = hedef for update;
    alinan := coalesce(alinan, 0);
    if alinan > 0 then
      update oyuncular set cip = cip - alinan where id = hedef;
      insert into haberler (oyuncu, tur, cip) values (hedef, 'iade', alinan);
    end if;
  end if;
  if s.urun = 'isim_karti' then update oyuncular set isim_hakki = greatest(0, isim_hakki - 1) where id = s.oyuncu; end if;
  if s.urun = 'kahvehane_3' then update oyuncular set kahvehane_hakki = greatest(0, kahvehane_hakki - 3) where id = s.oyuncu; end if;
  update satin_alimlar set iade_cip = alinan where id = p_id;
  insert into geri_bildirim (kimden, ad, tur, metin) values ((select id from oyuncular where id = s.oyuncu), (select ad from oyuncular where id = s.oyuncu), 'hata',
    '[otomatik] İade: ' || s.urun || ' (' || s.platform || '). Mağaza parayı geri verdi' ||
    case when s.cip > 0 then ', ' || alinan || ' / ' || s.cip || ' çip geri alındı.' else ', hak geri alındı.' end);
  return json_build_object('ok', true, 'islendi', true, 'alinan', alinan, 'hediye', silindi);
end $$;

-- 9) TEMİZLİK (28): eksik dizinler ve eski kayıtları silen gece işi
create index if not exists arkadaslar_kime on public.arkadaslar (kime);
create index if not exists bildirimler_bildiren on public.bildirimler (bildiren);
create index if not exists bildirimler_bildirilen on public.bildirimler (bildirilen);
create index if not exists davetler_kimden on public.davetler (kimden);
create index if not exists davetler_kime on public.davetler (kime);
create index if not exists engeller_engellenen on public.engeller (engellenen);
create index if not exists geri_bildirim_kimden on public.geri_bildirim (kimden);
create index if not exists hesap_baglanti_uid on public.hesap_baglanti (uid);
create index if not exists hesap_kurtarma_uid on public.hesap_kurtarma (uid);
create index if not exists mesajlar_kimden on public.mesajlar (kimden);
create or replace function public.eski_kayit_temizle() returns void
language sql security definer set search_path to 'public' as $$
  delete from davetler where zaman < now() - interval '2 days';
  delete from bot_davetler where zaman < now() - interval '1 day';
  delete from haberler where olusma < now() - interval '60 days';
  delete from hesap_kurtarma where olusma < now() - interval '30 days';
$$;
select cron.schedule('eski-kayit-temizligi', '41 2 * * *', 'select public.eski_kayit_temizle()');

-- 10) YETKİ: bu işlemleri yalnız sunucular çağırır; oyuncu yalnız kendi haberlerini okur
revoke all on public.haberler from anon, authenticated;
revoke execute on function public.oyun_bitir(bigint, jsonb, jsonb, jsonb), public.koruma_odulu(uuid), public.iade_isle(text), public.seviye_odulu(), public.eski_kayit_temizle(),
  public.hediye_tak(uuid, uuid, text, text, bigint, boolean), public.masa_hediyeleri(uuid[], text[]) from public, anon, authenticated;
grant execute on function public.oyun_bitir(bigint, jsonb, jsonb, jsonb), public.koruma_odulu(uuid), public.iade_isle(text), public.eski_kayit_temizle(),
  public.hediye_tak(uuid, uuid, text, text, bigint, boolean), public.masa_hediyeleri(uuid[], text[]) to service_role;
revoke execute on function public.haberlerim() from public, anon;
grant execute on function public.haberlerim() to authenticated;
