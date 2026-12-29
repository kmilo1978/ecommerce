import json
import os
import re
from collections import Counter
import pymupdf

DOWNLOADS = os.path.join(os.environ["USERPROFILE"], "Downloads")
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_IMG_DIR = os.path.join(BASE_DIR, "storefront", "public", "images", "products")
OUT_HERO_DIR = os.path.join(BASE_DIR, "storefront", "public", "images")
OUT_JSON = os.path.join(BASE_DIR, "storefront", "src", "data", "blue_bloom_catalog.json")

os.makedirs(OUT_IMG_DIR, exist_ok=True)
os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)

PDFS = [
    {
        "file": "CATÁLOGO AAA FEMENINO BLUE BLOOM dic.pdf",
        "category": "Femenino",
        "category_handle": "femenino",
        "prefix": "AAA Mujer Referencia",
        "default_gender": "Femenino",
        "default_price": 85000,
        "compare_price": 115000,
        "hero_name": "hero-femenino.jpg",
    },
    {
        "file": "CATÁLOGO AAA MASCULINO BLUE BLOOM dic.pdf",
        "category": "Masculino",
        "category_handle": "masculino",
        "prefix": "AAA Hombre Referencia",
        "default_gender": "Masculino",
        "default_price": 85000,
        "compare_price": 115000,
        "hero_name": "hero-masculino.jpg",
    },
    {
        "file": "CATÁLOGO AAA ORIENTAL BLUE BLOOM dic.pdf",
        "category": "Oriental",
        "category_handle": "oriental",
        "prefix": "AAA Oriental Referencia",
        "default_gender": "Unisex",
        "default_price": 110000,
        "compare_price": 145000,
        "hero_name": "hero-oriental.jpg",
    },
]

KNOWN_BRANDS = [
    "CAROLINA HERRERA", "PACO RABANNE - INVICTUS", "PACO RABANNE 1 MILLION",
    "PACO RABBANE BLACK XS", "PACO RABANNE", "MOSCHINO", "CHANEL",
    "DOLCE & GABBANA", "DOLCE GABBANA", "LACOSTE", "PARIS HILTON",
    "BVLGARI", "JEAN PAUL GAULTIER", "VERSACE", "PERRY ELLIS",
    "ARIANA GRANDE", "DIOR", "JUICY COUTURE", "KATY PERRY", "LANCOME",
    "VICTORIA´S SECRET", "BURBERRY", "RALPH LAUREN", "ESCADA",
    "BRITNEY SPEARS", "HUGO BOSS", "SOFIA VERGARA", "PRADA",
    "TOMMY HILFIGER", "ISSEY MIYAKE", "JESUS DEL POZO", "GIVENCHY",
    "KAROL G", "PARFUMS DE MARLY", "LATTAFA KHAMRAH", "LATTAFA",
    "ORIENTICA", "AL HARAMAIN", "BACCARAT", "ILMIN", "MONTALE",
    "BHARARA", "CARTIER", "VALENTINO", "MONT BLANC", "CREED",
    "GILLES CANTUEL", "CALVIN KLEIN", "DIESEL", "GIORGIO ARMANI",
    "TED LAPIDUS", "VICTORINOX", "CLINIQUE", "LOUIS VUITTON",
    "FERRARI", "NAUTICA", "ANTONIO BANDERAS",
]

IGNORE_WORDS = {
    "BLUE BLOOM", "PERFUMERÍA AAA", "PERFUMERIA AAA",
    "FEMENINO", "MASCULINO", "UNISEX", "AAA",
}


