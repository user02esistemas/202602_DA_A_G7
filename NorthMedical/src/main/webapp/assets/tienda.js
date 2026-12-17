'use strict';

let categoriaTienda = '',
    cantidades = {};
const cantidadCarrito = () => Object.values(carrito).reduce((n, x) => n + x, 0);
const centimos = (n) => Math.round(Number(n) * 100);
const enSoles = (n) => soles(n / 100);
const importeLinea = (x, n) => centimos(x.precio) * n;
const lineasActuales = () => datos.presentaciones.filter((x) => carrito[x.id]);
function resumenImportes(lineas) {
    const importe = lineas.reduce((s, x) => s + importeLinea(x, carrito[x.id]), 0);
    // El precio incluye IGV. La diferencia conserva el último céntimo.
    const pct = igvPct();
    const base = Math.round((importe * 100) / (100 + pct));
    return { importe, base, igv: importe - base, pct, falta: lineas.some((x) => carrito[x.id] > x.stock) };
}
const medida = (x, n) => (x.base ? (n === 1 ? 'unidad' : 'unidades') : n === 1 ? 'caja' : 'cajas');
function textoCantidad(x, n) {
    return `${n} ${medida(x, n)}${x.base ? '' : ' · ' + n * x.factor + ' unidades'}`;
}
function detalleCantidad(f, n) {
    if (!Number.isInteger(n) || n < 1 || n > 99999) return 'Ingresa una cantidad de 1 a 99999.';
    const excede = n + (carrito[f.id] || 0) > f.stock;
    if (n === 1) return excede ? 'Solo cotización' : '';
    const unidades = f.base ? '' : `${n * f.factor} unidades · `;
    return `${unidades}Subtotal ${enSoles(importeLinea(f, n))}${excede ? ' · Solo cotización' : ''}`;
}
function controlesCompra(f, n, nombre, ficha = false) {
    return `<div class="comprar">
            <div class="cantidad">
            <button type="button" class="btn" data-op="restarCantidad" data-id="${f.id}" aria-label="Restar una ${medida(f, 1)} de ${nombre}">−</button>
            <input type="number" inputmode="numeric" min="1" max="99999" required step="1" value="${n}" class="cant" id="cantidad-${f.id}" aria-label="Cantidad de ${nombre}">
            <button type="button" class="btn" data-op="sumarCantidad" data-id="${f.id}" aria-label="Sumar una ${medida(f, 1)} de ${nombre}">+</button>
            </div>
            ${boton(ficha ? icono('carrito', 18) + 'Agregar al carrito' : 'Agregar', 'agregar', f.id, 'principal')}
        </div>`;
}
function tarjeta(x) {
    const opciones = formatos(x.id).filter((f) => categoriaTienda !== 'cajas' || !f.base);
    const f = opciones.find((v) => v.id === seleccion[x.id]) || opciones[0];
    const n = Number(cantidades[f.id] || 1);
    const nombre = esc(x.nombre);
    const descripcion = x.descripcion && x.descripcion !== x.codigo && x.descripcion !== x.nombre
        ? `<p>${esc(x.descripcion)}</p>` : '';
    const presentacion = v => v.base ? 'Unidad' : `Caja de ${v.factor} unidades`;
    return `<article data-busca="${esc(textoPlano([x.nombre, x.grupo, x.codigo, x.fabricante].join(' ')))}" data-grupo="${x.categoria}">
        ${imagenProd(x, 'foto')}
        <div class="info"><span class="familia">${esc(x.grupo)}${x.fabricante ? ' · ' + esc(x.fabricante) : ''} <span>${esc(x.codigo)}</span></span><h4><a id="enlace-producto-${x.id}" class="enlace-producto" href="#producto-${x.id}">${nombre}${icono('flecha', 16)}</a></h4>${descripcion}
        <div class="precio"><strong>${soles(f.precio)}${!f.base && f.factor > 1 ? ` <small>(${soles(f.precio / f.factor)} c/u)</small>` : ''}</strong><span class="${f.stock ? '' : 'bajo'}">${f.stock ? f.stock + (f.stock === 1 ? ' disponible' : ' disponibles') : 'Agotado'}</span></div>
        <div class="selector">${opciones.length > 1
            ? `<select class="form-select" aria-label="Presentación de ${nombre}" data-formato="${x.id}">${opciones.map(v =>
                `<option value="${v.id}" ${v.id === f.id ? 'selected' : ''}>${presentacion(v)}</option>`).join('')}</select>`
            : `<span>${presentacion(f)}</span>`}</div>
        ${controlesCompra(f, n, nombre)}
        <output class="detalle-cantidad" id="detalle-${f.id}" for="cantidad-${f.id}">${detalleCantidad(f, n)}</output></div></article>`;
}
let intencion = 'pedido';
function articulosCarrito(lineas) {
    return lineas
        .map((x) => {
            const n = carrito[x.id],
                nombre = esc(prod(x.producto).nombre),
                etiqueta = nombre + ' · ' + esc(x.nombre);
            return `<div class="item">
        <div class="id-prod">${imagenProd(prod(x.producto))}<div><b>${nombre}</b><span>${esc(x.nombre)} · ${soles(x.precio)} por ${medida(x, 1)}</span></div>
        ${accionIcono('quitar', 'cerrar', 'Quitar ' + prod(x.producto).nombre + ' ' + x.nombre, x.id)}</div>
        <div class="fila"><div class="cantidad">
            <button type="button" class="btn" data-op="menos" data-id="${x.id}" aria-label="Restar ${etiqueta}" ${n === 1 ? 'disabled' : ''}>−</button>
            <input type="number" inputmode="numeric" min="1" max="99999" step="1" required data-linea="${x.id}" aria-label="Cantidad de ${etiqueta}" value="${n}">
            <button type="button" class="btn" data-op="mas" data-id="${x.id}" aria-label="Sumar ${etiqueta}" ${n === 99999 ? 'disabled' : ''}>+</button>
        </div><b data-importe="${x.id}">${enSoles(importeLinea(x, n))}</b></div>
        <div class="detalle-linea" data-detalle="${x.id}">${detalleLinea(x, n)}</div></div>`;
        })
        .join('');
}
function detalleLinea(x, n) {
    return (
        (x.base ? '' : textoCantidad(x, n)) +
        (n > x.stock
            ? `<div class="bajo">Disponible para reservar · ${x.stock} ${medida(x, x.stock)}</div>`
            : '')
    );
}
function contenidoCarrito() {
    const lineas = lineasActuales(),
        vacio = !lineas.length;
    const { importe, base, igv, pct, falta } = resumenImportes(lineas);
    const pedido = intencion === 'pedido';
    return `<header class="cab-carrito">
        <h2 id="titulo-carrito">${icono('carrito', 24)} Mi carrito</h2>
        ${accionIcono('cerrarCarrito', 'cerrar', 'Cerrar carrito')}
    </header>
    ${vacio ? '' : `<div class="barra-carrito">${boton('Seguir comprando', 'continuarCompra', '', 'enlace')}${boton('Vaciar carrito', 'vaciarCarrito', '', 'enlace')}</div>`}
    <div class="lineas" tabindex="0" aria-label="Artículos del carrito">
        ${vacio ? `<div class="sin-articulos">${icono('carrito', 48)}<p>Tu carrito está vacío</p>${boton('Ver catálogo', 'continuarCompra', '', 'principal')}</div>` : articulosCarrito(lineas)}
    </div>
    <footer class="pie-carrito">
        <div id="error-carrito" class="error" role="alert" hidden></div>
        ${
            vacio
                ? ''
                : `<div class="modo-carrito" role="group" aria-label="Tipo de solicitud">
            <button type="button" data-op="modoPedido" aria-pressed="${pedido}">Reservar</button>
            <button type="button" data-op="modoCotizar" aria-pressed="${!pedido}">Cotizar</button>
        </div>
        <p id="explicacion">${pedido ? (mediosWeb().length ? 'Revisa el total y elige si pagarás en línea o al recoger.' : 'Separamos tus productos. Pagas al recogerlos en tienda.') : 'Recibirás una propuesta en Mis cotizaciones. El stock se reserva al aceptar la oferta.'}</p>${pedido?'':campoSolicitud(descripcionCotizacion)}`
        }
        <div class="fila">Valor sin IGV<span id="base-carrito">${enSoles(base)}</span></div>
        <div class="fila">IGV (${pct} %)<span id="igv-carrito">${enSoles(igv)}</span></div>
        <div class="fila total" aria-live="polite"><strong>${pedido ? 'Total con IGV' : 'Precio de catálogo'}</strong><b id="total-carrito">${enSoles(importe)}</b></div>
        ${
            vacio
                ? ''
                : `<p id="aviso-stock" class="bajo" ${pedido && falta ? '' : 'hidden'}>Ajusta la cantidad o elige Cotizar para consultar disponibilidad.</p>
        <button type="button" data-op="${intencion}" class="btn principal w-100" ${pedido && falta ? 'disabled' : ''}>${pedido ? 'Revisar pedido' : 'Solicitar cotización'}</button>`
        }
    </footer>`;
}
// El carrito recuerda lo que vio el cliente. SQL Server vuelve a validar cada línea al confirmar.
let detalleVisto = {}, revisionCarrito = 0;
function recordarPrecios() {
    const detalle = {};
    for (const f of lineasActuales()) {
        detalle[f.id] = detalleVisto[f.id] || {
            nombre: prod(f.producto).nombre + ' · ' + f.nombre, precio: f.precio, stock: f.stock, factor: f.factor
        };
    }
    for (const id of Object.keys(carrito)) detalle[id] ??= detalleVisto[id];
    detalleVisto = detalle;
}
function cambiosCarrito(panel) {
    const cambios = [];
    const actuales = new Map(panel.presentaciones.map(f => [f.id, f]));
    for (const [id, n] of Object.entries(carrito)) {
        const f = actuales.get(+id), antes = detalleVisto[id];
        const nombre = antes?.nombre || 'Presentación ' + id;
        if (!f?.cotizable || (antes && antes.factor !== f.factor)) {
            cambios.push({id, cantidad:0, texto:nombre + ' ya no está disponible en esa presentación.'});
            continue;
        }
        if (!antes) continue;
        const notas = [];
        let cantidad = n;
        if (antes.precio !== f.precio) notas.push(soles(antes.precio) + ' → ' + soles(f.precio));
        if (antes.stock !== f.stock && n > Math.min(f.stock, antes.stock)) {
            notas.push('Disponible para reservar: ' + f.stock);
            if (intencion === 'pedido' && f.stock < antes.stock) cantidad = Math.min(n, Math.floor(f.stock));
        }
        if (notas.length) cambios.push({id, cantidad, ajustada:cantidad<n, texto:nombre + ' · ' + notas.join(' · ')});
    }
    return cambios;
}
function mostrarCambios(cambios) {
    const lista = cambios.map(c => '<p>' + esc(c.texto) + '</p>').join('');
    lateral.innerHTML = `<header class="cab-carrito"><h2 id="titulo-carrito">Mi carrito</h2>
        ${accionIcono('cerrarCarrito','cerrar','Cerrar carrito')}</header>
        <div class="lineas" role="alert"><h3>Algunos productos se actualizaron</h3>
        ${lista}<p>Actualiza el carrito para revisar el nuevo total. Se conservarán los demás productos.</p>
        ${cambios.some(c=>!c.cantidad)?'<p>Se retirarán las presentaciones que ya no estén disponibles.</p>':''}
        ${cambios.some(c=>c.cantidad && c.cantidad<carrito[c.id])?'<p>Las cantidades se ajustarán al stock disponible.</p>':''}</div>
        <footer class="pie-carrito"><div id="error-carrito" hidden role="alert"></div>
        ${boton('Actualizar','sincronizarCarrito','','principal w-100')}
        ${cambios.some(c=>c.ajustada) ? boton('Conservar cantidades para cotizar','actualizarCotizacion','','suave w-100') : ''}
        ${boton('Vaciar carrito','vaciarCarrito','','enlace')}</footer>`;
    lateral.querySelector('[data-op=sincronizarCarrito]').focus();
}
async function comprobarCarrito(forzar = false) {
    const revision = ++revisionCarrito;
    if (!cantidadCarrito()) return false;
    try {
        const panel = await api();
        if (revision !== revisionCarrito || !lateral.open || !cantidadCarrito()) return false;
        if (panel.rol !== datos.rol || panel.miId !== datos.miId) {
            location.replace('./');
            return false;
        }
        const cambios = cambiosCarrito(panel);
        if (!forzar && !cambios.length && !cambiosCarrito(datos).length) return true;
        mostrarCambios(cambios);
    } catch (e) {
        if (revision === revisionCarrito && lateral.open) {
            if (forzar) mostrarCambios([]);
            aviso(e.message,true);
        }
    }
    return false;
}
async function sincronizarCarrito(cotizar = false) {
    ++revisionCarrito;
    ocupado = true;
    try {
        invalidarPanel();
        const panel = await cargar();
        if (!panel || !lateral.open) return;
        const cambios = cambiosCarrito(panel);
        if (cotizar) intencion = 'cotizar';
        for (const c of cambios) {
            if (cotizar && c.ajustada) continue;
            if (c.cantidad) carrito[c.id] = c.cantidad;
            else delete carrito[c.id];
        }
        if (!cantidadCarrito()) {
            intencion = 'pedido';
            descripcionCotizacion = '';
        }
        detalleVisto = {};
        guardarCarrito();
        actualizarCarrito(intencion);
        aviso(cantidadCarrito() ? 'Carrito actualizado. Revisa las cantidades y el total.' : 'Se retiraron los productos no disponibles.');
    } catch (e) {
        aviso(e.message,true);
    } finally {
        ocupado = false;
    }
}
function abrirCarrito(forzar = false) {
    $('aviso').hidden = true;
    lateral.innerHTML = contenidoCarrito();
    if (!lateral.open) lateral.showModal();
    const cambios = cambiosCarrito(datos);
    if (forzar) {
        lateral.innerHTML = '<div class="lineas" role="status">Revisando el carrito…</div>';
        comprobarCarrito(true);
    } else if (cambios.length) mostrarCambios(cambios);
    else comprobarCarrito();
}
function contadorTienda() {
    const contador = cantidadCarrito();
    const texto = 'Carrito (' + contador + ')';
    const botonCesta = document.querySelector('.accesos [data-op=irCarrito]');
    if (botonCesta) {
        botonCesta.dataset.cantidad = contador;
        botonCesta.setAttribute('aria-label', texto);
        botonCesta.querySelector('span').textContent = texto;
    }
    const atajo = document.querySelector('.atajo');
    if (atajo)
        atajo.innerHTML = datos.rol === 'CLIENTE' ? icono('carrito') + texto : 'Resumen (' + contador + ')';
}
function actualizarCarrito(op, id) {
    const scroll = lateral.querySelector('.lineas').scrollTop;
    lateral.innerHTML = contenidoCarrito();
    contadorTienda();
    lateral.querySelector('.lineas').scrollTop = scroll;
    const destino =
        lateral.querySelector(`[data-op="${op}"]:not([disabled])` + (id ? `[data-id="${id}"]` : '')) ||
        lateral.querySelector('[data-op=continuarCompra]') ||
        lateral.querySelector('[data-op=cerrarCarrito]');
    destino.focus({ preventScroll: true });
}
// Actualiza el contenido sin reemplazar el campo en el que se está escribiendo.
function editarLinea(input) {
    const id = Number(input.dataset.linea),
        n = Number(input.value),
        x = formato(id);
    const area = lateral.open ? lateral : $('cesta');
    const enviar = area.querySelector('button.principal');
    if (!input.validity.valid) {
        enviar.disabled = true;
        if (!lateral.open) habilitarOperacion();
        input.setAttribute('aria-invalid', 'true');
        return;
    }
    input.removeAttribute('aria-invalid');
    carrito[id] = n;
    guardarCarrito();
    const item = input.closest('.item');
    item.querySelector('[data-importe]').textContent = enSoles(importeLinea(x, n));
    item.querySelector('[data-detalle]').innerHTML = detalleLinea(x, n);
    item.querySelector('[data-op=menos]').disabled = n === 1;
    item.querySelector('[data-op=mas]').disabled = n === 99999;
    contadorTienda();
    const { importe, base, igv, falta } = resumenImportes(lineasActuales());
    if (lateral.open) {
        $('base-carrito').textContent = enSoles(base);
        $('igv-carrito').textContent = enSoles(igv);
        $('total-carrito').textContent = enSoles(importe);
        $('aviso-stock').hidden = intencion !== 'pedido' || !falta;
    } else {
        area.querySelector('.total b').textContent = enSoles(importe);
        $('base-pos').textContent = enSoles(base);
        $('igv-pos').textContent = enSoles(igv);
    }
    if (!lateral.open) return habilitarOperacion();
    enviar.disabled =
        !!area.querySelector('input:invalid') ||
        (enviar.dataset.op === 'pedido' && falta) ||
        (esOperacion() && faltaCliente());
}
function actualizarDetalle(id) {
    if (pagina === 'Producto' && $('desglose-ficha')) {
        $('desglose-ficha').innerHTML = resumenFicha(formato(id), Number($('cantidad-' + id).value));
        return;
    }
    const detalle = $('detalle-' + id);
    if (detalle) detalle.textContent = detalleCantidad(formato(id), Number($('cantidad-' + id).value));
}
// La selección es una cuenta concreta. El texto libre nunca se envía como identificador.
let esperaCliente, consultaActiva, opcionesCliente = [], indiceCliente = -1;
function detalleCuenta(c) {
    return `<b>${esc(c.nombre)}</b><span>@${esc(c.usuario)}${c.finalDoc ?
        ' · '+esc(c.tipoDocumento || 'Doc.')+' ••••'+esc(c.finalDoc) : ''}</span>`;
}
// El receptor se conserva solo en memoria mientras se arma la venta.
let receptorPos = {};
function camposReceptor(modo, v={}) {
    if (modo==='CUENTA') return '';
    const factura = modo==='FACTURA';
    const tipo = factura ? 'RUC' : v.documentoPos || 'DNI';
    const otros = ['CE','PASAPORTE'].includes(tipo);
    const doc = factura ? '<label>RUC' : `<label><select aria-label="Documento personal" name="documentoPos">
        ${['DNI','CE','PASAPORTE'].map(k=>`<option value="${k}" ${k===tipo?'selected':''}>${k==='PASAPORTE'?'Pasaporte':k}</option>`).join('')}
        </select>`;
    return `${doc}<input class="form-control" name="numeroPos" autocomplete="off" aria-label="Número de documento"
        value="${esc(v.numeroPos)}" ${otros ? 'maxlength="20" pattern="[A-Za-z0-9]+(-[A-Za-z0-9]+)*" placeholder="Número"' :
        `inputmode="numeric" maxlength="${factura?11:8}" pattern="${factura?'(20|10|15|17)[0-9]{9}':'[0-9]{8}'}" placeholder="${factura?11:8} dígitos"`}></label>
        ${campo('nombrePos',factura?'Razón social o nombre':'Nombres y apellidos',v.nombrePos,'text','maxlength="201" autocomplete="off"')}`;
}
function datosComprobante(nombre, tipo, final) {
    return esc(nombre || 'Público general') + (final ? ' · '+esc(tipo)+' ••••'+esc(final) : '');
}
function faltaIdentificacion(total) {
    if (total <= 700 || datos.perfil.documento) return false;
    aviso('Completa tu documento en Mi perfil para compras mayores a S/ 700.',true);
    return true;
}
function comprobanteCuenta() {
    const p = datos.perfil;
    const tipo = p.tipoDocumento==='RUC' ? 'FACTURA' : 'BOLETA';
    return `<div class="comprobante-fijo">
        <input type="hidden" name="tipoPrevisto" value="${tipo}">
        <strong>${tipo==='FACTURA'?'Factura':'Boleta'}</strong>
        <span>${datosComprobante(p.nombre,p.tipoDocumento,p.documento?.slice(-4))}</span>
    </div>`;
}
function fichaReceptor(total, cuenta, pedido, v={}) {
    if (pedido?.comprobantePedido) {
        return `<div class="comprobante-fijo" role="group" aria-label="Comprobante del pedido">
            <input type="hidden" name="comprobantePos" value="PEDIDO">
            <strong>${icono('candado',16)}${pedido.comprobantePedido==='FACTURA'?'Factura':'Boleta'} del pedido</strong>
            <span>${datosComprobante(pedido.nombrePos,pedido.tipoPos,pedido.finalPos)}</span>
        </div>`;
    }
    const opciones = [];
    if (cuenta && (cuenta.finalDoc || total<=700))
        opciones.push(['CUENTA',(cuenta.tipoDocumento==='RUC'?'Factura':'Boleta')+' de la cuenta']);
    opciones.push(['BOLETA','Boleta'],['FACTURA','Factura']);
    const modo = opciones.some(([k])=>k===v.comprobantePos) ? v.comprobantePos : opciones[0][0];
    if (cuenta && modo==='BOLETA' && !v.comprobantePos) v={nombrePos:cuenta.nombre};
    return `<div class="receptor-pos" role="group" aria-label="Receptor del comprobante" data-total="${total}">
        <label class="tipo-pos">Comprobante<select class="form-select" name="comprobantePos">
        ${opciones.map(([k,t])=>`<option value="${k}" ${k===modo?'selected':''}>${t}</option>`).join('')}</select></label>
        <div class="identidad-pos">${camposReceptor(modo,v)}</div>
        ${cuenta?`<input type="hidden" name="tipoPrevisto" value="${cuenta.tipoDocumento==='RUC'?'FACTURA':'BOLETA'}">`:''}
        ${cuenta && pedido?`<p data-origen="CUENTA">${esc(cuenta.nombre)} ${cuenta.finalDoc?' · '+esc(cuenta.tipoDocumento)+' ••••'+esc(cuenta.finalDoc):''}</p>`:''}
        <p class="ayuda-pos">${ayudaReceptor(modo,total>700)}</p>
    </div>`;
}
function ayudaReceptor(modo,supera) {
    if (modo==='FACTURA') return 'El RUC debe empezar con 10, 15, 17 o 20.';
    if (modo!=='BOLETA') return '';
    return supera ? 'Identifica al comprador para ventas mayores a S/ 700.' : 'Para público general, deja ambos campos vacíos.';
}
function leerReceptor(zona) {
    return Object.fromEntries(Array.from(zona.querySelectorAll('[name]'),el=>[el.name,el.value.trim()]));
}
function validarReceptor(zona, mostrar=false) {
    if (!zona) return true;
    const {comprobantePos:modo,numeroPos,nombrePos} = leerReceptor(zona);
    zona.querySelectorAll('[data-origen]').forEach(p=>p.hidden=p.dataset.origen!==modo);
    const factura = modo==='FACTURA', supera = Number(zona.dataset.total)>700;
    const ayuda = zona.querySelector('.ayuda-pos');
    ayuda.textContent = ayudaReceptor(modo,supera);
    const numero = zona.querySelector('[name=numeroPos]'), nombre = zona.querySelector('[name=nombrePos]');
    if (!numero) return true;
    numero.required = nombre.required = factura || supera || !!numeroPos || !!nombrePos;
    nombre.setCustomValidity(nombre.required && !/\p{L}/u.test(nombrePos) ? 'Completa el nombre del comprador.' : '');
    let error = '';
    if (factura) {
        if (/[^0-9]/.test(numero.value)) error = 'El RUC solo admite números, sin espacios ni guiones.';
        else if (numero.value.length!==11) error = 'Ingresa los 11 dígitos del RUC.';
        else if (numero.validity.patternMismatch) {
            error = 'El prefijo '+numero.value.slice(0,2)+' no se admite. '+ayuda.textContent;
            ayuda.textContent = error;
        }
    } else if (numero.validity.patternMismatch) error = 'Revisa el número del documento.';
    numero.setCustomValidity(error);
    return mostrar ? numero.reportValidity() && nombre.reportValidity() : numero.validity.valid && nombre.validity.valid;
}
function actualizarReceptor(campo, cambio) {
    const zona = campo.closest('.receptor-pos');
    if (cambio && campo.name==='comprobantePos')
        zona.querySelector('.identidad-pos').innerHTML = camposReceptor(campo.value);
    if (cambio && campo.name==='documentoPos')
        zona.querySelector('.identidad-pos').innerHTML = camposReceptor('BOLETA',{
            documentoPos:campo.value,nombrePos:zona.querySelector('[name=nombrePos]').value
        });
    if (zona.closest('#cesta')) receptorPos = leerReceptor(zona);
    validarReceptor(zona);
}

