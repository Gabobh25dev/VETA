// Portal cautivo Wi-Fi · Caja Trujillo
// Flujo: datos → términos (lectura obligatoria) → conectado.

(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  var form = $('form');
  var dni = $('dni');
  var name = $('name');
  var terms = $('terms');
  var marketing = $('marketing');

  var sheet = $('sheet');
  var scrim = $('scrim');
  var body = $('termsBody');
  var bar = $('progressBar');
  var progress = sheet.querySelector('.progress');
  var accept = $('accept');

  var state = { read: false, maxPct: 0, attempted: false, lastFocus: null };

  // ---------- Validación ----------
  function dniOk() { return /^\d{8}$/.test(dni.value); }
  function nameOk() { return name.value.trim().split(/\s+/).filter(Boolean).length >= 2; }

  function show(el, input, visible) {
    $(el).hidden = !visible;
    if (input) input.setAttribute('aria-invalid', visible ? 'true' : 'false');
  }

  function validate() {
    if (!state.attempted) return;
    show('dniError', dni, !dniOk());
    show('nameError', name, !nameOk());
    show('termsError', null, dniOk() && nameOk() && !terms.checked && !sheet.classList.contains('is-open'));
  }

  // Solo números en el DNI, máximo 8
  dni.addEventListener('input', function () {
    var clean = dni.value.replace(/\D/g, '').slice(0, 8);
    if (clean !== dni.value) dni.value = clean;
    validate();
  });
  name.addEventListener('input', validate);

  // ---------- Modal de términos ----------
  function openSheet() {
    state.lastFocus = document.activeElement;
    sheet.classList.add('is-open');
    scrim.classList.add('is-open');
    sheet.setAttribute('aria-hidden', 'false');
    $('termsError').hidden = true;
    setTimeout(function () { body.focus({ preventScroll: true }); }, 50);
    checkRead(); // por si el texto ya entra completo
  }

  function closeSheet() {
    sheet.classList.remove('is-open');
    scrim.classList.remove('is-open');
    sheet.setAttribute('aria-hidden', 'true');
    if (state.lastFocus) state.lastFocus.focus({ preventScroll: true });
    validate();
  }

  function checkRead() {
    var max = body.scrollHeight - body.clientHeight;
    var pct = max > 0 ? Math.min(100, Math.round((body.scrollTop / max) * 100)) : 100;
    var atEnd = max <= 0 || body.scrollTop >= max - 8;

    state.maxPct = Math.max(state.maxPct, atEnd ? 100 : pct);
    bar.style.width = state.maxPct + '%';
    progress.setAttribute('aria-valuenow', String(state.maxPct));

    if (atEnd && !state.read) {
      state.read = true;
      accept.disabled = false;
      accept.textContent = 'Aceptar';
    }
  }

  body.addEventListener('scroll', checkRead, { passive: true });

  // El checkbox no se marca directo: abre los términos.
  // Solo se marca al aceptar tras leer hasta el final.
  terms.addEventListener('click', function (e) {
    if (terms.checked) {
      e.preventDefault();
      openSheet();
    }
  });

  $('openTerms').addEventListener('click', openSheet);
  $('closeTerms').addEventListener('click', closeSheet);
  scrim.addEventListener('click', closeSheet);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sheet.classList.contains('is-open')) closeSheet();
  });

  accept.addEventListener('click', function () {
    if (!state.read) return;
    terms.checked = true;
    closeSheet();
  });

  // ---------- Conexión ----------
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    state.attempted = true;

    if (!dniOk() || !nameOk()) {
      validate();
      (dniOk() ? name : dni).focus();
      return;
    }
    if (!terms.checked) {
      openSheet();
      return;
    }

    // Datos para enviar al controlador del portal (RADIUS, UniFi, etc.)
    var payload = {
      dni: dni.value,
      nombre: name.value.trim(),
      terminos: true,
      publicidad: marketing.checked,
      fecha: new Date().toISOString()
    };
    console.log('Datos del portal:', payload);
    // fetch('/api/conectar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })

    $('firstName').textContent = payload.nombre.split(/\s+/)[0];
    $('heroTitle').textContent = 'Ya tienes Wi-Fi';
    $('viewForm').hidden = true;
    $('viewDone').hidden = false;
  });

  // Reinicia el mockup (en producción, aquí iría la redirección)
  $('browse').addEventListener('click', function () {
    form.reset();
    terms.checked = false;
    marketing.checked = false;
    state.read = false;
    state.maxPct = 0;
    state.attempted = false;
    bar.style.width = '0%';
    body.scrollTop = 0;
    accept.disabled = true;
    accept.textContent = 'Lee hasta el final para aceptar';
    ['dniError', 'nameError', 'termsError'].forEach(function (id) { $(id).hidden = true; });
    $('heroTitle').textContent = 'Bienvenido';
    $('viewDone').hidden = true;
    $('viewForm').hidden = false;
  });
})();
