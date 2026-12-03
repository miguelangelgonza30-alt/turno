(function (root) {
  'use strict';
  function endpoint() {
    var url = (root.TURNO_CONFIG || {}).apiUrl || '';
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) {
      throw new Error('Configura la URL /exec de Apps Script en config.js.');
    }
    return url;
  }
  function falloRed() {
    var error = new Error('Sin conexión.');
    error.network = true;
    return error;
  }
  // Consultas que solo leen: si la red deja colgada la petición (p. ej. un antivirus que
  // intercepta HTTPS), se cortan antes y se repiten hasta dos veces. Lo que guarda no se repite.
  var LECTURAS = { api_inicio: 1, api_semana: 1, api_supervisor: 1, api_login: 1 };
  async function call(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    if (!LECTURAS[fn]) return intento(fn, args, 60000);
    var esperas = [12000, 12000, 20000];
    for (var i = 0; ; i++) {
      try { return await intento(fn, args, esperas[i]); }
      catch (e) { if (i === esperas.length - 1 || !e.network || (root.navigator && root.navigator.onLine === false)) throw e; }
    }
  }
  async function intento(fn, args, espera) {
    var url = endpoint();
    if (root.navigator && root.navigator.onLine === false) throw falloRed();
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, espera);
    try {
      var opciones = {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ fn: fn, args: args }), credentials: 'omit',
        redirect: 'follow', cache: 'no-store', signal: controller.signal
      };
      var response;
      try { response = await root.fetch(url, opciones); }
      catch (e) { throw falloRed(); }
      if (!response.ok) throw new Error('El servidor no está disponible.');
      var envelope;
      try { envelope = await response.json(); }
      catch (e) { if (e.name === 'TypeError') throw falloRed(); throw e; }
      if (!envelope || typeof envelope.ok !== 'boolean') throw new Error('Respuesta del servidor no válida.');
      if (!envelope.ok) {
        var rechazo = new Error(envelope.error || 'Error del servidor.');
        rechazo.server = true;
        throw rechazo;
      }
      return envelope.res;
    } catch (e) {
      if (controller.signal.aborted || e.name === 'AbortError') throw falloRed();
      throw e;
    } finally { clearTimeout(timer); }
  }
  root.TurnoAPI = { call: call, endpoint: endpoint };
})(typeof window === 'undefined' ? globalThis : window);
