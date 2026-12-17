package pe.northmedical.servicio;

import jakarta.persistence.EntityManager;

import pe.northmedical.datos.Consultas;

import java.math.BigDecimal;
import java.util.*;

final class Inventario extends Consultas {
    Inventario(EntityManager s) {
        super(s);
    }

    static String fuentes(boolean bloquear) {
        String bloqueo = bloquear ? " WITH (UPDLOCK,HOLDLOCK)" : "";
        return """
            SELECT l.id_producto producto,l.id_presentacion presentacion,l.id_producto_lote lote,
                CAST(NULL AS int) kardex,l.fecha_vencimiento vence,l.cantidad_grupos-l.cantidad_reservada saldo
            FROM producto_lote l %s
            UNION ALL
            SELECT k.id_producto,b.id_presentacion,l.id_producto_lote,k.id_producto_kardex,l.fecha_vencimiento,
                k.cantidad_disponible-k.cantidad_reservada
            FROM producto_kardex k %s JOIN producto_lote l ON k.id_producto_lote=l.id_producto_lote
            JOIN producto_presentacion b ON b.id_producto=k.id_producto AND b.es_base=1
            """
                .formatted(bloqueo, bloqueo);
    }

    void abrir(int mov, int lote, int cajas) {
        var l =
                fila(
                        """
            SELECT l.id_producto producto,l.id_presentacion presentacion,b.factor_unidades factor,
                l.cantidad_grupos saldoLote,l.cantidad_grupos-l.cantidad_reservada libres,u.id_presentacion unidad
            FROM producto_lote l WITH (UPDLOCK,HOLDLOCK)
            JOIN producto_presentacion b ON b.id_presentacion=l.id_presentacion
            JOIN producto_presentacion u ON u.id_producto=l.id_producto AND u.es_base=1 AND u.activo=1
            JOIN producto p ON p.id_producto=l.id_producto
            WHERE l.id_producto_lote=? AND b.es_base=0 AND b.factor_unidades>1 AND b.activo=1 AND p.activo=1
            AND (l.fecha_vencimiento>=CONVERT(date,GETDATE()) OR (l.fecha_vencimiento IS NULL AND p.controla_vencimiento=0))
            """,
                        lote);
        if (cajas < 1 || cajas > ((Number) l.get("libres")).intValue())
            throw new IllegalArgumentException("Solo puedes abrir cajas selladas sin reserva.");
        BigDecimal saldoLoteAntes = (BigDecimal) l.get("saldoLote");
        BigDecimal saldoLoteDespues = saldoLoteAntes.subtract(BigDecimal.valueOf(cajas));
        long unidades = ((BigDecimal) l.get("factor")).longValueExact() * cajas;
        ejecutar(
                "UPDATE producto_lote SET cantidad_grupos=cantidad_grupos-?,fecha_actualizacion=SYSDATETIME() WHERE id_producto_lote=?",
                cajas,
                lote);
        var existentes =
                lista(
                        "SELECT id_producto_kardex id,cantidad_disponible saldo FROM producto_kardex WITH (UPDLOCK,HOLDLOCK) WHERE id_producto_lote=?",
                        lote);
        int kardex;
        BigDecimal saldoKardexAntes;
        if (existentes.isEmpty()) {
            kardex =
                    insertar(
                            "INSERT INTO producto_kardex(id_producto,id_producto_lote) VALUES (?,?)",
                            l.get("producto"),
                            lote);
            saldoKardexAntes = BigDecimal.ZERO;
        } else {
            kardex = num(existentes.get(0).get("id"));
            saldoKardexAntes = (BigDecimal) existentes.get(0).get("saldo");
        }
        BigDecimal saldoKardexDespues = saldoKardexAntes.add(BigDecimal.valueOf(unidades));
        ejecutar(
                "UPDATE producto_kardex SET cantidad_disponible=cantidad_disponible+?,fecha_actualizacion=SYSDATETIME() WHERE id_producto_kardex=?",
                unidades,
                kardex);
        ejecutar(
                "INSERT INTO producto_referencia(id_movimiento,id_producto_lote,id_producto_kardex,grupos_abiertos,unidades_generadas) VALUES (?,?,?,?,?)",
                mov,
                lote,
                kardex,
                cajas,
                unidades);
        ejecutar(
                """
            INSERT INTO movimiento_producto(id_movimiento,nro_linea,id_producto,id_presentacion,id_producto_lote,id_producto_kardex,cantidad,precio_unitario,subtotal,saldo_anterior,saldo_posterior)
            VALUES (?,1,?,?,?,NULL,?,0,0,?,?),(?,2,?,?,NULL,?,?,0,0,?,?)
            """,
                mov,
                l.get("producto"),
                l.get("presentacion"),
                lote,
                cajas,
                saldoLoteAntes,
                saldoLoteDespues,
                mov,
                l.get("producto"),
                l.get("unidad"),
                kardex,
                unidades,
                saldoKardexAntes,
                saldoKardexDespues);
    }

