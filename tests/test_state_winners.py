import json
import tempfile
import unittest
from datetime import date, datetime, timezone
from pathlib import Path

import state_winners as sw
from game_pages import build_pages

FIX = Path(__file__).parent / "fixtures"
SC_PAGE = (FIX / "sc_winners.html").read_text(encoding="utf-8")
NM_PAGE = (FIX / "nm_winners.html").read_text(encoding="utf-8")


def game(gid, name, cost=10):
    return {"id": gid, "name": name, "cost": cost, "odds": 3.5, "img": "https://example.org/x.jpg", "printed": 100,
            "tiers": [{"label": "$100", "value": 100, "rem": 1, "total": 2}, {"label": "$10 FREE TICKET", "value": None, "rem": 5, "total": 9}]}


class StateWinnerTests(unittest.TestCase):
    def test_sc_keeps_scratch_claims_only(self):
        claims = sw.parse_sc(SC_PAGE, {})
        self.assertEqual(len(claims), 8)  # 3 draw games and one broken row left out
        for c in claims:
            self.assertEqual(c[2], c[2].upper())
            self.assertRegex(c[0], r"^\d{4}-\d{2}-\d{2}$")
            self.assertGreaterEqual(c[1], 500)
        self.assertNotIn("Powerball", json.dumps(claims))

    def test_sc_reads_cells_by_position_without_labels(self):
        plain = (FIX / "sc_winners_plain.html").read_text(encoding="utf-8")
        self.assertEqual(sw.parse_sc(plain, {}), sw.parse_sc(SC_PAGE, {}))

    def test_sc_name_match_counts_mixed_case_scratch(self):
        names = sw.game_index([{"id": 1, "name": "Pick 3"}])
        self.assertTrue(any(c[2] == "Pick 3" for c in sw.parse_sc(SC_PAGE, names)))

    def test_nm_drops_names_and_draw_games(self):
        claims = sw.parse_nm(NM_PAGE)
        self.assertEqual(len(claims), 2)
        text = json.dumps(claims)
        self.assertNotIn("Test Person", text)
        self.assertNotIn("Testville", text)
        self.assertEqual(claims[0][2:], ["Zoltar® Crossword", "DK #735", "4321 Coors Blvd. SW", "Albuquerque"])
        # an entry with the store in bold has no game named
        self.assertEqual(claims[1][2:], ["", "DK #709", "2120 Broadway Blvd. SE", "Albuquerque"])

    def test_name_matching_ignores_price_tags_and_marks(self):
        names = sw.game_index([{"id": 691, "name": "Zoltar® Crossword"}, {"id": 5, "name": "Hit $250"}, {"id": 6, "name": "Hit $250"}])
        self.assertEqual(names[sw.norm_name("ZOLTAR CROSSWORD")], [691])
        self.assertEqual(names[sw.norm_name("HIT $250 ($5)")], [5, 6])

    def test_merge_dedupes_and_trims_history(self):
        old = [["2025-01-01", 600.0, "A", "S", "1 Main", "X"], ["2026-11-01", 600.0, "A", "S", "1 Main", "X"]]
        fresh = [["2026-11-01", 600.0, "A", "S", "1 Main", "X"], ["2026-12-01", 900.0, "B", "T", "2 Elm", "Y"]]
        merged = sw.merge(old, fresh, date(2026, 12, 6))
        self.assertEqual([c[0] for c in merged], ["2026-12-01", "2026-11-01"])

    def test_run_writes_app_payload_and_history(self):
        with tempfile.TemporaryDirectory() as directory:
            data = Path(directory)
            (data / "nm.json").write_text(json.dumps({"games": [game(691, "Zoltar® Crossword", 15)]}), encoding="utf-8")
            now = datetime(2026, 12, 6, 12, tzinfo=timezone.utc)
            self.assertTrue(sw.run("nm", data, page=NM_PAGE, now=now))
            self.assertFalse(sw.run("nm", data, page=NM_PAGE, now=now))  # unchanged: no rewrite
            hot = json.loads((data / "hotspots-nm.json").read_text(encoding="utf-8"))
            self.assertTrue(hot["no_coords"])
            self.assertEqual(hot["store_count"], 2)
            self.assertEqual(hot["cities"][0]["city"], "Albuquerque")
            self.assertEqual(hot["events"][0]["ids"], [691])
            self.assertIn("$25,000 on Zoltar® Crossword at DK #735", hot["events"][0]["message"])
            self.assertIn("a scratch game", hot["events"][1]["message"])
            for key in ("id", "name", "address", "city", "amount", "wins", "is_new"):
                self.assertIn(key, hot["stores"][0])
            self.assertNotIn("Test Person", (data / "winners-nm.json").read_text(encoding="utf-8"))

    def test_bad_page_raises_and_keeps_old_files(self):
        with tempfile.TemporaryDirectory() as directory:
            data = Path(directory)
            with self.assertRaises(ValueError):
                sw.run("sc", data, page="<html>maintenance</html>")
            self.assertFalse((data / "hotspots-sc.json").exists())


class StatePageTests(unittest.TestCase):
    def test_state_pages_use_state_style_and_claims(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "data").mkdir()
            (root / "data" / "latest.json").write_text(json.dumps({"generated_at": "2026-12-06T00:00:00+00:00", "games": []}), encoding="utf-8")
            nm = {"state": "NM", "generated_at": "2026-12-06T09:00:00+00:00", "source_updated": "12/06/2026 2:14 AM",
                  "games": [dict(game(691, "Zoltar® Crossword", 15), extra={"start_date": "2026-08-04", "tier_odds": [50, 11.1]})]}
            (root / "data" / "nm.json").write_text(json.dumps(nm), encoding="utf-8")
            sw.run("nm", root / "data", page=NM_PAGE, now=datetime(2026, 12, 6, tzinfo=timezone.utc))
            (root / "games" / "nm" / "1").mkdir(parents=True)
            (root / "games" / "nm" / "1" / "index.html").write_text("old", encoding="utf-8")
            build_pages(root)
            page = (root / "games" / "nm" / "691" / "index.html").read_text(encoding="utf-8")
            self.assertIn('data-state="nm"', page)
            self.assertIn("state.css", page)
            self.assertIn("Free ticket, no cash value", page)
            self.assertIn("1 in 50.00", page)
            self.assertIn("Read at", page)
            self.assertIn("DK #735", page)
            self.assertIn("1-800-572-1142", page)
            self.assertNotIn("Test Person", page)
            self.assertFalse((root / "games" / "nm" / "1").exists())
            self.assertTrue((root / "games" / "nm" / "index.html").exists())
            sitemap = (root / "sitemap.xml").read_text(encoding="utf-8")
            self.assertIn("games/nm/691/", sitemap)


if __name__ == "__main__":
    unittest.main()