function identificarCliente(cot) {
    if (comprador) return `<div class="cuenta-elegida">
        <div>${icono('usuario',18)}<div>${detalleCuenta(comprador)}</div></div>
        <div>${boton('Cambiar','cambiarCliente','','enlace')}
        ${cot ? '' : boton('Quitar','quitarCliente','','enlace')}</div></div>`;
    return `<label for="buscar-cliente">${cot?'Cliente registrado':'Vincular cuenta (opcional)'}</label>
        <div class="buscador">${icono('buscar',17)}
            <input type="search" id="buscar-cliente" class="form-control" autocomplete="off" maxlength="80"
                value="${esc(consultaCliente)}" placeholder="Nombre, usuario, DNI o RUC"
                role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="cuentas-pos"
                aria-describedby="estado-cuenta"></div>
        <p role="status" id="estado-cuenta"></p>
        <div id="cuentas-pos" role="listbox" aria-label="Clientes encontrados" hidden></div>
        <div id="pasos-cuenta" hidden></div>`;
}
function faltaCliente() {
    return !comprador && (pagina === 'Nueva cotización' || !!consultaCliente.trim());
}
function detenerBusquedaCliente() {
    clearTimeout(esperaCliente);
    consultaActiva?.abort();
    consultaActiva = null;
    opcionesCliente = [];
    indiceCliente = -1;
}
function elegirCliente(c, enfocar=true) {
    detenerBusquedaCliente();
    if (pagina==='Nueva cotización' && comprador && comprador.id!==c?.id) {
        descripcionCotizacion = '';
    }
    comprador = c;
    if (pagina==='Punto de venta') {
        receptorPos = {};
        const zona = document.querySelector('#cesta .receptor-pos');
        zona.outerHTML = fichaReceptor(resumenImportes(lineasActuales()).importe/100,c);
    }
    consultaCliente = '';
    document.querySelector('.cuenta-operacion').innerHTML = identificarCliente(pagina==='Nueva cotización');
    habilitarOperacion();
    if (enfocar) $(c ? 'buscar' : 'buscar-cliente')?.focus();
}
function habilitarOperacion() {
    const cesta = $('cesta');
    const lineas = lineasActuales();
    const bloquear = !lineas.length || faltaCliente() ||
        !!cesta.querySelector('[data-linea]:invalid') ||
        (pagina === 'Punto de venta' && resumenImportes(lineas).falta);
    cesta.querySelector('button.principal').disabled = bloquear;
    const receptor = cesta.querySelector('.receptor-pos');
    if (receptor) {
        const total = resumenImportes(lineas).importe/100;
        receptor.dataset.total = total;
        if (comprador && !comprador.finalDoc && total>700 && receptor.querySelector('[name=comprobantePos]').value==='CUENTA') {
            receptor.outerHTML = fichaReceptor(total,comprador);
        }
        validarReceptor(cesta.querySelector('.receptor-pos'));
    }
    const paso = $('siguiente-cot');
    if (paso) paso.textContent = pasoCotizacion(lineas);
    const almacen = cesta.querySelector('[data-op=pedido]');
    if (almacen) almacen.disabled = bloquear;
}
function solicitarClientes(input, paginaLista=1, demora=230) {
    detenerBusquedaCliente();
    consultaCliente = input.value;
    const q = consultaCliente.trim();
    const estado = $('estado-cuenta'), lista = $('cuentas-pos'), pasos = $('pasos-cuenta');
    lista.hidden = pasos.hidden = true;
    lista.innerHTML = pasos.innerHTML = '';
    input.removeAttribute('aria-activedescendant');
    input.setAttribute('aria-expanded','false');
    habilitarOperacion();
    if (q.length < 2) {
        estado.textContent = q ? 'Escribe al menos dos caracteres.' : '';
        return;
    }
    estado.textContent = 'Buscando…';
    const control = consultaActiva = new AbortController();
    const vigente = () => !control.signal.aborted && input === $('buscar-cliente') && input.value.trim() === q;
    esperaCliente = setTimeout(async ()=>{
        if (!vigente()) return;
        try {
            const {clientes} = await api({accion:'buscarClientes', consulta:q, pagina:paginaLista},control.signal);
            if (!vigente()) return;
            opcionesCliente = clientes.slice(0,5);
            const mas = clientes.length > 5;
            if (!opcionesCliente.length) {
                estado.textContent = pagina==='Nueva cotización'
                    ? 'No encontramos una cuenta activa con esos datos.'
                    : 'Sin coincidencias. Borra la búsqueda para vender sin cuenta.';
            } else {
                const desde = (paginaLista-1)*5;
                estado.textContent = mas || desde ? `Resultados ${desde+1}–${desde+opcionesCliente.length}` :
                    opcionesCliente.length===1 ? 'Una coincidencia. Pulsa Enter para elegir.' : 'Selecciona una cuenta.';
                lista.innerHTML = opcionesCliente.map((c,i)=>`<button id="cuenta-pos-${i}" type="button"
                    role="option" aria-selected="false" data-op="asociarCliente" data-id="${i}"
                    tabindex="-1">${detalleCuenta(c)}</button>`).join('');
                lista.hidden = false;
                input.setAttribute('aria-expanded','true');
            }
            pasos.innerHTML = (paginaLista>1 ? boton('Anterior','paginaCliente',paginaLista-1,'enlace') : '') +
                (mas ? boton('Siguiente','paginaCliente',paginaLista+1,'enlace') : '');
            pasos.hidden = !pasos.innerHTML;
        } catch (error) {
            if (!vigente()) return;
            estado.textContent = error.message;
            pasos.hidden = false;
            pasos.innerHTML = boton('Reintentar','paginaCliente',paginaLista,'enlace');
        }
    },demora);
}
function tecladoCliente(e) {
    if (e.isComposing) return;
    if (e.key==='Escape') {
        e.preventDefault();
        e.target.value='';
        return solicitarClientes(e.target);
    }
    if (!opcionesCliente.length) return;
    if (e.key==='Enter') {
        e.preventDefault();
        if (indiceCliente>=0 || opcionesCliente.length===1)
            elegirCliente(opcionesCliente[Math.max(0,indiceCliente)]);
        return;
    }
    if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const n = opcionesCliente.length;
    const i = indiceCliente<0 ? (e.key==='ArrowDown'?0:n-1) : (indiceCliente+(e.key==='ArrowDown'?1:n-1))%n;
    if (indiceCliente>=0) $('cuenta-pos-'+indiceCliente).setAttribute('aria-selected','false');
    indiceCliente=i;
    const opcion = $('cuenta-pos-'+i);
    opcion.setAttribute('aria-selected','true');
    e.target.setAttribute('aria-activedescendant',opcion.id);
    opcion.scrollIntoView({block:'nearest'});
}

