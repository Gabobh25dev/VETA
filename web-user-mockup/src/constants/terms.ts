export interface TermsSection {
  title: string
  paragraphs?: string[]
  bullets?: string[]
  afterBullets?: string
}

export const PRIVACY_POLICY_URL =
  'https://zonasegura.cajatrujillo.com.pe/atencionalcliente_politicadatospersonales.html'

export const ARCO_EMAIL = 'atencionderechosarco@cajatrujillo.com.pe'

export const TERMS_SUBTITLE =
  'Pre-evaluación crediticia y tratamiento de datos personales'

export const TERMS_SECTIONS: TermsSection[] = [
  {
    title: '1. Quién trata tus datos',
    paragraphs: [
      'La Caja Municipal de Ahorro y Crédito de Trujillo S.A. (Caja Trujillo), RUC 20132243230, con domicilio en Jr. Pizarro 458, Trujillo, La Libertad, es la titular del banco de datos personales "Prospecto de Clientes", inscrito en el Registro Nacional de Protección de Datos Personales con el código RNPDP-PJP N° 15166. Tratamos tus datos según la Ley N° 29733, Ley de Protección de Datos Personales, su Reglamento aprobado por D.S. N° 016-2024-JUS y las normas de la Superintendencia de Banca, Seguros y AFP (SBS).'
    ]
  },
  {
    title: '2. Qué datos usamos',
    paragraphs: [
      'Usamos el número de DNI y los nombres que ingresas. Con ellos consultamos:'
    ],
    bullets: [
      'RENIEC, para validar tu identidad.',
      'La Central de Riesgos de la SBS y las centrales privadas de información de riesgos, para ver tus deudas, calificación crediticia y score.',
      'Ubicación del punto de acceso Wi-Fi (mercado o restaurante donde te conectas): conforme a la actualización de la Ley N° 29733 sobre geolocalización como dato personal, registramos únicamente la ubicación fija del punto de acceso donde realizaste la conexión, sin rastreo continuo fuera de la zona.'
    ],
    afterBullets: 'No te pedimos datos sensibles en este paso.'
  },
  {
    title: '3. Para qué los usamos',
    bullets: [
      'Verificar tu identidad y prevenir fraudes o suplantaciones.',
      'Evaluar tu capacidad de pago y nivel de endeudamiento.',
      'Mostrarte los productos financieros y condiciones preliminares a los que podrías acceder.',
      'Cumplir obligaciones legales ante la SBS y la Unidad de Inteligencia Financiera (UIF), incluida la prevención del lavado de activos y del financiamiento del terrorismo. Este control lo hacemos por obligación legal y no depende de tu autorización.'
    ],
    afterBullets:
      'No usamos estos datos para otros fines sin tu consentimiento.'
  },
  {
    title: '4. Decisión automatizada',
    paragraphs: [
      'La pre-evaluación se calcula de forma automática con los reportes de las centrales de riesgo y puede influir en el resultado que veas. Tienes derecho a pedir información sobre las consecuencias de esa evaluación y a solicitar una revisión que no dependa solo del sistema.'
    ]
  },
  {
    title: '5. Si no das tus datos',
    paragraphs: [
      'Los datos de esta sección son necesarios para la pre-evaluación. Si no los entregas o no aceptas estos términos, no podemos realizarla. Aceptar la publicidad es opcional y no cambia tu resultado.'
    ]
  },
  {
    title: '6. Con quién compartimos tus datos',
    paragraphs: [
      'Compartimos tus datos con proveedores tecnológicos que nos prestan servicios de alojamiento, software y atención, ubicados en Perú y en el extranjero, entre ellos Estados Unidos. También con autoridades como la SBS, la UIF, la Autoridad Nacional de Protección de Datos Personales y otras entidades públicas cuando la ley lo exige. La lista completa de entidades receptoras está en nuestra Política de Privacidad. Todo proveedor está obligado a proteger tus datos y a usarlos solo para el servicio que nos presta.'
    ]
  },
  {
    title: '7. Cuánto tiempo los conservamos',
    bullets: [
      'Si no llegas a contratar un producto, conservamos tus datos de la pre-evaluación por 12 meses y luego los eliminamos o anonimizamos.',
      'Si contratas un producto, los conservamos mientras dure la relación y hasta 10 años después de que termine, como exige la legislación bancaria (Ley N° 26702).'
    ]
  },
  {
    title: '8. Tus derechos',
    paragraphs: [
      'Puedes ejercer tus derechos de acceso, rectificación, cancelación, oposición y portabilidad, y retirar tu consentimiento en cualquier momento. Presenta tu solicitud en cualquier agencia de Caja Trujillo o escribe a atencionderechosarco@cajatrujillo.com.pe. Retirar tu consentimiento no afecta el tratamiento que ya se hizo antes. Para consultas sobre protección de datos, escribe al Oficial de Datos Personales: ODP@cajatrujillo.com.pe. Si consideras que no atendimos bien tu solicitud, puedes presentar un reclamo ante la Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia y Derechos Humanos.'
    ]
  },
  {
    title: '9. Alcance de la pre-evaluación',
    paragraphs: [
      'El resultado es una referencia y no aprueba el crédito ni obliga a Caja Trujillo a otorgarlo. La aprobación final depende de las políticas de riesgo vigentes y de la verificación de documentos o de identidad que se requiera.'
    ]
  },
  {
    title: '10. Mayoría de edad y titularidad del DNI',
    paragraphs: [
      'Declaras que eres mayor de 18 años y que el DNI que ingresas es tuyo.'
    ]
  }
]
