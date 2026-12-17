'use strict';

const tiposCliente = { MINORISTA: 'Minorista', MAYORISTA: 'Mayorista', CLINICA: 'Clínica' };
const mediosPos = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta', YAPE_PLIN: 'Yape y Plin' };
const opcionesDe = (diccionario) => Object.entries(diccionario).map(([id, nombre]) => ({ id, nombre }));

function directorio(titulo, columnas, registros, fila, ayuda) {
    const filtros = textoPlano(filtro.texto).split(/\s+/);
    const coincidencias = registros.filter(x=>{
        const texto = textoPlano([x.nombre,x.usuario,nombresRol[x.rol],x.rol,x.documento,x.ruc,
            x.telefono,x.correo,x.contacto,tiposCliente[x.tipoCliente]].join(' '));
        return filtros.every(t=>texto.includes(t));
    });
    const tam = 12;
    filtro.pagina = Math.min(filtro.pagina,Math.max(1,Math.ceil(coincidencias.length/tam)));
    const inicio = (filtro.pagina-1)*tam;
    const filas = coincidencias.slice(inicio,inicio+tam).map(fila);
    return `<section><div class="fila"><h3>${titulo}</h3>${buscar('buscar-directorio', ayuda, filtro.texto)}</div>
        <div id="filas-directorio">
        ${tabla(columnas, filas, registros.length ? 'No hay coincidencias.' : 'Aún no hay registros.')}
        ${coincidencias.length>tam ? numeracion(coincidencias.length,tam) : ''}
        </div></section>`;
}

function filtrarDirectorio(texto) {
    if ($('filas-directorio')) {
        filtro.texto = texto;
        filtro.pagina = 1;
        const contenido = document.createElement('template');
        contenido.innerHTML = {Usuarios:usuarios,Clientes:clientes,Proveedores:proveedores}[pagina]();
        $('filas-directorio').replaceChildren(...contenido.content.querySelector('#filas-directorio').childNodes);
        return;
    }
    const filas = app.querySelectorAll('section tbody tr');
    let visibles = 0;
    for (const fila of filas) {
        fila.hidden = !textoPlano(fila.textContent).includes(textoPlano(texto));
        if (!fila.hidden) visibles++;
    }
    $('sin-resultados').hidden = visibles > 0 || !filas.length;
}


function usuarios() {
    return directorio(
        'Cuentas de usuario',
        ['Cuenta', 'Rol', 'Estado', 'Acciones'],
        datos.usuarios, (x) => [
            `<div class="usuario-fila"><b>${esc(x.nombre)}</b>
                <span class="segunda">${esc(x.usuario)}${x.id===datos.miId?'<b>Tu cuenta</b>':''}</span></div>`,
            esc(nombresRol[x.rol] || x.rol),
            estado(x),
            edicion(x.rol === 'CLIENTE' ? 'cliente' : 'usuario', x)
        ],
        'Buscar por nombre, usuario o rol'
    );
}
function clientes() {
    return directorio(
        'Clientes registrados',
        ['Cliente', 'Tipo', 'Contacto', 'Estado', 'Acciones'],
        datos.usuarios
            .filter((x) => x.rol === 'CLIENTE'), (x) => [
                `<b>${esc(x.nombre)}</b><span class="segunda">${esc(x.usuario)}</span>`,
                esc(tiposCliente[x.tipoCliente]) + `<span class="segunda">${esc(tiposPersona[x.tipoPersona])}${x.tipoPersona==='JURIDICA' && !x.documento ? ' · RUC pendiente' : ''}</span>`,
                contactoFila(x),
                estado(x),
                edicion('cliente', x)
            ],
        'Nombre, documento, usuario o contacto'
    );
}
function contactoFila(x) {
    return esc(x.telefono || '—') + `<span class="segunda">${esc(x.correo)}</span>`;
}
function proveedores() {
    return directorio(
        'Proveedores de almacén',
        ['Proveedor', 'RUC', 'Contacto', 'Estado', 'Acciones'],
        datos.proveedores, (x) => [
            `<b>${esc(x.nombre)}</b><span class="segunda">${esc(x.contacto)}</span>`,
            esc(x.ruc),
            contactoFila(x),
            estado(x),
            edicion('proveedor', x)
        ],
        'Buscar proveedor o RUC'
    );
}

