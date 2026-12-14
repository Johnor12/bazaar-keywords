import csv
import json
from contextlib import closing
from pathlib import Path
import sqlite3
import tempfile
import unittest

from scripts.build import build, DATA, OUTPUT


class SnapshotTest(unittest.TestCase):
    def test_committed_outputs(self):
        with tempfile.TemporaryDirectory() as folder:
            build(Path(folder))
            for name in ("keywords.csv", "snapshot.js"):
                self.assertEqual((Path(folder) / name).read_bytes(), (OUTPUT / name).read_bytes())
            with closing(sqlite3.connect(OUTPUT / "bazaar.sqlite")) as db:
                self.assertEqual(db.execute("PRAGMA integrity_check").fetchone(), ("ok",))
                self.assertFalse(db.execute("PRAGMA foreign_key_check").fetchall())
                db.execute("ATTACH ? AS rebuilt", (str(Path(folder) / "bazaar.sqlite"),))
                for name in ("pools","cards","card_pools","card_keywords","snapshot"):
                    for a,b in (("main","rebuilt"), ("rebuilt","main")):
                        self.assertFalse(db.execute(
                            f"SELECT * FROM {a}.{name} EXCEPT SELECT * FROM {b}.{name}"
                        ).fetchall())

    def test_card_counts(self):
        meta = json.loads((DATA / "snapshot.json").read_text())
        with (DATA / "cards.csv").open(encoding="utf8") as f:
            rows = list(csv.DictReader(f))
        with closing(sqlite3.connect(OUTPUT / "bazaar.sqlite")) as db:
            for kind, listed in meta["listed"].items():
                n = db.execute("SELECT count(*) FROM cards WHERE kind=?", (kind,)).fetchone()[0]
                self.assertEqual(n, sum(r["kind"] == kind for r in rows))
                self.assertLessEqual(n,listed)
            self.assertFalse(db.execute(
                "SELECT card FROM card_pools GROUP BY card HAVING count(*)>1 AND max(pool='Neutral')"
            ).fetchall())
            for keyword in ("Weapon","Shield","Heal","Flying","Tool","Rage","Tempo","Potion"):
                counts = db.execute(
                    "SELECT items,skills,total FROM distribution WHERE keyword=?", (keyword,)
                ).fetchall()
                self.assertEqual(len(counts),len(meta["pools"]))
                self.assertTrue(all(i + s == n for i,s,n in counts))
                self.assertGreater(sum(n for _,_,n in counts),0)


if __name__ == "__main__":
    unittest.main()