function filtrarProductosPos() {
    const palabras = textoPlano(busqueda).split(/\s+/);
    const lista = productos().filter(x=>{
        if (categoriaTienda && categoriaTienda!=x.categoria) return false;
        const texto = textoPlano([x.nombre,x.grupo,x.codigo,x.fabricante].join(' '));
        return palabras.every(p=>texto.includes(p));
    });
    const exacto = busqueda.trim() && lista.find(x=>textoPlano(x.codigo)===textoPlano(busqueda));
    const encontrados = exacto ? [exacto] : lista;
    const tam = 12;
    filtro.pagina = Math.min(filtro.pagina,Math.max(1,Math.ceil(encontrados.length/tam)));
    const inicio = (filtro.pagina-1)*tam;
    const zona = $('filas-pos');
    zona.dataset.total = encontrados.length;
    zona.innerHTML = encontrados.length ? encontrados.slice(inicio,inicio+tam).map(lineaOperacion).join('') +
        (encontrados.length>tam ? numeracion(encontrados.length,tam) : '') :
        vacio('No hay productos que coincidan con tu búsqueda.');
    $('cantidad-pos').textContent = encontrados.length + (encontrados.length===1?' producto':' productos');
}

function pasoCotizacion(lineas) {
    if (!comprador) return 'Selecciona un cliente para continuar.';
    if (!lineas.length) return 'Agrega los productos que quieres cotizar.';
    return 'El stock se reserva cuando el cliente acepta.';
}

