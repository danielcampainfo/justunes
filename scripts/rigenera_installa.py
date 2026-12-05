"""Rigenera supabase/installa-da-zero.sql da schema.sql + seed.sql.

Mantiene l'intestazione e i DROP iniziali già presenti nel file, poi
ricostruisce schema e dati. Utile dopo ogni modifica a schema o catalogo.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SUPABASE = ROOT / "supabase"
TARGET = SUPABASE / "installa-da-zero.sql"
MARKER = "-- =====================================================================\n-- JusTunes · schema Supabase"


def main():
    current = TARGET.read_text(encoding="utf-8")
    if MARKER not in current:
        raise SystemExit("Intestazione dello schema non trovata in installa-da-zero.sql")
    header = current.split(MARKER, 1)[0]
    schema = (SUPABASE / "schema.sql").read_text(encoding="utf-8")
    seed = (SUPABASE / "seed.sql").read_text(encoding="utf-8")
    TARGET.write_text(header + schema.rstrip() + "\n\n" + seed.rstrip() + "\n", encoding="utf-8")
    print(f"Scritto {TARGET} ({len(TARGET.read_text(encoding='utf-8').splitlines())} righe)")


if __name__ == "__main__":
    main()
