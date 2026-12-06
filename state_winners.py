"""Winning stores for South Carolina and New Mexico.

South Carolina posts every claim of $500 or more from the last three months
(claim date, amount, game, county, store, address, city). New Mexico posts
winners of $5,000 or more (winner name and home town, amount, game, date,
store). Neither gives map coordinates.

This module keeps scratch games only, never stores a winner's name or home
town, and keeps its own history so counts can reach past the state's window.
It writes, per state:

  docs/data/winners-<st>.json   history of claims (newest first)
  docs/data/hotspots-<st>.json  the app's store list, same shape as WA's

A failure for one state never blocks the other or the game data.
"""
from __future__ import annotations

import html as html_lib
import json
import re
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import time
import urllib.request
from urllib.error import URLError

DATA_DIR = Path(__file__).parent / "docs" / "data"
NEW_STORE_DAYS = 14
KEEP_DAYS = 400          # history kept per state
EVENTS = 30              # newest claims shown in the app

STATES = {
    "sc": {
        "abbr": "SC",
        "url": "https://www.sceducationlottery.com/Games/WinnersReport",
        "window_days": 90,  # the app's counts cover the same three months the state lists
        "win_word": "claims",
        "note": "Scratch claims of $500 or more, from South Carolina's claimed-winners report.",
    },
    "nm": {
        "abbr": "NM",
        "url": "https://www.nmlottery.com/winners/",
        "window_days": None,  # so few big wins that every one we've seen counts
        "win_word": "big wins",
        "note": "Scratch wins of $5,000 or more, from New Mexico's winners page. Winners' names are left out.",
    },
}

def _fetch_html(url: str, timeout: int) -> str:
    """Fetch a page the same way the Node state loaders do, with retries."""
    last = None
    for wait in (0, 3, 8):
        time.sleep(wait)
        try:
            request = urllib.request.Request(url, headers={
                "User-Agent": "Scratchtastic-data-loader (public scratch ticket data)", "Accept": "text/html,*/*"})
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read().decode("utf-8", errors="replace")
        except (URLError, TimeoutError) as exc:
            last = exc
    raise ValueError(f"could not read {url}: {last}")


_TAG = re.compile(r"<[^>]+>")


def _text(fragment: str) -> str:
    return re.sub(r"\s+", " ", html_lib.unescape(_TAG.sub(" ", fragment))).strip()


def _amount(text: str) -> float:
    digits = re.sub(r"[^\d.]", "", text or "")
    if not digits:
        raise ValueError(f"no amount in {text!r}")
    return float(digits)


def norm_name(name: str) -> str:
    """Match a winners-list game name to the game list: drop price tags, marks and punctuation case."""
    name = html_lib.unescape(name or "")
    name = re.sub(r"\(\s*\$\d+\s*\)", "", name)
    name = re.sub(r"[®™!]", "", name)
    return re.sub(r"\s+", " ", name).strip().upper()


def game_index(games: list[dict]) -> dict[str, list[int]]:
    index: dict[str, list[int]] = defaultdict(list)
    for g in games:
        index[norm_name(str(g["name"]))].append(int(g["id"]))
    return dict(index)


SC_COLUMNS = {"date": "date", "amount": "amount", "game": "game", "county": "county",
              "retailer name": "store", "name": "store", "address": "address", "city": "city"}


def _sc_columns(table: str) -> list[str]:
    """Column keys in table order, read from the header row so a reordered table still parses."""
    head = table.split("</thead>", 1)[0] if "</thead>" in table else ""
    keys = []
    for th in re.findall(r"<th\b[^>]*>(.*?)</th>", head, flags=re.S):
        label = _text(th).lower()
        key = next((v for k, v in SC_COLUMNS.items() if k == label), None)
        if key is None:
            key = next((v for k, v in SC_COLUMNS.items() if k in label), label)
        keys.append(key)
    return keys or ["date", "amount", "game", "county", "store", "address", "city"]


def parse_sc(page: str, names: dict[str, list[int]]) -> list[list]:
    """Rows of the claimed-winners table that are scratch games.

    Scratch names are printed in capitals and draw games in mixed case
    ("Powerball", "Pick 3"); a name that matches the game list always counts.
    Cells are read by position under the header row, so the parser doesn't
    depend on per-cell labels that the page may or may not include.
    """
    start = page.find('id="winnersreport"')
    if start < 0:
        raise ValueError("South Carolina winners table was not found")
    end = page.find("</table>", start)
    table = page[start:end if end > 0 else len(page)]
    columns = _sc_columns(table)
    body = table.split("</thead>", 1)[-1]
    rows = re.findall(r"<tr\b[^>]*>(.*?)</tr>", body, flags=re.S)
    claims = []
    for row in rows:
        cells = [_text(c) for c in re.findall(r"<td\b[^>]*>(.*?)</td>", row, flags=re.S)]
        if len(cells) < len(columns):
            continue
        cell = dict(zip(columns, cells))
        try:
            game = cell["game"]
            if norm_name(game) not in names and game != game.upper():
                continue  # a draw game
            claims.append([
                datetime.strptime(cell["date"], "%m/%d/%Y").date().isoformat(),
                _amount(cell["amount"]),
                game,
                cell["store"],
                cell["address"],
                cell["city"].title(),
            ])
        except (KeyError, ValueError):
            continue  # skip one malformed row, keep the rest
    if not claims:
        raise ValueError(f"South Carolina winners table had no scratch claims "
                         f"(page {len(page):,} chars, table {len(table):,} chars, {len(rows)} rows, columns {columns})")
    return claims


