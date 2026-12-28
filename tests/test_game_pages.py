import json
import tempfile
import unittest
from pathlib import Path

from game_pages import STATE_PAGES, affiliation_notice, build_pages


class GamePageTests(unittest.TestCase):
 def test_pages_use_dated_source_and_remove_retired_games(self):
  with tempfile.TemporaryDirectory() as directory:
    tmp_path = Path(directory)
    (tmp_path / "data").mkdir()
    (tmp_path / "games" / "99").mkdir(parents=True)
    (tmp_path / "games" / "99" / "index.html").write_text("old", encoding="utf-8")
    payload = {"source_updated": "11/24/2026 12:35:08 AM", "generated_at": "2026-11-24T11:24:57+00:00", "games": [
        {"id": 42, "name": "A & B", "cost": 5, "odds": 4.02, "img": "https://example.org/42.jpg", "printed": 100,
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
    # 11 prizes in 100 printed tickets; none beats the $5 price; the
    # non-cash prize makes the cash return a floor, never a silent $0.
    self.assertIn("1 in 9.1", page)
    self.assertIn("at least 10¢", page)
    self.assertIn('content="A &amp; B: any prize 1 in 9.1', page)
    sitemap = (tmp_path / "sitemap.xml").read_text(encoding="utf-8")
    self.assertIn("games/42/", sitemap)
    self.assertNotIn("games/99/", sitemap)
    self.assertIn("learn-probability/", sitemap)

 def test_state_report_indexes_keep_their_own_affiliation_notice_on_rebuild(self):
  with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    data = root / "data"
    data.mkdir()
    (data / "latest.json").write_text(json.dumps({"generated_at": "2026-12-27T00:00:00+00:00", "games": []}), encoding="utf-8")
    for code in ("sc", "nm"):
      (data / f"{code}.json").write_text(json.dumps({"generated_at": "2026-12-27T00:00:00+00:00", "games": []}), encoding="utf-8")

    build_pages(root)

    for code in ("sc", "nm"):
      page = (root / "games" / code / "index.html").read_text(encoding="utf-8")
      expected = f'<h1>{STATE_PAGES[code]["name"]} scratch games</h1>\n<p role="note">{affiliation_notice(code)}</p>'
      self.assertIn(expected, page)


class LaunchFactsTests(unittest.TestCase):
 def test_exact_launch_math_separates_any_prize_profit_and_return(self):
  from game_pages import launch_facts
  game = {"cost": 10, "printed": 1000, "tiers": [
      {"value": 100, "total": 10}, {"value": 20, "total": 40}, {"value": 10, "total": 150}]}
  f = launch_facts(game)
  self.assertAlmostEqual(f["any"], 0.2)          # 200 prizes / 1000 tickets
  self.assertAlmostEqual(f["profit"], 0.05)      # $10 prize = break-even, not profit
  self.assertAlmostEqual(f["return"], (1000 + 800 + 1500) / 1000 / 10)
  self.assertFalse(f["return_is_floor"])

 def test_missing_print_run_is_unknown_not_zero(self):
  from game_pages import launch_facts, one_in
  f = launch_facts({"cost": 5, "tiers": [{"value": 5, "total": 1}]})
  self.assertIsNone(f["any"]); self.assertEqual(one_in(f["any"]), "unknown")

 def test_matches_pipeline_launch_rtp_for_every_live_game(self):
  from game_pages import launch_facts
  data = json.loads((Path(__file__).parent.parent / "docs" / "data" / "latest.json").read_text())
  for g in data["games"]:
    if not g.get("unknown_prizes"):
      self.assertAlmostEqual(launch_facts(g)["return"], g["launch_rtp"], places=4, msg=g["name"])
