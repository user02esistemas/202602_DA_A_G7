'use strict';

const nombresRol = {
    ADMINISTRADOR: 'Administrador',
    ASESOR_COMERCIAL: 'Asesor comercial',
    CLIENTE: 'Cliente',
    CAJERO: 'Cajero',
    ALMACENERO: 'Almacenero'
};
function iniciales(nombre) {
    return nombre.trim().split(/\s+/).slice(0,2)
        .map(p => Array.from(p)[0]).join('').toLocaleUpperCase('es');
}
const identidad = (nombre, rol) =>
    `<div class="identidad"><strong aria-hidden="true">${esc(iniciales(nombre))}</strong><div><b>${esc(nombre)}</b><span>${esc(nombresRol[rol] || rol)}</span></div></div>`;

// El cliente puede abrir su perfil. Para el equipo solo mostramos la identidad del turno.
function cuentaMenu() {
    const cliente = datos.rol === 'CLIENTE';
    const rol = nombresRol[datos.rol];
    const nombre = datos.nombre?.trim() || datos.perfil?.usuario || rol;
    const mismoNombre = nombre.toLocaleLowerCase('es') === rol.toLocaleLowerCase('es');
    const login = mismoNombre && datos.usuarios?.find(u => u.id === datos.miId)?.usuario;
    const texto = cliente ? 'Mi perfil' : !mismoNombre ? rol : login ? '@'+login : '';
    const actual = pagina === 'Mi perfil' ? 'aria-current="page"' : '';
    const ficha = `<strong class="avatar-cuenta" aria-hidden="true">${esc(iniciales(nombre))}</strong>
        <span class="nombre-cuenta"><b>${esc(nombre)}</b>${texto ? '<span>'+esc(texto)+'</span>' : ''}</span>`;
    const usuario = cliente
        ? `<button type="button" class="ficha-cuenta perfil-cliente" data-op="ver" data-id="Mi perfil"
                title="${esc(nombre)}" ${actual}>${ficha}${icono('siguiente',17)}</button>`
        : `<div class="ficha-cuenta" title="${esc(mismoNombre ? nombre : nombre+' · '+rol)}">${ficha}</div>`;
    return `<div class="perfil" data-rol="${esc(datos.rol)}">
        ${usuario}
        <button type="button" class="clave-menu" data-op="cambiarClave" data-id="0" aria-label="Cambiar contraseña" title="Cambiar contraseña">
            ${icono('candado',16)}<span>Cambiar clave</span>
        </button>
        <button type="button" class="salida-menu" data-op="salir" aria-label="Cerrar sesión" title="Cerrar sesión">
            ${icono('salir',17)}<span>Cerrar sesión</span>
        </button>
    </div>`;
}


function miPerfil() {
    const p = datos.perfil;
    const empresa = p.tipoPersona==='JURIDICA';
    const dato = (etiqueta,v) => v ? `<div><dt>${etiqueta}</dt><dd>${esc(v)}</dd></div>` : '';
    return `<section class="mi-perfil">
        <dl aria-label="Datos de la cuenta">
            ${dato('Usuario',p.usuario)}
            ${dato('Tipo de persona',tiposPersona[p.tipoPersona])}
            ${dato('Tipo de cliente',tiposCliente[p.tipoCliente] || p.tipoCliente)}
            ${dato('Fecha de registro',p.registro)}
        </dl>
        <form data-form="perfil">
            ${versionFicha(p)}
            <input type="hidden" name="tipoPersona" value="${esc(p.tipoPersona)}">
            <div class="perfil-campos">
                <div>
                    <h2>${icono('Clientes',20)}${empresa?'Datos de la empresa':'Datos personales'}</h2>
                    <div class="identidad-cliente ${empresa?'empresa-perfil':''}">${identidadCliente(p,true)}</div>
                </div>
                <div>
                    <h2>${icono('contacto',20)}Contacto</h2>
                    <div class="datos-cliente">${contactoDeCliente(p)}</div>
                </div>
            </div>
            <div class="acciones">
                <button type="reset" class="btn suave" hidden>Deshacer cambios</button>
                ${enviar('Guardar cambios')}
            </div>
        </form>
    </section>`;
}


