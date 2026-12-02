"""Build crawlable, dated game snapshots from the same JSON the app displays."""
from __future__ import annotations

import json
from html import escape
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

ROOT = Path(__file__).parent / "docs"
BASE = "https://harpstarunlimited.com/scratchtastic/"


def launch_facts(game: dict) -> dict:
    """Exact launch-day numbers from the printed prize table (no model).

    Returns None for any value whose inputs are missing; an unknown prize value
    makes the cash return a floor instead of silently counting it as $0.
    """
    printed = float(game.get("printed") or 0)
    price = float(game["cost"])
    tiers = game.get("tiers") or []
    if printed <= 0 or not tiers:
        return {"any": None, "profit": None, "return": None, "return_is_floor": False}
    any_prize = sum(int(t["total"]) for t in tiers) / printed
    profit = sum(int(t["total"]) for t in tiers if t.get("value") is not None and t["value"] > price) / printed
    cash = sum(int(t["total"]) * t["value"] for t in tiers if t.get("value") is not None)
    return {"any": any_prize, "profit": profit, "return": cash / printed / price,
            "return_is_floor": any(t.get("value") is None for t in tiers)}


def one_in(p: float | None) -> str:
    if not p:
        return "unknown"
    return f"1 in {1 / p:,.1f}" if p >= 0.1 else f"1 in {1 / p:,.0f}"


def build_pages(root: Path = ROOT) -> list[Path]:
    payload = json.loads((root / "data" / "latest.json").read_text(encoding="utf-8"))
    games = payload["games"]
    stamp = payload.get("source_updated") or payload["generated_at"]
    generated = payload["generated_at"]
    out = root / "games"
    out.mkdir(parents=True, exist_ok=True)
    current = {str(int(g["id"])) for g in games}
    for directory in out.iterdir():
        if directory.is_dir() and directory.name.isdecimal() and directory.name not in current:
            page = directory / "index.html"
            if page.exists():
                page.unlink()
            directory.rmdir()
    paths = []
    for game in games:
        number = str(int(game["id"]))
        name = escape(str(game["name"]))
        price = float(game["cost"])
        canonical = BASE + "games/" + number + "/"
        image = escape(str(game.get("img") or ""), quote=True)
        rows = []
        for tier in game.get("tiers") or []:
            value = tier.get("value")
            kind = "Unknown cash value" if value is None else ("Profit on one ticket" if value > price else "Break even on one ticket" if value == price else "Less than ticket price")
            rows.append(f'<tr><td>{escape(str(tier["label"]))}</td><td>{kind}</td><td>{int(tier["rem"]):,} of {int(tier["total"]):,} unclaimed</td></tr>')
        rows_html = "\n".join(rows)
        facts = launch_facts(game)
        floor = "at least " if facts["return_is_floor"] else ""
        ret = "unknown" if facts["return"] is None else f"{floor}{round(facts['return'] * 100)}¢"
        top = (game.get("tiers") or [{}])[0]
        top_line = f"{escape(str(top['label']))} top prize" if top.get("total") else "Top prize status unknown"
        summary = (f"{name}: any prize {one_in(facts['any'])}, a prize above the ${price:,.0f} price {one_in(facts['profit'])}, "
                   f"{ret} cash back per $1 at launch. Dated report, not live inventory.")
        page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{name} Game #{number} Prize Report | Scratchtastic</title>
