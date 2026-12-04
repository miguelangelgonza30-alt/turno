
  var $ = function (i) { return document.getElementById(i); };
  var sesion = null;      // { id, pin, nombre }
  var claveSup = '';      // solo en memoria, se pierde al cerrar la página
  var alta = null;        // { correo, pin } mientras se confirma el código de registro
  var i18n = window.TurnoI18n, t = i18n.t;
  var dias = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var textosDinamicos = [];
  function textoDinamico(el, renderizar) {
    if (!el.turnoTexto) textosDinamicos.push(el);
    el.turnoTexto = renderizar;
    el.textContent = renderizar();
  }

  // Cada consulta al servidor lleva un número y la sesión del momento en que se pidió:
  // si llega tarde una respuesta vieja (hay otra consulta más nueva o la sesión cambió), se ignora.
  var consultas = { semana: 0, login: 0, supervisor: 0 };
  function pedir(tipo) { return { n: ++consultas[tipo], sesion: sesion ? sesion.id : null }; }
  // El área de supervisor no depende de la sesión del empleado: que esta cambie no invalida su respuesta.
  function vigente(tipo, p) { return p.n === consultas[tipo] && (tipo === 'supervisor' || p.sesion === (sesion ? sesion.id : null)); }

  var servidor = TurnoAPI.call;
  function recordar(v) {
    try {
      if (v && typeof v.pin === 'string' && v.pin.indexOf('t:') === 0) {
        localStorage.setItem('horas', JSON.stringify({ id: v.id, pin: v.pin, nombre: v.nombre, privacidad: v.privacidad }));
      } else localStorage.removeItem('horas');
    } catch (e) {}
  }
  function recordado() { try { return JSON.parse(localStorage.getItem('horas')); } catch (e) { return null; } }
  function hoy() { var d = new Date(); return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); }
  function dos(n) { return (n < 10 ? '0' : '') + n; }
  function lunes(fecha) {
    var d = new Date(fecha + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
    return d.toISOString().slice(0, 10);
  }
  function semanaVacia() { return { lunes: lunes($('fecha').value || hoy()), dias: [], total: { horas: 0, extra: 0 } }; }
  function h(n) { return (Math.round(n * 100) / 100).toFixed(2).replace('.', ','); }
  function fechaCorta(iso) { var p = iso.split('-'); return t(dias[new Date(+p[0], +p[1] - 1, +p[2]).getDay()]) + ' ' + p[2] + '/' + p[1]; }
  function aviso(el, texto, tipo) {
    textoDinamico(el, typeof texto === 'function' ? texto : function () { return i18n.serverText(texto); });
    el.className = 'aviso ' + tipo + (el.textContent ? '' : ' oculto');
  }
  function privacidadAceptada() { return !!(sesion && sesion.privacidad && sesion.privacidad.aceptada && sesion.privacidad.version === '2026-12'); }
  function panelEmpleado() { return sesion ? (privacidadAceptada() ? 'p-registro' : 'p-privacidad') : 'p-login'; }
  function mostrar(panel) {
    if (panel === 'p-registro' && !privacidadAceptada()) panel = panelEmpleado();
    if (panel === 'p-privacidad') pintarPrivacidad();
    ['p-login', 'p-nuevo', 'p-privacidad', 'p-registro', 'p-sup', 'p-ayuda'].forEach(function (p) { $(p).classList.toggle('oculto', p !== panel); });
    $('b-sup').classList.toggle('oculto', panel === 'p-sup'); $('b-ayuda').classList.toggle('oculto', panel === 'p-ayuda');
    window.scrollTo(0, 0);
  }
  function celda(tr, texto, clase) { var td = document.createElement('td'); td.textContent = texto; if (clase) td.className = clase; tr.appendChild(td); }
  function ocupado(boton, si, renderizar) { boton.disabled = si; textoDinamico(boton, renderizar); }
  // Consultas (entrar, supervisor): basta con reintentar. Al guardar hay que revisar la semana antes de repetir.
  function fallo(el, consulta) { return function () { aviso(el, function () { return t(consulta ? 'noResponse' : 'unconfirmed'); }, 'mal'); }; }
  function ficha(nombre, detalle, foto) {
    $('ficha').classList.toggle('oculto', !nombre); $('b-puerta').classList.toggle('oculto', !nombre);
    if (!nombre) return;
    $('saludo').textContent = nombre; $('saludo-id').textContent = detalle; avatar(nombre, foto);
  }
  // círculo de la cabecera: la foto del empleado o, si no tiene, sus iniciales
  function avatar(nombre, foto) {
    var b = $('inic'); b.textContent = '';
    if (foto) { var im = document.createElement('img'); im.src = foto; im.alt = ''; b.appendChild(im); }
    else b.textContent = nombre.split(' ').slice(0, 2).map(function (p) { return p.charAt(0).toUpperCase(); }).join('');
  }


  // listas de horas de 15 en 15 minutos
  ['entrada', 'salida', 'entrada2', 'salida2'].forEach(function (id) {
    for (var m = 0; m < 1440; m += 15) {
      var o = document.createElement('option'); o.value = o.textContent = dos(Math.floor(m / 60)) + ':' + dos(m % 60); $(id).appendChild(o);
    }
  });
  $('entrada').value = '08:00'; $('salida').value = '17:00'; $('pausa').value = '60';
  // el teléfono recuerda el último horario guardado, para no elegirlo cada día
  $('entrada2').value = '19:00'; $('salida2').value = '23:00';
  function partido(si) {
    $('partido').checked = si; $('tramo2').classList.toggle('oculto', !si);
  }
  try {
    var ult = JSON.parse(localStorage.getItem('turno_horario'));
    if (ult) {
      $('entrada').value = ult.e; $('salida').value = ult.s;
      if (ult.e2 && ult.s2) { $('entrada2').value = ult.e2; $('salida2').value = ult.s2; partido(true); }
      $('pausa').value = ult.p;
    }
  } catch (e) {}
  if (!$('entrada').value) $('entrada').value = '08:00';
  if (!$('salida').value) $('salida').value = '17:00';
  if (!$('entrada2').value) $('entrada2').value = '19:00';
  if (!$('salida2').value) $('salida2').value = '23:00';
  if (!$('pausa').value) $('pausa').value = '60';
  $('partido').addEventListener('change', function () { partido(this.checked); if (this.checked) $('pausa').value = '0'; vista(); });

  function minutos(v) { var p = v.split(':'); return +p[0] * 60 + +p[1]; }
  // mismas reglas que el servidor: cada tramo puede acabar pasada la medianoche; tope de 16 horas
  function calcular() {
    var e = minutos($('entrada').value), dur = minutos($('salida').value) - e, noche = dur <= 0;
    if (noche) dur += 1440;
    if ($('partido').checked) {
      var e2 = minutos($('entrada2').value), ini2 = e2 < e ? e2 + 1440 : e2, dur2 = minutos($('salida2').value) - e2;
      if (ini2 < e + dur) return { error: function () { return t('secondTooEarly'); } };
      if (dur2 <= 0) dur2 += 1440;
      if (ini2 + dur2 - e > 1440) return { error: function () { return t('shiftTooLong'); } };
      if (ini2 + dur2 > 1440) noche = true;
      dur += dur2;
    }
    var horas = (dur - +$('pausa').value) / 60;
    if (horas <= 0) return { error: function () { return t('breakTooLong'); } };
    if (horas > 16) return { error: function () { return t('shiftLimit', { n: 16 }); } };
    return { horas: horas, noche: noche };
  }
  var motivos = { enfermedad: 'sickLeave', vacaciones: 'vacation', permiso: 'excusedLeave' };
  function motivo(tipo) { return t(Object.prototype.hasOwnProperty.call(motivos, tipo) ? motivos[tipo] : 'dayOff'); }
  function horario(d) { return d.libre ? motivo(d.motivo) : d.entrada + '–' + d.salida + (d.entrada2 ? '\n' + d.entrada2 + '–' + d.salida2 : ''); }
  function pausa(d) {
    if (d.libre) return '';
    return d.pausa === 0 || d.pausa === '0' ? t('noLunch') : t('minutes', { n: d.pausa });
  }
  $('fecha').value = hoy(); $('mes').value = hoy().substring(0, 7);
  $('sup-anio').value = $('sup-anio').max = hoy().substring(0, 4);

  function vista() {
    pintarFichaje();
    var tipo = $('tipo').value, libre = tipo !== 'trabajo', v = $('vista'), vacaciones = tipo === 'vacaciones';
    $('fecha-caja').classList.toggle('oculto', vacaciones);
    $('vac-form').classList.toggle('oculto', !vacaciones);
    if (vacaciones && !$('vac-desde').value && !$('vac-hasta').value) {
      $('vac-desde').value = $('vac-hasta').value = $('fecha').value || hoy();
    }
    $('horario').classList.toggle('oculto', libre);
    var requiere = tipo === 'enfermedad' || tipo === 'permiso';
    $('justificante-caja').classList.toggle('oculto', !requiere);
    $('justificante').required = requiere; $('justificante').disabled = !requiere;
    $('justificante-ayuda').classList.toggle('oculto', tipo !== 'enfermedad');
    describirJustificante($('justificante'), tipo === 'enfermedad' ? ['justificante-ayuda'] : []);
    v.className = vacaciones ? 'vista oculto' : 'vista';
    if (vacaciones) return;
    var c = libre ? { horas: 0 } : calcular();
    if (c.error) { v.className = 'vista error'; v.textContent = c.error(); return; }
    var etiqueta = document.createElement('span'), total = document.createElement('b');
    etiqueta.textContent = libre ? motivo(tipo) : t('workedHours') + (c.noche ? t('overnight') : '');
    total.textContent = h(c.horas);
    v.textContent = ''; v.appendChild(etiqueta); v.appendChild(total);
  }
  ['tipo', 'entrada', 'salida', 'entrada2', 'salida2', 'pausa'].forEach(function (id) { $(id).addEventListener('change', vista); });
  $('tipo').addEventListener('change', function () { bloqueo(); aviso($('m-registro'), '', 'mal'); });
  vista();

  function tipoJustificante(archivo) {
    if (archivo.type) return archivo.type;
    if (/\.pdf$/i.test(archivo.name)) return 'application/pdf';
    if (/\.jpe?g$/i.test(archivo.name)) return 'image/jpeg';
    return '';
  }
  function errorJustificante(archivo, tipo) {
    if (tipo !== 'application/pdf' && tipo !== 'image/jpeg') return 'documentTypeError';
    if (tipo === 'application/pdf' && archivo.size > 1100000) return 'documentPdfTooLarge';
    return '';
  }
  function esErrorJustificante(error) {
    return error && ['photoUnreadable', 'documentTooLarge', 'documentTypeError', 'documentPdfTooLarge', 'documentUnreadable'].indexOf(error.message) !== -1;
  }
  function describirJustificante(input, ids) {
    if (ids.length) input.setAttribute('aria-describedby', ids.join(' '));
    else input.removeAttribute('aria-describedby');
  }
  function pintarJustificante(input) {
    var control = input.nextElementSibling, miniatura = control.querySelector('.doc-miniatura');
    var anterior = miniatura.getAttribute('src');
    if (anterior) URL.revokeObjectURL(anterior);
    miniatura.removeAttribute('src');
    var archivo = input.files[0], tipo = archivo ? tipoJustificante(archivo) : '';
    var error = archivo ? errorJustificante(archivo, tipo) : '', elegido = !!archivo && !error;
    var foto = elegido && tipo === 'image/jpeg';
    control.querySelector('.doc-inicio').classList.toggle('oculto', elegido);
    control.querySelector('.doc-elegido').classList.toggle('oculto', !elegido);
    control.querySelector('.doc-nombre').textContent = elegido ? archivo.name : '';
    control.querySelector('.doc-tipo').textContent = elegido ? (foto ? 'JPG' : 'PDF') : '';
    control.querySelector('svg').classList.toggle('oculto', foto);
    miniatura.classList.toggle('oculto', !foto);
    if (foto) miniatura.src = URL.createObjectURL(archivo);
    return error;
  }
  [['justificante', 'm-registro'], ['cor-foto', 'm-cor']].forEach(function (ids) {
    $(ids[0]).addEventListener('change', function () {
      var error = pintarJustificante(this), avisoCampo = $(ids[1]);
      if (error) {
        aviso(avisoCampo, function () { return t(error); }, 'mal');
        this.turnoError = avisoCampo.turnoTexto;
      } else if (this.turnoError && avisoCampo.turnoTexto === this.turnoError) {
        aviso(avisoCampo, '', 'mal');
        this.turnoError = null;
      }
    });
  });
  function limpiarJustificante(id) {
    var input = $(id || 'justificante');
    input.value = '';
    pintarJustificante(input);
  }
  // Reducir solo la foto. El PDF conserva sus bytes originales.
  function prepararJustificante(archivo) {
    var tipo = tipoJustificante(archivo), error = errorJustificante(archivo, tipo);
    if (error) return Promise.reject(new Error(error));
    if (tipo === 'application/pdf') {
      return new Promise(function (resolve, reject) {
        var lector = new FileReader();
        lector.onerror = function () { reject(new Error('documentUnreadable')); };
        lector.onload = function () {
          resolve('data:application/pdf;base64,' + lector.result.slice(lector.result.indexOf(',') + 1));
        };
        lector.readAsDataURL(archivo);
      });
    }
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(archivo), im = new Image();
      im.onerror = function () { URL.revokeObjectURL(url); reject(new Error('photoUnreadable')); };
      im.onload = function () {
        URL.revokeObjectURL(url);
        try {
          function reducir(maximo, calidad) {
            var escala = Math.min(1, maximo / Math.max(im.width, im.height)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(im.width * escala)); c.height = Math.max(1, Math.round(im.height * escala));
            var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', calidad);
          }
          var datos = reducir(1600, 0.7);
          if (datos.length > 1400000) datos = reducir(1200, 0.6);
          if (datos.length > 1500000) { reject(new Error('documentTooLarge')); return; }
          resolve(datos);
        } catch (e) { reject(new Error('photoUnreadable')); }
      };
      im.src = url;
    });
  }

  // La solicitud se envía al supervisor sin editar el registro original.
  var diaCorreccion = null;
  var dialogoCorreccion = $('cor-dialog');
  ['tipo', 'entrada', 'salida', 'entrada2', 'salida2', 'pausa'].forEach(function (id) {
    Array.prototype.forEach.call($(id).options, function (opcion) {
      var copia = opcion.cloneNode(true);
      if (id === 'tipo' && copia.value === 'vacaciones') copia.disabled = true;
      $('cor-' + id).appendChild(copia);
    });
  });
  function vistaCorreccion() {
    var cambiar = $('cor-accion').value === 'cambiar', tipo = $('cor-tipo').value;
    var necesitaFoto = cambiar && (tipo === 'permiso' || tipo === 'enfermedad');
    var conservaFoto = necesitaFoto && diaCorreccion && diaCorreccion.justificante && diaCorreccion.motivo === tipo;
    $('cor-valores').classList.toggle('oculto', !cambiar);
    $('cor-valores').disabled = !cambiar;
    $('cor-horario').classList.toggle('oculto', tipo !== 'trabajo');
    $('cor-horario').disabled = tipo !== 'trabajo';
    $('cor-tramo2').classList.toggle('oculto', !$('cor-partido').checked);
    $('cor-doc').classList.toggle('oculto', !necesitaFoto);
    $('cor-doc-actual').classList.toggle('oculto', !conservaFoto);
    $('cor-foto').disabled = !necesitaFoto;
    $('cor-foto').required = necesitaFoto && !conservaFoto;
    $('cor-doc-ayuda').classList.toggle('oculto', tipo !== 'enfermedad');
    var descripciones = tipo === 'enfermedad' ? ['cor-doc-ayuda'] : [];
    if (conservaFoto) descripciones.push('cor-doc-actual');
    describirJustificante($('cor-foto'), descripciones);
    if (diaCorreccion) $('cor-dia').textContent = fechaCorta(diaCorreccion.fecha);
  }
  ['cor-accion', 'cor-tipo', 'cor-partido'].forEach(function (id) {
    $(id).addEventListener('change', vistaCorreccion);
  });
  function abrirCorreccion(dia) {
    diaCorreccion = dia;
    $('cor-form').reset();
    limpiarJustificante('cor-foto');
    $('cor-tipo').value = dia.libre ? dia.motivo : 'trabajo';
    $('cor-partido').checked = !!dia.entrada2;
    ['entrada', 'salida', 'entrada2', 'salida2', 'pausa'].forEach(function (id) {
      $('cor-' + id).value = dia[id] === 0 ? '0' : dia[id] || $(id).value;
    });
    aviso($('m-cor'), '', 'mal');
    vistaCorreccion();
    dialogoCorreccion.showModal();
  }
  $('cor-cerrar').addEventListener('click', function () { dialogoCorreccion.close(); });
  dialogoCorreccion.addEventListener('close', function () {
    if (!dialogoCorreccion.open) limpiarJustificante('cor-foto');
  });
  dialogoCorreccion.addEventListener('cancel', function (e) {
    if ($('cor-enviar').disabled) e.preventDefault();
  });
  $('cor-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    if (!privacidadAceptada() || !diaCorreccion || $('cor-enviar').disabled) return;
    var actual = sesion, tipo = $('cor-tipo').value;
    var d = { fecha: diaCorreccion.fecha, accion: $('cor-accion').value, razon: $('cor-razon').value.trim() };
    if (d.razon.length < 10 || d.razon.length > 300) {
      aviso($('m-cor'), function () { return t('correctionReasonError'); }, 'mal');
      return;
    }
    if (d.accion === 'cambiar') {
      if (tipo === 'vacaciones') { aviso($('m-cor'), function () { return t('requestVacationInstead'); }, 'mal'); return; }
      d.libre = tipo !== 'trabajo';
      d.motivo = d.libre ? tipo : '';
      d.entrada = $('cor-entrada').value; d.salida = $('cor-salida').value; d.pausa = +$('cor-pausa').value;
      if (!d.libre && $('cor-partido').checked) {
        d.entrada2 = $('cor-entrada2').value; d.salida2 = $('cor-salida2').value;
      }
    }
    var archivo = $('cor-foto').disabled ? null : $('cor-foto').files[0];
    ocupado($('cor-enviar'), true, function () { return t('sending'); });
    $('cor-cerrar').disabled = true;
    try {
      if (archivo) d.justificante = await prepararJustificante(archivo);
      if (sesion !== actual) return;
      var r = await servidor('api_correccion', actual.id, actual.pin, d);
      if (sesion !== actual) return;
      if (!r.ok) {
        aviso($('m-cor'), r.error, 'mal');
        if (r.error === 'Ya hay una corrección pendiente para ese día.') actualizarSemana();
        return;
      }
      if (semanaActual && r.semana && semanaActual.lunes === r.semana.lunes) {
        consultas.semana++;
        pintarSemana(r.semana);
      }
      dialogoCorreccion.close();
      aviso($('m-registro'), function () { return t('correctionSent'); }, 'ok');
    } catch (err) {
      if (esErrorJustificante(err)) {
        aviso($('m-cor'), function () { return t(err.message); }, 'mal');
      } else fallo($('m-cor'))();
    } finally {
      ocupado($('cor-enviar'), false, function () { return t('requestCorrection'); });
      $('cor-cerrar').disabled = false;
    }
  });

  // Un día ya guardado o pendiente no se puede volver a registrar.
  var cola;
  try { cola = TurnoCola(localStorage); } catch (e) {}
  var semanaActual = null;
  var comprobandoSemana = null;
  var guardando = null;
  var vacMutando = null;
  function pendientes() {
    try { return sesion && cola ? cola.list(sesion.id) : []; } catch (e) { return []; }
  }
  function pendiente(fecha) {
    return pendientes().some(function (entrada) { return entrada.d.fecha === fecha; });
  }
  function bloqueo() {
    if (guardando === sesion && guardando) return;
    if ($('tipo').value === 'vacaciones') {
      ocupado($('b-guardar'), !privacidadAceptada() || vacMutando === sesion, function () { return t(vacMutando && vacMutando === sesion ? 'sending' : 'requestVacation'); });
      return;
    }
    var ya = !!semanaActual && semanaActual.dias.some(function (d) { return d.fecha === $('fecha').value; });
    var enCola = pendiente($('fecha').value);
    var comprobando = comprobandoSemana && vigente('semana', comprobandoSemana);
    ocupado($('b-guardar'), !privacidadAceptada() || ya || enCola || !!comprobando,
      function () { return t(enCola ? 'pendingSend' : ya ? 'alreadyLogged' : comprobando ? 'checking' : 'save'); });
  }

  function pintarSemana(sem) {
    semanaActual = sem;
    bloqueo();
    traducirSemana(sem);
  }
  function traducirSemana(sem) {
    var tb = $('t-semana'); tb.textContent = '';
    var diasCola = pendientes().filter(function (entrada) { return lunes(entrada.d.fecha) === sem.lunes; }).map(function (entrada) { return entrada.d.fecha; });
    var diasSemana = sem.dias.filter(function (d) { return diasCola.indexOf(d.fecha) < 0; }).concat(diasCola.map(function (fecha) { return { fecha: fecha, sinEnviar: true }; }));
    diasSemana.sort(function (a, b) { return a.fecha.localeCompare(b.fecha); });
    if (!diasSemana.length) { var tr0 = document.createElement('tr'); celda(tr0, t('noWeekRecords'), 'gris'); tr0.firstChild.colSpan = 5; tb.appendChild(tr0); }
    diasSemana.forEach(function (d) {
      var tr = document.createElement('tr');
      celda(tr, fechaCorta(d.fecha));
      if (d.sinEnviar) {
        celda(tr, t('pendingSend'), 'gris'); tr.lastChild.colSpan = 4;
        tb.appendChild(tr);
        return;
      }
      if (d.pendiente) {
        var pendiente = document.createElement('small');
        pendiente.className = 'cor-pendiente'; pendiente.textContent = t('correctionPending');
        tr.firstChild.appendChild(pendiente);
      } else {
        var pedirCorreccion = document.createElement('button');
        pedirCorreccion.type = 'button'; pedirCorreccion.className = 'enlace cor-enlace';
        pedirCorreccion.textContent = t('requestCorrection');
        pedirCorreccion.addEventListener('click', function () { abrirCorreccion(d); });
        tr.firstChild.appendChild(pedirCorreccion);
      }
      celda(tr, horario(d), d.libre ? 'gris' : 'hor');
      celda(tr, pausa(d));
      celda(tr, h(d.horas));
      celda(tr, h(d.extra), d.extra > 0 ? 'ex' : 'gris');
      tb.appendChild(tr);
    });
    var limite = sem.limite || 40;
    $('s-horas').textContent = h(sem.total.horas); $('s-extra').textContent = h(sem.total.extra); $('s-limite').textContent = limite;
    $('s-barra').style.width = Math.min(100, sem.total.horas / limite * 100) + '%';
    $('s-barra').className = sem.total.horas > limite ? 'pasa' : '';
  }

  function entrar(id, pin, silencioso) {
    ocupado($('b-entrar'), true, function () { return t('signingIn'); });
    var p = pedir('login');
    servidor('api_login', id, pin, $('fecha').value, i18n.language()).then(function (r) {
      if (!vigente('login', p)) return;
      ocupado($('b-entrar'), false, function () { return t('signIn'); });
      if (!r.ok) {
        recordar(null); if (!silencioso) aviso($('m-login'), r.error, 'mal');
        if ($('p-sup').classList.contains('oculto') && $('p-ayuda').classList.contains('oculto')) mostrar('p-login');
        return;
      }
      aviso($('m-login'), '', 'mal'); abrirSesion(id, r.token || pin, r.nombre, r.semana, r.foto, false, r.privacidad, r.vacaciones);
    }).catch(function (e) {
      if (!vigente('login', p)) return;
      ocupado($('b-entrar'), false, function () { return t('signIn'); });
      var anterior = silencioso && recordado();
      if (anterior && String(anterior.id) === String(id) && anterior.pin === pin && e.network) {
        abrirSesion(id, pin, anterior.nombre, semanaVacia(), '', true, anterior.privacidad);
      } else fallo($('m-login'), true)();
    });
  }
  function abrirSesion(id, pin, nombre, semana, foto, sinConexion, privacidad, vacaciones) {
    sesion = { id: id, pin: pin, nombre: nombre || String(id), foto: foto || '', vacaciones: vacaciones || (sinConexion ? null : []), privacidad: privacidad || { aceptada: false, version: '2026-12', empresa: '', contacto: '' } };
    recordar(sesion);
    // Un inicio de sesión automático que termina tarde no saca al usuario del área de supervisor ni de la ayuda.
    var fuera = !$('p-sup').classList.contains('oculto') || !$('p-ayuda').classList.contains('oculto');
    if (!fuera) ficha(sesion.nombre, 'ID ' + id, sesion.foto);
    aviso($('m-registro'), '', 'ok');
    aviso($('m-cola'), '', 'ok');
    aviso($('m-vac'), '', 'ok');
    avisoConexion(sinConexion);
    pintarSemana(semana);
    pintarVacaciones();
    if (!fuera) mostrar('p-registro');
    if (!sinConexion && privacidadAceptada()) enviarPendientes();
  }
  function pintarPrivacidad() {
    var p = sesion && sesion.privacidad || {};
    $('privacidad-texto').textContent = t('privacyNotice', { empresa: p.empresa || empresa || t('yourCompany'), contacto: p.contacto || t('contactCompany') });
    $('b-aceptar-privacidad').classList.toggle('oculto', privacidadAceptada());
    $('b-privacidad-volver').classList.toggle('oculto', !privacidadAceptada());
  }
  $('b-privacidad').addEventListener('click', function () { mostrar('p-privacidad'); });
  $('b-privacidad-volver').addEventListener('click', function () { mostrar(panelEmpleado()); });
  $('b-aceptar-privacidad').addEventListener('click', async function () {
    if (!sesion || privacidadAceptada() || this.disabled) return;
    var actual = sesion;
    ocupado(this, true, function () { return t('saving'); });
    try {
      var r = await servidor('api_aceptarPrivacidad', actual.id, actual.pin, actual.privacidad.version);
      if (sesion !== actual) return;
      if (!r.ok) { aviso($('m-privacidad'), r.error, 'mal'); return; }
      actual.privacidad.aceptada = true; recordar(actual);
      aviso($('m-privacidad'), '', 'mal'); bloqueo();
      if (!$('p-privacidad').classList.contains('oculto')) mostrar('p-registro');
      enviarPendientes();
    } catch (e) { if (sesion === actual) fallo($('m-privacidad'), true)(); }
    finally { ocupado($('b-aceptar-privacidad'), false, function () { return t('acceptPrivacy'); }); }
  });
  $('b-entrar').addEventListener('click', function () { entrar($('id').value.trim(), $('pin').value.trim(), false); });
  $('pin').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('b-entrar').click(); });

  function salir() {
    try {
      var entradas = sesion && cola ? cola.list(sesion.id) : [];
      if (entradas.length) {
        if (!window.confirm(t('queueDiscard'))) return;
        entradas.forEach(function (entrada) { cola.remove(entrada.clave); });
      }
    } catch (e) { aviso($('m-cola'), function () { return t('queueStorage'); }, 'mal'); return; }
    // aviso al servidor de que la sesión se cierra, sin esperar respuesta
    if (sesion) { try { servidor('api_salir', sesion.id, sesion.pin).then(function () {}, function () {}); } catch (e) {} }
    consultas.semana++; consultas.login++; consultas.supervisor++;
    ocupado($('b-entrar'), false, function () { return t('signIn'); }); ocupado($('b-guardar'), false, function () { return t('save'); }); ocupado($('b-ver'), false, function () { return t('viewHours'); });
    sesion = null; semanaActual = null; guardando = null; recordar(null); $('id').value = ''; $('pin').value = '';
    limpiarJustificante();
    $('tipo').value = 'trabajo'; $('vac-desde').value = $('vac-hasta').value = $('vac-nota').value = ''; vista(); pintarVacaciones();
    ficha(''); aviso($('m-registro'), '', 'ok');
    $('fecha').value = hoy(); mostrar('p-login');
  }
  // la puerta de la cabecera pide confirmación antes de cerrar la sesión
  $('b-puerta').addEventListener('click', function () { $('dlg').classList.remove('oculto'); $('dlg-no').focus(); });
  $('dlg-no').addEventListener('click', function () { $('dlg').classList.add('oculto'); });
  $('dlg-si').addEventListener('click', function () { $('dlg').classList.add('oculto'); salir(); });

  // ----- foto del empleado: tocar el círculo abre la cámara o la galería -----
  $('inic').addEventListener('click', function () { if (sesion) $('f-foto').click(); });
  $('f-foto').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = '';
    if (!f || !sesion) return;
    var url = URL.createObjectURL(f), im = new Image();
    im.onload = function () {
      var n = 128, c = document.createElement('canvas'), lado = Math.min(im.width, im.height); c.width = c.height = n;
      c.getContext('2d').drawImage(im, (im.width - lado) / 2, (im.height - lado) / 2, lado, lado, 0, 0, n, n);
      URL.revokeObjectURL(url);
      var datos = c.toDataURL('image/jpeg', 0.8), antes = sesion.foto;
      function deshacer(texto) { if (sesion) { sesion.foto = antes; avatar(sesion.nombre, antes); } aviso($('m-registro'), texto, 'mal'); }
      sesion.foto = datos; avatar(sesion.nombre, datos);
      servidor('api_foto', sesion.id, sesion.pin, datos).then(function (r) {
        if (r.ok) aviso($('m-registro'), function () { return t('photoSaved'); }, 'ok'); else deshacer(r.error);
      }).catch(function () { deshacer(function () { return t('unconfirmed'); }); });
    };
    im.onerror = function () { URL.revokeObjectURL(url); aviso($('m-registro'), function () { return t('photoUnreadable'); }, 'mal'); };
    im.src = url;
  });

  // ----- nuevo empleado (dos pasos: datos y código enviado al correo) -----
  function pasoAlta(n) {
    $('nuevo-paso1').classList.toggle('oculto', n !== 1); $('nuevo-paso2').classList.toggle('oculto', n !== 2);
    aviso($('m-nuevo'), '', 'mal');
  }
  $('b-nuevo').addEventListener('click', function () { pasoAlta(1); mostrar('p-nuevo'); });
  $('b-nuevo-volver').addEventListener('click', function () { mostrar('p-login'); });
  $('b-corregir').addEventListener('click', function () { pasoAlta(1); });
  $('b-registrar').addEventListener('click', function () {
    var d = { nombre: $('n-nombre').value.trim(), apellido: $('n-apellido').value.trim(), correo: $('n-correo').value.trim(),
              telefono: $('n-tel').value.replace(/[\s.\-]/g, ''), pin: $('n-pin').value.trim(), invitacion: $('n-inv').value.trim() };
    if (!d.invitacion) { aviso($('m-nuevo'), function () { return t('enterCompanyCode'); }, 'mal'); return; }
    if (!d.nombre || !d.apellido) { aviso($('m-nuevo'), function () { return t('enterName'); }, 'mal'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.correo)) { aviso($('m-nuevo'), function () { return t('invalidEmail'); }, 'mal'); return; }
    if (!/^\d{8,11}$/.test(d.telefono)) { aviso($('m-nuevo'), function () { return t('invalidPhone'); }, 'mal'); return; }
    if (!/^\d{4,8}$/.test(d.pin)) { aviso($('m-nuevo'), function () { return t('invalidPin'); }, 'mal'); return; }
    if (d.pin !== $('n-pin2').value.trim()) { aviso($('m-nuevo'), function () { return t('pinMismatch'); }, 'mal'); return; }
    if (!$('n-acepto').checked) { aviso($('m-nuevo'), function () { return t('privacyRequired'); }, 'mal'); return; }
    d.acepta = true; d.idioma = i18n.language();
    ocupado($('b-registrar'), true, function () { return t('sendingCode'); });
    servidor('api_registroCodigo', d).then(function (r) {
      ocupado($('b-registrar'), false, function () { return t('sendCode'); });
      if (!r.ok) { aviso($('m-nuevo'), r.error, 'mal'); return; }
      alta = { correo: r.destino, pin: d.pin };
      textoDinamico($('nuevo-destino'), function () { return t('registrationCodeSent', { email: r.destino }); });
      $('n-codigo').value = ''; pasoAlta(2);
    }).catch(function () { ocupado($('b-registrar'), false, function () { return t('sendCode'); }); fallo($('m-nuevo'))(); });
  });
  $('b-confirmar').addEventListener('click', function () {
    if (!alta) { pasoAlta(1); return; }
    ocupado($('b-confirmar'), true, function () { return t('confirming'); });
    servidor('api_registrar', alta.correo, $('n-codigo').value.trim()).then(function (r) {
      ocupado($('b-confirmar'), false, function () { return t('confirmRegistration'); });
      if (!r.ok) { aviso($('m-nuevo'), r.error, 'mal'); return; }
      ['n-inv', 'n-nombre', 'n-apellido', 'n-correo', 'n-tel', 'n-pin', 'n-pin2', 'n-codigo'].forEach(function (i) { $(i).value = ''; });
      $('n-acepto').checked = false;
      var pin = alta.pin; alta = null;
      abrirSesion(r.id, r.token || pin, r.nombre, r.semana, r.foto, false, r.privacidad, r.vacaciones);
      aviso($('m-registro'), function () { return t('registered', { id: r.id }); }, 'ok');
    }).catch(function () { ocupado($('b-confirmar'), false, function () { return t('confirmRegistration'); }); fallo($('m-nuevo'))(); });
  });

  function avisoConexion(sinConexion) {
    aviso($('m-sin-conexion'), sinConexion ? function () { return t('offlineSession'); } : '', 'mal');
  }
  function actualizarSemana() {
    if (!sesion || !$('fecha').value) return;
    if (!semanaActual || semanaActual.lunes !== lunes($('fecha').value)) pintarSemana(semanaVacia());
    else bloqueo();
    if (navigator.onLine === false) return;
    var p = pedir('semana'), vacaciones = sesion.vacaciones;
    comprobandoSemana = p; bloqueo();
    return servidor('api_semana', sesion.id, sesion.pin, $('fecha').value).then(function (r) {
      if (!vigente('semana', p)) return;
      comprobandoSemana = null;
      if (r.ok) {
        avisoConexion(false); pintarSemana(r.semana);
        if (r.vacaciones && vacaciones === sesion.vacaciones) { sesion.vacaciones = r.vacaciones; pintarVacaciones(); }
      } else bloqueo();
    }).catch(function (e) {
      if (!vigente('semana', p)) return;
      comprobandoSemana = null;
      if (e.network) avisoConexion(true);
      bloqueo();
    });
  }
  $('fecha').addEventListener('change', function () {
    if (!sesion) return;
    aviso($('m-registro'), '', 'ok');
    if (!this.value) { consultas.semana++; bloqueo(); return; }
    actualizarSemana();
  });

  var sincronizando = false;
  function diaEnCola() { return t('queuedDay'); }
  async function enviarPendientes() {
    if (!privacidadAceptada() || sincronizando || navigator.onLine === false) return;
    var entradas = pendientes();
    if (!entradas.length) return;
    var actual = sesion, enviados = [], rechazados = [], recibido = false;
    sincronizando = true;
    try {
      for (var i = 0; i < entradas.length && sesion === actual; i++) {
        var entrada = entradas[i], r;
        if (!pendientes().some(function (p) { return p.clave === entrada.clave; })) continue;
        // Si el día es del empleado con sesión abierta, se envía con su sesión actual: la ficha guardada en la cola
        // deja de valer al cerrar sesión o cambiar el PIN, y el día se perdería.
        var ficha = String(entrada.id) === String(actual.id) ? actual.pin : entrada.ficha;
        try { r = await servidor('api_guardar', entrada.id, ficha, entrada.d); }
        catch (e) {
          if (sesion === actual) {
            if (e.network) avisoConexion(true);
            else fallo($('m-cola'))();
          }
          break;
        }
        if (sesion !== actual) break;
        if (!r || typeof r.ok !== 'boolean') { fallo($('m-cola'))(); break; }
        recibido = true;
        // Un error de acceso no borra el día de la cola: se reintenta cuando haya una sesión válida.
        if (!r.ok && r.error === 'ID o PIN incorrecto.') break;
        if (r.ok || r.error !== 'No se pudo comprobar el certificado. Inténtalo de nuevo.') cola.remove(entrada.clave);
        avisoConexion(false);
        if (r.ok) enviados.push(entrada.d.fecha);
        else if (r.error !== 'Ese día ya está registrado. Si hay un error, avisa al supervisor.') rechazados.push({ fecha: entrada.d.fecha, error: r.error });
        if (r.semana && r.semana.lunes === lunes($('fecha').value || hoy())) {
          consultas.semana++;
          pintarSemana(r.semana);
        } else pintarSemana(semanaActual || semanaVacia());
      }
      if (sesion === actual && (enviados.length || rechazados.length)) {
        aviso($('m-cola'), function () {
          return enviados.map(function (fecha) { return t('queueSent', { date: fechaCorta(fecha) }); }).concat(rechazados.map(function (item) {
            return t('queueRejected', { date: fechaCorta(item.fecha), error: i18n.serverText(item.error) });
          })).join(' ');
        }, rechazados.length ? 'mal' : 'ok');
      } else if (sesion === actual && !pendientes().length && $('m-cola').turnoTexto === diaEnCola) aviso($('m-cola'), '', 'ok');
    } catch (e) {
      if (sesion === actual) aviso($('m-cola'), function () { return t('queueStorage'); }, 'mal');
    } finally { sincronizando = false; }
    if (sesion === actual && recibido && navigator.onLine !== false) actualizarSemana();
    else if (sesion && sesion !== actual) enviarPendientes();
  }
  window.addEventListener('online', function () {
    if (!sesion) return;
    if (pendientes().length) enviarPendientes();
    else actualizarSemana();
  });
  window.addEventListener('offline', function () { if (sesion) avisoConexion(true); });
  window.addEventListener('storage', function (e) {
    if (sesion && (e.key === 'turno_pendientes' || e.key === null)) pintarSemana(semanaActual || semanaVacia());
  });
  setInterval(function () { if (!document.hidden) enviarPendientes(); }, 60000);

  // ----- fichar: el teléfono guarda la hora de entrada; al salir rellena el día y lo guarda con el botón Guardar -----
  function cuarto(ahora) {
    var m = Math.round((ahora.getHours() * 60 + ahora.getMinutes()) / 15) * 15;
    var dia = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + (m >= 1440 ? 1 : 0));
    m = m % 1440;
    return { fecha: dia.getFullYear() + '-' + dos(dia.getMonth() + 1) + '-' + dos(dia.getDate()), hora: dos(Math.floor(m / 60)) + ':' + dos(m % 60) };
  }
  function fichaje() {
    try {
      var f = JSON.parse(localStorage.getItem('turno_fichaje'));
      return f && sesion && String(f.id) === String(sesion.id) ? f : null;
    } catch (e) { return null; }
  }
  function guardarFichaje(f) { try { f ? localStorage.setItem('turno_fichaje', JSON.stringify(f)) : localStorage.removeItem('turno_fichaje'); } catch (e) {} }
  function pintarFichaje() {
    var f = fichaje();
    $('b-fichar').textContent = t(f ? 'clockOut' : 'clockIn');
    $('fichar-estado').textContent = f ? t('clockedInAt', { time: f.entrada, date: fechaCorta(f.fecha) }) : '';
    $('fichar-estado').classList.toggle('oculto', !f);
    $('b-fichar-anular').classList.toggle('oculto', !f);
  }
  function fichajeGuardado(fecha) {
    var f = fichaje();
    if (f && f.fecha === fecha) { guardarFichaje(null); pintarFichaje(); }
  }
  $('b-fichar').addEventListener('click', function () {
    if (!sesion || guardando === sesion) return;
    var f = fichaje(), ahora = cuarto(new Date());
    if (!f) { guardarFichaje({ id: sesion.id, fecha: ahora.fecha, entrada: ahora.hora }); aviso($('m-registro'), '', 'ok'); pintarFichaje(); return; }
    $('fecha').value = f.fecha; $('tipo').value = 'trabajo'; partido(false);
    $('entrada').value = f.entrada; $('salida').value = ahora.hora;
    vista(); $('b-guardar').click();
  });
  $('b-fichar-anular').addEventListener('click', function () { guardarFichaje(null); pintarFichaje(); });

  function rangoVacaciones(r) {
    function f(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso || ''); }
    return (r.desde === r.hasta ? f(r.desde) : f(r.desde) + ' – ' + f(r.hasta)) + ' · ' + t(r.dias === 1 ? 'vacationOneDay' : 'vacationDays', { n: r.dias });
  }
  var estadosVacaciones = { Pendiente: 'vacationPending', Aprobada: 'vacationApproved', Rechazada: 'vacationRejected', Anulada: 'vacationCancelled' };
  function pintarVacaciones() {
    var lista = $('vac-lista');
    lista.textContent = '';
    if (!sesion) return;
    if (!sesion.vacaciones) { lista.textContent = t('offlineVacationList'); return; }
    if (!sesion.vacaciones.length) { lista.textContent = t('noVacations'); return; }
    sesion.vacaciones.forEach(function (r) {
      var caja = document.createElement('article'), titulo = document.createElement('h3');
      caja.className = 'cor-solicitud'; titulo.textContent = rangoVacaciones(r) + ' · ' + t(estadosVacaciones[r.estado]);
      caja.appendChild(titulo);
      if (r.notaSupervisor) {
        var nota = document.createElement('p'); nota.textContent = t('vacationSupervisorNote', { note: r.notaSupervisor }); caja.appendChild(nota);
      }
      if (r.estado === 'Pendiente') {
        var boton = document.createElement('button'); boton.type = 'button'; boton.className = 'secundario';
        boton.textContent = t('cancelVacation'); boton.disabled = vacMutando === sesion;
        boton.addEventListener('click', function () { return cambiarVacaciones(r.codigo); });
        caja.appendChild(boton);
      }
      lista.appendChild(caja);
    });
  }
  async function cambiarVacaciones(codigo) {
    var actual = sesion, mensaje = $(codigo ? 'm-vac' : 'm-registro');
    if (!privacidadAceptada() || vacMutando === actual) return;
    if (navigator.onLine === false) { aviso(mensaje, function () { return t('offlineVacation'); }, 'mal'); return; }
    var d = { desde: $('vac-desde').value, hasta: $('vac-hasta').value, nota: $('vac-nota').value.trim() };
    if (!codigo && (!d.desde || !d.hasta)) {
      aviso(mensaje, function () { return t('chooseVacationDates'); }, 'mal'); return;
    }
    vacMutando = actual; bloqueo(); pintarVacaciones(); aviso(mensaje, '', 'mal');
    try {
      var r = await (codigo ? servidor('api_anularVacaciones', actual.id, actual.pin, codigo) : servidor('api_pedirVacaciones', actual.id, actual.pin, d));
      if (sesion !== actual) return;
      if (!r.ok) { aviso(mensaje, r.error, 'mal'); return; }
      actual.vacaciones = r.vacaciones;
      if (!codigo && $('vac-nota').value.trim() === d.nota) $('vac-nota').value = '';
      aviso(mensaje, function () { return t(codigo ? 'vacationCancelSuccess' : 'correctionSent'); }, 'ok');
    } catch (e) {
      if (sesion !== actual) return;
      if (e.network) aviso(mensaje, function () { return t('offlineVacation'); }, 'mal');
      else if (e.server) aviso(mensaje, e.message, 'mal');
      else fallo(mensaje)();
    } finally {
      if (vacMutando === actual) vacMutando = null;
      if (sesion === actual) { bloqueo(); pintarVacaciones(); }
    }
  }
  $('b-guardar').addEventListener('click', function () {
    if (!privacidadAceptada() || guardando === sesion) return;
    var tipo = $('tipo').value, libre = tipo !== 'trabajo';
    if (tipo === 'vacaciones') return cambiarVacaciones();
    if (pendiente($('fecha').value)) return;
    var d = { idioma: i18n.language(), fecha: $('fecha').value, libre: libre, motivo: libre ? tipo : '', entrada: $('entrada').value, salida: $('salida').value, pausa: +$('pausa').value };
    if ($('partido').checked && !d.libre) { d.entrada2 = $('entrada2').value; d.salida2 = $('salida2').value; }
    if (!d.fecha) { aviso($('m-registro'), function () { return t('chooseDate'); }, 'mal'); return; }
    if (!d.libre && calcular().error) { aviso($('m-registro'), calcular().error, 'mal'); return; }
    var requiere = tipo === 'enfermedad' || tipo === 'permiso';
    if (requiere && navigator.onLine === false) {
      aviso($('m-registro'), function () { return t('offlineWithDocument'); }, 'mal'); return;
    }
    var archivo = $('justificante').files && $('justificante').files[0];
    if (requiere && !archivo) { aviso($('m-registro'), function () { return t(tipo === 'enfermedad' ? 'medicalPhotoRequired' : 'leavePhotoRequired'); }, 'mal'); return; }
    ocupado($('b-guardar'), true, function () { return t('saving'); });
    var actual = sesion;
    guardando = actual;
    return (requiere ? prepararJustificante(archivo) : Promise.resolve('')).then(function (datos) {
      if (sesion !== actual) throw new Error('sessionChanged');
      if (datos) d.justificante = datos;
      return servidor('api_guardar', actual.id, actual.pin, d);
    }).then(function (r) {
      if (sesion !== actual) return;
      guardando = null;
      bloqueo();
      avisoConexion(false);
      if (!r.ok) {
        aviso($('m-registro'), r.error, 'mal');
        if (r.semana && r.semana.lunes === lunes($('fecha').value || hoy())) pintarSemana(r.semana);
        return;
      }
      aviso($('m-registro'), function () {
        var fecha = fechaCorta(d.fecha);
        if (d.libre) return t('absenceSaved', { reason: motivo(d.motivo), date: fecha });
        var tramos = horario(d).split('\n');
        var texto = tramos.length > 1 ? t('splitSchedule', { first: tramos[0], second: tramos[1] }) : tramos[0];
        return t('shiftSaved', { date: fecha, schedule: texto });
      }, 'ok');
      fichajeGuardado(d.fecha);
      if (!d.libre) { try { localStorage.setItem('turno_horario', JSON.stringify({ e: d.entrada, s: d.salida, e2: d.entrada2 || '', s2: d.salida2 || '', p: String(d.pausa) })); } catch (e) {} }
      limpiarJustificante(); $('tipo').value = 'trabajo'; vista();
      if (r.semana.lunes === lunes($('fecha').value || hoy())) pintarSemana(r.semana);
      else bloqueo();
    }).catch(function (e) {
      if (sesion !== actual) return;
      guardando = null;
      bloqueo();
      if (esErrorJustificante(e)) aviso($('m-registro'), function () { return t(e.message); }, 'mal');
      else if (e && e.network) {
        if (!privacidadAceptada()) return;
        if (requiere) { aviso($('m-registro'), function () { return t('offlineWithDocument'); }, 'mal'); return; }
        try {
          var creado = Date.now(), clave = creado + '-' + Math.random().toString(36).slice(2);
          if (!pendiente(d.fecha)) cola.add({ clave: clave, id: actual.id, ficha: actual.pin, d: d, creado: creado });
          fichajeGuardado(d.fecha);
        } catch (err) {
          aviso($('m-registro'), function () { return t(err.code || 'queueStorage'); }, 'mal');
          return;
        }
        limpiarJustificante(); $('tipo').value = 'trabajo'; vista();
        aviso($('m-registro'), '', 'ok');
        aviso($('m-cola'), diaEnCola, 'ok');
        pintarSemana(semanaActual || semanaVacia());
      } else if (e && e.server) aviso($('m-registro'), e.message, 'mal');
      else if (!e || e.message !== 'sessionChanged') fallo($('m-registro'))();
    });
  });

  // ----- supervisor -----
  $('b-sup').addEventListener('click', function () { ficha(''); mostrar('p-sup'); });
  $('b-volver').addEventListener('click', function () {
    claveSup = ''; $('clave').value = ''; $('sup-clave').classList.remove('oculto'); $('sup-datos').classList.add('oculto');
    $('sup-rec').classList.add('oculto'); $('b-olvido').classList.remove('oculto');
    consultas.supervisor++;
    ocupado($('b-ver'), false, function () { return t('viewHours'); });
    aviso($('m-sup-cor'), '', 'mal');
    aviso($('m-sup-vac'), '', 'mal'); aviso($('m-anual'), '', 'mal');
    aviso($('m-desbloquear'), '', 'mal'); aviso($('m-codigo-alta'), '', 'mal');
    $('sup-cor-lista').textContent = '';
    $('sup-vac-lista').textContent = '';
    supDatos = null; supMesPedido = ''; $('sup-emp-caja').classList.add('oculto');
    aviso($('m-sup'), '', 'mal'); if (sesion) ficha(sesion.nombre, 'ID ' + sesion.id, sesion.foto);
    mostrar(panelEmpleado());
  });
  $('b-olvido').addEventListener('click', function () {
    ocupado($('b-olvido'), true, function () { return t('sendingCode'); });
    servidor('api_recuperar').then(function (r) {
      ocupado($('b-olvido'), false, function () { return t('forgotPassword'); });
      if (!r.ok) { aviso($('m-sup'), r.error, 'mal'); return; }
      aviso($('m-sup'), function () { return t('supervisorCodeSent', { email: r.destino }); }, 'ok');
      $('sup-rec').classList.remove('oculto');
    }).catch(function () { ocupado($('b-olvido'), false, function () { return t('forgotPassword'); }); fallo($('m-sup'))(); });
  });
  $('b-cambiar').addEventListener('click', function () {
    ocupado($('b-cambiar'), true, function () { return t('changing'); });
    servidor('api_nuevaClave', $('r-codigo').value.trim(), $('r-clave').value).then(function (r) {
      ocupado($('b-cambiar'), false, function () { return t('changePassword'); });
      if (!r.ok) { aviso($('m-sup'), r.error, 'mal'); return; }
      $('r-codigo').value = ''; $('r-clave').value = ''; $('sup-rec').classList.add('oculto'); claveSup = '';
      $('sup-clave').classList.remove('oculto');
      aviso($('m-sup'), function () { return t('passwordChanged'); }, 'ok');
    }).catch(function () { ocupado($('b-cambiar'), false, function () { return t('changePassword'); }); fallo($('m-sup'))(); });
  });
  function verSupervisor(mesPedido) {
    var clave = claveSup || $('clave').value;
    if (!clave || !mesPedido) { aviso($('m-sup'), function () { return t('needPasswordAndMonth'); }, 'mal'); return; }
    supMesPedido = mesPedido;
    ocupado($('b-ver'), true, function () { return t('loading'); });
    var p = pedir('supervisor'), revision = revisionVacacionesSup, revisionInvitacion = revisionInvitacionSup;
    servidor('api_supervisor', clave, mesPedido).then(function (r) {
      if (!vigente('supervisor', p)) return;
      ocupado($('b-ver'), false, function () { return t('viewHours'); });
      if (!r.ok) { $('sup-datos').classList.add('oculto'); aviso($('m-sup'), r.error, 'mal'); return; }
      claveSup = r.ficha || clave; $('clave').value = ''; $('sup-clave').classList.add('oculto'); aviso($('m-sup'), '', 'mal');
      $('b-olvido').classList.add('oculto'); $('sup-rec').classList.add('oculto');
      if (supDatos && revision !== revisionVacacionesSup) r.vacaciones = supDatos.vacaciones;
      if (supDatos && revisionInvitacion !== revisionInvitacionSup) r.invitacion = supDatos.invitacion;
      supDatos = r; supMes = mesPedido; $('sup-inv').textContent = r.invitacion || ''; aviso($('m-exp'), '', 'ok'); llenarEmpleados(r.lista || []); pintarSup();
      $('sup-emp-caja').classList.remove('oculto'); $('sup-datos').classList.remove('oculto');
    }).catch(function () { if (!vigente('supervisor', p)) return; ocupado($('b-ver'), false, function () { return t('viewHours'); }); fallo($('m-sup'), true)(); });
  }
  $('b-ver').addEventListener('click', function () { verSupervisor($('mes').value); });

  // El supervisor elige un empleado y ve solo sus horas del mes; "Todos" muestra el resumen general.
  var supDatos = null, supMes = '', supMesPedido = '', resolviendoCorreccion = false, resolviendoVacaciones = false, revisionVacacionesSup = 0;
  var revisionInvitacionSup = 0;
  $('b-desbloquear').addEventListener('click', async function () {
    var boton = $('b-desbloquear'), mensaje = $('m-desbloquear'), clave = claveSup, sel = $('sup-emp'), id = sel.value;
    if (!clave || !id || id === 'todos' || boton.disabled) return;
    var nombre = sel.options[sel.selectedIndex].getAttribute('data-nombre');
    aviso(mensaje, '', 'mal');
    ocupado(boton, true, function () { return t('loading'); });
    try {
      var r = await servidor('api_desbloquear', clave, id);
      if (claveSup === clave && sel.value === id) {
        aviso(mensaje, r.ok ? function () { return t('accessUnlocked', { name: nombre }); } : r.error, r.ok ? 'ok' : 'mal');
      }
    } catch (e) {
      if (claveSup === clave && sel.value === id) {
        if (e.server) aviso(mensaje, e.message, 'mal'); else fallo(mensaje)();
      }
    } finally { ocupado(boton, false, function () { return t('unlockAccess'); }); }
  });
  $('b-codigo-alta').addEventListener('click', async function () {
    var boton = $('b-codigo-alta'), mensaje = $('m-codigo-alta'), clave = claveSup;
    if (!clave || boton.disabled || !window.confirm(t('confirmCompanyCodeChange'))) return;
    aviso(mensaje, '', 'mal');
    ocupado(boton, true, function () { return t('changing'); });
    try {
      var r = await servidor('api_nuevoCodigoAlta', clave);
      if (claveSup !== clave) return;
      if (!r.ok) { aviso(mensaje, r.error, 'mal'); return; }
      revisionInvitacionSup++;
      supDatos.invitacion = r.invitacion;
      $('sup-inv').textContent = r.invitacion;
    } catch (e) {
      if (claveSup === clave) {
        if (e.server) aviso(mensaje, e.message, 'mal'); else fallo(mensaje)();
      }
    } finally { ocupado(boton, false, function () { return t('changeCompanyCode'); }); }
  });
  function resumenCorreccion(d) {
    if (!d) return t('correctionNoRecord');
    return [horario(d).replace('\n', ' / '), pausa(d)].filter(Boolean).join(' · ');
  }
  function accionesSupervisor(caja, id, valor, max, ocupado, resolver) {
    var nota = document.createElement('input'), etiqueta = document.createElement('label');
    nota.id = id; nota.maxLength = max; nota.value = valor || '';
    etiqueta.htmlFor = nota.id; etiqueta.textContent = t('correctionNote');
    var acciones = document.createElement('div'); acciones.className = 'dos';
    ['aprobar', 'rechazar'].forEach(function (decision) {
      var boton = document.createElement('button');
      boton.type = 'button'; boton.className = 'secundario'; boton.disabled = ocupado;
      boton.textContent = t(decision === 'aprobar' ? 'correctionApprove' : 'correctionReject');
      boton.addEventListener('click', function () { resolver(decision, nota.value); });
      acciones.appendChild(boton);
    });
    caja.append(etiqueta, nota, acciones);
  }
  function notasSupervisor(lista) {
    var notas = Object.create(null);
    lista.querySelectorAll('input').forEach(function (input) { notas[input.id] = input.value; });
    return notas;
  }
  function pintarCorrecciones() {
    var lista = $('sup-cor-lista'), correcciones = supDatos.correcciones || [];
    var notas = notasSupervisor(lista);
    lista.textContent = '';
    $('sup-cor-titulo').textContent = t('correctionsPending', { n: correcciones.length });
    correcciones.forEach(function (r) {
      var caja = document.createElement('article'), titulo = document.createElement('h3');
      var cambio = document.createElement('p'), razon = document.createElement('p');
      caja.className = 'cor-solicitud';
      titulo.textContent = r.nombre + ' · ' + r.id + ' · ' + r.dia;
      cambio.textContent = resumenCorreccion(r.original) + ' → ' + (r.accion === 'anular' ? t('correctionCancelDay') : resumenCorreccion(r.nuevos));
      razon.textContent = t('correctionReasonText', { reason: r.razon });
      caja.append(titulo, cambio, razon);
      var documento = r.justificante || (r.original && r.original.justificante);
      if (/^https:\/\/drive\.google\.com\//.test(documento || '')) {
        var enlace = document.createElement('a');
        enlace.href = documento; enlace.target = '_blank'; enlace.rel = 'noopener noreferrer';
        enlace.textContent = t('correctionViewPhoto'); caja.appendChild(enlace);
      }
      var id = 'nota-cor-' + r.codigo;
      accionesSupervisor(caja, id, notas[id], 1000, resolviendoCorreccion, function (decision, nota) {
        resolverCorreccion(r.codigo, decision, nota);
      });
      lista.appendChild(caja);
    });
  }
  async function resolverCorreccion(codigo, decision, nota) {
    if (!claveSup || resolviendoCorreccion) return;
    var clave = claveSup;
    resolviendoCorreccion = true;
    pintarCorrecciones();
    aviso($('m-sup-cor'), '', 'mal');
    try {
      var r = await servidor('api_resolverCorreccion', clave, codigo, decision, nota.trim());
      if (!supDatos || claveSup !== clave) return;
      if (!r.ok) { aviso($('m-sup-cor'), r.error, 'mal'); return; }
      supDatos.correcciones = r.correcciones;
      aviso($('m-sup-cor'), function () { return t(decision === 'aprobar' ? 'correctionApproved' : 'correctionRejected'); }, 'ok');
      if (decision === 'aprobar') verSupervisor(supMesPedido || supMes);
    } catch (e) {
      if (supDatos && claveSup === clave) fallo($('m-sup-cor'))();
    } finally {
      resolviendoCorreccion = false;
      if (supDatos) pintarCorrecciones();
    }
  }
  function pintarVacacionesSupervisor() {
    var lista = $('sup-vac-lista'), vacaciones = supDatos.vacaciones || [], notas = notasSupervisor(lista);
    lista.textContent = '';
    $('sup-vac-titulo').textContent = t('vacationsPending', { n: vacaciones.length });
    vacaciones.forEach(function (r) {
      var caja = document.createElement('article'), titulo = document.createElement('h3');
      caja.className = 'cor-solicitud'; titulo.textContent = r.nombre + ' · ' + r.id + ' · ' + rangoVacaciones(r);
      caja.appendChild(titulo);
      if (r.nota) {
        var nota = document.createElement('p'); nota.textContent = t('vacationEmployeeNote', { note: r.nota }); caja.appendChild(nota);
      }
      var id = 'nota-vac-' + r.codigo;
      accionesSupervisor(caja, id, notas[id], 300, resolviendoVacaciones, function (decision, nota) {
        resolverVacaciones(r.codigo, decision, nota);
      });
      lista.appendChild(caja);
    });
  }
  async function resolverVacaciones(codigo, decision, nota) {
    if (!claveSup || resolviendoVacaciones) return;
    var clave = claveSup, mensaje = $('m-sup-vac');
    resolviendoVacaciones = true; pintarVacacionesSupervisor(); aviso(mensaje, '', 'mal');
    try {
      var r = await servidor('api_resolverVacaciones', clave, codigo, decision, nota.trim());
      if (!supDatos || claveSup !== clave) return;
      if (!r.ok) { aviso(mensaje, r.error, 'mal'); return; }
      revisionVacacionesSup++;
      supDatos.vacaciones = r.vacaciones;
      aviso(mensaje, function () { return t(decision === 'aprobar' ? 'vacationApprovedSuccess' : 'vacationRejectedSuccess'); }, 'ok');
      if (decision === 'aprobar') verSupervisor(supMesPedido || supMes);
    } catch (e) {
      if (supDatos && claveSup === clave) fallo(mensaje)();
    } finally {
      resolviendoVacaciones = false;
      if (supDatos) pintarVacacionesSupervisor();
    }
  }
  function pintarSinRegistro() {
    var dias = supDatos.sinRegistro || [];
    $('sup-sin-registro').classList.toggle('oculto', dias.length !== 2);
    if (dias.length !== 2) return;
    ['sup-sin-hoy', 'sup-sin-ayer'].forEach(function (id, i) {
      var empleados = dias[i].empleados;
      var nombres = empleados.length ? empleados.map(function (e) { return e.nombre; }).join(', ') : t('allHaveRecords');
      $(id).textContent = t(i === 0 ? 'missingToday' : 'missingYesterday', { names: nombres });
    });
  }
  $('b-exportar').addEventListener('click', function () {
    if (!claveSup || !supMes) return;
    ocupado($('b-exportar'), true, function () { return t('sending'); });
    servidor('api_exportar', claveSup, supMes).then(function (r) {
      ocupado($('b-exportar'), false, function () { return t('sendSummary'); });
      var mesEnviado = supMes;
      aviso($('m-exp'), r.ok ? function () { return t('summarySent', { month: mesEnviado, email: r.destino }); } : r.error, r.ok ? 'ok' : 'mal');
    }).catch(function () { ocupado($('b-exportar'), false, function () { return t('sendSummary'); }); fallo($('m-exp'))(); });
  });
  $('sup-anual').addEventListener('submit', async function (e) {
    e.preventDefault();
    var boton = $('b-anual'), anio = $('sup-anio').value, clave = claveSup, mensaje = $('m-anual');
    if (!clave || boton.disabled) return;
    ocupado(boton, true, function () { return t('sending'); }); aviso(mensaje, '', 'mal');
    try {
      var r = await servidor('api_informeAnual', clave, anio);
      if (claveSup === clave) {
        aviso(mensaje, r.ok ? function () { return t('annualReportSent', { year: anio, email: r.destino }); } : r.error, r.ok ? 'ok' : 'mal');
      }
    } catch (e) {
      if (claveSup === clave) fallo(mensaje)();
    } finally { ocupado(boton, false, function () { return t('sendAnnualReport'); }); }
  });
  function llenarEmpleados(lista) {
    var sel = $('sup-emp'), antes = sel.value; sel.textContent = '';
    lista.forEach(function (e) {
      var o = document.createElement('option'); o.value = e.id; o.textContent = e.nombre + ' (' + e.id + ')'; o.setAttribute('data-nombre', e.nombre); sel.appendChild(o);
    });
    var todos = document.createElement('option'); todos.value = 'todos'; todos.textContent = t('allEmployees'); sel.appendChild(todos);
    if (antes && sel.querySelector('option[value="' + antes + '"]')) sel.value = antes;
  }
  function pintarSup() {
    if (!supDatos) return;
    pintarSinRegistro(); pintarCorrecciones(); pintarVacacionesSupervisor();
    var sel = $('sup-emp').value, uno = sel !== 'todos';
    $('sup-desbloquear').classList.toggle('oculto', !sel || !uno);
    var emps = supDatos.empleados.filter(function (e) { return !uno || String(e.id) === sel; });
    var regs = supDatos.registros.filter(function (d) { return !uno || String(d.id) === sel; });
    if (uno && !emps.length) {
      var op = $('sup-emp').options[$('sup-emp').selectedIndex];
      emps = [{ id: sel, nombre: op ? op.getAttribute('data-nombre') : '', horas: 0, normales: 0, extra: 0, libres: 0, dias: 0 }];
    }
    var a = $('t-resumen'), b = $('t-registros'), horas = 0, normales = 0, extra = 0; a.textContent = ''; b.textContent = '';
    emps.forEach(function (e) {
      var tr = document.createElement('tr'); horas += e.horas; normales += e.normales; extra += e.extra;
      var desglose = [];
      if (e.enfermedad > 0) desglose.push(t('sickLeaveCount', { n: e.enfermedad }));
      if (e.vacaciones > 0) desglose.push(t('vacationCount', { n: e.vacaciones }));
      if (e.permiso > 0) desglose.push(t('excusedLeaveCount', { n: e.permiso }));
      celda(tr, e.nombre + ' (' + e.id + ')'); celda(tr, e.dias);
      celda(tr, desglose.length ? e.libres + ' (' + desglose.join(', ') + ')' : e.libres);
      celda(tr, h(e.horas)); celda(tr, h(e.normales)); celda(tr, h(e.extra), e.extra > 0 ? 'ex' : 'gris');
      a.appendChild(tr);
    });
    if (!regs.length) { var v = document.createElement('tr'); celda(v, t('noMonthRecords'), 'gris'); v.firstChild.colSpan = 7; b.appendChild(v); }
    regs.forEach(function (d) {
      var tr = document.createElement('tr');
      celda(tr, fechaCorta(d.fecha) + (d.festivo ? t('publicHoliday') : '')); celda(tr, d.id); celda(tr, d.nombre);
      celda(tr, horario(d), d.libre ? 'gris' : 'hor');
      if (typeof d.justificante === 'string' && d.justificante.indexOf('https://drive.google.com/') === 0) {
        var enlace = document.createElement('a'); enlace.href = d.justificante;
        enlace.target = '_blank'; enlace.rel = 'noopener noreferrer'; enlace.textContent = t('viewDocument');
        tr.lastChild.appendChild(document.createElement('br')); tr.lastChild.appendChild(enlace);
      }
      celda(tr, pausa(d)); celda(tr, h(d.horas)); celda(tr, h(d.extra), d.extra > 0 ? 'ex' : 'gris');
      b.appendChild(tr);
    });
    $('sup-titulo').textContent = uno ? t('employeeSummary') : t('employeeSummaries');
    $('k-t1').textContent = uno ? t('hours') : t('employees'); $('k-emp').textContent = uno ? h(horas) : emps.length;
    $('k-t2').textContent = uno ? t('regularHours') : t('hours'); $('k-horas').textContent = uno ? h(normales) : h(horas);
    $('k-extra').textContent = h(extra);
  }
  $('sup-emp').addEventListener('change', function () { aviso($('m-desbloquear'), '', 'mal'); pintarSup(); });

  // ----- ayuda: recuperar acceso y enviar reportes -----
  var rpCorreo = '';
  function pasoRp(n) { $('rp-1').classList.toggle('oculto', n !== 1); $('rp-2').classList.toggle('oculto', n !== 2); }
  $('b-ayuda').addEventListener('click', function () {
    aviso($('m-rp'), '', 'ok'); aviso($('m-rep'), '', 'ok'); pasoRp(1); mostrar('p-ayuda');
  });
  $('b-ayuda-volver').addEventListener('click', function () { mostrar(panelEmpleado()); });
  $('b-rp-enviar').addEventListener('click', function () {
    var correo = $('rp-correo').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) { aviso($('m-rp'), function () { return t('invalidEmail'); }, 'mal'); return; }
    ocupado($('b-rp-enviar'), true, function () { return t('sendingCode'); });
    servidor('api_recuperarAcceso', correo).then(function (r) {
      ocupado($('b-rp-enviar'), false, function () { return t('sendCode'); });
      if (!r.ok) { aviso($('m-rp'), r.error, 'mal'); return; }
      rpCorreo = correo; $('rp-codigo').value = ''; $('rp-pin').value = ''; $('rp-pin2').value = ''; pasoRp(2);
      aviso($('m-rp'), function () { return t('recoveryEmailSent'); }, 'ok');
    }).catch(function () { ocupado($('b-rp-enviar'), false, function () { return t('sendCode'); }); fallo($('m-rp'))(); });
  });
  $('b-rp-cambiar').addEventListener('click', function () {
    var pin = $('rp-pin').value.trim();
    if (!/^\d{4,8}$/.test(pin)) { aviso($('m-rp'), function () { return t('invalidPin'); }, 'mal'); return; }
    if (pin !== $('rp-pin2').value.trim()) { aviso($('m-rp'), function () { return t('pinMismatch'); }, 'mal'); return; }
    ocupado($('b-rp-cambiar'), true, function () { return t('changing'); });
    servidor('api_nuevoPin', rpCorreo, $('rp-codigo').value.trim(), pin).then(function (r) {
      ocupado($('b-rp-cambiar'), false, function () { return t('changePin'); });
      if (!r.ok) { aviso($('m-rp'), r.error, 'mal'); return; }
      pasoRp(1); $('rp-correo').value = '';
      if (sesion) {
        if (String(sesion.id) === String(r.id)) {
          sesion.pin = r.token || pin;
          if (r.vacaciones) { sesion.vacaciones = r.vacaciones; pintarVacaciones(); }
          recordar(sesion);
        }
        aviso($('m-rp'), function () { return t('pinChanged', { id: r.id }); }, 'ok'); return;
      }
      $('id').value = r.id; $('pin').value = ''; mostrar('p-login');
      aviso($('m-login'), function () { return t('pinChangedSignIn', { id: r.id }); }, 'ok');
    }).catch(function () { ocupado($('b-rp-cambiar'), false, function () { return t('changePin'); }); fallo($('m-rp'))(); });
  });
  $('b-rep').addEventListener('click', function () {
    var d = { tipo: $('rep-tipo').value, mensaje: $('rep-msg').value.trim(), contacto: $('rep-contacto').value.trim(),
              id: sesion ? sesion.id : $('id').value.trim(), dispositivo: navigator.userAgent };
    if (d.mensaje.length < 10) { aviso($('m-rep'), function () { return t('reportTooShort'); }, 'mal'); return; }
    ocupado($('b-rep'), true, function () { return t('sending'); });
    if (sesion) d.ficha = sesion.pin;
    servidor('api_reporte', d).then(function (r) {
      ocupado($('b-rep'), false, function () { return t('sendReport'); });
      if (!r.ok) { aviso($('m-rep'), r.error, 'mal'); return; }
      $('rep-msg').value = ''; aviso($('m-rep'), function () { return t('reportSent'); }, 'ok');
    }).catch(function () { ocupado($('b-rep'), false, function () { return t('sendReport'); }); fallo($('m-rep'))(); });
  });

  var estadoPwa = $('app-status'), estadoOriginal = '', estadoTraducido = '';
  function traducirEstadoPwa() {
    if (estadoPwa.textContent !== estadoTraducido) estadoOriginal = estadoPwa.textContent;
    estadoTraducido = i18n.serverText(estadoOriginal);
    if (estadoPwa.textContent !== estadoTraducido) estadoPwa.textContent = estadoTraducido;
  }
  if (window.MutationObserver) {
    new window.MutationObserver(traducirEstadoPwa).observe(estadoPwa, { childList: true });
  }

  var empresa = '';
  function traducirPantalla() {
    i18n.apply(document);
    $('idioma').value = i18n.language();
    try { $('hoy').textContent = i18n.longDate(new Date()); } catch (e) {}
    if (empresa) {
      $('empresa').textContent = empresa;
      $('priv-empresa').textContent = empresa;
      document.title = 'Turno · ' + empresa;
    } else if (empresaPredeterminada) {
      document.title = t('footer');
    }
    textosDinamicos.forEach(function (el) { el.textContent = el.turnoTexto(); });
    traducirEstadoPwa();
    vista();
    pintarPrivacidad();
    vistaCorreccion();
    if (semanaActual) traducirSemana(semanaActual);
    pintarVacaciones();
    if (supDatos) {
      $('sup-emp').querySelector('option[value="todos"]').textContent = t('allEmployees');
      pintarSup();
    }
  }
  var empresaPredeterminada = false;
  $('idioma').addEventListener('change', function () {
    i18n.setLanguage(this.value);
    traducirPantalla(); vista();
  });

  // ----- arranque -----
  traducirPantalla();
  servidor('api_inicio').then(function (r) {
    empresaPredeterminada = r.empresa === i18n.dictionaries.es.hoursControl;
    empresa = empresaPredeterminada ? '' : r.empresa;
    traducirPantalla();
  }).catch(function () {});
  var guardado = recordado();
  if (guardado && guardado.id && guardado.pin) {
    $('id').value = guardado.id;
    if (navigator.onLine === false) abrirSesion(guardado.id, guardado.pin, guardado.nombre, semanaVacia(), '', true, guardado.privacidad);
    else entrar(guardado.id, guardado.pin, true);
  }

