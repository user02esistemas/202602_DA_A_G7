package pe.northmedical.servicio;

import jakarta.persistence.EntityManager;

import java.math.*;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.*;

public class Comercio extends Gestion {
    public Comercio(EntityManager s, Map<String, String> params, int id) {
        super(s, params, id);
        inventario = new Inventario(s);
    }

    private int documento(String tipo, String canal, Object cliente, String estado) {
        String codigo =
                tipo.substring(0, 3)
                        + "-"
                        + UUID.randomUUID().toString().substring(0, 12).toUpperCase(Locale.ROOT);
        return insertar(
                """
            INSERT INTO movimiento(id_operacion,id_persona,id_usuario,canal,codigo_documento,estado)
            SELECT id_operacion,?,?,?,?,? FROM operacion WHERE codigo=? AND activo=1
            """,
                cliente,
                uid,
                canal,
                codigo,
                estado,
                tipo);
    }

    private final Inventario inventario;

    private int vincular(
            String tipo, String canal, Object cliente, String estado, int origen, String relacion) {
        int mov = documento(tipo, canal, cliente, estado);
        ejecutar(
                "INSERT INTO movimiento_referencia(id_movimiento,id_movimiento_referencia,tipo_relacion) VALUES (?,?,?)",
                mov,
                origen,
                relacion);
        return mov;
    }

    private void copiar(int origen, int destino) {
        ejecutar(
                """
            UPDATE v SET subtotal=p.subtotal,igv=p.igv,total=p.total,descuento_productos=p.descuento_productos,
            porcentaje_igv=p.porcentaje_igv FROM movimiento v JOIN movimiento p ON p.id_movimiento=? WHERE v.id_movimiento=?
            """,
                origen,
                destino);
        ejecutar(
                """
            INSERT INTO movimiento_producto(id_movimiento,nro_linea,id_producto,id_presentacion,id_producto_lote,id_producto_kardex,
            cantidad,precio_unitario,descuento_unitario,subtotal)
            SELECT ?,nro_linea,id_producto,id_presentacion,id_producto_lote,id_producto_kardex,cantidad,precio_unitario,descuento_unitario,subtotal
            FROM movimiento_producto WHERE id_movimiento=?
            """,
                destino,
                origen);
    }

    private void totales(int mov) {
        var sumas =
                fila(
                        """
            SELECT SUM(subtotal) total,SUM(descuento_unitario*cantidad) descuento
            FROM movimiento_producto WHERE id_movimiento=?
            """,
                        mov);
        BigDecimal total = (BigDecimal) sumas.get("total");
        if (total == null || total.signum() <= 0)
            throw new IllegalArgumentException("Faltan los importes del documento.");
        BigDecimal igvPct = porcentajeIgv();
        BigDecimal neto = baseImponible(total, igvPct);
        ejecutar(
                "UPDATE movimiento SET porcentaje_igv=?,subtotal=?,igv=?,total=?,descuento_productos=? WHERE id_movimiento=?",
                igvPct,
                neto,
                total.subtract(neto),
                total,
                sumas.get("descuento"),
                mov);
    }

    private static final SecureRandom AZAR_RECOJO = new SecureRandom();

    // El pedido queda bloqueado en la misma transacción que lo prepara.
    private void asignarRecojo(int id) {
        for (int intento = 0; intento < 12; intento++) {
            String codigo = Integer.toString(100000 + AZAR_RECOJO.nextInt(900000));
            if (numero("SELECT COUNT(*) FROM movimiento WITH (UPDLOCK,HOLDLOCK) WHERE codigo_retiro=?", codigo) == 0) {
                ejecutar("UPDATE movimiento SET codigo_retiro=? WHERE id_movimiento=? AND codigo_retiro IS NULL",
                        codigo, id);
                return;
            }
        }
        throw new IllegalArgumentException("No se pudo generar el código de recojo. Vuelve a intentarlo.");
    }

    // Al abrir una base anterior, completar solo pases de clientes que ya pueden recoger.
    public void completarPases() {
        for (var pedido : lista("""
                SELECT m.id_movimiento id FROM movimiento m WITH (UPDLOCK,HOLDLOCK)
                JOIN operacion o ON o.id_operacion=m.id_operacion
                WHERE o.codigo='PEDIDO' AND m.id_persona IS NOT NULL AND m.codigo_retiro IS NULL
                  AND m.estado IN ('PREPARADO','PAGADO')
                ORDER BY m.id_movimiento
                """)) asignarRecojo(num(pedido.get("id")));
    }

