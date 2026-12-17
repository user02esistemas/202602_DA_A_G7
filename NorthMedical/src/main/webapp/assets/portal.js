'use strict';

function mostrarVista() {
    pintar();
    window.scrollTo(0, 0);
    cargar(true).catch(e => aviso(e.message, true));
}
function abrirTienda(categoria = '', texto = '') {
    if (pagina === 'Producto') quitarEnlace();
    categoriaTienda = categoria;
    busqueda = texto;
    pagina = 'Catálogo';
    mostrarVista();
}
document.addEventListener('change', (e) => {
    if (e.target.closest('.receptor-pos')) return actualizarReceptor(e.target,true);
    if (e.target.matches('select[name=rol]')) return actualizarAcceso(e.target);
    if (e.target.name === 'tipoPersona') return cambiarIdentidad(e.target);
    if (e.target.name === 'tipoDocumento') return cambiarDocumento(e.target);
    if (e.target.dataset.linea && !e.target.validity.valid) {
        e.target.value = carrito[e.target.dataset.linea];
        editarLinea(e.target);
        return aviso('Usa una cantidad entera entre 1 y 99999.', true);
    }
    if (e.target.name === 'medio' && ['pedidoWeb','aceptarPagar'].includes(e.target.form.dataset.form)) {
        $('datos-web').innerHTML = camposWeb(e.target.value);
        return;
    }
    if (e.target.name === 'medio') {
        $('datos-pago').innerHTML = camposCobro(e.target.value,totalDelCobro(e.target.form));
        revisarCobro(e.target.form);
    }
    if (e.target.dataset.filtroDoc) {
        filtrosDoc[e.target.dataset.filtroDoc] = e.target.value;
        return refrescarDocs();
    }
    if (e.target.id === 'vigencia-lote') {
        filtro.lote=e.target.value;
        filtro.pagina=1;
        if ($('filas-lotes')) $('filas-lotes').innerHTML = filasLotes();
        else pintar();
        return;
    }
    if (e.target.matches('[data-merma-origen]')) {
        const opt = e.target.selectedOptions[0];
        const cant = e.target.form?.elements.namedItem('cantidad');
        if (opt && cant) {
            cant.max = opt.dataset.max;
            cant.value = opt.dataset.max;
        }
        return;
    }
    if (e.target.id === 'categoria-movil') return abrirTienda(e.target.value);
    if (e.target.dataset.formato) {
        const producto = prod(Number(e.target.dataset.formato));
        seleccion[producto.id] = Number(e.target.value);
        const fila = e.target.closest('article, .renglon-pos');
        if (!fila) return pintar();
        fila.outerHTML = esOperacion() ? lineaOperacion(producto) : tarjeta(producto);
        app.querySelector('[data-formato="' + producto.id + '"]')?.focus({preventScroll:true});
        return;
    }
    if (['grupo-inv', 'marca-inv', 'estado-inv'].includes(e.target.id)) {
        const clave = { 'grupo-inv': 'grupo', 'marca-inv': 'marca', 'estado-inv': 'estado' }[e.target.id];
        filtro[clave] = e.target.value;
        filtro.pagina = 1;
        $('filas-inv').innerHTML = filasInventario();
    }
    if (e.target.id === 'grupo-pos') {
        filtro.pagina = 1;
        categoriaTienda = e.target.value;
        filtrarTienda();
    }

});
document.addEventListener('input',e=>{
    const perfil = e.target.closest('[data-form=perfil]');
    if (perfil) perfil.querySelector('[type=reset]').hidden = false;
    const fila = e.target.closest('.fila-serie');
    if (fila) actualizarSerie(fila);
});
document.addEventListener('reset',e=>{
    if (e.target.dataset.form==='perfil') {
        e.preventDefault();
        e.target.closest('.mi-perfil').outerHTML = miPerfil();
        app.querySelector('[data-form=perfil] input:not([type=hidden])').focus({preventScroll:true});
        return;
    }
    if (e.target.dataset.form==='series')
        queueMicrotask(()=>e.target.querySelectorAll('.fila-serie').forEach(actualizarSerie));
});

