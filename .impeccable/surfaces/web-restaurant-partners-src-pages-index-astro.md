---
version: 1
slug: "web-restaurant-partners-src-pages-index-astro"
primary_target: "web-restaurant-partners/src/pages/index.astro"
related_targets: ["web-restaurant-partners/src/pages/afiliacion.astro"]
---

# Surface Brief — Restaurantes Aliados (`web-restaurant-partners`)

- **Scope:** `web-restaurant-partners/src/pages/index.astro` (landing fotográfica y visual de persuasión B2B) y `web-restaurant-partners/src/pages/afiliacion.astro` (flujo dedicado de afiliación en 3 pasos con mapa interactivo de Trujillo).
- **Visitor mode:** Persuade
- **Audience & job:** Dueños y encargados de restaurantes, pollerías, cevicherías, juguerías y cafeterías en Trujillo que evalúan aliarse al programa VETA de Caja Trujillo para ofrecer Wi-Fi gratis en una red separada bajo su proveedor actual y ahorrar el 70% de su gasto de internet (incluyendo 70% de instalación inicial si aún no tienen internet).
- **Primary action:** Pulsar "Afiliar mi restaurante" (hero, barra fija al hacer scroll y botón flotante en la esquina) o seleccionar un rubro para abrir `/afiliacion?rubro=...` y enviar `POST /api/partner-applications`.
- **Constraints:** Caja Trujillo no opera ni mantiene el servicio de internet; provee un nuevo módem con red separada + apoyo del 70%. Cero puntos decorativos tipo AI slop (`●`), cero tarjetas encerradas dentro del hero, cero kickers sobre encabezados, fotografía real de salones peruanos, consentimiento Ley N° 29733 desmarcado por defecto.

## Direction contract

- **THESIS:** Landing fotográfica, espaciosa y comercial de nivel flagship para emprendedores gastronómicos trujillanos: abre con fotografía real de pollería en Trujillo y el ahorro del 70%, rechaza las cajas apretadas sobre el hero y los badges con puntos decorativos.
- **OWN-WORLD:** Hero fotográfico a sangre con velo cálido oscuro, filete dorado `#F7B828`, botones y acentos en rojo Caja Trujillo `#D91416`, fondo plaster cálido `#FAF8F5`, tinta café `#1C1615`, tipografía `Bricolage Grotesque` + `Work Sans`, iconografía consistente `lucide-svelte` y 4 fotografías documentales de restaurantes peruanos.
- **STORY:** El dueño entiende al instante el apoyo del 70% y la red separada sobre su operador actual, calcula su ahorro real con el deslizador interactivo (con o sin internet previo), recorre 3 escenas fotográficas reales (POS protegido, comensales en cevichería, respaldo sin internet previo), visualiza la topología animada del módem adicional y entra a `/afiliacion` haciendo clic en el CTA o directamente en su rubro.
- **FIRST VIEWPORT:** Cabecera fija transparente con logotipo transparente de Caja Trujillo y CTA blanco; hero fotográfico a pantalla completa (`min-h-[86vh]`) con titular display de alto impacto, una sola frase operativa clara y CTA primario rojo `#D91416` + enlace "Calcular mi ahorro", sin cajas ni puntos decorativos sobre el titular.
- **FORM:** Sello de Alianza Trujillana refinado a formato editorial fotográfico (`seed:1e888c5417de1edc`, actualizado por dirección explícita del usuario).
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
