(function () {
  'use strict';

  const C = window.CotizaCalc;
  const CLAVE_ALMACENAMIENTO = 'cotizaoficios:v1';
  const VALIDEZ_POR_DEFECTO = '15';

  const formulario = document.getElementById('formulario');
  const listaItems = document.getElementById('lista-items');
  const contenedorErrores = document.getElementById('errores');
  const botonWhatsApp = document.getElementById('btn-whatsapp');
  const botonImprimir = document.getElementById('btn-imprimir');
  const botonNueva = document.getElementById('btn-nueva');
  const botonAgregar = document.getElementById('agregar-item');

  let intentoEnviar = false;
  let estado = cargarEstado() || estadoInicial();

  function hoyISO() {
    const hoy = new Date();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');
    return `${hoy.getFullYear()}-${mes}-${dia}`;
  }

  function nuevoItem() {
    const sufijo = Math.random().toString(36).slice(2, 7);
    return { id: `i${Date.now().toString(36)}${sufijo}`, descripcion: '', cantidad: '1', precio: '' };
  }

  function estadoInicial() {
    return {
      oficio: { profesional: '', oficio: '', telefono: '', ciudad: '' },
      cliente: { nombre: '', direccion: '' },
      fecha: hoyISO(),
      validezDias: VALIDEZ_POR_DEFECTO,
      consecutivo: 1,
      items: [nuevoItem()],
      descuentoPct: '0',
      aplicarIva: false,
      notas: '',
    };
  }

  function cargarEstado() {
    try {
      const bruto = window.localStorage.getItem(CLAVE_ALMACENAMIENTO);
      if (!bruto) {
        return null;
      }
      const datos = JSON.parse(bruto);
      const valido = Array.isArray(datos.items) && datos.oficio && datos.cliente;
      return valido ? { ...estadoInicial(), ...datos } : null;
    } catch (error) {
      console.warn('No se pudo leer el borrador guardado:', error);
      return null;
    }
  }

  function guardarEstado() {
    try {
      window.localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(estado));
    } catch (error) {
      console.warn('No se pudo guardar el borrador:', error);
    }
  }

  function el(etiqueta, propiedades = {}, hijos = []) {
    const nodo = document.createElement(etiqueta);
    Object.entries(propiedades).forEach(([clave, valor]) => {
      if (clave === 'texto') {
        nodo.textContent = valor;
      } else if (clave === 'clase') {
        nodo.className = valor;
      } else if (clave.startsWith('on')) {
        nodo.addEventListener(clave.slice(2).toLowerCase(), valor);
      } else {
        nodo.setAttribute(clave, valor);
      }
    });
    hijos.forEach((hijo) => nodo.append(hijo));
    return nodo;
  }

  function campo(texto, control, clase = 'campo') {
    return el('label', { clase }, [el('span', { texto }), control]);
  }

  function crearFila(item, numero) {
    const descripcion = el('input', {
      type: 'text',
      maxlength: '140',
      value: item.descripcion,
      'aria-label': `Descripción del trabajo ${numero}`,
      'data-item-id': item.id,
      'data-campo': 'descripcion',
    });
    const cantidad = el('input', {
      type: 'number',
      min: '0',
      step: 'any',
      inputmode: 'decimal',
      value: item.cantidad,
      'aria-label': `Cantidad del trabajo ${numero}`,
      'data-item-id': item.id,
      'data-campo': 'cantidad',
    });
    const precio = el('input', {
      type: 'number',
      min: '0',
      step: 'any',
      inputmode: 'numeric',
      value: item.precio,
      'aria-label': `Precio unitario del trabajo ${numero} en pesos`,
      'data-item-id': item.id,
      'data-campo': 'precio',
    });
    const subtotal = el('output', {
      clase: 'subtotal-linea',
      'data-subtotal-id': item.id,
      'aria-label': `Subtotal del trabajo ${numero}`,
    });
    const quitar = el('button', {
      type: 'button',
      clase: 'quitar',
      texto: 'Quitar',
      'aria-label': `Quitar trabajo ${numero}`,
      onclick: () => quitarItem(item.id),
    });
    return el('li', { clase: 'fila' }, [
      campo(`Trabajo ${numero}`, descripcion, 'campo campo-descripcion'),
      campo('Cantidad', cantidad),
      campo('Precio (COP)', precio),
      subtotal,
      quitar,
    ]);
  }

  function renderizarLista() {
    listaItems.replaceChildren(...estado.items.map((item, indice) => crearFila(item, indice + 1)));
  }

  function actualizarSubtotalesFila() {
    estado.items.forEach((item) => {
      const salida = listaItems.querySelector(`[data-subtotal-id="${item.id}"]`);
      if (salida) {
        salida.textContent = C.formatearCOP(C.lineaSubtotal(item));
      }
    });
  }

  function fijarTexto(id, valor) {
    document.getElementById(id).textContent = valor;
  }

  function tieneContenido(item) {
    return Boolean((item.descripcion || '').trim()) || C.leerNumero(item.precio) !== null;
  }

  function filaHoja(item) {
    return el('tr', {}, [
      el('td', { texto: (item.descripcion || '').trim() || '(sin descripción)' }),
      el('td', { texto: String(item.cantidad || '') }),
      el('td', { texto: C.formatearCOP(C.leerNumero(item.precio) || 0) }),
      el('td', { texto: C.formatearCOP(C.lineaSubtotal(item)) }),
    ]);
  }

  function pintarHoja(totales, fecha, validezTexto) {
    fijarTexto('hoja-numero', C.numeroCotizacion(fecha, estado.consecutivo));
    fijarTexto('hoja-fecha', `Fecha: ${C.fechaLarga(fecha)}`);
    fijarTexto('hoja-validez', `Válida hasta: ${validezTexto}`);
    fijarTexto('hoja-profesional', estado.oficio.profesional || '(sin nombre)');
    fijarTexto('hoja-oficio', estado.oficio.oficio);
    fijarTexto('hoja-contacto', [estado.oficio.telefono, estado.oficio.ciudad].filter(Boolean).join(' · '));
    fijarTexto('hoja-cliente', estado.cliente.nombre || '(sin nombre de cliente)');
    fijarTexto('hoja-direccion', estado.cliente.direccion);

    const cuerpo = document.getElementById('hoja-items');
    const filasConContenido = estado.items.filter(tieneContenido);
    if (filasConContenido.length === 0) {
      cuerpo.replaceChildren(el('tr', {}, [el('td', { colspan: '4', texto: 'Agrega trabajos para ver la cotización.' })]));
    } else {
      cuerpo.replaceChildren(...filasConContenido.map(filaHoja));
    }

    fijarTexto('hoja-subtotal', C.formatearCOP(totales.subtotal));
    document.getElementById('hoja-descuento-fila').hidden = totales.descuento === 0;
    fijarTexto('hoja-descuento', `-${C.formatearCOP(totales.descuento)}`);
    document.getElementById('hoja-iva-fila').hidden = !estado.aplicarIva;
    fijarTexto('hoja-iva', C.formatearCOP(totales.iva));
    fijarTexto('hoja-total', C.formatearCOP(totales.total));
    fijarTexto('hoja-notas', estado.notas);
    fijarTexto('barra-total', C.formatearCOP(totales.total));
  }

  function pintarErrores(errores) {
    const mostrar = intentoEnviar && errores.length > 0;
    contenedorErrores.hidden = !mostrar;
    if (mostrar) {
      contenedorErrores.replaceChildren(el('ul', {}, errores.map((mensaje) => el('li', { texto: mensaje }))));
    } else {
      contenedorErrores.replaceChildren();
    }
  }

  function construirTextoWhatsApp(totales, numero, validezTexto) {
    return C.textoWhatsApp({
      numero,
      profesional: estado.oficio.profesional || 'Sin nombre',
      oficio: estado.oficio.oficio,
      cliente: estado.cliente.nombre,
      items: estado.items,
      totales,
      validez: validezTexto,
      notas: estado.notas,
    });
  }

  function actualizarResumen() {
    const fecha = estado.fecha || hoyISO();
    const validezTexto = C.fechaLarga(C.fechaValidezISO(fecha, Number(estado.validezDias)));
    const numero = C.numeroCotizacion(fecha, estado.consecutivo);
    const totales = C.calcularTotales({
      items: estado.items,
      descuentoPct: estado.descuentoPct,
      aplicarIva: estado.aplicarIva,
    });
    const errores = C.validarCotizacion({ items: estado.items, descuentoPct: estado.descuentoPct });

    actualizarSubtotalesFila();
    pintarHoja(totales, fecha, validezTexto);
    pintarErrores(errores);

    botonWhatsApp.href = `https://wa.me/?text=${encodeURIComponent(construirTextoWhatsApp(totales, numero, validezTexto))}`;
    guardarEstado();
  }

  function renderizarTodo() {
    formulario.querySelectorAll('[data-grupo]').forEach((nodo) => {
      const { grupo, campo: nombreCampo } = nodo.dataset;
      const valor = grupo === 'raiz' ? estado[nombreCampo] : estado[grupo][nombreCampo];
      if (nodo.type === 'checkbox') {
        nodo.checked = Boolean(valor);
      } else {
        nodo.value = valor ?? '';
      }
    });
    renderizarLista();
    actualizarResumen();
  }

  function quitarItem(id) {
    estado = { ...estado, items: estado.items.filter((item) => item.id !== id) };
    renderizarLista();
    actualizarResumen();
  }

  function manejarCambio(evento) {
    const nodo = evento.target;
    const valor = nodo.type === 'checkbox' ? nodo.checked : nodo.value;
    if (nodo.dataset.itemId) {
      estado = {
        ...estado,
        items: estado.items.map((item) => (item.id === nodo.dataset.itemId ? { ...item, [nodo.dataset.campo]: valor } : item)),
      };
    } else if (nodo.dataset.grupo === 'raiz') {
      estado = { ...estado, [nodo.dataset.campo]: valor };
    } else if (nodo.dataset.grupo) {
      const grupo = nodo.dataset.grupo;
      estado = { ...estado, [grupo]: { ...estado[grupo], [nodo.dataset.campo]: valor } };
    } else {
      return;
    }
    actualizarResumen();
  }

  function validarAhora() {
    return C.validarCotizacion({ items: estado.items, descuentoPct: estado.descuentoPct });
  }

  // Descarga el PDF directamente (sin el diálogo de impresión del navegador).
  function descargarPdf() {
    const fecha = estado.fecha || hoyISO();
    const validezTexto = C.fechaLarga(C.fechaValidezISO(fecha, Number(estado.validezDias)));
    const numero = C.numeroCotizacion(fecha, estado.consecutivo);
    const totales = C.calcularTotales({
      items: estado.items,
      descuentoPct: estado.descuentoPct,
      aplicarIva: estado.aplicarIva,
    });
    const items = estado.items.filter(tieneContenido).map((item) => ({
      descripcion: (item.descripcion || '').trim() || '(sin descripción)',
      cantidad: item.cantidad,
      precio: C.leerNumero(item.precio) || 0,
      subtotal: C.lineaSubtotal(item),
    }));
    window.CotizaPdf.descargar(window.jspdf.jsPDF, {
      numero,
      fecha: C.fechaLarga(fecha),
      validezTexto,
      profesional: estado.oficio.profesional || '(sin nombre)',
      oficio: estado.oficio.oficio,
      contacto: [estado.oficio.telefono, estado.oficio.ciudad].filter(Boolean).join(' · '),
      cliente: estado.cliente.nombre,
      direccion: estado.cliente.direccion,
      items,
      totales,
      descuentoPct: estado.descuentoPct,
      aplicaIva: estado.aplicarIva,
      notas: estado.notas,
    }, C.formatearCOP, `${numero}.pdf`);
  }

  formulario.addEventListener('input', manejarCambio);
  formulario.addEventListener('change', manejarCambio);

  botonAgregar.addEventListener('click', () => {
    const nuevo = nuevoItem();
    estado = { ...estado, items: [...estado.items, nuevo] };
    renderizarLista();
    actualizarResumen();
    listaItems.querySelector(`[data-item-id="${nuevo.id}"][data-campo="descripcion"]`).focus();
  });

  botonWhatsApp.addEventListener('click', (evento) => {
    intentoEnviar = true;
    if (validarAhora().length > 0) {
      evento.preventDefault();
      actualizarResumen();
    }
  });

  botonImprimir.addEventListener('click', () => {
    intentoEnviar = true;
    actualizarResumen();
    if (validarAhora().length === 0) {
      if (window.jspdf && window.CotizaPdf) {
        descargarPdf();
      } else {
        window.print();
      }
    }
  });

  botonNueva.addEventListener('click', () => {
    const confirmar = window.confirm('¿Empezar una cotización nueva? Se borran los trabajos y el cliente actuales.');
    if (!confirmar) {
      return;
    }
    estado = {
      ...estado,
      fecha: hoyISO(),
      consecutivo: estado.consecutivo + 1,
      cliente: { nombre: '', direccion: '' },
      items: [nuevoItem()],
      descuentoPct: '0',
      aplicarIva: false,
      notas: '',
    };
    intentoEnviar = false;
    renderizarTodo();
  });

  renderizarTodo();
})();
