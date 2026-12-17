package pe.northmedical.servicio;

import org.hibernate.Session;

import pe.northmedical.datos.Consultas;
import pe.northmedical.modelo.Operacion;
import pe.northmedical.modelo.Rol;

import java.math.BigDecimal;
import java.util.*;

/** Datos de personas y permisos. Todos los cambios comparten la transacción de la solicitud. */
final class Administracion extends Consultas {
    private final Gestion g;

    Administracion(Session sesion, Gestion contexto) {
        super(sesion);
        contexto.exigir();
        g = contexto;
    }

    int guardar(String accion) {
        if ("series".equals(accion)) {
            new Numeracion(sesion).configurar(g);
            return 1;
        }
        int id = g.entero("id");
        switch (accion) {
            case "editarUsuario" -> editarUsuario(id);
            case "asignarRol" -> asignarRol(id);
            case "cliente" -> id = cliente(id);
            case "proveedor" -> id = proveedor(id);
            case "estado" -> {
                switch (g.valor("tabla")) {
                    case "usuario", "cliente" -> acceso(id);
                    case "proveedor" -> {
                        if (ejecutar("UPDATE proveedor SET activo=1-activo WHERE id_persona=?", id)
                                != 1) throw new IllegalArgumentException("Proveedor inexistente.");
                    }
                    case "medio" -> medio(id);
                    default -> throw new SecurityException();
                }
            }
            case "rol" -> {
                BigDecimal limite = g.monto("limite");
                if (limite.compareTo(BigDecimal.valueOf(100)) > 0)
                    throw new IllegalArgumentException("El descuento no puede superar el 100 %.");
                if (ejecutar(
                                "UPDATE rol SET descuento_maximo_pct=? WHERE id_rol=? AND nombre='ASESOR_COMERCIAL'",
                                limite,
                                id)
                        != 1) throw new SecurityException();
            }
            case "negocio" -> {
                configurar();
                id = 1;
            }
            default -> throw new SecurityException();
        }
        return id;
    }

    private Map<String, Object> bloquearCuenta(int id) {
        return fila(
                """
            SELECT u.username [login],r.nombre rol,u.activo,u.revision_sesion revision
            FROM usuario u WITH (UPDLOCK,HOLDLOCK)
            JOIN usuario_rol ur ON ur.id_persona=u.id_persona
            JOIN rol r ON r.id_rol=ur.id_rol
            WHERE u.id_persona=?
            """,
                id);
    }

    private void sinTurno(int id) {
        if (numero(
                        "SELECT COUNT(*) FROM sesion_caja WITH (UPDLOCK,HOLDLOCK) WHERE id_cajero=? AND estado='ABIERTA'",
                        id)
                > 0)
            throw new IllegalArgumentException(
                    "Primero se debe cerrar el turno de caja de esa cuenta.");
    }

    private void acceso(int id) {
        if (id == g.uid)
            throw new IllegalArgumentException("No puedes desactivar tu propia cuenta.");
        var cuenta = bloquearCuenta(id);
        boolean cliente = "CLIENTE".equals(cuenta.get("rol"));
        if (!cliente && "cliente".equals(g.valor("tabla"))) throw new SecurityException();
        if (bool(cuenta.get("activo"))) {
            sinTurno(id);
            if (cliente
                    && numero(
                                    """
                    SELECT COUNT(*) FROM movimiento m JOIN operacion o ON o.id_operacion=m.id_operacion
                    WHERE m.id_persona=? AND ((o.codigo='PEDIDO' AND m.estado IN ('PENDIENTE','PREPARADO','PAGADO_POR_PREPARAR','PAGADO'))
                    OR (o.codigo='COTIZACION' AND (m.estado IN ('PENDIENTE','DEVUELTA','EN_REVISION')
                    OR (m.estado='OFERTADA' AND m.fecha_vencimiento>SYSDATETIME()))))
                    """,
                                    id)
                            > 0)
                throw new IllegalArgumentException(
                        "Resuelve los pedidos o cotizaciones abiertos antes de desactivar al cliente.");
        }
        ejecutar(
                "UPDATE usuario SET activo=1-activo,revision_sesion=revision_sesion+1 WHERE id_persona=?",
                id);
        if (cliente)
            ejecutar(
                    "UPDATE c SET activo=u.activo FROM cliente c JOIN usuario u ON u.id_persona=c.id_persona WHERE c.id_persona=?",
                    id);
    }