    void merma(int mov, int lote, String origen, int cantidad) {
        if (cantidad < 1) throw new IllegalArgumentException("Ingresa una cantidad válida para la baja.");
        if ("LOTE".equals(origen)) {
            var l =
                    fila(
                            """
                SELECT l.id_producto producto,l.id_presentacion pres,l.cantidad_grupos saldo,
                    l.cantidad_grupos-l.cantidad_reservada libres
                FROM producto_lote l WITH (UPDLOCK,HOLDLOCK) WHERE l.id_producto_lote=?
                """,
                            lote);
            if (cantidad > ((Number) l.get("libres")).intValue())
                throw new IllegalArgumentException("Solo puedes dar de baja existencias libres sin reserva.");
            BigDecimal antes = (BigDecimal) l.get("saldo");
            BigDecimal despues = antes.subtract(BigDecimal.valueOf(cantidad));
            ejecutar(
                    "UPDATE producto_lote SET cantidad_grupos=cantidad_grupos-?,fecha_actualizacion=SYSDATETIME() WHERE id_producto_lote=?",
                    cantidad,
                    lote);
            linea(
                    mov,
                    1,
                    num(l.get("producto")),
                    num(l.get("pres")),
                    lote,
                    null,
                    cantidad,
                    BigDecimal.ZERO,
                    BigDecimal.ZERO,
                    antes,
                    despues);
        } else if ("KARDEX".equals(origen)) {
            var k =
                    fila(
                            """
                SELECT k.id_producto_kardex kardex,k.id_producto producto,u.id_presentacion pres,
                    k.cantidad_disponible saldo,k.cantidad_disponible-k.cantidad_reservada libres
                FROM producto_kardex k WITH (UPDLOCK,HOLDLOCK)
                JOIN producto_presentacion u ON u.id_producto=k.id_producto AND u.es_base=1
                WHERE k.id_producto_lote=?
                """,
                            lote);
            if (cantidad > ((Number) k.get("libres")).intValue())
                throw new IllegalArgumentException("Solo puedes dar de baja unidades sueltas sin reserva.");
            BigDecimal antes = (BigDecimal) k.get("saldo");
            BigDecimal despues = antes.subtract(BigDecimal.valueOf(cantidad));
            ejecutar(
                    "UPDATE producto_kardex SET cantidad_disponible=cantidad_disponible-?,fecha_actualizacion=SYSDATETIME() WHERE id_producto_kardex=?",
                    cantidad,
                    k.get("kardex"));
            linea(
                    mov,
                    1,
                    num(k.get("producto")),
                    num(k.get("pres")),
                    null,
                    k.get("kardex"),
                    cantidad,
                    BigDecimal.ZERO,
                    BigDecimal.ZERO,
                    antes,
                    despues);
        } else {
            throw new IllegalArgumentException("Selecciona si la merma es de presentación cerrada o unidades sueltas.");
        }
    }

    // La misma regla controla los botones del listado y la escritura dentro de la transacción.
    static final String LOTE_SIN_USO =
            """
        l.cantidad_reservada=0 AND l.cantidad_grupos>0
        AND NOT EXISTS (SELECT 1 FROM producto_kardex k2 WHERE k2.id_producto_lote=l.id_producto_lote)
        AND NOT EXISTS (SELECT 1 FROM movimiento_producto x JOIN movimiento m ON m.id_movimiento=x.id_movimiento
          JOIN operacion o ON o.id_operacion=m.id_operacion WHERE x.id_producto_lote=l.id_producto_lote AND o.codigo<>'RECEPCION')
        """;