document.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id === 'buscar-tienda') return abrirTienda('', $('buscar').value.trim());
    if (e.target.dataset.form==='recotizar') {
        const solicitud = revisarRecotizacion(e.target);
        if (solicitud) guardar(solicitud);
        return;
    }
    if (e.target.dataset.form==='cerrar' && !confirmarCierre(e.target)) return;
    if (['ventaDirecta','cobrar','cobrarEntregar'].includes(e.target.dataset.form) && !revisarCobro(e.target)) return;
    if (['ofertar','cotizar'].includes(e.target.dataset.form)) {
        for (const precio of e.target.querySelectorAll('[data-precio]'))
            precio.value = precio.valueAsNumber.toFixed(2);
    }
    if (e.target.dataset.form==='cambiarClave') {
        const nueva = e.target.elements.namedItem('claveNueva')?.value || '';
        const confirmar = e.target.elements.namedItem('claveConfirmar')?.value || '';
        if (nueva !== confirmar) return aviso('Las contraseñas nuevas no coinciden.', true);
    }
    guardar({ ...Object.fromEntries(new FormData(e.target)), accion: e.target.dataset.form });
});
modal.addEventListener('paste', e => {
    if (e.target.matches('.digito-pago')) pegarBilletera(e);
});
// Al salir del campo, mostrar el descuento que corresponde al precio en céntimos.
modal.addEventListener('focusout', e => {
    if (!e.target.matches('[data-porcentaje]')) return;
    const precio = e.target.closest('.oferta').querySelector('[data-precio]');
    if (precio.validity.valid && e.target.validity.valid) e.target.value = porcentajeOferta(precio);
});
modal.addEventListener('click', e => {
    if (e.target.matches('.digito-pago')) e.target.select();
});
modal.addEventListener('beforeinput', e => {
    if (!e.target.matches('.digito-pago')) return;
    if (e.inputType === 'deleteContentBackward' && !e.target.value) {
        teclaBilletera({target:e.target,key:'Backspace',preventDefault:()=>e.preventDefault()});
    } else if (e.inputType === 'insertText' && e.data && !/^[0-9]$/.test(e.data)) {
        e.preventDefault();
    }
});
document.addEventListener('input', (e) => {
    if (e.target.closest('.receptor-pos')) return actualizarReceptor(e.target,false);
    if (e.target.matches('[data-form=cotizar] [name=descripcion]')) {
        descripcionCotizacion = e.target.value;
        return;
    }
    if (e.target.matches('[data-solicitud]')) {
        const campo = e.target;
        campo.closest('label').querySelector('[data-contador]').textContent = campo.value.length+'/500';
        if (!campo.form) descripcionCotizacion = campo.value;
        return;
    }
    if (e.target.matches('[data-incluir],[data-cantidad-cot]')) return revisarRecotizacion(e.target.form);
    if (e.target.dataset.ejemplo) {
        validarDatoPago(e.target);
        if (e.target.matches('.digito-pago')) {
            if (e.target.value && !moverDigito(e.target,1)) e.target.select();
            return;
        }
        return actualizarTarjeta();
    }
    if (e.target.id === 'buscar-cliente') return solicitarClientes(e.target);
    if (e.target.id === 'buscar-directorio') return filtrarDirectorio(e.target.value);
    if (e.target.id === 'buscar-imagen') return buscarImagen(e.target.value);
    if (
        e.target.name === 'nombre' &&
        e.target.form?.dataset.form === 'producto' &&
        $('ruta-imagen').dataset.auto === 'true'
    ) {
        return mostrarImagen(sugerirImagen(e.target.value), true);
    }
    if (e.target.dataset.linea) return editarLinea(e.target);
    if (e.target.matches('[data-precio],[data-porcentaje]')) return actualizarOferta(e.target);
    if (e.target.dataset.factor)
        $('conversion').textContent =
            Number(e.target.value) * Number(e.target.dataset.factor) + ' unidades sueltas';
    if (e.target.classList.contains('cant')) {
        const id = Number(e.target.id.split('-')[1]);
        cantidades[id] = e.target.value;
        actualizarDetalle(id);
    }
    if (e.target.id === 'buscar' && (pagina === 'Catálogo' || esOperacion())) {
        busqueda = e.target.value;
        if (esOperacion()) filtro.pagina = 1;
        if (datos.rol === 'CLIENTE' && categoriaTienda) {
            const cursor = e.target.selectionStart;
            categoriaTienda = '';
            pintar();
            $('buscar').focus({ preventScroll: true });
            $('buscar').setSelectionRange(cursor, cursor);
        } else filtrarTienda();
    }
    if (e.target.id === 'buscar-doc') {
        filtro.texto = e.target.value;
        refrescarDocs();
    }
    if (e.target.id === 'buscar-inv') {
        filtro.texto = e.target.value;
        filtro.pagina = 1;
        $('filas-inv').innerHTML = filasInventario();
    }
    if (e.target.id === 'buscar-lote') {
        filtro.texto = e.target.value;
        filtro.pagina = 1;
        if ($('filas-lotes')) $('filas-lotes').innerHTML = filasLotes();
        else pintar();
    }
    if (e.target.id === 'buscar-actividad') {
        const termino = textoPlano(e.target.value);
        const filas = $('tabla-actividad')?.querySelectorAll('tbody tr') || [];
        let visibles = 0;
        for (const fila of filas) {
            fila.hidden = !textoPlano(fila.textContent).includes(termino);
            if (!fila.hidden) visibles++;
        }
        if ($('sin-actividad')) $('sin-actividad').hidden = visibles > 0 || !filas.length;
    }
    if (e.target.name === 'monto' && $('diferencia')) {
        $('diferencia').textContent = e.target.validity.valid
            ? diferenciaCaja(datos.caja[0], e.target.value)
            : '';
    }
    if (['pago','referencia'].includes(e.target.name) && ['ventaDirecta','cobrar','cobrarEntregar'].includes(e.target.form?.dataset.form))
        revisarCobro(e.target.form);
});
document.addEventListener('keydown', (e) => {
    if (e.target.id === 'buscar-cliente') return tecladoCliente(e);
    if (e.target.matches('.digito-pago')) return teclaBilletera(e);
    if (e.target.id === 'buscar' && esOperacion() && e.key==='Enter' && !e.isComposing) {
        if (busqueda.trim() && $('filas-pos').dataset.total==='1') {
            e.preventDefault();
            const agregar = $('filas-pos').querySelector('[data-op=agregar]');
            if (agregar.disabled) return aviso('Esa presentación está agotada.',true);
            agregar.click();
            $('buscar').focus();
            $('buscar').select();
        }
        return;
    }
    if (e.target.id === 'buscar-imagen' && e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        $('imagenes-disponibles').querySelector('button:not([hidden])')?.click();
        return;
    }
    const cuenta = $('cuenta-cliente');
    if (e.key === 'Escape' && cuenta?.open) {
        cuenta.open = false;
        cuenta.querySelector('summary').focus();
        return;
    }
    const menu = $('menu-secciones');
    if (e.key === 'Escape' && menu?.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
    }
});
document.addEventListener('click', async (e) => {
    const menu = $('menu-secciones');
    if (menu?.open && !menu.contains(e.target)) menu.open = false;
    const b = e.target.closest('[data-op]');
    const cuenta = $('cuenta-cliente');
    if (cuenta?.open && (!cuenta.contains(e.target) || b)) cuenta.open=false;
    if (e.target === lateral && e.clientX < lateral.getBoundingClientRect().left) return lateral.close();
    const panel = $('menu-panel');
    if (panel?.open && e.target === panel && e.clientX >= panel.getBoundingClientRect().right)
        return panel.close();
    if (!b || ocupado) return;
    if (b.dataset.op === 'menu') return alternarMenu();
    if (panel?.open) panel.close();
    if (b.dataset.op === 'cerrarMenu') return;
    const op = b.dataset.op,
        id = Number(b.dataset.id);

    if (op === 'grupoDoc') {
        filtrosDoc.estado=b.dataset.id;
        return refrescarDocs();
    }
    if (op === 'limpiarDocs') {
        reiniciarFiltrosDoc();
        document.querySelectorAll('.registro-filtros input,.registro-filtros select').forEach(i=>i.value='');
        refrescarDocs();
        return $('buscar-doc').focus();
    }
    if (['verTicket','descargarTicket','imprimirDoc'].includes(op)) return gestionarTicket(op,id);
    if (['reporteVentas','reporteStock','reporteLotes'].includes(op)) return descargarReportePdf(op);
    if (['csvVentas','csvInventario','csvLotes','csvKardex'].includes(op)) return exportarCsv(op);
    if (op === 'verKardex') return verKardex(id);
    if (op === 'lotesCriticos') {
        Object.assign(filtro, { pagina: 1, estado: '', grupo: '', marca: '', lote: 'critico', tab: 'Productos', texto: '' });
        pagina = 'Lotes';
        pintar();
        window.scrollTo(0, 0);
        return;
    }
    if (op === 'repetirCompra') return repetirCompra(id);
    if (op === 'volverRevision') {
        modal.close();
        return revisarCompra();
    }
    if (op === 'volverCesta') {
        modal.close();
        return abrirCarrito();
    }
    if (op === 'descargarOferta') return descargarOferta(id);
    if (op === 'recotizar') return volverACotizar(id);
    if (op === 'verDocumento') return verDocumento(id);
    if (op === 'importeCaja') {
        const input = modal.querySelector('input[name=pago]');
        input.value = (id/100).toFixed(2);
        input.dispatchEvent(new Event('input',{bubbles:true}));
        return;
    }
    if (op === 'galeria') return abrirGaleria();
    if (op === 'cerrarGaleria') return $('galeria').close();
    if (op === 'elegirImagen') {
        mostrarImagen(biblioteca.find((x) => x.id === b.dataset.id) || estandar);
        return $('galeria').close();
    }
    if (op === 'ojo') {
        const clave = $('claveAcceso'),
            ver = clave.type === 'password';
        clave.type = ver ? 'text' : 'password';
        b.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña');
        b.innerHTML = icono(ver ? 'ocultar' : 'ojo');
        return;
    }
    if (op === 'restarCantidad' || op === 'sumarCantidad') {
        const input = $('cantidad-' + id);
        input.value = Math.min(
            99999,
            Math.max(1, (Math.floor(Number(input.value)) || 0) + (op === 'sumarCantidad' ? 1 : -1))
        );
        cantidades[id] = input.value;
        return actualizarDetalle(id);
    }
    if (op === 'modoPedido' || op === 'modoCotizar') {
        intencion = op === 'modoPedido' ? 'pedido' : 'cotizar';
        return actualizarCarrito(op);
    }
    if (op === 'irCarrito') {
        if (datos.rol === 'CLIENTE') return abrirCarrito();
        return $('cesta').scrollIntoView({ behavior: 'smooth' });
    }
    if (op === 'cerrarCarrito') return lateral.close();
    if (op === 'sincronizarCarrito' || op === 'actualizarCotizacion')
        return sincronizarCarrito(op === 'actualizarCotizacion');
    if (op === 'continuarCompra') {
        lateral.close();
        if (pagina === 'Producto') return volverCatalogo();
        if (pagina !== 'Catálogo' || (!cantidadCarrito() && (categoriaTienda || busqueda)))
            return abrirTienda();
        return;
    }
    if (op === 'vaciarCarrito') {
        if (!window.confirm('¿Quitar todos los productos del carrito?')) return;
        carrito = {};
        guardarCarrito();
        descripcionCotizacion = '';
        intencion = 'pedido';
        return actualizarCarrito(op, id);
    }
    if (op === 'asociarCliente') {
        if (opcionesCliente[id]) elegirCliente(opcionesCliente[id]);
        return;
    }
    if (op === 'cambiarCliente' || op === 'quitarCliente') return elegirCliente(null);
    if (op === 'paginaCliente') {
        const campo = $('buscar-cliente');
        campo.focus({preventScroll:true});
        return solicitarClientes(campo,id,0);
    }
    if (op === 'limpiarOperacion') {
        if (!window.confirm('¿Vaciar el detalle y quitar el cliente seleccionado?')) return;
        carrito = {};
        guardarCarrito();
        descripcionCotizacion = '';
        comprador = null;
        receptorPos = {};
        consultaCliente = '';
        cantidades = {};
        return pintar();
    }
    if (op === 'volverCatalogo') return volverCatalogo();
    if (op === 'formatoFicha') {
        const f = formato(id);
        seleccion[f.producto] = id;
        pintar();
        document.querySelector('.formatos-ficha [aria-pressed=true]')?.focus({ preventScroll: true });
        return;
    }
    if (op === 'detalle') return detalleProducto(id);
    if (op === 'lotesProducto') {
        modal.close();
        filtro.pagina = 1;
        filtro.lote='';
        filtro.texto = prod(id).nombre;
        pagina = 'Lotes';
        pintar();
        window.scrollTo(0, 0);
        return;
    }
    if (op === 'familia') {
        if (datos.rol === 'CLIENTE') return abrirTienda(b.dataset.id);
        categoriaTienda = b.dataset.id;
        return pintar();
    }
    if (op === 'sub') {
        filtro.tab = b.dataset.id;
        return pintar();
    }
    if (op === 'paginar' && esOperacion()) {
        filtro.pagina = id;
        filtrarProductosPos();
        $('buscar').scrollIntoView({block:'nearest'});
        return;
    }
    if (op === 'paginar' && $('filas-doc')) {
        filtro.pagina = id;
        $('filas-doc').innerHTML = filasDocumentos($('filas-doc').dataset.tipo);
        $('filas-doc').scrollIntoView({ block: 'nearest' });
        return;
    }
    if (op === 'paginar' && $('filas-lotes')) {
        filtro.pagina = id;
        $('filas-lotes').innerHTML = filasLotes();
        $('filas-lotes').scrollIntoView({ block: 'nearest' });
        return;
    }
    if (op === 'paginar') {
        filtro.pagina = id;
        pintar();
        document.querySelector('.panel section').scrollIntoView({ block: 'start' });
        return;
    }
    if (op === 'resumen') {
        Object.assign(filtro, {
            pagina: 1,
            estado: id === 0 ? 'activo' : id === 1 ? 'bajo' : '',
            grupo: '',
            marca: '',
            lote: '',tab: 'Productos',
            texto: ''
        });
        pagina = id === 2 ? 'Lotes' : 'Inventario';
        return pintar();
    }
    if (op === 'cerrarModal') return modal.close();
    if (op === 'salir') return guardar({ accion: op });
    if (op === 'ver' && pagina === 'Mi perfil' && b.dataset.id === pagina) {
        document.querySelector('[data-form=perfil] input:not([type=hidden])')?.focus();
        return;
    }
    if (['ver','actualizar','ventasHoy','preparacion','recojo'].includes(op)) {
        if (op !== 'actualizar') {
            modal.close();
            if (pagina === 'Producto') quitarEnlace();
            cambiarVista(b.dataset.id);
            reiniciarFiltrosDoc();
            if (op === 'ventasHoy') filtrosDoc.desde = filtrosDoc.hasta = fechaLocal();
            if (op === 'preparacion' || op === 'recojo') filtrosDoc.estado = op.toUpperCase();
            Object.assign(filtro, { pagina: 1, estado: '', grupo: '', marca: '', lote:'', tab: 'Productos', texto: '' });
            return mostrarVista();
        }
        return cargar().catch((e) => aviso(e.message, true));
    }
    if (pagina==='Ajustes' && ['rol','negocio','estado-medio'].includes(op)) {
        const cambios = [...app.querySelectorAll('[data-form=series] input')].some(i=>i.value!==i.defaultValue);
        if (cambios) return aviso('Guarda o deshaz los cambios de numeración antes de editar otro ajuste.',true);
    }
    if (op==='estado-medio') {
        const medio = datos.medios.find(m=>m.id===id);
        if (!medio || !permite()) return;
        const nombre = mediosPos[medio.nombre];
        if (confirm(`¿${medio.activo?'Desactivar':'Activar'} ${nombre} para cobros en caja?`))
            return guardar({accion:'estado',id,tabla:'medio'});
        return;
    }
    if (op.startsWith('estado-')) {
        if (confirm('¿Confirmas que deseas ' + b.textContent.trim().toLowerCase() + ' este registro?'))
            return guardar({ accion: 'estado', id, tabla: op.slice(7) });
        return;
    }
    if (['agregar', 'menos', 'mas', 'quitar'].includes(op)) {
        const input = $('cantidad-' + id);
        if (op === 'agregar' && (!input.reportValidity() || !input.value)) return;
        const cambio = op === 'agregar' ? Number(input.value) : op === 'menos' ? -1 : 1;
        const cantidad = op === 'quitar' ? 0 : (carrito[id] || 0) + cambio;
        if (cantidad > 99999) return aviso('Máximo de 99999 por presentación.', true);
        if (pagina === 'Punto de venta' && op !== 'quitar' && op !== 'menos' && cantidad > formato(id).stock)
            return aviso('Solo hay ' + textoCantidad(formato(id), formato(id).stock) + ' disponibles.', true);
        if (op === 'agregar' && !carrito[id] && Object.keys(carrito).length >= 100)
            return aviso('Puedes incluir hasta 100 presentaciones distintas.', true);
        if (cantidad > 0 && (op === 'menos' || op === 'mas')) {
            const linea = b.closest('.item').querySelector('[data-linea]');
            linea.value = cantidad;
            return editarLinea(linea);
        }
        if (op === 'agregar') {
            delete cantidades[id];
            input.value = 1;
        }
        if (cantidad <= 0) delete carrito[id];
        else carrito[id] = cantidad;
        guardarCarrito();
        if (!cantidadCarrito()) {
            descripcionCotizacion = '';
            if (pagina==='Punto de venta') receptorPos = {};
        }
        if (lateral.open) {
            if (!cantidadCarrito()) intencion = 'pedido';
            return actualizarCarrito(op, id);
        }
        contadorTienda();
        if (esOperacion()) {
            const cesta = $('cesta');
            const cuenta = cesta.querySelector('.cuenta-operacion');
            const scroll = cesta.querySelector('.lineas').scrollTop;
            cesta.outerHTML = resumenOperacion();
            $('cesta').querySelector('.cuenta-operacion').replaceWith(cuenta);
            $('cesta').querySelector('.lineas').scrollTop = scroll;
        } else if (input) actualizarDetalle(id);
        if (op === 'agregar') {
            if (datos.rol === 'CLIENTE') {
                if (pagina === 'Producto') return abrirCarrito();
                const x = formato(id);
                aviso('Agregado · ' + textoCantidad(x, cambio) + ' de ' + prod(x.producto).nombre);
                $('aviso').innerHTML += boton('Ver carrito', 'irCarrito', '', 'enlace');
            } else aviso('Producto agregado al detalle.');
        }
        return;
    }
    if (op === 'reservarWeb') return formulario('pedidoWeb',0);
    if (op === 'pedido' || op === 'cotizar' || op === 'reservarCaja') {
        if (lateral.open && datos.rol === 'CLIENTE' && !(await comprobarCarrito())) return;
        if (op === 'pedido' && lateral.open && intencion === 'pedido') return revisarCompra();
        if (esOperacion() && faltaCliente())
            return aviso('Selecciona una cuenta de cliente.', true);
        if (op === 'pedido' && datos.presentaciones.some((f) => carrito[f.id] > f.stock))
            return aviso('Revisa las cantidades sin stock antes de reservar.', true);
        if (!cantidadCarrito()) return;
        if (lateral.open && op !== intencion) return;
        const accion = op === 'reservarCaja' ? 'pedido' : op;
        const seleccion = op === 'reservarCaja' ? {modalidad:'CAJA',tipoPrevisto:modal.querySelector('[name=tipoPrevisto]').value} : {};
        if (pagina==='Punto de venta' && op==='pedido') {
            const zona = document.querySelector('#cesta .receptor-pos');
            if (!validarReceptor(zona,true)) return;
            Object.assign(seleccion,leerReceptor(zona));
        }
        if (op==='cotizar') {
            if (pagina==='Nueva cotización') return formulario('cotizar',0);
            const zona = lateral.open ? lateral : $('cesta');
            seleccion.descripcion = zona.querySelector('[data-solicitud]')?.value.trim() || '';
        }
        return guardar({ accion, cliente: comprador?.id || '', ...seleccion, ...datosDelCarrito(lineasActuales()) });
    }
    formulario(op, id);
});
if ($('registro-cliente')) $('registro-cliente').innerHTML = fichaDatosCliente();
if ($('verClave')) $('verClave').innerHTML = icono('ojo');