let observadorCesta;
function pintar() {
    observadorCesta?.disconnect();
    detenerBusquedaCliente();
    const vistas = {},
        cliente = datos.rol === 'CLIENTE';
    if (permite('ALMACENERO')) {
        vistas.Inventario = inventario;
        vistas.Lotes = lotes;
    }
    const elegido = cliente && pagina === 'Producto' ? productos().find((x) => x.id === idEnlace()) : null;
    if (cliente) {
        vistas['Catálogo'] = catalogo;
        vistas.Producto = () => fichaCliente(elegido);
    }
    if (datos.rol === 'CAJERO') vistas['Punto de venta'] = operacion;
    if (permite('ASESOR_COMERCIAL')) vistas['Nueva cotización'] = operacion;
    if (permite('CLIENTE', 'ASESOR_COMERCIAL')) vistas[cuentaCot()] = () => documentos('COTIZACION');
    if (permite('CLIENTE', 'CAJERO', 'ALMACENERO')) vistas.Pedidos = () => documentos('PEDIDO');
    if (permite('CLIENTE', 'CAJERO')) vistas.Ventas = () => documentos('VENTA');
    if (cliente) vistas['Mi perfil'] = miPerfil;
    if (datos.rol === 'CAJERO') vistas.Caja = caja;
    if (permite())
        Object.assign(vistas, {
            Resumen: resumenGeneral,
            Usuarios: usuarios,
            Clientes: clientes,
            Proveedores: proveedores,
            Actividad: actividad,
            Ajustes: configuracion
        });
    const tareas = datos.movimientos.filter(
        (x) =>
            x.tipo === 'COTIZACION' &&
            (cliente
                ? x.estado === 'OFERTADA'
                : ['PENDIENTE', 'DEVUELTA'].includes(x.estado) || (permite() && x.estado === 'EN_REVISION'))
    ).length;
    if (!vistas[pagina]) pagina = inicioRol[datos.rol];
    const secciones = {
        ADMINISTRADOR: [
            ['Inicio', ['Resumen']],
            ['Almacén', ['Inventario', 'Lotes', 'Proveedores']],
            ['Comercial', ['Clientes', 'Cotizaciones', 'Pedidos', 'Ventas']],
            ['Administración', ['Usuarios', 'Actividad', 'Ajustes']]
        ],
        ALMACENERO: [['Almacén', ['Pedidos', 'Lotes', 'Inventario']]],
        CAJERO: [['Atención en tienda', ['Caja', 'Punto de venta', 'Pedidos', 'Ventas']]],
        ASESOR_COMERCIAL: [['Gestión comercial', ['Cotizaciones', 'Nueva cotización']]]
    }[datos.rol];
    const etiquetas = {
        Pedidos: datos.rol === 'ALMACENERO' ? 'Preparación y entrega' : 'Pedidos',
        Ventas: 'Ventas',
        Ajustes: 'Configuración',
        Caja: 'Caja',
        Cotizaciones: 'Cotizaciones'
    };
    const activa =
        pagina === 'Nueva cotización' && permite()
            ? 'Cotizaciones'
            : pagina;
    const porPreparar = datos.movimientos.filter(x=>x.tipo==='PEDIDO' && estadoCoincide(x,'PREPARACION')).length;
    const enlace = (v) => {
        const nombre = esc(etiquetas[v] || v);
        const cuenta = v === cuentaCot() ? tareas : v === 'Caja' ? datos.movimientos.filter(paraRecojo).length :
            v === 'Pedidos' && datos.rol==='ALMACENERO' ? porPreparar : 0;
        return `<button type="button" class="btn ${v === activa ? 'actual' : ''}" data-op="ver"
            data-id="${esc(v)}" aria-label="${nombre}">${icono(v,20)}<span class="texto-nav">${nombre}</span>
            ${cuenta ? `<em>${cuenta}</em>` : ''}</button>`;
    };
    const menu = cliente
        ? ''
        : secciones
              .filter(([, op]) => op.some((v) => vistas[v]))
              .map(
                  ([titulo, op]) =>
                      `<div class="grupo-nav"><small>${titulo}</small>${op
                          .filter((v) => vistas[v])
                          .map(enlace)
                          .join('')}</div>`
              )
              .join('');
    const accion = {
        Inventario: boton(icono('imprimir', 16) + 'Stock bajo PDF', 'reporteStock', '', 'suave') + boton(icono('descargar', 16) + 'Excel', 'csvInventario', '', 'suave') + altaInventario(),
        Lotes: boton(icono('imprimir', 16) + 'Vencimientos PDF', 'reporteLotes', '', 'suave') + boton(icono('descargar', 16) + 'Excel', 'csvLotes', '', 'suave') + boton(icono('agregar') + 'Registrar lote', 'lote', '', 'principal'),
        Ventas: !cliente ? boton(icono('imprimir', 16) + 'PDF', 'reporteVentas', '', 'suave') + boton(icono('descargar', 16) + 'Excel', 'csvVentas', '', 'suave') : '',
        Clientes: boton(icono('agregar') + 'Nuevo cliente', 'cliente', '', 'principal'),
        Proveedores: boton(icono('agregar') + 'Nuevo proveedor', 'proveedor', '', 'principal'),
        Usuarios: boton(icono('agregar') + 'Nuevo trabajador', 'usuario', '', 'principal'),
        Caja: boton(icono('agregar') + 'Nueva venta en tienda', 'ver', 'Punto de venta', 'principal'),
        'Punto de venta': boton('Ver pedidos', 'ver', 'Pedidos', 'suave'),
        'Nueva cotización': boton('Ver cotizaciones', 'ver', 'Cotizaciones', 'suave'),
        Cotizaciones: boton(icono('agregar') + 'Nueva cotización', 'ver', 'Nueva cotización', 'principal'),
        'Mis cotizaciones': boton('Ir al catálogo' + icono('flecha'), 'ver', 'Catálogo', 'principal'),
        Pedidos: cliente
            ? boton('Ir al catálogo', 'ver', 'Catálogo', 'principal')
            : vistas['Punto de venta']
              ? boton(icono('agregar') + 'Nueva venta en tienda', 'ver', 'Punto de venta', 'principal')
              : ''
    };
    const esTienda = cliente && pagina === 'Catálogo';
    const ficha = cliente && pagina === 'Producto';
    document.title = elegido ? elegido.nombre + ' | North Medical' : 'North Medical | Gestión comercial';
    const cabecera = cliente ? cabeceraTienda(tareas) : '';
    const tituloCliente = {
        Catálogo:
            categoriaTienda === 'cajas'
                ? 'Venta por caja'
                : datos.categorias.find((c) => c.id == categoriaTienda)?.nombre || 'Catálogo',
        Pedidos: 'Mis pedidos',
        Ventas: 'Mis compras'
    };
    const titulo = cliente ? tituloCliente[pagina] || pagina : etiquetas[pagina] || pagina;
    const scrollMenu = $('nav-equipo')?.scrollTop;
    app.innerHTML = `<div class="entorno ${cliente ? 'cliente' : 'equipo'}">
    ${cliente ? cabecera : `<aside class="barra"><div class="cabecera">${logo}${botonMenu()}</div><nav id="nav-equipo" aria-label="Secciones">${menu}</nav>${cuentaMenu()}</aside>`}
    ${panelMenu(menu,cliente,tareas)}
    <div class="espacio">
    <main class="panel${ficha ? ' pagina-ficha' : ''}"><header class="titulo">
    ${ficha ? boton(icono('anterior', 18) + 'Volver al catálogo', 'volverCatalogo', '', 'enlace') : `<div><h1>${esc(titulo)}</h1>${pagina === 'Inventario' ? resumenInventario() : ''}</div>`}
    <div class="acciones">${esTienda ? '<span id="resultados" aria-live="polite"></span>' : ''}${pagina==='Mi perfil'?'':accionIcono('actualizar', 'actualizar', 'Actualizar')}${accion[pagina] || ''}</div></header>
    ${vistas[pagina]()}</main></div>
    ${cliente ? pieTienda() : ''}
    ${esTienda || esOperacion() ? boton((cliente ? icono('carrito') + 'Carrito' : 'Resumen') + ' (' + cantidadCarrito() + ')', 'irCarrito', '', 'atajo principal') : ''}</div>`;
    document
        .querySelector('.barra nav .actual,.cab-tienda nav .actual')
        ?.setAttribute('aria-current', 'page');
    estadoMenu();
    if (scrollMenu && !cliente) $('nav-equipo').scrollTop = scrollMenu;
    $('menu-panel').querySelector('.actual')?.setAttribute('aria-current','page');
    document.querySelectorAll('.subnav .btn,.filtros-tienda .btn').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.matches('.enCurso,.activo')));
    });
    if (esTienda || esOperacion()) {
        filtrarTienda();
        if (esOperacion() && consultaCliente && !comprador) solicitarClientes($('buscar-cliente'));
        const atajo = document.querySelector('.atajo');
        const carritoSuperior = document.querySelector('.accesos [data-op=irCarrito]');
        const visibles = new Set();
        atajo.hidden = true;
        observadorCesta = new IntersectionObserver((entradas) => {
            for (const e of entradas) {
                if (e.isIntersecting) visibles.add(e.target);
                else visibles.delete(e.target);
            }
            atajo.hidden = visibles.size > 0;
        });
        observadorCesta.observe(carritoSuperior || $('cesta'));
    }
}