    void linea(
            int mov,
            int orden,
            int producto,
            int presentacion,
            Object lote,
            Object kardex,
            int cantidad,
            BigDecimal precio,
            BigDecimal descuento) {
        linea(mov, orden, producto, presentacion, lote, kardex, cantidad, precio, descuento, null, null);
    }

    void linea(
            int mov,
            int orden,
            int producto,
            int presentacion,
            Object lote,
            Object kardex,
            int cantidad,
            BigDecimal precio,
            BigDecimal descuento,
            BigDecimal saldoAnterior,
            BigDecimal saldoPosterior) {
        ejecutar(
                """
            INSERT INTO movimiento_producto(id_movimiento,nro_linea,id_producto,id_presentacion,id_producto_lote,id_producto_kardex,
            cantidad,precio_unitario,descuento_unitario,subtotal,saldo_anterior,saldo_posterior) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
            """,
                mov,
                orden,
                producto,
                presentacion,
                lote,
                kardex,
                cantidad,
                precio,
                descuento,
                precio.subtract(descuento).multiply(BigDecimal.valueOf(cantidad)),
                saldoAnterior,
                saldoPosterior);
    }

    int reservar(
            int mov,
            int orden,
            int pres,
            int cantidad,
            BigDecimal precio,
            BigDecimal rebaja,
            Map<String, Object> ficha) {
        int idProd = num(ficha.get("producto"));
        // Serializar reservas concurrentes sobre el mismo producto.
        numero("SELECT id_producto FROM producto WITH (UPDLOCK,HOLDLOCK) WHERE id_producto=?", idProd);
        var lotes =
                lista(
                        "SELECT * FROM ("
                                + fuentes(true)
                                + """
            ) f WHERE f.presentacion=? AND saldo>=1 AND (vence>=CONVERT(date,GETDATE()) OR (vence IS NULL AND ?=0))
            ORDER BY CASE WHEN vence IS NULL THEN 1 ELSE 0 END,vence,lote,kardex
            """,
                        pres,
                        bool(ficha.get("vence")) ? 1 : 0);
        for (var l : lotes) {
            int n = (int) Math.min(cantidad, ((Number) l.get("saldo")).longValue());
            boolean sueltas = l.get("kardex") != null;
            String sql =
                    sueltas
                            ? "UPDATE producto_kardex SET cantidad_reservada=cantidad_reservada+?,fecha_actualizacion=SYSDATETIME() WHERE id_producto_kardex=? AND cantidad_disponible-cantidad_reservada>=?"
                            : "UPDATE producto_lote SET cantidad_reservada=cantidad_reservada+?,fecha_actualizacion=SYSDATETIME() WHERE id_producto_lote=? AND cantidad_grupos-cantidad_reservada>=?";
            if (ejecutar(sql, n, l.get(sueltas ? "kardex" : "lote"), n) != 1)
                throw new IllegalArgumentException("El inventario cambió. Actualiza el catálogo.");
            linea(
                    mov,
                    ++orden,
                    idProd,
                    pres,
                    sueltas ? null : l.get("lote"),
                    l.get("kardex"),
                    n,
                    precio,
                    rebaja);
            cantidad -= n;
            if (cantidad == 0) return orden;
        }
        throw new IllegalArgumentException(
                "Stock insuficiente para "
                        + ficha.get("nombre")
                        + " · "
                        + ficha.get("formato")
                        + ". Faltan "
                        + cantidad
                        + ".");
    }

    void verificar(int id, String accion) {
        verificar(id, accion, 0);
    }

