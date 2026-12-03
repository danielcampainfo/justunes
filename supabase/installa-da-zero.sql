-- =====================================================================
-- JusTunes · installazione da zero su Supabase
-- ESEGUIRE SOLO SU UN PROGETTO NUOVO O VUOTO.
-- Elimina le tabelle JusTunes esistenti in public, poi ricrea schema e dati.
-- NON tocca auth.users: gli account Supabase restano.
-- =====================================================================

drop table if exists public.recensioni cascade;
drop table if exists public.ascolti cascade;
drop table if exists public.salva cascade;
drop table if exists public.segue cascade;
drop table if exists public.preferiti cascade;
drop table if exists public.interpreta cascade;
drop table if exists public.playlist_brani cascade;
drop table if exists public.playlist cascade;
drop table if exists public.brani cascade;
drop table if exists public.album cascade;
drop table if exists public.artisti cascade;
drop table if exists public.etichette cascade;
drop table if exists public.generi cascade;
drop table if exists public.utenti cascade;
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


-- =====================================================================
-- JusTunes · dati iniziali (catalogo completo)
-- Eseguire dopo supabase/schema.sql.
-- Le playlist sono senza proprietario: sono visibili a tutti in sola lettura.
-- =====================================================================

-- Generi
insert into public.generi (id, nome, descrizione, colore) values
  ('g_house', 'House', 'Musica elettronica da discoteca, ritmica e ripetitiva.', '#7f5539'),
  ('g_pop', 'Pop', 'Pop mainstream.', '#9c6644'),
  ('g_rnb', 'R&B', 'Rhythm and blues contemporaneo.', '#b08968'),
  ('g_soul', 'Soul', 'Musica soul e smooth jazz.', '#6b4630'),
  ('g_funk', 'Funk', 'Musica funk.', '#8a5a3c'),
  ('g_rock', 'Rock', 'Rock.', '#a47551'),
  ('g_indie_dance', 'Indie dance', 'Indie con ritmica da dance.', '#b08968'),
  ('g_electronic', 'Electronic', 'Musica elettronica.', '#9c6644')
on conflict (id) do nothing;

-- Etichette
insert into public.etichette (id, nome, paese, anno_fondazione) values
  ('l_indie', 'Indipendente', 'Italia', NULL),
  ('l_epic', 'Epic Records', 'Stati Uniti', 1955),
  ('l_atlantic', 'Atlantic Records', 'Stati Uniti', 1947),
  ('l_defected', 'Defected Records', 'Regno Unito', 1992),
  ('l_trax', 'Trax Records', 'Stati Uniti', 1985)
on conflict (id) do nothing;

