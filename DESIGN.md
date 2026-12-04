---
name: VETA — Restaurantes Aliados (Caja Trujillo)
description: Identidad editorial fotográfica de Caja Trujillo para negocios gastronómicos — rojo de acción (#D91416), dorado (#F7B828) y neutros cálidos sobre fotografía real de salones trujillanos.
colors:
  brand-red: "#f81719"
  brand-red-cta: "#d91416"
  brand-red-pressed: "#b80f12"
  brand-red-deep: "#b80f12"
  brand-red-soft: "#fdeceb"
  brand-gold: "#f7b828"
  gold-soft: "#fef6e1"
  gold-deep: "#7a4d00"
  canvas: "#faf8f5"
  surface: "#ffffff"
  surface-warm: "#f3efe9"
  ink: "#1c1615"
  ink-2: "#3a302e"
  muted: "#574b48"
  line: "#dfd8d1"
  line-soft: "#efeae4"
  ok: "#0f6e56"
  ok-soft: "#ebf7f4"
  warn: "#9a3412"
  warn-soft: "#fff1eb"
typography:
  display:
    fontFamily: "Bricolage Grotesque, system-ui, -apple-system, sans-serif"
    fontSize: "4.125rem"
    fontWeight: 800
    lineHeight: 1.03
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Bricolage Grotesque, system-ui, -apple-system, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Bricolage Grotesque, system-ui, -apple-system, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.25
  body:
    fontFamily: "Work Sans, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Work Sans, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.3
rounded:
  sm: "10px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  pill: "9999px"
spacing:
  sm: "16px"
  md: "24px"
  lg: "48px"
  xl: "112px"
components:
  button-primary:
    backgroundColor: "{colors.brand-red-cta}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "16px 32px"
  button-primary-hover:
    backgroundColor: "{colors.brand-red-pressed}"
    textColor: "{colors.surface}"
  surface-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "24px"
---

## Overview

La superficie **Restaurantes Aliados** (`web-restaurant-partners`) combina fotografía documental real de restaurantes en Trujillo con la identidad rojo y dorado de **Caja Trujillo**. Separa claramente la experiencia de persuasión visual (`/`) del flujo de registro guiado (`/afiliacion`) para evitar saturación y fricción.

## Colors

- **Rojo de acción (`#D91416` / `#B80F12`):** botones primarios, controles interactivos y acentos sobre fondos claros (cumple WCAG AA ≥ 5.1:1 con blanco y ≥ 6.3:1 sobre `#FAF8F5`).
- **Dorado (`#F7B828`):** filete de cierre del hero, acentos de ahorro (70%) y detalles del isotipo.
- **Neutros cálidos (`#FAF8F5`, `#F3EFE9`, `#1C1615`, `#574B48`):** fondo de plaster cálido y tinta café oscura para hospitalidad gastronómica real.

## Typography

- **Display (`Bricolage Grotesque`, 700–800):** titulares amplios, `text-wrap: balance`, tracking `-0.025em`.
- **Cuerpo (`Work Sans`, 400–700):** legibilidad clara en pantallas móviles y escritorio; montos y teléfonos en `tabular-nums`.

## Layout

- Hero fotográfico a pantalla completa (`min-h-[86vh]`) con gradiente lateral cálido para lectura limpia a la izquierda y escena viva del restaurante a la derecha, sin tarjetas incrustadas sobre el titular.
- Secciones amplias (`py-20 sm:py-28`) alternando la calculadora interactiva del 70%, 3 historias fotográficas alternadas, diagrama animado de red separada, vitrina interactiva de rubros con enlaces preseleccionados a `/afiliacion?rubro=...`, línea de 3 pasos y preguntas frecuentes.
- Cabecera fija que pasa de transparente sobre el hero a blanca al hacer scroll, acompañada del botón flotante en la esquina inferior derecha (`FloatingCta`).

## Elevation & Depth

- Tarjetas de contenido planas con borde nítido de `1px` (`#DFD8D1`); sombra reservada exclusivamente para la tarjeta de resultado de la calculadora y el botón flotante de acción.

## Shapes

- Radios contenidos (`12px–20px`) para fotografías, tarjetas e inputs; `9999px` reservado para chips de distrito, controles de filtro y el botón flotante.

## Components

- **`SiteHeader.svelte`:** barra fija transparente sobre el hero que cambia a fondo blanco con sombra sutil al hacer scroll.
- **`SavingsCalculator.svelte`:** calculadora interactiva del apoyo del 70% mensual (y 70% de instalación inicial si aún no cuentan con internet).
- **`NetworkFlowVisual.svelte`:** diagrama interactivo con líneas SVG animadas mostrando `Tu operador actual → Nuevo módem aliado → Tu Red Privada (POS) / Caja Trujillo Gratis`.
- **`RubrosShowcase.svelte`:** 8 tarjetas con iconos `lucide-svelte` que abren `/afiliacion?rubro=...` con el rubro preseleccionado.
- **`PartnerApplicationForm.svelte` + `TrujilloMapPicker.svelte`:** registro visual en 3 pasos con mapa interactivo Leaflet de Trujillo y consentimiento Ley N° 29733 desmarcado por defecto.

## Do's and Don'ts

- **Sí:** mantener aire generoso entre secciones, fotografía real sin textos incrustados, iconos consistentes y veracidad operativa (Caja Trujillo no es telco; provee módem adicional y cubre el 70%).
- **No:** usar puntos decorativos antes de textos (`● Estado activo`), encerrar el hero en cajas apretadas, colocar kickers sobre los titulares ni inventar testimonios o métricas falsas.
