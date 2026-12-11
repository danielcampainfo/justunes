-- =====================================================================
-- JusTunes - catalogo 2026: Neffa, hit del momento e brani Audius
-- Eseguire nel SQL Editor del progetto Supabase già installato.
-- Aggiunge la colonna audius_id e i nuovi dati senza toccare gli account.
-- =====================================================================
alter table public.brani add column if not exists audius_id text;
insert into public.generi (id, nome, descrizione, colore) values
  ('g_hip_hop', 'Hip hop', 'Hip hop e rap, dalle origini al presente.', '#6b4630'),
  ('g_trap', 'Trap', 'Trap e urban italiano contemporaneo.', '#7f5539')
on conflict (id) do nothing;

insert into public.etichette (id, nome, paese, anno_fondazione) values
  ('l_blackout', 'Black Out', 'Italia', 1980)
on conflict (id) do nothing;

insert into public.artisti (id, nome, biografia, immagine_profilo_url, paese, tipo) values
  ('a_neffa', 'Neffa', 'Rapper, cantautore e produttore italiano, pioniere dell''hip hop italiano.', '', 'Italia', 'solista'),
  ('a_sfera_ebbasta', 'Sfera Ebbasta', 'Rapper e trapper italiano, tra gli artisti più ascoltati in Italia.', '', 'Italia', 'solista'),
  ('a_geolier', 'Geolier', 'Rapper italiano della scena napoletana.', '', 'Italia', 'solista'),
  ('a_kid_yugi', 'Kid Yugi', 'Rapper italiano.', '', 'Italia', 'solista'),
  ('a_alfa', 'Alfa', 'Cantautore e rapper italiano.', '', 'Italia', 'solista'),
  ('a_fer_bronckers', 'Fer Bronckers', 'Producer e DJ techno sulla piattaforma Audius.', '', '', 'solista'),
  ('a_santoritmo', 'SantoRitmo', 'Artista tech house sulla piattaforma Audius.', '', '', 'solista'),
  ('a_false_dawn', 'False Dawn', 'Progetto electronic sulla piattaforma Audius.', '', '', 'gruppo'),
  ('a_grixxly', 'Grixxly', 'Artista hip-hop sulla piattaforma Audius.', '', '', 'solista'),
  ('a_avvz', 'Avvz', 'Producer electronic sulla piattaforma Audius.', '', '', 'solista'),
  ('a_beetlejuke', 'Beetlejuke', 'Producer e DJ sulla piattaforma Audius.', '', '', 'solista'),
  ('a_craymak', 'CRaymak', 'Producer future bass sulla piattaforma Audius.', '', '', 'solista'),
  ('a_isaak', 'isaak', 'Artista electronic sulla piattaforma Audius.', '', '', 'solista')
on conflict (id) do nothing;

