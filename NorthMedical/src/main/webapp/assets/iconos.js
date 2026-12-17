'use strict';
const trazos = {
    escudo: 'M12 2 3.5 5.5V11c0 5 3.5 8.5 8.5 11 5-2.5 8.5-6 8.5-11V5.5L12 2Z M8.5 11.5l2.5 2.5 4.5-5',
    contacto: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M3 6l9 7 9-7',
    tarjeta: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM2 10h20M6 15h4',
    Resumen: 'M3 3h7v10H3z M14 3h7v6h-7z M14 13h7v8h-7z M3 17h7v4H3z',
    imprimir: 'M6 8V3h12v5 M6 17H3V8h18v9h-3 M6 14h12v7H6z M17 11h1',
    Proveedores:
        'M2 5h12v12H8 M4 17H2V5 M14 9h4l4 5v3h-2 M14 17h2 M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    Clientes: 'M3 5h18v14H3z M12 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M6 16c1-4 7-4 8 0 M16 10h2 M16 14h2',
    Actividad: 'M3 4h18v16H3z M6 13h3l2-6 3 10 2-5h2',
    Ajustes:
        'M3 7h4m4 0h10 M3 17h10m4 0h4 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    'Punto de venta': 'M4 3h16v12H4z M12 15v3 M8 18h8 M3 21h18 M7 6h4 M7 9h2',
    'Nueva cotización': 'M5 3h9l5 5v13H5z M14 3v6h5 M9 15h6 M12 12v6',
    Inventario: 'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5',
    Lotes: 'M3 5h18v4H3zM5 9v12h14V9 M10 13h4',
    Catálogo: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    Cotizaciones: 'M5 2h10l4 4v16H5z M14 2v5h5 M9 11h6M9 15h6',
    Pedidos: 'M5 7h14l2 14H3z M9 9V6a3 3 0 0 1 6 0v3 M9 14l2 2 4-4',
    Ventas: 'M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2z M9 9h6M9 13h4',
    Caja: 'M3 7h18v13H3z M3 7V5l15-3v5 M21 11h-6v5h6 M17.5 13.5h.1',
    Usuarios:
        'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M8.5 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M16 4a3.5 3.5 0 0 1 0 7M18 14q4 1 4 6',
    salir: 'M10 4H4v16h6 M9 12h12 M16 7l5 5-5 5',
    agregar: 'M4 12h16 M12 4v16',
    buscar: 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15M16 16l5 5',
    editar: 'M4 15L16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1z M14 5l5 5',
    masOpciones: 'M5 12h.1M12 12h.1M19 12h.1',
    actualizar: 'M3 10a9 9 0 0 1 16-4l2 2 M21 3v5h-5 M21 14a9 9 0 0 1-16 4l-2-2 M3 21v-5h5',
    bajo: 'M10.3 4a2 2 0 0 1 3.4 0l8.1 14a2 2 0 0 1-1.7 3H3.9a2 2 0 0 1-1.7-3z M12 9v5 M12 17h.01',
    check: 'M5 12l4 4L19 6',
    carrito: 'M2 4h3l3 12h11l3-9H6 M9 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0 M20 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
    cerrar: 'M6 6l12 12 M6 18L18 6',
    siguiente: 'M9 6l6 6-6 6',
    anterior: 'M15 6l-6 6 6 6',
    menu: 'M3 6h18M3 12h18M3 18h18',
    flecha: 'M4 12h16m-6-6 6 6-6 6',
    ojo: 'M2 12Q12-4 22 12Q12 28 2 12 M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6',
    ocultar: 'M3 3l18 18M6 6q-2 1-4 6 6 10 15 6M10 5q7-1 12 7l-2 3',
    filtro: 'M3 6h5m4 0h9M3 18h10m4 0h4M10 4a2 2 0 1 0 0 4 2 2 0 1 0 0-4M15 16a2 2 0 1 0 0 4 2 2 0 1 0 0-4',
    candado: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3 M12 14v3',
    punto: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13zM12 6a3 3 0 1 0 0 6 3 3 0 1 0 0-6',
    bajar: 'M6 9l6 6 6-6',
    usuario: 'M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8M4 21a8 7 0 0 1 16 0',
    kardex: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2 M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z M9 12h6 M9 16h4',
    descargar: 'M12 3v12 M7 10l5 5 5-5 M4 19h16'
};
function icono(nombre, tam = 19) {
    const d = trazos[nombre === 'Mis cotizaciones' ? 'Cotizaciones' : nombre];
    return d
        ? `<svg class="icono" aria-hidden="true" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${nombre === 'masOpciones' ? 3.8 : 1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
        : '';
}
const dibujos = {
    guantes: 'Guantes',
    mascarilla: 'Mascarilla',
    gorro: 'Gorro',
    gasa: 'Gasa',
    cinta: 'Cinta microporosa',
    venda: 'Venda',
    estetoscopio: 'Estetoscopio',
    tensiometro: 'Tensiómetro',
    termometro: 'Termómetro',
    oximetro: 'Oxímetro',
    frasco: 'Frasco',
    tubo: 'Tubo',
    bajalenguas: 'Bajalenguas de madera',
    metrica: 'Cinta métrica retráctil',
    camilla: 'Papel para camilla',
    rinonera: 'Riñonera de acero inoxidable',
    gel: 'Alcohol en gel de 500 ml',
    jabon: 'Jabón líquido de 1 litro',
    toallas: 'Toallas de papel interfoliadas',
    panos: 'Paños de limpieza multiuso',
    baston: 'Bastón regulable de aluminio',
    andador: 'Andador plegable',
    silla: 'Silla de ruedas plegable',
    muleta: 'Muleta de antebrazo',
    banda: 'Banda elástica de resistencia',
    pelota: 'Pelota de ejercicio para mano',
    compresa: 'Compresa de gel reutilizable',
    mancuerna: 'Mancuerna de 1 kg',
    pastillero: 'Pastillero semanal',
    bolsa: 'Bolsa de agua caliente',
    balanza: 'Balanza digital de vidrio',
    cepillo: 'Cepillo dental suave',
    aposito: 'Apósito adhesivo estéril',
    lentes: 'Lentes de protección',
    gradilla: 'Gradilla para 12 tubos',
    vaso: 'Vaso de precipitados de 250 ml'
};
const imagenProd = (p, clase = 'miniatura') => {
    const ruta = /^assets\/productos\/[a-z0-9-]+\.svg$/.test(p?.imagen)
        ? p.imagen
        : 'assets/productos/producto.svg';
    return `<span class="${clase}" data-tipo="${esc(p?.grupo)}"><img src="${ruta}" alt=""></span>`;
};