function configuracion() {
    const asesor = datos.permisos.find(r=>r.nombre==='ASESOR_COMERCIAL');
    const tienda = datos.negocio[0];
    const activos = datos.medios.filter(m=>m.activo).length;
    return `<div class="configuracion">
        <div class="config-tienda">
            ${asesor ? `<section>
                <div class="fila"><h2>Descuento de asesores</h2>
                    ${boton('Editar','rol',asesor.id)}</div>
                <p><strong>${Number(asesor.limite)} %</strong> por producto sin aprobación.</p>
            </section>` : ''}
            <section>
                <div class="fila"><h2>Datos de la tienda</h2>
                    ${boton(tienda?'Editar':'Registrar','negocio',tienda?1:0)}</div>
                ${tienda ? `<p><b>${esc(tienda.nombre)}</b><br>RUC ${esc(tienda.ruc)}<br>${esc(tienda.direccion)}</p>
                    <p>${esc([tienda.telefono,tienda.correo].filter(Boolean).join(' · '))}</p>
                    <p class="segunda">IGV ${Number(tienda.igv ?? 18)} % · Alerta de vencimiento: ${tienda.diasAlerta ?? 30} días</p>`
                    : '<p>Registra la razón social, el RUC y la dirección de recojo.</p>'}
            </section>
            <section>
                <h2>Medios de pago en caja</h2>
                ${datos.medios.map(m=>{
                    const nombre = mediosPos[m.nombre];
                    const accion = m.activo ? 'Desactivar' : 'Activar';
                    const unico = m.activo && activos===1;
                    return `<div class="medio-caja">
                        <b>${esc(nombre)}</b>${estado(m)}
                        <button type="button" class="btn enlace ${m.activo?'desactivar':'activar'}" data-op="estado-medio"
                            data-id="${m.id}" aria-label="${accion} ${esc(nombre)} en caja" ${unico?'disabled':''}>${accion}</button>
                    </div>`;
                }).join('')}
                ${activos===1 ? '<p>Debe quedar al menos un medio de pago activo.</p>' : ''}
            </section>
        </div>
        ${configurarSeries()}
    </div>`;
}

function configurarSeries() {
    const tipos = {BOLETA:['Boleta','Consumidor final'],FACTURA:['Factura','Comprador con RUC'],NOTA_VENTA:['Nota de venta','Serie histórica']};
    return `<section class="series-venta">
        <h2>Numeración de comprobantes</h2>
        <p>El cobro asigna el siguiente número de cada serie. El comprobante se descarga tras la entrega.</p>
        <form data-form="series">
        ${datos.series.map(({tipo,serie,inicio,ultimo,siguiente})=>`<div class="fila-serie">
            <div><b>${tipos[tipo][0]}</b><span>${tipos[tipo][1]}</span></div>
            <input type="hidden" name="actual${tipo}" value="${esc(serie)}">
            <input type="hidden" name="base${tipo}" value="${inicio}">
            <label>Serie<input name="serie${tipo}" value="${esc(serie)}" class="form-control" maxlength="4" required
                pattern="[${serie[0]}${serie[0].toLowerCase()}][a-zA-Z0-9]{3}" title="Empieza con ${serie[0]} y agrega tres letras o números"></label>
            <label>Inicio<input name="inicio${tipo}" value="${inicio}" type="number" min="1" max="99999999" required
                class="form-control" ${ultimo ? 'readonly' : ''}></label>
            <div class="proxima-serie" data-ultimo="${ultimo}"><span>Siguiente</span>
                <output>${siguiente ? esc(serie)+'-'+siguiente : 'Serie agotada'}</output></div>
        </div>`).join('')}
        <p>Para cambiar el inicio de una serie en uso, elige una serie nueva. Los documentos anteriores conservan su número.</p>
        <div class="acciones"><button type="reset" class="btn suave">Deshacer</button>${enviar('Guardar series')}</div>
        </form>
        <details><summary>¿Qué significan los demás códigos?</summary>
            <p>COT identifica la cotización, PED el pedido y VEN la venta. El sistema agrega una referencia aleatoria a cada código para buscarlo en tienda.</p>
            <p>La numeración es interna. El sistema no envía comprobantes a SUNAT.</p>
        </details>
    </section>`;
}