insert into public.album (id, titolo, artista_id, etichetta_id, anno, tipo, copertina) values
  ('alb_neffa_dopa', 'Neffa & i messaggeri della dopa', 'a_neffa', 'l_blackout', 1996, 'album', ''),
  ('alb_hit_01', 'Victory Lap (feat. Shiva, Geolier)', 'a_sfera_ebbasta', NULL, 2026, 'singolo', ''),
  ('alb_hit_02', '800 cv', 'a_sfera_ebbasta', NULL, 2026, 'singolo', ''),
  ('alb_hit_03', 'Non guardarmi così', 'a_sfera_ebbasta', NULL, 2026, 'singolo', ''),
  ('alb_hit_04', 'Purosangue', 'a_sfera_ebbasta', NULL, 2026, 'singolo', ''),
  ('alb_hit_05', 'Lontano', 'a_sfera_ebbasta', NULL, 2026, 'singolo', ''),
  ('alb_hit_06', 'Account', 'a_sfera_ebbasta', NULL, 2026, 'singolo', ''),
  ('alb_hit_07', 'Moonlight (feat. Tony Boy)', 'a_sfera_ebbasta', NULL, 2026, 'singolo', ''),
  ('alb_hit_08', 'CANZONE D''AMORE', 'a_geolier', NULL, 2026, 'singolo', ''),
  ('alb_hit_09', '2 GIORNI DI FILA (feat. Sfera Ebbasta, ANNA)', 'a_geolier', NULL, 2026, 'singolo', ''),
  ('alb_hit_10', 'Sentire La Musica', 'a_kid_yugi', NULL, 2026, 'singolo', ''),
  ('alb_hit_11', 'Eri solo da incontrare', 'a_alfa', NULL, 2026, 'singolo', ''),
  ('alb_hit_12', 'Ti soffro', 'a_sfera_ebbasta', NULL, 2026, 'singolo', ''),
  ('alb_hit_13', 'Comethe (feat. Pyrex)', 'a_sfera_ebbasta', NULL, 2026, 'singolo', ''),
  ('alb_hit_14', 'PER NOI (feat. Achille Lauro)', 'a_geolier', NULL, 2026, 'singolo', ''),
  ('alb_aud_01', 'Drunken Banana', 'a_fer_bronckers', NULL, 2026, 'singolo', 'https://v.monophonic.digital/content/baeaaaiqsebmjdb4yua6lkwcvv47awnhyji2r3k5d3ca5lnh7h2lerer2yas6q/480x480.jpg'),
  ('alb_aud_02', 'One More Time', 'a_santoritmo', NULL, 2026, 'singolo', 'https://v.monophonic.digital/content/baeaaaiqsea63qaabtpjaarzix4mqi7z2olw2ywviej767gefbdp4wzpsx4ji2/480x480.jpg'),
  ('alb_aud_03', 'Off Kilter (Audius Exclusive)', 'a_false_dawn', NULL, 2026, 'singolo', 'https://val004.open-audio-validator.com/content/baeaaaiqsedrs5upt6xptw5ip6zjih5zwtgcijtfy3fpv27ac5ztc77dbtrbry/480x480.jpg'),
  ('alb_aud_04', 'Bear In Mind (feat. The BloodFunks)', 'a_grixxly', NULL, 2026, 'singolo', 'https://audius-content-7.figment.io/content/baeaaaiqsecqvnoyj7ok3wpgxnihmdrhl6jaddqfr3mowhysgsaden4i3uyfj2/480x480.jpg'),
  ('alb_aud_05', 'LIKE THIS', 'a_avvz', NULL, 2026, 'singolo', 'https://val019.open-audio-validator.com/content/baeaaaiqseba2n57qf3x4uja4bvn4wmz33mkqjcnknochhxvdcy6mctdqcaaq2/480x480.jpg'),
  ('alb_aud_06', 'Som de Rua (feat. MC Saci)', 'a_beetlejuke', NULL, 2026, 'singolo', 'https://audius-creator-4.theblueprint.xyz/content/baeaaaiqsea2jefoikyleoamehniuzx754kbpb3wzp3whnopfnxnwdlhja4t2o/480x480.jpg'),
  ('alb_aud_07', 'Don''t Let Me Go (Bmore Club)', 'a_beetlejuke', NULL, 2026, 'singolo', 'https://v.monophonic.digital/content/baeaaaiqseaf3opfnoww4filibluuhmjluiyutzjzlum6zsa7y4vhhydtupg4e/480x480.jpg'),
  ('alb_aud_08', 'ENTROPY (feat. SYKES)', 'a_craymak', NULL, 2026, 'singolo', 'https://v.monophonic.digital/content/baeaaaiqseb2sctgf4hzd54fu4ch4cig5ia3skn65yfyk6xsefl7vsd4npgv7i/480x480.jpg'),
  ('alb_aud_09', 'honey', 'a_isaak', NULL, 2026, 'singolo', 'https://v.monophonic.digital/content/baeaaaiqseczx34ajgw2ctwe2msou7ohfs4atkmmmkisx7mrxw6o5jahp72t5i/480x480.jpg'),
  ('alb_aud_10', 'Jump In', 'a_avvz', NULL, 2026, 'singolo', 'https://val001.open-audio-validator.com/content/baeaaaiqsec2rqsgpjp6kuu2yldo73jfmreccxl54sotaqu2wogr3i7qg2khvk/480x480.jpg')