-- Artisti
insert into public.artisti (id, nome, biografia, immagine_profilo_url, paese, tipo) values
  ('a_dod', 'D.O.D', 'Produttore e DJ house olandese.', '', 'Paesi Bassi', 'gruppo'),
  ('a_chris_lake', 'Chris Lake', 'DJ e produttore house britannico.', '', 'Regno Unito', 'solista'),
  ('a_aluna', 'Aluna', 'Cantante e compositrice britannica.', '', 'Regno Unito', 'solista'),
  ('a_j_worra', 'J. Worra', 'Artista house britannica.', '', 'Regno Unito', 'solista'),
  ('a_leo_stannard', 'Leo Stannard', 'Cantante e produttore britannico.', '', 'Regno Unito', 'solista'),
  ('a_gorgon_breath', 'Gorgon Breath', 'Artista e produttore.', '', '', 'solista'),
  ('a_anotr', 'ANOTR', 'Duo house olandese.', '', 'Paesi Bassi', 'gruppo'),
  ('a_erik_bandt', 'Erik Bandt', 'Produttore e compositore.', '', '', 'solista'),
  ('a_leven_kali', 'Leven Kali', 'Cantante e compositrice statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_chaney', 'CHANEY', 'DJ e produttore house britannico.', '', 'Regno Unito', 'solista'),
  ('a_marshall_jefferson', 'Marshall Jefferson', 'Produttore e pianista house statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_solardo', 'Solardo', 'Duo house britannico.', '', 'Regno Unito', 'gruppo'),
  ('a_blondish', 'BLOND:ISH', 'DJ e produttrice house.', '', 'Stati Uniti', 'solista'),
  ('a_stevie_appleton', 'Stevie Appleton', 'Cantante britannica.', '', 'Regno Unito', 'solista'),
  ('a_pawsa', 'PAWSA', 'Artista e produttore italiano.', '', 'Italia', 'solista'),
  ('a_tyla', 'Tyla', 'Cantante sudafricana, esponente del "popiano".', '', 'Sudafrica', 'solista'),
  ('a_marshmello', 'Marshmello', 'DJ e produttore statunitense di musica elettronica.', '', 'Stati Uniti', 'solista'),
  ('a_lf_system', 'LF SYSTEM', 'Duo scozzese di musica house.', '', 'Scozia', 'gruppo'),
  ('a_claptone', 'Claptone', 'DJ e produttore tedesco di house.', '', 'Germania', 'solista'),
  ('a_nathan_nicholson', 'Nathan Nicholson', 'Cantante e compositore.', '', '', 'solista'),
  ('a_buzz_low', 'Buzz Low', 'Artista house.', '', '', 'solista'),
  ('a_bacole', 'BACOLE', 'Artista e produttore.', '', '', 'solista'),
  ('a_kuala', 'Kuala', 'Artista e produttore.', '', '', 'solista'),
  ('a_fred_again', 'Fred again..', 'Produttore e DJ britannico di musica elettronica.', '', 'Regno Unito', 'solista'),
  ('a_anderson_paak', 'Anderson .Paak', 'Cantante, batterista e produttore statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_chika', 'CHIKA', 'Cantante e rapper statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_dray', 'DRAY', 'Artista house.', '', '', 'solista'),
  ('a_disclosure', 'Disclosure', 'Duo elettronico britannico.', '', 'Regno Unito', 'gruppo'),
  ('a_sonny_fodera', 'Sonny Fodera', 'DJ e produttore house australiano.', '', 'Australia', 'solista'),
  ('a_jazzy', 'Jazzy', 'Cantante e produttrice house irlandese.', '', 'Irlanda', 'solista'),
  ('a_tobtok', 'Tobtok', 'Duo house norvegese.', '', 'Norvegia', 'gruppo'),
  ('a_oden_fatzo', 'Oden & Fatzo', 'Duo house parigino.', '', 'Francia', 'gruppo'),
  ('a_dj_katch', 'DJ Katch', 'DJ e produttore.', '', '', 'solista'),
  ('a_amira_eldine', 'Amira Eldine', 'Cantante e compositrice statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_sade', 'Sade', 'Gruppo britannico di soul e smooth jazz.', '', 'Regno Unito', 'gruppo'),
  ('a_knuckles', 'Frankie Knuckles', 'DJ e produttore house statunitense, "godfather of house".', '', 'Stati Uniti', 'solista'),
  ('a_robins', 'Robin S.', 'Cantante e produttrice house statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_lillouis', 'Lil Louis', 'Produttore house statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_daft', 'Daft Punk', 'Duo di produttori elettronici francesi.', '', 'Francia', 'gruppo'),
  ('a_innercity', 'Inner City', 'Gruppo house statunitense.', '', 'Stati Uniti', 'gruppo'),
  ('a_cece', 'CeCe Peniston', 'Cantante house statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_crystal', 'Crystal Waters', 'Cantante house statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_moody', 'Moodymann', 'DJ e produttore house statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_joesmooth', 'Joe Smooth', 'Produttore house statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_velvet', 'Green Velvet', 'DJ e produttore house statunitense.', '', 'Stati Uniti', 'solista'),
  ('a_maw', 'Masters at Work', 'Duo di produttori house statunitensi.', '', 'Stati Uniti', 'gruppo')
on conflict (id) do nothing;

