'use strict';

function botonesDoc(x) {
    const b = (t, op, clase = 'principal') => boton(t, op, x.id, clase);
    const propio = datos.rol === 'CLIENTE';
    if (x.tipo === 'COTIZACION') {
        if (x.recotizable) return b('Volver a cotizar','recotizar');
        if (x.estado === 'OFERTADA' && propio) {
            const enLinea = mediosWeb().length > 0;
            return (enLinea ? b('Aceptar y pagar en línea', 'aceptarPagar') : '') +
                b('Reservar y pagar al recoger', 'aceptar', enLinea ? 'suave' : 'principal') +
                b('Rechazar', 'rechazar', 'enlace');
        }
        if (x.estado === 'EN_REVISION' && permite())
            return b('Aprobar', 'aprobar') + b('Devolver al asesor', 'devolver', 'suave');
        if (['PENDIENTE', 'DEVUELTA'].includes(x.estado) && permite('ASESOR_COMERCIAL'))
            return b('Preparar oferta', 'ofertar') + b('Cancelar', 'cancelar', 'enlace');
        if (x.estado === 'PENDIENTE' && propio) return b('Cancelar solicitud', 'cancelar', 'suave');
    }
    if (x.tipo === 'PEDIDO') {
        if (x.pagoWebLocal && !datos.pagoWeb) return '';
        const cajero = datos.rol === 'CAJERO';
        const sinPago = ['PENDIENTE', 'PREPARADO'].includes(x.estado);
        let html = '';
        if (x.loteVencido && permite('ALMACENERO'))
            html += b('Reasignar lotes vigentes', 'reasignarLotes', 'suave');
        if (['PENDIENTE', 'PAGADO_POR_PREPARAR'].includes(x.estado) && permite('ALMACENERO') && !x.loteVencido)
            html += b('Confirmar preparación', 'preparar');
        if (cajero && x.estado === 'PREPARADO' && !x.loteVencido)
            html += datos.caja.length
                ? b('Cobrar y entregar', 'cobrarEntregar') + b('Solo cobrar', 'cobrar', 'suave')
                : b('Abrir caja para cobrar','abrirPedido');
        if (x.estado === 'PAGADO' && (cajero || datos.rol === 'ALMACENERO') && !x.loteVencido)
            html += b('Confirmar entrega', 'entregar');
        if (sinPago && (cajero || propio || permite())) html += b('Cancelar pedido', 'cancelar', 'enlace');
        return html;
    }
    return '';
}
const nombresEstado = {
    PENDIENTE: 'Pendiente', EN_REVISION: 'Requiere aprobación', DEVUELTA: 'Revisar propuesta',
    OFERTADA: 'Oferta disponible', ACEPTADA: 'Aceptada', PREPARADO: 'Listo para recoger',
    PAGADO_POR_PREPARAR: 'Pagado · en preparación', PAGADO: 'Pagado · listo para recoger',
    ENTREGADO: 'Entregado', PAGADA: 'Pagada', VENCIDA: 'Vencida', CANCELADO: 'Cancelado',
    CANCELADA: 'Cancelada', RECHAZADA: 'Rechazada'
};
const nombreMedio = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta', YAPE_PLIN: 'Yape o Plin', YAPE: 'Yape', PLIN: 'Plin' };
const medioDoc = (x) => esc(nombreMedio[x.medio] || x.medio || '—');
// La preparación y el cobro pueden ocurrir en distinto orden.
function situacionPedido(x) {
    const preparacion = ['PENDIENTE','PAGADO_POR_PREPARAR'].includes(x.estado);
    const listo = ['PREPARADO','PAGADO'].includes(x.estado);
    const pedido = x.loteVencido ? 'En revisión de Almacén' : preparacion ? 'Por preparar' : listo ? 'Listo para recoger' : nombresEstado[x.estado] || x.estado;
    const pendiente = ['PENDIENTE','PREPARADO'].includes(x.estado);
    const deshabilitado = x.pagoWebLocal && !datos.pagoWeb;
    const pago = deshabilitado ? 'Pago web deshabilitado' :
        pendiente ? (datos.rol==='CLIENTE' ? 'Al recoger' : 'Por cobrar') :
        ['PAGADO_POR_PREPARAR','PAGADO','ENTREGADO'].includes(x.estado) ? 'Pagado' : 'No aplica';
    return {pedido, pago,
        clasePedido: x.loteVencido || preparacion ? 'aviso' : listo ? 'listo' : x.estado==='CANCELADO' ? 'off' : '',
        clasePago: deshabilitado || pendiente ? 'aviso' : pago==='Pagado' ? '' : 'neutro'};
}
function textoEstado(texto, clase) {
    return '<span class="estado ' + clase + '">' + esc(texto) + '</span>';
}
function estadoDoc(x) {
    const estilo = ['CANCELADA','CANCELADO','RECHAZADA','VENCIDA'].includes(x.estado)
        ? 'off' : ['PENDIENTE','DEVUELTA','EN_REVISION'].includes(x.estado) ? 'aviso' : '';
    if (x.tipo==='VENTA' && datos.rol==='CLIENTE') {
        const pedido = relacionado(x,'PEDIDO');
        if (pedido && (!x.pagoWebLocal || datos.pagoWeb)) {
            const situacion = pedido.loteVencido ? 'En revisión de Almacén' : pedido.estado==='ENTREGADO' ? 'Entregada' :
                pedido.estado==='PAGADO' ? 'Lista para recoger' : 'En preparación';
            return `<span class="estado">${situacion}</span>`;
        }
    }
    if (x.pagoWebLocal && !datos.pagoWeb) return '<span class="estado aviso">Pago web deshabilitado</span>';
    if (x.loteVencido) return textoEstado('En revisión de Almacén','aviso');
    const texto = x.tipo === 'PEDIDO' && x.estado === 'PENDIENTE' ? 'Por preparar' : nombresEstado[x.estado];
    return `<span class="estado ${estilo}">${esc(texto || x.estado)}</span>`;
}
// El almacén necesita el lote de cada unidad. El comprador ve la cantidad de cada presentación.
function agruparLineas(lineas) {
    const grupos = new Map();
    for (const l of lineas) {
        const clave = JSON.stringify([l.pres,l.nombre,l.formato,l.precio,l.descuento || 0]);
        if (!grupos.has(clave)) grupos.set(clave,{...l, cantidad:0});
        grupos.get(clave).cantidad += Number(l.cantidad);
    }
    return [...grupos.values()];
}
function subtotalLinea({cantidad, precio, descuento}) {
    return cantidad * (centimos(precio) - centimos(descuento ?? 0));
}

function desglose(x) {
    if (datos.rol==='ALMACENERO' && x.tipo==='PEDIDO') {
        const filas = x.lineas.map(l=>[
            `<b>${esc(l.nombre)}</b><span class="segunda">${esc(l.formato)}</span>`,
            esc(l.lote || 'Sin lote'), fechaCorta(l.vence), `<b>${l.cantidad}</b>`
        ]);
        return '<div class="lineas-doc">'+tabla(['Producto','Lote','Vence','Cant.'],filas)+'</div>';
    }
    const lotes = permite('ALMACENERO') && x.tipo==='PEDIDO';
    const lineas = lotes ? x.lineas : agruparLineas(x.lineas);
    const descuento = lineas.some(l => l.descuento > 0);
    return '<div class="lineas-doc">' + tabla(
        ['Producto', 'Presentación', 'Cant.', 'Precio unit.', ...(descuento ? ['Desc. unit.'] : []), 'Subtotal'],
        lineas.map((l) => [
            `<b>${esc(l.nombre)}</b>` + (l.lote && lotes
                ? `<span class="segunda">Lote ${esc(l.lote)} · ${esc(l.vence || 'Sin fecha')}</span>` : ''),
            esc(l.formato), l.cantidad, soles(l.precio), ...(descuento ? [soles(l.descuento || 0)] : []),
            '<b>' + enSoles(subtotalLinea(l)) + '</b>'
        ])
    ) + '</div>';
}

