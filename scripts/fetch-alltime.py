"""Snapshot of all-time career leaders (top 100) from Sports-Reference leader pages.
Run: python3 scripts/fetch-alltime.py  ->  src/data/alltime.json
Active players (bold on the page) are flagged; the milestone job swaps in their live ESPN totals."""
import json, re, time, urllib.request, html, datetime
LISTS = {
  "nba": {"points": "https://www.basketball-reference.com/leaders/pts_career.html",
          "threes": "https://www.basketball-reference.com/leaders/fg3_career.html",
          "rebounds": "https://www.basketball-reference.com/leaders/trb_career.html",
          "assists": "https://www.basketball-reference.com/leaders/ast_career.html",
          "steals": "https://www.basketball-reference.com/leaders/stl_career.html",
          "blocks": "https://www.basketball-reference.com/leaders/blk_career.html"},
  "nhl": {"goals": "https://www.hockey-reference.com/leaders/goals_career.html",
          "assists": "https://www.hockey-reference.com/leaders/assists_career.html",
          "points": "https://www.hockey-reference.com/leaders/points_career.html"},
}
out = {"fetchedAt": datetime.date.today().isoformat(), "lists": {}}
for lg, cats in LISTS.items():
    out["lists"][lg] = {}
    for cat, url in cats.items():
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        t = urllib.request.urlopen(req, timeout=20).read().decode("utf-8", "replace")
        # leader table only (first table on the page)
        t = t[t.find("<table"):]
        t = t[: t.find("</table>")]
        rows = []
        for r in re.findall(r"<tr[^>]*>(.*?)</tr>", t, re.S):
            cells = re.findall(r"<td[^>]*>(.*?)</td>", r, re.S)
            if len(cells) < 2:
                continue
            rank = re.sub(r"<[^>]+>", "", cells[0]).strip().rstrip(".")
            name_cell = cells[1]
            active = "<strong>" in name_cell
            name = html.unescape(re.sub(r"<[^>]+>", "", name_cell)).replace("*", "").strip()
            val = re.sub(r"[^\d]", "", re.sub(r"<[^>]+>", "", cells[-1]))
            if not val or not name:
                continue
            rows.append({"rank": int(rank) if rank.isdigit() else None, "name": name, "value": int(val), "active": active})
        out["lists"][lg][cat] = {"source": url, "rows": rows[:100]}
        print(lg, cat, len(rows), rows[:2])
        time.sleep(4)
json.dump(out, open("src/data/alltime.json", "w"), ensure_ascii=False, separators=(",", ":"))