-- Album
insert into public.album (id, titolo, artista_id, etichetta_id, anno, tipo, copertina) values
  ('alb_b01', 'All Mine', 'a_dod', 'l_defected', 2021, 'singolo', ''),
  ('alb_b02', 'Beggin''', 'a_chris_lake', 'l_defected', 2023, 'singolo', ''),
  ('alb_b03', 'Check Out', 'a_j_worra', 'l_defected', 2021, 'singolo', ''),
  ('alb_b04', 'Get Down Saturday Night', 'a_gorgon_breath', 'l_indie', 2021, 'singolo', ''),
  ('alb_b05', 'How You Feel', 'a_anotr', 'l_defected', 2024, 'singolo', ''),
  ('alb_b06', 'I Choose You', 'a_chaney', 'l_defected', 2024, 'singolo', ''),
  ('alb_b07', 'Move Your Body', 'a_marshall_jefferson', 'l_defected', 2023, 'singolo', ''),
  ('alb_b08', 'Never Walk Alone', 'a_blondish', 'l_defected', 2024, 'singolo', ''),
  ('alb_b09', 'Too Cool To Be Careless', 'a_pawsa', 'l_indie', 2024, 'singolo', ''),
  ('alb_b10', 'Water', 'a_tyla', 'l_epic', 2023, 'singolo', ''),
  ('alb_b11', 'Afraid To Feel', 'a_lf_system', 'l_defected', 2022, 'singolo', ''),
  ('alb_b12', 'Heartbeat', 'a_claptone', 'l_defected', 2016, 'singolo', ''),
  ('alb_b13', 'I Don''t Wanna Know', 'a_buzz_low', 'l_defected', 2024, 'singolo', ''),
  ('alb_b14', 'places to be', 'a_fred_again', 'l_indie', 2024, 'singolo', ''),
  ('alb_b15', 'Remember', 'a_dray', 'l_defected', 2021, 'singolo', ''),
  ('alb_b16', 'She''s Gone, Dance On', 'a_disclosure', 'l_defected', 2024, 'singolo', ''),
  ('alb_b17', 'Somedays', 'a_sonny_fodera', 'l_defected', 2024, 'singolo', ''),
  ('alb_b18', 'Complicate It', 'a_tobtok', 'l_defected', 2024, 'singolo', ''),
  ('alb_b19', 'Lauren', 'a_oden_fatzo', 'l_defected', 2022, 'singolo', ''),
  ('alb_b20', 'You''re Makin'' Me High', 'a_dj_katch', 'l_defected', 2024, 'singolo', ''),
  ('alb_house_classics', 'House Classics', NULL, 'l_trax', 2024, 'compilation', ''),
  ('alb_sade_best', 'The Best of Sade', 'a_sade', 'l_epic', 1994, 'compilation', '')
on conflict (id) do nothing;