function campoSolicitud(valor='') {
    return `<label class="campo-solicitud">
        <span>Descripción de la solicitud <small>(opcional)</small><small data-contador>${valor.length}/500</small></span>
        <textarea class="form-control" name="descripcion" data-solicitud maxlength="500" rows="2"
            placeholder="Ej. Necesito los guantes en talla M y las gasas en sobres individuales.">${esc(valor)}</textarea>
    </label>`;
}

function descripcionSolicitud(x) {
    return x.tipo==='COTIZACION' && x.descripcion
        ? `<div class="nota-solicitud"><b>${x.canal==='COMERCIAL'?'Nota de la oferta':'Descripción de la solicitud'}</b><div>${esc(x.descripcion)}</div></div>` : '';
}

function volverACotizar(id) {
    const x = datos.movimientos.find(d=>d.id===id && d.tipo==='COTIZACION');
    if (!x?.recotizable) return aviso('Actualiza el listado y revisa la cotización.',true);
    let disponibles = 0;
    const filas = x.lineas.map(l=>{
        const actual = formato(l.pres);
        const anterior = centimos(l.precio)-centimos(l.descuento || 0);
        const nombre = `<strong>${esc(l.nombre)}</strong><span class="segunda">${esc(l.formato)}</span>`;
        if (!actual || !(actual.precio>0) || !actual.cotizable)
            return `<div class="fila-cot retirada"><div>${nombre}</div><span>Fuera de catálogo</span></div>`;
        disponibles++;
        const precio = centimos(actual.precio);
        return `<div class="fila-cot" data-pres="${l.pres}">
            <label><input type="checkbox" checked data-incluir>
                <span>${nombre}<span class="segunda">${anterior===precio?'':'Anterior '+enSoles(anterior)+' · '}Actual ${enSoles(precio)} c/u</span></span>
            </label>
            <input class="form-control" type="number" data-cantidad-cot min="1" max="99999" required
                aria-label="Cantidad de ${esc(l.nombre)}, ${esc(l.formato)}" inputmode="numeric" value="${l.cantidad}">
            <b data-importe></b>
        </div>`;
    }).join('');
    if (!disponibles) return aviso('Las presentaciones de esta cotización ya no están en el catálogo.',true);
    modal.innerHTML = `<form data-form="recotizar" data-origen="${x.id}">
        <div class="fila"><h3 id="titulo">Volver a cotizar</h3>${accionIcono('cerrarModal','cerrar','Cerrar')}</div>
        <p><b>${esc(x.codigo)}</b> · ${datos.rol==='CLIENTE'?fechaCorta(x.fecha):esc(x.cliente)}</p>
        <p class="segunda">Elige qué incluir y ajusta las cantidades. El asesor revisará los precios y descuentos.</p>
        <div class="lineas-cot">${filas}</div>
        ${campoSolicitud()}
        <div class="fila importe" aria-live="polite">Total de referencia <b data-total></b></div>
        <div id="error" hidden role="alert"></div>
        <div class="acciones">${boton('Volver al detalle','verDocumento',id,'enlace')}${enviar('Enviar solicitud')}</div>
    </form>`;
    const form = modal.querySelector('form');
    revisarRecotizacion(form);
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    form.querySelector('[data-incluir], [data-op=verDocumento]').focus({preventScroll:true});
}

function revisarRecotizacion(form) {
    const items = [];
    const p = {accion:'recotizar',id:form.dataset.origen};
    const descripcion = form.querySelector('[data-solicitud]')?.value?.trim();
    if (descripcion) p.descripcion = descripcion;
    let total = 0, valido = true;
    for (const fila of form.querySelectorAll('[data-pres]')) {
        const id = Number(fila.dataset.pres);
        const cantidad = fila.querySelector('[data-cantidad-cot]');
        const importe = fila.querySelector('[data-importe]');
        cantidad.disabled = !fila.querySelector('[data-incluir]').checked;
        importe.textContent = '—';
        if (cantidad.disabled) continue;
        if (!cantidad.validity.valid) {
            valido = false;
            continue;
        }
        const precio = centimos(formato(id).precio);
        const n = cantidad.valueAsNumber;
        p['visto_'+id] = (precio/100).toFixed(2);
        items.push(id+':'+n);
        importe.textContent = enSoles(precio*n);
        total += precio*n;
    }
    form.querySelector('[data-total]').textContent = valido ? enSoles(total) : '—';
    form.querySelector('[type=submit]').disabled = !items.length || !valido;
    return items.length && valido ? {...p,items:items.join(',')} : null;
}


