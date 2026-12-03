# Plan Técnico: Actualización de Información Empresarial y Carga de Fichas RUC

## 1. Objetivo
Alinear toda la información legal y corporativa del sitio web **BioNativa LAB** (`bionativalab.com`) con las **Fichas RUC oficiales (SUNAT)** de las dos empresas operadoras/aliadas con las que trabaja la marca (**ECOPRIDE PERU S.R.L.** y **PRIDE OF PERU S.R.L.**), corregir inconsistencias actuales y publicar ambos documentos PDF en el sitio.

---

## 2. Hallazgos y Discrepancias Detectadas en el Sitio Actual
Al auditar el código fuente actual, se detectaron los siguientes datos que no coinciden con las Fichas RUC oficiales:
1. **RUC incorrecto en el sitio:** En los footers de las 16 páginas HTML y en `reclamaciones.html` figura el RUC **`20609384721`**, el cual no corresponde a ninguna de las dos empresas.
2. **Razón Social con variante:** En `nosotros.html`, `reclamaciones.html`, `js/cart.js` y los footers figura `Ecopride del Perú S.R.L.` / `ECOPRIDE DEL PERÚ S.R.L.`. En la Ficha RUC oficial figura exactamente como **`ECOPRIDE PERU S.R.L.`** (sin "DEL").
3. **Ausencia de datos de PRIDE OF PERU S.R.L. en secciones legales:** Solo se menciona brevemente en la narrativa de `nosotros.html`, sin su RUC (`20602197612`), domicilio fiscal en San Isidro (Lima) ni sus establecimientos anexos operativos en Cusco (`CORI` y `CORI MIEL`).
4. **Falta de acceso a las Fichas RUC:** No existen archivos PDF de respaldo legal cargados en `docs/`.

---

## 3. Datos Oficiales Verificados (Fuente: Fichas RUC SUNAT)

### Empresa 1: ECOPRIDE PERU S.R.L.
- **RUC:** `20604651698`
- **Razón Social:** `ECOPRIDE PERU S.R.L.`
- **Tipo de Contribuyente:** Sociedad Comercial de Responsabilidad Limitada (`28-SOC.COM.RESPONS. LTDA`)
- **Estado / Condición:** `ACTIVO` / `HABIDO`
- **Nombre Comercial:** `BIONATIVALA-APUING-CORIORGANIC`
- **Partida Registral:** `11222080` (Inscripción RR.PP.: `22/02/2019`)
- **Domicilio Fiscal:** `AV. BENJAMIN HERMOZA MZ. N LOTE 3, C.P. QUEBRADA, YANATILE, CALCA, CUSCO`
- **Gerente General:** `DE LA FLOR PARHUAYO JORGE LUIS`
- **Actividad Económica Principal:** `4649 - VENTA AL POR MAYOR DE OTROS ENSERES DOMÉSTICOS`
- **Teléfono / Correo registrados:** `+51 981 278 458` / `ecoprideperusrl@gmail.com`

### Empresa 2: PRIDE OF PERU S.R.L.
- **RUC:** `20602197612`
- **Razón Social:** `PRIDE OF PERU S.R.L.`
- **Tipo de Contribuyente:** Sociedad Comercial de Responsabilidad Limitada (`28-SOC.COM.RESPONS. LTDA`)
- **Estado / Condición:** `ACTIVO` / `HABIDO`
- **Nombre Comercial:** `BIONATIVALA-APUING-CORIORGANIC`
- **Partida Registral:** `13886349` (Inscripción RR.PP.: `30/05/2017`)
- **Domicilio Fiscal:** `AV. REPUBLICA DE COLOMBIA NRO. 791 INT. 602, SAN ISIDRO, LIMA, LIMA`
- **Gerente General:** `DE LA FLOR PARHUAYO JORGE LUIS`
- **Establecimientos Anexos:**
  - `0003` — Depósito **CORI**: `URB. CORIPATA SUR AV. MZ. B LOTE 10B, SANTIAGO, CUSCO`
  - `0004` — Sede Productiva **CORI MIEL**: `AV. PATAPATA / CA. LOS JARDINES MZ. S/N, CALCA, CUSCO`
