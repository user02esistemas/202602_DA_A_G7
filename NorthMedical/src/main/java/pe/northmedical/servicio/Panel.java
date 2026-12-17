package pe.northmedical.servicio;

import jakarta.persistence.EntityManager;

import pe.northmedical.datos.Consultas;

import java.math.BigDecimal;
import java.util.*;

final class Panel extends Consultas {
    Panel(EntityManager s) {
        super(s);
    }

    void completar(Map<String, Object> d, int uid, String rol, String filtro) {
        boolean admin = rol.equals("ADMINISTRADOR"),
                cliente = rol.equals("CLIENTE"),
                almacen = rol.equals("ALMACENERO");
        if (admin) d.put("series", new Numeracion(em).consultar());
        d.put("pagoWeb", Comercio.pagosWebActivos());
        if (cliente || rol.equals("CAJERO"))
            d.put(
                    "mediosTienda",
                    lista(
                                    """
            SELECT nombre FROM metodo_pago
            WHERE activo=1 AND CASE WHEN ?=1 AND nombre<>'EFECTIVO' THEN habilitado_web ELSE habilitado_pos END=1 AND nombre IN ('TARJETA','YAPE_PLIN','EFECTIVO')
            ORDER BY CASE nombre WHEN 'EFECTIVO' THEN 1 WHEN 'TARJETA' THEN 2 ELSE 3 END
            """, cliente ? 1 : 0)
                            .stream()
                            .map(m -> m.get("nombre"))
                            .toList());
        // Datos públicos del encabezado para la impresión en todos los perfiles.
        d.put(
                "negocio",
                lista(
                        "SELECT razon_social nombre,ruc,direccion_recojo direccion,correo,telefono,porcentaje_igv igv,dias_alerta_vencimiento diasAlerta FROM configuracion_sistema"));
        if (cliente) {
            var perfil =
                    fila(
                            """
                SELECT u.username usuario,c.tipo_cliente tipoCliente,
                p.tipo_persona tipoPersona,p.nombres,p.apellidos,p.razon_social razonSocial,
                COALESCE(p.razon_social,CONCAT_WS(' ',p.nombres,p.apellidos)) nombre,
                p.tipo_documento tipoDocumento,p.numero_documento documento,
                p.correo,p.telefono,p.direccion,CONVERT(varchar(10),u.fecha_registro,103) registro
                FROM persona p JOIN usuario u ON u.id_persona=p.id_persona
                JOIN cliente c ON c.id_persona=p.id_persona
                WHERE p.id_persona=? AND c.activo=1 AND p.activo=1 AND u.activo=1
                """,
                            uid);

            perfil.put("versionFicha", Gestion.versionFicha(perfil,false));
            d.put("perfil", perfil);
            d.put("nombre", perfil.get("nombre"));
        }
        var presentaciones =
                lista(
                        """
            SELECT b.id_presentacion id,b.id_producto producto,b.nombre,b.factor_unidades factor,b.es_base base,
            MAX(CASE WHEN p.visible_web=1 AND p.activo=1 AND c.activo=1 AND COALESCE(m.activo,1)=1
                AND b.precio_venta>0 THEN 1 ELSE 0 END) cotizable,
            b.precio_venta precio,COALESCE(SUM(CASE WHEN f.vence>=CONVERT(date,GETDATE()) OR
            (f.vence IS NULL AND p.controla_vencimiento=0) THEN f.saldo ELSE 0 END),0) stock
            FROM producto_presentacion b JOIN producto p ON b.id_producto=p.id_producto
            JOIN categoria c ON c.id_categoria=p.id_categoria LEFT JOIN marca m ON m.id_marca=p.id_marca
            LEFT JOIN (
            """
                                + Inventario.fuentes(false)
                                + """
            ) f ON f.presentacion=b.id_presentacion WHERE b.activo=1
            """
                                + filtro
                                + """
             GROUP BY b.id_presentacion,b.id_producto,b.nombre,b.factor_unidades,b.es_base,b.precio_venta
             ORDER BY b.id_producto,b.es_base DESC,b.factor_unidades
            """);
        for (var pres : presentaciones) pres.put("cotizable", bool(pres.get("cotizable")));
        d.put("presentaciones", presentaciones);
        if (admin || almacen) {
            d.put(
                    "proveedores",
                    lista(
                            admin
                                    ? """
                SELECT p.id_persona id,p.tipo_persona tipoPersona,p.nombres,p.apellidos,p.razon_social razonSocial,
                COALESCE(p.razon_social,CONCAT_WS(' ',p.nombres,p.apellidos)) nombre,p.numero_documento ruc,v.nombre_contacto contacto,
                p.telefono,p.correo,p.direccion,v.activo FROM proveedor v JOIN persona p ON v.id_persona=p.id_persona
                ORDER BY nombre
                """
                                    : """
                SELECT p.id_persona id,COALESCE(p.razon_social,CONCAT_WS(' ',p.nombres,p.apellidos)) nombre
                FROM proveedor v JOIN persona p ON v.id_persona=p.id_persona
                WHERE v.activo=1 ORDER BY nombre
                """));
            d.put(
                    "lotes",
                    lista(
                            """
                SELECT l.id_producto_lote id,p.nombre,l.numero_lote lote,CONVERT(varchar(10),l.fecha_vencimiento,23) vence,
                l.cantidad_grupos cantidad,l.cantidad_reservada reservas,b.nombre formato,b.es_base base,b.factor_unidades factor,
                COALESCE(k.cantidad_disponible,0) abiertas,COALESCE(k.cantidad_reservada,0) apartadas,
                CASE WHEN l.fecha_vencimiento>=CONVERT(date,GETDATE()) OR (l.fecha_vencimiento IS NULL AND p.controla_vencimiento=0)
                THEN 1 ELSE 0 END vigente,
                (SELECT TOP 1 COALESCE(prov.razon_social,CONCAT_WS(' ',prov.nombres,prov.apellidos))
                    FROM movimiento_producto x JOIN movimiento m ON x.id_movimiento=m.id_movimiento
                    JOIN operacion o ON o.id_operacion=m.id_operacion JOIN persona prov ON prov.id_persona=m.id_persona
                    WHERE x.id_producto_lote=l.id_producto_lote AND o.codigo='RECEPCION'
                    ORDER BY m.id_movimiento) proveedor,
                (SELECT TOP 1 m.observaciones
                    FROM movimiento_producto x JOIN movimiento m ON x.id_movimiento=m.id_movimiento
                    JOIN operacion o ON o.id_operacion=m.id_operacion
                    WHERE (x.id_producto_lote=l.id_producto_lote OR x.id_producto_kardex=k.id_producto_kardex)
                      AND o.codigo IN ('AJUSTE_SALIDA','MERMA')
                    ORDER BY m.id_movimiento DESC) motivo,
                CASE WHEN %s THEN 1 ELSE 0 END editable,
                CASE WHEN (l.cantidad_grupos>l.cantidad_reservada OR COALESCE(k.cantidad_disponible,0)>COALESCE(k.cantidad_reservada,0))
                THEN 1 ELSE 0 END mermable
                FROM producto_lote l JOIN producto p ON l.id_producto=p.id_producto
                JOIN producto_presentacion b ON b.id_presentacion=l.id_presentacion
                LEFT JOIN producto_kardex k ON k.id_producto_lote=l.id_producto_lote
                ORDER BY l.fecha_vencimiento,p.nombre
                """
                                    .formatted(Inventario.LOTE_SIN_USO)));
            d.put(
                    "aperturas",
                    lista(
                            """
                SELECT CONVERT(varchar(16),v.fecha,120) fecha,u.username usuario,p.nombre,l.numero_lote lote,
                r.grupos_abiertos cajas,r.unidades_generadas unidades FROM producto_referencia r
                JOIN movimiento v ON v.id_movimiento=r.id_movimiento JOIN usuario u ON u.id_persona=v.id_usuario
                JOIN producto_lote l ON l.id_producto_lote=r.id_producto_lote JOIN producto p ON p.id_producto=l.id_producto
                ORDER BY v.id_movimiento DESC
                """));
        }
        if (admin || rol.equals("ASESOR_COMERCIAL"))
            d.put(
                    "limite",
                    fila("SELECT descuento_maximo_pct limite FROM rol WHERE nombre=?", rol)
                            .get("limite"));
        String tipos =
                switch (rol) {
                    case "ALMACENERO" -> "('PEDIDO')";
                    case "CAJERO" -> "('PEDIDO','VENTA')";
                    case "ASESOR_COMERCIAL" -> "('COTIZACION')";
                    default -> "('COTIZACION','PEDIDO','VENTA')";
                };
        String acceso = " WHERE o.codigo IN " + tipos + (cliente ? " AND v.id_persona=?" : "");
        Object[] args = cliente ? new Object[] {uid} : new Object[] {};
        var docs =
                lista(
                        """
            SELECT v.id_movimiento id,o.codigo tipo,v.codigo_documento codigo,v.canal canal,
            CASE WHEN o.codigo='PEDIDO' AND v.id_persona IS NOT NULL THEN 1 ELSE 0 END requierePase,
            """
                                + (cliente ? "CASE WHEN o.codigo='PEDIDO' AND v.estado IN ('PREPARADO','PAGADO') THEN v.codigo_retiro END codigoRetiro, " : "")
                                + (rol.equals("CAJERO") ? """
            CASE WHEN o.codigo='PEDIDO' AND v.estado IN ('PENDIENTE','PREPARADO') THEN p.tipo_documento END tipoCuenta,
            CASE WHEN o.codigo='PEDIDO' AND v.estado IN ('PENDIENTE','PREPARADO') THEN RIGHT(p.numero_documento,4) END finalCuenta,
            """ : "")
                                + (cliente || admin || rol.equals("CAJERO") ? """
            CASE WHEN o.codigo='PEDIDO' AND v.canal IN ('COMERCIAL','WEB') AND v.estado IN ('PENDIENTE','PREPARADO')
                AND JSON_VALUE(CASE WHEN ISJSON(v.observaciones)=1 THEN v.observaciones END,'$.receptor') IS NOT NULL
                THEN v.observaciones END datosPos,
            """ : "")
                                + """
            v.porcentaje_igv igv,
            CASE WHEN o.codigo='COTIZACION' THEN v.observaciones END notaSolicitud,
            JSON_VALUE(CASE WHEN o.codigo='VENTA' AND ISJSON(v.observaciones)=1 THEN v.observaciones END,'$.tipo') tipoReceptor,
            JSON_VALUE(CASE WHEN o.codigo='VENTA' AND ISJSON(v.observaciones)=1 THEN v.observaciones END,'$.numero') numeroReceptor,
            CASE WHEN
            """
                                + Comercio.RECOTIZABLE
                                + """
            THEN 1 ELSE 0 END recotizable,
            CASE WHEN o.codigo='PEDIDO' AND v.estado IN ('PENDIENTE','PREPARADO','PAGADO_POR_PREPARAR','PAGADO') AND EXISTS (
                SELECT 1 FROM movimiento_producto mp
                LEFT JOIN producto_kardex pk ON pk.id_producto_kardex=mp.id_producto_kardex
                JOIN producto_lote pl ON pl.id_producto_lote=COALESCE(mp.id_producto_lote,pk.id_producto_lote)
                JOIN producto pr ON pr.id_producto=mp.id_producto
                WHERE mp.id_movimiento=v.id_movimiento
                  AND (pl.fecha_vencimiento<CONVERT(date,GETDATE()) OR (pl.fecha_vencimiento IS NULL AND pr.controla_vencimiento=1))
            ) THEN 1 ELSE 0 END loteVencido,
            CASE WHEN v.estado='OFERTADA' AND v.fecha_vencimiento<=SYSDATETIME() THEN 'VENCIDA' ELSE v.estado END estado,
            v.total,v.tipo_comprobante comprobante,v.serie,v.numero_comprobante numero,
            v.descuento_productos descuento,CONVERT(varchar(19),v.fecha,120) fecha,
            CONVERT(varchar(16),v.fecha_vencimiento,120) vence,
            COALESCE(JSON_VALUE(CASE WHEN o.codigo='VENTA' AND ISJSON(v.observaciones)=1 THEN v.observaciones END,'$.receptor'),
                CASE WHEN v.id_persona IS NOT NULL THEN COALESCE(p.razon_social,CONCAT_WS(' ',p.nombres,p.apellidos))
                     WHEN o.codigo='PEDIDO' AND v.canal='COMERCIAL' THEN
                        COALESCE(
                            NULLIF(JSON_VALUE(CASE WHEN ISJSON(v.observaciones)=1 THEN v.observaciones END,'$.receptor'),''),
                            (SELECT TOP 1 JSON_VALUE(CASE WHEN ISJSON(venta.observaciones)=1 THEN venta.observaciones END,'$.receptor')
                             FROM movimiento_referencia enlace JOIN movimiento venta ON venta.id_movimiento=enlace.id_movimiento
                             WHERE enlace.id_movimiento_referencia=v.id_movimiento AND enlace.tipo_relacion='VENTA_PEDIDO'
                             ORDER BY venta.id_movimiento DESC),
                            'Público general')
                     ELSE 'Cliente sin cuenta' END) cliente,
            COALESCE(p.razon_social,u.username) cuenta,
            (SELECT TOP 1 origen.codigo_documento
                FROM movimiento_referencia r JOIN movimiento origen ON origen.id_movimiento=r.id_movimiento_referencia
                WHERE r.id_movimiento=v.id_movimiento AND r.tipo_relacion IN ('PEDIDO_COTIZACION','VENTA_PEDIDO','RECOTIZACION')
                ORDER BY r.fecha_vinculo DESC,r.id_movimiento_referencia DESC) origen,
            COALESCE(NULLIF(resp.razon_social,''),NULLIF(CONCAT_WS(' ',resp.nombres,resp.apellidos),''),autor.username) autor
            FROM movimiento v JOIN operacion o ON v.id_operacion=o.id_operacion
            JOIN usuario autor ON autor.id_persona=v.id_usuario JOIN persona resp ON resp.id_persona=autor.id_persona
            LEFT JOIN persona p ON v.id_persona=p.id_persona LEFT JOIN usuario u ON u.id_persona=p.id_persona
            """
                                + acceso
                                + " ORDER BY v.id_movimiento DESC",
                        args);
        var pagos =
                lista(
                        """
            SELECT pago.id_movimiento_referencia id,pagoWeb.estado estadoPago,pagoWeb.observaciones obsPago,
            pagoWeb.canal canalPago,mp.nombre nombreMetodo,d.pasarela,d.monto_recibido recibido,d.vuelto
            FROM movimiento v JOIN operacion o ON v.id_operacion=o.id_operacion
            JOIN movimiento_referencia pago ON pago.id_movimiento_referencia=v.id_movimiento
                AND pago.tipo_relacion IN ('PAGO_VENTA','PAGO_PEDIDO')
            JOIN movimiento pagoWeb ON pagoWeb.id_movimiento=pago.id_movimiento
            LEFT JOIN movimiento_dinero d ON d.id_movimiento=pago.id_movimiento AND d.estado='CONFIRMADO'
            LEFT JOIN metodo_pago mp ON mp.id_metodo_pago=d.id_metodo_pago
            """
                                + acceso
                                + " ORDER BY pago.fecha_vinculo DESC,pago.id_movimiento DESC,d.id_movimiento_dinero DESC",
                        args);
        var pagoPorDoc = new HashMap<Object, Map<String, Object>>();
        for (var pg : pagos) pagoPorDoc.putIfAbsent(pg.get("id"), pg);
        var detalles =
                lista(
                        """
            SELECT v.id_movimiento id,x.nro_linea n,a.nombre,b.nombre formato,x.id_presentacion pres,
            x.cantidad,x.precio_unitario precio,x.descuento_unitario descuento,l.numero_lote lote,
            CONVERT(varchar(10),l.fecha_vencimiento,23) vence
            FROM movimiento v JOIN operacion o ON v.id_operacion=o.id_operacion
            JOIN movimiento_producto x ON x.id_movimiento=v.id_movimiento JOIN producto a ON a.id_producto=x.id_producto
            JOIN producto_presentacion b ON b.id_presentacion=x.id_presentacion
            LEFT JOIN producto_kardex k ON k.id_producto_kardex=x.id_producto_kardex
            LEFT JOIN producto_lote l ON l.id_producto_lote=COALESCE(x.id_producto_lote,k.id_producto_lote)
            """
                                + acceso
                                + " ORDER BY x.nro_linea",
                        args);
        // Cada cobro genera una venta y un pago enlazados. Mostrar solo el pago
        // en la cronología del pedido, incluso si otros eventos coinciden en el tiempo.
        var eventos =
                cliente
                        ? List.<Map<String, Object>>of()
                        : lista(
                                """
            SELECT v.id_movimiento id,CASE r.tipo_relacion
                WHEN 'PROPUESTA' THEN 'OFERTA' WHEN 'RECOTIZACION' THEN 'RECOTIZACION' ELSE op.codigo END tipo,
                e.estado,COALESCE(NULLIF(p.razon_social,''),NULLIF(CONCAT_WS(' ',p.nombres,p.apellidos),''),u.username) usuario,
                CONVERT(varchar(19),e.fecha,120) fecha,e.id_movimiento orden
            FROM movimiento v JOIN operacion o ON v.id_operacion=o.id_operacion
            JOIN movimiento_referencia r ON r.id_movimiento_referencia=v.id_movimiento
            JOIN movimiento e ON e.id_movimiento=r.id_movimiento JOIN operacion op ON op.id_operacion=e.id_operacion
            JOIN usuario u ON u.id_persona=e.id_usuario JOIN persona p ON p.id_persona=u.id_persona
            """
                                        + acceso
                                        + """
             AND o.codigo IN ('PEDIDO','COTIZACION')
             AND NOT (r.tipo_relacion='VENTA_PEDIDO' AND EXISTS (
                 SELECT 1 FROM movimiento_referencia pv JOIN movimiento_referencia pp
                 ON pp.id_movimiento=pv.id_movimiento AND pp.tipo_relacion='PAGO_PEDIDO'
                 WHERE pv.tipo_relacion='PAGO_VENTA' AND pv.id_movimiento_referencia=e.id_movimiento
                   AND pp.id_movimiento_referencia=v.id_movimiento
             ))
            UNION ALL
            SELECT v.id_movimiento, CASE WHEN a.accion='rechazar' THEN 'RECHAZO' ELSE 'CANCELACION' END,
                v.estado,COALESCE(NULLIF(p.razon_social,''),NULLIF(CONCAT_WS(' ',p.nombres,p.apellidos),''),u.username),
                CONVERT(varchar(19),a.fecha_evento,120),2147483647
            FROM auditoria_evento a JOIN movimiento v ON v.id_movimiento=a.id_entidad
            JOIN operacion o ON o.id_operacion=v.id_operacion
            LEFT JOIN usuario u ON u.id_persona=a.id_usuario LEFT JOIN persona p ON p.id_persona=u.id_persona
            """
                                        + acceso
                                        + """
             AND a.modulo='Portal' AND a.accion IN ('cancelar','rechazar')
             AND v.estado IN ('CANCELADO','CANCELADA','RECHAZADA')
            ORDER BY fecha,orden
            """,
                                args);


        var porDoc =
                detalles.stream().collect(java.util.stream.Collectors.groupingBy(x -> x.get("id")));
        var historial =
                eventos.stream().collect(java.util.stream.Collectors.groupingBy(x -> x.get("id")));
        for (var doc : docs) {
            doc.put("requierePase", bool(doc.get("requierePase")));
            doc.put("recotizable", bool(doc.get("recotizable")));
            doc.put("loteVencido", bool(doc.get("loteVencido")));
            if (bool(doc.get("loteVencido"))) doc.remove("codigoRetiro");
            if (doc.remove("datosPos") instanceof String json) {
                var r = Numeracion.Receptor.leer(json);
                doc.put("comprobantePedido",r.comprobante().name());
                doc.put("nombrePos",r.receptor().isBlank() ? "Público general" : r.receptor());
                doc.put("tipoPos",r.tipo());
                doc.put("finalPos",r.numero().substring(Math.max(0,r.numero().length()-4)));
            }
            if (doc.get("numeroReceptor") instanceof String n && !n.isBlank()
                    && !"RUC".equals(doc.get("tipoReceptor")))
                doc.put("numeroReceptor","****"+n.substring(Math.max(0,n.length()-4)));
            var pg = pagoPorDoc.get(doc.get("id"));
            boolean pagoWebLocal = pg != null && "WEB".equals(pg.get("canalPago"))
                    && ("REGISTRADA".equals(pg.get("estadoPago")) || "DEMO".equals(pg.get("estadoPago")));
            String medio = null;
            if (pagoWebLocal) {
                // Los pagos anteriores conservan el prefijo en sus observaciones.
                String registrado = Objects.toString(pg.get("obsPago"), "");
                if (registrado.startsWith("DEMO_")) registrado = registrado.substring(5);
                if (Set.of("YAPE", "PLIN", "TARJETA").contains(registrado)) medio = registrado;
            } else if (pg != null) {
                Object mNombre = pg.get("nombreMetodo"), pasarela = pg.get("pasarela");
                if ("YAPE_PLIN".equals(mNombre) && ("YAPE".equals(pasarela) || "PLIN".equals(pasarela)))
                    medio = (String) pasarela;
                else medio = (String) mNombre;
            }
            doc.put("medio", medio);
            doc.put("pagoWebLocal", pagoWebLocal);
            doc.put("recibido", pg != null ? pg.get("recibido") : null);
            doc.put("canalPago", pg != null ? pg.get("canalPago") : null);
            doc.put("vuelto", pg != null ? pg.get("vuelto") : null);
            Object nota = doc.remove("notaSolicitud");
            if (nota instanceof String texto && texto.startsWith(Comercio.NOTA_SOLICITUD))
                doc.put("descripcion", texto.substring(Comercio.NOTA_SOLICITUD.length()));
            var lineas = porDoc.getOrDefault(doc.get("id"), List.of());
            if (cliente
                    && doc.get("tipo").equals("COTIZACION")
                    && !Set.of("OFERTADA", "VENCIDA", "ACEPTADA", "RECHAZADA")
                            .contains(doc.get("estado"))) {
                doc.put(
                        "estado",
                        doc.get("estado").equals("CANCELADA") ? "CANCELADA" : "PENDIENTE");
                doc.put(
                        "total",
                        ((BigDecimal) doc.get("total")).add((BigDecimal) doc.get("descuento")));
                doc.put("descuento", 0);
                for (var linea : lineas) linea.put("descuento", 0);
            }
            if (cliente) {
                doc.remove("autor");
                doc.remove("cuenta");
                for (var linea : lineas) {
                    linea.remove("lote");
                    linea.remove("vence");
                }
            }
            doc.put("lineas", lineas);
            doc.put("historial", historial.getOrDefault(doc.get("id"), List.of()));
        }
        d.put("movimientos", docs);
    }
}