    private void comprobarRecojo(Map<String,Object> doc) {
        if (doc.get("cliente") == null) return; // Recojo presencial sin cuenta.
        String codigo = valor("codigoRetiro");
        if (!codigo.matches("[0-9]{6}") || !codigo.equals(doc.get("codigoRetiro")))
            throw new IllegalArgumentException("El código de recojo no coincide. Revisa el pase del cliente.");
    }

    private void estado(int id, String nuevo) {
        if ("ENTREGADO".equals(nuevo) || "CANCELADO".equals(nuevo))
            ejecutar("UPDATE movimiento SET estado=?,codigo_retiro=NULL WHERE id_movimiento=?", nuevo, id);
        else ejecutar("UPDATE movimiento SET estado=? WHERE id_movimiento=?", nuevo, id);
    }

    private Map<String, Object> bloquear(int id) {
        return fila(
                """
            SELECT v.id_persona cliente, v.estado, o.codigo tipo,v.total,v.codigo_retiro codigoRetiro,
            CASE WHEN v.fecha_vencimiento>SYSDATETIME() THEN 1 ELSE 0 END vigente
            FROM movimiento v WITH (UPDLOCK,HOLDLOCK) JOIN operacion o ON v.id_operacion=o.id_operacion
            WHERE v.id_movimiento=? AND o.codigo IN ('COTIZACION','PEDIDO')
            """,
                id);
    }

    private void validar(Map<String, Object> doc, String tipo, String... estados) {
        if (!tipo.equals(doc.get("tipo")) || !Arrays.asList(estados).contains(doc.get("estado")))
            throw new IllegalArgumentException(
                    "La operación no corresponde al estado actual. Actualiza la página.");
    }

    private Map<String, Object> ficha(int presentacion) {
        return fila(
                """
            SELECT b.id_producto producto,b.nombre formato,p.nombre,p.controla_vencimiento vence,b.precio_venta precio
            FROM producto_presentacion b JOIN producto p ON p.id_producto=b.id_producto
            JOIN categoria c ON p.id_categoria=c.id_categoria LEFT JOIN marca m ON p.id_marca=m.id_marca
            WHERE b.id_presentacion=? AND b.activo=1 AND b.precio_venta>0 AND p.activo=1 AND c.activo=1
            AND COALESCE(m.activo,1)=1 AND p.visible_web=1
            """,
                presentacion);
    }

    public int recibir() {
        exigir("ALMACENERO");
        int pres = entero("presentacion"), cantidad = entero("cantidad");
        var ficha = ficha(pres);
        if (cantidad < 1 || cantidad > 9999999)
            throw new IllegalArgumentException("Revisa la cantidad recibida.");
        LocalDate fin = valor("fecha").isEmpty() ? null : LocalDate.parse(valor("fecha"));
        if ((fin == null && bool(ficha.get("vence")))
                || (fin != null && fin.isBefore(LocalDate.now())))
            throw new IllegalArgumentException(
                    "Este producto necesita una fecha de vencimiento válida.");
        int producto = num(ficha.get("producto"));
        String numeroLote = campo("lote", 100);
        if (numero(
                        "SELECT COUNT(*) FROM producto_lote WITH (UPDLOCK,HOLDLOCK) WHERE id_producto=? AND numero_lote=? AND id_presentacion=?",
                        producto,
                        numeroLote,
                        pres)
                > 0)
            throw new IllegalArgumentException("Ese número de lote ya está registrado para esta presentación.");
        int lote =
                insertar(
                        """
            INSERT INTO producto_lote(id_producto,id_presentacion,numero_lote,fecha_vencimiento,cantidad_grupos)
            VALUES (?,?,?,?,?)
            """,
                        producto,
                        pres,
                        numeroLote,
                        fin == null ? null : java.sql.Date.valueOf(fin),
                        cantidad);
        Integer proveedor =
                valor("proveedor").isEmpty()
                        ? null
                        : numero(
                                "SELECT id_persona FROM proveedor WITH (UPDLOCK,HOLDLOCK) WHERE id_persona=? AND activo=1",
                                entero("proveedor"));
        int mov = documento("RECEPCION", "ALMACEN", proveedor, "RECIBIDO");
        inventario.linea(
                mov,
                1,
                producto,
                pres,
                lote,
                null,
                cantidad,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.valueOf(cantidad));
        return lote;
    }

