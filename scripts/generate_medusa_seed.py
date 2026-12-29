import json
import os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(BASE, "storefront", "src", "data", "blue_bloom_catalog.json")
DST = os.path.join(BASE, "data", "medusa_catalog_seed.json")

with open(SRC, encoding="utf-8") as f:
    items = json.load(f)

cats_map = {}
products = []

for p in items:
    ch = p["category_handle"]
    if ch not in cats_map:
        cats_map[ch] = {
            "handle": ch,
            "name": p["category"],
            "description": f"Categoría {p['category']} - Catálogo Blue Bloom",
        }
    price = int(p.get("price_cop") or 85000)
    cmp_price = int(p.get("compare_at_price_cop") or price)
    disc = round(((cmp_price - price) / cmp_price) * 100) if cmp_price > price else 0
    img = p["images"][0] if p.get("images") else ""
    vol = p.get("volume") or "100 ML"
    gen = p.get("gender") or ""
    brand = p.get("brand") or "Blue Bloom"

    products.append({
        "base_sku": p["base_sku"],
        "handle": p["handle"],
        "title": p["title"],
        "subtitle": p.get("subtitle", ""),
        "description": p.get("description", ""),
        "category_handle": ch,
        "category_name": p["category"],
        "material": p.get("material", f"Perfumería AAA · {vol}"),
        "default_color": brand,
        "option_name": "Presentación",
        "images": [img] if img else [],
        "variants": [
            {
                "title": f"{vol} · {gen}".strip(" ·"),
                "sku": p["base_sku"],
                "option_value": vol,
                "color": brand,
                "price_usd": round(price / 4000, 2),
                "compare_at_price_usd": round(cmp_price / 4000, 2),
                "price_cop": price,
                "compare_at_price_cop": cmp_price,
                "discount_pct": disc,
                "simulated_inventory_qty": 15,
                "weight_grams": 350,
            }
        ],
        "metadata": {
            "brand": brand,
            "reference": p.get("reference", ""),
            "volume": vol,
            "gender": gen,
            "notes": p.get("notes", []),
        },
    })

os.makedirs(os.path.dirname(DST), exist_ok=True)
with open(DST, "w", encoding="utf-8") as f:
    json.dump({"categories": list(cats_map.values()), "products": products}, f, ensure_ascii=False, indent=2)

print(f"Seed written OK: {len(cats_map)} categories, {len(products)} products -> {DST}")