// La barra fija del equipo puede contraerse. El menú superpuesto usa un diálogo
// nativo para aislar el foco y devolverlo al botón al cerrar con Escape.
const anchoEquipo = matchMedia('(min-width:1081px)');
let barraCompacta = false;
try { barraCompacta = localStorage.getItem('nm.barraCompacta') === '1'; } catch {}
const botonMenu = () => `<button type="button" class="accion-icono abrir-menu" data-op="menu"
    title="Abrir menú" aria-label="Abrir menú" aria-expanded="false">${icono('menu',22)}</button>`;

function panelMenu(menu, cliente, tareas) {
    if (cliente) {
        const ir = (nombre, dibujo, titulo) => boton(icono(dibujo,19) + titulo, 'ver', nombre,
            pagina === nombre ? 'actual' : '');
        const grupos = familiasVisibles();
        const cajas = productos().some(p => formatos(p.id).some(f => !f.base));
        const activa = id => pagina === 'Catálogo' && String(categoriaTienda) === String(id);
        const elegida = grupos.find(c => activa(c.id));
        const opcion = (id, titulo) => boton(titulo, 'familia', id, activa(id) ? 'actual' : '');
        menu = `<div class="grupo-nav explorar-tienda" role="group" aria-labelledby="titulo-tienda">
            <span class="titulo-panel" id="titulo-tienda">Tienda</span>
            ${opcion('', icono('Catálogo',19)+'Catálogo')}
            ${cajas ? opcion('cajas', icono('Inventario',19)+'Venta por caja') : ''}
            ${grupos.length ? `<details class="categorias-panel">
                <summary class="btn${elegida?' con-seleccion':''}">
                    ${icono('filtro',19)}<span>Categorías${elegida ? `<small>${esc(elegida.nombre)}</small>` : ''}</span>
                    ${icono('bajar',16)}
                </summary>
                <div class="opciones-panel">
                    ${grupos.map(c => opcion(c.id,esc(c.nombre) + (c === elegida ? icono('check',16) : ''))).join('')}
                </div>
            </details>` : ''}
        </div>
        <div class="grupo-nav actividad-cliente" role="group" aria-labelledby="titulo-actividad">
            <span class="titulo-panel" id="titulo-actividad">Mi actividad</span>
            ${ir('Pedidos','Pedidos','Mis pedidos')}
            ${ir(cuentaCot(),'Cotizaciones','Mis cotizaciones' + (tareas ? `<em>${tareas}</em>` : ''))}
            ${ir('Ventas','Ventas','Mis compras')}
        </div>`;
    }
    return `<dialog id="menu-panel" aria-label="Menú principal">
        <div class="cabecera">${logo}${accionIcono('cerrarMenu','cerrar','Cerrar menú')}</div>
        <nav aria-label="Secciones">${menu}</nav>
        ${cuentaMenu()}
    </dialog>`;
}


