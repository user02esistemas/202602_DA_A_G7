'use strict';

function detalleProducto(id) {
    const x = prod(id);
    modal.innerHTML = `<div class="fila"><h3 id="titulo">Ficha de producto</h3>${accionIcono('cerrarModal', 'cerrar', 'Cerrar')}</div>
    <div class="id-prod grande">${imagenProd(x)}<div><b>${esc(x.nombre)}</b><span>${esc(x.codigo)} · ${esc(x.grupo)}${x.fabricante ? ' · ' + esc(x.fabricante) : ''}</span></div></div>
    <p>${esc(x.descripcion)}</p>
    ${formatos(x.id)
        .map(
            (f) =>
                `<div class="renglon"><div><b>${esc(f.nombre)}</b><br>${f.stock} libres · ${soles(f.precio)}</div>${permite() ? boton('Editar precio', f.base ? 'producto' : 'presentacion', f.base ? id : f.id) + (f.base ? '' : boton('Desactivar', 'estado-presentacion', f.id, 'enlace')) : ''}</div>`
        )
        .join('')}
    ${(datos.cajasInactivas || [])
        .filter((f) => f.producto === id)
        .map(
            (f) =>
                `<div class="renglon"><b>${esc(f.nombre)} · Inactiva</b>${boton('Activar', 'estado-presentacion', f.id)}</div>`
        )
        .join('')}
    <p>Existencias libres equivalentes a ${libres(id)} unidades. Mínimo de ${x.minimo} unidades.</p>
    <div id="error" hidden></div><div class="acciones">${permite() ? boton(icono('agregar') + 'Nueva caja', 'nuevaCaja', id, 'principal') + boton(x.activo ? 'Desactivar' : 'Activar', 'estado-producto', id, 'enlace') : ''}${boton(icono('kardex', 16) + 'Ver Kardex', 'verKardex', id, 'suave')}${boton('Ver lotes', 'lotesProducto', id)}${productos().some(p=>p.id===id)?boton('Registrar lote','lote',id,'suave'):''}</div>`;
    modal.showModal();
    modal.scrollTop = 0;
}
// El valor enviado a SQL Server sigue siendo la ruta del SVG o vacío para el paquete estándar.
const biblioteca = Object.entries(dibujos)
    .map(([id, nombre]) => ({
        id,
        nombre,
        imagen: 'assets/productos/' + id + '.svg'
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const estandar = { nombre: 'Paquete estándar', imagen: '' };
function sugerirImagen(nombre) {
    const palabras = textoPlano(nombre)
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
    const coincide = (term) => palabras.some((p) => p === term || p === term + 's' || p + 's' === term);
    // Desambiguar nombres compartidos, por ejemplo las dos clases de cinta.
    const especificas = {
        metrica: ['cinta', 'metrica'],
        gel: ['alcohol', 'gel'],
        camilla: ['papel', 'camilla'],
        bolsa: ['bolsa', 'agua'],
        silla: ['silla', 'rueda'],
        vaso: ['vaso', 'precipitado']
    };
    const exacta = biblioteca.find((x) => especificas[x.id]?.every(coincide));
    if (exacta) return exacta;
    const opciones = biblioteca.filter((x) => !especificas[x.id] && coincide(x.id));
    const principal = opciones.find((x) => textoPlano(x.nombre).split(' ')[0] === palabras[0]);
    return principal || (opciones.length === 1 ? opciones[0] : estandar);
}
function muestraImagen(x, auto) {
    return `${imagenProd(x)}<span>${esc(x.nombre)}</span><b>${auto && !x.imagen ? 'Elegir' : 'Cambiar'}</b>`;
}
function opcionesImagen(x) {
    const actual =
        biblioteca.find((i) => i.imagen === x.imagen) ||
        (x.imagen ? { imagen: x.imagen, nombre: 'Imagen actual' } : estandar);
    return `<div class="campo-imagen">
        <input type="hidden" name="imagen" id="ruta-imagen" value="${esc(actual.imagen)}" data-auto="${!x.id}">
        <span id="etiqueta-imagen">Imagen del producto</span>
        <button type="button" id="vista-imagen" data-op="galeria" aria-haspopup="dialog" aria-controls="galeria" aria-describedby="etiqueta-imagen">
            ${muestraImagen(actual, !x.id)}
        </button>
    </div>`;
}
function mostrarImagen(x, auto = false) {
    const ruta = $('ruta-imagen');
    ruta.value = x.imagen;
    ruta.dataset.auto = String(auto);
    $('vista-imagen').innerHTML = muestraImagen(x, auto);
    $('etiqueta-imagen').textContent = auto && x.imagen ? 'Imagen sugerida' : 'Imagen del producto';
}
function abrirGaleria() {
    const form = modal.querySelector('form');
    const actual = $('ruta-imagen').value;
    const categoria = Number(form.elements.categoria.value);
    const sugerida = sugerirImagen(form.elements.nombre.value).imagen;
    const opciones = biblioteca
        .map((x) => {
            const vinculados = datos.productos.filter((p) => p.imagen === x.imagen);
            const texto = textoPlano(
                [x.nombre, x.id, ...vinculados.flatMap((p) => [p.nombre, p.codigo, p.grupo])].join(' ')
            );
            const orden =
                x.imagen === actual
                    ? 0
                    : x.imagen === sugerida
                      ? 1
                      : vinculados.some((p) => p.categoria === categoria)
                        ? 2
                        : 3;
            return { ...x, texto, orden };
        })
        .sort((a, b) => a.orden - b.orden);
    const galeria = $('galeria');
    galeria.innerHTML = `<div class="fila"><h3 id="titulo-galeria">Elegir imagen</h3>
        ${accionIcono('cerrarGaleria', 'cerrar', 'Volver al formulario')}</div>
        ${buscar('buscar-imagen', 'Buscar por nombre, código o categoría')}
        <div id="imagenes-disponibles">${opciones
            .map(
                (x) => `<button type="button" data-op="elegirImagen" data-id="${x.id}"
            data-texto="${esc(x.texto)}" aria-pressed="${x.imagen === actual}">
            ${imagenProd(x)}<span>${esc(x.nombre)}</span></button>`
            )
            .join('')}
        <p id="sin-imagenes" role="status" hidden>Sin coincidencias. Busca por otro nombre o código.</p></div>
        <div class="pie-galeria">${boton(imagenProd(estandar) + 'Usar paquete estándar', 'elegirImagen', '', 'enlace')}
        ${boton('Cancelar', 'cerrarGaleria')}</div>`;
    galeria.showModal();
    $('buscar-imagen').focus();
}
function buscarImagen(texto) {
    const palabras = textoPlano(texto).split(/\s+/);
    const lista = $('imagenes-disponibles');
    for (const b of lista.querySelectorAll('button')) {
        b.hidden = !palabras.every((p) => b.dataset.texto.includes(p));
    }
    $('sin-imagenes').hidden = !!lista.querySelector('button:not([hidden])');
    lista.scrollTop = 0;
}
function campoRecojo(x) {
    if (!x.requierePase) return '<p>Verifica el número del pedido antes de entregar los productos.</p>';
    return '<label class="entrada-recojo">Código de recojo del cliente' +
        '<input class="form-control" type="text" name="codigoRetiro" inputmode="numeric" autocomplete="off" ' +
        'placeholder="6 dígitos" maxlength="6" minlength="6" pattern="[0-9]{6}" title="Ingresa los seis dígitos del pase" required></label>';
}

function formulario(op, id) {
    const x =
        (
            {
                categoria: datos.categorias,
                marca: datos.marcas,
                producto: datos.productos,
                cobrar: datos.movimientos
            }[op] || datos.movimientos
        ).find((v) => v.id === id) || {};
    let titulo = '',
        cuerpo = '',
        texto = 'Guardar';
    switch (op) {
        case 'categoria':
        case 'marca': {
            titulo = op === 'categoria' ? 'Categoría' : 'Marca';
            const plantilla = document.getElementById('form-' + op).cloneNode(true);
            for (const input of plantilla.content.querySelectorAll('input')) {
                input.defaultValue = x[input.name] ?? '';
            }
            cuerpo = plantilla.innerHTML;
            break;
        }
        case 'producto':
            if (!datos.categorias.some((c) => c.activo))
                return aviso('Crea primero una categoría activa.', true);
            titulo = id ? 'Editar producto' : 'Nuevo producto';
            cuerpo =
                campo('codigo', 'Código', x.codigo) +
                campo('nombre', 'Nombre', x.nombre) +
                campo('descripcion', 'Descripción', x.descripcion, 'text', 'maxlength="500"') +
                opcionesImagen(x) +
                lista('categoria', 'Categoría', datos.categorias, x.categoria) +
                lista('marca', 'Marca', datos.marcas, x.marca, true) +
                dinero('precio', 'Precio por unidad con IGV (S/)', x.precio) +
                campo('minimo', 'Stock mínimo', x.minimo ?? 0, 'number', 'min="0" required') +
                `<label><input type="checkbox" name="vence" ${x.vence !== false ? 'checked' : ''}> Controlar vencimiento</label>`;
            break;
        case 'nuevaCaja':
        case 'presentacion': {
            const f = op === 'presentacion' ? formato(id) : null;
            const producto = f ? f.producto : id;
            titulo = f ? 'Precio de caja' : 'Nueva caja';
            cuerpo =
                `<p>${esc(prod(producto).nombre)}</p><input type="hidden" name="producto" value="${producto}">` +
                campo(
                    'factor',
                    'Unidades por caja',
                    f?.factor || '',
                    'number',
                    f ? 'readonly' : 'min="2" max="99999" required'
                ) +
                dinero('precio', 'Precio por caja con IGV (S/)', f?.precio) +
                '<p>Para otro tamaño, crea una presentación nueva.</p>';
            op = 'presentacion';
            id = f?.id || 0;
            break;
        }
        case 'lote': {
            const opciones = productos().flatMap((a) =>
                formatos(a.id).map((f) => ({ id: f.id, nombre: a.nombre + ' · ' + f.nombre }))
            );
            if (!opciones.length) return aviso('Registra primero un producto activo.', true);
            titulo = 'Nuevo lote';
            cuerpo =
                lista('presentacion', 'Producto y presentación', opciones, formatos(id).find(f=>f.base)?.id) +
                lista('proveedor', 'Proveedor', datos.proveedores, null, true, 'Sin especificar') +
                campo('lote', 'Número de lote') +
                campo(
                    'cantidad',
                    'Cantidad de la presentación elegida',
                    '',
                    'number',
                    'min="1" max="9999999" required'
                ) +
                campo('fecha', 'Vencimiento, si corresponde', '', 'date', '');
            id=0;
            break;
        }
        case 'fraccionar': {
            const l = datos.lotes.find((f) => f.id === id);
            titulo = 'Abrir cajas';
            texto = 'Confirmar apertura';
            cuerpo =
                `<p>${esc(l.nombre)} · Lote ${esc(l.lote)}<br>${l.cantidad - l.reservas} cajas libres de ${l.factor} unidades</p>` +
                campo(
                    'cantidad',
                    'Cajas que vas a abrir',
                    1,
                    'number',
                    `required min="1" max="${l.cantidad - l.reservas}" data-factor="${l.factor}"`
                ) +
                `<b id="conversion">${l.factor} unidades sueltas</b><p>Conservan el lote y el vencimiento. Confirma cuando hayas abierto las cajas físicamente.</p>`;
            break;
        }
        case 'cotizar':
        case 'ofertar': {
            const nueva = op==='cotizar';
            let oferta = x, campos = '';
            if (nueva) {
                const lineas = lineasActuales();
                if (!comprador || !lineas.length || lineas.length!==Object.keys(carrito).length)
                    return aviso('Revisa el cliente y los productos de la cotización.',true);
                oferta = {
                    tipo:'COTIZACION', cliente:comprador.nombre,
                    lineas:lineas.map(f=>({n:f.id,pres:f.id,nombre:prod(f.producto).nombre,
                        formato:f.nombre,cantidad:carrito[f.id],precio:f.precio}))
                };
                const valores = {cliente:comprador.id,...datosDelCarrito(lineas)};
                campos = Object.entries(valores).map(([k,v])=>
                    `<input type="hidden" name="${k}" value="${esc(v)}">`).join('');
            }
            titulo = 'Preparar oferta';
            texto = 'Enviar oferta';
            cuerpo = campos +
                `<p>${esc(oferta.cliente)}${nueva?'':' · '+esc(oferta.codigo)}<br>Vigencia de 7 días. Descuento sin aprobación hasta ${datos.limite} % por producto.</p>` +
                descripcionSolicitud(oferta) +
                oferta.lineas.map(lineaOferta).join('') +
                (nueva ? `<label class="campo-solicitud">Nota para el cliente (opcional)
                    <textarea name="descripcion" class="form-control" maxlength="500" rows="2"
                        placeholder="Ej. Las cajas incluyen 12 unidades.">${esc(descripcionCotizacion)}</textarea></label>` : '') +
                '<div id="cotTotal" aria-live="polite"></div>';
            break;
        }
        case 'aprobar':
        case 'devolver':
        case 'aceptar':
        case 'rechazar':
        case 'preparar':
        case 'entregar':
        case 'reasignarLotes': {
            const pasos = {
                aprobar: ['Aprobar oferta', 'El cliente recibirá el precio especial durante 7 días.'],
                devolver: [
                    'Devolver al asesor',
                    'El asesor podrá ajustar los precios. El cliente seguirá viendo la solicitud pendiente.'
                ],
                aceptar: [
                    'Reservar y pagar al recoger',
                    'Se reservarán los productos al precio acordado. Paga en Caja cuando recojas tu pedido.'
                ],
                rechazar: ['Rechazar oferta', 'Se cerrará esta cotización sin reservar productos.'],
                preparar: [
                    'Confirmar preparación',
                    'Confirma que separaste los productos de los lotes indicados.'
                ],
                entregar: [
                    'Registrar entrega',
                    'Verifica los productos antes de confirmar la entrega.'
                ],
                reasignarLotes: [
                    'Reasignar lotes vigentes',
                    'Se liberarán los lotes vencidos y se reservará automáticamente el siguiente lote vigente (FEFO).'
                ]
            };
            if (op==='aceptar' && faltaIdentificacion(x.total)) return;
            titulo = texto = pasos[op][0];
            cuerpo = `<p>${esc(x.codigo)} · ${esc(x.cliente)}</p>${desglose(x)}${datos.rol==='ALMACENERO'?'':`<b>Total ${soles(x.total)}</b>`}<p>${pasos[op][1]}</p>`;
            if (op==='entregar') cuerpo += campoRecojo(x);
            if (op==='aceptar') cuerpo += comprobanteCuenta();
            break;
        }

        case 'abrirPedido':
            if (datos.rol!=='CAJERO' || datos.caja.length) return;
            titulo = 'Abrir caja';
            cuerpo = `<p>Pedido ${esc(x.codigo)} · ${soles(x.total)}</p>` + dinero('monto','Fondo inicial (S/)');
            texto = 'Abrir caja y volver al pedido';
            op = 'abrir';
            break;
        case 'aceptarPagar':
        case 'pedidoWeb': {
            if (!mediosWeb().length) return aviso('No hay medios disponibles.', true);
            const oferta = op === 'aceptarPagar';
            if (oferta && (x.tipo !== 'COTIZACION' || x.estado !== 'OFERTADA'))
                return aviso('Actualiza la cotización para revisar la oferta.',true);
            let resumen = x;
            if (!oferta) {
                try { resumen = pagoDelCarrito(); }
                catch (e) { return aviso(e.message,true); }
            }
            if (faltaIdentificacion(resumen.total)) return;
            titulo = oferta ? 'Aceptar y pagar cotización' : 'Pagar en línea';
            cuerpo = (oferta ? '' : resumen.campos) + comprobanteCuenta() + elegirPago(resumen);
            texto = (oferta ? 'Aceptar y pagar ' : 'Confirmar y pagar ') + soles(resumen.total);
            break;
        }
        case 'ventaDirecta':
        case 'cobrarEntregar':
        case 'cobrar': {
            const directa = op==='ventaDirecta';
            if (datos.rol!=='CAJERO') return;
            const zonaPos = document.querySelector('#cesta .receptor-pos');
            if (directa && !validarReceptor(zonaPos,true)) return;
            if (directa && (pagina!=='Punto de venta' || faltaCliente() || $('cesta')?.querySelector('[data-linea]:invalid')))
                return aviso('Revisa las cantidades y el cliente antes de cobrar.',true);
            if (!datos.mediosTienda?.length) return aviso('No hay medios de pago habilitados para tienda.', true);
            const turno = datos.caja?.[0];
            if (directa && !turno) {
                titulo = 'Abrir caja';
                cuerpo = '<input type="hidden" name="origen" value="mostrador">' + dinero('monto','Fondo inicial (S/)');
                texto = 'Abrir caja y continuar al cobro';
                op = 'abrir';
                break;
            }
            if (!turno) return aviso('Abre tu caja antes de cobrar.', true);
            let venta = x;
            if (directa) {
                try { venta = pagoDelCarrito(); }
                catch (e) { return aviso(e.message,true); }
            }
            titulo = directa ? 'Cobrar en mostrador' : op==='cobrarEntregar' ? 'Cobrar y entregar pedido' : 'Cobrar pedido';
            texto = op==='cobrar' ? 'Registrar pago' : 'Confirmar cobro y entrega';
            const receptor = directa ? leerReceptor(zonaPos) : {};
            const cuenta = !directa && x.requierePase ? {nombre:x.cliente,tipoDocumento:x.tipoCuenta,finalDoc:x.finalCuenta} : null;
            const factura = receptor.comprobantePos==='FACTURA' || (receptor.comprobantePos==='CUENTA' && comprador?.tipoDocumento==='RUC');
            const cliente = directa ? (factura?'Factura':'Boleta')+' · '+esc(receptor.nombrePos || (receptor.comprobantePos==='CUENTA' ? comprador.nombre : 'Público general'))
                + (receptor.numeroPos?' · '+esc(receptor.numeroPos):'') : esc(x.codigo)+' · '+esc(x.cliente);
            const identificacion = directa ? Object.entries(receptor).map(([k,v])=>
                `<input type="hidden" name="${k}" value="${esc(v)}">`).join('') : fichaReceptor(venta.total,cuenta,x);
            const campos = directa ? venta.campos + `<input type="hidden" name="cliente" value="${comprador?.id || ''}">
                <input type="hidden" name="totalCobro" value="${venta.total.toFixed(2)}">
                <input type="hidden" name="operaciones" value="${turno.operaciones}">` : '';
            cuerpo = `${campos}<p>${cliente}</p><div class="detalle-cobro">${desglose(venta)}</div>
                <div class="fila total">Total con IGV <b>${soles(venta.total)}</b></div>
                <input type="hidden" name="turno" value="${turno.id}">
                ${op==='cobrarEntregar' ? campoRecojo(x) : ''}
                ${identificacion}
                ${selectorCobro()}
                <div id="datos-pago">${camposCobro(formaDePago(datos.mediosTienda[0])[0], venta.total)}</div>`;
            break;
        }
        case 'cancelar':
            titulo = x.tipo === 'PEDIDO' ? 'Cancelar pedido' : 'Cancelar cotización';
            texto = 'Confirmar cancelación';
            cuerpo = `<p>${esc(x.codigo)} · ${esc(x.cliente)}</p>${desglose(x)}
                <p>${x.tipo === 'PEDIDO' ? 'Los productos volverán a estar disponibles.' : 'Esta solicitud quedará cerrada.'}</p>`;
            break;
        default: {
            const campos = formularioAdministrativo(op, id);
            if (!campos) return;
            [titulo, cuerpo, texto = 'Guardar'] = campos;
        }
    }
    if (modal.open) modal.close();
    const volverDoc = id && ['abrir','pedidoWeb','aceptarPagar','ofertar','aprobar','devolver','aceptar','rechazar','preparar','entregar','reasignarLotes','cobrar','cobrarEntregar','cancelar'].includes(op);
    const guardarFormulario = op==='asignarRol'
        ? `<div class="acciones">${boton('Cancelar','cerrarModal')}${enviar(texto)}</div>`
        : enviar(texto);
    modal.innerHTML = `<form data-form="${op}" ><div class="fila"><h3 id="titulo">${titulo}</h3>${accionIcono('cerrarModal', 'cerrar', 'Cerrar')}</div>${op==='pedidoWeb'?'':`<input type="hidden" name="id" value="${id}">`}${cuerpo}<div id="error" hidden role="alert"></div>${guardarFormulario}${op==='pedidoWeb' ? boton('Volver al pedido','volverRevision','','enlace volver-doc') : op==='cotizar' ? boton('Volver a la cotización','cerrarModal','','enlace volver-doc') : op==='ventaDirecta' ? boton('Volver a la venta','cerrarModal','','enlace volver-doc') : volverDoc ? boton('Volver al detalle','verDocumento',id,'enlace volver-doc') : ''}</form>`;
    modal.showModal();
    modal.scrollTop = 0;
    if (op==='asignarRol') {
        const selector = modal.querySelector('select[name=rol]');
        actualizarAcceso(selector);
        selector.focus({preventScroll:true});
    }
    if (['ventaDirecta','cobrar','cobrarEntregar'].includes(op)) {
        validarReceptor(modal.querySelector('.receptor-pos'));
        revisarCobro(modal.querySelector('form'));
        modal.querySelector('#datos-pago input')?.focus({preventScroll:true});
    }
    modal.querySelector('[name=codigoRetiro]')?.focus({preventScroll:true});
    if (op === 'pedidoWeb' || op === 'aceptarPagar') {
        const columna = modal.querySelector('.pago-formulario');
        columna.append($('error'),modal.querySelector('[type=submit]'),modal.querySelector('.volver-doc'));
    }
    if (op === 'ofertar' || op === 'cotizar') actualizarOferta();
}

function lineaOferta(l) {
    const precio = (centimos(l.precio) - centimos(l.descuento || 0)) / 100;
    return `<div class="oferta" role="group" aria-labelledby="oferta-${l.n}">
        <b id="oferta-${l.n}">${esc(l.nombre)} · ${esc(l.formato)}</b>
        <p>${l.cantidad} × ${soles(l.precio)} · ${formato(l.pres)?.stock ?? 0} disponibles</p>
        <div class="campos-oferta">
            <label>Descuento (%)<input type="number" class="form-control" data-porcentaje aria-describedby="descuento-${l.n}"
                required min="0" max="99.99" step="0.01" inputmode="decimal"></label>
            ${campo('precio_' + l.n, 'Precio ofrecido (S/)', precio.toFixed(2), 'number',
                `required min="0.01" step="0.01" inputmode="decimal" max="${l.precio}" data-precio="${l.precio}" data-cantidad="${l.cantidad}"`)}
        </div>
        <div class="estado-oferta">
            <span id="descuento-${l.n}" class="aviso-descuento"></span>
            <span class="subtotal-oferta"></span>
        </div>
    </div>`;
}

// El servidor recibe el precio por presentación. El porcentaje se calcula sobre el precio original.
function porcentajeOferta(precio) {
    const base = centimos(precio.dataset.precio);
    return precio.validity.valid && base > 0
        ? String(Math.min(99.99, Math.round((base - centimos(precio.value)) * 10000 / base) / 100)) : '';
}

function actualizarOferta(editado) {
    let total = 0, regular = 0, revision = false, invalida = false;
    for (const fila of modal.querySelectorAll('.oferta')) {
        const precio = fila.querySelector('[data-precio]');
        const pct = fila.querySelector('[data-porcentaje]');
        const aviso = fila.querySelector('.aviso-descuento');
        const subtotal = fila.querySelector('.subtotal-oferta');
        const base = centimos(precio.dataset.precio);
        const cantidad = Number(precio.dataset.cantidad);
        if (editado === pct) {
            const puntos = Math.round(pct.valueAsNumber * 100);
            const nuevo = Math.round(base * (10000 - puntos) / 10000);
            precio.value = pct.validity.valid && nuevo > 0 ? (nuevo / 100).toFixed(2) : '';
        } else if (!editado || editado === precio) {
            pct.value = porcentajeOferta(precio);
        }

        const oferta = centimos(precio.value);
        if (!precio.validity.valid || !pct.validity.valid) {
            invalida = true;
            subtotal.textContent = '';
            aviso.textContent = pct.value && !pct.validity.valid
                ? 'Usa un porcentaje de 0 a 99.99 con hasta dos decimales.'
                : `El precio debe estar entre S/ 0.01 y ${enSoles(base)}.`;
            continue;
        }
        const descuento = base - oferta;
        const supera = descuento * 10000 > base * Math.round(datos.limite * 100);
        revision ||= supera;
        regular += base * cantidad;
        total += oferta * cantidad;
        aviso.textContent = supera ? 'Requiere aprobación' : '';
        subtotal.textContent = `Subtotal ${enSoles(oferta * cantidad)}`;
    }
    const boton = modal.querySelector('button[type=submit]');
    boton.disabled = invalida;
    boton.textContent = invalida ? 'Revisa la oferta' : revision ? 'Solicitar aprobación' : 'Enviar oferta';
    $('cotTotal').innerHTML = invalida ? '' :
        `<b>Oferta ${enSoles(total)} · Ahorro ${enSoles(regular - total)}</b>
        <p>${revision ? 'La propuesta se enviará al administrador.' : 'La oferta llegará a la cuenta del cliente.'}</p>`;
}
