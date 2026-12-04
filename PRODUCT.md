# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Dueños y encargados de restaurantes, pollerías, cevicherías, juguerías, cafeterías y negocios gastronómicos en Trujillo y La Libertad (Perú):** personas naturales con negocio (RUC 10 o sin RUC) o empresas (RUC 20) que desean ofrecer Wi-Fi gratuito a sus clientes sin exponer su red privada ni su POS, ahorrando el 70% de su gasto de internet.
- **Evaluadores del reto Caja Trujillo:** equipo de Innovación y Datos de Caja Trujillo que evalúa la viabilidad comercial, legal y operativa del programa VETA.

## Product Purpose

La superficie **Restaurantes Aliados** (`web-restaurant-partners`) presenta la propuesta de valor del programa **VETA — Wi-Fi Aliado de Caja Trujillo** en una landing visual, fotográfica y dinámica (`/`), y convierte a dueños de negocios gastronómicos en postulantes mediante un flujo separado en `/afiliacion` que alimenta `POST /api/partner-applications`.

## Positioning

Caja Trujillo **no opera ni mantiene el servicio de internet** como telco: entrega un **nuevo módem/router gestionado** que se monta sobre el proveedor de internet actual del restaurante para ofrecer una red Wi-Fi separada y segura a los comensales (protegiendo la clave privada y el POS), mientras **Caja Trujillo apoya cubriendo el 70% del gasto mensual de internet**. Si el local aún no cuenta con internet, puede contratar el servicio con el operador de su elección y **Caja Trujillo cubre el 70% de la instalación inicial y el 70% del gasto mensual**.

## Operating Context

- **Entorno de uso:** Dueños de restaurantes navegando desde celular o laptop en su local.
- **Flujo de afiliación:** La landing (`/`) informa con fotografías reales, iconos, calculadora interactiva del 70% y diagrama de red separada; mantiene un botón de llamado a la acción en el hero y otro en la esquina al hacer scroll. Al pulsar el CTA se abre `/afiliacion`, un registro visual en 3 pasos con iconos por rubro y mapa interactivo de Trujillo.
- **Marco legal (Ley N° 29733 — Perú):** Consentimiento explícito desmarcado por defecto y enlace directo a la Política de Privacidad oficial de Caja Trujillo.

## Capabilities and Constraints

- **Stack existente en `web-restaurant-partners`:** Astro 5 + Svelte 5 + Tailwind CSS v4 (`lucide-svelte` + `leaflet`).
- **Contrato de API existente (`POST /api/partner-applications`):** Debe enviar `codigoSolicitud`, `nombreComercial`, `rubro`, `tipoDocumento`, `numeroDocumento`, `nombreTitular`, `distrito`, `direccion`, `aforoEstimado`, `tieneInternetPropio`, `telefono`, `correo`, `autorizaContactoComercial` y `fechaRegistro`.
- **Veracidad estricta:** No afirmar que Caja Trujillo opera o provee el internet; dejar claro el apoyo económico del 70% (mensualidad y, si aún no tienen internet, también el 70% de la instalación inicial) y la entrega del nuevo módem para red separada. No inventar testimonios falsos ni estadísticas fabricadas.

## Brand Commitments

- **Marca:** Caja Trujillo — Programa de Negocios Aliados **VETA**.
- **Activos confirmados:** Logotipo transparente en `web-restaurant-partners/public/assets/logo-caja-trujillo.png` y paleta institucional (`#D91416`, `#F81719`, `#B80F12`, `#F7B828`, `#FAF8F5`, `#1C1615`).

## Evidence on Hand

- **Propuesta confirmada por el equipo:** Nuevo módem gestionado sobre el proveedor actual del local; red separada que protege POS y clave privada; apoyo del **70% del gasto mensual de internet**; si el local no tiene internet aún, puede contratarlo y Caja Trujillo cubre **70% de la instalación inicial y 70% mensual**; cartel brandeado para el salón; cumplimiento Ley N° 29733.
- **Política de privacidad oficial:** `https://zonasegura.cajatrujillo.com.pe/atencionalcliente_politicadatospersonales.html`.

## Product Principles

1. **Propuesta visual y con aire:** Fotografía editorial real, iconos claros y secciones amplias; cero saturación de texto ni widgets genéricos tipo AI slop.
2. **Transparencia operativa:** Explicar con claridad que el restaurante mantiene su operador de internet y recibe un módem adicional + apoyo del 70%.
3. **Interactividad útil:** Calculadora real del ahorro del 70%, diagrama claro de red separada y selección de rubro que prellena `/afiliacion`.
4. **Separación de persuasión y registro:** La landing convence sin abrumar; el registro vive enfocado en `/afiliacion` con mapa interactivo de Trujillo.

## Accessibility & Inclusion

- Cumplimiento WCAG AA (`≥4.5:1` texto normal y placeholders, `≥3:1` texto grande y controles), navegación por teclado y respeto a `prefers-reduced-motion`.