    public void modificarLote(String accion) {
        exigir("ALMACENERO");
        int id = entero("id");
        var l =
                fila(
                        """
            SELECT l.id_producto producto,l.id_presentacion pres,l.cantidad_grupos saldo,p.controla_vencimiento vence
            FROM producto_lote l WITH (UPDLOCK,HOLDLOCK) JOIN producto p ON p.id_producto=l.id_producto
            WHERE l.id_producto_lote=? AND
            """
                                + Inventario.LOTE_SIN_USO,
                        id);
        if ("corregirLote".equals(accion)) {
            LocalDate fin = valor("fecha").isEmpty() ? null : LocalDate.parse(valor("fecha"));
            if ((fin == null && bool(l.get("vence")))
                    || (fin != null && fin.isBefore(LocalDate.now())))
                throw new IllegalArgumentException("Revisa la fecha de vencimiento.");
            String numeroLote = campo("lote", 100);
            if (numero(
                            "SELECT COUNT(*) FROM producto_lote WITH (UPDLOCK,HOLDLOCK) WHERE id_producto=? AND numero_lote=? AND id_presentacion=? AND id_producto_lote<>?",
                            l.get("producto"),
                            numeroLote,
                            l.get("pres"),
                            id)
                    > 0)
                throw new IllegalArgumentException("Ese número de lote ya está registrado para esta presentación.");
            ejecutar(
                    """
                UPDATE producto_lote SET numero_lote=?,fecha_vencimiento=?,fecha_actualizacion=SYSDATETIME()
                WHERE id_producto_lote=?
                """,
                    numeroLote,
                    fin == null ? null : java.sql.Date.valueOf(fin),
                    id);
        } else if ("anularLote".equals(accion)) {
            String motivo = campo("motivo", 200);
            BigDecimal saldo = (BigDecimal) l.get("saldo");
            int mov = documento("AJUSTE_SALIDA", "ALMACEN", null, "REGISTRADA");
            inventario.linea(
                    mov,
                    1,
                    num(l.get("producto")),
                    num(l.get("pres")),
                    id,
                    null,
                    saldo.intValueExact(),
                    BigDecimal.ZERO,
                    BigDecimal.ZERO,
                    saldo,
                    BigDecimal.ZERO);
            ejecutar("UPDATE movimiento SET observaciones=? WHERE id_movimiento=?", motivo, mov);
            ejecutar(
                    "UPDATE producto_lote SET cantidad_grupos=0,fecha_actualizacion=SYSDATETIME() WHERE id_producto_lote=?",
                    id);
        } else throw new SecurityException();
    }

    public int registrarMerma() {
        exigir("ALMACENERO");
        int lote = entero("id");
        String origen = campo("origen", 10);
        int cantidad = entero("cantidad");
        String motivo = campo("motivo", 200);
        int mov = documento("MERMA", "ALMACEN", null, "REGISTRADA");
        ejecutar("UPDATE movimiento SET observaciones=? WHERE id_movimiento=?", motivo, mov);
        inventario.merma(mov, lote, origen, cantidad);
        return mov;
    }

    public void reasignarLotes() {
        exigir("ALMACENERO");
        int id = entero("id");
        var doc = bloquear(id);
        validar(doc, "PEDIDO", "PENDIENTE", "PREPARADO", "PAGADO_POR_PREPARAR", "PAGADO");
        inventario.reasignarVencidos(id, this::ficha);
    }

    public List<Map<String, Object>> kardexProducto() {
        exigir("ALMACENERO");
        int id = entero("id");
        if (numero("SELECT COUNT(*) FROM producto WHERE id_producto=?", id) == 0)
            throw new IllegalArgumentException("No se encontró el producto.");
        return inventario.kardex(id);
    }

    public void fraccionar() {
        exigir("ALMACENERO");
        int mov = documento("APERTURA_CAJA", "ALMACEN", null, "REGISTRADA");
        inventario.abrir(mov, entero("id"), entero("cantidad"));
    }

    public static Map<Integer, Integer> carrito(String data) {
        Map<Integer, Integer> items = new TreeMap<>();
        for (String par : data.split(",", -1)) {
            if (!par.matches("[1-9][0-9]{0,8}:[1-9][0-9]{0,4}"))
                throw new IllegalArgumentException("Revisa las cantidades del carrito.");
            String[] v = par.split(":");
            if (items.put(Integer.valueOf(v[0]), Integer.valueOf(v[1])) != null)
                throw new IllegalArgumentException("Hay productos repetidos.");
        }
        if (items.isEmpty() || items.size() > 100)
            throw new IllegalArgumentException("Incluye entre 1 y 100 productos.");
        return items;
    }

    public static BigDecimal baseImponible(BigDecimal total) {
        return baseImponible(total, new BigDecimal("18.00"));
    }

