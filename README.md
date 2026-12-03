# VETA

Propuesta del **Equipo Sardinas** para el reto de **Caja Trujillo**, Eje 2: *Encontrar oportunidades donde otros no ven clientes*.

VETA usa **Wi-Fi gratuito patrocinado por Caja Trujillo** como canal para captar, con consentimiento, a clientes potenciales de la economía informal.

## El problema

Caja Trujillo cuenta con historial crediticio y segmentación de riesgo, pero le falta el **consentimiento previo para fines adicionales** y la ubicación de los negocios informales. La prospección depende en gran parte de referidos y de la experiencia de los asesores.

## La propuesta

| Frente | Público | Mecánica |
| --- | --- | --- |
| **Mercados de abastos** | Vendedores y trabajadores con jornadas de 8 a 10 horas | Wifi gratis por tiempo limitado (por ejemplo, 2 horas) mediante un portal cautivo. El acceso ilimitado se obtiene al registrarse en la app oficial de Caja Trujillo. |
| **Restaurantes aliados** | Dueños de restaurantes, pollerías y juguerías, y sus clientes | El negocio se postula y se instala una red separada sobre el internet que ya paga. |

La infraestructura la gestiona un **partner telco**, para que Caja Trujillo no opere como proveedor de internet.

## Alcance y estado

| Página | Descripción | Estado |
| --- | --- | --- |
| 1. Portal cautivo | Registro del usuario para conectarse al wifi | Mockup en [`web-user-mockup/`](web-user-mockup/) |
| 2. Asociación de restaurantes | Formulario B2B para negocios interesados | Pendiente |
| 3. Panel de analítica | Captación en vivo y explorador de datasets | Pendiente |

El stack tecnológico de la aplicación todavía no está definido.

## Probar el mockup

Es una página estática en HTML, CSS y JavaScript, sin instalación ni compilación. Abre `web-user-mockup/index.html` en el navegador, o en PowerShell desde la raíz del proyecto:

```powershell
Start-Process .\web-user-mockup\index.html
```

El flujo actual:

1. El usuario ingresa su DNI y sus nombres y apellidos.
2. Abre los Términos y Condiciones y los lee hasta el final para poder aceptarlos.
3. Decide si quiere recibir ofertas y promociones (casilla opcional, desmarcada por defecto).
4. Ve la pantalla de conexión exitosa.

> Es una maqueta: no valida identidades, no consulta centrales de riesgo y no envía ni guarda datos. El formulario solo los muestra en la consola del navegador.

## Datos personales

El diseño toma como marco la **Ley N° 29733** y su Reglamento (D.S. N° 016-2024-JUS):

- Consentimiento libre, previo, expreso, informado e inequívoco, con casillas desmarcadas por defecto.
- Finalidad declarada y recolección limitada a lo necesario.
- Acceso a la política de privacidad.
- Revocatoria visible y sencilla.
- Una señal captada indica una oportunidad comercial, **no** elegibilidad ni aprobación de un crédito.

Los textos legales y el análisis de este repositorio son material de trabajo y **no constituyen una opinión legal**. Siguen pendientes de validación puntos como el beneficio extra a cambio de autorizar contacto comercial.

## Fuentes de datos

| Fuente | Uso |
| --- | --- |
| [CENAMA (datos abiertos)](https://www.datosabiertos.gob.pe/dataset/censo-nacional-de-mercado-de-abastos-cenama-2016-ministerio-de-la-producci%C3%B3n-produce) | Ubicación y tamaño de los mercados de abastos |
| [SIGE (INEI)](https://sige.inei.gob.pe/sige/) | Referencia de concentración comercial por distrito |
| Datos internos de Caja Trujillo | Sintéticos, solo para la demo |

## Estructura del repositorio

```text
.
├── AGENTS.md                  # Contexto, estrategia, restricciones y alcance
├── README.md
├── docs/
│   ├── desafio.txt            # Bases del reto
│   ├── idea-formalizada.txt   # Flujo de portal cautivo y app
│   ├── VETA_Benchmarking.md   # Referentes, política de datos y reglamento
│   ├── Metricas_2_modelos.xlsx # Costos y ROI: restaurantes y mercados
│   ├── mentorias/             # Transcripciones de mentorías y asesorías
│   └── TyC/                   # Términos y política de privacidad
└── web-user-mockup/           # Maqueta del portal cautivo
```

Las cifras de `Metricas_2_modelos.xlsx` parten de supuestos editables que Caja Trujillo no ha confirmado.