def parse_nm(page: str) -> list[list]:
    """Scratch winners from the first page of New Mexico's winners list.

    The heading of each entry (the winner's name and home town) is dropped
    before anything else is read, so it never reaches the files.
    """
    blocks = re.split(r'<div class="filter-block">', page)[1:]
    if not blocks:
        raise ValueError("New Mexico winners list was not found")
    claims = []
    for block in blocks:
        block = re.sub(r"<h3.*?</h3>", "", block, flags=re.S)  # name and home town
        if "/games/scratchers/" not in block:
            continue  # a draw game
        try:
            amount = _amount(_text(re.search(r'class="winnings">(.*?)</p>', block, re.S).group(1)))
            when = datetime.strptime(_text(re.search(r'class="winning-date">(.*?)</p>', block, re.S).group(1)), "%B %d, %Y").date()
            info = block.split('class="winner-information"', 1)[1]
            strong = re.search(r"<strong>(.*?)</strong>", info, re.S)
            game = _text(strong.group(1)) if strong else ""
            store_html = re.search(r"<p>((?:(?!<strong>).)*?<br\s*/?>.*?)</p>", info, re.S)
            lines = [_text(x) for x in re.split(r"<br\s*/?>", store_html.group(1))] if store_html else []
            lines = [x for x in lines if x]
            if len(lines) < 2:
                continue
            if len(lines) == 2 and game:
                # Some entries put the store, not the game, in bold: store / address, city.
                game, lines = "", [game, *lines]
            store, city = lines[0], lines[-1].title()
            address = ", ".join(lines[1:-1])
            claims.append([when.isoformat(), amount, game, store, address, city])
        except (AttributeError, IndexError, ValueError):
            continue
    return claims


def merge(history: list[list], fresh: list[list], today: date) -> list[list]:
    """Add newly seen claims to the history; keep KEEP_DAYS, newest first.

    A claim is the same claim when its date, amount, game, store and address
    match. Two identical claims on one day count once; that undercounts a
    store slightly rather than double counting on every run.
    """
    seen = {tuple(c[:5]) for c in history}
    out = list(history)
    for c in fresh:
        if tuple(c[:5]) not in seen:
            seen.add(tuple(c[:5]))
            out.append(c)
    cutoff = (today - timedelta(days=KEEP_DAYS)).isoformat()
    out = [c for c in out if c[0] >= cutoff]
    out.sort(key=lambda c: (c[0], c[1]), reverse=True)
    return out


