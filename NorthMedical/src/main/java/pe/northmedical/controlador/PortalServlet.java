package pe.northmedical.controlador;

import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.*;

import pe.northmedical.datos.Conexion;
import pe.northmedical.servicio.Comercio;
import pe.northmedical.servicio.Gestion;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.SQLException;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@WebServlet(
        urlPatterns = {"/inicio", "/api"},
        loadOnStartup = 1)
public class PortalServlet extends HttpServlet {
    private static final int MAX_INTENTOS_LOGIN = 10;
    private static final long VENTANA_LOGIN_MS = 10 * 60 * 1000L;

    private final ObjectMapper json = new ObjectMapper();
    private final Map<String, Deque<Long>> intentosFallidos = new ConcurrentHashMap<>();
    private Conexion db;

    public void init() {
        db = new Conexion();
        db.transaccion(s -> {
            new Comercio(s, Map.of(), 0).completarPases();
            return null;
        });
    }

    public void destroy() {
        if (db != null) db.close();
    }

    private boolean csrfValido(HttpSession session, HttpServletRequest req) {
        Object esperado = session.getAttribute("csrf");
        String enviado = req.getHeader("X-CSRF");
        if (!(esperado instanceof String a) || enviado == null) return false;
        return MessageDigest.isEqual(
                a.getBytes(StandardCharsets.UTF_8), enviado.getBytes(StandardCharsets.UTF_8));
    }

    private void verificarLimiteLogin(String clave) {
        long ahora = System.currentTimeMillis();
        Deque<Long> tiempos = intentosFallidos.computeIfAbsent(clave, k -> new ArrayDeque<>());
        synchronized (tiempos) {
            while (!tiempos.isEmpty() && ahora - tiempos.peekFirst() > VENTANA_LOGIN_MS)
                tiempos.pollFirst();
            if (tiempos.size() >= MAX_INTENTOS_LOGIN)
                throw new IllegalArgumentException(
                        "Demasiados intentos fallidos. Espera unos minutos antes de volver a intentar.");
        }
    }

