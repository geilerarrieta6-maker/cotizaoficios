(function (raiz, fabrica) {
  'use strict';
  const api = fabrica();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    raiz.CotizaPdf = api;
  }
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const MARGEN = 48;
  const ANCHO_PAGINA = 595.28;
  const BORDE_DERECHO = ANCHO_PAGINA - MARGEN;
  const LIMITE_INFERIOR = 790;
  const LARGO_MAXIMO_DESCRIPCION = 60;

  function recortar(texto, largo) {
    const limpio = String(texto || '').replace(/\s+/g, ' ').trim();
    return limpio.length > largo ? `${limpio.slice(0, largo - 1)}…` : limpio;
  }

  function nuevaPaginaSiHaceFalta(doc, y) {
    if (y < LIMITE_INFERIOR) return y;
    doc.addPage();
    return MARGEN;
  }

  // datos: { numero, fecha, validezTexto, profesional, oficio, contacto, cliente, direccion,
  //          items: [{descripcion, cantidad, precio, subtotal}], totales: {subtotal, descuento, iva, total},
  //          descuentoPct, aplicaIva, notas }
  function construirDocumento(jsPDFClase, datos, formatear) {
    const doc = new jsPDFClase({ unit: 'pt', format: 'a4' });
    let y = MARGEN;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('COTIZACIÓN', MARGEN, y);
    y += 22;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(datos.numero, MARGEN, y);
    doc.text(`Fecha: ${datos.fecha || '—'}`, BORDE_DERECHO, y, { align: 'right' });
    y += 13;
    doc.text(`Válida hasta: ${datos.validezTexto || '—'}`, BORDE_DERECHO, y, { align: 'right' });
    y += 20;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('DE', MARGEN, y);
    doc.text('PARA', 320, y);
    y += 13;
    doc.setFontSize(11);
    doc.text(recortar(datos.profesional, 40), MARGEN, y);
    doc.text(recortar(datos.cliente || '(sin nombre de cliente)', 40), 320, y);
    y += 13;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    if (datos.oficio) doc.text(recortar(datos.oficio, 50), MARGEN, y);
    if (datos.direccion) doc.text(recortar(datos.direccion, 50), 320, y);
    y += 13;
    if (datos.contacto) doc.text(recortar(datos.contacto, 50), MARGEN, y);
    y += 24;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Trabajo', MARGEN, y);
    doc.text('Cant.', 380, y, { align: 'right' });
    doc.text('Precio', 460, y, { align: 'right' });
    doc.text('Subtotal', BORDE_DERECHO, y, { align: 'right' });
    y += 6;
    doc.line(MARGEN, y, BORDE_DERECHO, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    datos.items.forEach((item) => {
      y = nuevaPaginaSiHaceFalta(doc, y);
      doc.text(recortar(item.descripcion, LARGO_MAXIMO_DESCRIPCION), MARGEN, y);
      doc.text(String(item.cantidad), 380, y, { align: 'right' });
      doc.text(formatear(item.precio), 460, y, { align: 'right' });
      doc.text(formatear(item.subtotal), BORDE_DERECHO, y, { align: 'right' });
      y += 16;
    });

    y += 8;
    const filasTotales = [['Subtotal', formatear(datos.totales.subtotal)]];
    if (datos.totales.descuento > 0) {
      filasTotales.push([`Descuento (${datos.descuentoPct}%)`, `-${formatear(datos.totales.descuento)}`]);
    }
    if (datos.aplicaIva) {
      filasTotales.push(['IVA (19%)', formatear(datos.totales.iva)]);
    }
    filasTotales.forEach(([etiqueta, valor]) => {
      y = nuevaPaginaSiHaceFalta(doc, y);
      doc.text(etiqueta, 380, y, { align: 'right' });
      doc.text(valor, BORDE_DERECHO, y, { align: 'right' });
      y += 15;
    });
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('TOTAL', 380, y, { align: 'right' });
    doc.text(formatear(datos.totales.total), BORDE_DERECHO, y, { align: 'right' });
    y += 28;

    if (datos.notas && datos.notas.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const lineas = doc.splitTextToSize(datos.notas.trim(), BORDE_DERECHO - MARGEN);
      lineas.forEach((linea) => {
        y = nuevaPaginaSiHaceFalta(doc, y);
        doc.text(linea, MARGEN, y);
        y += 12;
      });
    }

    doc.setFontSize(8);
    doc.setTextColor(90);
    doc.text('Generado con Cotiza Oficios', MARGEN, 820);
    return doc;
  }

  function descargar(jsPDFClase, datos, formatear, nombreArchivo) {
    const doc = construirDocumento(jsPDFClase, datos, formatear);
    doc.save(nombreArchivo);
    return nombreArchivo;
  }

  return { construirDocumento, descargar };
});
