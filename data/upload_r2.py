#!/usr/bin/env python3
"""
Sube data/cdn-export/ a Cloudflare R2 usando firma AWS Signature V4
con librería estándar de Python (sin boto3 ni aws-cli).
"""
import datetime
import hashlib
import hmac
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
EXPORT_DIR = Path(__file__).resolve().parent / "cdn-export"


def load_env(path: Path) -> dict[str, str]:
    env = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def sign(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()


def get_signature_key(secret: str, date_stamp: str, region: str, service: str) -> bytes:
    k_date = sign(("AWS4" + secret).encode("utf-8"), date_stamp)
    k_region = sign(k_date, region)
    k_service = sign(k_region, service)
    return sign(k_service, "aws4_request")


def put_object(
    endpoint: str,
    bucket: str,
    access_key: str,
    secret_key: str,
    object_key: str,
    data: bytes,
    content_type: str,
) -> int:
    region = "auto"
    service = "s3"
    parsed = urllib.parse.urlparse(endpoint.rstrip("/"))
    host = parsed.netloc
    canonical_uri = "/" + urllib.parse.quote(f"{bucket}/{object_key}", safe="/")

    now = datetime.datetime.now(datetime.timezone.utc)
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = now.strftime("%Y%m%d")

    payload_hash = hashlib.sha256(data).hexdigest()
    cache_control = "public, max-age=86400"

    headers = {
        "cache-control": cache_control,
        "content-type": content_type,
        "host": host,
        "x-amz-content-sha256": payload_hash,
        "x-amz-date": amz_date,
    }
    signed_headers = ";".join(sorted(headers.keys()))
    canonical_headers = "".join(f"{k}:{headers[k]}\n" for k in sorted(headers.keys()))

    canonical_request = "\n".join(
        ["PUT", canonical_uri, "", canonical_headers, signed_headers, payload_hash]
    )
    credential_scope = f"{date_stamp}/{region}/{service}/aws4_request"
    string_to_sign = "\n".join(
        [
            "AWS4-HMAC-SHA256",
            amz_date,
            credential_scope,
            hashlib.sha256(canonical_request.encode("utf-8")).hexdigest(),
        ]
    )

    signing_key = get_signature_key(secret_key, date_stamp, region, service)
    signature = hmac.new(signing_key, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()
    auth_header = (
        f"AWS4-HMAC-SHA256 Credential={access_key}/{credential_scope}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )

    url = f"{endpoint.rstrip('/')}{canonical_uri}"
    req = urllib.request.Request(
        url,
        data=data,
        method="PUT",
        headers={
            "Authorization": auth_header,
            "Cache-Control": cache_control,
            "Content-Type": content_type,
            "x-amz-content-sha256": payload_hash,
            "x-amz-date": amz_date,
            "User-Agent": "VETA-R2-Uploader/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.status


def main() -> None:
    env = load_env(ROOT_DIR / ".env")
    endpoint = env["S3_ENDPOINT"]
    bucket = env["S3_BUCKET"]
    access_key = env["ACCESS_KEY_ID"]
    secret_key = env["SECRET_ACCESS_KEY"]
    public_url = env.get("S3_PUBLIC_URL", "https://caja-cdn.eddux.dev").rstrip("/")

    files = sorted(p for p in EXPORT_DIR.rglob("*") if p.is_file())
    print(f"Subiendo {len(files)} archivos al bucket '{bucket}'...", flush=True)

    for idx, fpath in enumerate(files, start=1):
        key = fpath.relative_to(EXPORT_DIR).as_posix()
        data = fpath.read_bytes()
        ctype = "application/geo+json; charset=utf-8" if fpath.suffix == ".geojson" else "application/json; charset=utf-8"
        status = put_object(endpoint, bucket, access_key, secret_key, key, data, ctype)
        print(f"  [{idx:02d}/{len(files)}] {status} {public_url}/{key} ({len(data)/1024:.1f} KB)", flush=True)

    print("Subida completada.")


if __name__ == "__main__":
    main()
