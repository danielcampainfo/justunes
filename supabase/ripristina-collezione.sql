-- Ripristina "La mia collezione" (la vecchia "I miei brani") e rimuove la
-- playlist "Senza pubblicità". Eseguilo una volta nel SQL Editor di un
-- progetto già installato. È sicuro eseguirlo più volte.

-- 1. La playlist p1 torna visibile con il nome e la descrizione attuali.
update public.playlist
set nome = 'La mia collezione',
    descrizione = 'La tua raccolta personale: ogni brano parte con un solo tocco.',
    pubblica = true,
    utente_id = null
where id = 'p1';

-- Se p1 non esiste più (per esempio dopo una vecchia pulizia), ricreala.
insert into public.playlist (id, nome, descrizione, copertina, pubblica, utente_id, data_creazione)
select 'p1', 'La mia collezione',
       'La tua raccolta personale: ogni brano parte con un solo tocco.',
       '', true, null, '2024-01-15'
where not exists (select 1 from public.playlist where id = 'p1');

-- 2. La collezione contiene esattamente i 20 brani inclusi b01-b20.
delete from public.playlist_brani where playlist_id = 'p1';

insert into public.playlist_brani (playlist_id, brano_id, posizione, data_aggiunta)
select 'p1', b.id, row_number() over (order by b.id), '2024-01-15'
from public.brani b
where b.id in ('b01','b02','b03','b04','b05','b06','b07','b08','b09','b10',
               'b11','b12','b13','b14','b15','b16','b17','b18','b19','b20')
on conflict (playlist_id, brano_id) do nothing;

-- 3. Elimina la vecchia playlist "Senza pubblicità" e le sue righe.
delete from public.playlist_brani
where playlist_id = 'p6'
   or playlist_id in (select id from public.playlist where lower(nome) like 'senza pubblicit%');

delete from public.playlist
where id = 'p6'
   or lower(nome) like 'senza pubblicit%';