-- Brani (49)
insert into public.brani (id, titolo, artista_id, album_id, genere_id, durata_secondi, anno_pubblicazione, url_file_audio, youtube_id, copertina, numero_traccia, esplicito, bpm) values
  ('b01', 'All Mine', 'a_dod', 'alb_b01', 'g_house', 158, 2021, 'audio/All_Mine.mp3', 'GU6N_3FrfxM', '', 1, false, NULL),
  ('b02', 'Beggin''', 'a_chris_lake', 'alb_b02', 'g_house', 188, 2023, 'audio/Beggin''.mp3', 'x8mdqMcOAUo', '', 1, false, NULL),
  ('b03', 'Check Out', 'a_j_worra', 'alb_b03', 'g_house', 174, 2021, 'audio/Check_Out.mp3', 'sI3-F_9lBOo', '', 1, false, NULL),
  ('b04', 'Get Down Saturday Night', 'a_gorgon_breath', 'alb_b04', 'g_funk', 138, 2021, 'audio/Get_Down_Saturday_Night.mp3', '_J7hS20TBr8', '', 1, false, NULL),
  ('b05', 'How You Feel', 'a_anotr', 'alb_b05', 'g_house', 197, 2024, 'audio/How_You_Feel.mp3', 'rurC3PpW4pM', '', 1, false, NULL),
  ('b06', 'I Choose You', 'a_chaney', 'alb_b06', 'g_house', 201, 2024, 'audio/I_Choose_You.mp3', '5d-dzPndSA8', '', 1, false, NULL),
  ('b07', 'Move Your Body', 'a_marshall_jefferson', 'alb_b07', 'g_house', 196, 2023, 'audio/Move_Your_Body.mp3', 'yFdbueklpwY', '', 1, false, NULL),
  ('b08', 'Never Walk Alone', 'a_blondish', 'alb_b08', 'g_indie_dance', 191, 2024, 'audio/Never_Walk_Alone.mp3', '3dBFTf8jWYg', '', 1, false, NULL),
  ('b09', 'Too Cool To Be Careless', 'a_pawsa', 'alb_b09', 'g_house', 220, 2024, 'audio/TOO_COOL_TO_BE_CARELESS.mp3', 'LhxjP0hsQE8', '', 1, false, NULL),
  ('b10', 'Water', 'a_tyla', 'alb_b10', 'g_pop', 202, 2023, 'audio/Water.mp3', 'wlmUnWLaeog', '', 1, false, NULL),
  ('b11', 'Afraid To Feel', 'a_lf_system', 'alb_b11', 'g_house', 178, 2022, 'audio/Afraid_To_Feel.mp3', 'EPVdGy9SBHI', '', 1, false, NULL),
  ('b12', 'Heartbeat', 'a_claptone', 'alb_b12', 'g_house', 277, 2016, 'audio/Heartbeat.mp3', 'oSkulWT7V4M', '', 1, false, NULL),
  ('b13', 'I Don''t Wanna Know', 'a_buzz_low', 'alb_b13', 'g_house', 147, 2024, 'audio/I_Don''t_Wanna_Know.mp3', 'Wf2IfvvocDw', '', 1, false, NULL),
  ('b14', 'places to be', 'a_fred_again', 'alb_b14', 'g_electronic', 228, 2024, 'audio/places_to_be.mp3', 'pX9E8JEUC8Y', '', 1, false, NULL),
  ('b15', 'Remember', 'a_dray', 'alb_b15', 'g_house', 189, 2021, 'audio/Remember.mp3', 'qnd8uIHP2_U', '', 1, false, NULL),
  ('b16', 'She''s Gone, Dance On', 'a_disclosure', 'alb_b16', 'g_house', 227, 2024, 'audio/She''s_Gone,_Dance_On.mp3', 'N95i9JjIem8', '', 1, false, NULL),
  ('b17', 'Somedays', 'a_sonny_fodera', 'alb_b17', 'g_house', 211, 2024, 'audio/Somedays.mp3', 'dX8orLrVwtY', '', 1, false, NULL),
  ('b18', 'Complicate It', 'a_tobtok', 'alb_b18', 'g_house', 146, 2024, 'audio/Complicate_It.mp3', '7w4z3C6H3KY', '', 1, false, NULL),
  ('b19', 'Lauren', 'a_oden_fatzo', 'alb_b19', 'g_house', 200, 2022, 'audio/Oden_&_Fatzo_-_Lauren_(Official_Video).mp3', 'kYmg2dqhxY0', '', 1, false, NULL),
  ('b20', 'You''re Makin'' Me High', 'a_dj_katch', 'alb_b20', 'g_house', 167, 2024, 'audio/You''re_Makin''_Me_High.mp3', 'u5-_avRitF4', '', 1, false, NULL),
  ('h01', 'Your Love', 'a_knuckles', 'alb_house_classics', 'g_house', 404, 1987, '', 'ottFhv0zD_8', '', 1, false, NULL),
  ('h02', 'The Whistle Song', 'a_knuckles', 'alb_house_classics', 'g_house', 441, 1991, '', 'Gg_I7JtraQo', '', 2, false, NULL),
  ('h03', 'Show Me Love', 'a_robins', 'alb_house_classics', 'g_house', 240, 1993, '', 'Ps2Jc28tQrw', '', 3, false, NULL),
  ('h04', 'French Kiss', 'a_lillouis', 'alb_house_classics', 'g_house', 157, 1989, '', 'sIah2FJn5eY', '', 4, false, NULL),
  ('h05', 'Around the World', 'a_daft', 'alb_house_classics', 'g_house', 430, 1997, '', 'dwDns8x3Jb4', '', 5, false, NULL),
  ('h06', 'Big Fun', 'a_innercity', 'alb_house_classics', 'g_house', 207, 1988, '', 'Gr-zG-IXDyo', '', 6, false, NULL),
  ('h07', 'Finally', 'a_cece', 'alb_house_classics', 'g_house', 243, 1991, '', 'xk8mm1Qmt-Y', '', 7, false, NULL),
  ('h08', 'Gypsy Woman', 'a_crystal', 'alb_house_classics', 'g_house', 225, 1991, '', '_KztNIg4cvE', '', 8, false, NULL),
  ('h09', 'Move Your Body (The House Music Anthem)', 'a_marshall_jefferson', 'alb_house_classics', 'g_house', 469, 1986, '', 'RhKMMh4qOL8', '', 9, false, NULL),
  ('h10', 'Promised Land', 'a_joesmooth', 'alb_house_classics', 'g_house', 201, 1987, '', 'm3gWweW7IG4', '', 10, false, NULL),
  ('h11', 'La La Land', 'a_velvet', 'alb_house_classics', 'g_house', 217, 2001, '', 'uDMVfFgykP8', '', 11, false, NULL),
  ('h12', 'The Ha Dance', 'a_maw', 'alb_house_classics', 'g_house', 358, 1991, '', '9WVxEdtOj48', '', 12, false, NULL),
  ('h13', 'Don''t You Want My Love', 'a_moody', 'alb_house_classics', 'g_house', 264, 2000, '', '_T5kGBdNiSI', '', 13, false, NULL),
  ('s01', 'Your Love Is King', 'a_sade', 'alb_sade_best', 'g_soul', 218, 1984, '', 'k1ljpLQ1V6Y', '', 1, false, NULL),
  ('s02', 'Hang On to Your Love', 'a_sade', 'alb_sade_best', 'g_soul', 238, 1984, '', 'kxNJV83EMJw', '', 2, false, NULL),
  ('s03', 'Smooth Operator', 'a_sade', 'alb_sade_best', 'g_soul', 258, 1984, '', '4TYv2PhG89A', '', 3, false, NULL),
  ('s04', 'Jezebel', 'a_sade', 'alb_sade_best', 'g_soul', 330, 1985, '', 'Y5ErvkbZ7GQ', '', 4, false, NULL),
  ('s05', 'The Sweetest Taboo', 'a_sade', 'alb_sade_best', 'g_soul', 302, 1985, '', 'kcPc18SG6uA', '', 5, false, NULL),
  ('s06', 'Is It a Crime', 'a_sade', 'alb_sade_best', 'g_soul', 422, 1985, '', 'NYz8xs163YU', '', 6, false, NULL),
  ('s07', 'Never as Good as the First Time', 'a_sade', 'alb_sade_best', 'g_soul', 235, 1986, '', 'UfzmVUrZplw', '', 7, false, NULL),
  ('s08', 'Love Is Stronger Than Pride', 'a_sade', 'alb_sade_best', 'g_soul', 259, 1988, '', '0ZARYxRmNWg', '', 8, false, NULL),
  ('s09', 'Paradise', 'a_sade', 'alb_sade_best', 'g_soul', 218, 1988, '', 'C0BLKudnyNo', '', 9, false, NULL),
  ('s10', 'Nothing Can Come Between Us', 'a_sade', 'alb_sade_best', 'g_soul', 231, 1988, '', '_oVI0GW-Xd4', '', 10, false, NULL),
  ('s11', 'No Ordinary Love', 'a_sade', 'alb_sade_best', 'g_soul', 241, 1992, '', '_WcWHZc8s2I', '', 11, false, NULL),
  ('s12', 'Like a Tattoo', 'a_sade', 'alb_sade_best', 'g_soul', 221, 1992, '', 'oP4sBeV7llE', '', 12, false, NULL),
  ('s13', 'Kiss of Life', 'a_sade', 'alb_sade_best', 'g_soul', 251, 1992, '', 'MmOau-PMWJk', '', 13, false, NULL),
  ('s14', 'Please Send Me Someone to Love', 'a_sade', 'alb_sade_best', 'g_soul', 221, 1994, '', 'yubShSla1tI', '', 14, false, NULL),
  ('s15', 'Cherish the Day', 'a_sade', 'alb_sade_best', 'g_soul', 263, 1993, '', 'pKhfoKOTwZY', '', 15, false, NULL),
  ('s16', 'Pearls', 'a_sade', 'alb_sade_best', 'g_soul', 274, 1992, '', 'lfxEbZr8Tjo', '', 16, false, NULL)
