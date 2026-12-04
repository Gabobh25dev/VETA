# AGENTS.md — Proyecto VETA (Caja Trujillo)

Este documento define el contexto, la estrategia validada, las restricciones legales y el alcance funcional del proyecto **VETA** para el reto de **Caja Trujillo** (*Eje 2: Encontrar oportunidades donde otros no ven clientes*).

---

## 1. Problema Central (Validado con Caja Trujillo)

- **Dolor principal:** Encontrar una estrategia **formal y legal** para captar clientes **informales** (personas con negocio, RUC 10 o sin RUC, invisibles en SUNAT y Google Maps) sin depender únicamente de referidos.
- **Contexto interno de Caja Trujillo (Entrevista con Wilson — Director de Datos):**
  - Caja Trujillo **ya tiene** el DNI, el historial crediticio/deuda en el sistema financiero (SBS/RCC) y la segmentación de riesgo (`AAA`, `AA`, `A`, `B`, `C`) de las personas.
  - **Lo que NO tiene** es el **consentimiento explícito y previo para fines adicionales** ni la ubicación física de los negocios informales.
  - Tras el endurecimiento normativo en Perú (responsabilidad penal por uso de datos sin consentimiento), proveedores externos como Experian cortaron la venta de prospectos.
  - **Meta comercial:** Mejorar la efectividad de prospección (~5% actual en nuevos/cancelados) y ayudar a los asesores de negocio a pasar de **~22 a 25–26 desembolsos/mes**, priorizando **margen** (volumen de crédito × probabilidad de buen pago).
- **El "Golazo" (Validado con Asesoría Legal):**
  - Capturar **Nombre + DNI con consentimiento explícito para fines adicionales**. Con eso, Inteligencia de Negocios de Caja Trujillo puede cruzar legalmente la información con su base interna/RCC y entregar prospectos calificados a los asesores.

---

## 2. Estrategia de Negocio (2 Frentes Enfocados)

La estrategia se basa en **Wi-Fi gratuito patrocinado por Caja Trujillo** como canal físico-digital de captación con consentimiento, enfocado únicamente en **Mercados** y **Restaurantes**:

### Frente 1: Mercados de Abastos (Alta densidad + Recurrencia)
- **Público objetivo:** Vendedores y trabajadores informales que permanecen **8 a 10 horas diarias** en el mismo mercado (ej. La Hermelinda, Mayorista, Unión).
- **Mecánica:** La conexión gratuita es por tiempo limitado (ej. 2 horas) mediante formulario. Si el trabajador no se registra en la app, genera **impacto publicitario constante** cada vez que se reconecta; para evitar reconectarse cada 2 horas y tener **acceso ilimitado**, se registra en la **aplicación oficial de Caja Trujillo**.
- **Operación:** Infraestructura gestionada mediante un **partner telco** (ej. Claro, proveedor actual de Caja Trujillo) para que Caja Trujillo no opere como telco (evitando regulación MTC/OSIPTEL, reclamos ante Indecopi y carga de mantenimiento).

### Frente 2: Restaurantes / Negocios Aliados (Modelo tipo Zoox/Purple + Afiliación tipo Rappi)
- **Mecánica:** Los dueños de restaurantes, pollerías o juguerías se postulan voluntariamente mediante una web de afiliación B2B.
- **Despliegue de bajo costo:** Se instala un equipo/portal cautivo gestionado montado **sobre el internet que el restaurante contrata y paga** (creando una red separada y segura para clientes que no expone la clave privada ni afecta su POS). Si el negocio no tiene internet, se afilia mediante una alianza con Claro (por conversar).
- **Subvención:** Caja Trujillo paga el **70 %** del internet del restaurante desde el primer mes. El portal en la nube lo asume Caja Trujillo y queda fuera del cálculo de ROI del proyecto. Tampoco se cuentan la integración con RENIEC y el portal cautivo, el panel (alojado en Caja Trujillo) ni la revisión legal, porque los pone la Caja; el montaje del programa queda en S/ 1,500 (solo marketing: marca y lanzamiento). El gasto fijo del programa es de S/ 500 al mes (repuestos, reposición y movilidad); el técnico de soporte lo pondría Claro como partner (por confirmar).
- **Cuenta y app:** El negocio abre una cuenta en Caja Trujillo, descarga la app y ahí recibe la subvención (condición por validar con el área legal).
- **Beneficio en ahorro:** Tras 6 meses de convenio y si es rentable, acceso a un plazo fijo preferencial (tasa por definir). **No** ofrecer mejores tasas de crédito.
- **Propuesta de valor para el restaurante:** Ofrece Wi-Fi gratis seguro para sus clientes + cartel brandeado + beneficio/subsidio parcial de Caja Trujillo.
- **Doble ganancia para Caja Trujillo:** Se capta al **dueño del restaurante** como negocio aliado/prospecto y se captan los **datos con consentimiento de los clientes** que se conectan.

