-- çip satın alma kayıtları (aynı makbuz iki kez kullanılamasın)
create table if not exists public.satin_alimlar (
  id text primary key,
  platform text not null,
  urun text not null,
  cip bigint not null,
  cihaz text not null,
  ortam text,
  zaman timestamptz not null default now()
);
alter table public.satin_alimlar enable row level security;
revoke all on public.satin_alimlar from anon, authenticated;