    public static BigDecimal baseImponible(BigDecimal total, BigDecimal porcentajeIgv) {
        BigDecimal tasa = porcentajeIgv == null ? new BigDecimal("18.00") : porcentajeIgv;
        BigDecimal factor = BigDecimal.ONE.add(tasa.movePointLeft(2));
        return total.divide(factor, 2, RoundingMode.HALF_UP);
    }

    // El panel y el guardado evalúan la misma regla usando el reloj del servidor de BD.
    static final String RECOTIZABLE = """
            o.codigo='COTIZACION' AND (
                v.estado IN ('RECHAZADA','CANCELADA','VENCIDA')
                OR (v.estado='OFERTADA' AND v.fecha_vencimiento<=SYSDATETIME())
                OR (v.estado='ACEPTADA' AND EXISTS (
                    SELECT 1 FROM movimiento_referencia rp JOIN movimiento pedido ON pedido.id_movimiento=rp.id_movimiento
                    WHERE rp.id_movimiento_referencia=v.id_movimiento AND rp.tipo_relacion='PEDIDO_COTIZACION'
                        AND pedido.estado IN ('ENTREGADO','CANCELADO')
                ))
            ) AND NOT EXISTS (
                SELECT 1 FROM movimiento_referencia rc
                WHERE rc.id_movimiento_referencia=v.id_movimiento AND rc.tipo_relacion='RECOTIZACION'
            ) AND EXISTS (
                SELECT 1 FROM cliente cl JOIN persona per ON per.id_persona=cl.id_persona
                JOIN usuario us ON us.id_persona=cl.id_persona
                WHERE cl.id_persona=v.id_persona AND cl.activo=1 AND per.activo=1 AND us.activo=1
            )
            """;

    private int clienteOriginal(int origen, Set<Integer> presentaciones) {
        // Serializar dos envíos de la misma solicitud antes de comprobar sus vínculos.
        var anterior = bloquear(origen);
        if (!"COTIZACION".equals(anterior.get("tipo"))
                || (rol.equals("CLIENTE") && !Objects.equals(uid, num(anterior.get("cliente")))))
            throw new SecurityException();
        if (numero("""
                SELECT COUNT(*) FROM movimiento v JOIN operacion o ON o.id_operacion=v.id_operacion
                WHERE v.id_movimiento=? AND
                """ + RECOTIZABLE, origen) != 1)
            throw new IllegalArgumentException(
                    "Ya no se puede volver a cotizar desde este documento. Actualiza y revisa su detalle.");
        var lineas = lista("SELECT id_presentacion FROM movimiento_producto WHERE id_movimiento=?", origen);
        var permitidas = new HashSet<Integer>();
        for (var linea : lineas) permitidas.add(num(linea.get("id_presentacion")));
        if (!permitidas.containsAll(presentaciones))
            throw new IllegalArgumentException("La presentación no pertenece a la cotización original.");
        return num(anterior.get("cliente"));
    }

    // Las observaciones de otros movimientos y las notas internas no son mensajes del cliente.
    static final String NOTA_SOLICITUD = "Solicitud: ";