on conflict (id) do nothing;

insert into public.brani (id, titolo, artista_id, album_id, genere_id, durata_secondi, anno_pubblicazione, url_file_audio, youtube_id, audius_id, copertina, numero_traccia, esplicito, bpm) values
  ('b_neffa_01', 'Dopamina', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 101, 1996, '', 'BT3WWJkyjoU', NULL, '', 1, false, NULL),
  ('b_neffa_02', 'In linea', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 282, 1996, '', 'w_yq-QwJ4-8', NULL, '', 2, false, NULL),
  ('b_neffa_03', 'Aspettando il sole (feat. Giuliano Palma)', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 301, 1996, '', 'WOhYgqGjwIs', NULL, '', 3, false, NULL),
  ('b_neffa_04', 'Wicked Man', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 116, 1996, '', 'liPDizQ8WdQ', NULL, '', 4, false, NULL),
  ('b_neffa_05', 'Puoi sentire il funk (feat. Dre Love)', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 250, 1996, '', 'F5dnZHzdpC0', NULL, '', 5, false, NULL),
  ('b_neffa_06', 'La ballotta', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 321, 1996, '', 'KmG96DUY_QQ', NULL, '', 6, false, NULL),
  ('b_neffa_07', 'I messaggeri pt. 1 (feat. Phase II, Kaos, Dre Love, DJ Lugi, Esa)', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 310, 1996, '', '885SkFKbuJ0', NULL, '', 7, false, NULL),
  ('b_neffa_08', 'Solo un altro giorno (feat. Elise)', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 315, 1996, '', 'VfM8pqlk-AU', NULL, '', 8, false, NULL),
  ('b_neffa_09', 'Crociera', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 37, 1996, '', '166lj4mlXlc', NULL, '', 9, false, NULL),
  ('b_neffa_10', 'To the Death (feat. Phase II, Sean)', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 273, 1996, '', '4RhAY2T18aQ', NULL, '', 10, false, NULL),
  ('b_neffa_11', 'I fieri BBoyz (feat. Kaos)', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 213, 1996, '', 'KLlIfJZd-IA', NULL, '', 11, false, NULL),
  ('b_neffa_12', 'Il funk dopo la morte', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 34, 1996, '', 'bqjwBaoZdiU', NULL, '', 12, false, NULL),
  ('b_neffa_13', 'I messaggeri pt. 2 (feat. Storyteller, DJ Gruff, F.C.E, TopCat, Fede, LeftSide, P.P.T., Cenzou)', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 433, 1996, '', 'w2SjbTjoqrc', NULL, '', 13, false, NULL),
  ('b_neffa_14', 'El chico loco', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 280, 1996, '', '_Wxjc9MKWzI', NULL, '', 14, false, NULL),
  ('b_neffa_15', 'Lo spirito della dopa', 'a_neffa', 'alb_neffa_dopa', 'g_hip_hop', 283, 1996, '', 'V2wFI_DRYhk', NULL, '', 15, false, NULL),
  ('b_hit_01', 'Victory Lap (feat. Shiva, Geolier)', 'a_sfera_ebbasta', 'alb_hit_01', 'g_trap', 212, 2026, '', 'qZcnBdXVb6Q', NULL, '', 1, false, NULL),
  ('b_hit_02', '800 cv', 'a_sfera_ebbasta', 'alb_hit_02', 'g_trap', 201, 2026, '', '3jtSy0vYpJ0', NULL, '', 1, false, NULL),
  ('b_hit_03', 'Non guardarmi così', 'a_sfera_ebbasta', 'alb_hit_03', 'g_trap', 200, 2026, '', 'meLxYHR9k7U', NULL, '', 1, false, NULL),
  ('b_hit_04', 'Purosangue', 'a_sfera_ebbasta', 'alb_hit_04', 'g_trap', 228, 2026, '', 'jXKYTBJG2ok', NULL, '', 1, false, NULL),
  ('b_hit_05', 'Lontano', 'a_sfera_ebbasta', 'alb_hit_05', 'g_trap', 238, 2026, '', 'PshqcQwshdU', NULL, '', 1, false, NULL),
  ('b_hit_06', 'Account', 'a_sfera_ebbasta', 'alb_hit_06', 'g_trap', 163, 2026, '', 'aof2ZPGPDng', NULL, '', 1, false, NULL),
  ('b_hit_07', 'Moonlight (feat. Tony Boy)', 'a_sfera_ebbasta', 'alb_hit_07', 'g_trap', 194, 2026, '', 'tEC8iVRpO_k', NULL, '', 1, false, NULL),
  ('b_hit_08', 'CANZONE D''AMORE', 'a_geolier', 'alb_hit_08', 'g_trap', 182, 2026, '', 'BocD68vPpgA', NULL, '', 1, false, NULL),
  ('b_hit_09', '2 GIORNI DI FILA (feat. Sfera Ebbasta, ANNA)', 'a_geolier', 'alb_hit_09', 'g_trap', 213, 2026, '', 'DARaCthndZU', NULL, '', 1, false, NULL),
  ('b_hit_10', 'Sentire La Musica', 'a_kid_yugi', 'alb_hit_10', 'g_trap', 207, 2026, '', 'S8oUoa0pwpo', NULL, '', 1, false, NULL),
  ('b_hit_11', 'Eri solo da incontrare', 'a_alfa', 'alb_hit_11', 'g_pop', 182, 2026, '', 'da88-tCYSqg', NULL, '', 1, false, NULL),
  ('b_hit_12', 'Ti soffro', 'a_sfera_ebbasta', 'alb_hit_12', 'g_trap', 173, 2026, '', 'I5yVcg70RhE', NULL, '', 1, false, NULL),
  ('b_hit_13', 'Comethe (feat. Pyrex)', 'a_sfera_ebbasta', 'alb_hit_13', 'g_trap', 221, 2026, '', 'SPXGaov8how', NULL, '', 1, false, NULL),
  ('b_hit_14', 'PER NOI (feat. Achille Lauro)', 'a_geolier', 'alb_hit_14', 'g_trap', 231, 2026, '', 'XgTSQwZcHH8', NULL, '', 1, false, NULL),
  ('b_aud_01', 'Drunken Banana', 'a_fer_bronckers', 'alb_aud_01', 'g_electronic', 298, 2026, '', NULL, 'mRqz49r', 'https://v.monophonic.digital/content/baeaaaiqsebmjdb4yua6lkwcvv47awnhyji2r3k5d3ca5lnh7h2lerer2yas6q/480x480.jpg', 1, false, NULL),
  ('b_aud_02', 'One More Time', 'a_santoritmo', 'alb_aud_02', 'g_house', 180, 2026, '', NULL, 'NR8EjJx', 'https://v.monophonic.digital/content/baeaaaiqsea63qaabtpjaarzix4mqi7z2olw2ywviej767gefbdp4wzpsx4ji2/480x480.jpg', 1, false, NULL),
  ('b_aud_03', 'Off Kilter (Audius Exclusive)', 'a_false_dawn', 'alb_aud_03', 'g_electronic', 87, 2026, '', NULL, 'BRdzZwJ', 'https://val004.open-audio-validator.com/content/baeaaaiqsedrs5upt6xptw5ip6zjih5zwtgcijtfy3fpv27ac5ztc77dbtrbry/480x480.jpg', 1, false, NULL),
  ('b_aud_04', 'Bear In Mind (feat. The BloodFunks)', 'a_grixxly', 'alb_aud_04', 'g_hip_hop', 214, 2026, '', NULL, 'x5Bm6a3', 'https://audius-content-7.figment.io/content/baeaaaiqsecqvnoyj7ok3wpgxnihmdrhl6jaddqfr3mowhysgsaden4i3uyfj2/480x480.jpg', 1, false, NULL),
  ('b_aud_05', 'LIKE THIS', 'a_avvz', 'alb_aud_05', 'g_electronic', 136, 2026, '', NULL, 'QRz1mrW', 'https://val019.open-audio-validator.com/content/baeaaaiqseba2n57qf3x4uja4bvn4wmz33mkqjcnknochhxvdcy6mctdqcaaq2/480x480.jpg', 1, false, NULL),
  ('b_aud_06', 'Som de Rua (feat. MC Saci)', 'a_beetlejuke', 'alb_aud_06', 'g_electronic', 155, 2026, '', NULL, 'pVxdKN5', 'https://audius-creator-4.theblueprint.xyz/content/baeaaaiqsea2jefoikyleoamehniuzx754kbpb3wzp3whnopfnxnwdlhja4t2o/480x480.jpg', 1, false, NULL),
  ('b_aud_07', 'Don''t Let Me Go (Bmore Club)', 'a_beetlejuke', 'alb_aud_07', 'g_electronic', 183, 2026, '', NULL, 'NorPwzN', 'https://v.monophonic.digital/content/baeaaaiqseaf3opfnoww4filibluuhmjluiyutzjzlum6zsa7y4vhhydtupg4e/480x480.jpg', 1, false, NULL),
  ('b_aud_08', 'ENTROPY (feat. SYKES)', 'a_craymak', 'alb_aud_08', 'g_electronic', 207, 2026, '', NULL, '64Q4wzb', 'https://v.monophonic.digital/content/baeaaaiqseb2sctgf4hzd54fu4ch4cig5ia3skn65yfyk6xsefl7vsd4npgv7i/480x480.jpg', 1, false, NULL),
  ('b_aud_09', 'honey', 'a_isaak', 'alb_aud_09', 'g_electronic', 266, 2026, '', NULL, '35a9O3M', 'https://v.monophonic.digital/content/baeaaaiqseczx34ajgw2ctwe2msou7ohfs4atkmmmkisx7mrxw6o5jahp72t5i/480x480.jpg', 1, false, NULL),
  ('b_aud_10', 'Jump In', 'a_avvz', 'alb_aud_10', 'g_electronic', 135, 2026, '', NULL, '2lajGWK', 'https://val001.open-audio-validator.com/content/baeaaaiqsec2rqsgpjp6kuu2yldo73jfmreccxl54sotaqu2wogr3i7qg2khvk/480x480.jpg', 1, false, NULL)