function actualizarSerie(fila) {
    const [serie,inicio] = fila.querySelectorAll('.form-control');
    const actual = fila.querySelector('[name^=actual]').value;
    const base = fila.querySelector('[name^=base]').value;
    const proxima = fila.querySelector('.proxima-serie');
    const ultimo = Number(proxima.dataset.ultimo);
    const codigo = serie.value.toUpperCase();
    inicio.readOnly = codigo === actual && ultimo > 0;
    if (inicio.readOnly) inicio.value = base;
    const n = inicio.readOnly ? ultimo+1 : Number(inicio.value);
    proxima.querySelector('output').textContent = !serie.validity.valid || !inicio.validity.valid ? '—'
        : n > 99999999 ? 'Serie agotada' : codigo+'-'+String(n).padStart(8,'0');
}

function actividad() {
    return `<div class="ajustes">
      <section><div class="fila"><h3>Actividad reciente</h3>${buscar('buscar-actividad', 'Filtrar por usuario, acción o registro')}</div><div class="historial-admin" id="tabla-actividad">
        ${tabla(
            ['Fecha', 'Usuario', 'Acción', 'Registro'],
            datos.auditoria.map((x) => [
                esc(x.fecha),
                esc(x.usuario),
                esc(x.accion === 'asignarRol' ? 'Cambio de rol · '+(x.cambioRol || '').split(' → ').map(t=>nombresRol[t] || t).join(' → ') :
                    x.accion === 'estado' ? (x.entidad==='medio' ? 'Medio de pago en caja' : 'Cambio de estado · ' + x.entidad) :
                    ({rol:'Límite de descuento de asesores',negocio:'Datos de la tienda',ventaDirecta:'Venta en mostrador',series:'Numeración de comprobantes',aceptarPagar:'Aceptación y pago de cotización',pagarWeb:'Pago en línea',pedidoWeb:'Pedido pagado en línea',cobrarEntregar:'Cobro y entrega',abrir:'Apertura de caja',cerrar:'Cierre de caja',
                      corregirLote:'Corrección de lote',anularLote:'Baja de lote',merma:'Baja por merma o vencimiento',reasignarLotes:'Reasignación de lotes vigentes',cambiarClave:'Cambio de contraseña',entrar:'Inicio de sesión',salir:'Cierre de sesión',registro:'Registro de cliente',inicial:'Creación de administrador',editarUsuario:'Edición de usuario'})[x.accion]
                      || x.accion.charAt(0).toUpperCase()+x.accion.slice(1)),
                esc(x.trabajador || (x.registro ?? '—'))
            ])
        )}<p id="sin-actividad" class="vacio" hidden>No hay coincidencias en la auditoría.</p></div></section>
      <section><h3>Turnos de caja</h3><div class="historial-admin">
      ${tabla(
          ['Cajero', 'Apertura', 'Fondo', 'Cierre', 'Contado'],
          datos.turnos.map((t) => [
              esc(t.usuario),
              esc(t.apertura),
              soles(t.inicial),
              esc(t.cierre || 'En curso'),
              t.contado == null ? '—' : soles(t.contado)
          ])
      )}</div></section>
      </div>`;
}

function datosContacto(x, obligatorio = false) {
    return (
        campo('correo', 'Correo electrónico', x.correo, 'email', 'maxlength="150"') +
        campo('telefono', 'Teléfono', x.telefono, 'tel', 'maxlength="30"') +
        campo(
            'direccion',
            obligatorio ? 'Dirección de recojo' : 'Dirección',
            x.direccion,
            'text',
            'maxlength="250"' + (obligatorio ? ' required' : '')
        )
    );
}