    public String emitir(String modo) {
        // Un pedido ya enviado sin pago se cobra exclusivamente en Caja.
        // El pedido web pagado se registra junto con el pago en esta misma transacción.
        boolean directa = modo.equals("ventaDirecta");
        if (directa) exigirCajero();
        boolean pagoInmediato = modo.equals("pedidoWeb");
        if (pagoInmediato && !rol.equals("CLIENTE")) throw new SecurityException();
        if (modo.equals("pedido") && rol.equals("CLIENTE") && !"CAJA".equals(valor("modalidad")))
            throw new IllegalArgumentException("Actualiza la página y confirma cómo vas a pagar.");
        boolean repetir = modo.equals("recotizar");
        boolean cotiza = repetir || modo.equals("cotizar");
        boolean nuevaOferta = modo.equals("cotizar") && !rol.equals("CLIENTE");
        if (cotiza) exigir("CLIENTE", "ASESOR_COMERCIAL");
        else if (!rol.equals("CLIENTE")) exigirCajero();
        String descripcion = cotiza ? valor("descripcion").replace("\r\n", "\n").replace('\r', '\n') : "";
        if (descripcion.length() > 500)
            throw new IllegalArgumentException("La descripción admite hasta 500 caracteres.");
        var items = carrito(campo("items", 2000));
        int origen = repetir ? entero("id") : 0;
        Integer cliente = null;
        if (repetir) cliente = clienteOriginal(origen, items.keySet());
        else if (rol.equals("CLIENTE")) cliente = uid;
        else if (!valor("cliente").isBlank())
            cliente =
                    numero(
                            """
                SELECT c.id_persona FROM cliente c JOIN usuario u ON u.id_persona=c.id_persona
                JOIN persona p ON p.id_persona=c.id_persona
                WHERE c.id_persona=? AND c.activo=1 AND u.activo=1 AND p.activo=1
                """,
                            entero("cliente"));
        if (cotiza && cliente == null)
            throw new IllegalArgumentException("Selecciona al cliente de la cotización.");
        String canal = directa ? "POS" : rol.equals("CLIENTE") ? "WEB" : "COMERCIAL";
        int mov = repetir
                ? vincular("COTIZACION", canal, cliente, "PENDIENTE", origen, "RECOTIZACION")
                : documento(cotiza ? "COTIZACION" : "PEDIDO", canal, cliente, "PENDIENTE");
        int orden = 0;
        for (var i : items.entrySet()) {
            int pres = i.getKey(), cantidad = i.getValue();
            var prod = ficha(pres);
            BigDecimal precio = (BigDecimal) prod.get("precio");
            // El navegador solo informa el precio que vio. Se factura siempre el de SQL Server.
            if ((nuevaOferta || repetir || pagoInmediato || directa || p.containsKey("visto_" + pres)) && precio.compareTo(monto("visto_" + pres)) != 0)
                throw new IllegalArgumentException(
                        "Cambió el precio de "
                                + prod.get("nombre")
                                + ". Actualiza y revisa el total antes de continuar.");
            if (cotiza)
                inventario.linea(
                        mov,
                        ++orden,
                        num(prod.get("producto")),
                        pres,
                        null,
                        null,
                        cantidad,
                        precio,
                        BigDecimal.ZERO);
            else
                orden =
                        inventario.reservar(
                                mov, orden, pres, cantidad, precio, BigDecimal.ZERO, prod);
        }
        totales(mov);
        if (!descripcion.isBlank())
            ejecutar("UPDATE movimiento SET observaciones=? WHERE id_movimiento=?",
                    NOTA_SOLICITUD + descripcion, mov);
        // La oferta y su registro de aprobación se guardan en la misma transacción.
        if (nuevaOferta) ofertar(mov, bloquear(mov), true);
        if (modo.equals("pedido"))
            new Numeracion(em).fijarPedido(this, mov, cliente, (BigDecimal) bloquear(mov).get("total"));
        if (pagoInmediato) pagarWeb(mov, bloquear(mov));
        if (directa) {
            // Solo el pedido recién creado en mostrador puede salir sin preparación de almacén.
            BigDecimal total = (BigDecimal) bloquear(mov).get("total");
            if (total.signum() <= 0 || total.compareTo(monto("totalCobro")) != 0)
                throw new IllegalArgumentException("Cambió el total. Revisa la venta antes de cobrar.");
            cobrar(mov, cliente, total, true);
            entregar(mov, cliente, "POS");
        }
        return (String)
                fila("SELECT codigo_documento FROM movimiento WHERE id_movimiento=?", mov)
                        .get("codigo_documento");
    }

    public static boolean superaLimite(BigDecimal precio, BigDecimal oferta, BigDecimal limite) {
        if (oferta.signum() <= 0 || oferta.compareTo(precio) > 0)
            throw new IllegalArgumentException(
                    "El precio ofertado debe ser positivo y no superar el precio original.");
        return precio.subtract(oferta).movePointRight(2).compareTo(precio.multiply(limite)) > 0;
    }

    private void publicar(int id) {
        ejecutar(
                "UPDATE movimiento SET estado='OFERTADA',fecha_vencimiento=DATEADD(day,7,SYSDATETIME()) WHERE id_movimiento=?",
                id);
    }

    private void ofertar(int id, Map<String, Object> doc, boolean nueva) {
        Object cliente = doc.get("cliente");
        exigir("ASESOR_COMERCIAL");
        validar(doc, "COTIZACION", "PENDIENTE", "DEVUELTA");
        if (cliente == null)
            throw new IllegalArgumentException(
                    "Solicita una cotización asociada a una cuenta de cliente.");
        BigDecimal limite =
                (BigDecimal)
                        fila("SELECT descuento_maximo_pct limite FROM rol WHERE nombre=?", rol)
                                .get("limite");
        boolean revision = false;
        var lineas =
                lista(
                        "SELECT nro_linea n,id_presentacion pres,precio_unitario precio FROM movimiento_producto WHERE id_movimiento=?",
                        id);
        for (var x : lineas) {
            var precio = (BigDecimal) x.get("precio");
            // En una oferta nueva aún no se conocen los números de línea en el navegador.
            var oferta = monto("precio_" + x.get(nueva ? "pres" : "n"));
            revision |= superaLimite(precio, oferta, limite);
            ejecutar(
                    """
                UPDATE movimiento_producto SET descuento_unitario=?,subtotal=cantidad*?
                WHERE id_movimiento=? AND nro_linea=?
                """,
                    precio.subtract(oferta),
                    oferta,
                    id,
                    x.get("n"));
        }
        totales(id);
        int evento =
                vincular(
                        "APROBACION",
                        "COMERCIAL",
                        cliente,
                        revision ? "PROPUESTA" : "AUTORIZADA",
                        id,
                        "PROPUESTA");
        copiar(id, evento);
        if (revision) estado(id, "EN_REVISION");
        else publicar(id);
    }

