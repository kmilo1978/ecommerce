#!/usr/bin/env python3
"""
Suite de pruebas automatizadas E2E para Aura Jewelry (Medusa Backend + Next.js Storefront).
Verifica los 12 requisitos de prueba funcional del Prompt Maestro.
"""

import json
import sys
import urllib.request
import urllib.error

BACKEND = "http://localhost:9000"
STOREFRONT = "http://localhost:8000"
with open("aura-jewelry/data/publishable_key.txt", encoding="utf-8") as _kf:
    PUBLISHABLE_KEY = _kf.read().strip()


def req_json(url: str, method: str = "GET", body: dict | None = None) -> tuple[int, dict]:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"x-publishable-api-key": PUBLISHABLE_KEY}
    if body is not None:
        headers["Content-Type"] = "application/json"
    r = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=20) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode("utf-8"))


def req_status(url: str) -> int:
    with urllib.request.urlopen(url, timeout=20) as resp:
        return resp.status


def main() -> int:
    results = []

    def check(name: str, ok: bool, detail: str = ""):
        results.append({"test": name, "passed": ok, "detail": detail})
        status_str = "PASS" if ok else "FAIL"
        print(f"[{status_str}] {name} -> {detail}")

    # 1. Catálogo y 20 productos
    st, cat = req_json(f"{BACKEND}/store/aura-catalog")
    products = cat.get("products", [])
    check("1. Productos cargados en Medusa", st == 200 and len(products) == 20, f"HTTP {st}, count={len(products)}")

    # 2. Categorías
    cats = [c.get("name") for c in cat.get("categories", [])]
    check("2. Categorías válidas creadas", set(["Pulseras", "Collares", "Pendientes"]).issubset(set(cats)), f"categories={cats}")

    # 3. Precios en COP
    p0 = products[0]
    v0 = p0["variants"][0]
    check("3. Precios en COP", cat.get("currency") == "COP" and v0["price_cop"] >= 50000, f"{p0['title']} = {v0['price_cop']} COP")

    # 4. Imágenes WebP cargan desde backend static-products y storefront
    img_url = f"{BACKEND}/static-products/AURA-001-main.webp"
    sf_img = f"{STOREFRONT}/images/products/AURA-001-main.webp"
    check("4. Imágenes WebP servidas", req_status(img_url) == 200 and req_status(sf_img) == 200, "Backend + Storefront 200 OK")

    # 5. Variantes múltiples seleccionables
    multi_var = next((p for p in products if len(p["variants"]) > 1), None)
    check("5. Productos con variantes múltiples", multi_var is not None and len(multi_var["variants"]) >= 2, f"{multi_var['title']} ({len(multi_var['variants'])} variantes)")

    # 6. Edición de catálogo e inventario reflejada en tienda y agente
    orig_price = v0["price_cop"]
    orig_inv = v0["inventory_qty"]
    test_price = orig_price + 1000
    test_inv = orig_inv + 3
    st_patch, _ = req_json(
        f"{BACKEND}/admin-demo/products/{p0['id']}",
        method="PATCH",
        body={"variant_id": v0["id"], "price_cop": test_price, "inventory_qty": test_inv},
    )
    _, agent_price = req_json(
        f"{BACKEND}/agent/tools/get_price",
        method="POST",
        body={"identifier": v0["sku"]},
    )
    _, agent_inv = req_json(
        f"{BACKEND}/agent/tools/check_inventory",
        method="POST",
        body={"identifier": v0["sku"]},
    )
    synced = (
        st_patch == 200
        and agent_price.get("price_cop") == test_price
        and agent_inv.get("available_quantity") == test_inv
    )
    # Restaurar valores originales
    req_json(
        f"{BACKEND}/admin-demo/products/{p0['id']}",
        method="PATCH",
        body={"variant_id": v0["id"], "price_cop": orig_price, "inventory_qty": orig_inv},
    )
    check("6 & 10 & 11. Inventario/precio actualizado reflejado en agente", synced, f"updated={test_price} COP, stock={test_inv}")

    # 7 & 8 & 9. Carrito + Checkout de prueba + Pedido real en Medusa
    p1 = products[1]
    v1 = p1["variants"][0]
    st_c, cart_res = req_json(
        f"{BACKEND}/agent/tools/create_cart",
        method="POST",
        body={"items": [{"variant_id": v0["id"], "quantity": 1}]},
    )
    cart_id = cart_res.get("cart", {}).get("id")
    st_add, add_res = req_json(
        f"{BACKEND}/agent/tools/add_to_cart",
        method="POST",
        body={"cart_id": cart_id, "variant_id": v1["id"], "quantity": 1},
    )
    items_count = len(add_res.get("cart", {}).get("items", []))
    check("7. Carrito funcional con 2 productos", st_c == 200 and st_add == 200 and items_count == 2, f"cart={cart_id}, items={items_count}")

    st_chk, chk_res = req_json(
        f"{BACKEND}/agent/tools/generate_checkout",
        method="POST",
        body={
            "cart_id": cart_id,
            "email": "e2e.demo@aurajewelry.co",
            "first_name": "Prueba",
            "last_name": "Automatizada",
            "complete_order": True,
        },
    )
    order = chk_res.get("order") or {}
    display_id = order.get("display_id")
    check("8 & 9. Pedido y checkout en entorno de pruebas", st_chk == 200 and bool(display_id) and chk_res.get("payment_provider") == "pp_system_default", f"order=#{display_id}")

    # 11b. Simulador WhatsApp conectado a Medusa real
    session = "wa_e2e_test"
    _, wa1 = req_json(f"{BACKEND}/store/whatsapp-simulator", method="POST", body={"session_id": session, "message": "Busco una pulsera"})
    _, wa2 = req_json(f"{BACKEND}/store/whatsapp-simulator", method="POST", body={"session_id": session, "message": "Muéstrame fotografías de la Pulsera 7 Chakras"})
    _, wa3 = req_json(f"{BACKEND}/store/whatsapp-simulator", method="POST", body={"session_id": session, "message": f"Estado de mi pedido #{display_id}"})
    photo_urls = [a.get("url", "") for a in wa2.get("attachments", [])]
    wa_ok = (
        len(wa1.get("products", [])) > 0
        and len(photo_urls) == 3
        and any("AURA-001" in u for u in photo_urls)
        and wa3.get("order", {}).get("display_id") == display_id
    )
    check("11b. Simulador WhatsApp escenarios reales", wa_ok, f"search={len(wa1.get('products', []))}, photos={photo_urls}, order_lookup=#{display_id}")

    # Exportación Excel & CSV + Storefront routes
    xlsx_status = req_status(f"{BACKEND}/admin-demo/export?format=xlsx")
    csv_status = req_status(f"{BACKEND}/admin-demo/export?format=csv")
    sf_routes = [req_status(f"{STOREFRONT}{r}") for r in ["/", "/catalogo", "/categorias/pulseras", "/whatsapp", "/carrito", "/checkout", "/admin", "/faq"]]
    check("12. Exportación Excel/CSV y rutas Next.js 200 OK", xlsx_status == 200 and csv_status == 200 and all(s == 200 for s in sf_routes), f"routes={sf_routes}")

    passed_all = all(r["passed"] for r in results)
    with open("aura-jewelry/data/e2e_report.json", "w", encoding="utf-8") as f:
        json.dump({"all_passed": passed_all, "results": results}, f, ensure_ascii=False, indent=2)

    return 0 if passed_all else 1


if __name__ == "__main__":
    sys.exit(main())
