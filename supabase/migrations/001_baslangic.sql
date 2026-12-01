-- Kahve Usulü 101 Okey — sunucu veritabanı
-- Oyuncular, masalar, gizli oyun durumu ve her oyuncunun kendi görünümü.
-- Çip ve oyun durumu yalnızca sunucu fonksiyonu (service role) tarafından değiştirilir; telefon sadece okur.

create table if not exists public.oyuncular (
  id uuid primary key references auth.users(id) on delete cascade,
  ad text not null,
  cip bigint not null default 50000 check (cip >= 0),
  xp int not null default 0,
  hediye_gun date,
  hediye_seri int not null default 0,
  oyun int not null default 0,
  galibiyet int not null default 0,
  olusturma timestamptz not null default now()
);
alter table public.oyuncular enable row level security;
drop policy if exists "kendi kaydini okur" on public.oyuncular;
create policy "kendi kaydini okur" on public.oyuncular for select to authenticated using (id = (select auth.uid()));

create table if not exists public.masalar (
  id bigserial primary key,
  salon int not null,
  bahis bigint not null check (bahis > 0),
  ayar jsonb not null,                       -- mode, hands, team, hard, pen
  durum text not null default 'bekliyor',    -- bekliyor | oynaniyor | bitti
  koltuk uuid[] not null default array[null,null,null,null]::uuid[],
  isim text[] not null default array[null,null,null,null]::text[],
  surum int not null default 0,              -- her hamlede artar (eşzamanlı yazmaya karşı)
  son_tarih timestamptz,                     -- sıradaki oyuncunun süresi bu zamanda biter
  olaylar jsonb not null default '[]'::jsonb,-- son duyurular (koltuk numaralı, herkese açık)
  olay_no int not null default 0,
  sonuc jsonb,
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now()
);
create index if not exists masalar_durum on public.masalar (durum, salon);
alter table public.masalar enable row level security;
drop policy if exists "herkes masalari gorur" on public.masalar;
create policy "herkes masalari gorur" on public.masalar for select to authenticated using (true);

-- tam oyun durumu (desteler, herkesin eli): kimse okuyamaz, sadece sunucu
create table if not exists public.masa_gizli (
  masa bigint primary key references public.masalar(id) on delete cascade,
  durum jsonb not null
);
alter table public.masa_gizli enable row level security;

-- her oyuncunun kendi görünümü: kendi taşları + masadaki herkese açık şeyler
create table if not exists public.masa_gorunum (
  masa bigint not null references public.masalar(id) on delete cascade,
  koltuk int not null,
  oyuncu uuid not null,
  gorunum jsonb not null,
  surum int not null,
  primary key (masa, koltuk)
);
create index if not exists masa_gorunum_oyuncu on public.masa_gorunum (oyuncu);
alter table public.masa_gorunum enable row level security;
drop policy if exists "kendi gorunumunu okur" on public.masa_gorunum;
create policy "kendi gorunumunu okur" on public.masa_gorunum for select to authenticated using (oyuncu = (select auth.uid()));

-- çip değişikliği tek adımda ve eksiye düşmeden
create or replace function public.cip_degistir(kim uuid, miktar bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare yeni bigint;
begin
  update oyuncular set cip = cip + miktar where id = kim and cip + miktar >= 0 returning cip into yeni;
  if yeni is null then raise exception 'yetersiz cip'; end if;
  return yeni;
end $$;
revoke all on function public.cip_degistir(uuid, bigint) from public, anon, authenticated;

-- canlı güncelleme: masalar (lobi + duyurular) ve oyuncunun kendi görünümü
do $$ begin
  begin alter publication supabase_realtime add table public.masalar; exception when others then null; end;
  begin alter publication supabase_realtime add table public.masa_gorunum; exception when others then null; end;
  begin alter publication supabase_realtime add table public.oyuncular; exception when others then null; end;
end $$;
