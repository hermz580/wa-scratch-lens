import json
import tempfile
import unittest
from pathlib import Path

from game_pages import build_pages


class GamePageTests(unittest.TestCase):
 def test_pages_use_dated_source_and_remove_retired_games(self):
  with tempfile.TemporaryDirectory() as directory:
    tmp_path = Path(directory)
    (tmp_path / "data").mkdir()
    (tmp_path / "games" / "99").mkdir(parents=True)
    (tmp_path / "games" / "99" / "index.html").write_text("old", encoding="utf-8")
    payload = {"source_updated": "11/24/2026 12:35:08 AM", "generated_at": "2026-11-24T11:24:57+00:00", "games": [
        {"id": 42, "name": "A & B", "cost": 5, "odds": 4.02, "img": "https://example.org/42.jpg",
         "tiers": [{"label": "$5", "value": 5, "rem": 1, "total": 10},
                   {"label": "Mystery", "value": None, "rem": 0, "total": 1}]}
    ]}
    (tmp_path / "data" / "latest.json").write_text(json.dumps(payload), encoding="utf-8")
    paths = build_pages(tmp_path)
    self.assertEqual(len(paths), 1)
    page = paths[0].read_text(encoding="utf-8")
    self.assertIn("A &amp; B", page)
    self.assertIn("11/24/2026 12:35:08 AM", page)
    self.assertIn("Unknown cash value", page)
    self.assertIn("1 of 10 unclaimed", page)
    self.assertFalse((tmp_path / "games" / "99").exists())
    sitemap = (tmp_path / "sitemap.xml").read_text(encoding="utf-8")
    self.assertIn("games/42/", sitemap)
    self.assertNotIn("games/99/", sitemap)
    self.assertIn("learn-probability/", sitemap)
