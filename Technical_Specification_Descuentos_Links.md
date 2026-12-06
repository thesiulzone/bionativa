# Especificación Técnica: Diagnóstico de Límite de Cupón y Descuentos Exclusivos para Links

> **Documento:** `Technical_Specification_Descuentos_Links.md`  
> **Fecha:** 6 de Diciembre de 2026  
> **Estado:** Pendiente de Aprobación del Usuario

---

## 1. Diagnóstico: ¿Por qué aparece el error de límite máximo de usos?

Al revisar el motor de promociones y el backend de pagos, el mensaje de límite máximo se produce por dos mecanismos existentes:

1. **Límite de usos del cupón (`js/promotions-engine.js`, líneas 292–294):**
   - La función `validateCoupon()` compara `coupon.usedCount >= coupon.maxUses`.
   - Si en `admin-promociones.html` (o en Cloudflare KV) el cupón tiene `usedCount` igual o mayor a `maxUses` (por ejemplo, tras pruebas anteriores o por un límite bajo configurado), el simulador de **Links WhatsApp** y el carrito muestran: `"Este cupón ha alcanzado el límite máximo de usos."`.
   - Además, el modal de cupones en `admin-promociones.html` actualmente solo soporta descuentos de tipo `percent` (`%`) y `fixed_amount` (`S/`), por lo que no existe un tipo nativo de cupón para **envío gratis**.
2. **Control anti-abuso en Mercado Pago (`functions/api/create-preference.js`, líneas 27 y 47–53):**
   - Al intentar pagar con tarjeta usando un cupón, el servidor limita a `MAX_IP_COUPON_ATTEMPTS = 2` intentos por IP en 24 horas (y 1 uso por DNI/RUC o correo en 30 días), devolviendo `"Se alcanzó el límite de uso del cupón ... desde tu conexión actual."`.

---

## 2. Arquitectura Propuesta: Descuentos Exclusivos para Enlaces (Links)

Los nuevos beneficios solo estarán disponibles cuando se genere un enlace desde **Centro de Promociones → Links WhatsApp** (`admin-promociones.html`). No aparecerán como cupones públicos en la tienda.

### 2.1 Nuevas opciones en `admin-promociones.html` (Pestaña `Links WhatsApp`)
En la sección **"2. Código Promocional y Comportamiento"**, se añadirán dos casillas independientes (que pueden activarse solas o combinadas):
- **Envío gratis por compras mayores a S/ 200** (`wa-link-freeship-200`)
- **Descuento global del 5%** (`wa-link-global-5`)

Al marcar una o ambas:
- Se añaden los parámetros en la URL generada (ej. `tienda.html?items=...&link_freeship_200=1&link_global_5=1`).
- El **Resumen y Enlace Listo** mostrará el cálculo exacto del 5% global y si el pedido ya califica para envío gratis (`> S/ 200`), reflejándolo también en el mensaje sugerido de WhatsApp.

### 2.2 Lógica en el Carrito (`js/cart.js`)
- `processUrlPreload()` leerá `link_freeship_200` y `link_global_5` al abrir el enlace y los guardará en el estado del carrito (`localStorage`, limpiándose si se vacía el carrito o si se carga un enlace en modo reemplazo sin esos parámetros).
- **Descuento global del 5%:** Se aplicará sobre el subtotal del carrito y se mostrará como una línea dedicada en el drawer del carrito, en el modal de checkout y en el mensaje de WhatsApp/transferencia.
- **Envío gratis (> S/ 200):** En `getShippingCost()`, si `freeShippingOver200` está activo y el subtotal final de productos es `> 200.00`, el costo de envío pasa a `S/ 0.00` (tanto para Lima como para Provincia). Si el cliente quita productos y baja de `S/ 200.00`, se restaura la tarifa normal automáticamente.
- Ambos beneficios de enlace podrán aplicarse juntos cuando tú envíes el link con ambas opciones marcadas.

### 2.3 Validación en Servidor (`functions/_shared/checkout.js` y `functions/api/create-preference.js`)
- El checkout enviará `linkBenefits: { freeShippingOver200: boolean, globalDiscount5: boolean }`.
- El servidor validará estrictamente:
  - Si `globalDiscount5 === true`, aplicará exactamente un `5%` de descuento global (nunca un porcentaje arbitrario enviado por el cliente).
  - Si `freeShippingOver200 === true` y el subtotal calculado es `> 200.00`, fijará el costo de envío en `0`.
- Así se garantiza que el monto cobrado en Mercado Pago y enviado al ERP coincida exactamente con lo mostrado al cliente.

---

## 3. Archivos a Modificar
1. `admin-promociones.html` — Checkboxes, vista previa de precios, generación de URL y mensaje de WhatsApp.
2. `js/cart.js` — Lectura de parámetros de enlace, persistencia en carrito, cálculo de envío gratis `> S/ 200` y descuento global `5%`, y envío de `linkBenefits` al backend.
3. `functions/_shared/checkout.js` y `functions/api/create-preference.js` — Validación y cálculo seguro en servidor para Mercado Pago y ERP.