    public void cotizacion(String accion) {
        int id = entero("id");
        var doc = bloquear(id);
        Object cliente = doc.get("cliente");
        if (accion.equals("ofertar")) {
            ofertar(id, doc, false);
        } else if (accion.equals("aprobar") || accion.equals("devolver")) {
            exigir();
            validar(doc, "COTIZACION", "EN_REVISION");
            boolean ok = accion.equals("aprobar");
            int evento =
                    vincular(
                            "APROBACION",
                            "COMERCIAL",
                            cliente,
                            ok ? "APROBADA" : "DEVUELTA",
                            id,
                            "AUTORIZACION");
            copiar(id, evento);
            if (ok) publicar(id);
            else estado(id, "DEVUELTA");
        } else {
            if (!rol.equals("CLIENTE") || cliente == null || num(cliente) != uid)
                throw new SecurityException();
            validar(doc, "COTIZACION", "OFERTADA");
            if (num(doc.get("vigente")) != 1)
                throw new IllegalArgumentException("Esta cotización ya venció.");
            if (accion.equals("rechazar")) {
                estado(id, "RECHAZADA");
                return;
            }
            int pedido = vincular("PEDIDO", "WEB", cliente, "PENDIENTE", id, "PEDIDO_COTIZACION");
            int orden = 0;
            for (var linea :
                    lista(
                            """
                SELECT id_presentacion pres,cantidad,precio_unitario precio,descuento_unitario descuento
                FROM movimiento_producto WHERE id_movimiento=? ORDER BY id_presentacion
                """,
                            id)) {
                int pres = num(linea.get("pres"));
                orden =
                        inventario.reservar(
                                pedido,
                                orden,
                                pres,
                                ((BigDecimal) linea.get("cantidad")).intValueExact(),
                                (BigDecimal) linea.get("precio"),
                                (BigDecimal) linea.get("descuento"),
                                ficha(pres));
            }
            totales(pedido);
            estado(id, "ACEPTADA");
            var reservado = bloquear(pedido);
            BigDecimal total = (BigDecimal) reservado.get("total");
            if (((BigDecimal) doc.get("total")).compareTo(total) != 0)
                throw new IllegalArgumentException("El importe reservado no coincide con la oferta.");
            if ("aceptarPagar".equals(accion)) pagarWeb(pedido, reservado);
            else new Numeracion(em).fijarPedido(this, pedido, cliente, total);
        }
    }

    public static boolean pagosWebActivos() {
        return !"false".equalsIgnoreCase(System.getProperty("nm.pagosAcademicos", "true"));
    }

    private void pagarWeb(int id, Map<String, Object> doc) {
        Object cliente = doc.get("cliente");
        if (!rol.equals("CLIENTE") || cliente == null || num(cliente) != uid || !pagosWebActivos())
            throw new SecurityException();
        validar(doc, "PEDIDO", "PENDIENTE");
        String medio = campo("medio", 12);
        String metodo = switch (medio) {
            case "YAPE", "PLIN" -> "YAPE_PLIN";
            case "TARJETA" -> "TARJETA";
            default -> throw new IllegalArgumentException("Medio de pago no disponible.");
        };
        // El entorno local usa el catálogo de medios activos de la tienda.
        // No invoca pasarelas ni registra movimientos de dinero.
        numero("SELECT id_metodo_pago FROM metodo_pago WHERE nombre=? AND activo=1 AND habilitado_web=1", metodo);
        inventario.verificar(id, "pagarWeb");
        int pago = registrarVenta(id, cliente, (BigDecimal) doc.get("total"), "WEB", false);
        ejecutar("UPDATE movimiento SET observaciones=? WHERE id_movimiento=?", medio, pago);
        estado(id, "PAGADO_POR_PREPARAR");
    }

