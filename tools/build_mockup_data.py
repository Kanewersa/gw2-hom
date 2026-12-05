#!/usr/bin/env python3
"""Build the miniature dataset embedded in docs/mockup.html.

Prototype of the real data pipeline. Sources:
  - data/snapshots/2026-12-05-pre-hom/    minis, achievements, categories, groups
  - ../gw2-achie-checker/cache/items.json  item flags, rarity, names (big, reused)
  - GW2 API (live)                         TP prices, currencies, coin icons, missing items
  - Guild Wars 2 Wiki SMW (live)           vendor offers, historical flag

    python3 tools/build_mockup_data.py out.json
"""

import json
import re
import sys
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SNAP = ROOT / "data" / "snapshots" / "2026-12-05-pre-hom"
ITEMS = ROOT.parent / "gw2-achie-checker" / "cache" / "items.json"
API = "https://api.guildwars2.com/v2"
WIKI = "https://wiki.guildwars2.com/api.php"
UA = {"User-Agent": "gw2-hom/0.1 (personal project)"}
RENDER = "https://render.guildwars2.com/file/"
RARITIES = ["Junk", "Basic", "Fine", "Masterwork", "Rare", "Exotic", "Ascended", "Legendary"]
BOUND = {"AccountBound", "SoulbindOnAcquire"}

FESTIVAL_VENDOR = re.compile(r"Halloween|Candy Corn|Wintersday|Dragon Bash|New Year|Four Winds|Festival|Super Adventure|Mad King")
FESTIVAL_CURRENCY = {"Candy Corn Cob", "Snow Diamond", "Festival Token", "Favor of the Festival", "Jorbreaker",
                     "Bauble Bubble", "Plastic Fangs", "Chattering Skull", "Clot of Congealed Screams"}
FESTIVAL_TEXT = re.compile(r"Wintersday|Halloween|Dragon Bash|Lunar New Year|Super Adventure|Four Winds|Mad King")
CURRENCY_ALIASES = {"Trade contract": "Trade Contract", "Trade Contracts": "Trade Contract", "Imperial favor": "Imperial Favor"}


def get(url):
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return json.load(r)
        except Exception:
            time.sleep(2 ** attempt)
    raise RuntimeError(url)


def api(path, **params):
    return get(f"{API}{path}?{urllib.parse.urlencode(params)}")


def api_ids(path, ids):
    ids = sorted(set(ids))
    out = []
    for i in range(0, len(ids), 200):
        out += api(path, ids=",".join(map(str, ids[i:i + 200])))
    return out


def smw(query):
    rows, offset = {}, 0
    while True:
        d = get(WIKI + "?" + urllib.parse.urlencode({"action": "ask", "format": "json", "query": f"{query}|limit=500|offset={offset}"}))
        rows.update(d["query"]["results"])
        offset = d.get("query-continue-offset")
        if not offset:
            return rows
        time.sleep(1)


def short_icon(url):
    return (url or "").removeprefix(RENDER).removesuffix(".png")


def clean(text):
    return re.sub(r"<[^>]+>", "", text or "").strip()