    private void asignarRol(int id) {
        if (id == g.uid)
            throw new IllegalArgumentException("Otro administrador debe modificar tu acceso.");
        var cuenta = bloquearCuenta(id);
        String anterior = (String) cuenta.get("rol");
        if ("CLIENTE".equals(anterior)) throw new SecurityException();
        if (!anterior.equals(g.valor("rolAnterior"))
                || !cuenta.get("revision").toString().equals(g.valor("revision")))
            throw new IllegalArgumentException("El acceso ya cambió. Actualiza la lista y revisa el rol actual.");
        String rol = g.rolTrabajador();
        if (anterior.equals(rol))
            throw new IllegalArgumentException("Selecciona un rol diferente.");
        sinTurno(id);
        int nuevo = numero("SELECT id_rol FROM rol WHERE nombre=? AND activo=1", rol);
        if (numero("SELECT COUNT(*) FROM usuario_rol WHERE id_persona=?", id) != 1)
            throw new IllegalArgumentException("La cuenta debe tener un solo rol.");
        ejecutar("UPDATE usuario_rol SET id_rol=? WHERE id_persona=?", nuevo, id);
        ejecutar("UPDATE usuario SET revision_sesion=revision_sesion+1 WHERE id_persona=?", id);
        ejecutar("""
                INSERT INTO auditoria_evento(id_usuario,modulo,accion,entidad,id_entidad,detalle_cambio)
                VALUES (?,'Portal','asignarRol','usuario',?,?)
                """, g.uid, id, anterior + " → " + rol);
    }

    private void editarUsuario(int id) {
        var cuenta = bloquearCuenta(id);
        String anterior = (String) cuenta.get("rol"), login = g.validarUsuario();
        if (g.p.containsKey("rol") && !anterior.equals(g.valor("rol")))
            throw new IllegalArgumentException("Usa Rol y permisos para cambiar el acceso del trabajador.");
        if (id == g.uid && !login.equals(cuenta.get("login")))
            throw new IllegalArgumentException("Otro administrador debe modificar tu acceso.");
        if (!login.equals(cuenta.get("login"))) {
            g.comprobarUsuario(login, id);
            ejecutar(
                    "UPDATE usuario SET username=?,revision_sesion=revision_sesion+1 WHERE id_persona=?",
                    login,
                    id);
        }
        if (!"CLIENTE".equals(anterior)) {
            String apellidos = g.valor("apellidos");
            if (apellidos.length()>100 || !g.p.containsKey("apellidos"))
                throw new IllegalArgumentException("Revisa los apellidos del trabajador.");
            if (ejecutar("""
                    UPDATE persona SET nombres=?,apellidos=NULLIF(?, '')
                    WHERE id_persona=? AND (NULLIF(TRIM(apellidos),'') IS NULL OR ?<>'')
                    """, g.campo("nombre",100), apellidos, id, apellidos) != 1)
                throw new IllegalArgumentException("Completa los apellidos del trabajador.");
        }
    }

    private int cliente(int id) {
        String tipo = g.campo("tipoCliente", 20);
        if (!Set.of("MINORISTA", "MAYORISTA", "CLINICA").contains(tipo))
            throw new IllegalArgumentException("Tipo de cliente inválido.");
        if (id == 0) id = g.crearCuenta("cliente");
        else {
            if (!"CLIENTE".equals(bloquearCuenta(id).get("rol"))) throw new SecurityException();
            g.actualizarPersonaCliente(id);
            editarUsuario(id);
        }
        if (ejecutar("UPDATE cliente SET tipo_cliente=? WHERE id_persona=?", tipo, id) != 1)
            throw new IllegalArgumentException("Cliente inexistente.");
        if (g.p.containsKey("observaciones"))
            ejecutar("UPDATE cliente SET observaciones=? WHERE id_persona=?",
                    g.contacto("observaciones", 500), id);
        return id;
    }

