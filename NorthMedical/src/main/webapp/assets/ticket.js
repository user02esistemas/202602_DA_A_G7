'use strict';

// Code 128 B. El lector devuelve el mismo código que acepta el buscador de Caja.
function barrasTicket(codigo, dibujar) {
    if (!/^[A-Z0-9-]{1,22}$/.test(codigo)) return;
    const patrones = (
        '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 ' +
        '221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
        '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 ' +
        '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
        '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 ' +
        '231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
        '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 ' +
        '112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
        '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
        '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
        '114131 311141 411131 211412 211214 211232 2331112'
    ).split(' ');
    const simbolos = [104, ...Array.from(codigo, c => c.charCodeAt(0) - 32)];
    const control = simbolos.reduce((s, n, i) => s + n * i);
    simbolos.push(control % 103, 106);
    const unidades = 20 + 11*(simbolos.length-1) + 13;
    let x = 10;
    for (const n of simbolos) {
        Array.from(patrones[n], Number).forEach((ancho, i) => {
            if (i % 2 === 0) dibujar(x,ancho,unidades);
            x += ancho;
        });
    }
}

// Cada documento tiene una finalidad, un destinatario y un estado de emisión.
function documentoTicket(x) {
    if (!x || !['PEDIDO','VENTA'].includes(x.tipo)) return null;
    const pedido = x.tipo==='PEDIDO' ? x : relacionado(x,'PEDIDO');
    if (!pedido || pedido.estado==='CANCELADO' || ((x.pagoWebLocal || pedido.pagoWebLocal) && !datos.pagoWeb)) return null;
    if (pedido.estado==='ENTREGADO') {
        if (!['CAJERO','CLIENTE','ADMINISTRADOR'].includes(datos.rol)) return null;
        const venta = x.tipo==='VENTA' ? x : relacionado(pedido,'VENTA');
        if (venta?.estado!=='PAGADA' || (venta.pagoWebLocal && !datos.pagoWeb)) return null;
        return {doc:venta, clase:'venta', titulo:nombreComprobante(venta), icono:'Ventas',
            ancho:anchoTicket, fuente:'Courier'};
    }
    if (x.tipo!=='PEDIDO') return null;
    if (datos.rol==='CLIENTE' && paraRecojo(x) && /^[0-9]{6}$/.test(x.codigoRetiro))
        return {doc:x, clase:'pase', titulo:'Pase de recojo', icono:'Pedidos', ancho:340, fuente:'Helvetica'};
    if (!x.loteVencido && permite('ALMACENERO') && ['PENDIENTE','PAGADO_POR_PREPARAR'].includes(x.estado))
        return {doc:x, clase:'preparacion', titulo:'Lista de preparación', icono:'Inventario',
            ancho:419.53, fuente:'Helvetica'};
    return null;
}

function accionTicket(x) {
    const t = documentoTicket(x);
    if (!t) return '';
    const etiqueta = 'Ver ' + t.titulo.toLowerCase();
    return boton(icono(t.icono,17)+etiqueta,'verTicket',x.id,t.clase==='pase'?'principal':'suave');
}

// Coordenadas en puntos para conservar las dimensiones en pantalla, impresión y PDF.
const tintaDoc = '0.07 0.16 0.24', verdeDoc = '0 0.36 0.33', grisDoc = '0.28 0.36 0.42';
function dibujoDoc(trazos) {
    const texto = (s,x,y,tam=10,negrita=false,color=tintaDoc,centrado=false) =>
        trazos.push({s:String(s),x,y,tam,negrita,color,centrado});
    const bloque = (x,y,w,h,color) => trazos.push({x,y,w,h,color});
    function marca(x,y) {
        bloque(x,y+5,16,6,verdeDoc);
        bloque(x+5,y,6,16,verdeDoc);
        texto('North Medical',x+22,y+13,14,true,verdeDoc);
    }
    return {texto,bloque,marca};
}