modal.addEventListener('close', () => {
    if (!modal.open && modal.querySelector('[data-form="pedidoWeb"],[data-form="aceptarPagar"]')) modal.replaceChildren();
});
lateral.addEventListener('close', () => {
    if (datos.rol === 'CLIENTE' && ['Catálogo', 'Producto'].includes(pagina)) {
        document
            .querySelectorAll('.comprar .cant')
            .forEach((i) => actualizarDetalle(Number(i.id.split('-')[1])));
    }
});
if (!document.querySelector('.acceso'))
    cargar().catch((e) => {
        app.innerHTML =
            vacio('No se pudo abrir el portal. ' + esc(e.message)) +
            '<div class="text-center">' +
            boton('Salir', 'salir') +
            '</div>';
    });


// Mantener las colas al día sin sustituir un formulario, una búsqueda o un detalle abierto.
function admiteActualizacion() {
    return !document.hidden && !ocupado && !document.querySelector('dialog[open],details[open]') &&
        !document.activeElement?.matches('input,select,textarea,[contenteditable=true]') &&
        !document.querySelector('.caja [name=monto]')?.value &&
        !app.querySelector('[data-form=perfil] [type=reset]:not([hidden])') &&
        !Array.from(app.querySelectorAll('[data-form=series] input')).some(i=>i.value!==i.defaultValue);
}
function actualizarCola() {
    if (lateral.open && !document.hidden && !ocupado && lateral.querySelector('[data-linea]') &&
        !document.activeElement?.matches('input,textarea')) {
        comprobarCarrito();
        return;
    }
    if (!['Caja','Pedidos','Cotizaciones','Mis cotizaciones','Ventas','Resumen'].includes(pagina) ||
        !admiteActualizacion()) return;
    cargar(true).catch(() => { /* Se reintentará en la siguiente actualización. */ });
}
if (!document.querySelector('.acceso')) {
    setInterval(actualizarCola,15000);
    document.addEventListener('visibilitychange',actualizarCola);
}