function verDocumento(id, mensaje='') {
    const x = datos.movimientos.find((d) => d.id === id);
    if (!x) return aviso('Actualiza el listado para consultar el registro.', true);
    const cliente = datos.rol === 'CLIENTE';
    const tipo = { COTIZACION: 'Cotización', PEDIDO: 'Pedido', VENTA: cliente ? 'Compra' : 'Venta' }[x.tipo];
    const almacen = datos.rol==='ALMACENERO' && x.tipo==='PEDIDO';
    const solicitud = x.tipo==='COTIZACION' && ['PENDIENTE','DEVUELTA','EN_REVISION'].includes(x.estado);
    const paso = cliente && !x.loteVencido && x.tipo === 'PEDIDO' && (!x.pagoWebLocal || datos.pagoWeb) && {
        PENDIENTE: 'Espera la confirmación de recojo antes de ir a la tienda.',
        PAGADO_POR_PREPARAR: 'Ya pagaste. Espera a que el pedido esté listo para recoger.',
        PREPARADO: 'Paga en Caja y muestra tu código al recoger.',
        PAGADO: 'Muestra tu código al recoger el pedido.'
    }[x.estado];
    modal.innerHTML = `<div class="detalle-doc">
        <div class="fila"><h3 id="titulo">${tipo} ${esc(x.codigo)}</h3>${accionIcono('cerrarModal','cerrar','Cerrar')}</div>
        ${mensaje ? `<div class="hecho-doc" role="status">${icono('check',20)}${esc(mensaje)}</div>` : ''}
        ${fichaDocumento(x)}
        ${descripcionSolicitud(x)}
        ${cliente ? progresoPedido(x) : ''}
        ${desglose(x)}
        ${almacen ? '' : `<div class="fila importe"><span>${x.descuento ? 'Regular ' + soles(x.total + x.descuento) + ' · Ahorro ' + soles(x.descuento) : ''}</span>
        <b>${solicitud?'Total de referencia':'Total'} ${soles(x.total)}</b></div>`}
        ${almacen ? (!x.loteVencido && x.estado==='PREPARADO'?'<p class="paso-pedido">Caja debe registrar el cobro antes de la entrega.</p>':'') : resumenPago(x)}
        ${x.loteVencido && permite('ALMACENERO') ? '<p class="paso-pedido bajo">Hay lotes vencidos asignados a este pedido. Reasigna lotes vigentes antes de preparar o entregar.</p>' : ''}
        ${x.loteVencido && !permite('ALMACENERO') ? '<p class="paso-pedido bajo">Espera la confirmación de Almacén antes del recojo.</p>' : ''}
        ${paso ? '<p class="paso-pedido">' + paso + '</p>' : ''}
        ${avisoTicket(x)}
        ${historialDocumento(x)}<div id="error" hidden role="alert"></div>
        <div class="acciones">
            ${x.tipo==='COTIZACION' ? accionOferta(x) : accionTicket(x)}
            ${cliente && x.tipo==='VENTA' && relacionado(x,'PEDIDO')?.estado==='ENTREGADO'?boton('Volver a comprar','repetirCompra',x.id,'principal'):''}
            ${enlacesDoc(x)}
            ${botonesDoc(x)}
            ${mensaje ? boton('Listo','cerrarModal','','suave') : ''}</div></div>`;
    if (!modal.open) modal.showModal();
    else modal.querySelector('[data-op=cerrarModal]').focus();
    modal.scrollTop = 0;
}
const paraRecojo = (x) => !x.loteVencido && x.tipo === 'PEDIDO' && (!x.pagoWebLocal || datos.pagoWeb) && ['PREPARADO', 'PAGADO'].includes(x.estado);
function canalPedido(x) {
    return x.canal==='COMERCIAL' || x.canal==='POS' ? 'Mostrador' : 'Web';
}
function resultadoDocs(tipo) {
    const todos = seleccionarDocs(tipo);
    const termino = textoPlano(filtro.texto);
    const invalido = filtrosDoc.hasta && filtrosDoc.desde > filtrosDoc.hasta;
    const docs = invalido ? [] : todos.filter(x=>coincideDoc(x,termino));
    const n = todos.length;
    const conteo = (docs.length === n ? '' : docs.length + ' de ') + n + (n === 1 ? ' registro' : ' registros');
    return {docs, n, conteo, termino, invalido};
}
function filasDocumentos(tipo, {docs, termino, invalido} = resultadoDocs(tipo)) {
    const enCaja = tipo === 'CAJA';
    const cliente = datos.rol === 'CLIENTE';
    if (invalido)
        return vacio('La fecha inicial debe ser anterior o igual a la final.');
    const prioridad = {
        ALMACENERO: ['PAGADO_POR_PREPARAR','PENDIENTE','PAGADO'],
        CAJERO: ['PREPARADO','PAGADO','PENDIENTE'],
        ASESOR_COMERCIAL: ['DEVUELTA','PENDIENTE'], ADMINISTRADOR: ['EN_REVISION']
    }[datos.rol] || [];
    const orden = (x) => {
        // Mostrador con personas esperando en tienda. Cada grupo conserva el orden de llegada.
        if (datos.rol==='ALMACENERO' && x.canal==='COMERCIAL' && estadoCoincide(x,'PREPARACION')) return -1;
        return prioridad.includes(x.estado) ? prioridad.indexOf(x.estado) : prioridad.length;
    };
    if (prioridad.length && !enCaja) docs.sort((a,b) =>
        orden(a) - orden(b) || (orden(a)<prioridad.length ? a.id-b.id : b.id-a.id));
    if (enCaja) docs.sort((a,b)=>a.id-b.id);
    const tam = 10;
    filtro.pagina = Math.min(filtro.pagina, Math.ceil(docs.length / tam) || 1);
    const titulos = ['Código'];
    if (!enCaja) titulos.push('Fecha');
    if (!cliente) titulos.push('Cliente');
    if (tipo === 'COTIZACION') titulos.push('Vigencia');
    if (tipo === 'VENTA') titulos.push('Método de pago');
    const almacen = datos.rol==='ALMACENERO' && tipo==='PEDIDO';
    const pedido = tipo === 'PEDIDO';
    // Si todas las ventas del filtro están pagadas basta con indicarlo en la suma.
    const todasPagadas = tipo === 'VENTA' && !cliente &&
        docs.every(x=>x.estado==='PAGADA' && (!x.pagoWebLocal || datos.pagoWeb));
    if (pedido) titulos.push('Pedido', 'Pago');
    else if (!todasPagadas) titulos.push(enCaja ? 'Pago' : 'Estado');
    titulos.push(almacen ? 'Líneas' : 'Total', 'Acciones');
    const filas = docs.slice((filtro.pagina - 1) * tam, filtro.pagina * tam).map((x) => {
        const situacion = pedido || enCaja ? situacionPedido(x) : null;
        const pago = situacion ? textoEstado(situacion.pago, situacion.clasePago) : '';
        const estado = pedido ? textoEstado(situacion.pedido, situacion.clasePedido) : enCaja ? pago : estadoDoc(x);
        const origen = x.origen && !enCaja ? '<span class="segunda origen-doc">De ' + esc(x.origen) + '</span>' : '';
        const canal = (pedido || enCaja) && !cliente
            ? `<span class="segunda${x.canal==='COMERCIAL'?' origen-tienda':''}">${canalPedido(x)} · ${esc(x.fecha.slice(11,16))}</span>`
            : x.pagoWebLocal && !enCaja && !pedido ? '<span class="segunda">Pago en línea</span>' : '';
        const nombreMovil = (pedido || enCaja) && !cliente ? `<span class="cliente-doc">${esc(x.cliente)}</span>` : '';
        const medio = enCaja && x.estado === 'PAGADO' ? '<span class="segunda">' +
            (x.pagoWebLocal ? 'En línea · ' : '') + medioDoc(x) + '</span>' : '';
        const fila = ['<b>' + esc(x.codigo) + '</b>' + origen + canal +
            '<span class="estado-movil">' + nombreMovil + (todasPagadas ? medioDoc(x) : estado) + (pedido ? pago : '') + medio + '</span>'];
        if (!enCaja) fila.push(fechaCorta(x.fecha));
        if (!cliente) fila.push(`<span class="cliente-doc" title="${esc(x.cliente)}">${esc(x.cliente)}</span>`);
        if (tipo === 'COTIZACION') fila.push(x.vence ? fechaCorta(x.vence) : '—');
        if (tipo === 'VENTA') fila.push(medioDoc(x));
        if (!todasPagadas) fila.push(estado + medio);
        if (pedido) fila.push(pago);
        fila.push('<b>' + (almacen ? x.lineas.length : soles(x.total)) + '</b>',
            boton('Ver detalle', 'verDocumento', x.id, 'enlace'));
        return fila;
    });
    const ventas = tipo==='VENTA' ? docs.filter(x=>x.estado==='PAGADA') : [];
    const resumen = docs.length && tipo==='VENTA'
        ? `<div class="suma-doc">${cliente?'Total de compras':todasPagadas?'Total de ventas pagadas':'Total de ventas'} · <b>${enSoles(ventas.reduce((a,x)=>a+centimos(x.total),0))}</b></div>` : '';
    return resumen + tabla(titulos, filas, termino || Object.values(filtrosDoc).some(Boolean) ? 'Sin coincidencias.' : enCaja ? 'No hay pedidos listos para recoger.' : 'Aún no hay registros.')
        + (docs.length > tam ? numeracion(docs.length, tam) : '');
}
function documentos(tipo) {
    const caja = tipo === 'CAJA';
    const titulos = { COTIZACION: 'Solicitudes y ofertas', VENTA: 'Ventas registradas',
        PEDIDO: datos.rol === 'ALMACENERO' ? 'Pedidos por preparar e historial' : 'Pedidos para recojo',
        CAJA: 'Pedidos listos para recoger' };
    const resultado = resultadoDocs(tipo);
    const {n,conteo} = resultado;
    return `<section class="registros">
        <div class="fila"><h3>${tipo==='VENTA' && datos.rol==='CLIENTE'?'Historial de compras':titulos[tipo]}</h3><span id="conteo-doc" aria-live="polite">${conteo}</span></div>
        ${tipo === 'COTIZACION' ? '<p>Las ofertas duran 7 días. El stock se reserva al aceptarlas.</p>' : ''}
        ${atajosDeTrabajo(tipo)}
        ${n ? herramientasDocs(tipo) : ''}
        ${!n && datos.rol==='CLIENTE' ? `<div class="inicio-vacio">${boton(tipo==='VENTA'?'Ver mis pedidos':'Explorar catálogo','ver',tipo==='VENTA'?'Pedidos':'Catálogo','suave')}</div>` : ''}
        <div id="filas-doc" data-tipo="${tipo}">${filasDocumentos(tipo,resultado)}</div></section>`;
}

