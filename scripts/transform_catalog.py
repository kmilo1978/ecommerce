#!/usr/bin/env python3
"""
Transforma el CSV de joyería de Shopify al esquema normalizado de Aura Jewelry (Medusa v2),
traduce títulos y descripciones al español, convierte precios USD a COP (tasa demo),
genera SKUs únicos, asigna inventarios simulados y exporta JSON, XLSX y CSV.
"""

import csv
import datetime
import json
import os
import re
from pathlib import Path
from typing import Any

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

ROOT_DIR = Path(__file__).resolve().parent.parent
RAW_CSV_PATH = ROOT_DIR / "data" / "shopify_jewelery_raw.csv"
OUT_JSON_PATH = ROOT_DIR / "data" / "medusa_catalog_seed.json"
OUT_XLSX_PATH = ROOT_DIR / "data" / "aura_jewelry_catalogo_demo.xlsx"
OUT_CSV_PATH = ROOT_DIR / "data" / "aura_jewelry_catalogo_demo.csv"
OUT_REPORT_PATH = ROOT_DIR / "data" / "import_report.json"

# Tasa configurable de demostración USD -> COP
DEMO_USD_TO_COP = int(os.environ.get("DEMO_USD_TO_COP", "4000"))

CATEGORY_MAP = {
    "Bracelet": {"handle": "pulseras", "name": "Pulseras", "description": "Pulseras en acero, cuero, cuentas naturales y baño dorado para uso diario."},
    "Necklace": {"handle": "collares", "name": "Collares", "description": "Collares, gargantillas y dijes contemporáneos en oro 14k, plata esterlina y piedras naturales."},
    "Earrings": {"handle": "pendientes", "name": "Pendientes", "description": "Aretes y pendientes ligeros en oro 14k, plata esterlina y detalles de piedra."},
    "Ring": {"handle": "anillos", "name": "Anillos", "description": "Anillos minimalistas y piezas combinables."},
    "Accessory": {"handle": "accesorios", "name": "Accesorios", "description": "Accesorios complementarios de joyería."},
}

COLOR_TRANSLATIONS = {
    "Blue": "Azul",
    "Black": "Negro",
    "Gold": "Dorado",
    "Silver": "Plateado",
    "Purple": "Púrpura",
    "Default Title": "Única",
}

OPTION_NAME_TRANSLATIONS = {
    "Color": "Color",
    "Colour": "Color",
    "Title": "Presentación",
}