    public void resolver(String accion) {
        int id = entero("id");
        var doc = bloquear(id);
        Object cliente = doc.get("cliente");
        boolean propio = rol.equals("CLIENTE") && cliente != null && num(cliente) == uid;
        if (accion.equals("cancelar")) {
            if (doc.get("tipo").equals("COTIZACION")) {
                if (propio) {
                    // El cliente ve las propuestas internas como solicitudes pendientes.
                    validar(doc, "COTIZACION", "PENDIENTE", "DEVUELTA", "EN_REVISION");
                } else {
                    exigir("ASESOR_COMERCIAL");
                    validar(doc, "COTIZACION", "PENDIENTE", "DEVUELTA");
                }
                estado(id, "CANCELADA");
                return;
            }
            if (!propio && !rol.equals("ADMINISTRADOR")) exigirCajero();
            validar(doc, "PEDIDO", "PENDIENTE", "PREPARADO");
            inventario.verificar(id, accion);
            estado(id, "CANCELADO");
            return;
        }
        switch (accion) {
            case "preparar" -> {
                exigir("ALMACENERO");
                validar(doc, "PEDIDO", "PENDIENTE", "PAGADO_POR_PREPARAR");
                inventario.verificar(id, accion);
                int mov =
                        vincular(
                                "PREPARACION",
                                "ALMACEN",
                                cliente,
                                "PREPARADO",
                                id,
                                "PREPARACION_PEDIDO");
                copiar(id, mov);
                if (cliente != null) asignarRecojo(id);
                estado(id, "PAGADO_POR_PREPARAR".equals(doc.get("estado")) ? "PAGADO" : "PREPARADO");
            }
            case "cobrar", "cobrarEntregar" -> {
                exigirCajero();
                validar(doc, "PEDIDO", "PREPARADO");
                if (accion.equals("cobrarEntregar")) comprobarRecojo(doc);
                inventario.verificar(id, accion);
                cobrar(id, cliente, (BigDecimal) doc.get("total"), false);
                if (accion.equals("cobrarEntregar")) entregar(id, cliente, "ALMACEN");
                else estado(id, "PAGADO");
            }
            case "entregar" -> {
                if (!rol.equals("ALMACENERO")) exigirCajero();
                validar(doc, "PEDIDO", "PAGADO");
                comprobarRecojo(doc);
                if (!pagosWebActivos() && numero("""
                        SELECT COUNT(*) FROM movimiento_referencia r
                        JOIN movimiento pago ON pago.id_movimiento=r.id_movimiento
                        WHERE r.id_movimiento_referencia=? AND r.tipo_relacion='PAGO_PEDIDO'
                        AND pago.canal='WEB' AND pago.estado IN ('REGISTRADA','DEMO')
                        """,id)>0)
                    throw new IllegalArgumentException("El pago no está confirmado. No se puede entregar el pedido.");
                entregar(id, cliente, "ALMACEN");
            }
            default -> throw new SecurityException();
        }
    }

    private void exigirCajero() {
        if (!rol.equals("CAJERO")) throw new SecurityException();
    }

    private void entregar(int id, Object cliente, String canal) {
        int mov = vincular("ENTREGA", canal, cliente, "ENTREGADO", id, "ENTREGA_PEDIDO");
        copiar(id, mov);
        inventario.verificar(id, "entregar", mov);
        estado(id, "ENTREGADO");
    }

    private void cobrar(int id, Object cliente, BigDecimal total, boolean directa) {
        int caja = turnoVigente();
        // El bloqueo del turno serializa los cobros. Un reenvío del formulario anterior
        // ya no corresponde al número de operaciones de ese turno.
        if (directa && !fila(RESUMEN_CAJA, uid, "ABIERTA")
                .get("operaciones").toString().equals(valor("operaciones")))
            throw new IllegalArgumentException("Hay cambios en los cobros. Verifica las ventas antes de volver a cobrar.");
        String medio = valor("medio");
        // Las dos billeteras comparten un método en el catálogo de la tienda.
        String billetera = Set.of("YAPE", "PLIN").contains(medio) ? medio : null;
        if (!Set.of("EFECTIVO", "TARJETA", "YAPE_PLIN").contains(medio) && billetera == null)
            throw new IllegalArgumentException("Selecciona un medio de pago disponible.");
        int metodo =
                numero(
                        "SELECT id_metodo_pago FROM metodo_pago WHERE nombre=? AND activo=1 AND habilitado_pos=1",
                        billetera == null ? medio : "YAPE_PLIN");
        boolean efectivo = medio.equals("EFECTIVO");
        BigDecimal pago = efectivo ? monto("pago") : total;
        if (pago.compareTo(total) < 0)
            throw new IllegalArgumentException("El efectivo recibido es insuficiente.");
        String referencia = null;
        if (!efectivo) {
            referencia = valor("referencia");
            if (!referencia.matches("[a-zA-Z0-9_-]{3,40}"))
                throw new IllegalArgumentException(
                        "Ingresa el código de operación del comprobante.");
            if (numero(
                            """
                    SELECT COUNT(*) FROM movimiento_dinero WITH (UPDLOCK,HOLDLOCK)
                    WHERE id_metodo_pago=? AND referencia_externa=? AND estado='CONFIRMADO'
                      AND (pasarela IS NULL OR pasarela=? OR ?='YAPE_PLIN')
                    """,
                            metodo,
                            referencia,
                            medio,
                            medio)
                    > 0)
                throw new IllegalArgumentException(
                        "Ese código de operación ya se registró para este medio.");
        }
        int cobro = registrarVenta(id, cliente, total, "POS", !directa);
        ejecutar(
                """
            INSERT INTO movimiento_dinero(id_movimiento,id_metodo_pago,id_sesion_caja,id_usuario,tipo_flujo,
            monto,monto_recibido,vuelto,referencia_externa,pasarela,estado,fecha_confirmacion)
            VALUES (?,?,?,?,'INGRESO',?,?,?,?,?,'CONFIRMADO',SYSDATETIME())
            """,
                cobro, metodo, caja, uid, total, pago, pago.subtract(total), referencia, billetera);
    }