function estadoMenu() {
    const btn = document.querySelector('.abrir-menu');
    if (!btn) return;
    const fijo = datos.rol !== 'CLIENTE' && anchoEquipo.matches;
    const abierto = fijo ? !barraCompacta : $('menu-panel').open;
    const titulo = fijo ? (abierto ? 'Contraer menú' : 'Expandir menú') : 'Abrir menú';
    btn.title = titulo;
    btn.setAttribute('aria-label',titulo);
    btn.setAttribute('aria-controls',fijo ? 'nav-equipo' : 'menu-panel');
    btn.setAttribute('aria-expanded',String(abierto));
    document.querySelector('.entorno').classList.toggle('contraida',fijo && barraCompacta);
}
function alternarMenu() {
    const panel = $('menu-panel');
    if (datos.rol !== 'CLIENTE' && anchoEquipo.matches) {
        barraCompacta = !barraCompacta;
        try { localStorage.setItem('nm.barraCompacta',barraCompacta ? '1' : '0'); } catch {}
    } else if (panel.open) panel.close();
    else {
        const categorias = panel.querySelector('.categorias-panel');
        if (categorias) categorias.open = false;
        panel.showModal();
        panel.querySelector('nav').scrollTop = 0;
    }
    estadoMenu();
}
anchoEquipo.addEventListener('change', () => {
    if (datos.rol !== 'CLIENTE') $('menu-panel')?.close();
    estadoMenu();
});
document.addEventListener('close', (e) => {
    if (e.target.id === 'menu-panel') estadoMenu();
}, true);


