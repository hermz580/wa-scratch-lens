"""Build crawlable, dated game snapshots from the same JSON the app displays."""
from __future__ import annotations

import json
from html import escape
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

ROOT = Path(__file__).parent / "docs"
BASE = "https://harpstarunlimited.com/scratchtastic/"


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
        page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{name} Game #{number} Prize Report | Scratchtastic</title>
<meta name="description" content="Dated Washington scratch game #{number} prize report and plain-language prize ladder. Reported claims are not live ticket inventory.">
<link rel="canonical" href="{canonical}"><link rel="icon" href="../../icons/favicon.ico" sizes="any">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&display=swap">
<link rel="stylesheet" href="../../styles.css"><link rel="stylesheet" href="../../refresh.css"><link rel="stylesheet" href="../../probability.css">
</head><body><header class="top"><div class="brand"><img src="../../icons/icon-32.png" width="32" height="32" alt=""><span class="brand-mini">Scratchtastic</span></div><a href="../../#all-games">All games ↗</a></header>
<main><article class="card probability-lab"><p class="eyebrow">WASHINGTON GAME #{number} / DATED REPORT</p>
<h1>{name}</h1><p>Ticket price: <b>${price:,.2f}</b>. Published overall prize odds: <b>about 1 in {escape(str(game.get("odds", "unknown")))}</b>. Published odds may be rounded.</p>
<p><img src="{image}" alt="{name} scratch ticket art" width="220" loading="lazy"></p>
<p><b>Source timestamp:</b> {escape(str(stamp))}. <b>Scratchtastic file generated:</b> {escape(str(generated))}.</p>
<h2>Reported prize ladder</h2><div class="table-wrap"><table class="prize-table"><thead><tr><th>Prize</th><th>Meaning</th><th>Claim report</th></tr></thead><tbody>{rows_html}</tbody></table></div>
<p class="fineprint">Published: price, rounded overall odds, and prize claim counts. Derived: the one-ticket prize categories above. Modeled odds are intentionally omitted here because actual unsold inventory is unknown. “Unclaimed” does not mean a prize ticket is still on sale; it may already be sold or awaiting a claim.</p>
<p>One ticket's profit and a whole session's profit differ. See <a href="../../learn-probability/">how scratch ticket odds work</a> or try the <a href="../../#probability-lab">hypothetical Probability Lab</a>.</p>
<p class="fineprint">Official source: <a href="https://walottery.com/Scratch/explorer.aspx">Washington Lottery scratch explorer</a>. Check the current official report before making a decision.</p>
</article></main><footer><p>These pages are dated snapshots, not predictions. Scratchtastic is not affiliated with Washington's Lottery.</p></footer></body></html>'''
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
<p>Read <a href="../learn-probability/">how prize odds and session profit differ</a>.</p><ul class="game-index">{links}</ul></section></main></body></html>''', encoding="utf-8")
    urls = [BASE, BASE + "learn-probability/", BASE + "games/"] + [BASE + "games/" + str(int(g["id"])) + "/" for g in games]
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(f"<url><loc>{xml_escape(url)}</loc></url>" for url in urls) + "\n</urlset>\n"
    (root / "sitemap.xml").write_text(sitemap, encoding="utf-8")
    return paths


if __name__ == "__main__":
    print(f"Built {len(build_pages())} dated game pages and sitemap")