- **Teléfono / Correo registrados:** `+51 981 278 458` / `ecoprideperusrl@gmail.com`

---

## 4. Arquitectura de Cambios Propuesta

### A. Carga de Archivos PDF (Fichas RUC)
Crear la carpeta `docs/ruc/` (siguiendo la misma convención de `docs/coa/`) y copiar ambos PDFs con nombres limpios y descriptivos:
- `docs/ruc/ficha-ruc-ecopride-peru-20604651698.pdf`
- `docs/ruc/ficha-ruc-pride-of-peru-20602197612.pdf`

*(Ambos serán desplegados automáticamente al no estar excluidos en `.assetsignore` ni `.gitignore`).*

### B. Actualización de Páginas y Módulos
1. **`nosotros.html` (Sección "Información Legal y Empresas Operadoras"):**
   - Agregar una nueva sección estructurada `#informacion-legal` con dos tarjetas comparativas/informativas (estilo orgánico `#FAF6F0` / `#1E3B2B`):
     - Tarjeta **ECOPRIDE PERU S.R.L.** (`RUC 20604651698`, Partida `11222080`, Domicilio Fiscal en Yanatile, Calca, Cusco, Gerencia General, estado Activo/Habido) + botón **"Ver Ficha RUC (PDF)"**.
     - Tarjeta **PRIDE OF PERU S.R.L.** (`RUC 20602197612`, Partida `13886349`, Domicilio Fiscal en San Isidro, Lima, Establecimientos Anexos `CORI` y `CORI MIEL` en Cusco, Gerencia General, estado Activo/Habido) + botón **"Ver Ficha RUC (PDF)"**.
   - Actualizar el bloque JSON-LD `Organization` (`legalName: "ECOPRIDE PERU S.R.L."`, `taxID: "20604651698"`).
   - Ajustar en el texto narrativo las menciones a `ECOPRIDE PERU S.R.L.` y `PRIDE OF PERU S.R.L.` para mantener coherencia.

2. **`reclamaciones.html` (Identificación del Proveedor):**
   - Corregir razón social a `ECOPRIDE PERU S.R.L.` y RUC a `20604651698`.
   - Indicar domicilio fiscal (`Av. Benjamín Hermoza Mz. N Lote 3, Yanatile, Calca, Cusco`) y añadir la referencia a la empresa operadora aliada `PRIDE OF PERU S.R.L.` (`RUC 20602197612`, `Av. República de Colombia 791 Int. 602, San Isidro, Lima`) con enlaces directos a ambas Fichas RUC.

3. **`contacto.html` y `terminos-y-privacidad.html`:**
   - En `contacto.html`: Añadir un bloque de **Información Corporativa y Sedes Registradas** con los RUC, domicilios fiscales/anexos en Lima y Cusco, y enlaces a las Fichas RUC.
   - En `terminos-y-privacidad.html`: Añadir una sección inicial o pie legal indicando las razones sociales, RUC y domicilios responsables del tratamiento de datos (Ley N° 29733) y enlaces a las Fichas RUC.

4. **`js/cart.js` y Footers globales (16 archivos HTML):**
   - Actualizar `window.BIONATIVA_CONFIG.companyName` en `js/cart.js` a `"ECOPRIDE PERU S.R.L."`.
   - Reemplazar en los 16 archivos HTML:
     `ECOPRIDE DEL PERÚ S.R.L. RUC: 20609384721` → `ECOPRIDE PERU S.R.L. (RUC: 20604651698) • PRIDE OF PERU S.R.L. (RUC: 20602197612)` (o enlace directo a `nosotros#informacion-legal`).

---

## 5. Verificación Posterior
- Verificar que todos los enlaces a `docs/ruc/*.pdf` resuelvan correctamente.
- Verificar diseño responsivo (móvil/escritorio) y compatibilidad con `AGENTS.md` (estructura de etiquetas, clases e identificadores).
- Confirmar que no quede ninguna referencia al RUC antiguo `20609384721`.