function resumenOperacion() {
    const cot = pagina === 'Nueva cotización';
    const lineas = datos.presentaciones.filter((f) => carrito[f.id]);
    const { importe, falta, base, igv, pct } = resumenImportes(lineas);
    const listo = lineas.length && !faltaCliente() && (cot || !falta);
    return `<section id="cesta" tabindex="-1" aria-label="Resumen">
        <div class="fila"><h3>${cot ? 'Resumen de cotización' : 'Venta en mostrador'}</h3>${lineas.length ? boton('Limpiar', 'limpiarOperacion', '', 'enlace') : ''}</div>
        <div class="cuenta-operacion">${identificarCliente(cot)}</div>
        ${cot?'':fichaReceptor(importe/100,comprador,null,receptorPos)}
        <div class="lineas">${articulosCarrito(lineas) || vacio('Agrega productos de la lista.')}</div>
        <div class="desglose-pos"><div>Valor sin IGV <span id="base-pos">${enSoles(base)}</span></div>
        <div>IGV (${pct} %) <span id="igv-pos">${enSoles(igv)}</span></div></div>
        <div class="fila total">${cot ? 'Total sin descuento' : 'Total con IGV'} <b>${enSoles(importe)}</b></div>
        ${cot ? `<button type="button" class="btn principal" data-op="cotizar" aria-describedby="siguiente-cot" ${listo?'':'disabled'}>Revisar precios y descuentos</button>
            <p class="siguiente-paso" id="siguiente-cot" role="status">${pasoCotizacion(lineas)}</p>` :
            `<div class="acciones-pos">
                <button type="button" class="btn principal" data-op="ventaDirecta" data-id="0" ${listo?'':'disabled'}>
                    ${icono('Caja',18)}${datos.caja?.length?'Cobrar y entregar':'Abrir caja para cobrar'}</button>
                <button type="button" class="btn suave" data-op="pedido" ${listo?'':'disabled'}>
                    ${icono('Inventario',17)}Solicitar preparación</button>
            </div>
            <p class="siguiente-paso">Al solicitar preparación se fija el comprobante. Cobra en Caja cuando el pedido esté listo.</p>`}
    </section>`;
}
function lineaOperacion(x) {
    const opciones = formatos(x.id);
    const f = opciones.find((v) => v.id === seleccion[x.id]) || opciones[0];
    const nombre = esc(x.nombre);
    return `<div class="renglon-pos" data-busca="${esc(textoPlano([x.nombre, x.grupo, x.codigo, x.fabricante].join(' ')))}" data-grupo="${x.categoria}">
        <div class="id-prod">${imagenProd(x)}<div><b>${nombre}</b><span>${esc(x.codigo)}</span></div></div>
        <div class="formato-pos">${opciones.length > 1 ? `<select class="form-select" aria-label="Presentación de ${nombre}" data-formato="${x.id}">${opciones.map((v) => `<option value="${v.id}" ${v.id === f.id ? 'selected' : ''}>${esc(v.nombre)}</option>`).join('')}</select>` : esc(f.nombre)}</div>
        <div class="importe-pos"><b>${soles(f.precio)}</b><span class="segunda">${f.stock} disp.</span></div>
        <div class="captura-pos"><input type="number" class="form-control cant" id="cantidad-${f.id}" min="1" max="99999" step="1" value="${esc(cantidades[f.id] || 1)}" aria-label="Cantidad de ${nombre}">
        <button class="btn principal" type="button" data-op="agregar" data-id="${f.id}" title="Agregar ${nombre}" aria-label="Agregar ${nombre}" ${pagina === 'Punto de venta' && !f.stock ? 'disabled' : ''}>${icono('agregar', 18)}</button></div>
    </div>`;
}
function operacion() {
    const grupos = familiasVisibles();
    return `<div class="tienda operacion"><section class="lista-pos">
        <div class="herramientas">${buscar('buscar', 'Buscar producto o código', busqueda)}
        <select class="form-select" id="grupo-pos" aria-label="Categoría"><option value="">Todas las categorías</option>
        ${grupos.map((c) => `<option value="${c.id}" ${c.id == categoriaTienda ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
        <p class="atajo-pos">Enter para agregar el único resultado.<span id="cantidad-pos"></span></p>
        <div class="renglon-pos rotulos-pos" aria-hidden="true"><span>Producto</span><span>Presentación</span><span>Precio</span><span>Cantidad</span></div>
        <div id="filas-pos"></div>
    </section>${resumenOperacion()}</div>`;
}
function familiasVisibles() {
    const listaProd = productos();
    const grupos = datos.categorias.filter((x) => x.activo && listaProd.some((p) => p.categoria === x.id));
    if (categoriaTienda && categoriaTienda !== 'cajas' && !grupos.some((c) => c.id == categoriaTienda))
        categoriaTienda = '';
    return grupos;
}
function pieTienda() {
    const negocio = datos.negocio?.[0];
    const medios = new Set(datos.mediosTienda);
    const marcas = [
        ['TARJETA', 'Visa', 'visa.svg'],
        ['TARJETA', 'Mastercard', 'mastercard.svg'],
        ['YAPE_PLIN', 'Yape', 'yape.svg'],
        ['YAPE_PLIN', 'Plin', 'plin.png'],
        ['EFECTIVO', 'Efectivo', 'efectivo.svg']
    ];
    const logos = marcas
        .filter(([medio]) => medios.has(medio))
        .map(
            ([, nombre, archivo]) =>
                `<li title="${nombre}"><img alt="${nombre}" src="assets/pagos/${archivo}"></li>`
        )
        .join('');
    return `<footer class="pie-tienda">
        <div class="marca-pie">${logo}<p>Recojo en tienda</p>${negocio ? `<p>${esc(negocio.direccion)}</p><small>${esc(negocio.nombre)} · RUC ${esc(negocio.ruc)}<br>${esc([negocio.telefono, negocio.correo].filter(Boolean).join(' · '))}</small>` : ''}</div>
        ${
            logos
                ? `<div class="pagos-pie"><h2 id="titulo-pagos">Medios de pago en tienda</h2>
            <ul aria-labelledby="titulo-pagos">${logos}</ul></div>`
                : ''
        }
        <div class="firma-pie">© ${new Date().getFullYear()} North Medical del Perú</div>
    </footer>`;
}
function cabeceraTienda(tareas) {
    const grupos = familiasVisibles();
    const lista = productos();
    const grupoActivo = pagina === 'Catálogo' && grupos.find((c) => c.id == categoriaTienda);
    const hayCajas = lista.some((x) => formatos(x.id).some((f) => !f.base));
    const acceso = (destino, dibujo, texto) =>
        `<button type="button" class="btn ${pagina === destino ? 'actual' : ''}" data-op="ver" data-id="${destino}" title="${destino === 'Mi perfil' ? esc(datos.nombre) : texto}">${icono(dibujo, 23)}<span>${texto}</span></button>`;
    const familia = (texto, id) =>
        boton(texto, 'familia', id, pagina === 'Catálogo' && categoriaTienda == id ? 'actual' : '');
    const historial = (destino, texto) => boton(icono(destino==='Ventas'?'Ventas':'Cotizaciones',17)+texto, 'ver', destino, pagina === destino ? 'actual' : '');
    return `<header class="cab-tienda">
        <div class="franja">
            <div class="marca-nav">${botonMenu()}<button class="logo" type="button" data-op="familia" data-id="" aria-label="North Medical, ver catálogo"><img src="assets/norte.svg" alt="">North<span>Medical</span></button></div>
            <form role="search" id="buscar-tienda">
                <input id="buscar" type="search" aria-label="Buscar productos, marcas o códigos" placeholder="Buscar productos, marcas o códigos" value="${esc(pagina === 'Catálogo' ? busqueda : '')}">
                <button type="submit" aria-label="Buscar">${icono('buscar', 22)}</button>
            </form>
            <nav class="accesos" aria-label="Cuenta y carrito">
                ${acceso('Pedidos', 'Pedidos', 'Mis pedidos')}
                <details id="cuenta-cliente">
                    <summary class="btn ${pagina==='Mi perfil'?'actual':''}">${icono('usuario',23)}<span>Mi cuenta ${icono('bajar',13)}</span></summary>
                    <div class="opciones-cuenta">${cuentaMenu()}</div>
                </details>
                <button type="button" class="btn" data-op="irCarrito" aria-haspopup="dialog" aria-controls="carrito-lateral" data-cantidad="${cantidadCarrito()}" aria-label="Carrito (${cantidadCarrito()})">${icono('carrito', 23)}<span>Carrito (${cantidadCarrito()})</span></button>
            </nav>
        </div>
        <nav class="linea-tienda" aria-label="Productos y compras">
            <div class="categorias-web">
                ${familia(icono('Catálogo', 17) + 'Catálogo', '')}
                ${
                    grupos.length
                        ? `<details class="menu-secciones" id="menu-secciones">
                    <summary class="btn ${grupoActivo ? 'actual' : ''}">${icono('filtro',17)}Categorías ${icono('bajar', 15)}</summary>
                    <div class="lista-secciones">${grupos
                        .map((c) => {
                            const opciones = lista.filter((x) => x.categoria === c.id);
                            return familia(
                                imagenProd(opciones[0]) +
                                    `<span>${esc(c.nombre)}<span class="segunda">${opciones.length} ${opciones.length === 1 ? 'producto' : 'productos'}</span></span>`,
                                c.id
                            );
                        })
                        .join('')}</div>
                </details>`
                        : ''
                }
                ${hayCajas ? familia(icono('Inventario',17)+'Venta por caja', 'cajas') : ''}
            </div>
            <select id="categoria-movil" aria-label="Explorar catálogo">
                ${pagina !== 'Catálogo' ? '<option value="" selected disabled>Catálogo</option>' : ''}
                <option value="">Todo el catálogo</option>
                ${hayCajas ? `<option value="cajas" ${pagina === 'Catálogo' && categoriaTienda === 'cajas' ? 'selected' : ''}>Venta por caja</option>` : ''}
                ${grupos.map((c) => `<option value="${c.id}" ${pagina === 'Catálogo' && categoriaTienda == c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}
            </select>
            <div class="historial-web">
                ${historial(cuentaCot(), 'Mis cotizaciones' + (tareas ? '<em>' + tareas + '</em>' : ''))}
                ${historial('Ventas', 'Mis compras')}
            </div>
        </nav>
    </header>`;
}
// La URL identifica el producto. El filtro y el borrador siguen en la pestaña.
const idEnlace = () => Number(/^#producto-([1-9][0-9]*)$/.exec(window.location.hash)?.[1] || 0);
let retornoFicha = null;
function quitarEnlace() {
    if (idEnlace()) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    retornoFicha = null;
}
function volverCatalogo() {
    if (retornoFicha) return window.history.back();
    quitarEnlace();
    pagina = 'Catálogo';
    pintar();
    window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => {
    if (datos.rol !== 'CLIENTE') return;
    const id = idEnlace();
    if (!id && pagina !== 'Producto') return;
    if (lateral.open) lateral.close();
    $('aviso').hidden = true;
    if (id) {
        if (pagina === 'Catálogo') {
            retornoFicha = { id, y: window.scrollY };
            if (categoriaTienda === 'cajas') {
                const cajas = formatos(id).filter((f) => !f.base);
                const caja = cajas.find((f) => f.id === seleccion[id]) || cajas[0];
                if (caja) seleccion[id] = caja.id;
            }
        }
        pagina = 'Producto';
        pintar();
        window.scrollTo(0, 0);
        $('nombre-ficha')?.focus({ preventScroll: true });
    } else {
        const volver = retornoFicha;
        retornoFicha = null;
        pagina = 'Catálogo';
        pintar();
        window.scrollTo(0, volver?.y || 0);
        if (volver) $('enlace-producto-' + volver.id)?.focus({ preventScroll: true });
    }
});
function resumenFicha(f, n) {
    if (!Number.isInteger(n) || n < 1 || n > 99999)
        return '<span class="bajo">Ingresa una cantidad de 1 a 99999.</span>';
    const enCesta = carrito[f.id] || 0;
    return `<div class="fila"><span>${textoCantidad(f, n)}</span><b>${enSoles(importeLinea(f, n))}</b></div>
        ${enCesta ? `<span>Ya tienes ${textoCantidad(f, enCesta)} en el carrito.</span>` : ''}
        ${n + enCesta > f.stock ? '<span class="bajo">La cantidad supera el stock. Puedes agregarla para solicitar una cotización.</span>' : ''}`;
}
function fichaCliente(x) {
    if (!x) return vacio('Este producto ya no está disponible en el catálogo.');
    const opciones = formatos(x.id),
        unidad = opciones.find((o) => o.base);
    const f = opciones.find((o) => o.id === seleccion[x.id]) || opciones[0];
    const n = Number(cantidades[f.id] || 1);
    const ahorro = unidad ? importeLinea(unidad, f.factor) - centimos(f.precio) : 0;
    return `<section class="ficha-cliente" aria-labelledby="nombre-ficha">
        ${imagenProd(x, 'foto-ficha')}
        <div class="datos-ficha">
            <div class="referencia-ficha">${esc(x.grupo)}<span>Código ${esc(x.codigo)}</span></div>
            <h1 id="nombre-ficha" tabindex="-1">${esc(x.nombre)}</h1>
            ${x.fabricante ? `<div class="marca-ficha">Marca · ${esc(x.fabricante)}</div>` : ''}
            ${x.descripcion ? `<p>${esc(x.descripcion)}</p>` : ''}
            <div class="precio-ficha"><strong>${soles(f.precio)}</strong> por ${medida(f, 1)} · IGV incluido</div>
            <h2>Presentación</h2>
            <div class="formatos-ficha">${opciones
                .map(
                    (
                        v
                    ) => `<button type="button" data-op="formatoFicha" data-id="${v.id}" aria-pressed="${v.id === f.id}">
                <b>${v.base ? 'Unidad' : 'Caja de ' + v.factor + ' unidades'}</b>
                <span>${soles(v.precio)} · ${v.stock ? v.stock + (v.stock === 1 ? ' disponible' : ' disponibles') : 'Agotado'}</span>
            </button>`
                )
                .join('')}</div>
            ${ahorro > 0 ? `<p class="ahorro-ficha">Ahorras ${enSoles(ahorro)} por caja frente a la compra por unidad.</p>` : ''}
            <h2>Cantidad</h2>
            ${controlesCompra(f, n, esc(x.nombre), true)}
            <output class="importe-ficha" id="desglose-ficha" for="cantidad-${f.id}" aria-live="polite">${resumenFicha(f, n)}</output>
            <div class="retiro-ficha">${icono('punto', 17)} Recojo en tienda</div>
        </div>
    </section>`;
}
function catalogo() {
    const lista = productos();
    let contenido;
    if (categoriaTienda === 'cajas') {
        const cajas = lista.filter((x) => formatos(x.id).some((f) => !f.base));
        contenido = `<div class="productos">${cajas.map(tarjeta).join('')}</div>`;
    } else {
        contenido = familiasVisibles()
            .map((c) => {
                const grupo = lista.filter((p) => p.categoria === c.id);
                return `<div class="grupo-productos">
                <div class="cab-grupo"><h2>${esc(c.nombre)}</h2>
                    ${boton('Ver categoría' + icono('flecha', 16), 'familia', c.id, 'enlace')}</div>
                <div class="productos">${grupo.map(tarjeta).join('')}</div>
            </div>`;
            })
            .join('');
    }
    return `<div class="tienda"><div class="estante">
        <div id="secciones-tienda" class="${categoriaTienda || busqueda ? 'lista-plana' : ''}">${contenido}</div>
        <div class="vacio" id="sin" hidden>No hay productos que coincidan con tu búsqueda.</div>
    </div></div>`;
}
function filtrarTienda() {
    if (esOperacion()) return filtrarProductosPos();
    let visibles = 0;
    const termino = textoPlano(busqueda);
    $('secciones-tienda')?.classList.toggle('lista-plana', !!categoriaTienda || !!termino);
    document.querySelectorAll('[data-busca]').forEach((c) => {
        c.hidden =
            !c.dataset.busca.includes(termino) ||
            (!!categoriaTienda && categoriaTienda !== 'cajas' && c.dataset.grupo != categoriaTienda);
        if (!c.hidden) visibles++;
    });
    $('sin').hidden = visibles > 0;
    if ($('resultados'))
        $('resultados').textContent = visibles + (visibles === 1 ? ' producto' : ' productos');
}


function datosDelCarrito(lineas) {
    const items = lineas.map(f=>f.id+':'+carrito[f.id]).join(',');
    const precios = Object.fromEntries(lineas.map(f=>['visto_'+f.id,f.precio.toFixed(2)]));
    return {items,...precios};
}

// El pago se revisa antes de enviar el pedido. Cerrar o volver conserva el carrito.
function pagoDelCarrito() {
    const lineas = lineasActuales();
    const {importe,falta} = resumenImportes(lineas);
    if (!lineas.length || falta || lineas.length!==Object.keys(carrito).length)
        throw new Error('Revisa el stock y las cantidades del carrito.');
    return {
        tipo:'CARRITO', codigo:'Tu pedido', total:importe/100,
        lineas:lineas.map(f=>({pres:f.id,nombre:prod(f.producto).nombre,formato:f.nombre,
            cantidad:carrito[f.id],precio:f.precio})),
        campos:Object.entries(datosDelCarrito(lineas)).map(([k,v])=>
            `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('')
    };
}

function revisarCompra() {
    const lineas = lineasActuales();
    const {importe,base,igv,pct,falta} = resumenImportes(lineas);
    if (falta || !lineas.length || lateral.querySelector('input:invalid'))
        return aviso('Revisa las cantidades antes de continuar.',true);
    if (faltaIdentificacion(importe/100)) return;
    const tienda = datos.negocio?.[0];
    lateral.close();
    modal.innerHTML = `<div class="revisar-compra">
        <div class="fila"><h3 id="titulo">Revisar pedido</h3>${accionIcono('cerrarModal','cerrar','Cerrar')}</div>
        <div class="bloque-recojo">${icono('punto',22)}<div><b>Recojo en tienda</b>
        <div>${esc(tienda?.direccion || tienda?.nombre || 'North Medical')}</div></div></div>
        <div class="resumen-lineas">${lineas.map(f=>`<div class="renglon"><div>
            <b>${esc(prod(f.producto).nombre)}</b><span class="segunda">${esc(f.nombre)} · ${carrito[f.id]} × ${soles(f.precio)}</span>
            </div><strong>${enSoles(importeLinea(f,carrito[f.id]))}</strong></div>`).join('')}</div>
        <div class="fila">Valor sin IGV <span>${enSoles(base)}</span></div>
        <div class="fila">IGV (${pct} %) <span>${enSoles(igv)}</span></div>
        <div class="fila total">Total a pagar <b>${enSoles(importe)}</b></div>
        ${comprobanteCuenta()}
        <p>Al confirmar, quedan definidos el comprobante y la forma de pago.</p>
        <div id="error" hidden role="alert"></div>
        <div class="acciones">${boton('Editar carrito','volverCesta','','enlace')}
        ${boton('Confirmar y pagar al recoger','reservarCaja','',mediosWeb().length?'suave':'principal')}
        ${mediosWeb().length?boton('Continuar al pago en línea','reservarWeb','','principal'):''}</div></div>`;
    modal.showModal();
    modal.scrollTop = 0;
}
function repetirCompra(id) {
    const venta = datos.movimientos.find(x=>x.id===id && x.tipo==='VENTA');
    if (!venta || datos.rol !== 'CLIENTE' || relacionado(venta,'PEDIDO')?.estado!=='ENTREGADO') return;
    const copia = {...carrito};
    const disponibles = new Set(productos().map(x=>x.id));
    for (const linea of venta.lineas) {
        const f = formato(linea.pres);
        const cantidad = (copia[linea.pres] || 0) + linea.cantidad;
        if (!f || !disponibles.has(f.producto) || cantidad>f.stock || cantidad>99999)
            return aviso('No hay disponibilidad suficiente de ' + linea.nombre + ' en esa presentación. El carrito sigue igual.',true);
        copia[linea.pres] = cantidad;
    }
    if (Object.keys(copia).length>100) return aviso('El carrito admite 100 presentaciones.',true);
    carrito = copia;
    guardarCarrito();
    intencion = 'pedido';
    modal.close();
    contadorTienda();
    abrirCarrito();
    aviso('Productos agregados con los precios actuales. Revisa el total.');
}

