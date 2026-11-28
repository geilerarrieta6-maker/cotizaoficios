(function (raiz, fabrica) {
  'use strict';
  const api = fabrica();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    raiz.CotizaCalc = api;
  }
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const TASA_IVA = 0.19;
  const DESCUENTO_MAXIMO = 100;
  const formatoCOP = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  });

  function leerNumero(valor) {
    if (valor === '' || valor === null || valor === undefined) {
      return null;
    }
    const texto = typeof valor === 'number' ? String(valor) : String(valor).replace(',', '.');
    const numero = Number(texto);
    return Number.isFinite(numero) && numero >= 0 ? numero : null;
  }

  function lineaSubtotal(item) {
    const cantidad = leerNumero(item.cantidad);
    const precio = leerNumero(item.precio);
    if (cantidad === null || precio === null) {
      return 0;
    }
    return Math.round(cantidad * precio);
  }

  function calcularTotales({ items = [], descuentoPct = '0', aplicarIva = false } = {}) {
    const subtotal = items.reduce((suma, item) => suma + lineaSubtotal(item), 0);
    const porcentaje = leerNumero(descuentoPct);
    const porcentajeAplicado = porcentaje === null ? 0 : Math.min(porcentaje, DESCUENTO_MAXIMO);
    const descuento = Math.round((subtotal * porcentajeAplicado) / 100);
    const base = subtotal - descuento;
    const iva = aplicarIva ? Math.round(base * TASA_IVA) : 0;
    return { subtotal, descuento, base, iva, total: base + iva };
  }

  function validarCotizacion({ items = [], descuentoPct = '0' } = {}) {
    const errores = [];
    if (items.length === 0) {
      errores.push('Agrega al menos un trabajo.');
    }
    items.forEach((item, indice) => {
      const numero = indice + 1;
      if (!String(item.descripcion || '').trim()) {
        errores.push(`Trabajo ${numero}: escribe una descripción.`);
      }
      const cantidad = leerNumero(item.cantidad);
      if (cantidad === null || cantidad === 0) {
        errores.push(`Trabajo ${numero}: la cantidad debe ser mayor que cero.`);
      }
      if (leerNumero(item.precio) === null) {
        errores.push(`Trabajo ${numero}: el precio debe ser un número igual o mayor que cero.`);
      }
    });
    const porcentaje = descuentoPct === '' ? 0 : leerNumero(descuentoPct);
    if (porcentaje === null || porcentaje > DESCUENTO_MAXIMO) {
      errores.push('El descuento debe estar entre 0 y 100.');
    }
    return errores;
  }

  function formatearCOP(valor) {
    return formatoCOP.format(valor);
  }

  function aFechaISO(fecha) {
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${fecha.getFullYear()}-${mes}-${dia}`;
  }

  function partirFecha(fechaISO) {
    const [anio, mes, dia] = fechaISO.split('-').map(Number);
    return new Date(anio, mes - 1, dia);
  }

  function fechaValidezISO(fechaISO, dias) {
    const fecha = partirFecha(fechaISO);
    fecha.setDate(fecha.getDate() + dias);
    return aFechaISO(fecha);
  }

  function fechaLarga(fechaISO) {
    if (!fechaISO) {
      return '';
    }
    return partirFecha(fechaISO).toLocaleDateString('es-CO', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  function numeroCotizacion(fechaISO, consecutivo) {
    const consecutivoTexto = String(consecutivo).padStart(3, '0');
    return `COT-${fechaISO.replace(/-/g, '')}-${consecutivoTexto}`;
  }

  function textoWhatsApp({ numero, profesional, oficio, cliente, items, totales, validez, notas }) {
    const lineas = [];
    lineas.push(`Cotización ${numero}`);
    if (cliente) {
      lineas.push(`Para: ${cliente}`);
    }
    lineas.push(`De: ${profesional}${oficio ? ` (${oficio})` : ''}`);
    lineas.push('');
    lineas.push('Trabajos:');
    items.forEach((item) => {
      const descripcion = String(item.descripcion || '').trim() || '(sin descripción)';
      lineas.push(`- ${descripcion} · ${item.cantidad} x ${formatearCOP(leerNumero(item.precio) || 0)} = ${formatearCOP(lineaSubtotal(item))}`);
    });
    lineas.push('');
    lineas.push(`Subtotal: ${formatearCOP(totales.subtotal)}`);
    if (totales.descuento > 0) {
      lineas.push(`Descuento: -${formatearCOP(totales.descuento)}`);
    }
    if (totales.iva > 0) {
      lineas.push(`IVA (19%): ${formatearCOP(totales.iva)}`);
    }
    lineas.push(`Total: ${formatearCOP(totales.total)}`);
    if (validez) {
      lineas.push('');
      lineas.push(`Válida hasta ${validez}.`);
    }
    if (notas && notas.trim()) {
      lineas.push(notas.trim());
    }
    return lineas.join('\n');
  }

  return {
    TASA_IVA,
    DESCUENTO_MAXIMO,
    leerNumero,
    lineaSubtotal,
    calcularTotales,
    validarCotizacion,
    formatearCOP,
    fechaValidezISO,
    fechaLarga,
    numeroCotizacion,
    textoWhatsApp,
  };
});
