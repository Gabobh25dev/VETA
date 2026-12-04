#!/usr/bin/env python3
"""
Convierte los GeoPackages oficiales del INEI (DEPARTAMENTO.gpkg, DISTRITO.gpkg)
y los datasets de CENAMA + OpenStreetMap en archivos GeoJSON/JSON optimizados
para servir desde Cloudflare R2 (https://caja-cdn.eddux.dev).

Cero dependencias externas: usa solo librería estándar de Python 3.
"""
import csv
import json
import math
import sqlite3
import struct
from collections import defaultdict
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent
GEO_DIR = DATA_DIR / "geo"
OUT_DIR = DATA_DIR / "cdn-export"


# --- Parser estándar de GeoPackage Binary (GPKG) + OGC WKB ---

def parse_gpkg_geom(blob: bytes) -> dict:
    if not blob or blob[:2] != b"GP":
        raise ValueError("BLOB no es un GeoPackage geometry válido")
    flags = blob[3]
    envelope_indicator = (flags >> 1) & 0x07
    envelope_sizes = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}
    offset = 8 + envelope_sizes[envelope_indicator]
    geom, _ = parse_wkb(blob, offset)
    return geom


def parse_wkb(buf: bytes, offset: int) -> tuple[dict, int]:
    byte_order = buf[offset]
    endian = "<" if byte_order == 1 else ">"
    wkb_type = struct.unpack_from(f"{endian}I", buf, offset + 1)[0]
    offset += 5

    # Manejo de flags ISO (1000/2000/3000) o EWKB (0x80000000 / 0x40000000)
    has_z = False
    has_m = False
    if wkb_type & 0x80000000:
        has_z = True
        wkb_type &= ~0x80000000
    if wkb_type & 0x40000000:
        has_m = True
        wkb_type &= ~0x40000000
    if wkb_type & 0x20000000:
        # EWKB SRID presente
        offset += 4
        wkb_type &= ~0x20000000

    base_type = wkb_type % 1000
    dim_code = wkb_type // 1000
    if dim_code == 1:
        has_z = True
    elif dim_code == 2:
        has_m = True
    elif dim_code == 3:
        has_z = True
        has_m = True

    dims = 2 + (1 if has_z else 0) + (1 if has_m else 0)
    stride = dims * 8

    def read_ring(pos: int) -> tuple[list[list[float]], int]:
        num_pts = struct.unpack_from(f"{endian}I", buf, pos)[0]
        pos += 4
        ring = []
        for _ in range(num_pts):
            x, y = struct.unpack_from(f"{endian}dd", buf, pos)
            ring.append([x, y])
            pos += stride
        return ring, pos

    if base_type == 3:  # Polygon
        num_rings = struct.unpack_from(f"{endian}I", buf, offset)[0]
        offset += 4
        rings = []
        for _ in range(num_rings):
            ring, offset = read_ring(offset)
            rings.append(ring)
        return {"type": "Polygon", "coordinates": rings}, offset

    if base_type == 6:  # MultiPolygon
        num_polys = struct.unpack_from(f"{endian}I", buf, offset)[0]
        offset += 4
        polys = []
        for _ in range(num_polys):
            poly, offset = parse_wkb(buf, offset)
            polys.append(poly["coordinates"])
        return {"type": "MultiPolygon", "coordinates": polys}, offset

    raise ValueError(f"Tipo WKB no soportado: {wkb_type}")


# --- Simplificación Ramer-Douglas-Peucker ---

def _perp_dist(pt: list[float], a: list[float], b: list[float]) -> float:
    dx = b[0] - a[0]
    dy = b[1] - a[1]
    if dx == 0.0 and dy == 0.0:
        return math.hypot(pt[0] - a[0], pt[1] - a[1])
    t = ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    proj_x = a[0] + t * dx
    proj_y = a[1] + t * dy
    return math.hypot(pt[0] - proj_x, pt[1] - proj_y)