    private int proveedor(int id) {
        String tipo = g.campo("tipoPersona",15);
        boolean empresa = "JURIDICA".equals(tipo);
        if (!empresa && !"NATURAL".equals(tipo))
            throw new IllegalArgumentException("Elige el tipo de persona.");
        var c = g.contactos();
        String ruc = g.campo("documento",11);
        Gestion.validarRuc(empresa,ruc);
        String nombres = empresa ? null : g.campo("nombres",100);
        String apellidos = empresa ? null : g.campo("apellidos",100);
        String razon = empresa ? g.campo("razonSocial",200) : null;
        String contacto = g.contacto("contacto",150);
        if (numero("""
                SELECT COUNT(*) FROM persona
                WHERE tipo_documento='RUC' AND numero_documento=? AND id_persona<>?
                """,ruc,id) > 0)
            throw new IllegalArgumentException("El RUC ya está registrado.");
        if (id == 0) {
            id = insertar("""
                INSERT INTO persona(tipo_persona,tipo_documento,numero_documento,nombres,apellidos,
                    razon_social,correo,telefono,direccion)
                VALUES (?,'RUC',?,?,?,?,?,?,?)
                """,tipo,ruc,nombres,apellidos,razon,c.correo(),c.telefono(),c.direccion());
            ejecutar("INSERT INTO proveedor(id_persona,nombre_contacto) VALUES (?,?)",id,contacto);
        } else {
            if (ejecutar("""
                UPDATE p SET tipo_documento='RUC',numero_documento=?,nombres=?,apellidos=?,
                    razon_social=?,correo=?,telefono=?,direccion=? FROM persona p JOIN proveedor v ON v.id_persona=p.id_persona WHERE p.id_persona=? AND p.tipo_persona=?
                """,ruc,nombres,apellidos,razon,c.correo(),c.telefono(),c.direccion(),id,tipo) != 1)
                throw new IllegalArgumentException("Revisa el proveedor y su tipo de persona.");
            ejecutar("UPDATE proveedor SET nombre_contacto=? WHERE id_persona=?",contacto,id);
        }
        return id;
    }

    private void medio(int id) {
        var medios =
                lista(
                        """
            SELECT id_metodo_pago id,nombre,habilitado_pos habilitado FROM metodo_pago WITH (UPDLOCK,HOLDLOCK)
            WHERE activo=1 AND nombre IN ('TARJETA','EFECTIVO','YAPE_PLIN')
            """);
        var actual =
                medios.stream()
                        .filter(x -> num(x.get("id")) == id)
                        .findFirst()
                        .orElseThrow(SecurityException::new);
        if (bool(actual.get("habilitado"))
                && medios.stream().filter(x -> bool(x.get("habilitado"))).count()
                        == 1)
            throw new IllegalArgumentException("Conserva al menos un medio de cobro en tienda.");
        boolean digital = !"EFECTIVO".equals(actual.get("nombre"));
        ejecutar(
                digital
                        ? "UPDATE metodo_pago SET habilitado_pos=1-habilitado_pos,habilitado_web=1-habilitado_pos WHERE id_metodo_pago=?"
                        : "UPDATE metodo_pago SET habilitado_pos=1-habilitado_pos WHERE id_metodo_pago=?",
                id);
    }

    private void configurar() {
        String nombre = g.campo("nombre", 200),
                ruc = g.campo("ruc", 11),
                direccion = g.campo("direccion", 250);
        if (!ruc.matches("[0-9]{11}"))
            throw new IllegalArgumentException("El RUC debe tener 11 dígitos.");
        BigDecimal igv = g.p.containsKey("igv") && !g.valor("igv").isEmpty()
                ? g.monto("igv") : g.porcentajeIgv();
        if (igv.compareTo(BigDecimal.valueOf(100)) > 0)
            throw new IllegalArgumentException("El porcentaje de IGV debe estar entre 0 y 100.");
        int diasAlerta = g.p.containsKey("diasAlerta") && !g.valor("diasAlerta").isEmpty()
                ? g.entero("diasAlerta") : 30;
        if (diasAlerta > 3650)
            throw new IllegalArgumentException("Los días de alerta de vencimiento admiten hasta 3650.");
        var c = g.contactos();
        if (ejecutar(
                        """
                UPDATE configuracion_sistema WITH (UPDLOCK,HOLDLOCK) SET razon_social=?,ruc=?,direccion_recojo=?,
                telefono=?,correo=?,porcentaje_igv=?,dias_alerta_vencimiento=?,id_usuario_actualizacion=?,fecha_actualizacion=SYSDATETIME() WHERE id_configuracion=1
                """,
                        nombre,
                        ruc,
                        direccion,
                        c.telefono(),
                        c.correo(),
                        igv,
                        diasAlerta,
                        g.uid)
                == 0)
            ejecutar(
                    """
                INSERT INTO configuracion_sistema(razon_social,ruc,direccion_recojo,telefono,correo,porcentaje_igv,dias_alerta_vencimiento,id_usuario_actualizacion)
                VALUES (?,?,?,?,?,?,?,?)
                """,
                    nombre,
                    ruc,
                    direccion,
                    c.telefono(),
                    c.correo(),
                    igv,
                    diasAlerta,
                    g.uid);
    }