### Equipos de referencia (opción B, sin cotización formal)
- **Restaurante (aprox. S/ 374):** un router MikroTik hAP lite con portal cautivo, sin UPS.
- **Zona de mercado (aprox. S/ 3,724):** router MikroTik hEX con portal, switch básico y 6 antenas TP-Link EAP110-Outdoor, sin UPS.
- Falta probarlos (portal, separación del POS, cobertura, saturación) y confirmar la homologación MTC.

### Expansión
**Fase inicial:** 50 restaurantes y 3 zonas de mercado; la proyección sube a 70 y 90 restaurantes en los años 2 y 3.

**Embudo base por restaurante (supuestos sin medir):** 100 clientes al día, 5 días por semana, 4 semanas (2,000 visitas, 500 personas distintas); 20 % usa el wifi y 20 % de ellos se registra con consentimiento = 20 registros nuevos al mes.

Se empieza con mercados y restaurantes; otros rubros se evalúan solo cuando el modelo esté comprobado. Los números (cantidad de negocios, proyección) y el benchmark de Brasil, México y Colombia son clave para el jurado.

### Zonas / Enfoques Descartados (No proponer)
- **Hospitales:** Descartados por riesgo ético y reputacional.
- **Universidades:** Descartadas porque los estudiantes usan el Wi-Fi interno del campus.
- **Couriers (ej. Shalom):** Descartados por falta de incentivo real para el partner.
- **Bodegas / Ferreterías de paso rápido:** Descartadas para captación de clientes (permanencia de pocos minutos).

---

## 3. Marco Legal y Compliance (Ley N° 29733 — Perú)

### Relación Empresa → Usuario (B2C — Portal Cautivo Wi-Fi)
El consentimiento para **fines adicionales** (prospección comercial y evaluación crediticia) debe ser **libre, previo, expreso, informado e inequívoco**:
- El checkbox de consentimiento debe estar **desmarcado por defecto** (jamás pre-marcado).
- Debe cumplir explícitamente los **4 principios legales**:
  1. **Finalidad:** Declarar claramente para qué se usará el DNI (consulta crediticia/SBS y evaluación de ofertas comerciales de Caja Trujillo).
  2. **Proporcionalidad:** Limitar la recolección al uso del servicio en el punto de acceso (sin rastreo fuera de la zona ni datos innecesarios).
  3. **Deber de Información:** Mostrar acceso claro a la Política de Privacidad actualizada de Caja Trujillo.
  4. **Derecho de Cancelación / Revocatoria:** Ofrecer un mecanismo visible para revocar el consentimiento en cualquier momento.
- **Riesgos del reto:** Evitar criterios discriminatorios o inferencias sensibles automáticas. Las señales captadas indican oportunidad comercial, no elegibilidad ni aprobación crediticia automática.

### Ubicación y banco de datos
- La **ubicación es dato personal** (D.S. N° 016-2024-JUS): declararla en el consentimiento, tomarla solo del punto de acceso y mostrar mapas de calor agregados, sin rastrear personas.
- El banco de datos de prospectos debe **ampliar su alcance** ante la Autoridad Nacional de Protección de Datos Personales, indicando en qué país y servicio se almacena.
- Caja Trujillo debería ser la titular de los datos; si un tercero los capta, el consentimiento debe cubrir la transferencia.
- El bucket público de R2 es solo para imágenes y marca; **nunca** datos de usuarios.

### Relación Empresa → Negocio (B2B — Asociación de Restaurantes)
- La Ley 29733 protege a personas naturales, por lo que la relación empresa–empresa tiene menor fricción.
- Para cubrir restaurantes que operan como persona natural con negocio (RUC 10), el formulario B2B incluye un check estándar de autorización de contacto comercial al enviar la solicitud voluntaria.

---

## 4. Stack Tecnológico y Alcance Funcional (3 Páginas)

### Stack del Prototipo Funcional
- **Frontend:** Astro
- **Backend:** NestJS
- **Base de datos:** PostgreSQL
- **Almacenamiento (archivos/media):** Cloudflare R2 (URL pública del bucket: `https://caja-cdn.eddux.dev`)
- **Infraestructura de internet / router físico:** Hay equipos de referencia (sección 2), pero su instalación no es parte del alcance inmediato del prototipo.

### Página 1: Registro / Logueo de Usuario (Portal Cautivo Wi-Fi)
- Experiencia pensada para conectarse directamente a la red `"Caja Trujillo Gratis"`.
- **Sin selector de ubicación para el usuario:** El usuario no elige en qué ciudad, mercado o local está; simplemente se conecta a la red (la ubicación proviene automáticamente del punto de acceso/router).
- **Conexión gratis (tiempo limitado, ej. 2 horas):** Se habilita completando un **formulario** con datos básicos (**Nombre, DNI y Fecha de nacimiento**) + **consentimiento explícito** para fines adicionales (desmarcado por defecto) + acceso a Política de Privacidad y opción de cancelación/revocatoria. Muestra publicidad/branding de Caja Trujillo.
- **Verificación de identidad real (RENIEC):** La validación del usuario se realiza contrastando **DNI + Fecha de nacimiento** (Caja Trujillo sí cuenta con acceso a la **API de RENIEC** para validar que se trata de un usuario real y evitar suplantación).
- **Acceso ilimitado:** No se obtiene mediante un segundo registro en el portal web, sino **registrándose en la aplicación oficial de Caja Trujillo** (el portal invita/redirige a la app para evitar reconectarse cada 2 horas).

