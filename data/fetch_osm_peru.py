#!/usr/bin/env python3
"""
Descarga restaurantes y mercados geolocalizados de los 25 departamentos del Perú
desde OpenStreetMap (Overpass API) y los cruza con el resumen nacional de CENAMA.
"""
import csv
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent

# Códigos ISO 3166-2 oficiales de los 25 departamentos/regiones del Perú
DEPARTMENTS = [
    ("PE-AMA", "AMAZONAS"),
    ("PE-ANC", "ANCASH"),
    ("PE-APU", "APURIMAC"),
    ("PE-ARE", "AREQUIPA"),
    ("PE-AYA", "AYACUCHO"),
    ("PE-CAJ", "CAJAMARCA"),
    ("PE-CAL", "CALLAO"),
    ("PE-CUS", "CUSCO"),
    ("PE-HUV", "HUANCAVELICA"),
    ("PE-HUC", "HUANUCO"),
    ("PE-ICA", "ICA"),
    ("PE-JUN", "JUNIN"),
    ("PE-LAL", "LA LIBERTAD"),
    ("PE-LAM", "LAMBAYEQUE"),
    ("PE-LIM", "LIMA"),
    ("PE-LOR", "LORETO"),
    ("PE-MDD", "MADRE DE DIOS"),
    ("PE-MOQ", "MOQUEGUA"),
    ("PE-PAS", "PASCO"),
    ("PE-PIU", "PIURA"),
    ("PE-PUN", "PUNO"),
    ("PE-SAM", "SAN MARTIN"),
    ("PE-TAC", "TACNA"),
    ("PE-TUM", "TUMBES"),
    ("PE-UCA", "UCAYALI"),
]

# Nota: Lima Metropolitana (PE-LMA) está separada de Lima Región (PE-LIM) en ISO 3166-2 de OSM
EXTRA_AREAS = [
    ("PE-LMA", "LIMA"),
]

ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]


def query_overpass(iso_code: str, retries: int = 3) -> list[dict]:
    query = f"""
[out:json][timeout:45];
area["ISO3166-2"="{iso_code}"]->.a;
(
  node["amenity"~"^(restaurant|fast_food|cafe|food_court|marketplace)$"](area.a);
  way["amenity"~"^(restaurant|fast_food|cafe|food_court|marketplace)$"](area.a);
);
out center tags;
"""
    payload = urllib.parse.urlencode({"data": query}).encode("utf-8")

    for attempt in range(retries):
        url = ENDPOINTS[attempt % len(ENDPOINTS)]
        req = urllib.request.Request(
            url,
            data=payload,
            headers={"User-Agent": "VETA-CajaTrujillo-Exploration/1.0"},
        )
        try:
            with urllib.request.urlopen(req, timeout=55) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                return body.get("elements", [])
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            wait = 2 * (attempt + 1)
            print(f"  [retry {attempt+1}/{retries}] {iso_code} ({url}): {exc} -> esperando {wait}s", flush=True)
            time.sleep(wait)

    print(f"  [WARN] No se pudo descargar {iso_code} tras {retries} intentos", flush=True)
    return []


def extract_record(el: dict, departamento: str) -> dict | None:
    tags = el.get("tags") or {}
    lat = el.get("lat") if "lat" in el else (el.get("center") or {}).get("lat")
    lon = el.get("lon") if "lon" in el else (el.get("center") or {}).get("lon")
    if lat is None or lon is None:
        return None

    street = tags.get("addr:street", "").strip()
    housenumber = tags.get("addr:housenumber", "").strip()
    address = f"{street} {housenumber}".strip() or tags.get("addr:full", "").strip() or None

    return {
        "osmId": f"{el.get('type', 'n')[0]}{el.get('id')}",
        "nombre": (tags.get("name") or "").strip() or None,
        "tipo": tags.get("amenity"),
        "cocina": tags.get("cuisine") or None,
        "departamento": departamento,
        "ciudad": (tags.get("addr:city") or tags.get("addr:district") or "").strip() or None,
        "direccion": address,
        "lat": round(float(lat), 6),
        "lon": round(float(lon), 6),
    }