PRODUCT_TRANSLATIONS: dict[str, dict[str, Any]] = {
    "chain-bracelet": {
        "title": "Pulsera 7 Chakras",
        "description": "Pulsera elástica con cuentas inspiradas en los 7 chakras, disponible en acabado azul o negro mate para uso diario.",
        "material": "Cuentas de piedra natural y resina",
        "default_color": "Azul / Negro",
        "sim_inventory": [14, 9],
    },
    "leather-anchor": {
        "title": "Pulsera Ancla en Cuero",
        "description": "Pulsera masculina en cuero trenzado negro con broche metálico en forma de ancla en acabado dorado o plateado.",
        "material": "Cuero negro y aleación metálica",
        "default_color": "Negro / Dorado / Plateado",
        "sim_inventory": [12, 8],
    },
    "bangle-bracelet": {
        "title": "Pulsera Rígida con Cristales",
        "description": "Brazalete rígido en tono dorado decorado con engastes de cristales brillantes de corte fino.",
        "material": "Aleación con baño dorado y cristales",
        "default_color": "Dorado",
        "sim_inventory": [15],
    },
    "bangle-bracelet-with-feathers": {
        "title": "Pulsera Boho con Borlas",
        "description": "Brazalete rígido dorado de estilo bohemio con pequeñas borlas textiles multicolor intercambiables.",
        "material": "Metal dorado e hilos textiles",
        "default_color": "Dorado multicolor",
        "sim_inventory": [11],
    },
    "boho-earrings": {
        "title": "Pendientes Boho Turquesa",
        "description": "Pendientes colgantes con esferas en tono turquesa montadas sobre ganchos de oro de 14k.",
        "material": "Oro 14k y piedra turquesa",
        "default_color": "Turquesa y dorado",
        "sim_inventory": [16],
    },
    "choker-with-bead": {
        "title": "Gargantilla Negra con Cuenta Dorada",
        "description": "Gargantilla minimalista en cordón negro fino con una cuenta central en oro de 14k.",
        "material": "Cuero negro y oro 14k",
        "default_color": "Negro y dorado",
        "sim_inventory": [20],
    },
    "choker-with-gold-pendant": {
        "title": "Gargantilla de Cuero con Dije Dorado",
        "description": "Gargantilla de cuero negro teñido con herrajes en oro amarillo de 14k y dije central dorado. Largo de 30 cm con extensor de 6 cm y cierre tipo mosquetón.",
        "material": "Cuero negro y oro amarillo 14k",
        "default_color": "Negro y dorado",
        "sim_inventory": [10],
    },
    "choker-with-triangle": {
        "title": "Gargantilla con Triángulo Plateado",
        "description": "Gargantilla de tira negra combinada con un dije geométrico triangular en acabado plateado.",
        "material": "Cuero negro y metal plateado",
        "default_color": "Negro y plateado",
        "sim_inventory": [13],
    },
    "dainty-gold-neclace": {
        "title": "Collar Delicado Doble Dije",
        "description": "Collar fino en tono dorado con cadena ligera y dos pequeños dijes colgantes de estética minimalista.",
        "material": "Baño de oro 14k",
        "default_color": "Dorado",
        "sim_inventory": [18],
    },
    "dreamcatcher-pendant-necklace": {
        "title": "Collar Atrapasueños Turquesa",
        "description": "Collar con dije de atrapasueños con cuentas turquesa y plumas metálicas plateadas articuladas.",
        "material": "Plata y cuentas turquesa",
        "default_color": "Plateado y turquesa",
        "sim_inventory": [9],
    },
    "galaxy-earrings": {
        "title": "Pendientes Galaxia en Plata",
        "description": "Juego de pendientes circulares con diseño galaxia en tono azul profundo y cierres en plata esterlina.",
        "material": "Plata esterlina 925 y esmalte vítreo",
        "default_color": "Azul galaxia y plateado",
        "sim_inventory": [14],
    },
    "gemstone": {
        "title": "Collar Piedra Natural en Plata",
        "description": "Collar con dije de piedra natural en bisel de plata esterlina y cadena de 35 cm. Disponible en turquesa azul o cuarzo púrpura.",
        "material": "Plata esterlina 925 y piedra natural",
        "default_color": "Azul / Púrpura",
        "sim_inventory": [12, 7],
    },
    "gold-bird-necklace": {
        "title": "Collar Ave Minimalista en Oro",
        "description": "Collar delicado en oro de 14k con silueta de ave suspendida entre dos segmentos de cadena fina.",
        "material": "Oro 14k",
        "default_color": "Dorado",
        "sim_inventory": [6],
    },
    "looped-earrings": {
        "title": "Pendientes Elefante en Oro y Ópalo",
        "description": "Pequeños pendientes en oro de 14k con figura de elefante y detalle en ópalo sintético en la oreja.",
        "material": "Oro 14k y ópalo",
        "default_color": "Dorado y blanco ópalo",
        "sim_inventory": [11],
    },
    "guardian-angel-earrings": {
        "title": "Pendientes Ángel Guardián en Plata",
        "description": "Pendientes en plata esterlina con silueta de ángel guardián e incrustaciones de gemas cristalinas.",
        "material": "Plata esterlina 925 y gemas cristal",
        "default_color": "Plateado",
        "sim_inventory": [17],
    },
    "moon-charm-bracelet": {
        "title": "Pulsera Amistad Luna en Oro",
        "description": "Pulsera de cadena fina en oro de 14k con dije de media luna ideal para combinar o regalar.",
        "material": "Oro 14k",
        "default_color": "Dorado",
        "sim_inventory": [14],
    },
    "origami-crane-necklace": {
        "title": "Collar Grulla Origami",
        "description": "Collar geométrico en plata esterlina con dije facetado de grulla estilo origami.",
        "material": "Plata esterlina 925",
        "default_color": "Plateado",
        "sim_inventory": [8],
    },
    "pretty-gold-necklace": {
        "title": "Collar Doble Cadena Oro y Turquesa",
        "description": "Collar de doble cadena en oro de 14k con cuentas turquesa engastadas y dije principal.",
        "material": "Oro 14k y turquesa",
        "default_color": "Dorado y turquesa",
        "sim_inventory": [10],
    },
    "silver-threader-necklace": {
        "title": "Collar Pasante Círculo en Plata",
        "description": "Collar en plata esterlina con cadena deslizable que atraviesa un aro pulido central.",
        "material": "Plata esterlina 925",
        "default_color": "Plateado",
        "sim_inventory": [22],
    },
    "stylish-summer-neclace": {
        "title": "Collar Doble Boho Verano Turquesa",
        "description": "Collar bohemio de doble cadena dorada rematado con dije central en tono turquesa.",
        "material": "Aleación dorada y turquesa",
        "default_color": "Dorado y turquesa",
        "sim_inventory": [13],
    },
}


