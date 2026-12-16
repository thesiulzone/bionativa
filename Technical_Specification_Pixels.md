# Plan Técnico: Configuración de Píxeles (TikTok Ads y Meta Ads)

## 1. Objetivo
Implementar el seguimiento de **TikTok Pixel** (ID: `DCFGH4BC77U4IHGH9EL0`) y dejar lista la estructura para **Meta Pixel (Facebook Ads)** en todo el sitio web de **BIONATIVA**, evitando duplicar código en cada archivo HTML y soportando eventos de comercio electrónico.

## 2. Arquitectura Propuesta
En lugar de pegar manualmente los scripts completos en más de 15 archivos HTML, se centralizará la lógica en un único módulo:

- **`js/tracking-pixels.js`**:
  - Configuración centralizada:
    - `TIKTOK_PIXEL_ID`: `'DCFGH4BC77U4IHGH9EL0'`
    - `META_PIXEL_ID`: `''` *(pendiente de confirmar por el usuario; si está vacío, no se inicializa Meta Pixel hasta que se agregue el ID)*.
  - Carga asíncrona del SDK oficial de TikTok (`ttq`) y Meta (`fbq`).
  - Disparo automático de `PageView` en cada carga de página.
  - Funciones helper globales (`window.bionativaTrack`) para disparar eventos estándar de e-commerce en ambas plataformas de forma uniforme:
    - `viewContent(product)` -> `ViewContent`
    - `addToCart(product, quantity)` -> `AddToCart`
    - `initiateCheckout(cartItems, total)` -> `InitiateCheckout`
    - `purchase(orderData)` -> `CompletePayment` (TikTok) / `Purchase` (Meta)

## 3. Archivos a Modificar
1. **Todas las páginas HTML públicas** (`index.html`, `tienda.html`, `producto.html`, `nosotros.html`, `blog.html`, `contacto.html`, `envios-y-cobertura.html`, `pago-resultado.html`, `reclamaciones.html`, `terminos-y-privacidad.html`, artículos del blog y landings `*-peru.html`):
   - Incluir `<script src="/js/tracking-pixels.js"></script>` en el `<head>`.
2. **Eventos de E-commerce**:
   - `producto.html`: Disparar `viewContent` al cargar el producto.
   - Botones de añadir al carrito (en `tienda.html`, `producto.html`, `index.html`): Disparar `addToCart`.
   - Flujo de checkout / WhatsApp o pasarela: Disparar `initiateCheckout`.
   - `pago-resultado.html`: Disparar `purchase` cuando el pago sea exitoso.

## 4. Verificación
- Comprobar en consola del navegador y con las extensiones **TikTok Pixel Helper** / **Meta Pixel Helper** que `PageView` y los eventos de e-commerce se envían sin errores ni duplicados.