const fechaLocal = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima'}).format(new Date());
function resumenGeneral() {
    const docs = datos.movimientos;
    const pedidos = docs.filter(x=>x.tipo==='PEDIDO');
    const ventas = docs.filter(x=>x.tipo==='VENTA' && x.estado==='PAGADA');
    const dia = fechaLocal();
    const hoy = ventas.filter(x=>x.fecha.slice(0,10)===dia);
    const enCaja = hoy.filter(x=>!x.prueba && x.canalPago==='POS');
    const suma = (lista) => enSoles(lista.reduce((total,x)=>total+centimos(x.total),0));
    const bajos = productos().filter(x=>!enStock(x)).sort((a,b)=>libres(a.id)-libres(b.id));
    const revision = docs.filter(x=>x.tipo==='COTIZACION' && x.estado==='EN_REVISION');
    const pendientes = pedidos.filter(x=>(!x.prueba || datos.pagoWeb) && estadoCoincide(x,'PREPARACION'));
    const listos = pedidos.filter(paraRecojo);
    const dias = diasAlertaVencimiento();
    const limite = new Date(dia + 'T00:00:00Z');
    limite.setUTCDate(limite.getUTCDate() + dias);
    const hasta = limite.toISOString().slice(0, 10);
    const lotesCriticos = (datos.lotes || []).filter(
        (l) => (l.cantidad > 0 || l.abiertas > 0) && (!l.vigente || (l.vence && l.vence <= hasta))
    );
    const lotesVencidos = lotesCriticos.filter((l) => !l.vigente).length;
    const indicador = (titulo,n,op,clave,icon,nota)=>`<button type="button" data-op="${op}" data-id="${clave}">
        <span>${icono(icon,18)}${titulo}</span><b>${n}</b><span>${nota}${icono('flecha',16)}</span></button>`;
    const lista = (titulo,docs,link,vacioTxt)=>`<section><div class="fila"><h3>${titulo}</h3>${boton('Ver todo','ver',link,'enlace')}</div>
        ${docs.slice(0,5).map(d=>`<button type="button" class="fila-resumen" data-op="verDocumento" data-id="${d.id}">
            <span><b>${esc(d.codigo)}</b><span class="segunda">${esc(d.cliente)}</span></span>
            <span>${estadoDoc(d)}</span><b>${soles(d.total)}</b>${icono('siguiente',16)}</button>`).join('') || vacio(vacioTxt)}</section>`;
    return `<div class="inicio-admin">
        <div class="indicadores">
        ${indicador('Ventas de hoy',suma(hoy),'ventasHoy','Ventas','Ventas',hoy.length+(hoy.length===1?' registro · ':' registros · ')+fechaCorta(dia))}
        ${indicador('Por preparar',pendientes.length,'preparacion','Pedidos','Inventario','Revisar pedidos')}
        ${indicador('Listos para recojo',listos.length,'recojo','Pedidos','Pedidos',listos.filter(x=>x.estado==='PREPARADO').length+' por cobrar')}
        ${indicador('Por reponer',bajos.length,'resumen',1,'bajo',lotesCriticos.length ? `${lotesCriticos.length} ${lotesCriticos.length===1?'lote crítico':'lotes críticos'}` : 'Ver inventario')}
        </div>
        ${lotesCriticos.length ? `<section class="alerta-lotes"><div class="fila"><div><h3>Control de vencimientos</h3><span class="segunda">${lotesVencidos ? `${lotesVencidos} no ${lotesVencidos===1?'vigente':'vigentes'} · ` : ''}${lotesCriticos.length - lotesVencidos} por vencer en los próximos ${dias} días</span></div><div class="acciones">${boton('Revisar lotes','lotesCriticos','','suave')}${boton(icono('imprimir',16)+'PDF','reporteLotes','','enlace')}</div></div></section>` : ''}
        <div class="paneles-resumen">
        ${lista('Descuentos por aprobar',revision,'Cotizaciones','No hay descuentos pendientes de aprobación.')}
        ${lista('Pedidos en curso',pendientes.concat(listos).sort((a,b)=>b.id-a.id),'Pedidos','No hay pedidos en curso.')}
        <section><div class="fila"><h3>Stock por reponer</h3>${boton('Ver todo','resumen',1,'enlace')}</div>
            ${bajos.slice(0,5).map(x=>`<button type="button" class="fila-resumen" data-op="detalle" data-id="${x.id}">
            ${imagenProd(x)}<span><b>${esc(x.nombre)}</b><span class="segunda">Mínimo · ${x.minimo} unidades</span></span>
            <b class="bajo">${libres(x.id)} libres</b>${icono('siguiente',16)}</button>`).join('')||vacio('Todos los productos superan su mínimo.')}</section>
        <section><div class="fila"><h3>Cobros en caja de hoy</h3>${boton('Ver ventas','ventasHoy','Ventas','enlace')}</div>
          ${enCaja.length ? [...new Set(enCaja.map(v=>v.medio))].map(medio=>{
              const grupo=enCaja.filter(v=>v.medio===medio);
              return `<div class="renglon">${esc(nombreMedio[medio] || medio || 'Sin especificar')}
                  <span>${grupo.length} ${grupo.length===1?'venta':'ventas'}</span><b>${suma(grupo)}</b></div>`;
          }).join('') : vacio('Aún no hay cobros en caja hoy.')}</section>
        </div>
        <section class="barra-reportes">
            <div class="fila"><div><h3>Reportes de gestión</h3><span class="segunda">Exporta reportes actualizados en formato PDF A4 o Excel (CSV).</span></div></div>
            <div class="grid-reportes">
                <div class="tarjeta-reporte">
                    <div><b>Ventas registradas</b><span class="segunda">${ventas.length} ${ventas.length===1?'venta pagada':'ventas pagadas'} · ${suma(ventas)}</span></div>
                    <div class="acciones">${boton(icono('imprimir', 15) + 'PDF', 'reporteVentas', '', 'suave')}${boton(icono('descargar', 15) + 'Excel', 'csvVentas', '', 'enlace')}</div>
                </div>
                <div class="tarjeta-reporte">
                    <div><b>Inventario y stock bajo</b><span class="segunda">${bajos.length} ${bajos.length===1?'artículo por reponer':'artículos por reponer'} de ${productos().length}</span></div>
                    <div class="acciones">${boton(icono('imprimir', 15) + 'PDF', 'reporteStock', '', 'suave')}${boton(icono('descargar', 15) + 'Excel', 'csvInventario', '', 'enlace')}</div>
                </div>
                <div class="tarjeta-reporte">
                    <div><b>Vencimientos de lotes</b><span class="segunda">${lotesCriticos.length} ${lotesCriticos.length===1?'lote en alerta':'lotes en alerta'} (ventana ${dias} días)</span></div>
                    <div class="acciones">${boton(icono('imprimir', 15) + 'PDF', 'reporteLotes', '', 'suave')}${boton(icono('descargar', 15) + 'Excel', 'csvLotes', '', 'enlace')}</div>
                </div>
            </div>
        </section></div>`;
}