const efectivoEsperado = (c) => centimos(c.inicial) + centimos(c.cobros);
function diferenciaCaja(c, contado) {
    const diferencia = centimos(contado) - efectivoEsperado(c);
    return diferencia === 0
        ? 'Caja cuadrada'
        : (diferencia < 0 ? 'Faltante · ' : 'Sobrante · ') + enSoles(Math.abs(diferencia));
}
// El cajero indica cuánto recibió. La opción de importe exacto requiere una acción explícita.
function totalDelCobro(form) {
    const total = form.elements.namedItem('totalCobro');
    if (total) return Number(total.value);
    const id = Number(form.elements.namedItem('id').value);
    return datos.movimientos.find(x=>x.id===id)?.total || 0;
}

function revisarCobro(form) {
    const efectivo = form.elements.namedItem('pago');
    const referencia = form.elements.namedItem('referencia');
    let valido = false;
    if (efectivo) {
        const vuelto = centimos(efectivo.value) - centimos(totalDelCobro(form));
        valido = efectivo.validity.valid && efectivo.value!=='' && vuelto>=0;
        $('vuelto').textContent = efectivo.value==='' ? '' : !efectivo.validity.valid
            ? 'Ingresa un importe válido.' : vuelto<0 ? 'Faltan '+enSoles(-vuelto) : 'Vuelto · '+enSoles(vuelto);
    } else if (referencia) valido = referencia.validity.valid;
    form.querySelector('[type=submit]').disabled = !valido;
    return valido;
}

function controlTurno(c) {
    if (!c) return '';
    return `<input type="hidden" name="turno" value="${c.id}">
        <input type="hidden" name="operaciones" value="${c.operaciones}">
        <input type="hidden" name="efectivo" value="${c.cobros.toFixed(2)}">
        <input type="hidden" name="digitales" value="${c.digitales.toFixed(2)}">`;
}

function confirmarCierre(form) {
    const turno = datos.caja[0];
    const contado = form.elements.namedItem('monto').value;
    if (!turno || !form.reportValidity()) return false;
    return window.confirm(`¿Cerrar el turno ${turno.id}?\nEfectivo esperado  ${enSoles(efectivoEsperado(turno))}\nEfectivo contado  ${soles(contado)}\n${diferenciaCaja(turno, contado)}`);
}

function camposCobro(medio, total) {
    if (medio === 'EFECTIVO')
        return (
            dinero('pago', 'Efectivo recibido (S/)') +
            opcionesEfectivo(total) + '<strong id="vuelto" aria-live="polite"></strong>'
        );
    return (
        campo(
            'referencia',
            'Código de operación',
            '',
            'text',
            'required minlength="3" maxlength="40" autocomplete="off" pattern="[a-zA-Z0-9_\\-]{3,40}" title="Usa de 3 a 40 letras, números o guiones."'
        ) +
        '<p>Verifica el abono de ' +
        soles(total) +
        ' en el terminal o la aplicación antes de registrarlo. Ingresa solo el código de la operación.</p>'
    );
}
function caja() {
    const c = datos.caja[0],
        ultimo = datos.ultimoCierre?.[0];
    return `<div class="caja-grid"><section><div class="fila"><h3>Turno de caja</h3><span class="estado ${c ? '' : 'neutro'}">${c ? 'Abierta' : 'Cerrada'}</span></div>
    ${c ? `<div class="renglon">Fondo inicial <b>${soles(c.inicial)}</b></div><div class="renglon">Cobros en efectivo <b>${soles(c.cobros)}</b></div><div class="renglon">Cobros digitales <b>${soles(c.digitales || 0)}</b></div><div class="renglon saldo">Efectivo esperado <b>${enSoles(efectivoEsperado(c))}</b></div>` : ''}
    <form class="caja" data-form="${c ? 'cerrar' : 'abrir'}">${controlTurno(c)}${dinero('monto', c ? 'Efectivo contado (S/)' : 'Monto inicial (S/)')}${c ? '<output id="diferencia" aria-live="polite"></output>' : ''}${enviar(c ? 'Cerrar caja' : 'Abrir caja')}</form>
    ${
        !c && ultimo
            ? `<div class="cierre"><b>Último cierre · ${esc(ultimo.cierre)}</b>
        <div class="renglon">Efectivo esperado <b>${enSoles(efectivoEsperado(ultimo))}</b></div>
        <div class="renglon">Efectivo contado <b>${soles(ultimo.contado)}</b></div>
        <div class="renglon">Cobros digitales <b>${soles(ultimo.digitales)}</b></div>
        <strong>${diferenciaCaja(ultimo, ultimo.contado)}</strong></div>`
            : ''
    }</section>
    ${documentos('CAJA')}</div>`;
}
// Los campos de ejemplo no tienen name y nunca se serializan.
function mediosWeb() {
    if (!datos.pagoWeb) return [];
    const disponibles = datos.mediosTienda || [];
    return [
        ...(disponibles.includes('YAPE_PLIN') ? ['YAPE', 'PLIN'] : []),
        ...(disponibles.includes('TARJETA') ? ['TARJETA'] : [])
    ];
}
function camposWeb(medio) {
    const ejemplo = (campo, etiqueta, valor, maximo, modo = 'numeric') =>
        `<label>${etiqueta}<input class="form-control" data-ejemplo="${campo}" placeholder="${valor}"
        autocomplete="off" maxlength="${maximo}" inputmode="${modo}"
        type="${campo==='cvv' ? 'password' : 'text'}" required></label>`;
    if (medio !== 'TARJETA') return `<div class="billetera-web">
        ${digitosBilletera('celular', 'Celular de ' + nombreMedio[medio], '900000000')}
        ${digitosBilletera('codigo', 'Código de aprobación', medio === 'YAPE' ? '123456' : '654321')}</div>`;
    return `<div class="pago-tarjeta">
        <div class="muestra-plastico">
            <div class="vista-tarjeta" aria-hidden="true" data-red="">
                <div class="cara-tarjeta anverso-nm">
                    <svg class="grabado-nm" viewBox="0 0 320 202" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width=".55">
                        ${Array.from({length:32},(_,i)=>`<path d="M${-80+i*5} 212 C144 ${206-i*6} 185 ${200+i*4} 335 ${-80+i*6}"/>`).join('')}
                    </svg>
                    <div class="cab-plastico">
                        <span class="emisor-nm"><svg viewBox="0 0 32 32" fill="none"><rect x="1.5" y="1.5" width="29" height="29" rx="8" stroke="currentColor" stroke-width="2"/><path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6Z" fill="currentColor"/></svg>North Medical</span>
                        <img class="red-visa" src="assets/pagos/visa.svg" alt="">
                        <img class="red-mc" src="assets/pagos/mastercard.svg" alt="">
                    </div>
                    <div class="tecnologia-nm">
                        <svg class="chip-tarjeta" viewBox="0 0 44 33" fill="none" stroke="#74521d" stroke-width=".8">
                            <rect x=".5" y=".5" width="43" height="32" rx="6"/>
                            <rect x="14" y="7.5" width="16" height="18" rx="4"/>
                            <path d="M1 11h13M1 22h13M30 11h13M30 22h13M11 0v4l5 4M33 0v4l-5 4M11 33v-4l5-4M33 33v-4l-5-4"/>
                        </svg>
                        <svg class="ondas-nm" viewBox="0 0 26 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2">
                            <path d="M3 10q3 4 0 8M8 7q5 7 0 14M13 4q7 10 0 20M18 1.5q9 12.5 0 25"/>
                        </svg>
                    </div>
                    <div id="numero-vista">•••• •••• •••• ••••</div>
                    <div class="pie-plastico">
                        <span>Titular<b id="titular-vista">NOMBRE APELLIDO</b></span>
                        <span>Vence<b id="vence-vista">MM/AA</b></span>
                    </div>
                </div>
                <div class="cara-tarjeta reverso-nm">
                    <div class="banda-nm"></div><div class="firma-nm"><span>CVV</span><b>•••</b></div>
                    <span>North Medical</span>
                </div>
            </div>
            <span class="marca-detectada" role="status"></span>
        </div>
        <div>${ejemplo('numero', 'Número de tarjeta', '4242 4242 4242 4242', 19)}
        ${ejemplo('titular', 'Titular', 'ANA TORRES', 100, 'text')}
        <div class="campos-web">${ejemplo('vence', 'Vencimiento', 'MM/AA', 5)}
        ${ejemplo('cvv', 'CVV', '123', 3)}</div></div></div>`;
}

