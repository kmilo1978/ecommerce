#!/usr/bin/env python3
"""
Convierte las imágenes generadas con IA (Nano Banana) a WebP 1024x1024.
Cuando la cuota de generación de IA se agota (HTTP 429 RESOURCE_EXHAUSTED),
descarga las imágenes de referencia legalmente utilizables de Burst (Shopify CSV)
como respaldo en formato WebP 1024x1024, registrando el origen de cada imagen.
"""

import io
import json
import re
import urllib.request
from pathlib import Path
from PIL import Image, ImageOps

ROOT_DIR = Path(__file__).resolve().parent.parent
ARTIFACT_DIR = Path(r"C:\Users\Usuario\.gemini\antigravity\brain\259c19de-f991-425b-849b-7ea4dfd18739")
SEED_JSON_PATH = ROOT_DIR / "data" / "medusa_catalog_seed.json"
BACKEND_STATIC_DIR = ROOT_DIR / "backend" / "static" / "products"
STOREFRONT_IMG_DIR = ROOT_DIR / "storefront" / "public" / "images" / "products"
MANIFEST_PATH = ROOT_DIR / "data" / "images_manifest.json"


def save_square_webp(img: Image.Image, dest: Path, zoom_center: bool = False, size: int = 1024, quality: int = 85) -> int:
    img = ImageOps.exif_transpose(img).convert("RGB")
    w, h = img.size
    side = min(w, h)
    if zoom_center and side >= 400:
        # Recorte macro centrado para vista de detalle cuando proviene de imagen de referencia
        crop_side = int(side * 0.62)
        left = (w - crop_side) // 2
        top = (h - crop_side) // 2
        img = img.crop((left, top, left + crop_side, top + crop_side))
    else:
        left = (w - side) // 2
        top = (h - side) // 2
        img = img.crop((left, top, left + side, top + side))

    if img.size != (size, size):
        img = img.resize((size, size), Image.Resampling.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    img.save(dest, "WEBP", quality=quality, method=6)
    return dest.stat().st_size


def fetch_image(url: str, cache: dict[str, Image.Image]) -> Image.Image:
    if url in cache:
        return cache[url].copy()
    req = urllib.request.Request(url, headers={"User-Agent": "AuraJewelryDemo/1.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = resp.read()
    img = Image.open(io.BytesIO(data))
    img.load()
    cache[url] = img
    return img.copy()


def main() -> None:
    BACKEND_STATIC_DIR.mkdir(parents=True, exist_ok=True)
    STOREFRONT_IMG_DIR.mkdir(parents=True, exist_ok=True)

    seed = json.loads(SEED_JSON_PATH.read_text(encoding="utf-8"))

    # Indexar imágenes generadas por Nano Banana
    pattern = re.compile(r"^aura_(\d{3})_(main|lifestyle|detail)_\d+\.(jpg|jpeg|png|webp)$", re.IGNORECASE)
    ai_files: dict[str, Path] = {}
    for p in sorted(ARTIFACT_DIR.iterdir()):
        if not p.is_file():
            continue
        m = pattern.match(p.name)
        if m:
            sku_num, shot, _ = m.groups()
            ai_files[f"AURA-{sku_num}-{shot.lower()}"] = p

    url_cache: dict[str, Image.Image] = {}
    manifest_entries = []
    ai_count = 0
    fallback_count = 0

    for prod in seed["products"]:
        base_sku = prod["base_sku"]
        refs = prod.get("reference_csv_images") or []
        shots = ["main", "lifestyle", "detail"]

        for idx, shot in enumerate(shots):
            key = f"{base_sku}-{shot}"
            filename = f"{key}.webp"
            b_dest = BACKEND_STATIC_DIR / filename
            s_dest = STOREFRONT_IMG_DIR / filename

            if key in ai_files:
                with Image.open(ai_files[key]) as src_img:
                    size_b = save_square_webp(src_img, b_dest, zoom_center=False)
                    save_square_webp(src_img, s_dest, zoom_center=False)
                ai_count += 1
                manifest_entries.append({
                    "sku_image_key": key,
                    "product_title": prod["title"],
                    "shot_type": shot,
                    "source_type": "ai_generated_nanobanana",
                    "source_ref": str(ai_files[key].name),
                    "backend_path": f"/static/products/{filename}",
                    "storefront_path": f"/images/products/{filename}",
                    "alt_es": f"{prod['title']} - vista {shot} ({prod['material']})",
                    "bytes": size_b,
                    "resolution": "1024x1024",
                    "format": "webp",
                })
            elif refs:
                ref_url = refs[idx % len(refs)]
                ref_img = fetch_image(ref_url, url_cache)
                is_detail_zoom = shot == "detail" and len(refs) < 3
                size_b = save_square_webp(ref_img, b_dest, zoom_center=is_detail_zoom)
                save_square_webp(ref_img, s_dest, zoom_center=is_detail_zoom)
                fallback_count += 1
                manifest_entries.append({
                    "sku_image_key": key,
                    "product_title": prod["title"],
                    "shot_type": shot,
                    "source_type": "burst_shopify_reference_fallback",
                    "quota_limitation": "Nano Banana HTTP 429 RESOURCE_EXHAUSTED tras 14 generaciones; se usa fotografía libre de derechos Burst del CSV oficial.",
                    "source_ref": ref_url,
                    "backend_path": f"/static/products/{filename}",
                    "storefront_path": f"/images/products/{filename}",
                    "alt_es": f"{prod['title']} - vista {shot} ({prod['material']})",
                    "bytes": size_b,
                    "resolution": "1024x1024",
                    "format": "webp",
                })

    summary = {
        "total_images_generated": len(manifest_entries),
        "ai_generated_count": ai_count,
        "burst_reference_fallback_count": fallback_count,
        "limitation_note": (
            "Se generaron 14 fotografías nuevas con IA (Nano Banana) antes de alcanzar la cuota HTTP 429 RESOURCE_EXHAUSTED. "
            "Para completar los 60 archivos WebP (20 productos x 3 vistas) se utilizaron las imágenes libres de derechos Burst de Shopify del CSV oficial como respaldo."
        ),
        "images": manifest_entries,
    }
    MANIFEST_PATH.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({k: v for k, v in summary.items() if k != "images"}, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