on conflict (id) do nothing;

insert into public.playlist (id, nome, descrizione, copertina, pubblica, utente_id, data_creazione) values
  ('p1', 'La mia collezione', 'La tua raccolta personale: ogni brano parte con un solo tocco.', '', true, NULL, '2024-01-15'),
  ('p4', 'Neffa & i messaggeri della dopa', 'L''album di debutto di Neffa, 15 tracce.', '', true, NULL, '2026-12-04'),
  ('p5', 'Hit del momento', 'Le canzoni più ascoltate in Italia su Spotify il 2 dicembre 2026.', '', true, NULL, '2026-12-04')
on conflict (id) do nothing;

-- Su un database già installato p1 esiste ancora come "I miei brani":
-- riportala al nome e alla visibilità attuali senza perdere i brani.
update public.playlist set nome = 'La mia collezione',
  descrizione = 'La tua raccolta personale: ogni brano parte con un solo tocco.',
  pubblica = true, utente_id = null
where id = 'p1';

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
  ('p4', 'b_neffa_01', 1, '2026-12-04'),
  ('p4', 'b_neffa_02', 2, '2026-12-04'),
  ('p4', 'b_neffa_03', 3, '2026-12-04'),
  ('p4', 'b_neffa_04', 4, '2026-12-04'),
  ('p4', 'b_neffa_05', 5, '2026-12-04'),
  ('p4', 'b_neffa_06', 6, '2026-12-04'),
  ('p4', 'b_neffa_07', 7, '2026-12-04'),
  ('p4', 'b_neffa_08', 8, '2026-12-04'),
  ('p4', 'b_neffa_09', 9, '2026-12-04'),
  ('p4', 'b_neffa_10', 10, '2026-12-04'),
  ('p4', 'b_neffa_11', 11, '2026-12-04'),
  ('p4', 'b_neffa_12', 12, '2026-12-04'),
  ('p4', 'b_neffa_13', 13, '2026-12-04'),
  ('p4', 'b_neffa_14', 14, '2026-12-04'),
  ('p4', 'b_neffa_15', 15, '2026-12-04'),
  ('p5', 'b_hit_01', 1, '2026-12-04'),
  ('p5', 'b_hit_02', 2, '2026-12-04'),
  ('p5', 'b_hit_03', 3, '2026-12-04'),
  ('p5', 'b_hit_04', 4, '2026-12-04'),
  ('p5', 'b_hit_05', 5, '2026-12-04'),
  ('p5', 'b_hit_06', 6, '2026-12-04'),
  ('p5', 'b_hit_07', 7, '2026-12-04'),
  ('p5', 'b_hit_08', 8, '2026-12-04'),
  ('p5', 'b_hit_09', 9, '2026-12-04'),
  ('p5', 'b_hit_10', 10, '2026-12-04'),
  ('p5', 'b_hit_11', 11, '2026-12-04'),
  ('p5', 'b_hit_12', 12, '2026-12-04'),
  ('p5', 'b_hit_13', 13, '2026-12-04'),
  ('p5', 'b_hit_14', 14, '2026-12-04')
