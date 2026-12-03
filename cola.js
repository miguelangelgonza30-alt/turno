(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.TurnoCola = factory;
})(typeof window === 'undefined' ? globalThis : window, function (storage) {
  'use strict';
  var key = 'turno_pendientes';

  function leer() {
    var valor = storage.getItem(key);
    return valor ? JSON.parse(valor) : [];
  }
  function escribir(entradas) {
    try { storage.setItem(key, JSON.stringify(entradas)); }
    catch (e) {
      if (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
        var error = new Error('No hay espacio en el teléfono para guardar este día.');
        error.code = 'queueQuota';
        throw error;
      }
      throw e;
    }
  }
  return {
    add: function (entrada) {
      var entradas = leer();
      if (entradas.length >= 20) {
        var error = new Error('Ya hay 20 días pendientes de enviar.');
        error.code = 'queueFull';
        throw error;
      }
      entradas.push(entrada);
      escribir(entradas);
    },
    list: function (id) {
      return leer().filter(function (entrada) { return String(entrada.id) === String(id); });
    },
    remove: function (clave) {
      var entradas = leer();
      var restantes = entradas.filter(function (entrada) { return entrada.clave !== clave; });
      if (restantes.length !== entradas.length) escribir(restantes);
    }
  };
});
