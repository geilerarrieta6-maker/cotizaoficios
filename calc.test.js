'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./calc.js');

test('calcula subtotal sumando cada línea con cantidad y precio', () => {
  const items = [
    { cantidad: '2', precio: '50000' },
    { cantidad: '1', precio: '30000' },
  ];
  const totales = C.calcularTotales({ items });
  assert.equal(totales.subtotal, 130000);
  assert.equal(totales.total, 130000);
});

test('aplica descuento porcentual e IVA sobre la base descontada', () => {
  const items = [
    { cantidad: '2', precio: '50000' },
    { cantidad: '1', precio: '30000' },
  ];
  const totales = C.calcularTotales({ items, descuentoPct: '10', aplicarIva: true });
  assert.equal(totales.descuento, 13000);
  assert.equal(totales.base, 117000);
  assert.equal(totales.iva, 22230);
  assert.equal(totales.total, 139230);
});

test('acepta coma decimal en la cantidad', () => {
  assert.equal(C.lineaSubtotal({ cantidad: '1,5', precio: '10000' }), 15000);
});

test('ignora valores no numéricos o negativos en el cálculo', () => {
  assert.equal(C.lineaSubtotal({ cantidad: 'abc', precio: '10000' }), 0);
  assert.equal(C.lineaSubtotal({ cantidad: '2', precio: '-5' }), 0);
  assert.equal(C.leerNumero('-5'), null);
});

test('limita el descuento a 100 por ciento', () => {
  const items = [{ cantidad: '1', precio: '1000' }];
  const totales = C.calcularTotales({ items, descuentoPct: '150' });
  assert.equal(totales.total, 0);
});

test('valida cotización vacía, descripción vacía y cantidad cero', () => {
  assert.ok(C.validarCotizacion({ items: [] }).includes('Agrega al menos un trabajo.'));
  const errores = C.validarCotizacion({
    items: [{ descripcion: '  ', cantidad: '0', precio: '1000' }],
  });
  assert.ok(errores.some((e) => e.includes('escribe una descripción')));
  assert.ok(errores.some((e) => e.includes('cantidad debe ser mayor que cero')));
});

test('valida precio vacío y descuento fuera de rango', () => {
  const errores = C.validarCotizacion({
    items: [{ descripcion: 'Cambio de llave', cantidad: '1', precio: '' }],
    descuentoPct: '150',
  });
  assert.ok(errores.some((e) => e.includes('el precio debe ser')));
  assert.ok(errores.some((e) => e.includes('descuento debe estar entre 0 y 100')));
});

test('una cotización completa no genera errores y el descuento vacío equivale a cero', () => {
  const errores = C.validarCotizacion({
    items: [{ descripcion: 'Cambio de llave', cantidad: '1', precio: '45000' }],
    descuentoPct: '',
  });
  assert.deepEqual(errores, []);
});

test('suma fechas de validez en días calendario', () => {
  assert.equal(C.fechaValidezISO('2026-11-28', 15), '2026-12-13');
  assert.equal(C.fechaValidezISO('2026-12-25', 15), '2027-01-09');
});

test('formatea pesos colombianos sin decimales', () => {
  assert.ok(C.formatearCOP(1234567).includes('1.234.567'));
});

test('genera el número de cotización a partir de fecha y consecutivo', () => {
  assert.equal(C.numeroCotizacion('2026-11-28', 7), 'COT-20261128-007');
});

test('texto de WhatsApp incluye líneas, total y validez', () => {
  const items = [{ descripcion: 'Cambio de llave', cantidad: '1', precio: '45000' }];
  const totales = C.calcularTotales({ items });
  const texto = C.textoWhatsApp({
    numero: 'COT-20261128-001',
    profesional: 'Jairo Montoya',
    oficio: 'Cerrajero',
    cliente: 'María',
    items,
    totales,
    validez: '13 de diciembre de 2026',
    notas: '',
  });
  assert.ok(texto.includes('Cotización COT-20261128-001'));
  assert.ok(texto.includes('Cambio de llave'));
  assert.ok(texto.includes('Total: '));
  assert.ok(texto.includes('Válida hasta 13 de diciembre de 2026.'));
});