def rdp(points: list[list[float]], eps: float) -> list[list[float]]:
    if len(points) <= 2:
        return points
    # Iterativo para evitar RecursionError en polígonos costeros enormes
    keep = [False] * len(points)
    keep[0] = True
    keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        start, end = stack.pop()
        max_d = -1.0
        idx = -1
        a, b = points[start], points[end]
        for i in range(start + 1, end):
            d = _perp_dist(points[i], a, b)
            if d > max_d:
                max_d = d
                idx = i
        if max_d > eps and idx != -1:
            keep[idx] = True
            stack.append((start, idx))
            stack.append((idx, end))
    return [p for p, k in zip(points, keep) if k]


def simplify_ring(ring: list[list[float]], eps: float, decimals: int) -> list[list[float]]:
    if len(ring) <= 4:
        return [[round(x, decimals), round(y, decimals)] for x, y in ring]
    closed = ring[0] == ring[-1]
    core = ring[:-1] if closed else ring
    simp = rdp(core, eps)
    if len(simp) < 3:
        # Conserva al menos un triángulo válido si el polígono es muy pequeño
        simp = [core[0], core[len(core) // 3], core[(2 * len(core)) // 3]]
    rounded = [[round(x, decimals), round(y, decimals)] for x, y in simp]
    if rounded[0] != rounded[-1]:
        rounded.append(rounded[0])
    return rounded


def simplify_geom(geom: dict, eps: float, decimals: int) -> tuple[dict, list[float]]:
    min_x, min_y, max_x, max_y = 180.0, 90.0, -180.0, -90.0

    def update_bbox(ring: list[list[float]]) -> None:
        nonlocal min_x, min_y, max_x, max_y
        for x, y in ring:
            if x < min_x: min_x = x
            if x > max_x: max_x = x
            if y < min_y: min_y = y
            if y > max_y: max_y = y

    if geom["type"] == "Polygon":
        new_rings = []
        for idx, r in enumerate(geom["coordinates"]):
            sr = simplify_ring(r, eps, decimals)
            if idx == 0 or len(sr) >= 4:
                update_bbox(sr)
                new_rings.append(sr)
        out = {"type": "Polygon", "coordinates": new_rings}
    else:
        new_polys = []
        for poly in geom["coordinates"]:
            new_rings = []
            for idx, r in enumerate(poly):
                sr = simplify_ring(r, eps, decimals)
                if idx == 0 or len(sr) >= 4:
                    update_bbox(sr)
                    new_rings.append(sr)
            if new_rings:
                new_polys.append(new_rings)
        out = {"type": "MultiPolygon", "coordinates": new_polys}

    bbox = [round(min_x, 4), round(min_y, 4), round(max_x, 4), round(max_y, 4)]
    return out, bbox


# --- Carga de CENAMA + OSM ---

def to_int(v: str | None) -> int:
    try:
        return int(float(v or 0))
    except ValueError:
        return 0


def load_cenama():
    by_dep = defaultdict(lambda: {"mercadosCenama": 0, "puestosFijos": 0, "puestosActivos": 0, "socios": 0})
    by_ubigeo = defaultdict(lambda: {"mercadosCenama": 0, "puestosFijos": 0, "puestosActivos": 0, "socios": 0})
    top_districts = []

    with (DATA_DIR / "dat_cenamav3.csv").open(encoding="utf-8-sig", errors="replace") as f:
        for row in csv.DictReader(f, delimiter="|"):
            dep = (row.get("departamento") or "").strip().upper()
            ubigeo = (row.get("ubigeo") or "").strip().zfill(6)
            pf = to_int(row.get("nro_puestos_fijos"))
            pa = to_int(row.get("nro_puestos_funcionando"))
            soc = to_int(row.get("nro_socios_titular"))

            by_dep[dep]["mercadosCenama"] += 1
            by_dep[dep]["puestosFijos"] += pf
            by_dep[dep]["puestosActivos"] += pa
            by_dep[dep]["socios"] += soc

            by_ubigeo[ubigeo]["mercadosCenama"] += 1
            by_ubigeo[ubigeo]["puestosFijos"] += pf
            by_ubigeo[ubigeo]["puestosActivos"] += pa
            by_ubigeo[ubigeo]["socios"] += soc
            by_ubigeo[ubigeo]["distrito"] = (row.get("distrito") or "").strip()
            by_ubigeo[ubigeo]["provincia"] = (row.get("provincia") or "").strip()
            by_ubigeo[ubigeo]["departamento"] = dep

    for ubigeo, vals in by_ubigeo.items():
        top_districts.append({"ubigeo": ubigeo, **vals})
    top_districts.sort(key=lambda x: -x["puestosActivos"])
    return by_dep, by_ubigeo, top_districts


def main() -> None:
    (OUT_DIR / "geo" / "distritos").mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "points").mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "data").mkdir(parents=True, exist_ok=True)

    cenama_dep, cenama_ubigeo, top_districts = load_cenama()
    restaurantes = json.loads((DATA_DIR / "peru_restaurantes_osm.json").read_text(encoding="utf-8"))
    mercados_osm = json.loads((DATA_DIR / "peru_mercados_osm.json").read_text(encoding="utf-8"))

    osm_r_dep = defaultdict(int)
    osm_m_dep = defaultdict(int)
    for r in restaurantes:
        osm_r_dep[r["departamento"]] += 1
    for m in mercados_osm:
        osm_m_dep[m["departamento"]] += 1

    # 1. Departamentos GeoJSON (simplificado para vista país instantánea)
    con_dep = sqlite3.connect(GEO_DIR / "DEPARTAMENTO.gpkg")
    dep_features = []
    resumen_deps = []
    for ccdd, nombdep, blob in con_dep.execute("SELECT ccdd, nombdep, geom FROM DEPARTAMENTO ORDER BY ccdd"):
        dep_key = (nombdep or "").strip().upper()
        geom, bbox = simplify_geom(parse_gpkg_geom(blob), eps=0.008, decimals=4)
        c = cenama_dep.get(dep_key, {"mercadosCenama": 0, "puestosFijos": 0, "puestosActivos": 0, "socios": 0})
        props = {
            "ccdd": ccdd,
            "departamento": dep_key,
            "mercadosCenama": c["mercadosCenama"],
            "puestosFijos": c["puestosFijos"],
            "puestosActivos": c["puestosActivos"],
            "mercadosOsm": osm_m_dep[dep_key],
            "restaurantesOsm": osm_r_dep[dep_key],
            "bbox": bbox,
            "distritosUrl": f"geo/distritos/{ccdd}.geojson",
        }
        dep_features.append({"type": "Feature", "id": ccdd, "properties": props, "geometry": geom})
        resumen_deps.append(props)
    con_dep.close()

    dep_geojson = {"type": "FeatureCollection", "features": dep_features}
    (OUT_DIR / "geo" / "departamentos.geojson").write_text(
        json.dumps(dep_geojson, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )

    # 2. Distritos GeoJSON particionados por departamento (ccdd: 01..25)
    con_dist = sqlite3.connect(GEO_DIR / "DISTRITO.gpkg")
    dist_by_ccdd = defaultdict(list)
    for ccdd, ubigeo, nombdep, nombprov, nombdist, blob in con_dist.execute(
        "SELECT ccdd, ubigeo, nombdep, nombprov, nombdist, geom FROM DISTRITO ORDER BY ubigeo"
    ):
        ub = (ubigeo or "").strip().zfill(6)
        geom, bbox = simplify_geom(parse_gpkg_geom(blob), eps=0.0018, decimals=4)
        c = cenama_ubigeo.get(ub, {"mercadosCenama": 0, "puestosFijos": 0, "puestosActivos": 0, "socios": 0})
        dist_by_ccdd[ccdd].append(
            {
                "type": "Feature",
                "id": ub,
                "properties": {
                    "ubigeo": ub,
                    "distrito": (nombdist or "").strip(),
                    "provincia": (nombprov or "").strip(),
                    "departamento": (nombdep or "").strip(),
                    "mercadosCenama": c["mercadosCenama"],
                    "puestosFijos": c["puestosFijos"],
                    "puestosActivos": c["puestosActivos"],
                    "bbox": bbox,
                },
                "geometry": geom,
            }
        )
    con_dist.close()

    total_dist_bytes = 0
    for ccdd, feats in dist_by_ccdd.items():
        fc = {"type": "FeatureCollection", "features": feats}
        out_path = OUT_DIR / "geo" / "distritos" / f"{ccdd}.geojson"
        content = json.dumps(fc, ensure_ascii=False, separators=(",", ":"))
        out_path.write_text(content, encoding="utf-8")
        total_dist_bytes += len(content.encode("utf-8"))

    # 3. Puntos GeoJSON compactos para clusters + heatmap en vista nacional desde el segundo 1
    market_feats = [
        {
            "type": "Feature",
            "properties": {
                "n": m["nombre"] or "Mercado",
                "d": m["departamento"],
                **({"c": m["ciudad"]} if m.get("ciudad") else {}),
            },
            "geometry": {"type": "Point", "coordinates": [round(m["lon"], 5), round(m["lat"], 5)]},
        }
        for m in mercados_osm
    ]
    (OUT_DIR / "points" / "peru-mercados.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": market_feats}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    type_code = {"restaurant": "r", "fast_food": "f", "cafe": "c", "food_court": "p"}
    rest_feats = [
        {
            "type": "Feature",
            "properties": {
                "n": r["nombre"] or "Restaurante",
                "t": type_code.get(r["tipo"], "r"),
                "d": r["departamento"],
                **({"k": r["cocina"]} if r.get("cocina") else {}),
            },
            "geometry": {"type": "Point", "coordinates": [round(r["lon"], 5), round(r["lat"], 5)]},
        }
        for r in restaurantes
    ]
    (OUT_DIR / "points" / "peru-restaurantes.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": rest_feats}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    # 4. Resumen nacional ligero
    resumen_deps.sort(key=lambda x: -x["puestosActivos"])
    resumen_nacional = {
        "totales": {
            "departamentos": len(resumen_deps),
            "mercadosCenama": sum(x["mercadosCenama"] for x in resumen_deps),
            "puestosFijos": sum(x["puestosFijos"] for x in resumen_deps),
            "puestosActivos": sum(x["puestosActivos"] for x in resumen_deps),
            "mercadosOsm": len(market_feats),
            "restaurantesOsm": len(rest_feats),
        },
        "departamentos": resumen_deps,
        "topDistritosCenama": top_districts[:50],
    }
    (OUT_DIR / "data" / "resumen-nacional.json").write_text(
        json.dumps(resumen_nacional, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # Reporte de tamaños
    def kb(path: Path) -> str:
        return f"{path.stat().st_size / 1024:.1f} KB"

    print("=== EXPORT CDN LISTO EN data/cdn-export/ ===")
    print(f"geo/departamentos.geojson      : {kb(OUT_DIR / 'geo' / 'departamentos.geojson')} ({len(dep_features)} departamentos)")
    print(f"geo/distritos/*.geojson (x25)  : {total_dist_bytes / 1024:.1f} KB total (promedio {total_dist_bytes / 1024 / len(dist_by_ccdd):.1f} KB/dep)")
    print(f"points/peru-mercados.geojson   : {kb(OUT_DIR / 'points' / 'peru-mercados.geojson')} ({len(market_feats)} puntos)")
    print(f"points/peru-restaurantes.geojson: {kb(OUT_DIR / 'points' / 'peru-restaurantes.geojson')} ({len(rest_feats)} puntos)")
    print(f"data/resumen-nacional.json     : {kb(OUT_DIR / 'data' / 'resumen-nacional.json')}")


if __name__ == "__main__":
    main()