def extract_all():
    all_products = []
    stats = {}

    for cfg in PDFS:
        pdf_path = os.path.join(DOWNLOADS, cfg["file"])
        if not os.path.exists(pdf_path):
            print(f"MISSING: {pdf_path}")
            continue

        doc = pymupdf.open(pdf_path)
        cat_handle = cfg["category_handle"]

        # 1. Save cover image (page 1)
        p0 = doc[0]
        p0_imgs = p0.get_images(full=True)
        if p0_imgs:
            best = max(p0_imgs, key=lambda x: x[2] * x[3])
            base = doc.extract_image(best[0])
            hero_path = os.path.join(OUT_HERO_DIR, cfg["hero_name"])
            with open(hero_path, "wb") as f:
                f.write(base["image"])

        # 2. Detect repeated xref (background / logo) across product pages
        xref_counts = Counter()
        for pno in range(2, len(doc) - 1):
            seen = set()
            for im in doc[pno].get_images(full=True):
                seen.add(im[0])
            for x in seen:
                xref_counts[x] += 1
        repeated_xrefs = {x for x, c in xref_counts.items() if c >= 4}

        extracted_count = 0
        matched_images = 0

        for pno in range(2, len(doc) - 1):
            page = doc[pno]
            page_dict = page.get_text("dict")
            blocks = []
            for b in page_dict.get("blocks", []):
                if b.get("type") != 0:
                    continue
                text_lines = []
                for l in b.get("lines", []):
                    line_txt = "".join(s.get("text", "") for s in l.get("spans", [])).strip()
                    if line_txt:
                        text_lines.append(line_txt)
                full_text = " ".join(text_lines).strip()
                if full_text:
                    blocks.append({"y": b["bbox"][1], "x": b["bbox"][0], "text": full_text, "lines": text_lines})

            # Find references on page
            refs = []
            for b in blocks:
                m = re.search(r"Referencia\s*(\d+)", b["text"], re.IGNORECASE)
                if m:
                    refs.append({"num": m.group(1).zfill(2), "y": b["y"], "x": b["x"], "block": b})
            refs.sort(key=lambda r: r["y"])

            if not refs:
                continue

            # Find product images on page
            prod_imgs = []
            for im in page.get_images(full=True):
                xref, w, h = im[0], im[2], im[3]
                if xref in repeated_xrefs:
                    continue
                if w < 220 or h < 220:
                    continue
                rects = page.get_image_rects(xref)
                y0 = rects[0].y0 if rects else 0
                prod_imgs.append({"xref": xref, "w": w, "h": h, "y": y0})
            prod_imgs.sort(key=lambda im: im["y"])

            # Detect page brands
            page_brands = []
            full_page_upper = " ".join(b["text"] for b in blocks).upper()
            for br in KNOWN_BRANDS:
                if br in full_page_upper:
                    if not any(br in existing and br != existing for existing in page_brands):
                        page_brands.append(br)
            default_brand = page_brands[0] if page_brands else "Blue Bloom"

            # Clean title/brand/volume/notes for each ref using vertical slices
            for idx, r in enumerate(refs):
                num = r["num"]
                y_start = 0 if idx == 0 else (refs[idx - 1]["y"] + r["y"]) / 2
                y_end = 9999 if idx == len(refs) - 1 else (r["y"] + refs[idx + 1]["y"]) / 2

                # Extract title: text immediately inside the same block or right below Referencia XX
                title = ""
                if len(r["block"]["lines"]) > 1:
                    after = [ln for ln in r["block"]["lines"] if not re.search(r"Referencia\s*\d+", ln, re.IGNORECASE)]
                    if after:
                        title = " ".join(after).strip()
                if not title:
                    candidates = [
                        b for b in blocks
                        if b["y"] > r["y"] + 2 and b["y"] < y_end and b["y"] < r["y"] + 85
                        and b["text"].upper() not in IGNORE_WORDS
                        and "ML" not in b["text"].upper()
                        and not re.search(r"Referencia", b["text"], re.IGNORECASE)
                    ]
                    if candidates:
                        candidates.sort(key=lambda b: b["y"])
                        title = candidates[0]["text"].strip()

                # Clean up weird spacing in OCR title
                title = re.sub(r"\s+", " ", title).strip()
                if not title or len(title) > 55:
                    title = f"Referencia {num}"

                # Volume (ML)
                vol_match = None
                for b in blocks:
                    if y_start <= b["y"] <= y_end:
                        mm = re.search(r"(\d{2,3})\s*ML", b["text"], re.IGNORECASE)
                        if mm:
                            vol_match = f"{mm.group(1)} ML"
                            break
                volume = vol_match or "100 ML"

                # Gender
                gender = cfg["default_gender"]
                for b in blocks:
                    if y_start <= b["y"] <= y_end:
                        tu = b["text"].upper()
                        if "UNISEX" in tu:
                            gender = "Unisex"
                            break
                        elif "FEMENINO" in tu:
                            gender = "Femenino"
                            break
                        elif "MASCULINO" in tu:
                            gender = "Masculino"
                            break

                # Brand for this specific ref (check nearest brand block above)
                brand = default_brand
                slice_brands = []
                for b in blocks:
                    if y_start - 80 <= b["y"] <= r["y"] + 30:
                        bu = b["text"].upper()
                        for br in KNOWN_BRANDS:
                            if br in bu:
                                slice_brands.append((b["y"], br))
                if slice_brands:
                    slice_brands.sort(key=lambda x: x[0], reverse=True)
                    brand = slice_brands[0][1]

                # Match image
                img_url = f"/images/{cfg['hero_name']}"
                if idx < len(prod_imgs):
                    im_info = prod_imgs[idx]
                    raw = doc.extract_image(im_info["xref"])
                    ext = raw.get("ext", "jpeg")
                    if ext == "jpeg":
                        ext = "jpg"
                    img_filename = f"{cat_handle}-{num}.{ext}"
                    img_path = os.path.join(OUT_IMG_DIR, img_filename)
                    with open(img_path, "wb") as f:
                        f.write(raw["image"])
                    img_url = f"/images/products/{img_filename}"
                    matched_images += 1

                # Short clean display brand
                brand_display = brand.title().replace(" & ", " & ").replace("Paco Rabbane", "Paco Rabanne")
                if "Carolina Herrera" in brand_display:
                    brand_display = "Carolina Herrera"
                elif "Paco Rabanne" in brand_display:
                    brand_display = "Paco Rabanne"
                elif "Lattafa" in brand_display:
                    brand_display = "Lattafa"

                # Extract olfactory notes (acordes) inside this reference's own block (strictly below r["y"])
                notes = []
                note_candidates = []
                for b in blocks:
                    if r["y"] + 8 < b["y"] < y_end:
                        txt = b["text"].strip()
                        tu_nospace = re.sub(r"\s+", "", txt).upper()
                        tu = txt.upper()
                        if (
                            tu in IGNORE_WORDS
                            or tu_nospace in {"MASCULINO", "FEMENINO", "UNISEX", "BLUEBLOOM", "PERFUMERÍAAAA", "PERFUMERIAAAA"}
                            or re.search(r"^\d{2,3}ML$", tu_nospace)
                            or any(br in tu for br in KNOWN_BRANDS)
                            or re.search(r"Referencia\s*\d+", txt, re.IGNORECASE)
                            or txt.lower() == title.lower()
                            or len(txt) < 3
                            or len(txt) > 28
                        ):
                            continue
                        if b["x"] > 220 or len(refs) == 1:
                            note_candidates.append((b["y"], txt))
                note_candidates.sort(key=lambda x: x[0])
                for _, nt in note_candidates:
                    clean_nt = re.sub(r"\s+", " ", nt).strip()
                    if clean_nt and clean_nt not in notes:
                        notes.append(clean_nt)
                notes = notes[:3]
                notes_text = f"Acordes principales: {', '.join(notes)}. " if notes else ""

                sku = f"BB-{cat_handle[:3].upper()}-{num}"
                handle = f"{cat_handle}-ref-{num}"

                all_products.append({
                    "id": f"prod_{handle}",
                    "base_sku": sku,
                    "handle": handle,
                    "title": f"{title.title()} — {brand_display}",
                    "subtitle": f"{cfg['prefix']} {num} · {volume} · {gender}",
                    "description": (
                        f"Perfumería AAA {cfg['category']} ({volume}). "
                        f"Inspirado en {title.title()} de {brand_display}. "
                        f"{notes_text}"
                        f"Referencia {num} del catálogo Blue Bloom. "
                        f"Disponible con pago contraentrega, Addi, Sistecrédito y transferencia bancaria."
                    ),
                    "category": cfg["category"],
                    "category_handle": cat_handle,
                    "brand": brand_display,
                    "reference": num,
                    "volume": volume,
                    "gender": gender,
                    "notes": notes,
                    "material": f"Perfumería AAA · {volume}",
                    "color": brand_display,
                    "images": [img_url],
                    "thumbnail": img_url,
                    "price_cop": cfg["default_price"],
                    "compare_at_price_cop": cfg["compare_price"],
                })
                extracted_count += 1

        stats[cfg["category"]] = {"refs": extracted_count, "images": matched_images}
        print(f"{cfg['category']}: {extracted_count} references, {matched_images} product images extracted.")

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(all_products, f, ensure_ascii=False, indent=2)

    print(f"DONE. Total products written to {OUT_JSON}: {len(all_products)}")


if __name__ == "__main__":
    extract_all()
