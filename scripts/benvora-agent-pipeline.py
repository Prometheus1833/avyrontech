"""Operational handoff between the existing Benvora agents and their private AVYRON project."""

import argparse
import collections
import datetime as dt
import hashlib
import json
import os
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.parse import parse_qs, urlparse

BASE = Path.home() / "Documents/ChatGPT"
AVY = Path(os.environ.get("AVYRON_REPO", Path(__file__).resolve().parents[1]))
BEN = Path(os.environ.get("BENVORA_REPO", BASE / "Benvora Grup"))
OUTPUT = (BASE / "outputs/benvora-social").resolve()
PID = "aip_0f632b8fa3aa4e50b36fbceca8eb957c"
SLUG = "benvora-grup-masaj-la-birou-2dc78ae3"
PORTAL = Path.home() / ".codex/skills/benvora-leads-avy/scripts/portal.py"
now = int(time.time() * 1000)
day = 86400000
statements = []


def q(value):
    return "'" + str(value).replace("'", "''") + "'"


def db(sql, client=False):
    repo, name = (BEN, "benvora-grup-app") if client else (AVY, "avyron-db")
    executable = repo / "node_modules/.bin/wrangler"
    if not executable.is_file():
        executable = BEN / "node_modules/.bin/wrangler"
    command = [
        str(executable),
        "d1",
        "execute",
        name,
        "--config",
        "wrangler.jsonc",
        "--env=",
        "--remote",
        "--json",
    ]
    if sql.lstrip().upper().startswith("SELECT"):
        out = subprocess.check_output([*command, "--command", sql], cwd=repo)
    else:
        with tempfile.NamedTemporaryFile("w", suffix=".sql", encoding="utf-8") as sql_file:
            sql_file.write(sql)
            sql_file.flush()
            out = subprocess.check_output([*command, "--yes", "--file", sql_file.name], cwd=repo)
    data = (
        json.loads(out[out.index(b"[\n") :])
        if not out.lstrip().startswith(b"[")
        else json.loads(out)
    )
    if not data or not all(row.get("success") for row in data):
        raise RuntimeError("D1 a respins operațiunea")
    return data