function alcanceRol(rol, anterior) {
    const limite = datos.permisos?.find(r=>r.nombre==='ASESOR_COMERCIAL')?.limite;
    const resumen = {
        ASESOR_COMERCIAL: ['Registrar y responder cotizaciones.',
            limite==null ? 'Solicitar aprobación para descuentos superiores a su límite.' :
            `Aplicar hasta ${Number(limite)} % de descuento por línea. Un descuento mayor requiere aprobación.`],
        CAJERO: ['Abrir y cerrar caja. Registrar ventas en tienda.',
            'Cobrar pedidos preparados, entregar los pagados y consultar ventas.'],
        ALMACENERO: ['Recibir mercadería, gestionar lotes y abrir cajas de productos.',
            'Preparar pedidos y entregar los que ya estén pagados.'],
        ADMINISTRADOR: ['Gestionar usuarios, roles, catálogo, inventario y configuración.',
            'Supervisar ventas y pedidos, preparar y aprobar ofertas. Los cobros en Caja requieren el rol de cajero.']
    }[rol];
    if (!resumen) return '';
    const confirmar = rol==='ADMINISTRADOR' && rol!==anterior;
    return `<div class="alcance-rol"><b>Permisos incluidos</b>
        <ul>${resumen.map(t=>`<li>${icono('check',15)}${esc(t)}</li>`).join('')}</ul>
        ${confirmar?'<label><input type="checkbox" name="autorizarAdmin" value="1" required>Confirmo que otorgo acceso de administrador.</label>':''}</div>`;
}

function selectorRol(actual='') {
    const opciones = (datos.roles || []).filter(r=>r.nombre!=='CLIENTE' && nombresRol[r.nombre])
        .map(r=>({id:r.nombre,nombre:nombresRol[r.nombre]}));
    return lista('rol','Rol del trabajador',opciones,actual) +
        `<div data-permisos aria-live="polite">${alcanceRol(actual,actual)}</div>`;
}

function actualizarAcceso(selector) {
    const form = selector.form;
    const anterior = form.elements.namedItem('rolAnterior')?.value || '';
    form.querySelector('[data-permisos]').innerHTML = alcanceRol(selector.value, anterior);
    if (form.dataset.form==='asignarRol') {
        const cambia = !!selector.value && selector.value!==anterior;
        form.querySelector('[type=submit]').disabled = !cambia;
        form.querySelector('[data-reingreso]').hidden = !cambia;
    }
}

