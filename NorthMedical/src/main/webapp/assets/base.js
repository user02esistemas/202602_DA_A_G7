'use strict';
const $ = (id) => document.getElementById(id);
const app = $('app'),
    modal = $('modal'),
    lateral = $('carrito-lateral');
const esc = (v) =>
    String(v ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
const soles = (n) => 'S/ ' + Number(n).toFixed(2);
const logo = '<div class="logo"><img src="assets/norte.svg" alt="">North<span>Medical</span></div>';
const boton = (texto, op, id = '', estilo = 'suave') =>
    `<button type="button" class="btn ${estilo}" data-op="${op}" data-id="${esc(id)}">${texto}</button>`;
const campo = (nombre, titulo, v = '', tipo = 'text', attrs = 'required') =>
    `<label>${titulo}<input class="form-control" type="${tipo}" name="${nombre}" value="${esc(v)}" ${attrs}></label>`;
const lista = (nombre, titulo, datos, v, opcional = false, vacio = 'Sin marca') =>
    `<label>${titulo}<select class="form-select" name="${nombre}" ${opcional ? '' : 'required'}><option value="">${opcional ? vacio : 'Selecciona una opción'}</option>${datos
        .filter((x) => x.activo !== false)
        .map(
            (x) =>
                `<option value="${esc(x.id ?? x.nombre)}" ${x.id === v ? 'selected' : ''}>${esc(x.nombre)}</option>`
        )
        .join('')}</select></label>`;
const dinero = (k, t, v = '') => campo(k, t, v, 'number', 'min="0" step="0.01" required');
const enviar = (t) => `<button class="btn principal" type="submit">${t}</button>`;
const vacio = (t) => `<div class="vacio">${t}</div>`;
let datos = {},
    pagina = '',
    carrito = {},
    carritoRestaurado = false,
    timer,
    ocupado = false;
const igvPct = (doc) => {
    const v = Number(doc?.igv ?? datos.negocio?.[0]?.igv ?? 18);
    return Number.isFinite(v) && v >= 0 && v <= 100 ? v : 18;
};
const diasAlertaVencimiento = () => {
    const v = Number(datos.negocio?.[0]?.diasAlerta ?? 30);
    return Number.isFinite(v) && v >= 0 ? v : 30;
};
function claveCarrito() {
    if (!datos.rol) return '';
    return 'nm.carrito.' + datos.rol + '.' + (datos.perfil?.usuario || datos.miId || datos.nombre || '');
}
function guardarCarrito() {
    const k = claveCarrito();
    if (!k) return;
    if (datos.rol === 'CLIENTE') recordarPrecios();
    try {
        if (Object.keys(carrito).length) sessionStorage.setItem(k, JSON.stringify(carrito));
        else sessionStorage.removeItem(k);
        if (datos.rol === 'CLIENTE') {
            if (Object.keys(carrito).length) sessionStorage.setItem(k + '.detalle', JSON.stringify(detalleVisto));
            else sessionStorage.removeItem(k + '.detalle');
        }
    } catch {}
}
function restaurarCarrito() {
    if (carritoRestaurado) return;
    carritoRestaurado = true;
    const k = claveCarrito();
    if (!k || Object.keys(carrito).length) return;
    try {
        const guardado = JSON.parse(sessionStorage.getItem(k) || 'null');
        if (guardado && typeof guardado === 'object') {
            for (const [id, n] of Object.entries(guardado)) {
                if (/^[1-9][0-9]*$/.test(id) && Number.isInteger(n) && n >= 1 && n <= 99999)
                    carrito[id] = n;
            }
            if (datos.rol === 'CLIENTE')
                detalleVisto = JSON.parse(sessionStorage.getItem(k + '.detalle') || 'null') || {};
        }
    } catch {}
}
const permite = (...roles) => datos.rol === 'ADMINISTRADOR' || roles.includes(datos.rol);
const productos = () =>
    datos.productos.filter(
        (x) =>
            x.activo &&
            datos.categorias.some((c) => c.id === x.categoria && c.activo) &&
            (!x.marca || datos.marcas.some((m) => m.id === x.marca && m.activo))
    );
function aviso(t, error = false) {
    const caja = modal.open ? modal : lateral.open ? lateral : null;
    let n = caja ? caja.querySelector('#error,#error-carrito,[data-aviso]') : $('aviso');
    if (caja && !n) {
        n = document.createElement('div');
        n.dataset.aviso = '';
        n.setAttribute('role','alert');
        caja.prepend(n);
    }
    n.hidden = false;
    n.textContent = t;
    n.className = error ? 'error' : 'ok';
    clearTimeout(timer);
    if (error && modal.open) n.scrollIntoView({block:'nearest'});
    timer = setTimeout(() => (n.hidden = true), error ? 9000 : 5000);
}
async function api(p, signal) {
    const res = await fetch(
        'api',
        p
            ? {
                  method: 'POST', signal,
                  headers: { 'X-CSRF': document.querySelector('meta[name=csrf]').content },
                  body: new URLSearchParams(p)
              }
            : { cache: 'no-store' }
    ).catch(() => {
        if (p?.accion === 'buscarClientes') throw Error('No se pudo buscar. Revisa la conexión.');
        throw Error(
            p
                ? 'Se perdió la conexión. Actualiza y revisa si se guardó antes de repetir.'
                : 'No se pudo conectar al servidor.'
        );
    });
    if (!res.headers.get('content-type')?.includes('application/json'))
        throw Error('El servidor no responde. Revisa la conexión a la base de datos.');
    const r = await res.json();
    if (res.status === 403 && p?.accion === 'salir') {
        location.replace('./');
        throw Error('Vuelve a iniciar sesión.');
    }
    if (!res.ok) throw Error(p?.accion==='buscarClientes' && res.status===409 ? 'No se pudo consultar la lista de clientes.' : r.error);
    return r;
}
// Una lectura compartida para navegación rápida. Al guardar se invalida cualquier respuesta anterior.
let lecturaPanel = null, ultimaLectura = -Infinity;
function invalidarPanel() {
    lecturaPanel = null;
    ultimaLectura = -Infinity;
}
async function cargar(fondo = false) {
    if (fondo && (ocupado || performance.now() - ultimaLectura < 5000)) return;
    if (!lecturaPanel) lecturaPanel = api();
    const lectura = lecturaPanel;
    let panel;
    try {
        panel = await lectura;
    } catch (error) {
        if (lecturaPanel !== lectura) return;
        lecturaPanel = null;
        throw error;
    }
    if (lecturaPanel !== lectura) return;
    lecturaPanel = null;
    if (!panel.rol || (datos.rol && (panel.rol !== datos.rol || panel.miId !== datos.miId))) {
        location.replace('./');
        return;
    }
    if (panel.movimientos?.some(d=>d.recotizable)) {
        const vigentes = new Set(panel.presentaciones.filter(f=>f.cotizable).map(f=>f.id));
        for (const d of panel.movimientos)
            if (d.recotizable && !d.lineas.some(l=>vigentes.has(l.pres))) d.recotizable = false;
    }
    if (fondo && !admiteActualizacion()) return;
    ultimaLectura = performance.now();
    if (fondo && JSON.stringify(panel) === JSON.stringify(datos)) return;
    const y = window.scrollY;
    datos = panel;
    restaurarCarrito();
    if (datos.rol !== 'CLIENTE') depurarOperacion();
    guardarCarrito();
    if (!pagina) pagina = datos.rol === 'CLIENTE' && idEnlace() ? 'Producto' : inicioRol[datos.rol];
    pintar();
    if (fondo) window.scrollTo(0,y);
    return panel;
}
async function guardar(p, siguiente = '') {
    if (ocupado) return;
    ocupado = true;
    invalidarPanel();
    let guardado = false;
    try {
        const anterior = datos.movimientos?.find(x=>x.id===Number(p.id));
        const r = await api(p);
        if (r.recargar) {
            if (p.accion === 'entrar' && idEnlace()) location.reload();
            else location.replace('./');
            return;
        }
        guardado = true;
        modal.close();
        if (['cotizar', 'pedido', 'pedidoWeb', 'ventaDirecta'].includes(p.accion)) {
            if (pagina === 'Producto') quitarEnlace();
            lateral.close();
            intencion = 'pedido';
            borradores.delete(pagina);
            descripcionCotizacion = '';
            consultaCliente = '';
            cantidades = {};
            carrito = {};
            guardarCarrito();
            comprador = null;
            receptorPos = {};
            if (p.accion==='ventaDirecta') {
                busqueda = '';
                categoriaTienda = '';
                seleccion = {};
                filtro.pagina = 1;
            } else pagina = p.accion === 'cotizar' ? cuentaCot() : 'Pedidos';
        }
        if (p.accion === 'recotizar') pagina = cuentaCot();
        if (['aceptar','aceptarPagar'].includes(p.accion)) pagina = 'Pedidos';
        if (['cotizar', 'recotizar', 'pedido', 'pedidoWeb', 'aceptar','aceptarPagar'].includes(p.accion))
            reiniciarFiltrosDoc();
        await cargar();
        if (['cotizar', 'recotizar', 'pedido', 'pedidoWeb', 'aceptar','aceptarPagar'].includes(p.accion)) window.scrollTo(0, 0);
        if (terminarOperacion(p,r,siguiente,anterior)) return;
        aviso(
            p.accion === 'pedido' && datos.rol !== 'CLIENTE'
                ? `Pedido ${r.codigo} enviado a almacén. Podrás cobrarlo cuando esté preparado.`
                : p.accion === 'cotizar' && datos.rol !== 'CLIENTE'
                  ? `Cotización ${r.codigo} registrada.`
                  : {
                        usuario: 'Trabajador registrado.',
                        asignarRol: 'Rol actualizado. El trabajador debe volver a iniciar sesión.',
                        perfil: 'Perfil actualizado.',
                        pedido: `Pedido ${r.codigo} reservado. Paga en Caja al recogerlo.`,
                        cotizar: `Solicitud ${r.codigo} enviada. Aquí verás la oferta.`,
                        ventaDirecta: 'Venta cobrada y entregada.',
                        cobrar: 'Pago registrado. Falta confirmar la entrega.',
                        preparar: 'Pedido listo para recoger.',
                        pedidoWeb: `Pedido ${r.codigo} pagado. Revisa la preparación en Mis pedidos.`,
                        cobrarEntregar: 'Pago y entrega registrados.',
                        entregar: 'Entrega registrada. Se descontaron las existencias.',
                        aceptar: 'Pedido reservado con el precio acordado.',
                        aceptarPagar: 'Cotización aceptada y pago registrado. Consulta Mis pedidos.',
                        ofertar:
                            datos.movimientos.find((x) => x.id == p.id)?.estado === 'EN_REVISION'
                                ? 'Oferta pendiente de aprobación.'
                                : 'Oferta enviada al cliente.',
                        aprobar: 'Oferta publicada por 7 días.',
                        fraccionar: 'Se actualizaron las cajas y unidades del lote.',
                        merma: 'Merma registrada y existencias actualizadas.',
                        reasignarLotes: 'Se reasignaron lotes vigentes al pedido.',
                        cambiarClave: 'Contraseña actualizada.',
                        cancelar: 'Operación cancelada.',
                        lote: 'Lote registrado en almacén.'
                    }[p.accion] || 'Cambios guardados.'
        );
    } catch (e) {
        if (p.codigoRetiro && modal.open) modal.querySelector('[name=codigoRetiro]')?.select();
        if (guardado) {
            app.innerHTML = vacio('Operación guardada. Actualiza la página para ver los cambios.');
            return;
        }
        if (['ventaDirecta','asignarRol','cerrar','abrir','cobrar','cobrarEntregar','preparar','entregar','cancelar','aceptar','aceptarPagar'].includes(p.accion) &&
            /acceso ya cambió|turno cambió|cambios en los cobros|turno abierto|estado actual|ya está cerrada|cotización ya venció/i.test(e.message)) {
            modal.close();
            try {
                await cargar();
                aviso(e.message.split('. Actualiza')[0].replace(/\.$/,'')+'. Vista actualizada. Revisa los datos antes de continuar.',true);
            } catch { aviso(e.message,true); }
            return;
        }
        if (
            ['ventaDirecta', 'pedido', 'pedidoWeb', 'cotizar'].includes(p.accion) &&
            /stock insuficiente|cambió|inactivo/i.test(e.message)
        ) {
            if (datos.rol === 'CLIENTE') {
                modal.close();
                abrirCarrito(true);
                return;
            }
            try {
                await cargar();
                modal.close();
            } catch {
                /* Mantener el aviso original si la consulta falla. */
            }
        }
        if (modal.open && /estado actual|sin stock|no se pudo validar la reserva|inexistente o inactivo/i.test(e.message)) {
            modal.close();
            try { await cargar(); } catch { /* Mostrar el error de la operación. */ }
        }
        aviso(e.message, true);
    } finally {
        ocupado = false;
    }
}
function cuenta(modo) {
    return (
        (modo==='entrar' ? '' : camposNombre({},true)) +
        campo(
            'usuario',
            'Usuario',
            '',
            'text',
            'required minlength="3" maxlength="60" autocomplete="username"'
        ) +
        campo(
            'clave',
            'Contraseña',
            '',
            'password',
            `required minlength="8" maxlength="72" autocomplete="${modo === 'entrar' ? 'current-password' : 'new-password'}" placeholder="Mínimo 8 caracteres"`
        )
    );
}
function tabla(titulos, filas, mensaje = 'Aún no hay registros.') {
    return filas.length
        ? `<div class="table-responsive"><table class="table align-middle"><thead><tr>${titulos.map((t) => '<th>' + t + '</th>').join('')}</tr></thead><tbody>${filas.map((f) => '<tr>' + f.map((c, i) => '<td data-label="' + esc(titulos[i]) + '">' + c + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`
        : vacio(mensaje);
}
function estado(x) {
    return `<span class="estado ${x.activo ? '' : 'off'}">${x.activo ? 'Activo' : 'Inactivo'}</span>`;
}
function edicion(t, x) {
    const editar = boton('Editar', t === 'usuario' ? 'editarUsuario' : t, x.id);
    const cambiarRol = t === 'usuario' && x.id !== datos.miId && permite()
        ? '<button type="button" class="btn cambiar-rol" data-op="asignarRol" data-id="' + esc(x.id) +
            '" aria-haspopup="dialog" aria-label="Cambiar rol de ' + esc(x.nombre) + '">Cambiar rol</button>'
        : '';
    const estadoCuenta =
        t === 'usuario' && x.id === datos.miId
            ? ''
            : boton(x.activo ? 'Desactivar' : 'Activar', 'estado-' + t, x.id, x.activo ? 'enlace desactivar' : 'enlace activar');
    return `<div class="acciones">${cambiarRol}${editar}${estadoCuenta}</div>`;
}
// Los índices duran únicamente lo que dura el catálogo recibido del servidor.
let indice;
function indiceCatalogo() {
    if (indice && indice.lista === datos.presentaciones && indice.articulos === datos.productos) return indice;
    const porProducto = new Map(), porId = new Map(), stock = new Map();
    for (const f of datos.presentaciones) {
        if (!porProducto.has(f.producto)) porProducto.set(f.producto, []);
        porProducto.get(f.producto).push(f);
        porId.set(f.id, f);
        stock.set(f.producto, (stock.get(f.producto) || 0) + f.factor * f.stock);
    }
    indice = {lista:datos.presentaciones, articulos:datos.productos, porProducto, porId, stock,
        productos:new Map(datos.productos.map(p=>[p.id,p]))};
    return indice;
}
const formatos = (id) => indiceCatalogo().porProducto.get(id) || [];
const formato = (id) => indiceCatalogo().porId.get(id);
const prod = (id) => indiceCatalogo().productos.get(id);
const libres = (id) => indiceCatalogo().stock.get(id) || 0;
const cuentaCot = () => (datos.rol === 'CLIENTE' ? 'Mis cotizaciones' : 'Cotizaciones');
const inicioRol = {
    ADMINISTRADOR: 'Resumen',
    CAJERO: 'Caja',
    ALMACENERO: 'Pedidos',
    ASESOR_COMERCIAL: 'Cotizaciones',
    CLIENTE: 'Catálogo'
};
const esOperacion = (v = pagina) => v === 'Punto de venta' || v === 'Nueva cotización';
let descripcionCotizacion = '',
    comprador = null,
    consultaCliente = '',
    busqueda = '',
    seleccion = {};
const borradores = new Map();
function cambiarVista(destino) {
    if (pagina === destino) return;
    if (esOperacion())
        borradores.set(pagina, {
            carrito,
            descripcionCotizacion,
            comprador,
            consultaCliente,
            busqueda,
            seleccion,
            cantidades,
            categoriaTienda
        });
    if (esOperacion(destino)) {
        const anterior = borradores.get(destino);
        ({ carrito, descripcionCotizacion, comprador, consultaCliente, busqueda, seleccion, cantidades, categoriaTienda } = anterior || {
            carrito: {},
            descripcionCotizacion: '',
            comprador: null,
            consultaCliente: '',
            busqueda: '',
            seleccion: {},
            cantidades: {},
            categoriaTienda: ''
        });
    }
    pagina = destino;
    if (esOperacion()) depurarOperacion();
}
function depurarOperacion() {
    for (const id of Object.keys(carrito))
        if (!formato(+id)?.cotizable) delete carrito[id];
}

const textoPlano = (v) =>
    String(v ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
const enStock = (p) => libres(p.id) > p.minimo;
const filtro = { texto: '', grupo: '', marca: '', estado: '', lote: '', pagina: 1, tab: 'Productos' };
const fechaCorta = (f) => (f ? f.slice(0, 10).split('-').reverse().join('/') : 'Sin fecha');
const buscar = (id, placeholder, v = '') =>
    `<div class="buscador">${icono('buscar')}<input type="search" class="form-control" id="${id}" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(v)}"></div>`;
const accionIcono = (op, n, etiqueta, id = '') =>
    `<button type="button" class="accion-icono" title="${esc(etiqueta)}" aria-label="${esc(etiqueta)}" data-op="${op}" data-id="${esc(id)}">${icono(n)}</button>`;
const buscaProd = (p, q) =>
    textoPlano([p.nombre, p.codigo, p.grupo, p.fabricante].join(' ')).includes(textoPlano(q));
const opcionesGrupo = (valor) =>
    datos.categorias
        .filter((c) => c.activo)
        .map((c) => `<option value="${c.id}" ${valor == c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`)
        .join('');
const opcionesMarca = (valor) =>
    (datos.marcas || [])
        .filter((m) => m.activo)
        .map((m) => `<option value="${m.id}" ${valor == m.id ? 'selected' : ''}>${esc(m.nombre)}</option>`)
        .join('');

