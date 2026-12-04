# Plan de Mejoras Pendientes — Proyecto VETA (Caja Trujillo)

Documento de planificación derivado de las asesorías de **Negocios** (`docs/asesoria-negocios.txt`) y **Sugerencias / Compliance** (`docs/asesoria-sugerencias.txt`).  
**Estado:** Pendiente de implementación (solo especificación; no modifica las webs todavía).

---

## 1. Panel de Analítica y Mapa (`caja-panel.eddux.dev` + Backend)

### 1.1. Capa de Agencias Oficiales de Caja Trujillo + Política de Cobertura (≤ 2 horas)
- **Fuente ya disponible en CDN:** `https://caja-cdn.eddux.dev/points/peru-agencias-cajatrujillo.geojson` (**111 agencias oficiales** en 21 departamentos).
- **Regla de negocio a reflejar en el mapa:**
  - Por política interna de recuperación y cobranza presencial, cada agencia de Caja Trujillo **no atiende** unidades de negocio ubicadas a más de **2 horas de trayecto** (terrestre o **fluvial**, especialmente relevante en zonas de selva como Loreto, Ucayali, Amazonas, San Martín y Madre de Dios).
- **Qué implementar:**
  1. Mostrar las **111 agencias** como capa activable en el mapa de exploración con su nombre, dirección y teléfono.
  2. Visualizar el **área/radio estimado de atención de 2 horas** alrededor de cada agencia (diferenciando factor de velocidad/radio estimado para zonas **terrestres** vs. zonas **fluviales**).
  3. Al seleccionar un mercado, restaurante o hotspot, mostrar automáticamente:
     - **Agencia de Caja Trujillo asignada** (la más cercana).
     - **Estado de cobertura:** `Dentro de política (≤ 2h)` o `Fuera de política (> 2h — no atendible)`.
  4. Filtro rápido en el panel: *"Mostrar solo zonas dentro de cobertura (≤ 2h)"*.

### 1.2. Función de Contraste: Resta de Densidad (`Negocios − Clientes Existentes = Oportunidad Neta`)
- **Contexto validado:** Caja Trujillo almacena en SQL la latitud/longitud tanto del domicilio como de la **unidad de negocio** de sus clientes actuales.
- **Qué implementar:**
  1. **Tabla/dataset sintético de clientes actuales de Caja Trujillo** (en PostgreSQL / backend) con coordenadas de su unidad de negocio y agencia asignada, replicando la estructura SQL real de Caja Trujillo.
  2. **Modo de mapa "Brecha / Oportunidad Neta":**
     - Toma la densidad de negocios existentes (Mercados CENAMA + Restaurantes OSM).
     - **Resta** la concentración de clientes actuales de Caja Trujillo en cada zona/distrito.
     - Cruza el resultado con la restricción de **≤ 2 horas desde una agencia**.
     - Resalta en el mapa de calor únicamente las **zonas de alta actividad comercial con baja o nula penetración actual de Caja Trujillo** (donde están los verdaderos *clientes nuevos*).
  3. Toggle en el mapa para alternar entre:
     - `Densidad total de negocios`
     - `Clientes actuales Caja Trujillo (simulado)`
     - `Oportunidad Neta (Negocios − Clientes existentes)`

---

## 2. Web de Asociación de Restaurantes (`web-restaurant-partners` / `caja.eddux.dev`)

### 2.1. Convenio con Claro cuando el negocio marca "Aún no tengo internet"
- **Cambio en el formulario (campo `¿Cuentas actualmente con servicio de internet propio?`):**
  - Cuando el dueño selecciona **`Aún no tengo`**, mostrar un bloque informativo destacado con la propuesta del convenio **Caja Trujillo + Claro**:
    - Si realiza su nueva afiliación de servicio de internet con **Claro** mediante este programa, obtiene un **10% de descuento adicional en total** (sumado al esquema de subvención y entrega de equipo con portal cautivo gestionado).
  - Opcionalmente guardar un campo booleano `interesConvenioClaro` en la solicitud para que el asesor comercial sepa quién requiere alta nueva con Claro.

### 2.2. Nueva sección: "Pasos para afiliarte"
Agregar una sección visual clara (antes o después del formulario) explicando el recorrido completo del dueño del restaurante:
1. **Envía tu postulación:** Completa los datos de tu local en menos de 2 minutos.
2. **Abre tu cuenta y descarga la app de Caja Trujillo:** El abono mensual de la subvención de internet se realiza directamente a través de tu cuenta de ahorros y el aplicativo oficial de Caja Trujillo.
3. **Evaluación de cobertura e instalación:** Validamos que tu negocio esté dentro del radio de atención (≤ 2h de una agencia) e instalamos el router con red separada y segura (o coordinamos tu alta nueva con **Claro + 10% de descuento total** si aún no cuentas con internet).
4. **Activa tu Wi-Fi Aliado y recibe beneficios:** Tus clientes navegan gratis con señalética brandeada y tu negocio acumula antigüedad para beneficios preferenciales.

### 2.3. Actualización de la sección de Beneficios (Foco en Ahorro Pasivo)
- **Regla bancaria validada:** **No** prometer descuentos en tasas de crédito (productos activos); los beneficios financieros del convenio deben enfocarse en **productos pasivos (ahorro)**.
- **Beneficios a destacar:**
  - **Red separada y segura:** Sobre tu internet actual (sin exponer tu clave ni afectar tu POS) o alta nueva con **Claro con 10% de descuento total**.
  - **Subvención mensual directa en tu cuenta Caja Trujillo:** Incentiva el uso de cuenta y app móvil sin fricción.
  - **Mejor tasa en ahorro pasivo a partir de los 6 meses:** Al cumplir **6 meses de afiliación activa** en el programa, el negocio accede a una **tasa preferencial en ahorro pasivo / Depósito a Plazo Fijo** (ej. +0.5% a +1% sobre el tarifario regular).
  - **Cartel brandeado e instalación sin costo** gestionada con partner tecnológico.

---

## 3. Recordatorios de Compliance y Arquitectura (para toda la solución)

- **Geolocalización como dato personal (actualización Ley N° 29733):** Declarar explícitamente en los términos del portal cautivo que se registra únicamente la ubicación del punto de acceso (mercado/restaurante) donde se conectó el usuario.
- **Banco de Datos de Prospectos (ANPD):** Caja Trujillo ya cuenta con este banco inscrito; la implementación solo requiere ampliar su alcance y declarar el alojamiento de servidores ante la ANPD.
- **Trazabilidad auditable:** Cada consentimiento queda registrado con fecha/hora, punto de acceso (`hotspotId`) y opción de revocatoria en 1 clic (`PATCH /api/wifi-sessions/:id/revoke`).