    private void registrarFalloLogin(String clave) {
        long ahora = System.currentTimeMillis();
        Deque<Long> tiempos = intentosFallidos.computeIfAbsent(clave, k -> new ArrayDeque<>());
        synchronized (tiempos) {
            tiempos.addLast(ahora);
            while (tiempos.size() > MAX_INTENTOS_LOGIN) tiempos.pollFirst();
        }
    }

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse res)
            throws IOException, ServletException {
        var session = req.getSession();
        if (session.getAttribute("csrf") == null)
            session.setAttribute("csrf", UUID.randomUUID().toString());
        if (req.getServletPath().equals("/api")) {
            int uid = id(session);
            responder(
                    res,
                    () ->
                            db.lectura(
                                    s -> {
                                        var app = new Comercio(s, Map.of(), uid);
                                        if (uid != 0
                                                && !Objects.equals(
                                                        session.getAttribute("revision"),
                                                        app.revision))
                                            throw new SecurityException();
                                        return uid == 0
                                                ? Map.of("inicial", app.inicial())
                                                : app.panel();
                                    }));
        } else {
            if (id(session) == 0) {
                String modo = "entrar";
                try {
                    boolean inicial = db.lectura(s -> new Comercio(s, Map.of(), 0).inicial());
                    modo =
                            inicial
                                    ? "inicial"
                                    : "registro".equals(req.getParameter("vista"))
                                            ? "registro"
                                            : "entrar";
                } catch (RuntimeException ex) {
                    log("Error al consultar estado inicial", ex);
                }
                req.setAttribute("modo", modo);
            }
            req.getRequestDispatcher("/WEB-INF/vistas/portal.jsp").forward(req, res);
        }
    }

    private int id(HttpSession session) {
        return session.getAttribute("uid") instanceof Integer i ? i : 0;
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse res) throws IOException {
        responder(res, () -> procesar(req));
    }

    private record Acceso(int id, long revision) {}

    private Map<String, Object> procesar(HttpServletRequest req) {
        var session = req.getSession();
        if (!csrfValido(session, req)) throw new SecurityException();
        Map<String, String> p = new HashMap<>();
        req.getParameterMap()
                .forEach(
                        (k, v) -> {
                            if (v != null && v.length > 0) p.put(k, v[0]);
                        });
        String op = p.getOrDefault("accion", "");
        int uid = id(session);
        if (op.equals("salir")) {
            if (uid != 0) {
                try {
                    db.transaccion(
                            s -> {
                                new Comercio(s, Map.of(), uid)
                                        .ejecutar(
                                                "INSERT INTO auditoria_evento(id_usuario,modulo,accion,entidad,id_entidad) VALUES (?,'Portal','salir','usuario',?)",
                                                uid,
                                                uid);
                                return null;
                            });
                } catch (RuntimeException ex) {
                    log("Error al auditar cierre de sesión", ex);
                }
            }
            session.invalidate();
            return Map.of("recargar", true);
        }

        // BCrypt se ejecuta fuera de las transacciones de BD para no bloquear conexiones del pool.
        if (uid == 0 && op.equals("entrar")) {
            String llave =
                    req.getRemoteAddr()
                            + ":"
                            + p.getOrDefault("usuario", "").strip().toLowerCase(Locale.ROOT);
            verificarLimiteLogin(llave);
            Gestion.Credencial cred = db.lectura(s -> new Comercio(s, p, 0).buscarAcceso());
            if (cred == null || !Gestion.verificarClave(p.getOrDefault("clave", ""), cred.hash())) {
                registrarFalloLogin(llave);
                throw new IllegalArgumentException("Usuario o contraseña incorrectos.");
            }
            intentosFallidos.remove(llave);
            Acceso login =
                    db.transaccion(
                            s -> {
                                var app = new Comercio(s, Map.of(), cred.id());
                                app.ejecutar(
                                        "INSERT INTO auditoria_evento(id_usuario,modulo,accion,entidad,id_entidad) VALUES (?,'Portal','entrar','usuario',?)",
                                        cred.id(),
                                        cred.id());
                                return new Acceso(cred.id(), app.revision);
                            });
            establecerSesion(req, session, login);
            return Map.of("recargar", true);
        }

        if (uid != 0 && op.equals("cambiarClave")) {
            Gestion.Credencial cred =
                    db.lectura(
                            s -> {
                                var app = new Comercio(s, Map.of(), uid);
                                if (!Objects.equals(session.getAttribute("revision"), app.revision))
                                    throw new SecurityException();
                                return app.credencialActual();
                            });
            String claveActual = p.getOrDefault("claveActual", "");
            String claveNueva = p.getOrDefault("claveNueva", "");
            if (!Gestion.verificarClave(claveActual, cred.hash()))
                throw new IllegalArgumentException("La contraseña actual no es correcta.");
            if (claveActual.equals(claveNueva))
                throw new IllegalArgumentException("La nueva contraseña debe ser distinta a la actual.");
            String hashNuevo = Gestion.hashearClave(claveNueva);
            long nuevaRevision =
                    db.transaccion(
                            s -> {
                                var app = new Comercio(s, Map.of(), uid);
                                if (!Objects.equals(session.getAttribute("revision"), app.revision))
                                    throw new SecurityException();
                                long rev = app.actualizarClave(hashNuevo);
                                app.ejecutar(
                                        "INSERT INTO auditoria_evento(id_usuario,modulo,accion,entidad,id_entidad) VALUES (?,'Portal','cambiarClave','usuario',?)",
                                        uid,
                                        uid);
                                return rev;
                            });
            req.changeSessionId();
            session.setAttribute("revision", nuevaRevision);
            session.setAttribute("csrf", UUID.randomUUID().toString());
            return Map.of("recargar", true);
        }

        String hashPrecalculado = null;
        if ((uid == 0 && (op.equals("inicial") || op.equals("registro")))
                || (uid != 0
                        && (op.equals("usuario")
                                || (op.equals("cliente")
                                        && "0".equals(p.getOrDefault("id", "0")))))) {
            hashPrecalculado = Gestion.hashearClave(p.getOrDefault("clave", ""));
        }
        final String hashFinal = hashPrecalculado;

        var respuesta = new LinkedHashMap<String, Object>();
        Acceso login =
                db.transaccion(
                        s -> {
                            var app = new Comercio(s, p, uid);
                            if (hashFinal != null) app.prepararClaveHash(hashFinal);
                            if (uid == 0) {
                                int cuenta =
                                        switch (op) {
                                            case "inicial", "registro" ->
                                                    app.crearCuenta(op, hashFinal);
                                            default -> throw new SecurityException();
                                        };
                                app.ejecutar(
                                        "INSERT INTO auditoria_evento(id_usuario,modulo,accion,entidad,id_entidad) VALUES (?,'Portal',?,'usuario',?)",
                                        cuenta,
                                        op,
                                        cuenta);
                                return new Acceso(
                                        cuenta, new Comercio(s, Map.of(), cuenta).revision);
                            }
                            if (!Objects.equals(session.getAttribute("revision"), app.revision))
                                throw new SecurityException();
                            ejecutarAccion(app, op, p, uid, hashFinal, respuesta);
                            return null;
                        });
        if (login != null) establecerSesion(req, session, login);
        respuesta.put("recargar", login != null);
        return respuesta;
    }

    private void establecerSesion(HttpServletRequest req, HttpSession session, Acceso login) {
        req.changeSessionId();
        session.setAttribute("uid", login.id());
        session.setAttribute("revision", login.revision());
        session.setAttribute("csrf", UUID.randomUUID().toString());
    }

    private void ejecutarAccion(
            Comercio app,
            String op,
            Map<String, String> p,
            int uid,
            String hashPrecalculado,
            Map<String, Object> respuesta) {
        String registro = op.equals("perfil") ? String.valueOf(uid) : p.getOrDefault("id", "");
        switch (op) {
            case "usuario" -> registro = String.valueOf(app.crearCuenta(op, hashPrecalculado));
            case "buscarClientes" -> {
                respuesta.put("clientes", app.buscarClientes());
                return;
            }
            case "kardex" -> {
                respuesta.put("kardex", app.kardexProducto());
                return;
            }
            case "perfil" -> app.guardarPerfil();
            case "series", "asignarRol" -> {
                app.guardar(op); // Estas acciones guardan su propio detalle de auditoría.
                return;
            }
            case "categoria",
                    "marca",
                    "producto",
                    "presentacion",
                    "estado",
                    "editarUsuario",
                    "cliente",
                    "proveedor",
                    "rol",
                    "negocio" ->
                    registro = String.valueOf(app.guardar(op));
            case "lote" -> registro = String.valueOf(app.recibir());
            case "corregirLote", "anularLote" -> app.modificarLote(op);
            case "merma" -> registro = String.valueOf(app.registrarMerma());
            case "reasignarLotes" -> app.reasignarLotes();
            case "ventaDirecta", "pedido", "pedidoWeb", "cotizar", "recotizar" -> {
                String codigo = app.emitir(op);
                respuesta.put("codigo", codigo);
                registro =
                        String.valueOf(
                                app.numero(
                                        "SELECT id_movimiento FROM movimiento WHERE codigo_documento=?",
                                        codigo));
            }
            case "fraccionar" -> app.fraccionar();
            case "ofertar", "aprobar", "devolver", "aceptar", "aceptarPagar", "rechazar" ->
                    app.cotizacion(op);
            case "preparar", "cobrar", "cobrarEntregar", "entregar", "cancelar" -> app.resolver(op);
            case "abrir", "cerrar" -> registro = String.valueOf(app.caja(op.equals("abrir")));
            default -> throw new SecurityException();
        }
        Long idEntidad = null;
        if (registro != null && registro.matches("[1-9][0-9]*")) {
            try {
                idEntidad = Long.parseLong(registro);
            } catch (NumberFormatException ignored) {
                idEntidad = null;
            }
        }
        app.ejecutar(
                "INSERT INTO auditoria_evento(id_usuario,modulo,accion,entidad,id_entidad) VALUES (?,'Portal',?,?,?)",
                uid,
                op,
                "estado".equals(op) ? p.get("tabla") : op,
                idEntidad);
    }

    private boolean esConflictoDatos(Throwable ex) {
        for (Throwable cur = ex; cur != null; cur = cur.getCause()) {
            if (cur instanceof org.hibernate.exception.ConstraintViolationException) return true;
            if (cur instanceof SQLException sql) {
                int code = sql.getErrorCode();
                if (code == 2601
                        || code == 2627
                        || code == 547
                        || code == 515) return true;
            }
        }
        return false;
    }

    private void responder(HttpServletResponse res, java.util.function.Supplier<Object> tarea)
            throws IOException {
        res.setContentType("application/json;charset=UTF-8");
        Object respuesta;
        try {
            respuesta = tarea.get();
        } catch (SecurityException ex) {
            res.setStatus(403);
            respuesta = Map.of("error", "Acceso denegado o sesión caducada. Actualiza la página.");
        } catch (NumberFormatException | java.time.DateTimeException ex) {
            res.setStatus(400);
            respuesta = Map.of("error", "Revisa las cantidades y fechas.");
        } catch (IllegalArgumentException ex) {
            res.setStatus(400);
            respuesta = Map.of("error", ex.getMessage());
        } catch (RuntimeException ex) {
            log("Error de persistencia", ex);
            if (esConflictoDatos(ex)) {
                res.setStatus(409);
                respuesta =
                        Map.of(
                                "error",
                                "No se guardó la operación porque entra en conflicto con un registro existente.");
            } else {
                res.setStatus(500);
                respuesta =
                        Map.of(
                                "error",
                                "Ocurrió un error interno en el servidor. Revisa la conexión a la base de datos.");
            }
        }
        json.writeValue(res.getOutputStream(), respuesta);
    }
}
