# DESIGN.md - Aura Jewelry

## Identidad y propósito
- **Marca:** Aura Jewelry (Joyería y Accesorios de demostración).
- **Personalidad:** joyería contemporánea sobria, luminosa y precisa, enfocada en piezas cotidianas en oro, plata esterlina, cuero y piedras naturales.
- **Idioma y contexto:** español (Colombia), precios referenciales en pesos colombianos (COP) claramente identificados como datos de demostración.

## Paleta de color
Restringida a 3 colores base y 1 acento metálico:
- **Base claro (fondo principal):** Marfil `#FAF8F5` y Blanco puro `#FFFFFF` para tarjetas de producto y limpieza fotográfica.
- **Base cálido (superficies editoriales y contraste suave):** Beige arena `#EFE9DF` y `#E4DDD0` para bordes sutiles.
- **Base oscuro (texto principal y bloques de autoridad):** Negro carbón `#141414` y tinta secundaria `#4A4640` (contraste >= 4.5:1 sobre marfil y blanco).
- **Acento único (jerarquía y llamadas a la acción clave):** Dorado cepillado `#9A742B` para detalles puntuales y `#B88B32` sobre fondos oscuros `#141414` (verificado WCAG AA).

## Tipografía
- **Encabezados (Display):** `Cormorant Garamond` (serif editorial clásica con trazos finos que evocan orfebrería).
- **Cuerpo e interfaz (Sans):** `Plus Jakarta Sans` (geométrica humanista altamente legible para precios en COP, tablas y chat de WhatsApp).
- **Escala:** fluida con `clamp()` para evitar títulos desbordados en móvil.

## Dials (antislop)
- **ENERGY:** 2 (equilibrado, editorial, sin saturación visual).
- **RHYTHM:** 3 (variado entre secciones: héroe asimétrico, franja de categorías, grilla de piezas, bloque de asesoría WhatsApp y sección FAQ).
- **MOTION:** 1 (transiciones sutiles en hover/foco y apertura de cajones; sin bucles ni pulsos infinitos).

## Reglas de composición
- Diseño **mobile-first** con navegación inferior o menú claro en móvil, sin desbordamiento horizontal y áreas táctiles mínimas de 44 x 44 px.
- Sin glassmorphism excesivo, sin degradados genéricos, sin tarjetas de estadísticas inventadas ni testimonios ficticios.
- Cada estado de datos (cargando, vacío, error) describe exactamente qué ocurre y cuál es la siguiente acción.