// La red solo controla la presentación local. El formulario no envía datos de tarjeta.
function redPorNumero(numero) {
    if (numero.startsWith('4')) return 'visa';
    const prefijo = numero.slice(0,4);
    if (/^5[1-5]/.test(numero) ||
        (Number(prefijo.padEnd(4,'0')) >= 2221 && Number(prefijo.padEnd(4,'9')) <= 2720)) return 'mastercard';
    return '';
}

function actualizarTarjeta() {
    if (!$('numero-vista')) return;
    const valor = clave => modal.querySelector(`[data-ejemplo="${clave}"]`).value;
    const numero = valor('numero');
    const red = redPorNumero(numero);
    modal.querySelector('.vista-tarjeta').dataset.red = red;
    const avisoRed = modal.querySelector('.marca-detectada');
    const marca = {visa:'Visa', mastercard:'Mastercard'}[red] ||
        (numero.length >= 4 ? 'Marca no admitida' : '');
    if (avisoRed.textContent !== marca) avisoRed.textContent = marca;
    $('numero-vista').textContent = '•••• •••• •••• ' + numero.slice(12,16).padEnd(4,'•');
    $('titular-vista').textContent = valor('titular').toUpperCase() || 'NOMBRE APELLIDO';
    $('vence-vista').textContent = valor('vence') || 'MM/AA';
}


function pagoWeb(x) {
    const medios = mediosWeb();
    const logos = { YAPE: 'yape.svg', PLIN: 'plin.png' };
    return `<fieldset class="medios-web"><legend>Elige cómo pagar</legend>
        ${medios.map((m,i) => `<label><input type="radio" name="medio" value="${m}" ${i ? '' : 'checked'}>
        ${m==='TARJETA' ? icono('tarjeta',20) : `<img src="assets/pagos/${logos[m]}" alt="">`}${nombreMedio[m]}</label>`).join('')}</fieldset>
        <div id="datos-web">${camposWeb(medios[0])}</div>`;
}


const filtrosDoc = {estado:'',desde:'',hasta:'',medio:''};
function reiniciarFiltrosDoc() {
    Object.assign(filtrosDoc,{estado:'',desde:'',hasta:'',medio:''});
    filtro.texto = '';
    filtro.pagina = 1;
}
function refrescarDocs() {
    reflejarAtajos();
    filtro.pagina = 1;
    const filas = $('filas-doc'), tipo = filas.dataset.tipo;
    const resultado = resultadoDocs(tipo);
    $('conteo-doc').textContent = resultado.conteo;
    filas.innerHTML = filasDocumentos(tipo,resultado);
}
function esMostrador(x) {
    return x?.tipo==='PEDIDO' && x.canal==='POS' && x.estado==='ENTREGADO';
}
function seleccionarDocs(tipo){
    // El movimiento interno da trazabilidad al stock. La compra directa se consulta en Ventas.
    if (tipo==='PEDIDO') return datos.movimientos.filter(x=>x.tipo==='PEDIDO' && !esMostrador(x));
    return datos.movimientos.filter(x=>tipo==='CAJA'?paraRecojo(x):x.tipo===tipo);
}
function herramientasDocs(tipo) {
    const docs = seleccionarDocs(tipo);
    const caja = tipo==='CAJA';
    const cliente = datos.rol==='CLIENTE';
    const opciones = (k,nombre,items,etiquetas) => `<select class="form-select" data-filtro-doc="${k}" aria-label="${nombre}">
        <option value="">${nombre}</option>${[...new Set(items.filter(Boolean))].map(v=>`<option value="${esc(v)}"
        ${filtrosDoc[k]===v?'selected':''}>${esc(etiquetas[v]||v)}</option>`).join('')}</select>`;
    const fecha = (k,nombre) => `<label>${nombre}<input class="form-control" type="date" data-filtro-doc="${k}" value="${esc(filtrosDoc[k])}"></label>`;
    return `<div class="registro-filtros">
        ${buscar('buscar-doc',cliente?'Código o producto':'Código, cliente o producto',filtro.texto)}
        ${tipo==='VENTA'?opciones('medio','Todos los medios',docs.map(x=>x.medio),nombreMedio):
          opciones('estado', caja?'Todos los pagos':'Todos los estados',tipo==='PEDIDO' ? ['PREPARACION','RECOJO',...docs.map(x=>x.estado),'ENTREGADO'] : caja ? ['PREPARADO','PAGADO'] : [...(docs.some(x=>x.recotizable)?['RECOTIZAR']:[]),...docs.map(x=>x.estado),'PENDIENTE','OFERTADA',...(cliente?['ACEPTADA']:['DEVUELTA','EN_REVISION'])],
              caja?{PREPARADO:'Por cobrar',PAGADO:'Pagado'}:tipo==='PEDIDO'?{...nombresEstado,PREPARACION:'Pendientes de preparación',RECOJO:'Listos para recojo',PENDIENTE:'Por preparar'}:{...nombresEstado,RECOTIZAR:'Para volver a cotizar'})}
        ${caja?'':fecha('desde','Desde')+fecha('hasta','Hasta')}
        ${boton('Limpiar','limpiarDocs','','enlace')}</div>`;
}
function coincideDoc(x,termino) {
    const fecha = x.fecha.slice(0,10);
    const {estado,medio,desde,hasta} = filtrosDoc;
    if (!estadoCoincide(x,estado) || (medio && x.medio!==medio) ||
        (desde && fecha<desde) || (hasta && fecha>hasta)) return false;
    if (!termino) return true;
    const codigo = termino.replace(/[-\s]/g,'');
    if (codigo && textoPlano(x.codigo).replace(/-/g,'').includes(codigo)) return true;
    const situacion = x.tipo==='PEDIDO' ? situacionPedido(x) : null;
    return textoPlano([x.codigo,situacion?.pedido,situacion?.pago,x.serie && x.serie+'-'+x.numero,x.cliente,x.cuenta,x.origen,nombresEstado[x.estado],
        x.tipo==='PEDIDO' && datos.rol!=='CLIENTE' ? canalPedido(x) : '',
        nombreMedio[x.medio],...x.lineas.map(l=>l.nombre+' '+l.formato)].join(' ')).includes(termino);
}
function progresoPedido(x) {
    if (x.tipo!=='PEDIDO' || x.estado==='CANCELADO' || esMostrador(x)) return '';
    const listo = !x.loteVencido && ['PREPARADO','PAGADO','ENTREGADO'].includes(x.estado);
    const pagado = ['PAGADO_POR_PREPARAR','PAGADO','ENTREGADO'].includes(x.estado);
    const proceso = x.canalPago==='WEB' && pagado ?
        [['Pagado',true],['Preparado',listo]] : [['Preparado',listo],['Pagado',pagado]];
    const pasos = [['Reservado',true], ...proceso, ['Entregado',x.estado==='ENTREGADO']];
    return `<ul class="estado-pasos">${pasos.map(([nombre,ok])=>`<li class="${ok?'hecho':''}">
        ${ok?icono('check',17):'<span aria-hidden="true">○</span>'}<span class="visually-hidden">${ok?'Completado':'Pendiente'}</span>${nombre}</li>`).join('')}</ul>`;
}


