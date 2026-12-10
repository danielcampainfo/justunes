-- Rimuove le playlist non più usate dall'app:
--   p1 "I miei brani"      → sostituita dalla pagina Preferiti dell'account
--   p6 "Senza pubblicità"  → non serve più: tutto il catalogo è senza pubblicità
--
-- Eseguilo una volta nel SQL Editor di un progetto già installato. Su un
-- progetto nuovo non serve: schema.sql e seed.sql non le creano più.

delete from public.playlist_brani where playlist_id in ('p1', 'p6');
delete from public.playlist where id in ('p1', 'p6');