    void verificar(int id, String accion, int movEntrega) {
        var items =
                lista(
                        """
            SELECT x.nro_linea linea,x.id_producto_lote lote,x.id_producto_kardex kardex,x.cantidad,
              CASE WHEN l.fecha_vencimiento>=CONVERT(date,GETDATE()) OR (l.fecha_vencimiento IS NULL AND p.controla_vencimiento=0)
              THEN 1 ELSE 0 END vigente
            FROM movimiento_producto x JOIN producto p ON p.id_producto=x.id_producto
            LEFT JOIN producto_kardex k ON k.id_producto_kardex=x.id_producto_kardex
            JOIN producto_lote l ON l.id_producto_lote=COALESCE(x.id_producto_lote,k.id_producto_lote)
            WHERE x.id_movimiento=? ORDER BY l.id_producto_lote,x.nro_linea
            """,
                        id);
        if (items.isEmpty()
                || items.size()
                        != numero(
                                "SELECT COUNT(*) FROM movimiento_producto WHERE id_movimiento=?",
                                id))
            throw new IllegalArgumentException("El pedido tiene líneas sin lote.");
        boolean entregar = accion.equals("entregar"), cancelar = accion.equals("cancelar");
        for (var i : items) {
            if (!cancelar && num(i.get("vigente")) != 1)
                throw new IllegalArgumentException("El lote no está vigente. Revisa el pedido.");
            if (!cancelar && !entregar) continue;
            boolean sueltas = i.get("kardex") != null;
            BigDecimal cant = (BigDecimal) i.get("cantidad");
            Object destinoId = i.get(sueltas ? "kardex" : "lote");
            BigDecimal antes = null;
            if (entregar && movEntrega > 0) {
                antes =
                        (BigDecimal)
                                fila(
                                                sueltas
                                                        ? "SELECT cantidad_disponible saldo FROM producto_kardex WITH (UPDLOCK,HOLDLOCK) WHERE id_producto_kardex=?"
                                                        : "SELECT cantidad_grupos saldo FROM producto_lote WITH (UPDLOCK,HOLDLOCK) WHERE id_producto_lote=?",
                                                destinoId)
                                        .get("saldo");
            }
            String sql =
                    sueltas
                            ? """
                UPDATE producto_kardex SET cantidad_reservada=cantidad_reservada-?,cantidad_disponible=cantidad_disponible-?,
                fecha_actualizacion=SYSDATETIME() WHERE id_producto_kardex=? AND cantidad_reservada>=?
                """
                            : """
                UPDATE producto_lote SET cantidad_reservada=cantidad_reservada-?,cantidad_grupos=cantidad_grupos-?,
                fecha_actualizacion=SYSDATETIME() WHERE id_producto_lote=? AND cantidad_reservada>=?
                """;
            if (ejecutar(
                            sql,
                            cant,
                            entregar ? cant : BigDecimal.ZERO,
                            destinoId,
                            cant)
                    != 1) throw new IllegalArgumentException("No se pudo validar la reserva.");
            if (entregar && movEntrega > 0 && antes != null) {
                ejecutar(
                        "UPDATE movimiento_producto SET saldo_anterior=?,saldo_posterior=? WHERE id_movimiento=? AND nro_linea=?",
                        antes,
                        antes.subtract(cant),
                        movEntrega,
                        i.get("linea"));
            }
        }
    }