def usd_to_cop(usd_str: str | None) -> int | None:
    if not usd_str or not str(usd_str).strip():
        return None
    val = float(str(usd_str).strip())
    cop = int(round((val * DEMO_USD_TO_COP) / 100.0) * 100)
    return cop


def make_sku(handle: str, idx: int, option_val: str) -> str:
    prefix = re.sub(r"[^A-Z0-9]", "", handle.upper())[:6]
    opt_code = re.sub(r"[^A-Z0-9]", "", option_val.upper())[:3] or "STD"
    return f"AURA-{prefix}-{opt_code}-{idx:02d}"


def main() -> None:
    if not RAW_CSV_PATH.exists():
        raise FileNotFoundError(f"No se encontró el archivo CSV en {RAW_CSV_PATH}")

    with RAW_CSV_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))

    grouped: dict[str, list[dict[str, str]]] = {}
    skipped_rows: list[dict[str, str]] = []
    rejected_rows: list[dict[str, str]] = []

    for row_num, r in enumerate(rows, start=2):
        handle = (r.get("Handle") or "").strip()
        if not handle:
            rejected_rows.append({"row": row_num, "reason": "Handle vacío"})
            continue
        grouped.setdefault(handle, []).append(r)

    products: list[dict[str, Any]] = []
    used_categories: dict[str, dict[str, str]] = {}
    seen_skus: set[str] = set()
    excel_rows: list[dict[str, Any]] = []
    now_iso = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    for p_idx, (handle, p_rows) in enumerate(grouped.items(), start=1):
        head = p_rows[0]
        raw_title = (head.get("Title") or "").strip()
        raw_type = (head.get("Type") or "").strip()

        if not raw_title or not raw_type:
            rejected_rows.append({"handle": handle, "reason": "Falta Title o Type"})
            continue

        cat_info = CATEGORY_MAP.get(raw_type)
        if not cat_info:
            rejected_rows.append({"handle": handle, "reason": f"Categoría desconocida: {raw_type}"})
            continue

        used_categories[cat_info["handle"]] = cat_info
        trans = PRODUCT_TRANSLATIONS.get(handle)
        if not trans:
            rejected_rows.append({"handle": handle, "reason": f"Sin diccionario de traducción para {handle}"})
            continue

        # Imágenes del CSV (referencia) + rutas WebP propias por SKU base
        csv_images: list[str] = []
        for r in p_rows:
            img = (r.get("Image Src") or "").strip()
            if img and img not in csv_images:
                csv_images.append(img)

        base_sku = f"AURA-{p_idx:03d}"
        local_images = [
            f"/images/products/{base_sku}-main.webp",
            f"/images/products/{base_sku}-lifestyle.webp",
            f"/images/products/{base_sku}-detail.webp",
        ]

        option1_name_raw = (head.get("Option1 Name") or "Title").strip()
        option1_name_es = OPTION_NAME_TRANSLATIONS.get(option1_name_raw, option1_name_raw)

        variants: list[dict[str, Any]] = []
        seen_variant_opts: set[str] = set()

        v_counter = 0
        for r in p_rows:
            price_str = (r.get("Variant Price") or "").strip()
            opt_val_raw = (r.get("Option1 Value") or "").strip()
            if not price_str and not opt_val_raw:
                # Fila puramente de imagen adicional en Shopify CSV
                skipped_rows.append({"handle": handle, "reason": "Fila auxiliar de imagen adicional"})
                continue

            opt_val_es = COLOR_TRANSLATIONS.get(opt_val_raw, opt_val_raw or "Única")
            if opt_val_es in seen_variant_opts:
                skipped_rows.append({"handle": handle, "reason": f"Variante duplicada omitida: {opt_val_es}"})
                continue
            seen_variant_opts.add(opt_val_es)

            v_counter += 1
            raw_sku = (r.get("Variant SKU") or "").strip()
            sku = raw_sku if raw_sku and raw_sku not in seen_skus else make_sku(handle, p_idx * 10 + v_counter, opt_val_raw or "STD")
            while sku in seen_skus:
                sku = f"{sku}-DUP"
            seen_skus.add(sku)

            price_usd = float(price_str)
            compare_usd_str = (r.get("Variant Compare At Price") or "").strip()
            compare_usd = float(compare_usd_str) if compare_usd_str else None
            price_cop = usd_to_cop(price_str)
            compare_cop = usd_to_cop(compare_usd_str) if compare_usd_str else None
            discount_pct = (
                round((1 - (price_cop / compare_cop)) * 100)
                if compare_cop and price_cop and compare_cop > price_cop
                else 0
            )

            sim_list = trans["sim_inventory"]
            sim_qty = sim_list[v_counter - 1] if (v_counter - 1) < len(sim_list) else sim_list[0]
            raw_qty = int(r.get("Variant Inventory Qty") or "0")

            color_val = opt_val_es if option1_name_es == "Color" else trans["default_color"]

            variant_obj = {
                "title": opt_val_es,
                "sku": sku,
                "option_value": opt_val_es,
                "color": color_val,
                "price_usd": price_usd,
                "compare_at_price_usd": compare_usd,
                "price_cop": price_cop,
                "compare_at_price_cop": compare_cop,
                "discount_pct": discount_pct,
                "csv_inventory_qty": raw_qty,
                "simulated_inventory_qty": sim_qty,
                "simulated_demo_data": True,
                "weight_grams": int(float(r.get("Variant Grams") or 0)) or 25,
            }
            variants.append(variant_obj)

            excel_rows.append(
                {
                    "ID": f"prod_{p_idx:03d}_{v_counter}",
                    "SKU": sku,
                    "Nombre": trans["title"],
                    "Descripción": trans["description"],
                    "Categoría": cat_info["name"],
                    "Precio COP": price_cop,
                    "Precio anterior": compare_cop if compare_cop else "",
                    "Inventario": sim_qty,
                    "Variante": opt_val_es,
                    "Color": color_val,
                    "Material": trans["material"],
                    "URL de imagen principal": local_images[0],
                    "URL de imágenes adicionales": ", ".join(local_images[1:]),
                    "Estado": "Publicado (Demo)",
                    "Fecha de actualización": now_iso,
                }
            )

        if not variants:
            rejected_rows.append({"handle": handle, "reason": "Sin variantes válidas"})
            continue

        product_obj = {
            "id_ref": f"prod_{p_idx:03d}",
            "base_sku": base_sku,
            "handle": handle,
            "original_title": raw_title,
            "title": trans["title"],
            "subtitle": f"{cat_info['name']} | {trans['material']} (Demo)",
            "description": trans["description"],
            "category_handle": cat_info["handle"],
            "category_name": cat_info["name"],
            "material": trans["material"],
            "default_color": trans["default_color"],
            "option_name": option1_name_es,
            "tags": [t.strip() for t in (head.get("Tags") or "").split(",") if t.strip()],
            "images": local_images,
            "reference_csv_images": csv_images,
            "image_alt_es": f"{trans['title']} de Aura Jewelry en {trans['material'].lower()}",
            "variants": variants,
            "metadata": {
                "simulated_demo_data": True,
                "demo_notice": "Precios en COP e inventarios exclusivamente de demostración.",
                "exchange_rate_usd_to_cop": DEMO_USD_TO_COP,
                "material": trans["material"],
                "color": trans["default_color"],
                "base_sku": base_sku,
                "original_handle": handle,
            },
        }
        products.append(product_obj)

    seed_payload = {
        "brand": "Aura Jewelry",
        "demo_notice": "Catálogo ficticio de demostración. Precios en COP e inventarios simulados.",
        "exchange_rate_usd_to_cop": DEMO_USD_TO_COP,
        "generated_at": now_iso,
        "categories": list(used_categories.values()),
        "products": products,
    }

    OUT_JSON_PATH.write_text(json.dumps(seed_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # Exportar CSV equivalente
    fieldnames = [
        "ID",
        "SKU",
        "Nombre",
        "Descripción",
        "Categoría",
        "Precio COP",
        "Precio anterior",
        "Inventario",
        "Variante",
        "Color",
        "Material",
        "URL de imagen principal",
        "URL de imágenes adicionales",
        "Estado",
        "Fecha de actualización",
    ]
    with OUT_CSV_PATH.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(excel_rows)

    # Exportar Excel estilizado
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Catálogo Aura Jewelry"

    header_fill = PatternFill(start_color="141414", end_color="141414", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FAF8F5")
    ws.append(fieldnames)
    for col_idx in range(1, len(fieldnames) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")

    for r_idx, row_data in enumerate(excel_rows, start=2):
        ws.append([row_data[k] for k in fieldnames])
        ws.cell(row=r_idx, column=6).number_format = '"$"#,##0'
        if row_data["Precio anterior"]:
            ws.cell(row=r_idx, column=7).number_format = '"$"#,##0'

    for col_idx, col_name in enumerate(fieldnames, start=1):
        max_len = max([len(str(col_name))] + [len(str(r.get(col_name, ""))) for r in excel_rows])
        ws.column_dimensions[get_column_letter(col_idx)].width = min(max(max_len + 3, 12), 45)

    # Segunda pestaña con aviso de demostración y resumen
    ws_info = wb.create_sheet("Información Demo")
    ws_info.append(["Campo", "Valor"])
    ws_info.append(["Marca", "Aura Jewelry (Catálogo ficticio de demostración)"])
    ws_info.append(["Tasa USD a COP", DEMO_USD_TO_COP])
    ws_info.append(["Productos importados", len(products)])
    ws_info.append(["Variantes / SKUs", len(excel_rows)])
    ws_info.append(["Categorías activas", ", ".join(c["name"] for c in used_categories.values())])
    ws_info.append(["Aviso", "Los precios e inventarios son datos simulados de demostración."])
    ws_info.column_dimensions["A"].width = 25
    ws_info.column_dimensions["B"].width = 60

    wb.save(OUT_XLSX_PATH)

    report = {
        "source_csv": str(RAW_CSV_PATH),
        "total_csv_rows": len(rows),
        "unique_handles_found": len(grouped),
        "imported_products": len(products),
        "imported_variants": len(excel_rows),
        "categories_created": [c["name"] for c in used_categories.values()],
        "skipped_auxiliary_or_duplicate_rows": len(skipped_rows),
        "rejected_rows": len(rejected_rows),
        "skipped_details": skipped_rows,
        "rejected_details": rejected_rows,
        "outputs": {
            "medusa_seed_json": str(OUT_JSON_PATH),
            "excel_xlsx": str(OUT_XLSX_PATH),
            "csv_export": str(OUT_CSV_PATH),
        },
    }
    OUT_REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in report.items() if k != "skipped_details"}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
