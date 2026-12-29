import hashlib
import json
import os
import re
import sys
from collections import Counter
import pymupdf


def compute_sha256(file_path: str) -> str:
    h = hashlib.sha256()
    with open(file_path, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_price_from_text(text: str):
    """Extrae un precio explícito en COP solo si está claramente escrito. Nunca inventa."""
    matches = re.findall(r"(?:\$|COP\s*)\s*(\d{1,3}(?:[.,]\d{3})+|\d{4,7})", text, re.IGNORECASE)
    if not matches:
        return None
    digits = re.sub(r"[^\d]", "", matches[0])
    try:
        val = int(digits)
        return val if val >= 500 else None
    except ValueError:
        return None


def parse_sku_from_text(text: str):
    m = re.search(
        r"(?:referencia|ref\.?|sku|c[oó]digo|cod\.?)\s*[:#-]?\s*([A-Z0-9][A-Z0-9_-]{1,20})",
        text,
        re.IGNORECASE,
    )
    return m.group(1).strip().upper() if m else None


def extract_pdf(pdf_path: str, out_json: str, out_img_dir: str, batch_id: str):
    os.makedirs(out_img_dir, exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(out_json)), exist_ok=True)

    file_hash = compute_sha256(pdf_path)
    doc = pymupdf.open(pdf_path)
    total_pages = len(doc)

    # Detectar imágenes repetidas (fondos o logotipos) para excluirlas
    xref_counts = Counter()
    for pno in range(total_pages):
        seen = set()
        for im in doc[pno].get_images(full=True):
            seen.add(im[0])
        for x in seen:
            xref_counts[x] += 1
    repeated_xrefs = {x for x, c in xref_counts.items() if total_pages >= 4 and c >= max(3, int(total_pages * 0.4))}

    candidates = []
    img_counter = 0

    for pno in range(total_pages):
        page = doc[pno]
        page_num = pno + 1
        page_text = page.get_text("text") or ""
        blocks = []
        for b in page.get_text("dict").get("blocks", []):
            if b.get("type") != 0:
                continue
            lines = []
            for l in b.get("lines", []):
                lt = "".join(s.get("text", "") for s in l.get("spans", [])).strip()
                if lt:
                    lines.append(lt)
            txt = " ".join(lines).strip()
            if txt:
                blocks.append({"y": b["bbox"][1], "x": b["bbox"][0], "text": txt})
        blocks.sort(key=lambda b: b["y"])

        # Buscar imágenes de producto candidatas (ignorar repetidas y muy pequeñas)
        prod_imgs = []
        for im in page.get_images(full=True):
            xref, w, h = im[0], im[2], im[3]
            if xref in repeated_xrefs:
                continue
            if w < 180 or h < 180:
                continue
            rects = page.get_image_rects(xref)
            y0 = rects[0].y0 if rects else 0
            prod_imgs.append({"xref": xref, "w": w, "h": h, "y": y0})
        prod_imgs.sort(key=lambda im: im["y"])

        # Dividir bloques por referencias explícitas si existen
        ref_blocks = [b for b in blocks if parse_sku_from_text(b["text"])]

        if ref_blocks:
            for idx, rb in enumerate(ref_blocks):
                y_start = 0 if idx == 0 else (ref_blocks[idx - 1]["y"] + rb["y"]) / 2
                y_end = 99999 if idx == len(ref_blocks) - 1 else (rb["y"] + ref_blocks[idx + 1]["y"]) / 2
                slice_blocks = [b for b in blocks if y_start <= b["y"] <= y_end]
                slice_text = " | ".join(b["text"] for b in slice_blocks)

                sku = parse_sku_from_text(rb["text"]) or f"PDF-P{page_num:02d}-{idx+1:02d}"
                price = parse_price_from_text(slice_text)

                # Buscar mejor título legible dentro del bloque
                title = ""
                for sb in slice_blocks:
                    t = sb["text"].strip()
                    if len(t) >= 3 and len(t) <= 80 and not re.search(r"^(referencia|ref|sku|\$|cop)", t, re.IGNORECASE):
                        title = t
                        break
                if not title:
                    title = f"Producto Ref. {sku}"

                img_url = ""
                if idx < len(prod_imgs):
                    raw = doc.extract_image(prod_imgs[idx]["xref"])
                    ext = raw.get("ext", "jpeg")
                    if ext == "jpeg":
                        ext = "jpg"
                    img_counter += 1
                    fname = f"p{page_num:02d}-{idx+1:02d}.{ext}"
                    with open(os.path.join(out_img_dir, fname), "wb") as f:
                        f.write(raw["image"])
                    img_url = f"/images/imports/{batch_id}/{fname}"

                conf = "alta" if (price is not None and img_url) else ("media" if (img_url or price is not None) else "baja")
                candidates.append({
                    "id": f"draft_{batch_id}_{page_num}_{idx+1}",
                    "sku": sku,
                    "title": re.sub(r"\s+", " ", title).strip()[:90],
                    "category": "Por clasificar",
                    "description": re.sub(r"\s+", " ", slice_text).strip()[:240],
                    "price_cop": price,
                    "stock": None,
                    "image_url": img_url,
                    "source_page": page_num,
                    "source_hash": file_hash[:12],
                    "confidence": conf,
                    "approved": False,
                })
        elif prod_imgs:
            # Página con fotos sin patrón SKU claro: extraer borradores para revisión manual
            for idx, im_info in enumerate(prod_imgs):
                raw = doc.extract_image(im_info["xref"])
                ext = raw.get("ext", "jpeg")
                if ext == "jpeg":
                    ext = "jpg"
                img_counter += 1
                fname = f"p{page_num:02d}-{idx+1:02d}.{ext}"
                with open(os.path.join(out_img_dir, fname), "wb") as f:
                    f.write(raw["image"])
                img_url = f"/images/imports/{batch_id}/{fname}"
                price = parse_price_from_text(page_text) if len(prod_imgs) == 1 else None
                candidates.append({
                    "id": f"draft_{batch_id}_{page_num}_{idx+1}",
                    "sku": f"PDF-P{page_num:02d}-{idx+1:02d}",
                    "title": f"Candidato página {page_num} (#{idx+1})",
                    "category": "Por clasificar",
                    "description": re.sub(r"\s+", " ", page_text).strip()[:220],
                    "price_cop": price,
                    "stock": None,
                    "image_url": img_url,
                    "source_page": page_num,
                    "source_hash": file_hash[:12],
                    "confidence": "baja",
                    "approved": False,
                })

    result = {
        "ok": True,
        "batch_id": batch_id,
        "file_hash": file_hash,
        "total_pages": total_pages,
        "images_extracted": img_counter,
        "candidates_count": len(candidates),
        "candidates": candidates,
    }
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)

    print(json.dumps({
        "ok": True,
        "total_pages": total_pages,
        "images_extracted": img_counter,
        "candidates_count": len(candidates),
        "file_hash": file_hash[:12],
    }))


if __name__ == "__main__":
    if len(sys.argv) < 5:
        print(json.dumps({"ok": False, "message": "Uso: extract_generic_pdf.py <pdf> <out_json> <out_img_dir> <batch_id>"}))
        sys.exit(1)
    extract_pdf(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
