"""Build the SQLite snapshot and the offline browser data. Standard library only."""
import csv
import json
from pathlib import Path
import re
import sqlite3
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUTPUT = ROOT / "docs" / "data"


def fields(value):
    parts = value.split("|") if value else []
    if len(set(parts)) != len(parts) or any(not p or p.strip() != p for p in parts):
        raise ValueError(f"Invalid list: {value}")
    return parts


def build(target):
    meta = json.loads((DATA / "snapshot.json").read_text(encoding="utf8"))
    names = [p["name"] for p in meta["pools"]]
    if names[-1] != "Neutral" or len(names) < 3:
        raise ValueError("Expected playable heroes followed by Neutral")
    db = sqlite3.connect(target / "bazaar.sqlite")
    db.executescript((DATA / "schema.sql").read_text())
    db.execute("INSERT INTO snapshot VALUES (?,?,?,?,?)", (
        meta["date"], meta["source"], meta["listed"]["item"], meta["listed"]["skill"],
        meta["releaseSource"],
    ))
    db.executemany("INSERT INTO pools VALUES (?,?,?)", [
        (p["name"], i, p["release"]) for i, p in enumerate(meta["pools"])
    ])
    packed = []
    with (DATA / "cards.csv").open(encoding="utf8", newline="") as f:
        for row in csv.DictReader(f):
            kind, slug, name = row["kind"], row["slug"], row["name"]
            locale = row["locale"]
            if not re.fullmatch("[a-z0-9-]+", slug) or locale not in {"en","zh","th"} or not name:
                raise ValueError(f"Invalid source for {name}")
            key = f"{kind}s/{slug}"
            path = key if locale == "en" else f"{locale}/{key}"
            pools, tags, related = (fields(row[k]) for k in ("pools","tags","related"))
            if not pools or ("Neutral" in pools and len(pools) != 1):
                raise ValueError(f"Ambiguous pool for {name}")
            db.execute("INSERT INTO cards VALUES (?,?,?,?,?)",
                       (key, kind, name, meta["source"] + path, row["index_age"]))
            db.executemany("INSERT INTO card_pools VALUES (?,?)", [(key,p) for p in pools])
            words = sorted(set(tags + related))
            db.executemany("INSERT INTO card_keywords VALUES (?,?,?,?)", [
                (key, w, w in tags, w in related) for w in words
            ])
            packed.append([path, name, [names.index(p) for p in pools], tags, related])
    db.commit()
    if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise ValueError("Database integrity check failed")
    with (target / "keywords.csv").open("w", newline="", encoding="utf8") as out:
        writer = csv.writer(out, lineterminator="\n")
        writer.writerow(["keyword", "scope", "include_neutral", "index", "memberships", *names])
        distribution = {}
        for word,pool,items,skills,total in db.execute("SELECT * FROM distribution"):
            distribution[word,pool] = {"item":items,"skill":skills,"all":total}
        rows = db.execute("""SELECT * FROM concentration
                             ORDER BY include_neutral DESC, scope, score DESC, keyword""")
        for word,scope,include,total,score in rows:
            counts = [distribution[word,p][scope] for p in names]
            if not include:
                counts[-1] = None
            writer.writerow([word,scope,include,round(score,9),total,*counts])
    db.close()
    # A script also works from a local file:// checkout without an HTTP server.
    payload = json.dumps({**meta, "cards":packed}, ensure_ascii=False, separators=(",",":"))
    (target / "snapshot.js").write_text("const SNAPSHOT = " + payload + ";\n", encoding="utf8")


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=OUTPUT) as tmp:
        build(Path(tmp))
        for file in Path(tmp).iterdir():
            file.replace(OUTPUT / file.name)