function relacionado(x,tipo) {
    return datos.movimientos.find(d => d.tipo === tipo && (d.codigo === x.origen || d.origen === x.codigo));
}
function enlacesDoc(x) {
    if (x.tipo==='VENTA' && esMostrador(relacionado(x,'PEDIDO'))) return '';
    const opciones = x.tipo === 'PEDIDO' ? ['COTIZACION','VENTA'] : ['PEDIDO'];
    const nombres = {COTIZACION:'Ver cotización',PEDIDO:'Ver pedido',VENTA: datos.rol==='CLIENTE'?'Ver compra':'Ver venta'};
    let enlaces = '';
    if (x.tipo==='COTIZACION') {
        const anterior = datos.movimientos.find(d=>d.tipo==='COTIZACION' && d.codigo===x.origen);
        const nueva = datos.movimientos.find(d=>d.tipo==='COTIZACION' && d.origen===x.codigo);
        if (anterior) enlaces += boton('Ver anterior','verDocumento',anterior.id,'suave');
        if (nueva) enlaces += boton('Ver nueva cotización','verDocumento',nueva.id,'suave');
    }
    return enlaces + opciones.map(tipo=>{
        const d=relacionado(x,tipo);
        return d ? boton(nombres[tipo],'verDocumento',d.id,'suave') : '';
    }).join('');
}
function nombreComprobante(venta) {
    return {BOLETA:'Boleta de venta',FACTURA:'Factura'}[venta.comprobante] || 'Nota de venta';
}
function resumenPago(x) {
    if (x.tipo==='COTIZACION') return '';
    if (x.tipo==='PEDIDO' && x.estado==='CANCELADO') return '';
    const venta = x.tipo==='VENTA' ? x : relacionado(x,'VENTA');
    if (x.pagoWebLocal && !datos.pagoWeb) return '<div class="resumen-pago"><b>Pago web deshabilitado</b> · Sin ingreso en Caja.</div>';
    const pendiente = ['PENDIENTE','PREPARADO'].includes(x.estado);
    const recibido = x.medio==='EFECTIVO' && x.recibido!=null;
    const nota = venta?.serie && venta.numero && (datos.rol!=='CLIENTE' || (x.tipo==='PEDIDO'?x:relacionado(x,'PEDIDO'))?.estado==='ENTREGADO') ? nombreComprobante(venta)+' '+esc(venta.serie)+'-'+esc(venta.numero) : '';
    const direccion = datos.rol==='CLIENTE' && x.tipo==='PEDIDO' && x.estado!=='ENTREGADO' && datos.negocio?.[0]?.direccion;
    const detalles = [
        pendiente ? (datos.rol==='CLIENTE' ? '<b>Pago en Caja al recoger</b>' :
                x.estado==='PREPARADO' && !x.loteVencido ? '<b>Por cobrar en Caja</b>' : '<b>Pago en Caja tras la preparación</b>') : '',
        recibido ? `<span>Recibido ${soles(x.recibido)} · Vuelto ${soles(x.vuelto || 0)}</span>` : '',
        pendiente && x.comprobantePedido ? `<span>${x.comprobantePedido==='FACTURA'?'Factura':'Boleta'} · ${datosComprobante(x.nombrePos,x.tipoPos,x.finalPos)}</span>` : '',
        nota ? `<span>${nota}</span>` : venta?.comprobante ? `<span>${nombreComprobante(venta)}</span>` : '',
        direccion ? `<span>Recojo en ${esc(direccion)}</span>` : ''
    ].join('');
    return detalles ? `<div class="resumen-pago">${detalles}</div>` : '';
}
function terminarOperacion(p,r,siguiente,anterior) {
    const doc = datos.movimientos.find(x=>x.id===Number(p.id));
    const creado = r.codigo && datos.movimientos.find(x=>x.codigo===r.codigo);
    const mostrar = (x,mensaje) => {
        if (!x) return false;
        verDocumento(x.id,mensaje);
        return true;
    };
    if (p.accion==='abrir' && pagina==='Punto de venta' && p.origen==='mostrador') {
        formulario('ventaDirecta',0);
        return true;
    }
    if (p.accion==='ventaDirecta' && creado)
        return mostrar(relacionado(creado,'VENTA') || creado,'Venta cobrada y entregada.');
    if (p.accion==='aceptarPagar' && anterior)
        return mostrar(relacionado(anterior,'PEDIDO'),
            'Cotización aceptada y pago web registrado con '+nombreMedio[p.medio]+'.');
    if (p.accion==='aceptar' && anterior)
        return mostrar(relacionado(anterior,'PEDIDO'),'Cotización aceptada. El precio acordado quedó reservado.');
    if (p.accion==='pedidoWeb')
        return mostrar(creado,'Pedido confirmado y pagado con '+nombreMedio[p.medio]+'.');
    if (p.accion==='pedido') return mostrar(creado,datos.rol==='CLIENTE'
        ? 'Pedido enviado a Almacén.'
        : creado?.requierePase ? 'Pedido enviado a Almacén. El cliente verá su código cuando esté listo.'
        : 'Enviado a Almacén. Entrega el número del pedido al cliente y cobra cuando esté preparado.');
    if (p.accion==='recotizar') return mostrar(creado,'Nueva solicitud registrada. La cotización anterior se conserva.');
    if (p.accion==='cotizar') return mostrar(creado,datos.rol==='CLIENTE' ?
        'Solicitud enviada. Revisa la respuesta en Mis cotizaciones.' : creado?.estado==='EN_REVISION' ?
        'Oferta pendiente de aprobación.' : 'Oferta enviada al cliente.');
    if (p.accion==='preparar') return mostrar(doc, doc?.estado==='PAGADO'
        ? 'Preparación confirmada. El pedido está pagado y listo para entregar.'
        : 'Preparación confirmada. El pedido está disponible para cobrar en Caja.');
    if (p.accion==='cobrar') return mostrar(doc,'Pago registrado. Confirma la entrega cuando retires los productos.');
    if (p.accion==='entregar' || p.accion==='cobrarEntregar') {
        if (doc)
            return mostrar(relacionado(doc,'VENTA') || doc, p.accion==='entregar'?'Entrega registrada.':'Cobro y entrega registrados.');
    }
    if (doc?.tipo==='COTIZACION' && ['rechazar','cancelar'].includes(p.accion))
        return mostrar(doc,p.accion==='rechazar'?'Oferta rechazada.':'Solicitud cancelada.');
    if (p.accion==='abrir' && doc?.tipo==='PEDIDO') return mostrar(doc,'Caja abierta. Revisa el pedido antes de continuar.');
    return false;
}
function opcionesEfectivo(total) {
    const multiplos = [10,20,50,100,200].filter(n=>centimos(n)>centimos(total)).slice(0,3);
    return `<div class="efectivo-rapido">${[total,...multiplos].map((n,i)=>
        boton(i ? soles(n) : 'Importe exacto','importeCaja',centimos(n),'suave')).join('')}</div>`;
}
function formaDePago(medio) {
    return medio==='YAPE_PLIN'?['YAPE','PLIN']:[medio];
}
function selectorCobro() {
    const medios = datos.mediosTienda.flatMap(formaDePago);
    const logos = {EFECTIVO:'efectivo.svg', YAPE:'yape.svg', PLIN:'plin.png'};
    return `<fieldset class="medios-web medios-pos"><legend>Medio de pago</legend>
        ${medios.map((m,i)=>`<label><input type="radio" name="medio" value="${esc(m)}" ${i?'':'checked'}>
            ${m==='TARJETA' ? icono('tarjeta',20) : `<img src="assets/pagos/${logos[m]}" alt="">`}${esc(nombreMedio[m])}</label>`).join('')}
    </fieldset>`;
}
function descripcionEvento(h, x) {
    switch (h.tipo) {
        case 'INICIO':
            if (x.tipo==='COTIZACION') return 'Cotización solicitada';
            return x.origen ? 'Pedido creado desde cotización' : 'Pedido registrado';
        case 'PREPARACION': return 'Pedido preparado';
        case 'PAGO': return x.canalPago==='WEB' ? 'Pago en línea' : 'Cobro en caja';
        case 'ENTREGA': return 'Pedido entregado';
        case 'VENTA': return 'Venta registrada';
        case 'OFERTA': return h.estado==='PROPUESTA' ? 'Oferta enviada a revisión' : 'Oferta enviada al cliente';
        case 'APROBACION': return h.estado==='DEVUELTA' ? 'Oferta devuelta al asesor' : 'Oferta aprobada';
        case 'PEDIDO': return 'Oferta aceptada y pedido creado';
        case 'RECOTIZACION': return 'Nueva cotización solicitada';
        case 'RECHAZO': return 'Oferta rechazada';
        case 'CANCELACION': return x.tipo==='PEDIDO' ? 'Pedido cancelado' : 'Cotización cancelada';
        default: return '';
    }
}