def load_cenama_by_department() -> dict[str, dict]:
    summary = defaultdict(lambda: {"mercadosCenama": 0, "puestosFijos": 0, "puestosActivos": 0})
    cenama_path = DATA_DIR / "dat_cenamav3.csv"
    if not cenama_path.exists():
        return summary

    def to_int(v: str | None) -> int:
        try:
            return int(float(v or 0))
        except ValueError:
            return 0

    with cenama_path.open(encoding="utf-8-sig", errors="replace") as f:
        for row in csv.DictReader(f, delimiter="|"):
            dep = (row.get("departamento") or "").strip().upper()
            summary[dep]["mercadosCenama"] += 1
            summary[dep]["puestosFijos"] += to_int(row.get("nro_puestos_fijos"))
            summary[dep]["puestosActivos"] += to_int(row.get("nro_puestos_funcionando"))
    return summary


def main() -> None:
    restaurants_by_id: dict[str, dict] = {}
    markets_by_id: dict[str, dict] = {}

    all_areas = DEPARTMENTS + EXTRA_AREAS
    for idx, (iso_code, dep_name) in enumerate(all_areas, start=1):
        elements = query_overpass(iso_code)
        r_count = 0
        m_count = 0
        for el in elements:
            rec = extract_record(el, dep_name)
            if not rec:
                continue
            if rec["tipo"] == "marketplace":
                markets_by_id[rec["osmId"]] = rec
                m_count += 1
            else:
                restaurants_by_id[rec["osmId"]] = rec
                r_count += 1

        print(f"[{idx:02d}/{len(all_areas)}] {iso_code:6s} ({dep_name:14s}) -> {r_count:5d} restaurantes | {m_count:4d} mercados", flush=True)
        time.sleep(1.2)

    restaurants = list(restaurants_by_id.values())
    markets = list(markets_by_id.values())

    (DATA_DIR / "peru_restaurantes_osm.json").write_text(
        json.dumps(restaurants, ensure_ascii=False), encoding="utf-8"
    )
    (DATA_DIR / "peru_mercados_osm.json").write_text(
        json.dumps(markets, ensure_ascii=False), encoding="utf-8"
    )

    cenama = load_cenama_by_department()
    osm_r_by_dep = defaultdict(int)
    osm_m_by_dep = defaultdict(int)
    for r in restaurants:
        osm_r_by_dep[r["departamento"]] += 1
    for m in markets:
        osm_m_by_dep[m["departamento"]] += 1

    all_deps = sorted(set(cenama.keys()) | set(osm_r_by_dep.keys()) | set(osm_m_by_dep.keys()))
    resumen = []
    for dep in all_deps:
        c = cenama.get(dep, {"mercadosCenama": 0, "puestosFijos": 0, "puestosActivos": 0})
        resumen.append(
            {
                "departamento": dep,
                "mercadosCenama": c["mercadosCenama"],
                "puestosFijos": c["puestosFijos"],
                "puestosActivos": c["puestosActivos"],
                "mercadosOsm": osm_m_by_dep[dep],
                "restaurantesOsm": osm_r_by_dep[dep],
            }
        )

    resumen.sort(key=lambda x: -x["puestosActivos"])
    (DATA_DIR / "peru_resumen_exploracion.json").write_text(
        json.dumps(resumen, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print("\n=== RESUMEN NACIONAL PERÚ ===")
    print(f"Total restaurantes OSM: {len(restaurants)}")
    print(f"Total mercados OSM:     {len(markets)}")
    print(f"Total mercados CENAMA:  {sum(x['mercadosCenama'] for x in resumen)}")
    print(f"Total puestos activos:  {sum(x['puestosActivos'] for x in resumen)}")


if __name__ == "__main__":
    main()