    private int registrarVenta(int id, Object cliente, BigDecimal total, String canal, boolean desdeCaja) {
        int venta = vincular("VENTA", canal, cliente, "PAGADA", id, "VENTA_PEDIDO");
        copiar(id, venta);
        new Numeracion(em).asignar(venta, id, cliente, total, this, desdeCaja);
        if (desdeCaja)
            ejecutar("""
                UPDATE movimiento SET observaciones=NULL WHERE id_movimiento=? AND canal IN ('COMERCIAL','WEB')
                AND JSON_VALUE(CASE WHEN ISJSON(observaciones)=1 THEN observaciones END,'$.receptor') IS NOT NULL
                """, id);
        int cobro = vincular("PAGO", canal, cliente, canal.equals("POS") ? "CONFIRMADO" : "REGISTRADA", id, "PAGO_PEDIDO");
        ejecutar("UPDATE movimiento SET total=? WHERE id_movimiento=?", total, cobro);
        ejecutar(
                "INSERT INTO movimiento_referencia(id_movimiento,id_movimiento_referencia,tipo_relacion) VALUES (?,?,'PAGO_VENTA')",
                cobro,
                venta);
        return cobro;
    }

    private int turnoVigente() {
        var turnos = lista("""
                SELECT id_sesion_caja id FROM sesion_caja WITH (UPDLOCK,HOLDLOCK)
                WHERE id_cajero=? AND estado='ABIERTA'
                """, uid);
        if (turnos.size()!=1 || !turnos.get(0).get("id").toString().equals(valor("turno")))
            throw new IllegalArgumentException("El turno cambió o ya se cerró. Actualiza Caja antes de continuar.");
        return ((Number)turnos.get(0).get("id")).intValue();
    }

    public int caja(boolean abrir) {
        exigirCajero();
        BigDecimal importe = monto("monto");
        if (abrir) {
            if (numero("""
                    SELECT COUNT(*) FROM sesion_caja WITH (UPDLOCK,HOLDLOCK)
                    WHERE id_cajero=? AND estado='ABIERTA'
                    """, uid) != 0)
                throw new IllegalArgumentException("Ya tienes un turno abierto. Actualiza Caja.");
            return insertar(
                    "INSERT INTO sesion_caja(id_cajero,monto_inicial) VALUES (?,?)",
                    uid,
                    importe);
        }
        int turno = turnoVigente();
        var vigente = fila(RESUMEN_CAJA, uid, "ABIERTA");
        if (!vigente.get("operaciones").toString().equals(valor("operaciones"))
                || ((BigDecimal)vigente.get("cobros")).compareTo(monto("efectivo")) != 0
                || ((BigDecimal)vigente.get("digitales")).compareTo(monto("digitales")) != 0)
            throw new IllegalArgumentException("Hay cambios en los cobros. Actualiza Caja y vuelve a contar el efectivo.");
        if (ejecutar("""
                UPDATE sesion_caja SET estado='CERRADA',efectivo_contado=?,fecha_cierre=SYSDATETIME()
                WHERE id_sesion_caja=? AND id_cajero=? AND estado='ABIERTA'
                """, importe, turno, uid) != 1)
            throw new IllegalArgumentException("La caja ya está cerrada.");
        return turno;
    }
}