### Página 2: Asociación de Restaurantes (Formulario B2B tipo Rappi)
- Página orientada a dueños de restaurantes/negocios que desean asociarse para ofrecer Wi-Fi gratis de Caja Trujillo a sus clientes.
- Presenta los beneficios para el negocio (Wi-Fi separado y seguro sobre su internet actual, visibilidad/cartel, beneficio comercial).
- Formulario de solicitud con datos del negocio (nombre comercial, RUC/DNI del titular, distrito, dirección, aforo estimado, si cuenta con internet propio, contacto) + autorización de contacto comercial.
- Las solicitudes enviadas alimentan la cola de negocios aliados en la Página 3.

### Página 3: Panel de Analítica de Caja Trujillo (2 Secciones)
1. **Sección 1 — Monitoreo y Captación en Vivo:**
   - Visualización de en qué zonas (mercados y restaurantes) se están captando más usuarios.
   - Métricas de usuarios activos, usuarios recurrentes (jornadas largas en mercados), registros con consentimiento para fines adicionales y estado de negocios aliados/postulados.
   - Listado de prospectos captados con consentimiento listos para cruce con Inteligencia de Negocios y derivación a asesores.
2. **Sección 2 — Explorador de Datasets (Mercados y Restaurantes):**
   - Vista para explorar los datos de mercados (CENAMA) y restaurantes/zonas para evaluar oportunidades y decidir dónde desplegar nuevos routers.

---

## 5. Fuentes de Datos Verificadas

| Fuente | Estado | URL / Acceso | Uso |
| :--- | :---: | :--- | :--- |
| **CENAMA (INEI / PRODUCE)** | Descargado localmente (`data/dat_cenamav3.csv` y `data/Diccionario_CENAMA.csv`) | Ficha: https://www.datosabiertos.gob.pe/dataset/censo-nacional-de-mercado-de-abastos-cenama-2016-ministerio-de-la-producci%C3%B3n-produce <br> CSV: https://www.datosabiertos.gob.pe/sites/default/files/dat_cenamav3.csv | Mercados de abastos del Perú (2,612 mercados en total; **99 mercados y 13,343 puestos activos** en la provincia de Trujillo). |
| **INEI — SIGE** | Parcial (visor web sin CSV) | https://sige.inei.gob.pe/sige/ | Referencia de concentración comercial por distritos de Trujillo. |
| **Datos internos Caja Trujillo** | Sintéticos para demo | — | Cartera actual, agencias, historial RCC/riesgo (`AAA`–`C`) para cruce tras consentimiento. |

---

## 6. Benchmarking Internacional (Referencia para Pitch)

- **Qué NO repetir (Fracasos):**
  - **Google Station (2015–2020):** Cerró por intentar monetizar solo con impresiones publicitarias de bajo margen y por altos costos operativos/burocráticos.
  - **Meta / Facebook Express Wi-Fi (2016–2022):** Cerró porque operar infraestructura telco no era su core y mantener calidad con cientos de micro-socios locales fue insostenible.
- **Qué SÍ funciona (Éxitos en LATAM y emergentes):**
  - **Zoox Smart Data / Purple WiFi (Brasil, México, Colombia):** Rentables porque capturan *first-party data* con consentimiento (cumpliendo LGPD) sobre redes existentes de restaurantes/comercios para vender un producto principal de alto margen (en Caja Trujillo, el margen de los créditos colocados cubre el costo del hotspot).
  - **Think WiFi / SitWifi:** Sobrevivieron enfocándose en zonas populares de alta densidad patrocinadas por marcas que buscan leads calificados.

---

## 7. Documentos de Referencia en el Repositorio

- `docs/desafio.txt` — Bases oficiales del reto.
- `docs/mentorias/experto - caja trujillo.txt` — Entrevista con Wilson (Director de Datos de Caja Trujillo).
- `docs/mentorias/asesor - cajaton.txt` — Sesión de mentoría inicial.
- `docs/idea-formalizada.txt` — Formalización del flujo de portal cautivo y app.
- `docs/mentorias/asesor-casi-legal.txt` — Revisión preliminar de riesgos operativos y legales.
- `docs/mentorias/asesoria-abogado.txt` — Asesoría legal formal (consentimiento con fines adicionales, 4 principios, partner telco, ROI y benchmarking).