function formularioAdministrativo(op, id) {
    switch (op) {
        case 'usuario':
            return ['Nuevo trabajador', cuenta('usuario') + selectorRol() +
                boton('Crear cuenta de cliente', 'cliente', 0, 'enlace'),'Registrar trabajador'];
        case 'asignarRol': {
            const x = datos.usuarios.find(u=>u.id===id);
            if (!x || x.rol==='CLIENTE' || x.id===datos.miId || !permite()) return;
            return ['Cambiar rol', `<div class="titular-rol">
                    <div><b>${esc(x.nombre)}</b><span class="segunda">${esc(x.usuario)}</span></div>
                </div>
                <input type="hidden" name="rolAnterior" value="${esc(x.rol)}">
                <input type="hidden" name="revision" value="${esc(x.revision)}">
                ${selectorRol(x.rol)}
                <p class="segunda" data-reingreso hidden>El trabajador deberá volver a iniciar sesión.</p>`,
                'Guardar rol'];
        }

        case 'cliente': {
            const x = datos.usuarios.find(u=>u.id === id) || {};
            return [id ? 'Editar cliente' : 'Nuevo cliente', formularioCliente(x)];
        }
        case 'editarUsuario': {
            const x = datos.usuarios.find(u=>u.id === id);
            const identidad = camposNombre(x,true) +
                campo('usuario','Usuario',x.usuario,'text',
                    'required minlength="3" maxlength="60"' + (id === datos.miId ? ' readonly' : ''));
            return ['Editar usuario', identidad];
        }
        case 'proveedor': {
            const x = datos.proveedores.find(p=>p.id===id) || {tipoPersona:'JURIDICA'};
            const tipo = id
                ? datoFijo('Tipo de persona',tiposPersona[x.tipoPersona]) +
                    `<input type="hidden" name="tipoPersona" value="${esc(x.tipoPersona)}">`
                : lista('tipoPersona','Tipo de persona',opcionesDe(tiposPersona),x.tipoPersona);
            return [id ? 'Editar proveedor' : 'Nuevo proveedor',
                `<div class="datos-cliente">
                    ${tipo}
                    ${campo('contacto','Persona de contacto (opcional)',x.contacto,'text','maxlength="150"')}
                    <div class="identidad-cliente" data-proveedor>${identidadCliente({...x,documento:x.ruc,proveedor:true})}</div>
                    ${datosContacto(x)}
                </div>`];
        }
        case 'negocio': {
            const x = datos.negocio[0] || {};
            return ['Datos de la tienda',
                campo('nombre','Razón social',x.nombre,'text','required maxlength="200"') +
                campo('ruc','RUC',x.ruc,'text','required maxlength="11" pattern="[0-9]{11}" inputmode="numeric"') +
                datosContacto(x,true) +
                campo('igv','IGV (%)',x.igv ?? 18,'number','required min="0" max="100" step="0.01" inputmode="decimal"') +
                campo('diasAlerta','Días de alerta de vencimiento',x.diasAlerta ?? 30,'number','required min="0" max="3650" step="1" inputmode="numeric"'), 'Guardar datos'];
        }
        case 'cambiarClave':
            return ['Cambiar contraseña',
                campo('claveActual','Contraseña actual','','password','required maxlength="72" autocomplete="current-password"') +
                campo('claveNueva','Nueva contraseña','','password','required minlength="8" maxlength="72" autocomplete="new-password" placeholder="Mínimo 8 caracteres"') +
                campo('claveConfirmar','Confirmar nueva contraseña','','password','required minlength="8" maxlength="72" autocomplete="new-password"') +
                '<p class="segunda">Al guardar se cerrarán tus sesiones abiertas en otros navegadores.</p>',
                'Actualizar contraseña'];
        case 'merma': {
            const x = datos.lotes.find((l) => l.id === id);
            if (!x) return;
            const libresLote = Math.max(0, x.cantidad - x.reservas);
            const libresSueltas = Math.max(0, x.abiertas - x.apartadas);
            const opciones = [];
            if (libresLote > 0) opciones.push({ id: 'LOTE', nombre: `${x.formato} (${libresLote} libres)`, max: libresLote });
            if (!x.base && libresSueltas > 0) opciones.push({ id: 'KARDEX', nombre: `Unidades sueltas (${libresSueltas} libres)`, max: libresSueltas });
            if (!opciones.length) return;
            const primero = opciones[0];
            return [
                'Registrar merma o baja',
                `<p><b>${esc(x.nombre)}</b> · Lote ${esc(x.lote)}${x.vigente ? '' : ' · <span class="bajo">No vigente</span>'}</p>` +
                    (opciones.length > 1
                        ? `<label>Origen de la merma<select class="form-select" name="origen" data-merma-origen required>${opciones.map((o) => `<option value="${o.id}" data-max="${o.max}">${esc(o.nombre)}</option>`).join('')}</select></label>`
                        : `<input type="hidden" name="origen" value="${primero.id}"><p class="segunda">${esc(primero.nombre)}</p>`) +
                    campo('cantidad', 'Cantidad a dar de baja', primero.max, 'number', `required min="1" max="${primero.max}" step="1" inputmode="numeric"`) +
                    campo('motivo', 'Motivo (vencimiento, rotura, deterioro)', x.vigente ? '' : 'Vencimiento de lote', 'text', 'required maxlength="200"'),
                'Confirmar baja'
            ];
        }
        case 'rol':
            return [
                'Descuento de asesores',
                campo(
                    'limite',
                    'Máximo por producto sin aprobación (%)',
                    datos.permisos.find((r) => r.id === id)?.limite ?? 0,
                    'number',
                    'min="0" max="100" step="0.01" required inputmode="decimal"'
                ) + '<p>Si el descuento supera este límite, el asesor debe solicitar aprobación.</p>',
                'Guardar límite'
            ];
        case 'corregirLote':
        case 'anularLote': {
            const x = datos.lotes.find((l) => l.id === id);
            if (op === 'anularLote')
                return [
                    'Dar de baja el lote',
                    `<p>${esc(x.nombre)} · ${esc(x.lote)}. Se registrará la salida de todo el saldo (${x.cantidad}). Esta acción es definitiva.</p>` +
                        campo('motivo', 'Motivo de la baja', '', 'text', 'required maxlength="200"'),
                    'Confirmar baja'
                ];
            return [
                'Corregir lote',
                campo('lote', 'Número de lote', x.lote, 'text', 'required maxlength="100"') +
                    campo('fecha', 'Vencimiento', x.vence, 'date', '')
            ];
        }
    }
}

