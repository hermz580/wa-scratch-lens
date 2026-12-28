"""Build crawlable, dated game snapshots from the same JSON the app displays."""
from __future__ import annotations

import json
from datetime import date
from html import escape
from pathlib import Path
from urllib.parse import quote_plus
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
        # Washington ticket art is not shown (WA Lottery asked, Dec 2026): Scratchtastic's own original ticket art (tiles/build.mjs) instead.
        image = BASE + "assets/gold-ticket-scene.png"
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
<p><img src="../../tiles/wa/{number}.svg?v=3" alt="Scratchtastic art for game #{number}" width="240" height="320" loading="lazy"></p>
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
<p role="note">Washington's Lottery is in no way affiliated with Scratchtastic, Harpstar Unlimited or its founder, Herman Harp.</p>
<p>These {len(games)} pages reflect the source snapshot labeled {escape(str(stamp))}. They are not live ticket inventory or buying recommendations. Confirm any game with <a href="https://walottery.com/Scratch/explorer.aspx">Washington Lottery</a>.</p>
<p>Read <a href="../learn-probability/">how prize odds and session profit differ</a>.</p><ul class="game-index">{links}</ul></section></main></body></html>''', encoding="utf-8")
    urls = [BASE, BASE + "learn-probability/", BASE + "games/"] + [BASE + "games/" + str(int(g["id"])) + "/" for g in games]
    for code in STATE_PAGES:
        if (root / "data" / f"{code}.json").exists():
            state_paths, state_urls = build_state_pages(root, code)
            paths += state_paths
            urls += state_urls
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(f"<url><loc>{xml_escape(url)}</loc></url>" for url in urls) + "\n</urlset>\n"
    (root / "sitemap.xml").write_text(sitemap, encoding="utf-8")
    return paths


STATE_PAGES = {
    "sc": {
        "name": "South Carolina", "upper": "SOUTH CAROLINA", "abbr": "SC",
        "who": "the South Carolina Education Lottery",
        "src": ("South Carolina prizes-remaining report", "https://www.sceducationlottery.com/Games/PrizesRemaining"),
        "win": ("South Carolina claimed-winners report", "https://www.sceducationlottery.com/Games/WinnersReport"),
        "help": ("1-877-452-5155", "South Carolina Gambling Helpline",
                 "https://bhdd.sc.gov/office-substance-use-services/services/treatment/gambling-addiction-services"),
        "stamp": "Source timestamp", "counts": "estimated unclaimed",
        "claims_title": "Where this game’s $500+ prizes were claimed",
    },
    "nm": {
        "name": "New Mexico", "upper": "NEW MEXICO", "abbr": "NM",
        "who": "the New Mexico Lottery",
        "src": ("New Mexico scratcher page", "https://www.nmlottery.com/games/scratchers/"),
        "win": ("New Mexico winners page", "https://www.nmlottery.com/winners/"),
        "help": ("1-800-572-1142", "New Mexico Council on Problem Gambling",
                 "https://www.gcb.nm.gov/compulsive-and-problem-gambling/help-is-available/"),
        "stamp": "Read at (New Mexico posts no update time)", "counts": "unclaimed",
        "claims_title": "This game’s $5,000+ winners",
    },
}


def affiliation_notice(code: str) -> str:
    """Use the same state-specific lottery wording as the app's state definitions."""
    cfg = STATE_PAGES[code]
    lottery = cfg["who"]
    if lottery.startswith("the "):
        lottery = "The " + lottery[4:]
    return f"{lottery} is in no way affiliated with Scratchtastic, Harpstar Unlimited or its founder, Herman Harp."


def _odds(x) -> str:
    if not x:
        return "—"
    x = float(x)
    return f"1 in {x:,.2f}" if x < 100 else f"1 in {x:,.0f}"


def _map(store: str, address: str, city: str, abbr: str) -> str:
    query = ", ".join(part for part in (store, address, city, abbr) if part)
    return "https://www.google.com/maps/search/?api=1&query=" + quote_plus(query)


def _claims_html(code: str, cfg: dict, game: dict, info: dict | None, window: dict) -> str:
    name = escape(str(game["name"]))
    abbr = cfg["abbr"]
    if code == "sc":
        span = f"{window.get('from') or '?'} to {window.get('to') or '?'}"
        if not info:
            return (f'<p>No claims of $500 or more for {name} show in the state’s report for {escape(span)}.</p>')
        rows = "".join(
            f'<li><a href="{escape(_map(store, address, city, abbr), quote=True)}" rel="noopener">{escape(store)}</a>, {escape(city)} · {n} claim{"s" if n > 1 else ""}</li>'
            for n, store, address, city in info["top"])
        shared = (f'<p class="fineprint">South Carolina’s report names this game without its price, so these counts include every price version called {name}.</p>'
                  if info["shared"] else "")
        return (f'<p><b>{info["n"]:,}</b> claim{"s" if info["n"] != 1 else ""} of $500 or more at <b>{info["store_count"]:,}</b> store{"s" if info["store_count"] != 1 else ""}, {escape(span)}. '
                f'Biggest: <b>${info["biggest"]:,.0f}</b>.</p><ol class="game-index">{rows}</ol>{shared}')
    if not info:
        return (f'<p>No $5,000+ wins for {name} have shown on New Mexico’s winners page since we started reading it'
                f'{" on " + escape(window["from"]) if window.get("from") else ""}.</p>')
    rows = "".join(
        f'<li>{escape(c[0])} · <b>${c[1]:,.0f}</b> · <a href="{escape(_map(c[3], c[4], c[5], abbr), quote=True)}" rel="noopener">{escape(c[3])}</a>, {escape(c[5])}</li>'
        for c in info["recent"])
    return f'<p>{info["n"]:,} win{"s" if info["n"] != 1 else ""} of $5,000 or more seen so far. Winners’ names are left out.</p><ul class="game-index">{rows}</ul>'


def build_state_pages(root: Path, code: str) -> tuple[list[Path], list[str]]:
    """Dated game report pages for one more state, in that state's own colours."""
    from state_winners import STATES as WIN, game_index, load_claims, per_game

    cfg = STATE_PAGES[code]
    data_dir = root / "data"
    payload = json.loads((data_dir / f"{code}.json").read_text(encoding="utf-8"))
    games = payload["games"]
    stamp = payload.get("source_updated") or payload["generated_at"]
    generated = payload["generated_at"]
    hot_path = data_dir / f"hotspots-{code}.json"
    hot = json.loads(hot_path.read_text(encoding="utf-8")) if hot_path.exists() else {}
    window = hot.get("window") or {}
    as_of = date.fromisoformat(str(hot.get("generated_at") or generated)[:10])
    claims = per_game(load_claims(code, data_dir), game_index(games), WIN[code]["window_days"], as_of)

    out = root / "games" / code
    out.mkdir(parents=True, exist_ok=True)
    current = {str(int(g["id"])) for g in games}
    for directory in out.iterdir():
        if directory.is_dir() and directory.name.isdecimal() and directory.name not in current:
            page = directory / "index.html"
            if page.exists():
                page.unlink()
            directory.rmdir()
    base = BASE + "games/" + code + "/"
    help_line = (f'<p class="fineprint">Need help? Call {cfg["help"][0]} · '
                 f'<a href="{cfg["help"][2]}">{cfg["help"][1]}</a>. Must be 18+.</p>')
    head = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&display=swap">'
            '<link rel="stylesheet" href="../../../styles.css"><link rel="stylesheet" href="../../../refresh.css">'
            '<link rel="stylesheet" href="../../../probability.css"><link rel="stylesheet" href="../../../state.css">')
    paths = []
    for game in games:
        number = str(int(game["id"]))
        name = escape(str(game["name"]))
        price = float(game["cost"])
        extra = game.get("extra") or {}
        canonical = base + number + "/"
        image = escape(str(game.get("img") or ""), quote=True)
        tier_odds = extra.get("tier_odds") or []
        rows = []
        for i, tier in enumerate(game.get("tiers") or []):
            value = tier.get("value")
            if value is None:
                kind = "Free ticket, no cash value" if "FREE" in str(tier["label"]).upper() else "Unknown cash value"
            else:
                kind = "Profit on one ticket" if value > price else "Break even on one ticket" if value == price else "Less than ticket price"
            odds_cell = f"<td>{_odds(tier_odds[i] if i < len(tier_odds) else None)}</td>" if code == "nm" else ""
            rows.append(f'<tr><td>{escape(str(tier["label"]))}</td><td>{kind}</td>{odds_cell}<td>{int(tier["rem"]):,} of {int(tier["total"]):,} {cfg["counts"]}</td></tr>')
        odds_head = "<th>State’s odds</th>" if code == "nm" else ""
        facts = launch_facts(game)
        floor = "at least " if facts["return_is_floor"] else ""
        ret = "unknown" if facts["return"] is None else f"{floor}{round(facts['return'] * 100)}¢"
        top = (game.get("tiers") or [{}])[0]
        top_line = f"{escape(str(top['label']))} top prize" if top.get("total") else "Top prize status unknown"
        summary = (f"{name}: any prize {one_in(facts['any'])}, a prize above the ${price:,.0f} price {one_in(facts['profit'])}, "
                   f"{ret} cash back per $1 at launch. Dated {cfg['name']} report, not live inventory.")
        dates = []
        if extra.get("start_date"):
            dates.append(f"Game started <b>{escape(str(extra['start_date']))}</b>.")
        if extra.get("top_prize_odds"):
            dates.append(f"Published top prize odds: <b>{_odds(extra['top_prize_odds'])}</b>.")
        if extra.get("last_sell"):
            dates.append(f"Last day to sell: <b>{escape(str(extra['last_sell']))}</b>.")
        if extra.get("last_claim"):
            dates.append(f"Last day to claim: <b>{escape(str(extra['last_claim']))}</b>.")
        game_link = extra.get("game_url") if str(extra.get("game_url") or "").startswith("https://") else cfg["src"][1]
        page = f'''<!doctype html>