    void reasignarVencidos(int pedido, java.util.function.IntFunction<Map<String, Object>> buscarFicha) {
        var vencidas =
                lista(
                        """
            SELECT x.nro_linea linea,x.id_presentacion pres,x.id_producto_lote lote,x.id_producto_kardex kardex,
                x.cantidad,x.precio_unitario precio,x.descuento_unitario descuento
            FROM movimiento_producto x JOIN producto p ON p.id_producto=x.id_producto
            LEFT JOIN producto_kardex k ON k.id_producto_kardex=x.id_producto_kardex
            JOIN producto_lote l ON l.id_producto_lote=COALESCE(x.id_producto_lote,k.id_producto_lote)
            WHERE x.id_movimiento=?
              AND (l.fecha_vencimiento<CONVERT(date,GETDATE()) OR (l.fecha_vencimiento IS NULL AND p.controla_vencimiento=1))
            ORDER BY x.nro_linea
            """,
                        pedido);
        if (vencidas.isEmpty())
            throw new IllegalArgumentException("Todos los lotes del pedido están vigentes.");
        record ClavePres(int pres, BigDecimal precio, BigDecimal descuento) {}
        var porReasignar = new LinkedHashMap<ClavePres, Integer>();
        for (var v : vencidas) {
            boolean sueltas = v.get("kardex") != null;
            BigDecimal cant = (BigDecimal) v.get("cantidad");
            String sql =
                    sueltas
                            ? "UPDATE producto_kardex SET cantidad_reservada=cantidad_reservada-?,fecha_actualizacion=SYSDATETIME() WHERE id_producto_kardex=? AND cantidad_reservada>=?"
                            : "UPDATE producto_lote SET cantidad_reservada=cantidad_reservada-?,fecha_actualizacion=SYSDATETIME() WHERE id_producto_lote=? AND cantidad_reservada>=?";
            if (ejecutar(sql, cant, v.get(sueltas ? "kardex" : "lote"), cant) != 1)
                throw new IllegalArgumentException("No se pudo liberar la reserva del lote vencido.");
            ejecutar("DELETE FROM movimiento_producto WHERE id_movimiento=? AND nro_linea=?", pedido, v.get("linea"));
            var clave =
                    new ClavePres(
                            num(v.get("pres")),
                            (BigDecimal) v.get("precio"),
                            (BigDecimal) v.get("descuento"));
            porReasignar.merge(clave, cant.intValueExact(), Integer::sum);
        }
        int orden = numero("SELECT COALESCE(MAX(nro_linea),0) FROM movimiento_producto WHERE id_movimiento=?", pedido);
        for (var e : porReasignar.entrySet()) {
            var k = e.getKey();
            orden = reservar(pedido, orden, k.pres(), e.getValue(), k.precio(), k.descuento(), buscarFicha.apply(k.pres()));
        }
    }

    List<Map<String, Object>> kardex(int producto) {
        return lista(
                """
            SELECT TOP 80 CONVERT(varchar(16),m.fecha,120) fecha,o.codigo operacion,o.descripcion,
                o.signo_stock signo,m.codigo_documento codigo,m.estado,
                CASE WHEN o.codigo<>'PEDIDO' THEN m.observaciones END nota,
                b.nombre presentacion,b.es_base base,l.numero_lote lote,
                CASE WHEN mp.id_producto_kardex IS NOT NULL THEN 1 ELSE 0 END sueltas,
                mp.cantidad,mp.saldo_anterior saldoAntes,mp.saldo_posterior saldoDespues,
                COALESCE(NULLIF(resp.razon_social,''),NULLIF(CONCAT_WS(' ',resp.nombres,resp.apellidos),''),u.username) usuario,
                (SELECT TOP 1 orig.codigo_documento FROM movimiento_referencia r
                 JOIN movimiento orig ON orig.id_movimiento=r.id_movimiento_referencia
                 WHERE r.id_movimiento=m.id_movimiento
                 ORDER BY r.fecha_vinculo DESC) referencia
            FROM movimiento_producto mp
            JOIN movimiento m ON m.id_movimiento=mp.id_movimiento
            JOIN operacion o ON o.id_operacion=m.id_operacion
            JOIN producto_presentacion b ON b.id_presentacion=mp.id_presentacion
            LEFT JOIN producto_kardex k ON k.id_producto_kardex=mp.id_producto_kardex
            LEFT JOIN producto_lote l ON l.id_producto_lote=COALESCE(mp.id_producto_lote,k.id_producto_lote)
            JOIN usuario u ON u.id_persona=m.id_usuario
            JOIN persona resp ON resp.id_persona=u.id_persona
            WHERE mp.id_producto=?
              AND (o.codigo IN ('RECEPCION','APERTURA_CAJA','ENTREGA','MERMA','AJUSTE_ENTRADA','AJUSTE_SALIDA','DEVOLUCION_CLIENTE')
                   OR (o.codigo='PEDIDO' AND m.estado NOT IN ('ENTREGADO','CANCELADO')))
            ORDER BY m.fecha DESC,m.id_movimiento DESC,mp.nro_linea DESC
            """,
                producto);
    }
}