// Registro, perfil y administración usan los mismos campos de persona.
const tiposPersona = { NATURAL: 'Persona natural', JURIDICA: 'Empresa o institución' };
const documentosCliente = { DNI: 'DNI', CE: 'Carné de extranjería', PASAPORTE: 'Pasaporte', RUC: 'RUC personal' };

// Las cuentas antiguas pueden tener el nombre entero en un único campo.
// Solo se propone una división editable. Se respeta cualquier apellido ya registrado.
function partesNombre(x) {
    const nombres = x.nombres ?? x.nombre ?? '';
    if (x.borrador || x.apellidos?.trim() || !nombres.trim()) return [nombres, x.apellidos || ''];
    const palabras = nombres.trim().split(/\s+/);
    if (palabras.length<2) return [nombres,''];
    const particula = palabra => /^(de|del|la|las|los|y|da|dos|van|von)$/i.test(palabra);
    let inicio = palabras.length-1;
    while (inicio>1 && particula(palabras[inicio-1])) inicio--;
    if (inicio===palabras.length-1 && inicio>1) {
        inicio--;
        while (inicio>1 && particula(palabras[inicio-1])) inicio--;
    }
    return [palabras.slice(0,inicio).join(' '),palabras.slice(inicio).join(' ')];
}
function camposNombre(x, trabajador=false) {
    const [nombres,apellidos] = partesNombre(x);
    const obligatorio = trabajador && x.id && !apellidos ? '' : 'required';
    return campo(trabajador?'nombre':'nombres','Nombres',nombres,'text',
        'required maxlength="100" autocomplete="given-name"') +
        campo('apellidos','Apellidos',apellidos,'text',
            obligatorio+' maxlength="100" autocomplete="family-name"');
}
function campoRuc(numero,empresa) {
    const inicio = empresa ? '20' : '10, 15 o 17';
    return campo('documento', empresa ? 'RUC de la empresa' : 'RUC personal',numero,'text',
        `required maxlength="11" inputmode="numeric" pattern="${empresa?'20':'1[057]'}[0-9]{9}"
        title="11 dígitos. Debe empezar con ${inicio}" placeholder="${inicio} · 11 dígitos"`);
}

function datoFijo(etiqueta,valor) {
    return `<div class="dato-fijo"><span>${icono('candado',14)}${esc(etiqueta)}</span><b>${esc(valor)}</b></div>`;
}

function identidadCliente(x, perfil=false) {
    const fijo = perfil && x.documento?.trim();
    if (x.tipoPersona === 'JURIDICA') {
        const razon = perfil && x.razonSocial?.trim()
            ? datoFijo('Razón social',x.razonSocial)
            : campo('razonSocial', 'Razón social', x.razonSocial, 'text',
                'required maxlength="200" autocomplete="organization"');
        return razon + (fijo ? datoFijo('RUC de la empresa',x.documento) : campoRuc(x.documento,true));
    }
    const nombre = perfil && x.apellidos?.trim()
        ? datoFijo('Nombres',x.nombres) + datoFijo('Apellidos',x.apellidos)
        : camposNombre(x);
    if (x.proveedor) return nombre + campoRuc(x.documento,false);
    const tipo = x.tipoDocumento || '';
    if (fijo) return nombre + datoFijo('Tipo de documento',documentosCliente[tipo] || tipo) +
        datoFijo('Número de documento',x.documento);
    const permiteOmitir = x.borrador || !x.documento;
    return nombre +
        lista('tipoDocumento', 'Tipo de documento', opcionesDe(documentosCliente), tipo, permiteOmitir, 'Sin documento') +
        campoDocumento(tipo, x.documento);
}