<html lang="en" data-state="{code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{name} Game #{number} Prize Report · {cfg["name"]} | Scratchtastic</title>
<meta name="description" content="{summary}">
<meta property="og:type" content="article"><meta property="og:title" content="{name} · {cfg["name"]} scratch game #{number}">
<meta property="og:description" content="{summary}"><meta property="og:url" content="{canonical}"><meta property="og:image" content="{image}">
<link rel="canonical" href="{canonical}"><link rel="icon" href="../../../icons/favicon.ico" sizes="any">
{head}
</head><body><header class="top"><div class="brand"><img src="../../../icons/icon-32.png" width="32" height="32" alt=""><span class="brand-mini">Scratchtastic</span></div><a href="../../../?state={code}#all-games">All {cfg["abbr"]} games ↗</a></header>
<main><article class="card probability-lab"><p class="eyebrow">{cfg["upper"]} GAME #{number} / DATED REPORT</p>
<h1>{name}</h1><p>Ticket price: <b>${price:,.2f}</b>. Published overall prize odds: <b>about 1 in {escape(str(game.get("odds", "unknown")))}</b>. Published odds may be rounded.</p>
<p>{" ".join(dates)}</p>
<p><img src="{image}" alt="{name} scratch ticket art" width="220" loading="lazy"></p>
<div class="truth" role="group" aria-label="Four separate questions about this game">
<div class="truth-cell" style="--i:0"><span class="truth-icon" aria-hidden="true">🎟️</span><small>Any prize at all</small><b>{one_in(facts["any"])}</b><span>at launch, includes prizes worth the ticket price or less</span><span class="ev ev-derived">Derived</span></div>
<div class="truth-cell" style="--i:1"><span class="truth-icon" aria-hidden="true">💵</span><small>A prize that beats the ticket price</small><b>{one_in(facts["profit"])}</b><span>at launch, one ticket</span><span class="ev ev-derived">Derived</span></div>
<div class="truth-cell" style="--i:2"><span class="truth-icon" aria-hidden="true">🪙</span><small>Cash returned per $1</small><b>{ret}</b><span>long-run average at launch, before tax{"; free-ticket prizes count as $0, so this is a floor" if facts["return_is_floor"] else ""}</span><span class="ev ev-derived">Derived</span></div>
<div class="truth-cell" style="--i:3"><span class="truth-icon" aria-hidden="true">👑</span><small>Top prizes unclaimed</small><b>{int(top.get("rem", 0)):,} of {int(top.get("total", 0)):,}</b><span>{top_line}; unclaimed is not the same as unsold</span><span class="ev ev-published">Published</span></div>
</div>
<p class="fineprint"><b>Derived</b> = exact arithmetic on the prize table ({int(float(game.get("printed") or 0)):,} tickets printed, estimated from the published odds). <b>Published</b> = reported by {cfg["who"]}. Today's odds depend on which tickets are still unsold, which is not public.</p>
<p><b>{cfg["stamp"]}:</b> {escape(str(stamp))}. <b>Scratchtastic file generated:</b> {escape(str(generated))}.</p>
<h2>Reported prize ladder</h2><div class="table-wrap"><table class="prize-table"><thead><tr><th>Prize</th><th>Meaning</th>{odds_head}<th>Claim report</th></tr></thead><tbody>{"".join(rows)}</tbody></table></div>
<h2>{cfg["claims_title"]}</h2>{_claims_html(code, cfg, game, claims.get(int(game["id"])), window)}
<p class="fineprint">A store's past winners don't change anyone's odds. Every ticket has the same chance wherever it's sold.</p>
<p>One ticket's profit and a whole session's profit differ. See <a href="../../../learn-probability/">how scratch ticket odds work</a>.</p>
<p class="fineprint">Official sources: <a href="{escape(str(game_link), quote=True)}">{cfg["name"]} game page</a> · <a href="{cfg["src"][1]}">{cfg["src"][0]}</a> · <a href="{cfg["win"][1]}">{cfg["win"][0]}</a>. Check the current official report before making a decision.</p>
{help_line}
</article></main><footer><p>These pages are dated snapshots, not predictions. Scratchtastic is not affiliated with any state lottery.</p></footer></body></html>'''
        path = out / number / "index.html"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(page, encoding="utf-8")
        paths.append(path)
    links = "\n".join(f'<li><a href="{int(g["id"])}/">{escape(str(g["name"]))} · Game #{int(g["id"])} · ${float(g["cost"]):,.2f}</a></li>'
                      for g in sorted(games, key=lambda item: (float(item["cost"]), str(item["name"]))))
    (out / "index.html").write_text(f'''<!doctype html><html lang="en" data-state="{code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{cfg["name"]} Scratch Game Prize Reports | Scratchtastic</title><meta name="description" content="Browse dated {cfg["name"]} scratch game prize reports and where big prizes were claimed.">
<link rel="canonical" href="{base}"><link rel="icon" href="../../icons/favicon.ico" sizes="any">
{head.replace("../../../", "../../")}</head>
<body><header class="top"><div class="brand"><img src="../../icons/icon-32.png" width="32" height="32" alt=""><span class="brand-mini">Scratchtastic</span></div><a href="../../?state={code}">Main app ↗</a></header>
<main><section class="card probability-lab"><p class="eyebrow">DATED SOURCE REPORTS</p><h1>{cfg["name"]} scratch games</h1>
<p role="note">{escape(affiliation_notice(code))}</p>
<p>These {len(games)} pages reflect the source snapshot labeled {escape(str(stamp))}. They are not live ticket inventory or buying recommendations. Confirm any game with <a href="{cfg["src"][1]}">{cfg["src"][0]}</a>.</p>
<p>Read <a href="../../learn-probability/">how prize odds and session profit differ</a>.</p><ul class="game-index">{links}</ul>
{help_line}</section></main></body></html>''', encoding="utf-8")
    return paths, [base] + [base + str(int(g["id"])) + "/" for g in games]


if __name__ == "__main__":
    print(f"Built {len(build_pages())} dated game pages and sitemap")