on conflict (id) do nothing;

-- Playlist pubbliche iniziali (senza account proprietario)
insert into public.playlist (id, nome, descrizione, copertina, pubblica, utente_id, data_creazione) values
  ('p1', 'I miei brani', 'Tutti i brani di JusTunes.', '', false, NULL, '2024-01-15'),
  ('p2', 'The Best of Sade', 'I 16 brani dell''album "The Best of Sade".', '', true, NULL, '2024-02-10'),
  ('p3', 'House: i migliori del mondo', 'Classici della house e i tuoi brani house.', '', true, NULL, '2024-03-05')
on conflict (id) do nothing;

-- Contenuto delle playlist
insert into public.playlist_brani (playlist_id, brano_id, posizione, data_aggiunta) values
  ('p1', 'b01', 1, '2024-01-15'),
  ('p1', 'b02', 2, '2024-01-15'),
  ('p1', 'b03', 3, '2024-01-15'),
  ('p1', 'b04', 4, '2024-01-15'),
  ('p1', 'b05', 5, '2024-01-15'),
  ('p1', 'b06', 6, '2024-01-15'),
  ('p1', 'b07', 7, '2024-01-15'),
  ('p1', 'b08', 8, '2024-01-15'),
  ('p1', 'b09', 9, '2024-01-15'),
  ('p1', 'b10', 10, '2024-01-15'),
  ('p1', 'b11', 11, '2024-01-15'),
  ('p1', 'b12', 12, '2024-01-15'),
  ('p1', 'b13', 13, '2024-01-15'),
  ('p1', 'b14', 14, '2024-01-15'),
  ('p1', 'b15', 15, '2024-01-15'),
  ('p1', 'b16', 16, '2024-01-15'),
  ('p1', 'b17', 17, '2024-01-15'),
  ('p1', 'b18', 18, '2024-01-15'),
  ('p1', 'b19', 19, '2024-01-15'),
  ('p1', 'b20', 20, '2024-01-15'),
  ('p2', 's01', 1, '2024-01-15'),
  ('p2', 's02', 2, '2024-01-15'),
  ('p2', 's03', 3, '2024-01-15'),
  ('p2', 's04', 4, '2024-01-15'),
  ('p2', 's05', 5, '2024-01-15'),
  ('p2', 's06', 6, '2024-01-15'),
  ('p2', 's07', 7, '2024-01-15'),
  ('p2', 's08', 8, '2024-01-15'),
  ('p2', 's09', 9, '2024-01-15'),
  ('p2', 's10', 10, '2024-01-15'),
  ('p2', 's11', 11, '2024-01-15'),
  ('p2', 's12', 12, '2024-01-15'),
  ('p2', 's13', 13, '2024-01-15'),
  ('p2', 's14', 14, '2024-01-15'),
  ('p2', 's15', 15, '2024-01-15'),
  ('p2', 's16', 16, '2024-01-15'),
  ('p3', 'h01', 1, '2024-01-15'),
  ('p3', 'h02', 2, '2024-01-15'),
  ('p3', 'h03', 3, '2024-01-15'),
  ('p3', 'h04', 4, '2024-01-15'),
  ('p3', 'h05', 5, '2024-01-15'),
  ('p3', 'h06', 6, '2024-01-15'),
  ('p3', 'h07', 7, '2024-01-15'),
  ('p3', 'h08', 8, '2024-01-15'),
  ('p3', 'h09', 9, '2024-01-15'),
  ('p3', 'h10', 10, '2024-01-15'),
  ('p3', 'h11', 11, '2024-01-15'),
  ('p3', 'h12', 12, '2024-01-15'),
  ('p3', 'h13', 13, '2024-01-15'),
  ('p3', 'b05', 14, '2024-01-15'),
  ('p3', 'b06', 15, '2024-01-15'),
  ('p3', 'b11', 16, '2024-01-15'),
  ('p3', 'b16', 17, '2024-01-15'),
  ('p3', 'b17', 18, '2024-01-15'),
  ('p3', 'b19', 19, '2024-01-15')
on conflict (playlist_id, brano_id) do nothing;

-- Featuring / interpreti
insert into public.interpreta (brano_id, artista_id, ruolo) values
  ('b02', 'a_aluna', 'feat.'),
  ('b03', 'a_leo_stannard', 'feat.'),
  ('b05', 'a_erik_bandt', 'feat.'),
  ('b05', 'a_leven_kali', 'feat.'),
  ('b07', 'a_solardo', 'feat.'),
  ('b08', 'a_stevie_appleton', 'feat.'),
  ('b10', 'a_marshmello', 'feat.'),
  ('b12', 'a_nathan_nicholson', 'feat.'),
  ('b13', 'a_bacole', 'feat.'),
  ('b13', 'a_kuala', 'feat.'),
  ('b14', 'a_anderson_paak', 'feat.'),
  ('b14', 'a_chika', 'feat.'),
  ('b17', 'a_jazzy', 'feat.'),
  ('b17', 'a_dod', 'feat.'),
  ('b20', 'a_amira_eldine', 'feat.')
on conflict (brano_id, artista_id) do nothing;