function contactoDeCliente(x) {
    return campo('correo','Correo electrónico',x.correo,'email','required maxlength="150" autocomplete="email" pattern=".+@.+[.].+" title="Incluye el dominio completo del correo"') +
        campo('telefono','Teléfono',x.telefono,'tel','required maxlength="30" autocomplete="tel" pattern="(?=(?:[^0-9]*[0-9]){6,15}[^0-9]*$)\\+?[0-9 \\(\\)\\-]+" title="Usa de 6 a 15 dígitos, incluido el prefijo si corresponde"') +
        campo('direccion','Dirección (opcional)',x.direccion,'text','maxlength="250" autocomplete="street-address"');
}

// Los borradores duran solo hasta que se cierra el formulario. Solo se envía el tipo visible.
const borradoresPersona = new WeakMap();
function cambiarIdentidad(selector) {
    const zona = selector.closest('.datos-cliente').querySelector('.identidad-cliente');
    const cache = borradoresPersona.get(zona) || {};
    const anterior = zona.querySelector('[name=razonSocial]') ? 'JURIDICA' : 'NATURAL';
    cache[anterior] = Object.fromEntries(Array.from(zona.querySelectorAll('[name]'),el=>[el.name,el.value]));
    borradoresPersona.set(zona,cache);
    zona.innerHTML = identidadCliente({...cache[selector.value],tipoPersona:selector.value,borrador:true,proveedor:zona.hasAttribute('data-proveedor')});
}
function cambiarDocumento(selector) {
    const campo = selector.closest('.identidad-cliente').querySelector('.numero-cliente');
    const cache = borradoresPersona.get(selector) || {};
    cache[campo.dataset.tipo] = campo.querySelector('input').value;
    borradoresPersona.set(selector,cache);
    campo.outerHTML = campoDocumento(selector.value,cache[selector.value] || '');
}


function campoDocumento(tipo, numero = '') {
    if (!tipo) return '<div class="numero-cliente" data-tipo="" hidden><input type="hidden" name="documento" value=""></div>';
    if (tipo === 'RUC') return `<div class="numero-cliente" data-tipo="RUC">${campoRuc(numero,false)}</div>`;
    const largo = tipo === 'DNI' ? 8 : 0;
    const formato = largo ? `maxlength="${largo}" inputmode="numeric" pattern="[0-9]{${largo}}" placeholder="${largo} dígitos"`
        : 'maxlength="20" pattern="[A-Za-z0-9]+(-[A-Za-z0-9]+)*" placeholder="Letras y números"';
    return `<div class="numero-cliente" data-tipo="${esc(tipo)}">${campo('documento','Número de documento',numero,'text','required '+formato)}</div>`;
}

function versionFicha(x) {
    return `<input type="hidden" name="versionFicha" value="${esc(x.versionFicha)}">`;
}

function fichaDatosCliente(x = {}, admin = false) {
    const fijo = Boolean(x.tipoPersona);
    const persona = x.tipoPersona || 'NATURAL';
    const tipo = fijo
        ? `${admin ? datoFijo('Tipo de persona',tiposPersona[persona]) : ''}${versionFicha(x)}<input type="hidden" name="tipoPersona" value="${esc(persona)}">`
        : lista('tipoPersona','Tipo de persona',opcionesDe(tiposPersona),persona);
    return `<div class="datos-cliente">
        ${tipo}
        ${admin ? lista('tipoCliente','Tipo de cliente',opcionesDe(tiposCliente),x.tipoCliente || 'MINORISTA') : ''}
        <div class="identidad-cliente">${identidadCliente(x)}</div>
        ${contactoDeCliente(x)}
    </div>`;
}

function formularioCliente(x) {
    const usuario = campo('usuario','Usuario',x.usuario,'text','required minlength="3" maxlength="60" autocomplete="off"');
    const clave = x.id ? '' : campo('clave','Contraseña','','password',
        'required minlength="8" maxlength="72" autocomplete="new-password" placeholder="Mínimo 8 caracteres"');
    return `<input type="hidden" name="rol" value="CLIENTE">
        <div class="credenciales-cliente">${usuario}${clave}</div>
        ${fichaDatosCliente(x,true)}
        <label>Observaciones internas (opcional)<textarea class="form-control" name="observaciones"
            rows="2" maxlength="500">${esc(x.observaciones)}</textarea></label>`;
}

