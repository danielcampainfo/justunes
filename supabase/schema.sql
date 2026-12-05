-- =====================================================================
-- JusTunes · schema Supabase
-- Eseguire questo file per primo nel SQL Editor, poi supabase/seed.sql.
-- Le tabelle usano nomi italiani; l'app li adatta in js/data.js.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. UTENTI (profilo collegato a auth.users)
-- ---------------------------------------------------------------------
create table if not exists public.utenti (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '',
  cognome text not null default '',
  email text,
  avatar_url text not null default '',
  data_registrazione timestamptz not null default now()
);

-- Crea automaticamente il profilo quando un utente si registra.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.utenti (id, nome, cognome, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', ''),
    coalesce(new.raw_user_meta_data ->> 'cognome', ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do update
    set email = excluded.email,
        nome = case when utenti.nome = '' then excluded.nome else utenti.nome end,
        cognome = case when utenti.cognome = '' then excluded.cognome else utenti.cognome end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. CATALOGO: generi, etichette, artisti, album, brani
-- ---------------------------------------------------------------------
create table if not exists public.generi (
  id text primary key,
  nome text not null,
  descrizione text not null default '',
  colore text not null default '#7f5539'
);

create table if not exists public.etichette (
  id text primary key,
  nome text not null,
  paese text not null default '',
  anno_fondazione integer
);

create table if not exists public.artisti (
  id text primary key,
  nome text not null,
  biografia text not null default '',
  immagine_profilo_url text not null default '',
  paese text not null default '',
  tipo text not null default 'solista',
  creato_da uuid references public.utenti (id) on delete set null,
  creato_il timestamptz not null default now()
);

create table if not exists public.album (
  id text primary key,
  titolo text not null,
  artista_id text references public.artisti (id) on delete set null,
  etichetta_id text references public.etichette (id) on delete set null,
  anno integer,
  tipo text not null default 'album',
  copertina text not null default ''
);

create table if not exists public.brani (
  id text primary key,
  titolo text not null,
  artista_id text references public.artisti (id) on delete set null,
  album_id text references public.album (id) on delete set null,
  genere_id text references public.generi (id) on delete set null,
  durata_secondi integer,
  anno_pubblicazione integer,
  url_file_audio text not null default '',
  youtube_id text,
  audius_id text,
  copertina text not null default '',
  numero_traccia integer,
  esplicito boolean not null default false,
  bpm integer,
  creato_da uuid references public.utenti (id) on delete set null,
  creato_il timestamptz not null default now(),
  constraint youtube_id_formato check (
    youtube_id is null or youtube_id = '' or youtube_id ~ '^[A-Za-z0-9_-]{11}$'
  )
);

-- ---------------------------------------------------------------------
-- 3. PLAYLIST e relazioni
-- ---------------------------------------------------------------------
create table if not exists public.playlist (
  id text primary key,
  nome text not null,
  descrizione text not null default '',
  copertina text not null default '',
  pubblica boolean not null default false,
  utente_id uuid references public.utenti (id) on delete cascade,
  data_creazione timestamptz not null default now()
);

create table if not exists public.playlist_brani (
  playlist_id text not null references public.playlist (id) on delete cascade,
  brano_id text not null references public.brani (id) on delete cascade,
  posizione integer not null default 0,
  data_aggiunta timestamptz not null default now(),
  primary key (playlist_id, brano_id)
);

-- Brani interpretati da artisti (featuring, remix, ecc.).
create table if not exists public.interpreta (
  brano_id text not null references public.brani (id) on delete cascade,
  artista_id text not null references public.artisti (id) on delete cascade,
  ruolo text not null default 'feat.',
  primary key (brano_id, artista_id)
);

-- ---------------------------------------------------------------------
-- 4. DATI PERSONALI: preferiti, seguiti, playlist salvate, ascolti
-- ---------------------------------------------------------------------
create table if not exists public.preferiti (
  utente_id uuid not null references public.utenti (id) on delete cascade,
  brano_id text not null references public.brani (id) on delete cascade,
  data_aggiunta timestamptz not null default now(),
  primary key (utente_id, brano_id)
);

create table if not exists public.segue (
  utente_id uuid not null references public.utenti (id) on delete cascade,
  artista_id text not null references public.artisti (id) on delete cascade,
  data_seguimento timestamptz not null default now(),
  primary key (utente_id, artista_id)
);

create table if not exists public.salva (
  utente_id uuid not null references public.utenti (id) on delete cascade,
  playlist_id text not null references public.playlist (id) on delete cascade,
  data_salvataggio timestamptz not null default now(),
  primary key (utente_id, playlist_id)
);

create table if not exists public.ascolti (
  id bigint generated by default as identity primary key,
  utente_id uuid references public.utenti (id) on delete set null,
  brano_id text not null references public.brani (id) on delete cascade,
  durata_ascoltata_secondi integer not null default 0,
  dispositivo text not null default '',
  data_ascolto timestamptz not null default now()
);

create table if not exists public.recensioni (
  id uuid primary key default gen_random_uuid(),
  utente_id uuid not null references public.utenti (id) on delete cascade,
  brano_id text not null references public.brani (id) on delete cascade,
  voto integer not null check (voto between 1 and 5),
  testo text not null default '',
  data_recensione timestamptz not null default now(),
  unique (utente_id, brano_id)
);

-- ---------------------------------------------------------------------
-- 5. INDICI
-- ---------------------------------------------------------------------
create index if not exists idx_brani_artista on public.brani (artista_id);
create index if not exists idx_brani_album on public.brani (album_id);
create index if not exists idx_brani_genere on public.brani (genere_id);
create index if not exists idx_playlist_utente on public.playlist (utente_id);
create index if not exists idx_playlist_brani_ordine on public.playlist_brani (playlist_id, posizione);
create index if not exists idx_preferiti_utente on public.preferiti (utente_id);
create index if not exists idx_ascolti_utente on public.ascolti (utente_id, data_ascolto);
create index if not exists idx_recensioni_brano on public.recensioni (brano_id);

-- ---------------------------------------------------------------------
-- 6. RLS
-- ---------------------------------------------------------------------
alter table public.utenti        enable row level security;
alter table public.generi        enable row level security;
alter table public.etichette     enable row level security;
alter table public.artisti       enable row level security;
alter table public.album         enable row level security;
alter table public.brani         enable row level security;
alter table public.playlist      enable row level security;
alter table public.playlist_brani enable row level security;
alter table public.interpreta    enable row level security;
alter table public.preferiti     enable row level security;
alter table public.segue         enable row level security;
alter table public.salva         enable row level security;
alter table public.ascolti       enable row level security;
alter table public.recensioni    enable row level security;

-- Profilo: ognuno vede e modifica solo il proprio.
drop policy if exists utenti_select_own on public.utenti;
create policy utenti_select_own on public.utenti
  for select to authenticated using (auth.uid() = id);
drop policy if exists utenti_insert_own on public.utenti;
create policy utenti_insert_own on public.utenti
  for insert to authenticated with check (auth.uid() = id);
drop policy if exists utenti_update_own on public.utenti;
create policy utenti_update_own on public.utenti
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Catalogo pubblico in lettura.
drop policy if exists generi_select_public on public.generi;
create policy generi_select_public on public.generi
  for select using (true);
drop policy if exists etichette_select_public on public.etichette;
create policy etichette_select_public on public.etichette
  for select using (true);
drop policy if exists artisti_select_public on public.artisti;
create policy artisti_select_public on public.artisti
  for select using (true);
drop policy if exists album_select_public on public.album;
create policy album_select_public on public.album
  for select using (true);
drop policy if exists brani_select_public on public.brani;
create policy brani_select_public on public.brani
  for select using (true);
drop policy if exists interpreta_select_public on public.interpreta;
create policy interpreta_select_public on public.interpreta
  for select using (true);

-- Gli utenti autenticati possono aggiungere contenuti al catalogo.
drop policy if exists artisti_insert_auth on public.artisti;
create policy artisti_insert_auth on public.artisti
  for insert to authenticated with check (true);
drop policy if exists brani_insert_auth on public.brani;
create policy brani_insert_auth on public.brani
  for insert to authenticated with check (creato_da = auth.uid());

-- Playlist: pubbliche per tutti, private solo al proprietario.
drop policy if exists playlist_select_visible on public.playlist;
create policy playlist_select_visible on public.playlist
  for select using (pubblica = true or utente_id is null or auth.uid() = utente_id);
drop policy if exists playlist_insert_own on public.playlist;
create policy playlist_insert_own on public.playlist
  for insert to authenticated with check (auth.uid() = utente_id);
drop policy if exists playlist_update_own on public.playlist;
create policy playlist_update_own on public.playlist
  for update to authenticated using (auth.uid() = utente_id) with check (auth.uid() = utente_id);
drop policy if exists playlist_delete_own on public.playlist;
create policy playlist_delete_own on public.playlist
  for delete to authenticated using (auth.uid() = utente_id);

drop policy if exists playlist_brani_select_visible on public.playlist_brani;
create policy playlist_brani_select_visible on public.playlist_brani
  for select using (
    exists (
      select 1 from public.playlist p
      where p.id = playlist_id
        and (p.pubblica = true or p.utente_id is null or p.utente_id = auth.uid())
    )
  );
drop policy if exists playlist_brani_insert_own on public.playlist_brani;
create policy playlist_brani_insert_own on public.playlist_brani
  for insert to authenticated with check (
    exists (select 1 from public.playlist p where p.id = playlist_id and p.utente_id = auth.uid())
  );
drop policy if exists playlist_brani_delete_own on public.playlist_brani;
create policy playlist_brani_delete_own on public.playlist_brani
  for delete to authenticated using (
    exists (select 1 from public.playlist p where p.id = playlist_id and p.utente_id = auth.uid())
  );

-- Dati personali: sempre solo il proprietario.
drop policy if exists preferiti_select_own on public.preferiti;
create policy preferiti_select_own on public.preferiti
  for select to authenticated using (auth.uid() = utente_id);
drop policy if exists preferiti_insert_own on public.preferiti;
create policy preferiti_insert_own on public.preferiti
  for insert to authenticated with check (auth.uid() = utente_id);
drop policy if exists preferiti_delete_own on public.preferiti;
create policy preferiti_delete_own on public.preferiti
  for delete to authenticated using (auth.uid() = utente_id);

drop policy if exists segue_select_own on public.segue;
create policy segue_select_own on public.segue
  for select to authenticated using (auth.uid() = utente_id);
drop policy if exists segue_insert_own on public.segue;
create policy segue_insert_own on public.segue
  for insert to authenticated with check (auth.uid() = utente_id);
drop policy if exists segue_delete_own on public.segue;
create policy segue_delete_own on public.segue
  for delete to authenticated using (auth.uid() = utente_id);

drop policy if exists salva_select_own on public.salva;
create policy salva_select_own on public.salva
  for select to authenticated using (auth.uid() = utente_id);
drop policy if exists salva_insert_own on public.salva;
create policy salva_insert_own on public.salva
  for insert to authenticated with check (auth.uid() = utente_id);
drop policy if exists salva_delete_own on public.salva;
create policy salva_delete_own on public.salva
  for delete to authenticated using (auth.uid() = utente_id);

drop policy if exists ascolti_select_own on public.ascolti;
create policy ascolti_select_own on public.ascolti
  for select to authenticated using (auth.uid() = utente_id);
drop policy if exists ascolti_insert_own on public.ascolti;
create policy ascolti_insert_own on public.ascolti
  for insert to authenticated with check (auth.uid() = utente_id);

drop policy if exists recensioni_select_public on public.recensioni;
create policy recensioni_select_public on public.recensioni
  for select using (true);
drop policy if exists recensioni_insert_own on public.recensioni;
create policy recensioni_insert_own on public.recensioni
  for insert to authenticated with check (auth.uid() = utente_id);
drop policy if exists recensioni_update_own on public.recensioni;
create policy recensioni_update_own on public.recensioni
  for update to authenticated using (auth.uid() = utente_id) with check (auth.uid() = utente_id);
drop policy if exists recensioni_delete_own on public.recensioni;
create policy recensioni_delete_own on public.recensioni
  for delete to authenticated using (auth.uid() = utente_id);

-- ---------------------------------------------------------------------
-- 7. PERMESSI API (le RLS limitano comunque le righe)
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
