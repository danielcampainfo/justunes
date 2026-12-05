"""Aggiunge al catalogo JusTunes:
- album Neffa & i messaggeri della dopa (1996, 15 tracce)
- 14 hit della classifica Spotify Italia del 2/12/2026
- 10 brani Audius riproducibili senza pubblicità
- playlist p4 (Neffa), p5 (Hit del momento), p6 (Senza pubblicità)

Aggiorna i JSON in data/ e genera supabase/aggiungi-catalogo-2026.sql.
Eseguire una sola volta: lo script non duplica gli ID già presenti.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT_SQL = ROOT / "supabase" / "aggiungi-catalogo-2026.sql"
OGGI = "2026-12-04"


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def save(name, rows):
    (DATA / name).write_text(
        json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def append_unique(rows, new_rows, key="id"):
    keyfn = key if callable(key) else (lambda r: str(r.get(key)))
    known = {keyfn(r) for r in rows}
    added = []
    for r in new_rows:
        k = keyfn(r)
        if k not in known:
            rows.append(r)
            known.add(k)
            added.append(r)
    return added


def q(value):
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


def insert_sql(table, columns, rows, conflict):
    if not rows:
        return ""
    values = ",\n".join(
        "  (" + ", ".join(q(r.get(c)) for c in columns) + ")" for r in rows
    )
    return (
        f"insert into public.{table} ({', '.join(columns)}) values\n"
        f"{values}\n"
        f"on conflict ({conflict}) do nothing;\n"
    )


# ---------------------------------------------------------------------------
# Caricamento dati esistenti
# ---------------------------------------------------------------------------
generi = load("generi.json")
etichette = load("etichette.json")
artisti = load("artisti.json")
album = load("album.json")
brani = load("brani.json")
playlist = load("playlist.json")
playlist_brani = load("playlist_brani.json")

for b in brani:
    b.setdefault("audius_id", "")
    b.setdefault("file", "")
    b.setdefault("youtube_id", "")

# ---------------------------------------------------------------------------
# Nuovi generi ed etichette
# ---------------------------------------------------------------------------
nuovi_generi = [
    {"id": "g_hip_hop", "nome": "Hip hop", "descrizione": "Hip hop e rap, dalle origini al presente.", "colore": "#6b4630"},
    {"id": "g_trap", "nome": "Trap", "descrizione": "Trap e urban italiano contemporaneo.", "colore": "#7f5539"},
]
nuove_etichette = [
    {"id": "l_blackout", "nome": "Black Out", "paese": "Italia", "anno_fondazione": 1980},
]

# ---------------------------------------------------------------------------
# Artisti
# ---------------------------------------------------------------------------
nuovi_artisti = [
    {"id": "a_neffa", "nome": "Neffa", "paese": "Italia", "tipo": "solista",
     "bio": "Rapper, cantautore e produttore italiano, pioniere dell'hip hop italiano.", "foto": ""},
    {"id": "a_sfera_ebbasta", "nome": "Sfera Ebbasta", "paese": "Italia", "tipo": "solista",
     "bio": "Rapper e trapper italiano, tra gli artisti più ascoltati in Italia.", "foto": ""},
    {"id": "a_geolier", "nome": "Geolier", "paese": "Italia", "tipo": "solista",
     "bio": "Rapper italiano della scena napoletana.", "foto": ""},
    {"id": "a_kid_yugi", "nome": "Kid Yugi", "paese": "Italia", "tipo": "solista",
     "bio": "Rapper italiano.", "foto": ""},
    {"id": "a_alfa", "nome": "Alfa", "paese": "Italia", "tipo": "solista",
     "bio": "Cantautore e rapper italiano.", "foto": ""},
    {"id": "a_fer_bronckers", "nome": "Fer Bronckers", "paese": "", "tipo": "solista",
     "bio": "Producer e DJ techno sulla piattaforma Audius.", "foto": ""},
    {"id": "a_santoritmo", "nome": "SantoRitmo", "paese": "", "tipo": "solista",
     "bio": "Artista tech house sulla piattaforma Audius.", "foto": ""},
    {"id": "a_false_dawn", "nome": "False Dawn", "paese": "", "tipo": "gruppo",
     "bio": "Progetto electronic sulla piattaforma Audius.", "foto": ""},
    {"id": "a_grixxly", "nome": "Grixxly", "paese": "", "tipo": "solista",
     "bio": "Artista hip-hop sulla piattaforma Audius.", "foto": ""},
    {"id": "a_avvz", "nome": "Avvz", "paese": "", "tipo": "solista",
     "bio": "Producer electronic sulla piattaforma Audius.", "foto": ""},
    {"id": "a_beetlejuke", "nome": "Beetlejuke", "paese": "", "tipo": "solista",
     "bio": "Producer e DJ sulla piattaforma Audius.", "foto": ""},
    {"id": "a_craymak", "nome": "CRaymak", "paese": "", "tipo": "solista",
     "bio": "Producer future bass sulla piattaforma Audius.", "foto": ""},
    {"id": "a_isaak", "nome": "isaak", "paese": "", "tipo": "solista",
     "bio": "Artista electronic sulla piattaforma Audius.", "foto": ""},
]

# ---------------------------------------------------------------------------
# Album
# ---------------------------------------------------------------------------
nuovi_album = [
    {"id": "alb_neffa_dopa", "titolo": "Neffa & i messaggeri della dopa", "artista_id": "a_neffa",
     "etichetta_id": "l_blackout", "anno": 1996, "tipo": "album", "copertina": ""},
]

# ---------------------------------------------------------------------------
# Brani
# ---------------------------------------------------------------------------
neffa_tracks = [
    ("Dopamina", "BT3WWJkyjoU", 101),
    ("In linea", "w_yq-QwJ4-8", 282),
    ("Aspettando il sole (feat. Giuliano Palma)", "WOhYgqGjwIs", 301),
    ("Wicked Man", "liPDizQ8WdQ", 116),
    ("Puoi sentire il funk (feat. Dre Love)", "F5dnZHzdpC0", 250),
    ("La ballotta", "KmG96DUY_QQ", 321),
    ("I messaggeri pt. 1 (feat. Phase II, Kaos, Dre Love, DJ Lugi, Esa)", "885SkFKbuJ0", 310),
    ("Solo un altro giorno (feat. Elise)", "VfM8pqlk-AU", 315),
    ("Crociera", "166lj4mlXlc", 37),
    ("To the Death (feat. Phase II, Sean)", "4RhAY2T18aQ", 273),
    ("I fieri BBoyz (feat. Kaos)", "KLlIfJZd-IA", 213),
    ("Il funk dopo la morte", "bqjwBaoZdiU", 34),
    ("I messaggeri pt. 2 (feat. Storyteller, DJ Gruff, F.C.E, TopCat, Fede, LeftSide, P.P.T., Cenzou)", "w2SjbTjoqrc", 433),
    ("El chico loco", "_Wxjc9MKWzI", 280),
    ("Lo spirito della dopa", "V2wFI_DRYhk", 283),
]

hits = [
    ("Victory Lap (feat. Shiva, Geolier)", "Sfera Ebbasta", "qZcnBdXVb6Q", 212, "g_trap"),
    ("800 cv", "Sfera Ebbasta", "3jtSy0vYpJ0", 201, "g_trap"),
    ("Non guardarmi così", "Sfera Ebbasta", "meLxYHR9k7U", 200, "g_trap"),
    ("Purosangue", "Sfera Ebbasta", "jXKYTBJG2ok", 228, "g_trap"),
    ("Lontano", "Sfera Ebbasta", "PshqcQwshdU", 238, "g_trap"),
    ("Account", "Sfera Ebbasta", "aof2ZPGPDng", 163, "g_trap"),
    ("Moonlight (feat. Tony Boy)", "Sfera Ebbasta", "tEC8iVRpO_k", 194, "g_trap"),
    ("CANZONE D'AMORE", "Geolier", "BocD68vPpgA", 182, "g_trap"),
    ("2 GIORNI DI FILA (feat. Sfera Ebbasta, ANNA)", "Geolier", "DARaCthndZU", 213, "g_trap"),
    ("Sentire La Musica", "Kid Yugi", "S8oUoa0pwpo", 207, "g_trap"),
    ("Eri solo da incontrare", "Alfa", "da88-tCYSqg", 182, "g_pop"),
    ("Ti soffro", "Sfera Ebbasta", "I5yVcg70RhE", 173, "g_trap"),
    ("Comethe (feat. Pyrex)", "Sfera Ebbasta", "SPXGaov8how", 221, "g_trap"),
    ("PER NOI (feat. Achille Lauro)", "Geolier", "XgTSQwZcHH8", 231, "g_trap"),
]

audius_tracks = [
    ("Drunken Banana", "Fer Bronckers", "mRqz49r", 298, "g_electronic",
     "https://v.monophonic.digital/content/baeaaaiqsebmjdb4yua6lkwcvv47awnhyji2r3k5d3ca5lnh7h2lerer2yas6q/480x480.jpg"),
    ("One More Time", "SantoRitmo", "NR8EjJx", 180, "g_house",
     "https://v.monophonic.digital/content/baeaaaiqsea63qaabtpjaarzix4mqi7z2olw2ywviej767gefbdp4wzpsx4ji2/480x480.jpg"),
    ("Off Kilter (Audius Exclusive)", "False Dawn", "BRdzZwJ", 87, "g_electronic",
     "https://val004.open-audio-validator.com/content/baeaaaiqsedrs5upt6xptw5ip6zjih5zwtgcijtfy3fpv27ac5ztc77dbtrbry/480x480.jpg"),
    ("Bear In Mind (feat. The BloodFunks)", "Grixxly", "x5Bm6a3", 214, "g_hip_hop",
     "https://audius-content-7.figment.io/content/baeaaaiqsecqvnoyj7ok3wpgxnihmdrhl6jaddqfr3mowhysgsaden4i3uyfj2/480x480.jpg"),
    ("LIKE THIS", "Avvz", "QRz1mrW", 136, "g_electronic",
     "https://val019.open-audio-validator.com/content/baeaaaiqseba2n57qf3x4uja4bvn4wmz33mkqjcnknochhxvdcy6mctdqcaaq2/480x480.jpg"),
    ("Som de Rua (feat. MC Saci)", "Beetlejuke", "pVxdKN5", 155, "g_electronic",
     "https://audius-creator-4.theblueprint.xyz/content/baeaaaiqsea2jefoikyleoamehniuzx754kbpb3wzp3whnopfnxnwdlhja4t2o/480x480.jpg"),
    ("Don't Let Me Go (Bmore Club)", "Beetlejuke", "NorPwzN", 183, "g_electronic",
     "https://v.monophonic.digital/content/baeaaaiqseaf3opfnoww4filibluuhmjluiyutzjzlum6zsa7y4vhhydtupg4e/480x480.jpg"),
    ("ENTROPY (feat. SYKES)", "CRaymak", "64Q4wzb", 207, "g_electronic",
     "https://v.monophonic.digital/content/baeaaaiqseb2sctgf4hzd54fu4ch4cig5ia3skn65yfyk6xsefl7vsd4npgv7i/480x480.jpg"),
    ("honey", "isaak", "35a9O3M", 266, "g_electronic",
     "https://v.monophonic.digital/content/baeaaaiqseczx34ajgw2ctwe2msou7ohfs4atkmmmkisx7mrxw6o5jahp72t5i/480x480.jpg"),
    ("Jump In", "Avvz", "2lajGWK", 135, "g_electronic",
     "https://val001.open-audio-validator.com/content/baeaaaiqsec2rqsgpjp6kuu2yldo73jfmreccxl54sotaqu2wogr3i7qg2khvk/480x480.jpg"),
]

nuovi_brani = []
for i, (titolo, yt, durata) in enumerate(neffa_tracks, start=1):
    nuovi_brani.append({
        "id": f"b_neffa_{i:02d}", "titolo": titolo, "artista_id": "a_neffa",
        "durata_s": durata, "anno": 1996, "file": "", "youtube_id": yt, "audius_id": "",
        "copertina": "", "album_id": "alb_neffa_dopa", "genere_id": "g_hip_hop",
        "numero_traccia": i, "esplicito": False, "bpm": None,
    })

for i, (titolo, artista_nome, yt, durata, genere) in enumerate(hits, start=1):
    artista_id = {
        "Sfera Ebbasta": "a_sfera_ebbasta",
        "Geolier": "a_geolier",
        "Kid Yugi": "a_kid_yugi",
        "Alfa": "a_alfa",
    }[artista_nome]
    album_id = f"alb_hit_{i:02d}"
    nuovi_album.append({
        "id": album_id, "titolo": titolo, "artista_id": artista_id,
        "etichetta_id": None, "anno": 2026, "tipo": "singolo", "copertina": "",
    })
    nuovi_brani.append({
        "id": f"b_hit_{i:02d}", "titolo": titolo, "artista_id": artista_id,
        "durata_s": durata, "anno": 2026, "file": "", "youtube_id": yt, "audius_id": "",
        "copertina": "", "album_id": album_id, "genere_id": genere,
        "numero_traccia": 1, "esplicito": False, "bpm": None,
    })

for i, (titolo, artista_nome, audius_id, durata, genere, cover) in enumerate(audius_tracks, start=1):
    artista_id = {
        "Fer Bronckers": "a_fer_bronckers",
        "SantoRitmo": "a_santoritmo",
        "False Dawn": "a_false_dawn",
        "Grixxly": "a_grixxly",
        "Avvz": "a_avvz",
        "Beetlejuke": "a_beetlejuke",
        "CRaymak": "a_craymak",
        "isaak": "a_isaak",
    }[artista_nome]
    album_id = f"alb_aud_{i:02d}"
    nuovi_album.append({
        "id": album_id, "titolo": titolo, "artista_id": artista_id,
        "etichetta_id": None, "anno": 2026, "tipo": "singolo", "copertina": cover,
    })
    nuovi_brani.append({
        "id": f"b_aud_{i:02d}", "titolo": titolo, "artista_id": artista_id,
        "durata_s": durata, "anno": 2026, "file": "", "youtube_id": "", "audius_id": audius_id,
        "copertina": cover, "album_id": album_id, "genere_id": genere,
        "numero_traccia": 1, "esplicito": False, "bpm": None,
    })

# ---------------------------------------------------------------------------
# Playlist
# ---------------------------------------------------------------------------
nuove_playlist = [
    {"id": "p4", "nome": "Neffa & i messaggeri della dopa",
     "descrizione": "L'album di debutto di Neffa, 15 tracce.", "copertina": "",
     "pubblica": True, "data_creazione": OGGI, "utente_id": None},
    {"id": "p5", "nome": "Hit del momento",
     "descrizione": "Le canzoni più ascoltate in Italia su Spotify il 2 dicembre 2026.",
     "copertina": "", "pubblica": True, "data_creazione": OGGI, "utente_id": None},
    {"id": "p6", "nome": "Senza pubblicità",
     "descrizione": "Brani riprodotti da file locali o da Audius: nessun annuncio.",
     "copertina": "", "pubblica": True, "data_creazione": OGGI, "utente_id": None},
]

nuove_playlist_brani = []
ad_free = [b for b in brani if b.get("file")] + [b for b in nuovi_brani if b.get("audius_id")]
for i, b in enumerate(ad_free, start=1):
    nuove_playlist_brani.append({
        "playlist_id": "p6", "brano_id": b["id"], "posizione": i, "data_aggiunta": OGGI,
    })
for i, b in enumerate([b for b in nuovi_brani if b["id"].startswith("b_neffa_")], start=1):
    nuove_playlist_brani.append({
        "playlist_id": "p4", "brano_id": b["id"], "posizione": i, "data_aggiunta": OGGI,
    })
for i, b in enumerate([b for b in nuovi_brani if b["id"].startswith("b_hit_")], start=1):
    nuove_playlist_brani.append({
        "playlist_id": "p5", "brano_id": b["id"], "posizione": i, "data_aggiunta": OGGI,
    })

# ---------------------------------------------------------------------------
# Scrittura JSON (solo se gli ID non esistono già)
# ---------------------------------------------------------------------------
nuovi_generi = append_unique(generi, nuovi_generi)
nuove_etichette = append_unique(etichette, nuove_etichette)
nuovi_artisti = append_unique(artisti, nuovi_artisti)
nuovi_album = append_unique(album, nuovi_album)
nuovi_brani = append_unique(brani, nuovi_brani)
nuove_playlist = append_unique(playlist, nuove_playlist)
nuove_playlist_brani = append_unique(
    playlist_brani, nuove_playlist_brani,
    key=lambda r: f"{r['playlist_id']}|{r['brano_id']}"
)

save("generi.json", generi)
save("etichette.json", etichette)
save("artisti.json", artisti)
save("album.json", album)
save("brani.json", brani)
save("playlist.json", playlist)
save("playlist_brani.json", playlist_brani)

# ---------------------------------------------------------------------------
# SQL per il database già esistente
# ---------------------------------------------------------------------------
sql = [
    "-- =====================================================================",
    "-- JusTunes - catalogo 2026: Neffa, hit del momento e brani Audius",
    "-- Eseguire nel SQL Editor del progetto Supabase già installato.",
    "-- Aggiunge la colonna audius_id e i nuovi dati senza toccare gli account.",
    "-- =====================================================================",
    "",
    "alter table public.brani add column if not exists audius_id text;",
    "",
]
sql.append(insert_sql("generi", ["id", "nome", "descrizione", "colore"], nuovi_generi, "id"))
sql.append(insert_sql("etichette", ["id", "nome", "paese", "anno_fondazione"], nuove_etichette, "id"))
sql_artisti = [
    {
        "id": a["id"], "nome": a["nome"], "biografia": a.get("bio", ""),
        "immagine_profilo_url": a.get("foto", ""), "paese": a.get("paese", ""),
        "tipo": a.get("tipo", "solista"),
    }
    for a in nuovi_artisti
]
sql.append(insert_sql("artisti", ["id", "nome", "biografia", "immagine_profilo_url", "paese", "tipo"], sql_artisti, "id"))
sql.append(insert_sql("album", ["id", "titolo", "artista_id", "etichetta_id", "anno", "tipo", "copertina"], nuovi_album, "id"))

sql_brani = [
    {
        "id": b["id"], "titolo": b["titolo"], "artista_id": b["artista_id"],
        "album_id": b["album_id"], "genere_id": b["genere_id"],
        "durata_secondi": b["durata_s"], "anno_pubblicazione": b["anno"],
        "url_file_audio": b["file"], "youtube_id": b["youtube_id"] or None,
        "audius_id": b["audius_id"] or None, "copertina": b["copertina"],
        "numero_traccia": b["numero_traccia"], "esplicito": b["esplicito"], "bpm": b["bpm"],
    }
    for b in nuovi_brani
]
sql.append(insert_sql(
    "brani",
    ["id", "titolo", "artista_id", "album_id", "genere_id", "durata_secondi",
     "anno_pubblicazione", "url_file_audio", "youtube_id", "audius_id",
     "copertina", "numero_traccia", "esplicito", "bpm"],
    sql_brani, "id"))
sql.append(insert_sql("playlist", ["id", "nome", "descrizione", "copertina", "pubblica", "utente_id", "data_creazione"], nuove_playlist, "id"))
sql.append(insert_sql("playlist_brani", ["playlist_id", "brano_id", "posizione", "data_aggiunta"], nuove_playlist_brani, "playlist_id, brano_id"))
OUT_SQL.write_text("\n".join(x for x in sql if x), encoding="utf-8")

print(f"generi: {len(generi)} (+{len(nuovi_generi)})")
print(f"etichette: {len(etichette)} (+{len(nuove_etichette)})")
print(f"artisti: {len(artisti)} (+{len(nuovi_artisti)})")
print(f"album: {len(album)} (+{len(nuovi_album)})")
print(f"brani: {len(brani)} (+{len(nuovi_brani)})")
print(f"playlist: {len(playlist)} (+{len(nuove_playlist)})")
print(f"playlist_brani: {len(playlist_brani)} (+{len(nuove_playlist_brani)})")
print(f"SQL: {OUT_SQL}")