<meta name="description" content="{summary}">
<meta property="og:type" content="article"><meta property="og:title" content="{name} · Washington scratch game #{number}">
<meta property="og:description" content="{summary}"><meta property="og:url" content="{canonical}"><meta property="og:image" content="{image}">
<link rel="canonical" href="{canonical}"><link rel="icon" href="../../icons/favicon.ico" sizes="any">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&display=swap">
<link rel="stylesheet" href="../../styles.css"><link rel="stylesheet" href="../../refresh.css"><link rel="stylesheet" href="../../probability.css">
</head><body><header class="top"><div class="brand"><img src="../../icons/icon-32.png" width="32" height="32" alt=""><span class="brand-mini">Scratchtastic</span></div><a href="../../#all-games">All games ↗</a></header>
<main><article class="card probability-lab"><p class="eyebrow">WASHINGTON GAME #{number} / DATED REPORT</p>
<h1>{name}</h1><p>Ticket price: <b>${price:,.2f}</b>. Published overall prize odds: <b>about 1 in {escape(str(game.get("odds", "unknown")))}</b>. Published odds may be rounded.</p>
<p><img src="{image}" alt="{name} scratch ticket art" width="220" loading="lazy"></p>
<div class="truth" role="group" aria-label="Four separate questions about this game">
<div class="truth-cell" style="--i:0"><span class="truth-icon" aria-hidden="true">🎟️</span><small>Any prize at all</small><b>{one_in(facts["any"])}</b><span>at launch, includes prizes worth the ticket price or less</span><span class="ev ev-derived">Derived</span></div>
<div class="truth-cell" style="--i:1"><span class="truth-icon" aria-hidden="true">💵</span><small>A prize that beats the ticket price</small><b>{one_in(facts["profit"])}</b><span>at launch, one ticket</span><span class="ev ev-derived">Derived</span></div>
<div class="truth-cell" style="--i:2"><span class="truth-icon" aria-hidden="true">🪙</span><small>Cash returned per $1</small><b>{ret}</b><span>long-run average at launch, before tax; the rest is the expected loss</span><span class="ev ev-derived">Derived</span></div>
<div class="truth-cell" style="--i:3"><span class="truth-icon" aria-hidden="true">👑</span><small>Top prizes unclaimed</small><b>{int(top.get("rem", 0)):,} of {int(top.get("total", 0)):,}</b><span>{top_line}; unclaimed is not the same as unsold</span><span class="ev ev-published">Published</span></div>
</div>
<p class="fineprint"><b>Derived</b> = exact arithmetic on the printed prize table ({int(float(game.get("printed") or 0)):,} tickets printed). <b>Published</b> = reported by Washington's Lottery. Today's odds depend on which tickets are still unsold, which is not public.</p>
<p><b>Source timestamp:</b> {escape(str(stamp))}. <b>Scratchtastic file generated:</b> {escape(str(generated))}.</p>
<h2>Reported prize ladder</h2><div class="table-wrap"><table class="prize-table"><thead><tr><th>Prize</th><th>Meaning</th><th>Claim report</th></tr></thead><tbody>{rows_html}</tbody></table></div>
<p class="fineprint">Published: price, rounded overall odds, and prize claim counts. Derived: the launch figures and one-ticket prize categories above. Modeled odds are intentionally omitted here because actual unsold inventory is unknown. “Unclaimed” does not mean a prize ticket is still on sale; it may already be sold or awaiting a claim.</p>
<p>One ticket's profit and a whole session's profit differ. See <a href="../../learn-probability/">how scratch ticket odds work</a> or try the <a href="../../#probability-lab">hypothetical Probability Lab</a>.</p>
<p class="fineprint">Official source: <a href="https://walottery.com/Scratch/explorer.aspx">Washington Lottery scratch explorer</a>. Check the current official report before making a decision.</p>
</article></main><footer><p>These pages are dated snapshots, not predictions. Scratchtastic is not affiliated with Washington's Lottery.</p></footer><script src="../../track.js"></script></body></html>'''
        path = out / number / "index.html"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(page, encoding="utf-8")
        paths.append(path)
    links = "\n".join(f'<li><a href="{int(g["id"])}/">{escape(str(g["name"]))} · Game #{int(g["id"])} · ${float(g["cost"]):,.2f}</a></li>' for g in sorted(games, key=lambda item: str(item["name"])))
    (out / "index.html").write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Washington Scratch Game Prize Reports | Scratchtastic</title><meta name="description" content="Browse dated Washington scratch game prize reports and learn what reported claims can and cannot tell you.">
<link rel="canonical" href="{BASE}games/"><link rel="icon" href="../icons/favicon.ico" sizes="any">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&display=swap"><link rel="stylesheet" href="../styles.css"><link rel="stylesheet" href="../refresh.css"><link rel="stylesheet" href="../probability.css"></head>
<body><header class="top"><div class="brand"><img src="../icons/icon-32.png" width="32" height="32" alt=""><span class="brand-mini">Scratchtastic</span></div><a href="../">Main app ↗</a></header>
<main><section class="card probability-lab"><p class="eyebrow">DATED SOURCE REPORTS</p><h1>Washington scratch games</h1>
<p>These {len(games)} pages reflect the source snapshot labeled {escape(str(stamp))}. They are not live ticket inventory or buying recommendations. Confirm any game with <a href="https://walottery.com/Scratch/explorer.aspx">Washington Lottery</a>.</p>
<p>Read <a href="../learn-probability/">how prize odds and session profit differ</a>.</p><ul class="game-index">{links}</ul></section></main><script src="../track.js"></script></body></html>''', encoding="utf-8")
    urls = [BASE, BASE + "learn-probability/", BASE + "games/"] + [BASE + "games/" + str(int(g["id"])) + "/" for g in games]
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(f"<url><loc>{xml_escape(url)}</loc></url>" for url in urls) + "\n</urlset>\n"
    (root / "sitemap.xml").write_text(sitemap, encoding="utf-8")
    return paths


if __name__ == "__main__":
    print(f"Built {len(build_pages())} dated game pages and sitemap")
