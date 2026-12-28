import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).parents[1]
DOCS = ROOT / "docs"


class FrontendTests(unittest.TestCase):
    def test_page_has_phone_sections_and_help_line(self):
        html = (DOCS / "index.html").read_text(encoding="utf-8")
        for marker in ["viewport", "manifest.webmanifest", "apple-touch-icon", "budget", "pick-body", "new-list",
                       "feed-list", "game-list", "countdown", "log-form", "detail", "1-800-547-6133"]:
            self.assertIn(marker, html)

    def test_script_reads_static_data_and_supports_features(self):
        script = (DOCS / "app.js").read_text(encoding="utf-8")
        for marker in ["ST.data", "simulate", "check_minutes", "seen-ids", "results-log",
                       "Notification", "serviceWorker", "is_new"]:
            self.assertIn(marker, script)
        self.assertIn("navigator.share", (DOCS / "extras.js").read_text(encoding="utf-8"))

    def test_every_referenced_element_id_exists(self):
        html = (DOCS / "index.html").read_text(encoding="utf-8")
        script = (DOCS / "app.js").read_text(encoding="utf-8")
        ids = set(re.findall(r"\$\('#([\w-]+)'\)", script))
        for element_id in ids:
            self.assertIn(f'id="{element_id}"', html, element_id)

    def test_slot_machine_is_wired_and_free(self):
        html = (DOCS / "index.html").read_text(encoding="utf-8")
        slots = (DOCS / "slots.js").read_text(encoding="utf-8")
        self.assertIn('src="slots.js"', html)
        for element_id in set(re.findall(r"el\('([\w-]+)'\)", slots)):
            self.assertIn(f'id="{element_id}"', html, element_id)
        self.assertIn("fun coins have no value", html)
        self.assertIn("slots.js", (DOCS / "sw.js").read_text(encoding="utf-8"))

    def test_hero_has_harpstar_branding_and_burst(self):
        html = (DOCS / "index.html").read_text(encoding="utf-8")
        css = (DOCS / "styles.css").read_text(encoding="utf-8")
        self.assertIn("by Harpstar", html)
        self.assertIn('id="burst"', html)
        burst_rule = re.search(r"\.burst i \{([^}]*)\}", css).group(1)
        # iOS Safari hides background-clip:text glyphs that also use filter.
        self.assertNotIn("background-clip", burst_rule)
        self.assertNotIn("filter", burst_rule)

    def test_did_you_win_box_links_cash_app(self):
        html = (DOCS / "index.html").read_text(encoding="utf-8")
        script = (DOCS / "app.js").read_text(encoding="utf-8")
        self.assertIn('id="did-you-win"', html)
        self.assertIn("https://cash.app/$nasgoth", html)
        self.assertIn("WIN_EMAIL", script)
        self.assertIn("mailto:", script)

    def test_state_tabs_switch_data_files(self):
        html = (DOCS / "index.html").read_text(encoding="utf-8")
        state = (DOCS / "state.js").read_text(encoding="utf-8")
        sw = (DOCS / "sw.js").read_text(encoding="utf-8")
        # state.js loads before app.js so app.js can read the chosen state
        self.assertLess(html.index('src="state.js"'), html.index('src="app.js"'))
        self.assertIn("ScratchState.fill()", html)
        for code in ["wa", "sc", "nm"]:
            self.assertIn(f'data-state-pick="{code}"', html)
        # Washington keeps its original files; each new state has data plus a heartbeat
        self.assertIn("data: 'data/latest.json', robot: 'data/robot.json'", state)
        for code in ["sc", "nm"]:
            self.assertIn(f"data: 'data/{code}.json', robot: 'data/robot-{code}.json'", state)
            data = json.loads((DOCS / "data" / f"{code}.json").read_text(encoding="utf-8"))
            self.assertEqual(data["state"], code.upper())
            self.assertGreaterEqual(len(data["games"]), 10)
            self.assertTrue(all(g["img"] for g in data["games"]), f"{code} ticket art missing")
            self.assertTrue((DOCS / "data" / f"robot-{code}.json").exists())
            # each state has its own winning-store list and dated game pages
            self.assertIn(f"hot: 'data/hotspots-{code}.json', games: 'games/{code}/'", state)
            self.assertTrue((DOCS / "data" / f"hotspots-{code}.json").exists())
            self.assertTrue((DOCS / "games" / code / "index.html").exists())
        # North Carolina: game numbers and prices only (no names or ticket art),
        # a visible not-affiliated line and NC's own helpline
        self.assertIn('data-state-pick="nc"', html)
        self.assertIn("data: 'data/nc.json', robot: 'data/robot-nc.json'", state)
        self.assertIn("The North Carolina Education Lottery is in no way affiliated with Scratchtastic", state)
        self.assertIn("does not endorse this site", state)
        self.assertIn("Not affiliated with or endorsed by the North Carolina Education Lottery", state)
        self.assertIn("1-877-718-5543", state)
        self.assertIn('id="st-notice"', html)
        nc = json.loads((DOCS / "data" / "nc.json").read_text(encoding="utf-8"))
        self.assertEqual(nc["state"], "NC")
        self.assertGreaterEqual(len(nc["games"]), 10)
        for g in nc["games"]:
            self.assertEqual(g["name"], f"Game #{g['id']}")
            self.assertFalse(g["img"])
        self.assertTrue((DOCS / "data" / "robot-nc.json").exists())
        # the same gold ticket scene stays on every state
        self.assertNotIn("gold-ticket", (DOCS / "state.css").read_text(encoding="utf-8"))
        for name in ["state.js", "state.css"]:
            self.assertIn(name, sw)

    def test_washington_shows_no_ticket_art(self):
        # WA Lottery asked for its ticket art to come down (Dec 2026): WA games show Scratchtastic's own tiles instead
        data = json.loads((DOCS / "data" / "latest.json").read_text(encoding="utf-8"))
        self.assertTrue(all(not g["img"] for g in data["games"]))
        self.assertIn("ST.code === 'wa' ? TILE_DIR", (DOCS / "app.js").read_text(encoding="utf-8"))
        for page in (DOCS / "games").glob("[0-9]*/index.html"):
            self.assertNotIn("walottery.com/scratch/assets", page.read_text(encoding="utf-8"))
        builder = (ROOT / "smart_score.py").read_text(encoding="utf-8")
        self.assertNotIn('"img": game.get("GridImageUrl"', builder)
        # the gold ticket scene stays
        self.assertIn("assets/gold-ticket-scene.png", (DOCS / "index.html").read_text(encoding="utf-8"))

    def test_manifest_icons_exist(self):
        manifest = json.loads((DOCS / "manifest.webmanifest").read_text(encoding="utf-8"))
        for icon in manifest["icons"]:
            self.assertTrue((DOCS / icon["src"]).exists(), icon["src"])

    def test_schedule_matches_builder(self):
        import site_builder
        workflow = (ROOT / ".github" / "workflows" / "update-data.yml").read_text(encoding="utf-8")
        # Extract minute value from all cron schedule lines
        cron_minutes = re.findall(r'cron: "(\d+) \d+ \* \* \*', workflow)
        # All should be consistent with CHECK_MINUTES
        unique_minutes = set(int(m) for m in cron_minutes)
        self.assertEqual(unique_minutes, set(site_builder.CHECK_MINUTES))