on conflict (playlist_id, brano_id) do nothing;

-- Collega i file audio locali (78 brani) al catalogo.
-- I percorsi sono relativi alla cartella pubblicata su GitHub Pages.
update public.brani set url_file_audio = 'audio/h01.m4a' where id = 'h01';
update public.brani set url_file_audio = 'audio/h02.m4a' where id = 'h02';
update public.brani set url_file_audio = 'audio/h03.m4a' where id = 'h03';
update public.brani set url_file_audio = 'audio/h04.m4a' where id = 'h04';
update public.brani set url_file_audio = 'audio/h05.m4a' where id = 'h05';
update public.brani set url_file_audio = 'audio/h06.m4a' where id = 'h06';
update public.brani set url_file_audio = 'audio/h07.m4a' where id = 'h07';
update public.brani set url_file_audio = 'audio/h08.m4a' where id = 'h08';
update public.brani set url_file_audio = 'audio/h09.m4a' where id = 'h09';
update public.brani set url_file_audio = 'audio/h10.m4a' where id = 'h10';
update public.brani set url_file_audio = 'audio/h11.m4a' where id = 'h11';
update public.brani set url_file_audio = 'audio/h12.m4a' where id = 'h12';
update public.brani set url_file_audio = 'audio/h13.m4a' where id = 'h13';
update public.brani set url_file_audio = 'audio/s01.m4a' where id = 's01';
update public.brani set url_file_audio = 'audio/s02.m4a' where id = 's02';
update public.brani set url_file_audio = 'audio/s03.m4a' where id = 's03';
update public.brani set url_file_audio = 'audio/s04.m4a' where id = 's04';
update public.brani set url_file_audio = 'audio/s05.m4a' where id = 's05';
update public.brani set url_file_audio = 'audio/s06.m4a' where id = 's06';
update public.brani set url_file_audio = 'audio/s07.m4a' where id = 's07';
update public.brani set url_file_audio = 'audio/s08.m4a' where id = 's08';
update public.brani set url_file_audio = 'audio/s09.m4a' where id = 's09';
update public.brani set url_file_audio = 'audio/s10.m4a' where id = 's10';
update public.brani set url_file_audio = 'audio/s11.m4a' where id = 's11';
update public.brani set url_file_audio = 'audio/s12.m4a' where id = 's12';
update public.brani set url_file_audio = 'audio/s13.m4a' where id = 's13';
update public.brani set url_file_audio = 'audio/s14.m4a' where id = 's14';
update public.brani set url_file_audio = 'audio/s15.m4a' where id = 's15';
update public.brani set url_file_audio = 'audio/s16.m4a' where id = 's16';
update public.brani set url_file_audio = 'audio/b_neffa_01.m4a' where id = 'b_neffa_01';
update public.brani set url_file_audio = 'audio/b_neffa_02.m4a' where id = 'b_neffa_02';
update public.brani set url_file_audio = 'audio/b_neffa_03.m4a' where id = 'b_neffa_03';
update public.brani set url_file_audio = 'audio/b_neffa_04.m4a' where id = 'b_neffa_04';
update public.brani set url_file_audio = 'audio/b_neffa_05.m4a' where id = 'b_neffa_05';
update public.brani set url_file_audio = 'audio/b_neffa_06.m4a' where id = 'b_neffa_06';
update public.brani set url_file_audio = 'audio/b_neffa_07.m4a' where id = 'b_neffa_07';
update public.brani set url_file_audio = 'audio/b_neffa_08.m4a' where id = 'b_neffa_08';
update public.brani set url_file_audio = 'audio/b_neffa_09.m4a' where id = 'b_neffa_09';
update public.brani set url_file_audio = 'audio/b_neffa_10.m4a' where id = 'b_neffa_10';
update public.brani set url_file_audio = 'audio/b_neffa_11.m4a' where id = 'b_neffa_11';
update public.brani set url_file_audio = 'audio/b_neffa_12.m4a' where id = 'b_neffa_12';
update public.brani set url_file_audio = 'audio/b_neffa_13.m4a' where id = 'b_neffa_13';
update public.brani set url_file_audio = 'audio/b_neffa_14.m4a' where id = 'b_neffa_14';
update public.brani set url_file_audio = 'audio/b_neffa_15.m4a' where id = 'b_neffa_15';
update public.brani set url_file_audio = 'audio/b_hit_01.m4a' where id = 'b_hit_01';
update public.brani set url_file_audio = 'audio/b_hit_02.m4a' where id = 'b_hit_02';
update public.brani set url_file_audio = 'audio/b_hit_03.m4a' where id = 'b_hit_03';
update public.brani set url_file_audio = 'audio/b_hit_04.m4a' where id = 'b_hit_04';
update public.brani set url_file_audio = 'audio/b_hit_05.m4a' where id = 'b_hit_05';
update public.brani set url_file_audio = 'audio/b_hit_06.m4a' where id = 'b_hit_06';
update public.brani set url_file_audio = 'audio/b_hit_07.m4a' where id = 'b_hit_07';
update public.brani set url_file_audio = 'audio/b_hit_08.m4a' where id = 'b_hit_08';
update public.brani set url_file_audio = 'audio/b_hit_09.m4a' where id = 'b_hit_09';
update public.brani set url_file_audio = 'audio/b_hit_10.m4a' where id = 'b_hit_10';
update public.brani set url_file_audio = 'audio/b_hit_11.m4a' where id = 'b_hit_11';
update public.brani set url_file_audio = 'audio/b_hit_12.m4a' where id = 'b_hit_12';
update public.brani set url_file_audio = 'audio/b_hit_13.m4a' where id = 'b_hit_13';
update public.brani set url_file_audio = 'audio/b_hit_14.m4a' where id = 'b_hit_14';
