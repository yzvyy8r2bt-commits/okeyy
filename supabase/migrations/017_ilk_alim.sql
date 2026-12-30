-- İLK ÇİP ALIŞVERİŞİNE ÖZEL KAT (3 kat): her hesaba ve her telefona bir kez.
-- Kat, "ayarlar" tablosundan okunur (ilk_alim_kat_android, ilk_alim_kat_ios). Satır yoksa ya da 2–5 dışındaysa fırsat kapalıdır,
-- yani bu dosya tek başına hiçbir şeyi değiştirmez; açmak/kapatmak için uygulama güncellemesi gerekmez.
alter table public.oyuncular add column if not exists ilk_alim timestamptz;             -- kendine ilk çip aldığı an; boşsa henüz almadı
alter table public.satin_alimlar add column if not exists kat int not null default 1;   -- cip sütunu yüklenen TOPLAM çiptir (kat dahil); iade de o toplamı geri alır
alter table public.satin_alimlar add column if not exists telefon text;                 -- Android telefonun geri çözülemeyen özeti (iPhone'da boş)
alter table public.satin_alimlar add column if not exists magaza_hesap text;            -- App Store hesabının geri çözülemeyen özeti
create index if not exists satin_alimlar_telefon_kat on public.satin_alimlar (telefon) where kat > 1;
create index if not exists satin_alimlar_magaza_kat on public.satin_alimlar (magaza_hesap) where kat > 1;

-- daha önce kendine çip almış olanlar ilk alışverişini yapmış sayılır
update public.oyuncular o set ilk_alim = s.ilk
  from (select oyuncu, min(zaman) ilk from public.satin_alimlar where cip > 0 and hesaba and hediye_kime is null and hediye_bot is null group by oyuncu) s
  where o.id = s.oyuncu and o.ilk_alim is null;

-- kimlik burada karıştırılır, kendisi hiçbir yere yazılmaz
create or replace function public.ilk_alim_ozet(x text) returns text
  language sql immutable set search_path to 'public' as $$
  select case when length(x) between 8 and 200 then encode(sha256(convert_to('okey-ilk-alim|' || x, 'UTF8')), 'hex') end;
$$;

-- KARAR TEK YERDE: mağaza penceresindeki yazı da, yüklenen çip de bu işlevden gelir; ikisi ayrı düşemez.
create or replace function public.ilk_alim_kati(p_uid uuid, p_platform text, p_telefon text, p_magaza text) returns int
  language sql stable security definer set search_path to 'public' as $$
  select case
    when a.kat is null then 1                                                                                          -- fırsat kapalı
    when not exists (select 1 from oyuncular where id = p_uid and ilk_alim is null) then 1                             -- bu hesap ilk alışverişini yapmış
    when p_telefon is not null and exists (select 1 from satin_alimlar where telefon = p_telefon and kat > 1) then 1   -- bu telefonda başka hesapla kullanılmış
    when p_magaza is not null and (select count(*) from satin_alimlar where magaza_hesap = p_magaza and kat > 1) >= 2 then 1   -- aynı App Store hesabı: ailede iki telefon olabilir, üçüncüsü yok
    else a.kat end
  from (select (select deger::int from ayarlar where ad = 'ilk_alim_kat_' || p_platform and deger ~ '^[2-5]$') as kat) a;
$$;

-- telefon mağaza penceresini açınca sorar: "bana kaç kat?" (1: fırsat yok)
create or replace function public.ilk_alim_durumu(p_platform text, p_telefon text default null) returns int
  language sql stable security definer set search_path to 'public' as $$
  select ilk_alim_kati(auth.uid(), p_platform, ilk_alim_ozet(p_telefon), null);
$$;

-- makbuzu işle (003'teki işlemin aynısı + ilk alışverişe kat). Hediyeye, isim kartına ve Kahvehane hakkına kat uygulanmaz.
create or replace function public.satin_al_isle(p_id text, p_platform text, p_urun text, p_cip bigint, p_cihaz text, p_ortam text,
  p_uid uuid, p_online boolean, p_kime uuid, p_bot text, p_telefon text, p_magaza text) returns json
  language plpgsql security definer set search_path to 'public' as $$
declare eski satin_alimlar%rowtype; ark boolean := false; bakiye_ bigint; kat_ int := 1; toplam bigint := p_cip;
  hediyeydi boolean := p_kime is not null or p_bot is not null; kullanilmis boolean := coalesce(p_telefon = 'kullanildi', false);   -- iPhone kimlik göndermez, yalnız "bu telefonda kullanıldı" der
  tel text := case when not kullanilmis then ilk_alim_ozet(p_telefon) end; mag text := ilk_alim_ozet(p_magaza);
begin
  -- oturum var ama oyuncu kaydı yoksa hiçbir şey yazılmaz: telefon makbuzu saklar, hesaba girilince yeniden dener (eskiden hak kayboluyordu)
  if p_uid is not null and not exists (select 1 from oyuncular where id = p_uid) then raise exception 'oyuncu yok'; end if;
  -- alıcı yoksa ya da kendisiyse para boşa gitmesin: alana eklenir
  if p_kime is not null then
    ark := p_uid is not null and arkadas_mi(p_uid, p_kime);
    if p_kime = p_uid or not exists (select 1 from oyuncular where id = p_kime) then p_kime := null; ark := false; end if;
  end if;
  if p_kime is not null or not exists (select 1 from bot_oyuncu where ad = p_bot) then p_bot := null; end if;

  insert into satin_alimlar (id, platform, urun, cip, cihaz, ortam, oyuncu, hediye_kime, hediye_bot, hesaba, telefon, magaza_hesap)
    values (p_id, p_platform, p_urun, p_cip, p_cihaz, p_ortam, p_uid, p_kime, p_bot, p_uid is not null and coalesce(p_online, false), tel, mag) on conflict (id) do nothing;
  if not found then   -- bu makbuz daha önce işlendi: aynı telefonsa yeniden onayla (çip ikinci kez eklenmez), başka telefonsa reddet
    select * into eski from satin_alimlar where id = p_id;
    if eski.cihaz is distinct from p_cihaz then return json_build_object('ok', false, 'msg', 'Bu satın alma daha önce kullanılmış'); end if;
    return json_build_object('ok', true, 'id', p_id, 'urun', p_urun, 'cip', eski.cip, 'kat', eski.kat, 'tekrar', true,
      'hediye', p_kime is not null or p_bot is not null, 'hesap', p_uid is not null and coalesce(p_online, false), 'bakiye', (select cip from oyuncular where id = p_uid));
  end if;

  if p_bot is not null then
    perform bot_cip(p_bot, p_cip);
    return json_build_object('ok', true, 'id', p_id, 'urun', p_urun, 'cip', p_cip, 'hediye', true, 'dogrudan', true);
  end if;
  if p_kime is not null then
    if ark then   -- arkadaş: "Topla" bekleyen hediyesine yazılır
      insert into cip_hediyeleri (kimden, kime, miktar, tur) values (p_uid, p_kime, p_cip, 'satin');
    else          -- arkadaş değil (oyun içi profilden): doğrudan hesabına geçer
      perform cip_degistir(p_kime, p_cip);
      insert into cip_hediyeleri (kimden, kime, miktar, tur, toplandi) values (p_uid, p_kime, p_cip, 'satin', now());
    end if;
    return json_build_object('ok', true, 'id', p_id, 'urun', p_urun, 'cip', p_cip, 'hediye', true, 'dogrudan', not ark);
  end if;
  if p_uid is not null and p_urun = 'isim_karti' then update oyuncular set isim_hakki = isim_hakki + 1 where id = p_uid; end if;
  if p_uid is not null and p_urun = 'kahvehane_3' then update oyuncular set kahvehane_hakki = kahvehane_hakki + 3 where id = p_uid; end if;
  if p_uid is not null and coalesce(p_online, false) and p_cip > 0 then
    if not hediyeydi then
      -- aynı anda gelen iki alışveriş burada sıraya girer: önce telefon, sonra hesap kilitlenir, karar kilitten SONRA verilir
      if tel is not null then perform pg_advisory_xact_lock(hashtextextended('ilk_alim|' || tel, 0)); end if;
      if mag is not null then perform pg_advisory_xact_lock(hashtextextended('ilk_alim|' || mag, 0)); end if;
      perform 1 from oyuncular where id = p_uid for update;
      if not kullanilmis then kat_ := ilk_alim_kati(p_uid, p_platform, tel, case when p_ortam = 'Production' then mag end); end if;   -- Apple'ın deneme ortamında hesap sınırı aranmaz
      update oyuncular set ilk_alim = now() where id = p_uid and ilk_alim is null;
      toplam := p_cip * kat_;
      if kat_ > 1 then update satin_alimlar set cip = toplam, kat = kat_ where id = p_id; end if;
    end if;
    bakiye_ := cip_degistir(p_uid, toplam);
    return json_build_object('ok', true, 'id', p_id, 'urun', p_urun, 'cip', toplam, 'kat', kat_, 'hesap', true, 'bakiye', bakiye_);
  end if;
  return json_build_object('ok', true, 'id', p_id, 'urun', p_urun, 'cip', p_cip);
end $$;

-- eski imza (sunucu işlevi yenilenene kadar): aynı işlemi telefon bilgisi olmadan yapar
create or replace function public.satin_al_isle(p_id text, p_platform text, p_urun text, p_cip bigint, p_cihaz text, p_ortam text,
  p_uid uuid, p_online boolean, p_kime uuid, p_bot text) returns json
  language sql security definer set search_path to 'public' as $$
  select satin_al_isle(p_id, p_platform, p_urun, p_cip, p_cihaz, p_ortam, p_uid, p_online, p_kime, p_bot, null::text, null::text);
$$;

revoke execute on function public.ilk_alim_ozet(text), public.ilk_alim_kati(uuid, text, text, text), public.ilk_alim_durumu(text, text),
  public.satin_al_isle(text, text, text, bigint, text, text, uuid, boolean, uuid, text, text, text),
  public.satin_al_isle(text, text, text, bigint, text, text, uuid, boolean, uuid, text) from public, anon, authenticated;
grant execute on function public.ilk_alim_durumu(text, text) to authenticated;
grant execute on function public.ilk_alim_ozet(text), public.ilk_alim_kati(uuid, text, text, text), public.ilk_alim_durumu(text, text),
  public.satin_al_isle(text, text, text, bigint, text, text, uuid, boolean, uuid, text, text, text),
  public.satin_al_isle(text, text, text, bigint, text, text, uuid, boolean, uuid, text) to service_role;