function historialDocumento(x) {
    if (datos.rol==='CLIENTE' || x.tipo==='VENTA' || !x.autor) return '';
    const eventos = [{tipo:'INICIO', fecha:x.fecha, usuario:x.autor}, ...(x.historial || [])];
    const titulo = x.tipo==='PEDIDO' ? 'Historial del pedido' : 'Historial de la cotización';
    let ultimoDia = '';
    const filas = eventos.map(h=>{
        const accion = descripcionEvento(h,x);
        if (!accion) return '';
        const dia = h.fecha.slice(0,10);
        const encabezado = dia!==ultimoDia ? `<li class="dia-eventos">${esc(fechaCorta(dia))}</li>` : '';
        ultimoDia = dia;
        return encabezado + `<li class="evento-doc">
            <time datetime="${esc(h.fecha.replace(' ','T'))}">${esc(h.fecha.slice(11,19))}</time>
            <b>${esc(accion)}</b><span>${esc(h.usuario || 'Sin identificar')}</span></li>`;
    }).join('');
    return `<details class="historial-doc">
        <summary>${titulo}${icono('bajar',16)}</summary>
        <ol>${filas}</ol>
    </details>`;
}

function validarDatoPago(campo) {
    const key=campo.dataset.ejemplo;
    if (key === 'celular' || key === 'codigo') {
        campo.value = campo.value.replace(/\D/g, '').slice(0, 1);
        campo.setCustomValidity(campo.validity.patternMismatch ? 'El celular debe empezar en 9.' : '');
        return;
    }
    let error = '';
    if (key === 'titular') {
        const nombre = campo.value.trim();
        if (!/^[\p{L}\p{M} .’'\-]+$/u.test(nombre) || !/\p{L}/u.test(nombre))
            error = 'Escribe el nombre del titular sin números.';
    } else if (key === 'numero') {
        campo.value = campo.value.replace(/[\s-]/g, '');
        if (!/^\d{16}$/.test(campo.value) || !redPorNumero(campo.value))
            error = 'Ingresa los 16 dígitos de una tarjeta Visa o Mastercard.';
    } else if (key === 'vence') {
        if (/^\d{3,4}$/.test(campo.value))
            campo.value = campo.value.slice(0,2) + '/' + campo.value.slice(2);
        if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(campo.value)) {
            error = 'Escribe un mes y año válidos en formato MM/AA.';
        } else {
            const [mes, anio] = campo.value.split('/').map(Number);
            if (new Date(2000 + anio, mes, 1) <= new Date()) error = 'La tarjeta está vencida.';
        }
    } else if (key === 'cvv' && !/^\d{3}$/.test(campo.value)) {
        error = 'El CVV debe tener 3 dígitos.';
    }
    campo.setCustomValidity(campo.value ? error : '');
}


function fichaDocumento(x) {
    const fecha = valor => fechaCorta(valor) + ' · ' + esc(valor.slice(11,16));
    const dato = (nombre,valor) => valor ? `<div><dt>${nombre}</dt><dd>${valor}</dd></div>` : '';
    const origen = x.tipo==='VENTA' ? 'Pedido' : x.tipo==='COTIZACION' ? 'Cotización anterior' : 'Cotización';
    return `<dl class="datos-doc">
        ${dato('Estado',estadoDoc(x))}
        ${datos.rol==='CLIENTE' && paraRecojo(x) && x.codigoRetiro
            ? dato('Código de recojo','<strong class="clave-recojo">'+esc(x.codigoRetiro)+'</strong>') : ''}
        ${dato('Fecha y hora',fecha(x.fecha))}
        ${datos.rol!=='CLIENTE'?dato('Cliente',esc(x.cliente)):''}
        ${datos.rol!=='CLIENTE' && x.tipo==='PEDIDO' ? dato('Origen',canalPedido(x)) : ''}
        ${datos.rol!=='CLIENTE' && x.tipo==='VENTA' ? dato(x.canalPago==='WEB'?'Cuenta de origen':'Atendido por',esc(x.autor)) : ''}
        ${x.tipo==='VENTA' && esMostrador(relacionado(x,'PEDIDO'))
            ? dato('Origen','Venta en mostrador') : dato(origen,esc(x.origen))}
        ${x.vence?dato('Válida hasta',fecha(x.vence)):''}
        ${datos.rol!=='ALMACENERO' && x.medio?dato('Medio de pago',medioDoc(x)+(x.canalPago==='WEB'?' · En línea':' · En tienda')):''}
    </dl>`;
}

function elegirPago(x) {
    const oferta = x.tipo === 'COTIZACION';
    const lineas = agruparLineas(x.lineas);
    const cantidad = lineas.reduce((n,l)=>n+l.cantidad,0);
    const total = centimos(x.total);
    const pct = igvPct(x);
    const base = Math.round(total * 100 / (100 + pct));
    const tienda = datos.negocio?.[0];
    return `<div class="pago-distribucion">
        <details class="ticket-web">
            <summary><span>${esc(x.codigo)} · ${cantidad===1?'1 artículo':cantidad+' artículos'}</span>
                <b>${soles(x.total)}</b>${icono('bajar',16)}</summary>
            <div class="contenido-ticket">${lineas.map(l=>`<div class="linea-ticket"><div>${esc(l.nombre)}
                <span class="segunda">${l.cantidad} × ${esc(l.formato)}</span></div>
                <b>${enSoles(subtotalLinea(l))}</b></div>`).join('')}</div>
            <div class="linea-ticket">Valor sin IGV<b>${enSoles(base)}</b></div>
            <div class="linea-ticket">IGV (${pct} %)<b>${enSoles(total-base)}</b></div>
            ${x.descuento?`<div class="linea-ticket ahorro-ticket">Ahorro incluido<b>${soles(x.descuento)}</b></div>`:''}
            <div class="retiro-ticket">${icono('punto',16)}<b>Recojo en tienda</b>${tienda?.direccion?esc(tienda.direccion):''}</div>
            ${oferta ? '<p>Al pagar, aceptas la oferta y reservas los productos.</p>' : ''}
        </details>
        <div class="pago-formulario">${pagoWeb(x)}</div>
    </div>`;
}


function atajosDeTrabajo(tipo) {
    const docs = seleccionarDocs(tipo);
    if (!docs.length || tipo==='VENTA') return '';
    const estados = tipo==='CAJA' ? [['PREPARADO','Por cobrar'],['PAGADO','Pagados']]
        : tipo==='PEDIDO' ? [['PREPARACION','Por preparar'],['RECOJO','Para recojo'],['ENTREGADO','Entregados']]
        : datos.rol==='CLIENTE' ? [['PENDIENTE','Pendientes'],['OFERTADA','Con oferta'],['ACEPTADA','Aceptadas']]
        : [['PENDIENTE','Por cotizar'],['DEVUELTA','Devueltas'],['EN_REVISION','Por aprobar'],['OFERTADA','Enviadas']];
    if (tipo==='PEDIDO' && docs.some(x=>x.estado==='CANCELADO')) estados.push(['CANCELADO','Cancelados']);
    if (tipo==='COTIZACION' && docs.some(x=>x.recotizable)) estados.push(['RECOTIZAR','Para volver a cotizar']);
    const opciones = [['','Todos'],...estados];
    return `<div class="atajos-doc" role="group" aria-label="Filtrar registros">
        ${opciones.map(([clave,etiqueta])=>{
            const n=docs.filter(x=>estadoCoincide(x,clave)).length;
            return `<button type="button" data-op="grupoDoc" data-id="${clave}" aria-pressed="${clave===filtrosDoc.estado}">
                ${etiqueta}<b>${n}</b></button>`;
        }).join('')}
    </div>`;
}
function estadoCoincide(x,estado) {
    if (estado==='RECOTIZAR') return !!x.recotizable;
    if (estado==='PREPARACION') return x.loteVencido || ['PENDIENTE','PAGADO_POR_PREPARAR'].includes(x.estado);
    if (estado==='RECOJO') return paraRecojo(x);
    if (x.loteVencido && ['PREPARADO','PAGADO'].includes(estado)) return false;
    return !estado || x.estado===estado;
}
function reflejarAtajos() {
    document.querySelectorAll('[data-op=grupoDoc]').forEach(b=>
        b.setAttribute('aria-pressed',String(b.dataset.id===filtrosDoc.estado)));
    const selector = document.querySelector('[data-filtro-doc=estado]');
    if (selector) selector.value = filtrosDoc.estado;
}


// Campos de presentación locales. No llevan name ni se incluyen en FormData.
function digitosBilletera(tipo, titulo, muestra) {
    const casillas = Array.from(muestra, (digito, i) =>
        `<input type="text" class="digito-pago" data-ejemplo="${tipo}"
            aria-label="${esc(titulo)}, dígito ${i+1} de ${muestra.length}"
            inputmode="numeric" autocomplete="off" maxlength="1" required
            placeholder="${digito}" pattern="${tipo === 'celular' && i === 0 ? '9' : '[0-9]'}">`);
    return `<div class="grupo-billetera" role="group" aria-labelledby="titulo-${tipo}">
        <div id="titulo-${tipo}" class="rotulo-billetera">${esc(titulo)}</div>
        <div class="serie-billetera">${casillas.join('')}</div>
    </div>`;
}

function moverDigito(campo, paso) {
    const campos = Array.from(modal.querySelectorAll('.digito-pago'));
    const destino = campos[campos.indexOf(campo) + paso];
    if (destino) {
        destino.focus();
        destino.select();
    }
    return destino;
}

function teclaBilletera(e) {
    const campo = e.target;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        moverDigito(campo, e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === 'Backspace' && !campo.value) {
        e.preventDefault();
        const anterior = moverDigito(campo, -1);
        if (anterior) {
            anterior.value = '';
            validarDatoPago(anterior);
        }
    } else if (/^[0-9]$/.test(e.key)) {
        campo.select();
    } else if (e.key.length === 1) e.preventDefault();
}

function pegarBilletera(e) {
    e.preventDefault();
    const campo = e.target;
    const campos = Array.from(campo.parentElement.querySelectorAll('.digito-pago'));
    let numero = e.clipboardData.getData('text').replace(/[\s().-]/g,'');
    if (campo.dataset.ejemplo === 'celular') numero = numero.replace(/^\+?51(?=\d{9}$)/,'');
    const inicio = numero.length === campos.length ? 0 : campos.indexOf(campo);
    if (!/^\d+$/.test(numero) || inicio + numero.length > campos.length) {
        return aviso('Pega hasta ' + campos.length + ' dígitos.',true);
    }
    Array.from(numero).forEach((digito,i) => {
        const entrada = campos[inicio + i];
        entrada.value = digito;
        validarDatoPago(entrada);
    });
    const ultimo = campos[inicio + numero.length - 1];
    if (!moverDigito(ultimo,1)) {
        ultimo.focus();
        ultimo.select();
    }
}