def store_id(name: str, address: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", f"{name} {address}".lower()).strip("-")


def build(code: str, claims: list[list], games: list[dict], today: date, generated: str) -> dict:
    """Pure transform: claim history + the state's game list -> the app's store payload."""
    cfg = STATES[code]
    names = game_index(games)
    window = claims
    if cfg["window_days"]:
        cutoff = (today - timedelta(days=cfg["window_days"])).isoformat()
        window = [c for c in claims if c[0] >= cutoff]
    first_seen: dict[str, str] = {}
    for c in claims:  # newest first, so the last write is the earliest claim
        first_seen[store_id(c[3], c[4])] = c[0]
    new_after = (today - timedelta(days=NEW_STORE_DAYS)).isoformat()
    span_start = claims[-1][0] if claims else None

    stores: dict[str, dict] = {}
    for c in window:
        sid = store_id(c[3], c[4])
        s = stores.setdefault(sid, {"id": sid, "name": c[3], "address": c[4], "city": c[5],
                                    "amount": 0.0, "wins": 0, "total": 0.0, "last": c[0]})
        s["wins"] += 1
        s["total"] += c[1]
        s["amount"] = max(s["amount"], c[1])
    for s in stores.values():
        # New only once our history reaches back before the new-store window.
        s["is_new"] = bool(span_start and span_start < new_after and first_seen[s["id"]] >= new_after)
    store_rows = sorted(stores.values(), key=lambda s: (-s["wins"], -s["total"], s["name"]))

    cities = defaultdict(lambda: {"stores": 0, "wins": 0, "total": 0.0, "biggest": 0.0})
    for s in store_rows:
        city = cities[s["city"]]
        city["stores"] += 1
        city["wins"] += s["wins"]
        city["total"] += s["total"]
        city["biggest"] = max(city["biggest"], s["amount"])
    city_rows = sorted(({"city": k, **v} for k, v in cities.items()), key=lambda r: (-r["wins"], -r["total"]))

    display = {}
    for g in games:
        display.setdefault(norm_name(str(g["name"])), str(g["name"]))

    def label(c):
        if not c[2]:
            return "a scratch game"
        return display.get(norm_name(c[2])) or (c[2].title() if c[2] == c[2].upper() else c[2])

    events = [{"t": c[0] + "T12:00:00+00:00", "id": store_id(c[3], c[4]), "name": c[3], "city": c[5],
               "amount": c[1], "game": label(c),
               "ids": names.get(norm_name(c[2]), []),
               "message": f"${c[1]:,.0f} on {label(c)} at {c[3]}, {c[5]}"} for c in window[:EVENTS]]
    return {
        "generated_at": generated, "state": cfg["abbr"], "source_url": cfg["url"], "note": cfg["note"],
        "win_word": cfg["win_word"], "no_coords": True,
        "window": {"from": window[-1][0] if window else None, "to": window[0][0] if window else None,
                   "claims": len(window)},
        "store_count": len(store_rows), "stores": store_rows[:200], "cities": city_rows[:60], "events": events,
    }


def per_game(claims: list[list], names: dict[str, list[int]], window_days: int | None, today: date) -> dict[int, dict]:
    """Claims per game id for the game report pages. Shared names count for every price version."""
    if window_days:
        cutoff = (today - timedelta(days=window_days)).isoformat()
        claims = [c for c in claims if c[0] >= cutoff]
    out: dict[int, dict] = {}
    for c in claims:
        ids = names.get(norm_name(c[2]), [])
        for gid in ids:
            g = out.setdefault(gid, {"n": 0, "biggest": 0.0, "shared": len(ids) > 1, "stores": defaultdict(int), "recent": []})
            g["n"] += 1
            g["biggest"] = max(g["biggest"], c[1])
            g["stores"][(c[3], c[4], c[5])] += 1
            if len(g["recent"]) < 8:
                g["recent"].append(c)
    for g in out.values():
        g["top"] = sorted(((n, *k) for k, n in g["stores"].items()), key=lambda r: (-r[0], r[1]))[:5]
        g["store_count"] = len(g["stores"])
        del g["stores"]
    return out


def load_games(code: str, data_dir: Path = DATA_DIR) -> list[dict]:
    path = data_dir / f"{code}.json"
    return json.loads(path.read_text(encoding="utf-8"))["games"] if path.exists() else []


def load_claims(code: str, data_dir: Path = DATA_DIR) -> list[list]:
    path = data_dir / f"winners-{code}.json"
    return json.loads(path.read_text(encoding="utf-8")).get("claims", []) if path.exists() else []


def run(code: str, data_dir: Path = DATA_DIR, page: str | None = None, now: datetime | None = None,
        fetch_html=_fetch_html) -> bool:
    """Fetch, merge and write one state. Returns True when its files changed."""
    now = now or datetime.now(timezone.utc)
    today = now.date()
    games = load_games(code, data_dir)
    names = game_index(games)
    page = page if page is not None else fetch_html(STATES[code]["url"], 60)
    fresh = parse_sc(page, names) if code == "sc" else parse_nm(page)
    history = load_claims(code, data_dir)
    claims = merge(history, fresh, today)
    hist_path, out_path = data_dir / f"winners-{code}.json", data_dir / f"hotspots-{code}.json"
    if claims == history and out_path.exists():
        return False
    payload = build(code, claims, games, today, now.isoformat(timespec="seconds"))
    data_dir.mkdir(parents=True, exist_ok=True)
    hist_path.write_text(json.dumps({"version": 1, "fields": ["date", "amount", "game", "store", "address", "city"],
                                     "claims": claims}, separators=(",", ":")), encoding="utf-8")
    out_path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    return True


if __name__ == "__main__":
    # python state_winners.py [sc|nm ...] [--html sc=path nm=path]  (--html reads saved pages, for seeding/tests)
    args = sys.argv[1:]
    pages = {}
    if "--html" in args:
        at = args.index("--html")
        for pair in args[at + 1:]:
            k, _, v = pair.partition("=")
            pages[k] = Path(v).read_text(encoding="utf-8")
        args = args[:at]
    for st in args or list(STATES):
        try:
            print(f"{st.upper()} winning stores " + ("updated" if run(st, page=pages.get(st)) else "unchanged"))
        except Exception as exc:  # never fail the data job over the store list
            print(f"{st.upper()} winning stores skipped: {exc}", file=sys.stderr)