// Estimación conservadora de los avances de Helvetica para nombres y direcciones.
function envolverDoc(valor, ancho, tam) {
    const lineas = [];
    let resto = String(valor || '').trim().replace(/\s+/g,' ');
    while (resto) {
        let n=0, avance=0;
        for (const c of resto) {
            avance += tam * (/[WMwm@%]/.test(c) ? 1 : /[ .,ijltI:']/.test(c) ? .37 :
                /[A-ZÁÉÍÓÚÑ]/.test(c) ? .8 : .63);
            if (avance>ancho) break;
            n+=c.length;
        }
        const espacio = resto.length>n ? resto.lastIndexOf(' ',n) : -1;
        if (espacio>0) n=espacio;
        lineas.push(resto.slice(0,n));
        resto=resto.slice(n).trimStart();
    }
    return lineas;
}

// Avances de Helvetica y Helvetica Bold en milésimas de punto (ASCII desde el espacio).
// El PDF usa estas métricas aunque el dispositivo sustituya la fuente de la vista previa.
const avancesPase = [
    [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,
     556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,
     667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,
     556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
    [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,
     556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,
     667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,
     611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584],
];
function anchoPase(s,tam,negrita) {
    const tabla = avancesPase[negrita ? 1 : 0];
    let unidades = 0;
    for (const c of String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'')) {
        unidades += tabla[c.charCodeAt(0)-32] ?? (c==='·' ? 278 : 556);
    }
    return unidades*tam/1000;
}

function paginasPase({doc:x, ancho}) {
    const trazos = [], {texto,bloque,marca} = dibujoDoc(trazos);
    const cobrado = x.estado==='PAGADO';
    const direccion = datos.negocio?.[0]?.direccion;
    const centro = (s,y,tam,negrita=false,color=tintaDoc) =>
        texto(s,(ancho-anchoPase(s,tam,negrita))/2,y,tam,negrita,color,true);

    marca((ancho-22-anchoPase('North Medical',14,true))/2,16);
    centro('Listo para recoger',61,19,true);
    centro(cobrado?'Pagado':'Por pagar en caja · '+soles(x.total),80,12,true,cobrado?verdeDoc:'0.57 0.27 0.02');

    bloque(18,95,ancho-36,82,'0.92 0.97 0.96');
    centro('CÓDIGO DE RECOJO',116,11,true,verdeDoc);
    centro(x.codigoRetiro,161,43,true,verdeDoc);
    centro('Muestra este código al recibir tu pedido.',198,12.5);
    bloque(24,213,ancho-48,0.8,'0.84 0.89 0.89');
    centro('Pedido '+x.codigo,232,11.5,true,grisDoc);
    let y = 232;
    for (const linea of envolverDoc(direccion,ancho-40,12)) {
        y+=17;
        centro(linea,y,12,false,grisDoc);
    }
    return [{trazos,alto:y+18}];
}

function paginasPreparacion({doc:x, ancho}) {
    const paginas = [];
    let y, d;
    const cabecera = ()=>{
        const trazos = [];
        paginas.push({trazos,alto:595.28});
        d=dibujoDoc(trazos);
        d.marca(22,22);
        d.texto('ALMACÉN',337,35,10,true,verdeDoc);
        d.texto('Lista de preparación',22,69,18,true);
        d.texto(x.codigo,230,69,13,true,verdeDoc);
        d.texto(canalPedido(x)+'   '+fechaCorta(x.fecha)+'   '+x.fecha.slice(11,16),22,91,10,false,grisDoc);
        const nombre = envolverDoc(x.cliente,195,9);
        if (nombre.length) d.texto(nombre[0]+(nombre.length>1?'…':''),193,91,9,true,grisDoc);
        d.bloque(22,106,ancho-44,25,'0.91 0.96 0.95');
        for (const [etiqueta,pos] of [['OK',28],['Producto y presentación',54],['Lote / Vence',238],['Cant.',364]])
            d.texto(etiqueta,pos,122,9,true,verdeDoc);
        y=131;
        d.bloque(22,549,ancho-44,1,'0.78 0.85 0.86');
        d.texto('Confirma la preparación en Pedidos al completar la lista.',22,568,9,false,grisDoc);
    };
    cabecera();
    for (const l of x.lineas) {
        const producto=envolverDoc(l.nombre,175,10), formato=envolverDoc(l.formato,175,9);
        const lotes=envolverDoc(l.lote || 'Sin lote',114,9);
        const alto=16+Math.max(producto.length+formato.length,lotes.length+1)*13;
        if (y+alto>539) cabecera();
        d.bloque(29,y+10,11,11,grisDoc);
        d.bloque(30,y+11,9,9,'1 1 1');
        let fila=y+18;
        for (const linea of producto) {d.texto(linea,54,fila,10,true);fila+=13;}
        for (const linea of formato) {d.texto(linea,54,fila,9,false,grisDoc);fila+=13;}
        fila=y+18;
        for (const linea of lotes) {d.texto(linea,238,fila,9,true);fila+=13;}
        d.texto(l.vence?fechaCorta(l.vence):'Sin fecha',238,fila,9,false,grisDoc);
        d.texto(l.cantidad,389-String(l.cantidad).length*6.12,y+18,11,true);
        y+=alto;
        d.bloque(22,y,ancho-44,.7,'0.82 0.87 0.89');
    }
    paginas.forEach(({trazos},i)=>dibujoDoc(trazos).texto((i+1)+' / '+paginas.length,351,568,9,true,grisDoc));
    return paginas;
}


function avisoTicket(x) {
    if (datos.rol !== 'CLIENTE' || x.tipo === 'COTIZACION' || x.estado === 'CANCELADO') return '';
    const pedido = x.tipo === 'PEDIDO' ? x : relacionado(x,'PEDIDO');
    return pedido && !['ENTREGADO','CANCELADO'].includes(pedido.estado)
        ? '<p class="nota-entrega">Podrás descargar el comprobante cuando se confirme la entrega.</p>' : '';
}

// El rollo térmico de 80 mm se reserva para ventas.
const anchoTicket = 80 * 72 / 25.4;
function trazarTicket({doc:x, titulo}) {
    const negocio = datos.negocio?.[0] || {};
    if (x.tipo!=='VENTA' || x.estado!=='PAGADA') throw new Error('Se requiere una venta pagada.');
    const total = centimos(x.total), descuento = centimos(x.descuento || 0);
    const pct = igvPct(x);
    const base = baseVenta(x);
    const importe = n => (n / 100).toFixed(2);
    const fecha = f => f ? [fechaCorta(f), f.slice(11,16)].filter(Boolean).join(' ') : '';
    const margen = 13, ancho = anchoTicket - 2*margen;
    const paginas = [];
    let trazos = [], y = 11;
    function terminar() {
        paginas.push({trazos, alto:Math.ceil(y + 10)});
        trazos = [];
        y = 11;
    }
    function espacio(alto) {
        if (y + alto > 2700) terminar();
    }
    function rect(x,y,w,h) { trazos.push({x,y,w,h}); }
    function regla(gruesa=false) {
        y += 5;
        if (gruesa) rect(margen,y,ancho,1);
        else for (let i=0;i<ancho-2;i+=5) rect(margen+i,y,3,.65);
        y += 5;
    }
    // Courier y Courier-Bold comparten un avance de 0,6 em.
    function texto(s, tam=9, negrita=false, alinear='izq') {
        const largo = s.length*tam*.6;
        const x = alinear==='centro' ? (anchoTicket-largo)/2 : margen + (alinear==='der'?ancho-largo:0);
        trazos.push({s,tam,negrita,x,y:y+tam});
    }
    function lineas(valor, tam=9, negrita=false, alinear='centro') {
        if (!valor) return;
        const max = Math.floor(ancho/(tam*.6));
        let resto = String(valor).trim().replace(/\s+/g,' ');
        while (resto) {
            const corte = resto.length <= max ? resto.length : resto.lastIndexOf(' ',max);
            const n = corte > 0 ? corte : max;
            espacio(tam+3);
            texto(resto.slice(0,n),tam,negrita,alinear);
            y += tam+2.4;
            resto = resto.slice(n).trimStart();
        }
    }
    function fila(clave,valor,tam=8.5,fuerte=false) {
        if (valor == null || valor === '') return;
        const v = String(valor).trim();
        espacio(2*tam+6);
        texto(clave,tam,fuerte);
        if ((clave.length+v.length+1)*tam*.6 > ancho) {
            y += tam+2;
            lineas(v,tam,true,'der');
        } else {
            texto(v,tam,true,'der');
            y += tam+3;
        }
    }
    const centro = anchoTicket/2;
    rect(centro-2,y,4,14);
    rect(centro-7,y+5,14,4);
    y += 16;
    lineas('North Medical',15,true);
    lineas(negocio.nombre || 'North Medical del Perú',8.5);
    lineas(negocio.ruc && 'RUC ' + negocio.ruc);
    lineas(negocio.direccion,8);
    lineas(negocio.telefono && 'Tel. '+negocio.telefono,8);
    lineas(negocio.correo,8);
    regla(true);
    lineas(titulo.toUpperCase(),12,true);
    lineas(x.serie && x.numero != null ? x.serie+'-'+x.numero : x.codigo,10,true);
    regla();
    fila('Fecha y hora',fecha(x.fecha));
    fila('Cliente',x.cliente === 'Cliente sin cuenta' ? 'Público general' : x.cliente);
    if (x.numeroReceptor) fila(x.tipoReceptor || 'Documento',x.numeroReceptor);
    fila('Estado',nombresEstado[x.estado] || x.estado);
    fila('Pedido',x.origen);
    regla();
    fila('CANT. × P. UNIT.', 'IMPORTE S/',8,true);
    for (const l of agruparLineas(x.lineas)) {
        espacio(95);
        const precio = centimos(l.precio), rebaja = centimos(l.descuento || 0);
        y += 4;
        lineas(l.nombre,9,true,'izq');
        lineas(l.formato,8,false,'izq');
        fila(l.cantidad+' × '+importe(precio-rebaja),importe(l.cantidad*(precio-rebaja)),9);
        if (rebaja) fila('Descuento incluido','-'+importe(l.cantidad*rebaja),8);
    }
    espacio(275);
    regla();
    if (descuento) {
        fila('Precio regular',importe(total + descuento));
        fila('Descuento','-'+importe(descuento));
    }
    fila('Valor sin IGV',importe(base));
    fila(`IGV (${pct} %)`,importe(total-base));
    regla(true);
    fila('TOTAL',enSoles(total),12,true);
    regla(true);
    fila('Pago', (nombreMedio[x.medio] || x.medio || 'Registrado') + (x.canalPago === 'WEB' ? ' · En línea' : ''));
    if (x.medio==='EFECTIVO' && x.recibido != null) {
        fila('Recibido',soles(x.recibido));
        fila('Vuelto',soles(x.vuelto || 0));
    }
    regla();
    lineas('Gracias por tu compra',8.5,true);
    y += 6;
    barrasTicket(x.codigo,(inicio,anchoBarra,unidades)=>{
        const escala = ancho/unidades;
        rect(margen+inicio*escala,y,anchoBarra*escala,31);
    });
    y += 33;
    lineas(x.codigo,9,true);
    y += 4;
    lineas('Sin valor tributario',8);
    terminar();
    return paginas;
}



// PDF vectorial local. Los flujos usan ASCII y texto WinAnsi codificado en hex.
function pdfDocumento(paginas,ancho,fuente) {
    const num = n => n.toFixed(3);
    const hex = s => Array.from(s.normalize('NFC'), c => {
        const n = c.charCodeAt(0);
        return (n<=255 ? n : ({'–':150,'—':151,'’':146,'“':147,'”':148,'…':133,'€':128,'•':149}[c] || 63)).toString(16).padStart(2,'0');
    }).join('');
    const objetos = [
        '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None /PickTrayByPDFSize true >> >>',
        `<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_,i)=>(5+2*i)+' 0 R').join(' ')}] >>`,
        ...[fuente,fuente+'-Bold'].map(f=>`<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`)
    ];
    for (const {alto,trazos} of paginas) {
        const flujo = trazos.map(t => (t.color ? t.color+' rg\n' : '') + (t.s != null
            ? `BT /F${t.negrita?2:1} ${t.tam} Tf ${num(t.x)} ${num(alto-t.y)} Td <${hex(t.s)}> Tj ET\n`
            : `${num(t.x)} ${num(alto-t.y-t.h)} ${num(t.w)} ${num(t.h)} re f\n`)).join('');
        objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(ancho)} ${alto}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${objetos.length+2} 0 R >>`,
            `<< /Length ${flujo.length} >>\nstream\n${flujo}endstream`);
    }
    let pdf = '%PDF-1.7\n', tabla = '0000000000 65535 f \n';
    objetos.forEach((obj,i) => {
        tabla += String(pdf.length).padStart(10,'0')+' 00000 n \n';
        pdf += `${i+1} 0 obj\n${obj}\nendobj\n`;
    });
    const inicio = pdf.length;
    pdf += `xref\n0 ${objetos.length+1}\n${tabla}trailer\n<< /Size ${objetos.length+1} /Root 1 0 R >>\nstartxref\n${inicio}\n%%EOF\n`;
    return new Blob([pdf],{type:'application/pdf'});
}

function vistaTicket(paginas,ticket) {
    const fuente=ticket.clase==='venta'?'Courier New,monospace':'Arial,sans-serif';
    const color=t=>t.color?'rgb('+t.color.split(' ').map(n=>Math.round(n*255)).join(',')+')':'black';
    return paginas.map(({alto,trazos})=>`<svg viewBox="0 0 ${ticket.ancho} ${alto}" xmlns="http://www.w3.org/2000/svg" font-family="${fuente}">
        ${trazos.map(t=>t.s != null ?
            `<text fill="${color(t)}" x="${t.centrado ? ticket.ancho/2 : t.x}"${t.centrado ? ' text-anchor="middle"' : ''} y="${t.y}" font-weight="${t.negrita?700:400}" font-size="${t.tam}">${esc(t.s)}</text>` :
            `<rect fill="${color(t)}" x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}"/>`).join('')}
    </svg>`).join('');
}

function paginasDocumento(ticket) {
    switch (ticket.clase) {
        case 'pase': return paginasPase(ticket);
        case 'preparacion': return paginasPreparacion(ticket);
        case 'venta': return trazarTicket(ticket);
        default: throw new Error('Tipo de documento desconocido.');
    }
}

function gestionarTicket(op,id) {
    const ticket = documentoTicket(datos.movimientos.find(d=>d.id===id));
    if (!ticket) return aviso('Actualiza el detalle para consultar el documento.',true);
    const {doc,clase,titulo,ancho,fuente}=ticket;
    const paginas = paginasDocumento(ticket);
    if (op !== 'verTicket' && !modal.querySelector(`.vista-ticket[data-documento="${clase}"][data-id="${id}"]`))
        return aviso('Vuelve a abrir el documento actualizado.',true);
    if (op === 'descargarTicket') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(pdfDocumento(paginas,ancho,fuente));
        const ref = doc.serie && doc.numero ? doc.serie+'-'+doc.numero : doc.codigo;
        a.download = titulo.replaceAll(' ','-')+'-'+ref+'.pdf';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(()=>URL.revokeObjectURL(a.href),60000);
        return;
    }
    if (op === 'imprimirDoc') {
        const hoja = $('estilo-ticket')?.sheet;
        if (!hoja) return aviso('No se pudo preparar la impresión. Descarga el PDF.',true);
        const alto = Math.max(...paginas.map(p=>p.alto));
        const indice = hoja.insertRule(`@page { size: ${ancho}pt ${alto+1}pt; margin: 0; }`,0);
        try { window.print(); } finally { hoja.deleteRule(indice); }
        return;
    }
    modal.innerHTML = `<section class="vista-ticket" data-documento="${clase}" data-id="${id}">
        <div class="fila"><h3 id="titulo">${titulo}</h3>${accionIcono('cerrarModal','cerrar','Cerrar')}</div>
        <div class="rollo-ticket" tabindex="0" aria-label="Vista previa de ${titulo.toLowerCase()}">${vistaTicket(paginas,ticket)}</div>
        <div class="pie-ticket">
            <div class="acciones">${boton('Descargar PDF','descargarTicket',id,'principal')}
                ${boton(icono('imprimir',17)+'Imprimir','imprimirDoc',id,'suave')}</div>
            ${boton('Volver al detalle','verDocumento',id,'enlace')}
        </div>
    </section>`;
    modal.scrollTop = 0;
    modal.querySelector('[data-op="descargarTicket"]').focus({preventScroll:true});
}


// Solo las ofertas publicadas o aceptadas tienen una propuesta comercial descargable.
function tieneOferta(x) {
    return x?.tipo==='COTIZACION' && ['OFERTADA','ACEPTADA'].includes(x.estado) && !!x.vence;
}
function accionOferta(x) {
    return tieneOferta(x) ? boton('Descargar oferta PDF','descargarOferta',x.id,'suave') : '';
}
function descargarOferta(id) {
    const x = datos.movimientos.find(d=>d.id===id);
    if (!tieneOferta(x)) return aviso('Revisa el estado de la oferta.',true);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(pdfDocumento(paginasOferta(x),595.28,'Helvetica'));
    a.download = 'Oferta-'+x.codigo+'.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}

function paginasOferta(x) {
    const empresa = datos.negocio?.[0] || {};
    const tinta = '0.08 0.17 0.25', verde = '0 0.38 0.35', gris = '0.29 0.36 0.43', suave = '0.91 0.96 0.95';
    const paginas = [];
    let trazos, y;
    const texto = (s,x,y,tam=10,negrita=false,color=tinta) =>
        trazos.push({s:String(s),x,y,tam,negrita,color});
    const bloque = (x,y,w,h,color) => trazos.push({x,y,w,h,color});
    const importe = (n,derecha,y,tam=10,color=tinta) => {
        const s = (n/100).toFixed(2);
        texto(s,derecha-tam*((s.length-1)*.556+.278),y,tam,true,color);
    };
    function envolver(valor,max) {
        let s = String(valor || '').trim().replace(/\s+/g,' ');
        const partes = [];
        while (s) {
            const fin = s.length<=max ? s.length : s.lastIndexOf(' ',max);
            const n = fin>0 ? fin : max;
            partes.push(s.slice(0,n));
            s = s.slice(n).trimStart();
        }
        return partes;
    }
    function cabecera() {
        trazos = [];
        paginas.push({alto:841.89,trazos});
        bloque(0,0,595.28,7,verde);
        bloque(40,41,24,8,verde);
        bloque(48,33,8,24,verde);
        texto('North Medical',74,52,20,true,verde);
        texto('Cotización comercial',365,46,17,true);
        texto(x.codigo,366,64,11,true,verde);
        y = 76;
        for (const dato of [empresa.nombre,empresa.ruc && 'RUC '+empresa.ruc,
            [empresa.telefono,empresa.correo].filter(Boolean).join('   /   ')]) {
            for (const linea of envolver(dato,47)) {
                texto(linea,40,y,9,false,gris);
                y += 12;
            }
        }
        y += 17;
        bloque(40,y-10,515,1,verde);
        texto('CLIENTE',40,y+14,9,true,gris);
        texto('VÁLIDA HASTA',366,y+14,9,true,gris);
        texto(fechaCorta(x.vence)+'   '+x.vence.slice(11,16),366,y+32,11,true);
        y += 32;
        for (const linea of envolver(x.cliente,40)) {
            texto(linea,40,y,11,true);
            y += 15;
        }
        y += 11;
        bloque(40,y,515,28,suave);
        for (const [t,i] of [['Producto y presentación',49],['Cant.',300],['P. ofertado',361],['Importe (S/)',481]])
            texto(t,i,y+18,10,true,verde);
        y += 28;
        bloque(40,780,515,1,suave);
        texto('North Medical    /    '+x.codigo,40,800,9,false,gris);
    }
    cabecera();
    const lineas = agruparLineas(x.lineas);
    lineas.forEach((l,i)=>{
        const nombre = envolver(l.nombre,35), formato = envolver(l.formato,40);
        const alto = 20 + 14*nombre.length + 12*formato.length;
        if (y+alto+(i===lineas.length-1?118:0)>760) cabecera();
        const precio = centimos(l.precio)-centimos(l.descuento || 0);
        texto(l.cantidad,301,y+19);
        importe(precio,415,y+19);
        importe(precio*l.cantidad,544,y+19);
        nombre.forEach((v,k)=>texto(v,49,y+19+k*14,10,true));
        formato.forEach((v,k)=>texto(v,49,y+19+nombre.length*14+k*12,9,false,gris));
        y += alto;
        bloque(40,y,515,.7,'0.81 0.86 0.88');
    });
    const total = centimos(x.total), ahorro = centimos(x.descuento || 0);
    if (ahorro) {
        texto('Descuento incluido',320,y+23,10,false,gris);
        importe(ahorro,544,y+23,10,gris);
        y += 27;
    }
    bloque(313,y+10,242,34,verde);
    texto('Total con IGV (S/)',322,y+32,11,true,'1 1 1');
    importe(total,544,y+32,13,'1 1 1');
    texto(x.estado==='ACEPTADA'?'Oferta aceptada':'Condiciones de la oferta',40,y+30,11,true,verde);
    texto(x.estado==='ACEPTADA'?'Consulta el pedido asociado para el recojo en tienda.':
        'La reserva se confirma al aceptar la oferta, según disponibilidad de stock.',40,y+68,10);
    if (x.origen) texto('Cotización anterior   '+x.origen,40,y+87,9,false,gris);
    paginas.forEach((p,i)=>p.trazos.push({s:(i+1)+' / '+paginas.length,x:514,y:800,tam:9,negrita:true,color:gris}));
    return paginas;
}

// Reportes gerenciales A4 en PDF (Ventas, Stock por reponer y Vencimientos de lotes).
function paginasReporte(titulo, subtitulo, columnas, filas, resumen = []) {
    const empresa = datos.negocio?.[0] || {};
    const tinta = '0.09 0.16 0.24', verde = '0 0.43 0.40', gris = '0.34 0.41 0.48', suave = '0.93 0.96 0.96';
    const paginas = [];
    let trazos, y;
    const texto = (s, x, yPos, tam = 9, negrita = false, color = tinta) =>
        trazos.push({ s: String(s ?? ''), x, y: yPos, tam, negrita, color });
    const bloque = (x, yPos, w, h, color) => trazos.push({ x, y: yPos, w, h, color });
    const truncar = (s, max) => {
        const t = String(s ?? '').trim().replace(/\s+/g, ' ');
        return t.length > max ? t.slice(0, Math.max(1, max - 1)) + '…' : t;
    };
    function cabecera() {
        trazos = [];
        paginas.push({ alto: 841.89, trazos });
        bloque(0, 0, 595.28, 6, verde);
        bloque(40, 34, 18, 6, verde);
        bloque(46, 28, 6, 18, verde);
        texto('North Medical', 66, 42, 16, true, verde);
        texto(titulo, 40, 68, 15, true, tinta);
        texto(subtitulo, 40, 84, 9, false, gris);
        const meta = [empresa.nombre || 'North Medical del Perú', empresa.ruc ? 'RUC ' + empresa.ruc : '', 'Generado ' + fechaCorta(fechaLocal())].filter(Boolean).join(' · ');
        texto(truncar(meta, 88), 40, 98, 8.5, false, gris);
        bloque(40, 108, 515, 1, verde);
        bloque(40, 114, 515, 22, suave);
        for (const c of columnas) texto(c.titulo, c.x, 128, 8.5, true, verde);
        y = 148;
        bloque(40, 785, 515, 0.8, suave);
        texto('North Medical · Reporte interno de gestión', 40, 802, 8.5, false, gris);
    }
    cabecera();
    if (!filas.length) {
        texto('No se encontraron registros para los criterios seleccionados.', 40, y + 10, 10, false, gris);
        y += 28;
    } else {
        for (const fila of filas) {
            if (y > 756) cabecera();
            columnas.forEach((c, i) => {
                const val = truncar(fila[i], c.max || 30);
                const x = c.der ? c.x - val.length * 4.9 : c.x;
                texto(val, x, y, 8.5, !!c.negrita, c.alerta && fila._alerta ? '0.62 0.22 0.18' : tinta);
            });
            bloque(40, y + 5, 515, 0.5, '0.86 0.89 0.91');
            y += 17;
        }
    }
    if (resumen.length) {
        if (y + resumen.length * 16 + 24 > 770) cabecera();
        y += 8;
        bloque(315, y - 4, 240, resumen.length * 16 + 14, suave);
        for (const [k, v] of resumen) {
            texto(k, 325, y + 9, 9, false, gris);
            texto(v, 545 - String(v).length * 5.2, y + 9, 9.5, true, tinta);
            y += 16;
        }
    }
    paginas.forEach((p, i) =>
        p.trazos.push({ s: (i + 1) + ' / ' + paginas.length, x: 520, y: 802, tam: 8.5, negrita: true, color: gris })
    );
    return paginas;
}

// Cada comprobante se redondea por separado con la tasa que tenía al emitirse.
function baseVenta(venta) {
    const tasa = Math.round(igvPct(venta) * 100);
    return Math.round(centimos(venta.total) * 10000 / (10000 + tasa));
}

function ventasParaReporte() {
    const filtrar = pagina === 'Ventas';
    if (filtrar && filtrosDoc.hasta && filtrosDoc.desde > filtrosDoc.hasta) {
        aviso('La fecha inicial debe ser anterior o igual a la final.', true);
        return null;
    }
    const termino = textoPlano(filtro.texto);
    return seleccionarDocs('VENTA').filter(v =>
        v.estado === 'PAGADA' && (!filtrar || coincideDoc(v, termino)));
}

function descargarReportePdf(tipo) {
    let nombreArchivo = 'Reporte-NorthMedical.pdf';
    let paginas;
    if (tipo === 'reporteVentas') {
        const ventas = ventasParaReporte();
        if (!ventas) return;
        const totalCentimos = ventas.reduce((a, x) => a + centimos(x.total), 0);
        const baseCentimos = ventas.reduce((a, x) => a + baseVenta(x), 0);
        const tasas = new Set(ventas.map(igvPct));
        const etiquetaIgv = tasas.size === 1 ? `IGV (${igvPct(ventas[0])} %)` : 'IGV total';
        const periodo = pagina === 'Ventas' && (filtrosDoc.desde || filtrosDoc.hasta)
            ? `Periodo: ${filtrosDoc.desde ? fechaCorta(filtrosDoc.desde) : 'Inicio'} al ${filtrosDoc.hasta ? fechaCorta(filtrosDoc.hasta) : 'Hoy'}`
            : `Total de registros: ${ventas.length} ventas pagadas`;
        paginas = paginasReporte(
            'Reporte de ventas registradas',
            periodo,
            [
                { titulo: 'Fecha', x: 44, max: 10 },
                { titulo: 'Comprobante / Código', x: 106, max: 20 },
                { titulo: 'Cliente', x: 218, max: 26 },
                { titulo: 'Medio', x: 386, max: 14 },
                { titulo: 'Total (S/)', x: 548, max: 14, der: true, negrita: true }
            ],
            ventas.map((v) => [
                fechaCorta(v.fecha),
                v.serie && v.numero ? v.serie + '-' + v.numero : v.codigo,
                v.cliente,
                nombreMedio[v.medio] || v.medio || '—',
                Number(v.total).toFixed(2)
            ]),
            [
                ['Operaciones', String(ventas.length)],
                ['Valor sin IGV', enSoles(baseCentimos)],
                [etiquetaIgv, enSoles(totalCentimos - baseCentimos)],
                ['Total vendido', enSoles(totalCentimos)]
            ]
        );
        nombreArchivo = 'Reporte-Ventas-' + fechaLocal() + '.pdf';
    } else if (tipo === 'reporteStock') {
        const bajos = productos()
            .filter((p) => !enStock(p))
            .sort((a, b) => libres(a.id) - libres(b.id));
        paginas = paginasReporte(
            'Reporte de inventario por reponer',
            `Productos activos con existencias libres menores o iguales al stock mínimo (${bajos.length} artículos)`,
            [
                { titulo: 'Código', x: 44, max: 12 },
                { titulo: 'Producto', x: 108, max: 32 },
                { titulo: 'Categoría', x: 294, max: 18 },
                { titulo: 'Libres (ud.)', x: 425, max: 10, der: true, alerta: true },
                { titulo: 'Mínimo', x: 486, max: 10, der: true },
                { titulo: 'Reponer', x: 548, max: 10, der: true, negrita: true }
            ],
            bajos.map((p) => {
                const disp = libres(p.id);
                const row = [p.codigo, p.nombre, p.grupo, String(disp), String(p.minimo), String(Math.max(1, p.minimo - disp + 1))];
                row._alerta = disp === 0;
                return row;
            }),
            [
                ['Por reponer', String(bajos.length)],
                ['Agotados (0 ud.)', String(bajos.filter((p) => libres(p.id) === 0).length)]
            ]
        );
        nombreArchivo = 'Reporte-Stock-Bajo-' + fechaLocal() + '.pdf';
    } else if (tipo === 'reporteLotes') {
        const dias = diasAlertaVencimiento();
        const limite = new Date(fechaLocal() + 'T00:00:00Z');
        limite.setUTCDate(limite.getUTCDate() + dias);
        const hasta = limite.toISOString().slice(0, 10);
        const criticos = (datos.lotes || []).filter(l=>loteEnAlerta(l,hasta));
        paginas = paginasReporte(
            'Reporte de vencimientos y lotes críticos',
            `Lotes con existencias no vigentes o por vencer en los próximos ${dias} días (${criticos.length} lotes)`,
            [
                { titulo: 'Producto', x: 44, max: 28 },
                { titulo: 'Lote', x: 204, max: 15 },
                { titulo: 'Presentación', x: 288, max: 14 },
                { titulo: 'Vencimiento', x: 374, max: 12 },
                { titulo: 'Estado', x: 442, max: 12, alerta: true },
                { titulo: 'Saldo', x: 548, max: 14, der: true, negrita: true }
            ],
            criticos.map((l) => {
                const saldo = l.base ? `${l.cantidad} ud.` : `${l.cantidad} cj / ${l.abiertas} ud.`;
                const row = [l.nombre, l.lote, l.formato, fechaCorta(l.vence), l.vigente ? 'Por vencer' : 'No vigente', saldo];
                row._alerta = !l.vigente;
                return row;
            }),
            [
                ['Lotes críticos', String(criticos.length)],
                ['No vigentes', String(criticos.filter((l) => !l.vigente).length)]
            ]
        );
        nombreArchivo = 'Reporte-Vencimientos-' + fechaLocal() + '.pdf';
    } else {
        return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(pdfDocumento(paginas, 595.28, 'Helvetica'));
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// Exportación a CSV compatible con Microsoft Excel (UTF-8 con BOM y separador ';').
function descargarCsv(nombreArchivo, encabezados, filas) {
    const celda = (v) => {
        const s = String(v ?? '').replace(/\r?\n/g, ' ');
        return /[;"\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
    };
    const lineas = [encabezados.map(celda).join(';'), ...filas.map((f) => f.map(celda).join(';'))];
    const blob = new Blob(['\uFEFF' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

function exportarCsv(tipo) {
    const hoy = fechaLocal();
    if (tipo === 'csvVentas') {
        const ventas = ventasParaReporte();
        if (!ventas) return;
        descargarCsv(
            `Ventas-NorthMedical-${hoy}.csv`,
            ['Fecha', 'Código', 'Comprobante', 'Cliente', 'Medio de pago', 'Canal', 'Documento origen', 'Tasa IGV (%)', 'Valor sin IGV (S/)', 'IGV (S/)', 'Total (S/)'],
            ventas.map((v) => {
                const total = centimos(v.total);
                const base = baseVenta(v);
                return [
                    v.fecha,
                    v.codigo,
                    v.serie && v.numero ? v.serie + '-' + v.numero : v.comprobante || '—',
                    v.cliente,
                    nombreMedio[v.medio] || v.medio || '—',
                    v.canalPago === 'WEB' ? 'En línea' : 'Tienda',
                    v.origen || 'Mostrador',
                    igvPct(v),
                    (base / 100).toFixed(2),
                    ((total - base) / 100).toFixed(2),
                    (total / 100).toFixed(2)
                ];
            })
        );
        return;
    }
    if (tipo === 'csvInventario') {
        const lista = pagina === 'Inventario' ? productosFiltrados() : productos();
        descargarCsv(
            `Inventario-NorthMedical-${hoy}.csv`,
            ['Código', 'Producto', 'Categoría', 'Marca', 'Precio unidad (S/)', 'Unidades libres', 'Cajas libres', 'Total equivalente (ud.)', 'Stock mínimo', 'Estado'],
            lista.map((p) => {
                const f = formatos(p.id);
                const base = f.find((t) => t.base);
                const cajas = f.filter((t) => !t.base).map((c) => `${c.stock} × ${c.factor}`).join(' | ') || '—';
                const totalUd = libres(p.id);
                const est = !p.activo ? 'Inactivo' : totalUd === 0 ? 'Agotado' : enStock(p) ? 'Disponible' : 'Stock bajo';
                return [p.codigo, p.nombre, p.grupo, p.fabricante || '—', base ? Number(base.precio).toFixed(2) : '0.00', base?.stock || 0, cajas, totalUd, p.minimo, est];
            })
        );
        return;
    }
    if (tipo === 'csvLotes') {
        const dias = diasAlertaVencimiento();
        const limite = new Date(hoy + 'T00:00:00Z');
        limite.setUTCDate(limite.getUTCDate() + dias);
        const hasta = limite.toISOString().slice(0, 10);
        const lista = pagina === 'Lotes' ? lotesFiltrados() : (datos.lotes || []);
        descargarCsv(
            `Lotes-NorthMedical-${hoy}.csv`,
            ['Producto', 'Lote', 'Proveedor', 'Presentación', 'Factor', 'Vencimiento', 'En almacén', 'Reservadas', 'Libres', 'Sueltas libres', 'Estado'],
            lista.map((l) => {
                const est = !l.vigente ? 'No vigente' : l.vence && l.vence <= hasta && (l.cantidad > 0 || l.abiertas > 0) ? 'Vence pronto' : 'Vigente';
                return [
                    l.nombre,
                    l.lote,
                    l.proveedor || '—',
                    l.formato,
                    l.factor,
                    l.vence || 'Sin vencimiento',
                    l.cantidad,
                    l.reservas,
                    l.vigente ? Math.max(0, l.cantidad - l.reservas) : 0,
                    l.base ? 0 : l.vigente ? Math.max(0, l.abiertas - l.apartadas) : 0,
                    est
                ];
            })
        );
        return;
    }
    if (tipo === 'csvKardex' && kardexActual) {
        const { producto, movimientos } = kardexActual;
        descargarCsv(
            `Kardex-${producto.codigo}-${hoy}.csv`,
            ['Fecha', 'Operación', 'Documento', 'Referencia', 'Presentación', 'Lote', 'Cantidad', 'Saldo anterior', 'Saldo posterior', 'Responsable', 'Observación'],
            movimientos.map((m) => [
                m.fecha,
                etiquetaKardex(m),
                m.codigo,
                m.referencia || '—',
                m.presentacion + (m.sueltas ? ' (sueltas)' : ''),
                m.lote || '—',
                m.cantidad,
                m.saldoAntes ?? '—',
                m.saldoDespues ?? '—',
                m.usuario,
                m.nota || ''
            ])
        );
    }
}