    void completar(Map<String, Object> d) {
        d.put("miId", g.uid);
        var rolesActivos =
                sesion.createQuery("from Rol where activo=true order by nombre", Rol.class).list();
        d.put(
                "roles",
                rolesActivos.stream()
                        .map(r -> Map.<String, Object>of("nombre", r.nombre))
                        .toList());
        d.put(
                "permisos",
                rolesActivos.stream()
                        .map(r -> Map.<String, Object>of("id", r.id, "nombre", r.nombre, "limite", r.limite))
                        .toList());
        var usuarios = lista(
                        """
            SELECT u.id_persona id,COALESCE(p.razon_social,CONCAT_WS(' ',p.nombres,p.apellidos)) nombre,
            u.username usuario,u.activo,r.nombre rol,CONVERT(varchar(20),u.revision_sesion) revision,
            c.tipo_cliente tipoCliente,p.correo,p.telefono,p.direccion,
            p.tipo_persona tipoPersona,p.nombres,p.apellidos,p.razon_social razonSocial,
            p.tipo_documento tipoDocumento,p.numero_documento documento,c.observaciones
            FROM usuario u JOIN persona p ON u.id_persona=p.id_persona JOIN usuario_rol ur ON u.id_persona=ur.id_persona
            JOIN rol r ON r.id_rol=ur.id_rol LEFT JOIN cliente c ON c.id_persona=u.id_persona
            ORDER BY CASE WHEN r.nombre='CLIENTE' THEN 1 ELSE 0 END,nombre
            """);
        for (var u : usuarios)
            if ("CLIENTE".equals(u.get("rol"))) u.put("versionFicha", Gestion.versionFicha(u,true));
        d.put("usuarios",usuarios);
        d.put(
                "medios",
                lista(
                        """
            SELECT id_metodo_pago id,nombre,habilitado_pos activo FROM metodo_pago
            WHERE activo=1 AND nombre IN ('EFECTIVO','TARJETA','YAPE_PLIN') ORDER BY nombre
            """));
        d.put(
                "operaciones",
                sesion.createQuery("from Operacion order by descripcion", Operacion.class)
                        .list()
                        .stream()
                        .map(
                                o ->
                                        Map.<String, Object>of(
                                                "codigo",
                                                o.codigo,
                                                "descripcion",
                                                o.descripcion,
                                                "signo",
                                                o.signo,
                                                "activo",
                                                o.activo))
                        .toList());
        d.put(
                "turnos",
                lista(
                        """
            SELECT TOP 100 u.username usuario,CONVERT(varchar(16),s.fecha_apertura,120) apertura,
            CONVERT(varchar(16),s.fecha_cierre,120) cierre,s.monto_inicial inicial,s.efectivo_contado contado
            FROM sesion_caja s JOIN usuario u ON u.id_persona=s.id_cajero ORDER BY s.id_sesion_caja DESC
            """));
        d.put(
                "auditoria",
                lista(
                        """
            SELECT TOP 100 CONVERT(varchar(16),a.fecha_evento,120) fecha,u.username usuario,
            a.accion,a.entidad,a.id_entidad registro,
            CASE WHEN a.accion='asignarRol' THEN a.detalle_cambio END cambioRol,
            destino.username trabajador FROM auditoria_evento a
            LEFT JOIN usuario destino ON a.accion='asignarRol' AND destino.id_persona=a.id_entidad
            LEFT JOIN usuario u ON u.id_persona=a.id_usuario ORDER BY a.id_auditoria DESC
            """));
        d.put(
                "cajasInactivas",
                lista(
                        """
            SELECT id_presentacion id,id_producto producto,nombre,precio_venta precio,factor_unidades factor
            FROM producto_presentacion WHERE activo=0 AND es_base=0
            """));
    }
}
