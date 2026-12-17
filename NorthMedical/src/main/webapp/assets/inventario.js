'use strict';

let kardexActual = null;
const nombresOpKardex = {
    RECEPCION: 'Ingreso de lote',
    APERTURA_CAJA: 'Apertura de caja',
    ENTREGA: 'Entrega / Salida',
    PEDIDO: 'Reserva de pedido',
    MERMA: 'Merma / Vencimiento',
    AJUSTE_ENTRADA: 'Ajuste entrada',
    AJUSTE_SALIDA: 'Baja / Ajuste salida',
    DEVOLUCION_CLIENTE: 'Devolución cliente'
};
function etiquetaKardex(m) {
    if (m.operacion === 'APERTURA_CAJA') return m.sueltas ? 'Apertura (+ sueltas)' : 'Apertura (− cajas)';
    return nombresOpKardex[m.operacion] || m.descripcion || m.operacion;
}
function signoKardex(m) {
    if (m.operacion === 'APERTURA_CAJA') return m.sueltas ? 1 : -1;
    return Number(m.signo || 0);
}
async function verKardex(id) {
    const x = prod(id);
    if (!x) return aviso('No se encontró el producto.', true);
    try {
        const r = await api({ accion: 'kardex', id });
        const movimientos = r.kardex || [];
        kardexActual = { producto: x, movimientos };
        const filas = movimientos.map((m) => {
            const s = signoKardex(m);
            const prefijo = s > 0 ? '+' : s < 0 ? '−' : '';
            const clase = s > 0 ? 'delta-mas' : s < 0 ? 'delta-menos' : 'delta-neutro';
            const saldo = m.saldoAntes != null && m.saldoDespues != null
                ? `${Number(m.saldoAntes)} → <b>${Number(m.saldoDespues)}</b>`
                : '<span class="segunda">Reserva / Ref.</span>';
            return [
                `<span class="fecha-kardex">${esc(fechaCorta(m.fecha))}</span><span class="segunda">${esc(m.fecha.slice(11, 16))}</span>`,
                `<span class="estado ${s < 0 ? 'off' : s === 0 ? 'aviso' : ''}">${esc(etiquetaKardex(m))}</span>${m.nota && !m.nota.startsWith('{') ? `<span class="segunda">${esc(m.nota)}</span>` : ''}`,
                `<b>${esc(m.codigo)}</b>${m.referencia ? `<span class="segunda origen-doc">Ref. ${esc(m.referencia)}</span>` : ''}`,
                `${esc(m.presentacion)}${m.lote ? `<span class="segunda">Lote ${esc(m.lote)}</span>` : ''}`,
                `<b class="${clase}">${prefijo}${Number(m.cantidad)}</b>`,
                saldo,
                esc(m.usuario)
            ];
        });
        modal.innerHTML = `<div class="vista-kardex">
            <div class="fila"><h3 id="titulo">Historial de Kardex</h3>${accionIcono('cerrarModal', 'cerrar', 'Cerrar')}</div>
            <div class="cabecera-kardex">
                <div class="id-prod">${imagenProd(x)}<div><b>${esc(x.nombre)}</b><span>${esc(x.codigo)} · ${esc(x.grupo)}${x.fabricante ? ' · ' + esc(x.fabricante) : ''}</span></div></div>
                <div class="resumen-kardex"><span>Stock libre: <b>${libres(x.id)} ud.</b></span><span>Mínimo: <b>${x.minimo} ud.</b></span><span>${movimientos.length} ${movimientos.length === 1 ? 'movimiento' : 'movimientos'}</span></div>
            </div>
            <div class="tabla-kardex">${tabla(['Fecha', 'Operación', 'Documento', 'Presentación y lote', 'Cant.', 'Saldo', 'Responsable'], filas, 'Aún no se registran movimientos de inventario para este producto.')}</div>
            <div class="acciones pie-kardex">
                ${movimientos.length ? boton(icono('descargar', 16) + 'Exportar Excel (CSV)', 'csvKardex', '', 'suave') : ''}
                ${boton('Ficha del producto', 'detalle', x.id, 'enlace')}
                ${boton('Cerrar', 'cerrarModal', '', 'principal')}
            </div>
        </div>`;
        if (!modal.open) modal.showModal();
        modal.scrollTop = 0;
    } catch (e) {
        aviso(e.message, true);
    }
}
function numeracion(cantidad, tam) {
    const fin = Math.max(1, Math.ceil(cantidad / tam));
    return `<div class="paginador"><span>${cantidad ? (filtro.pagina - 1) * tam + 1 : 0}–${Math.min(filtro.pagina * tam, cantidad)} de ${cantidad}</span>
    <div>${filtro.pagina > 1 ? accionIcono('paginar', 'anterior', 'Anterior', filtro.pagina - 1) : ''}
    <span>${filtro.pagina} / ${fin}</span>${filtro.pagina < fin ? accionIcono('paginar', 'siguiente', 'Siguiente', filtro.pagina + 1) : ''}</div></div>`;
}
function fichaInv(x) {
    const f = formatos(x.id),
        b = f.find((t) => t.base),
        cajas = f.filter((t) => !t.base);
    const totalUd = libres(x.id);
    const estado = !x.activo
        ? ['off', 'Inactivo']
        : !totalUd
          ? ['off', 'Agotado']
          : enStock(x)
            ? ['', 'Disponible']
            : ['aviso', 'Stock bajo'];
    const precio = b ? soles(b.precio) : '—';
    return `<tr><td><div class="id-prod">${imagenProd(x)}<div><b>${esc(x.nombre)}</b><span>${esc(x.codigo)}</span></div></div></td>
    <td>${esc(x.grupo)}${x.fabricante ? `<span class="segunda">${esc(x.fabricante)}</span>` : ''}</td><td><strong>${precio}</strong>${cajas.map((c) => `<span class="segunda">${soles(c.precio)} / caja × ${c.factor}</span>`).join('')}</td>
    <td><strong>${b?.stock || 0} ud.</strong>${cajas.map((c) => `<span class="segunda">${c.stock} ${c.stock === 1 ? 'caja' : 'cajas'} de ${c.factor}</span>`).join('')}${cajas.length ? `<span class="segunda total-ud">${totalUd} ud. totales</span>` : ''}</td>
    <td><span class="estado ${estado[0]}">${estado[1]}</span></td>
    <td><div class="fila-editar">${accionIcono('verKardex', 'kardex', 'Historial Kardex de ' + x.nombre, x.id)}${permite() ? accionIcono('producto', 'editar', 'Editar ' + x.nombre, x.id) : ''}${accionIcono('detalle', 'masOpciones', 'Opciones de ' + x.nombre, x.id)}</div></td></tr>`;
}
function productosFiltrados() {
    return datos.productos.filter(
        (p) =>
            buscaProd(p, filtro.texto) &&
            (!filtro.grupo || p.categoria == filtro.grupo) &&
            (!filtro.marca || p.marca == filtro.marca) &&
            (!filtro.estado ||
                (filtro.estado === 'bajo'
                    ? p.activo && !enStock(p)
                    : filtro.estado === 'activo'
                      ? p.activo
                      : !p.activo))
    );
}
function filasInventario() {
    const lista = productosFiltrados();
    const tam = 10;
    filtro.pagina = Math.min(filtro.pagina, Math.ceil(lista.length / tam) || 1);
    return `<div class="tabla-inv"><table class="table"><thead><tr><th>Producto</th><th>Categoría y marca</th><th>Precio de venta</th><th>Stock libre</th><th>Estado</th><th>Acciones</th></tr></thead>
        <tbody>${lista
            .slice((filtro.pagina - 1) * tam, filtro.pagina * tam)
            .map(fichaInv)
            .join(
                ''
            )}</tbody></table></div>${!lista.length ? vacio('No se encontraron productos con esos filtros.') : numeracion(lista.length, tam)}`;
}
function resumenInventario() {
    const disponibles = productos();
    const bajos = disponibles.filter((p) => !enStock(p)).length;
    const enlaces = [
        [disponibles.length, 'producto activo', 'productos activos'],
        [bajos, 'por reponer', 'por reponer'],
        [datos.lotes.length, 'lote', 'lotes']
    ];
    return (
        '<div class="resumen">' +
        enlaces
            .map(([n, uno, varios], id) =>
                boton(n + ' ' + (n === 1 ? uno : varios), 'resumen', id, id === 1 && n ? 'bajo' : '')
            )
            .join('') +
        '</div>'
    );
}
function altaInventario() {
    if (!permite()) return boton(icono('agregar') + 'Registrar lote', 'lote', '', 'principal');
    const [texto, op] = {
        Productos: ['Nuevo producto', 'producto'],
        Categorías: ['Nueva categoría', 'categoria'],
        Marcas: ['Nueva marca', 'marca']
    }[filtro.tab];
    return boton(icono('agregar') + texto, op, '', 'principal');
}
function inventario() {
    const productosTab = filtro.tab === 'Productos' || !permite();
    const cat = filtro.tab === 'Categorías',
        tablaTipo = cat ? 'categoria' : 'marca',
        conjunto = cat ? datos.categorias : datos.marcas;
    const marcasActivas = (datos.marcas || []).some((m) => m.activo);
    return `<section class="inventario">
    ${permite() ? `<div class="subnav">${['Productos', 'Categorías', 'Marcas'].map((n) => boton(n, 'sub', n, n === filtro.tab ? 'enCurso' : '')).join('')}</div>` : ''}
    ${
        productosTab
            ? `<div class="herramientas">${buscar('buscar-inv', 'Buscar por nombre, código o marca', filtro.texto)}
      <select id="grupo-inv" aria-label="Filtrar categoría" class="form-select"><option value="">Todas las categorías</option>${opcionesGrupo(filtro.grupo)}</select>
      ${marcasActivas ? `<select id="marca-inv" aria-label="Filtrar marca" class="form-select"><option value="">Todas las marcas</option>${opcionesMarca(filtro.marca)}</select>` : ''}
      <select id="estado-inv" aria-label="Filtrar estado" class="form-select"><option value="">Todos los estados</option>${[
          ['activo', 'Activos'],
          ['bajo', 'Stock bajo o agotado'],
          ['inactivo', 'Inactivos']
      ]
          .map(([k, n]) => `<option value="${k}" ${filtro.estado === k ? 'selected' : ''}>${n}</option>`)
          .join('')}</select>
      </div><div id="filas-inv">${filasInventario()}</div>`
            : `<div class="maestros">${buscar('buscar-directorio', cat ? 'Buscar categoría' : 'Buscar marca')}<p id="sin-resultados" hidden>No hay coincidencias.</p>
    ${tabla(
        ['Nombre', 'Productos', 'Estado', 'Acciones'],
        conjunto.map((x) => [
            esc(x.nombre),
            datos.productos.filter((p) => p[tablaTipo] === x.id).length,
            estado(x),
            edicion(tablaTipo, x)
        ]),
        cat ? 'Registra tu primera categoría.' : 'Puedes asociar una marca a cada producto.'
    )}</div>`
    }</section>`;
}
function loteEnAlerta(l,hasta) {
    return (l.cantidad > 0 || l.abiertas > 0) && (!l.vigente || (l.vence && l.vence <= hasta));
}
function lotesFiltrados() {
    const dias = diasAlertaVencimiento();
    const limite = new Date(fechaLocal() + 'T00:00:00Z');
    limite.setUTCDate(limite.getUTCDate() + dias);
    const hasta = limite.toISOString().slice(0, 10);
    const proximo = (l) => l.vigente && l.vence && l.vence <= hasta && (l.cantidad > 0 || l.abiertas > 0);
    return datos.lotes.filter(
        (l) =>
            (!filtro.lote ||
                {
                    critico: loteEnAlerta(l,hasta),
                    proximo: proximo(l),
                    vencido: !l.vigente,
                    reservado: l.reservas > 0 || l.apartadas > 0,
                    abrir: !l.base && l.vigente && l.cantidad > l.reservas,
                    conStock: l.cantidad > 0 || l.abiertas > 0,
                    agotado: l.cantidad === 0 && l.abiertas === 0
                }[filtro.lote]) &&
            textoPlano(l.nombre + ' ' + l.lote + ' ' + (l.proveedor || '')).includes(textoPlano(filtro.texto))
    );
}
function filasLotes() {
    const dias = diasAlertaVencimiento();
    const limite = new Date(fechaLocal() + 'T00:00:00Z');
    limite.setUTCDate(limite.getUTCDate() + dias);
    const hasta = limite.toISOString().slice(0, 10);
    const proximo = (l) => l.vigente && l.vence && l.vence <= hasta && (l.cantidad > 0 || l.abiertas > 0);
    const lotes = lotesFiltrados();
    const tam = 8;
    filtro.pagina = Math.min(filtro.pagina, Math.ceil(lotes.length / tam) || 1);
    return (
        tabla(
            [
                'Producto y lote',
                'Vencimiento',
                'Presentación',
                'En almacén',
                'Reservas',
                'Libres',
                'Sueltas de caja',
                ''
            ],
            lotes.slice((filtro.pagina - 1) * tam, filtro.pagina * tam).map((x) => {
                const libresGrupo = x.vigente ? x.cantidad - x.reservas : 0;
                const libresSueltas = x.vigente ? x.abiertas - x.apartadas : 0;
                const totalEquiv = libresGrupo * x.factor + libresSueltas;
                const celdaSueltas = x.base
                    ? '—'
                    : !x.vigente
                      ? x.abiertas
                          ? `<span class="bajo">${x.abiertas} no vigentes</span>`
                          : '—'
                      : `${libresSueltas} libres<span class="segunda">${x.apartadas} reservadas</span>`;
                return [
                    `<b>${esc(x.nombre)}</b><span class="segunda">${esc(x.lote)}</span><span class="segunda">${esc(x.proveedor)}</span>${x.motivo ? `<span class="segunda">Baja · ${esc(x.motivo)}</span>` : ''}`,
                    fechaCorta(x.vence) +
                        (proximo(x)
                            ? '<br><b class="bajo">Vence pronto</b>'
                            : x.vigente
                              ? ''
                              : '<br><b class="bajo">No vigente</b>'),
                    esc(x.formato),
                    x.cantidad,
                    x.reservas,
                    `<b>${libresGrupo}</b>${!x.base && totalEquiv > 0 ? `<span class="segunda">${totalEquiv} ud. totales</span>` : ''}`,
                    celdaSueltas,
                    `<div class="acciones">${!x.base && x.vigente && x.cantidad > x.reservas ? boton('Abrir cajas', 'fraccionar', x.id) : ''}
          ${x.editable ? accionIcono('corregirLote', 'editar', 'Corregir lote', x.id) + boton('Dar de baja', 'anularLote', x.id, 'enlace') : x.mermable ? boton('Merma', 'merma', x.id, 'enlace') : ''}</div>`
                ];
            }),
            'No se encontraron lotes.'
        ) + numeracion(lotes.length, tam)
    );
}
function lotes() {
    const dias = diasAlertaVencimiento();
    const estados = [
        ['', 'Todos los lotes'],
        ['conStock', 'Con existencias'],
        ['critico', 'No vigentes y por vencer'],
        ['proximo', `Vencen en ${dias} días`],
        ['vencido', 'No vigentes'],
        ['reservado', 'Con reservas'],
        ['abrir', 'Cajas para abrir'],
        ['agotado', 'Agotados']
    ];
    return `<section><div class="fila"><h3>Existencias por lote</h3>${buscar('buscar-lote', 'Producto, lote o proveedor', filtro.texto)}
        <select class="form-select" id="vigencia-lote" aria-label="Filtrar lotes">${estados.map(([v, n]) => `<option value="${v}" ${filtro.lote === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div id="filas-lotes">${filasLotes()}</div></section>
    <section class="mt-3"><h3>Historial de aperturas</h3>${tabla(
        ['Fecha', 'Responsable', 'Producto', 'Lote', 'Cajas abiertas', 'Unidades generadas'],
        datos.aperturas.map((x) => [
            x.fecha,
            esc(x.usuario),
            esc(x.nombre),
            esc(x.lote),
            x.cajas,
            x.unidades
        ]),
        'Las aperturas aparecerán aquí cuando se fraccione una caja.'
    )}</section>`;
}
