#!/usr/bin/env python3
"""
Extrae todas las agencias oficiales de Caja Trujillo desde
https://www.cajatrujillo.com.pe/canaleselectronicos_reddeagencias.html,
resuelve sus enlaces de Google Maps para obtener lat/lon exactas y genera:
  - data/peru_agencias_cajatrujillo.json
  - data/cdn-export/points/peru-agencias-cajatrujillo.geojson
"""
import concurrent.futures
import html as html_lib
import json
import re
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent
OUT_GEOJSON = DATA_DIR / "cdn-export" / "points" / "peru-agencias-cajatrujillo.geojson"
OUT_JSON = DATA_DIR / "peru_agencias_cajatrujillo.json"
SOURCE_URL = "https://www.cajatrujillo.com.pe/canaleselectronicos_reddeagencias.html"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = urllib.request.build_opener(NoRedirect)


def normalize_dep(name: str) -> str:
    nfkd = unicodedata.normalize("NFKD", name)
    no_accents = "".join(c for c in nfkd if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", no_accents).strip().upper()


def clean_text(raw: str) -> str:
    txt = re.sub(r"<[^>]+>", " ", raw)
    txt = html_lib.unescape(txt)
    return re.sub(r"\s+", " ", txt).strip()


def extract_coords_from_url(url: str) -> tuple[float, float] | None:
    # 1. Pin exacto (!3dLAT!4dLON)
    m = re.search(r"!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)", url)
    if m:
        return float(m.group(1)), float(m.group(2))
    # 2. Centro de mapa (/@LAT,LON)
    m = re.search(r"/@(-?\d+\.\d+),(-?\d+\.\d+)", url)
    if m:
        return float(m.group(1)), float(m.group(2))
    # 3. Query (?q=LAT,LON o ll=LAT,LON)
    m = re.search(r"[?&](?:q|ll)=(-?\d+\.\d+),(-?\d+\.\d+)", url)
    if m:
        return float(m.group(1)), float(m.group(2))
    # 4. /place/LAT,LON
    m = re.search(r"/place/(-?\d+\.\d+),(-?\d+\.\d+)", url)
    if m:
        return float(m.group(1)), float(m.group(2))
    return None


def resolve_maps_url(url: str) -> tuple[float, float] | None:
    coords = extract_coords_from_url(url)
    if coords:
        return coords

    current = url
    for _ in range(4):
        req = urllib.request.Request(current, headers={"User-Agent": "Mozilla/5.0"})
        try:
            with OPENER.open(req, timeout=15) as resp:
                loc = resp.headers.get("Location")
                if not loc:
                    break
                coords = extract_coords_from_url(loc)
                if coords:
                    return coords
                current = loc
        except urllib.error.HTTPError as err:
            loc = err.headers.get("Location")
            if not loc:
                break
            coords = extract_coords_from_url(loc)
            if coords:
                return coords
            current = loc
        except Exception:
            break
    return None


def parse_agencies(page_html: str) -> list[dict]:
    # Cada departamento viene en <h1>Departamento</h1> y sus agencias en <h2>Nombre</h2><p>...</p>
    dep_pattern = re.compile(r"<h1[^>]*>(.*?)</h1>", re.S | re.I)
    dep_matches = list(dep_pattern.finditer(page_html))

    agencies: list[dict] = []
    block_pattern = re.compile(r"<h2[^>]*>(.*?)</h2>\s*<p[^>]*>(.*?)</p>", re.S | re.I)

    for idx, dm in enumerate(dep_matches):
        dep_raw = clean_text(dm.group(1))
        if not dep_raw or dep_raw.lower() in ("red de agencias", "cerrar", "menu"):
            continue
        start = dm.end()
        end = dep_matches[idx + 1].start() if idx + 1 < len(dep_matches) else len(page_html)
        section = page_html[start:end]
        dep = normalize_dep(dep_raw)

        for bm in block_pattern.finditer(section):
            nombre = clean_text(bm.group(1))
            body = bm.group(2)

            dir_m = re.search(r"Direcci[oó]n\s*:\s*</strong>(.*?)(?:<br|<strong>|$)", body, re.S | re.I)
            direccion = clean_text(dir_m.group(1)).rstrip(".") if dir_m else ""

            tel_m = re.search(r"Tel[eé]fonos?\s*:\s*</strong>(.*?)(?:<br|<strong>|$)", body, re.S | re.I)
            telefono = clean_text(tel_m.group(1)) if tel_m else ""

            map_m = re.search(r'href="(https?://[^"]*(?:goo\.gl|google\.com/maps)[^"]*)"', body, re.I)
            maps_url = map_m.group(1).strip() if map_m else ""

            agencies.append(
                {
                    "nombre": nombre,
                    "departamento": dep,
                    "direccion": direccion,
                    "telefono": telefono,
                    "mapsUrl": maps_url,
                    "lat": None,
                    "lon": None,
                }
            )

    return agencies


def main() -> None:
    req = urllib.request.Request(SOURCE_URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=25) as resp:
        page_html = resp.read().decode("utf-8", errors="replace")

    agencies = parse_agencies(page_html)
    print(f"Agencias encontradas en HTML oficial: {len(agencies)}", flush=True)

    def enrich(item: dict) -> dict:
        if item["mapsUrl"]:
            coords = resolve_maps_url(item["mapsUrl"])
            if coords:
                item["lat"] = round(coords[0], 6)
                item["lon"] = round(coords[1], 6)
        return item

    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        agencies = list(pool.map(enrich, agencies))

    with_coords = [a for a in agencies if a["lat"] is not None and a["lon"] is not None]
    missing = [a for a in agencies if a["lat"] is None]
    print(f"Con coordenadas exactas: {len(with_coords)} / {len(agencies)}", flush=True)
    if missing:
        print("Sin coordenadas:", [(m["nombre"], m["mapsUrl"]) for m in missing], flush=True)

    OUT_JSON.write_text(json.dumps(agencies, ensure_ascii=False, indent=2), encoding="utf-8")

    features = [
        {
            "type": "Feature",
            "properties": {
                "n": a["nombre"],
                "d": a["departamento"],
                "dir": a["direccion"],
                "tel": a["telefono"],
                "maps": a["mapsUrl"],
            },
            "geometry": {"type": "Point", "coordinates": [a["lon"], a["lat"]]},
        }
        for a in with_coords
    ]
    OUT_GEOJSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_GEOJSON.write_text(
        json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    from collections import Counter
    by_dep = Counter(a["departamento"] for a in with_coords)
    print("Departamentos cubiertos:", len(by_dep))
    for dep, cnt in by_dep.most_common():
        print(f"  {dep:16s}: {cnt}")


if __name__ == "__main__":
    main()