if __name__ == "__main__":
    unittest.main()


class OriginalTileArtTest(unittest.TestCase):
    """Every Washington game has Scratchtastic's own ticket art, drawn in code, with no outside pictures or names."""

    def test_every_wa_game_has_art_and_no_name(self):
        games = json.loads((DOCS / "data" / "latest.json").read_text(encoding="utf-8"))["games"]
        tiles = {p.stem for p in (DOCS / "tiles" / "wa").glob("*.svg")}
        want = {str(g["id"]) for g in games} | {f"{g['id']}-art" for g in games}
        self.assertEqual(want, tiles, "art out of step with WA data")
        for g in games:
            for stem in (str(g["id"]), f"{g['id']}-art"):
                svg = (DOCS / "tiles" / "wa" / f"{stem}.svg").read_text(encoding="utf-8")
                self.assertTrue(svg.startswith("<svg"), stem)
                self.assertNotIn("href=\"http", svg)
                name = str(g.get("name") or "")
                if len(name) > 4:
                    self.assertNotIn(name.upper(), svg.upper(), f"{stem} shows its name")
            self.assertIn("not a ticket", (DOCS / "tiles" / "wa" / f"{g['id']}.svg").read_text(encoding="utf-8"))
            # the word-free art leaves its words to the live text on the page
            self.assertNotIn("SCRATCHTASTIC", (DOCS / "tiles" / "wa" / f"{g['id']}-art.svg").read_text(encoding="utf-8"))

    def test_cards_lay_live_words_over_the_art(self):
        card = (DOCS / "tiles" / "card.js").read_text(encoding="utf-8")
        for words in ("SCRATCHTASTIC", "by Harpstar", "TOP PRIZE", "not a ticket", "data-cs-patch", "-art.svg"):
            self.assertIn(words, card)
        self.assertIn('<script src="tiles/card.js"></script>', (DOCS / "index.html").read_text(encoding="utf-8"))
        self.assertIn("window.ScratchCard.card(g, TILE_DIR)", (DOCS / "app.js").read_text(encoding="utf-8"))
        self.assertIn("'tiles/card.js'", (DOCS / "sw.js").read_text(encoding="utf-8"))

    def test_only_washington_uses_the_art(self):
        self.assertEqual({p.name for p in (DOCS / "tiles").iterdir() if p.is_dir()}, {"wa"})