def main(out_path):
    minis = json.loads((SNAP / "minis.json").read_text())
    achievements = json.loads((SNAP / "achievements.json").read_text())
    categories = json.loads((SNAP / "categories.json").read_text())
    groups = json.loads((SNAP / "groups.json").read_text())
    print("loading items cache...", file=sys.stderr)
    items = {it["id"]: it for it in json.loads(ITEMS.read_text())}
    missing = [m["item_id"] for m in minis if m.get("item_id") and m["item_id"] not in items]
    for it in api_ids("/items", missing):
        items[it["id"]] = it
    item_by_name = {}
    for it in items.values():
        item_by_name.setdefault(it["name"], it)

    # Achievement rewards, split into collections and everything else.
    collections_cats = {cid for g in groups if g["name"] == "Collections" for cid in g["categories"]}
    cat_of = {}
    for c in categories:
        for e in c.get("achievements", []):
            cat_of.setdefault(e["id"] if isinstance(e, dict) else e, c["id"])
    mini_items = {m["item_id"]: m["id"] for m in minis if m.get("item_id")}
    ach_for = defaultdict(list)
    for a in achievements:
        if a["id"] not in cat_of:
            continue
        for r in a.get("rewards") or []:
            if r["type"] == "Item" and r["id"] in mini_items:
                ach_for[mini_items[r["id"]]].append([a["name"], int(cat_of[a["id"]] in collections_cats), a["id"]])

    # Wiki: vendor offers and historical flags, keyed by page name (= item name).
    print("wiki: vendors...", file=sys.stderr)
    offers_by_name = defaultdict(list)
    for key, v in smw("[[Sells item.Has item type::Miniature]]|?Sells item|?Has vendor|?Has item cost|?Has requirement").items():
        p = v["printouts"]
        cost = []
        for c in p.get("Has item cost", []):
            val = ((c.get("Has item value") or {}).get("item") or [None])[0]
            cur = ((c.get("Has item currency") or {}).get("item") or [None])[0]
            if val is None or cur is None:
                continue
            cur = CURRENCY_ALIASES.get(cur, cur)
            amount = float(val.replace(",", ""))
            if cur == "Gold":
                cur, amount = "Coin", amount * 10000
            cost.append([int(amount) if amount.is_integer() else amount, cur])
        vendor = (p.get("Has vendor") or [{"fulltext": key.split("#")[0]}])[0]["fulltext"]
        req = "; ".join(r if isinstance(r, str) else r.get("fulltext", "") for r in p.get("Has requirement", []))
        for it in p.get("Sells item", []):
            offers_by_name[it["fulltext"]].append([vendor, cost, req])
    print("wiki: availability...", file=sys.stderr)
    historical = set()
    for key, v in smw("[[Has item type::Miniature]]|?Is historical").items():
        if "t" in v["printouts"].get("Is historical", []):
            historical.add(key)

    # Currency icons: wallet currencies first, then items with the same name.
    currencies = {c["name"]: c for c in api("/currencies", ids="all") if c.get("name")}
    used = {c for offers in offers_by_name.values() for _, cost, _ in offers for _, c in cost}
    cur_out, priced_items = {}, []
    for name in sorted(used):
        base = name.replace(" (historical)", "")
        if base in currencies:
            cur_out[name] = {"icon": short_icon(currencies[base]["icon"]), "wallet": currencies[base]["id"]}
        elif base in item_by_name:
            it = item_by_name[base]
            cur_out[name] = {"icon": short_icon(it.get("icon")), "item": it["id"]}
            if not BOUND & set(it.get("flags", [])):
                priced_items.append(it["id"])
        else:
            cur_out[name] = {"icon": ""}

    # TP prices for tradeable minis and tradeable vendor currencies.
    tradeable = [m["item_id"] for m in minis if m.get("item_id") in items and not BOUND & set(items[m["item_id"]].get("flags", []))]
    prices = {p["id"]: p["sells"]["unit_price"] for p in api_ids("/commerce/prices", tradeable + priced_items) if p["sells"]["quantity"]}
    for name, c in cur_out.items():
        if c.get("item") in prices:
            c["tp"] = prices[c["item"]]

    coins = {f["id"].removeprefix("ui_coin_"): short_icon(f["icon"]) for f in api("/files", ids="ui_coin_gold,ui_coin_silver,ui_coin_copper")}

    out_minis = []
    for m in minis:
        it = items.get(m.get("item_id"), {})
        name = it.get("name") or m["name"]
        unlock = clean(m.get("unlock"))
        src = set()
        price = prices.get(m.get("item_id"))
        if price:
            src.add("tp")
        offers = []
        seen = set()
        for vendor, cost, req in offers_by_name.get(name, []) + (offers_by_name.get(m["name"], []) if m["name"] != name else []):
            sig = json.dumps([cost, req])
            if sig in seen or not cost:
                continue
            seen.add(sig)
            hist = "historical" in vendor or any("historical" in c for _, c in cost)
            curs = {c for _, c in cost}
            if "Gem" in curs:
                kind = "gem"
            elif any("Black Lion" in c for c in curs) or "Black Lion" in vendor:
                kind = "blc"
            elif FESTIVAL_VENDOR.search(vendor) or curs & FESTIVAL_CURRENCY:
                kind = "fest"
            else:
                kind = "vendor"
            offers.append([vendor.replace("/historical", ""), cost, int(hist), kind, req])
            if not hist:
                src.add(kind)
        achs = ach_for.get(m["id"], [])
        for a in achs:
            src.add("coll" if a[1] else "ach")
        if "Mystic Forge" in unlock:
            src.add("forge")
        if "Black Lion" in unlock:
            src.add("blc")
        if "Gem Store" in unlock:
            src.add("gem")
        if FESTIVAL_TEXT.search(unlock):
            src.add("fest")
        if not src:
            src.add("other")

        # Cheapest gold-equivalent: TP, or a vendor offer paid only in coin and tradeable items.
        gold = price
        for vendor, cost, hist, _, req in offers:
            if hist or req:
                continue
            total = 0
            for amount, cur in cost:
                if cur == "Coin":
                    total += amount
                elif cur_out.get(cur, {}).get("tp"):
                    total += amount * cur_out[cur]["tp"]
                else:
                    total = None
                    break
            if total is not None and (gold is None or total < gold):
                gold = int(total)

        out_minis.append({
            "id": m["id"], "it": m.get("item_id"), "n": m["name"], "i": short_icon(m.get("icon")), "o": m.get("order", 0),
            "r": RARITIES.index(it["rarity"]) if it.get("rarity") in RARITIES else 1,
            "tp": price, "g": gold, "s": sorted(src), "v": offers, "a": achs, "u": unlock,
            "h": int(name in historical or m["name"] in historical),
        })

    data = {"generated": time.strftime("%Y-%m-%d"), "coins": coins, "currencies": cur_out, "minis": out_minis}
    Path(out_path).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    counts = defaultdict(int)
    for m in out_minis:
        for s in m["s"]:
            counts[s] += 1
    print(len(out_minis), "minis", dict(counts), "historical", sum(m["h"] for m in out_minis),
          "with gold price", sum(1 for m in out_minis if m["g"]), file=sys.stderr)


if __name__ == "__main__":
    main(sys.argv[1])