def digest(value):
    return hashlib.sha256(
        json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()


def metric(key, summary, source):
    mid = "benvora-monitor-" + key + "-" + dt.datetime.now(dt.timezone.utc).date().isoformat()
    statements.append(f"""INSERT INTO ai_project_memories(id,project_id,kind,summary,source_url,confidence,observed_at,expires_at,created_at)
    VALUES({q(mid)},{q(PID)},'performance',{q(summary)},{q(source)},1,{now},{now + 45 * day},{now})
    ON CONFLICT(id) DO UPDATE SET summary=excluded.summary,observed_at=excluded.observed_at,expires_at=excluded.expires_at WHERE project_id=excluded.project_id AND observed_at<=excluded.observed_at;""")


def review(agent, key, packet, title, caption, details, fmt, channels, expires):
    stamp = digest(packet)
    prefix = "benvora-" + digest([agent, key])[:24] + "-"
    rid = prefix + stamp
    scope = f"project_id={q(PID)} AND substr(id,1,{len(prefix)})={q(prefix)}"
    fresh = f"NOT EXISTS (SELECT 1 FROM ai_content_items WHERE {scope} AND updated_at>{now} AND archived_at IS NULL)"
    statements.append(f"""UPDATE ai_content_items
        SET archived_at={now}, updated_at={now}, status='expired'
        WHERE {scope} AND id!={q(rid)} AND archived_at IS NULL
          AND status IN ('draft','pending_approval','approved') AND {fresh};""")
    statements.append(f"""INSERT INTO ai_content_items
        (id,project_id,generated_by_agent,format,objective,channels_json,title,caption,
         visual_direction,status,expires_at,created_at,updated_at)
        SELECT {q(rid)},{q(PID)},{q(agent)},{q(fmt)},'promotion',{q(json.dumps(channels))},
               {q(title)},{q(caption)},{q(details)},'pending_approval',{expires},{now},{now}
        WHERE {fresh}
        ON CONFLICT(id) DO UPDATE SET archived_at=NULL, updated_at=excluded.updated_at,
           status='pending_approval', approved_at=NULL, approved_by=NULL, expires_at=excluded.expires_at
        WHERE ai_content_items.project_id=excluded.project_id AND ai_content_items.status='expired'
          AND ai_content_items.archived_at IS NOT NULL AND ai_content_items.updated_at<=excluded.updated_at;""")


def leads():
    data = json.loads(subprocess.check_output(["python3", str(PORTAL), "list"]))
    rows = data["contacts"]
    summary = dict(collections.Counter(r["status"] for r in rows))
    metric(
        "leads",
        f"Agent Leads · {data['day']} · {len(rows)} fișe. Cercetare: {summary.get('researching', 0)}. Contactate: {summary.get('contacted', 0)}. Prime contacte astăzi: {data['used']}/5. Cu temei documentat: {sum(bool(r['basis'] and r['evidence'] and not r['blocked']) for r in rows)}.",
        "https://admin.masajlabirou.com/dashboard?area=leads-avy",
    )
    for r in rows:
        if (
            r["proposal"]
            and not r["blocked"]
            and r["status"] in ("researching", "draft_ready", "qualified")
        ):
            packet = {
                k: r[k]
                for k in ("id", "company", "subject", "proposal", "status", "basis", "blocked")
            }
            review(
                "leads",
                r["id"],
                packet,
                "Revizuire propunere · " + r["company"],
                r["subject"] + "\n\n" + r["proposal"],
                "Decizia privește textul propunerii. Echipa verifică separat eligibilitatea, destinatarul și eventualele opoziții în registrul Leads Manager Avy.",
                "message",
                [],
                now + 30 * day,
            )


def social(folder):
    states = db("SELECT state,COUNT(*) n FROM social_posts GROUP BY state;", True)[0]["results"]
    metric(
        "social",
        "Agent Social Media · Registru tranzacțional Benvora: "
        + str(sum(r["n"] for r in states))
        + " materiale. "
        + ", ".join(r["state"] + " " + str(r["n"]) for r in states)
        + " Calendarul propus se revizuiește în Conținut. Distribuirile native necesită dovezi separate.",
        "https://admin.masajlabirou.com/dashboard?area=social",
    )
    if not folder:
        return
    folder = folder.resolve()
    if folder.parent != OUTPUT:
        raise ValueError("Director de calendar nevalid")
    for r in json.loads((folder / "calendar.json").read_text()):
        if r["stare"] != "propunere":
            continue
        file = (folder / "pachete" / (r["id"] + ".json")).resolve()
        if file.parent != folder / "pachete":
            raise ValueError("ID nevalid")
        item = json.loads(file.read_text())
        p = item["packet"]
        slot = int(dt.datetime.fromisoformat(p["slot"]).timestamp() * 1000)
        if slot <= now:
            continue
        if item["id"] != r["id"] or p["caption"] != r["text"] or p["slot"] != r["ora"]:
            raise ValueError("Calendarul diferă de pachet")
        links = []
        for a in p["assets"]:
            url = urlparse(a["preview"])
            name = parse_qs(url.query)["library"][0]
            asset = (folder / name).resolve()
            if (
                url.scheme != "https"
                or url.netloc != "admin.masajlabirou.com"
                or url.path != "/api/dashboard/social"
                or asset.parent != folder
                or hashlib.sha256(asset.read_bytes()).hexdigest() != a["sha256"]
            ):
                raise ValueError("Fișier neconfirmat")
            links.append(a["preview"])
        details = "\n".join(
            [
                item["id"],
                p["channel"],
                p["destination"],
                p["slot"],
                p["format"],
                p["action"],
                p["audio"],
                *links,
                "Versiune " + digest(p),
            ]
        )
        fmt = {"Carusel": "carousel", "Video": "reel", "Reel": "reel", "Story": "story"}.get(
            p["format"], "post"
        )
        review(
            "ai-prod-content",
            item["id"],
            p,
            r["titlu"] + " · " + item["id"],
            p["caption"],
            details,
            fmt,
            [p["channel"].split()[0].lower()],
            slot,
        )


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("action", choices=["leads", "social", "decisions"])
    args.add_argument("--calendar", type=Path)
    opt = args.parse_args()
    if db(f"SELECT slug FROM ai_projects WHERE id={q(PID)};")[0]["results"] != [{"slug": SLUG}]:
        raise SystemExit("Proiect incorect")
    if opt.action == "decisions":
        print(
            json.dumps(
                db(
                    f"SELECT id,title,status,visual_direction FROM ai_content_items WHERE project_id={q(PID)} AND id LIKE 'benvora-%' AND status IN ('approved','rejected') AND archived_at IS NULL AND expires_at>{now};"
                )[0]["results"],
                ensure_ascii=False,
            )
        )
    else:
        leads() if opt.action == "leads" else social(opt.calendar)
        db("\n".join(statements))
        print("Sincronizare confirmată:", opt.action)
