package pe.northmedical.servicio;

import org.hibernate.Session;
import org.mindrot.jbcrypt.BCrypt;

import pe.northmedical.datos.Consultas;
import pe.northmedical.modelo.*;

import java.math.BigDecimal;
import java.util.*;

public class Gestion extends Consultas {
    protected final Map<String, String> p;
    protected final int uid;
    protected final String rol;
    public final long revision;
    private String claveHashPrecalculada;

    public void prepararClaveHash(String hash) {
        this.claveHashPrecalculada = hash;
    }

    public Gestion(Session s, Map<String, String> params, int id) {
        super(s);
        p = params;
        uid = id;
        if (id == 0) {
            rol = "";
            revision = 0;
            return;
        }
        var perfiles =
                lista(
                        """
            SELECT TOP 1 r.nombre,u.revision_sesion FROM usuario u JOIN usuario_rol ur ON ur.id_persona=u.id_persona
            JOIN rol r ON r.id_rol=ur.id_rol JOIN persona p ON p.id_persona=u.id_persona
            LEFT JOIN cliente c ON c.id_persona=u.id_persona
            WHERE u.id_persona=? AND u.activo=1 AND r.activo=1 AND p.activo=1 AND (r.nombre<>'CLIENTE' OR c.activo=1)
            ORDER BY CASE WHEN r.nombre='ADMINISTRADOR' THEN 0 ELSE 1 END,r.id_rol
            """,
                        id);
        if (perfiles.isEmpty()) throw new SecurityException();
        rol = (String) perfiles.get(0).get("nombre");
        revision = ((Number) perfiles.get(0).get("revision_sesion")).longValue();
    }

    protected boolean puede(String... roles) {
        return rol.equals("ADMINISTRADOR") || Arrays.asList(roles).contains(rol);
    }

    protected void exigir(String... roles) {
        if (!puede(roles)) throw new SecurityException();
    }

    protected String valor(String k) {
        return p.getOrDefault(k, "").strip();
    }

    protected String campo(String k, int max) {
        String v = valor(k);
        if (v.isBlank() || v.length() > max)
            throw new IllegalArgumentException("Revisa el campo " + k + ".");
        return v;
    }

    protected int entero(String k) {
        int n = Integer.parseInt(campo(k, 9));
        if (n < 0) throw new IllegalArgumentException("Número inválido.");
        return n;
    }

    protected BigDecimal monto(String k) {
        String v = campo(k, 12);
        if (!v.matches("[0-9]{1,9}([.][0-9]{1,2})?"))
            throw new IllegalArgumentException("Importe inválido.");
        return new BigDecimal(v);
    }

    public boolean inicial() {
        return numero("SELECT COUNT(*) FROM usuario") == 0;
    }

    public record Credencial(int id, String hash, long revision) {}

    public Credencial buscarAcceso() {
        var datos =
                lista(
                        "SELECT id_persona,password_hash,revision_sesion FROM usuario WHERE username=? AND activo=1",
                        campo("usuario", 60));
        if (datos.isEmpty()) return null;
        var fila = datos.get(0);
        return new Credencial(
                num(fila.get("id_persona")),
                (String) fila.get("password_hash"),
                ((Number) fila.get("revision_sesion")).longValue());
    }

    public Credencial credencialActual() {
        var datos =
                lista(
                        "SELECT id_persona,password_hash,revision_sesion FROM usuario WHERE id_persona=? AND activo=1",
                        uid);
        if (datos.isEmpty()) throw new SecurityException();
        var fila = datos.get(0);
        return new Credencial(
                num(fila.get("id_persona")),
                (String) fila.get("password_hash"),
                ((Number) fila.get("revision_sesion")).longValue());
    }

    public static boolean verificarClave(String clave, String hash) {
        return hash != null && BCrypt.checkpw(clave == null ? "" : clave, hash);
    }

    public static String hashearClave(String clave) {
        if (clave == null
                || clave.isBlank()
                || clave.length() < 8
                || clave.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72)
            throw new IllegalArgumentException(
                    "La contraseña requiere al menos 8 caracteres y admite hasta 72 bytes.");
        return BCrypt.hashpw(clave, BCrypt.gensalt(11));
    }

    public long actualizarClave(String hashNuevo) {
        if (uid == 0) throw new SecurityException();
        if (ejecutar(
                        "UPDATE usuario SET password_hash=?,revision_sesion=revision_sesion+1 WHERE id_persona=? AND activo=1",
                        hashNuevo,
                        uid)
                != 1) throw new SecurityException();
        return ((Number)
                        fila("SELECT revision_sesion FROM usuario WHERE id_persona=?", uid)
                                .get("revision_sesion"))
                .longValue();
    }

    public int entrar() {
        Credencial cred = buscarAcceso();
        if (cred == null || !verificarClave(p.getOrDefault("clave", ""), cred.hash()))
            throw new IllegalArgumentException("Usuario o contraseña incorrectos.");
        return cred.id();
    }

    void comprobarUsuario(String usuario, int id) {
        if (numero("SELECT COUNT(*) FROM usuario WHERE username=? AND id_persona<>?", usuario, id) > 0)
            throw new IllegalArgumentException("Ese nombre de usuario ya está en uso.");
    }

    String validarUsuario() {
        String login = campo("usuario", 60);
        if (!login.matches("[\\p{L}0-9._@-]{3,60}"))
            throw new IllegalArgumentException("Usa de 3 a 60 letras, números o símbolos . _ @ - para el usuario.");
        return login;
    }

    private static final Set<String> ROLES_EQUIPO =
            Set.of("ADMINISTRADOR", "ASESOR_COMERCIAL", "CAJERO", "ALMACENERO");

    String rolTrabajador() {
        exigir();
        String nombre = campo("rol", 50);
        if (!ROLES_EQUIPO.contains(nombre))
            throw new IllegalArgumentException("Selecciona un rol de trabajador.");
        if ("ADMINISTRADOR".equals(nombre) && !"1".equals(valor("autorizarAdmin")))
            throw new IllegalArgumentException("Confirma que deseas conceder acceso de administrador.");
        return nombre;
    }

    public int crearCuenta(String modo) {
        return crearCuenta(modo, null);
    }

    public int crearCuenta(String modo, String hashPrecalculado) {
        String tipo;
        if (modo.equals("inicial")) {
            if (numero("SELECT COUNT(*) FROM usuario WITH (TABLOCKX,HOLDLOCK)") != 0)
                throw new SecurityException();
            tipo = "ADMINISTRADOR";
        } else if (modo.equals("registro")) {
            if (inicial()) throw new SecurityException();
            tipo = "CLIENTE";
        } else {
            exigir();
            tipo = modo.equals("cliente") ? "CLIENTE" : rolTrabajador();
        }
        String login = validarUsuario();
        String hash =
                hashPrecalculado != null
                        ? hashPrecalculado
                        : claveHashPrecalculada != null
                                ? claveHashPrecalculada
                                : hashearClave(p.getOrDefault("clave", ""));
        comprobarUsuario(login, 0);
        int rid = numero("SELECT id_rol FROM rol WHERE nombre=? AND activo=1", tipo);
        int id = tipo.equals("CLIENTE") ? crearPersonaCliente() :
                insertar(
                        "INSERT INTO persona(tipo_persona,nombres,apellidos) VALUES ('NATURAL',?,?)",
                        campo("nombre", 100), campo("apellidos", 100));
        ejecutar(
                "INSERT INTO usuario(id_persona,username,password_hash) VALUES (?,?,?)",
                id,
                login,
                hash);
        ejecutar("INSERT INTO usuario_rol(id_persona,id_rol) VALUES (?,?)", id, rid);
        if (tipo.equals("CLIENTE")) ejecutar("INSERT INTO cliente(id_persona) VALUES (?)", id);
        return id;
    }

    String contacto(String clave, int max) {
        if (!p.containsKey(clave)) throw new IllegalArgumentException("Faltan datos de contacto.");
        String v = valor(clave);
        if (v.length() > max)
            throw new IllegalArgumentException(
                    "El campo " + clave + " admite hasta " + max + " caracteres.");
        return v.isEmpty() ? null : v;
    }

    record Contactos(String correo, String telefono, String direccion) {}

    Contactos contactos() {
        String correo = contacto("correo", 150),
                telefono = contacto("telefono", 30),
                direccion = contacto("direccion", 250);
        if (correo != null && !correo.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))
            throw new IllegalArgumentException("Ingresa un correo electrónico válido.");
        if (telefono != null
                && (!telefono.matches("\\+?[0-9 ()-]+")
                        || telefono.replaceAll("\\D", "").length() < 6))
            throw new IllegalArgumentException("Revisa el número de teléfono.");
        return new Contactos(correo, telefono, direccion);
    }

    // Comparamos solo los campos que esta pantalla puede sobrescribir.
    private static final List<String> FICHA = List.of("tipoPersona","nombres","apellidos","razonSocial",
            "tipoDocumento","documento","correo","telefono","direccion");
    static String versionFicha(Map<String,Object> ficha, boolean admin) {
        var campos = new ArrayList<>(FICHA);
        if (admin) campos.addAll(List.of("usuario","tipoCliente","observaciones"));
        try {
            var hash = java.security.MessageDigest.getInstance("SHA-256");
            for (String campo : campos) {
                String valor = Objects.toString(ficha.get(campo), "");
                hash.update((valor.length()+":"+valor).getBytes(java.nio.charset.StandardCharsets.UTF_8));
            }
            return HexFormat.of().formatHex(hash.digest());
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private Map<String,Object> validarEdicion(int id, String tipo) {
        var actual = fila("""
                SELECT p.tipo_persona tipoPersona,p.nombres,p.apellidos,p.razon_social razonSocial,
                    p.tipo_documento tipoDocumento,p.numero_documento documento,p.correo,p.telefono,
                    p.direccion,u.username usuario,c.tipo_cliente tipoCliente,c.observaciones
                FROM usuario u WITH (UPDLOCK,HOLDLOCK)
                JOIN persona p WITH (UPDLOCK,HOLDLOCK) ON u.id_persona=p.id_persona
                JOIN cliente c WITH (UPDLOCK,HOLDLOCK) ON c.id_persona=p.id_persona WHERE u.id_persona=?
                """,id);
        if (!tipo.equals(actual.get("tipoPersona")))
            throw new IllegalArgumentException("El tipo de persona no corresponde a esta cuenta.");
        if (!versionFicha(actual,"ADMINISTRADOR".equals(rol)).equals(valor("versionFicha")))
            throw new IllegalArgumentException("La ficha cambió desde que la abriste. Actualiza la página y revisa los datos antes de guardar.");
        return actual;
    }

    static boolean rucCompatible(boolean empresa, String ruc) {
        return ruc.matches(empresa ? "20[0-9]{9}" : "1[057][0-9]{9}");
    }

    static void validarRuc(boolean empresa, String numeroDoc) {
        if (!rucCompatible(empresa,numeroDoc))
            throw new IllegalArgumentException(empresa
                    ? "El RUC de la empresa debe tener 11 dígitos y empezar con 20."
                    : "El RUC personal debe tener 11 dígitos y empezar con 10, 15 o 17.");
    }

    private String datoFijo(Map<String,Object> actual, String clave) {
        String guardado = Objects.toString(actual.get(clave),"");
        if (p.containsKey(clave) && !guardado.equals(p.get(clave)))
            throw new IllegalArgumentException("La identidad registrada solo puede corregirse en Administración.");
        return guardado;
    }

    // En fichas antiguas los apellidos podían venir dentro del campo nombres.
    static boolean conservaNombre(String original, String nombres, String apellidos) {
        String antes = original.strip().replaceAll("\\s+"," ");
        return antes.isEmpty() || antes.equals(nombres)
                || antes.equals((nombres+" "+apellidos).replaceAll("\\s+"," "));
    }

    static boolean documentoValido(String tipo, String numero) {
        return switch (tipo) {
            case "DNI" -> numero.matches("[0-9]{8}");
            case "RUC" -> numero.matches("[0-9]{11}");
            case "CE", "PASAPORTE" -> numero.length() <= 20 && numero.matches("[A-Z0-9]+(-[A-Z0-9]+)*");
            default -> false;
        };
    }

    private record DatosCliente(
            String tipo, String nombres, String apellidos, String razon,
            String tipoDocumento, String documento, Contactos contacto) {}

    private DatosCliente datosCliente(int id) {
        String tipo = campo("tipoPersona", 15);
        boolean empresa = "JURIDICA".equals(tipo);
        if (!empresa && !"NATURAL".equals(tipo))
            throw new IllegalArgumentException("Elige persona natural o empresa.");
        Map<String,Object> actual = id == 0 ? Map.of() : validarEdicion(id,tipo);
        boolean perfil = id != 0 && "CLIENTE".equals(rol);
        boolean conDocumento = !Objects.toString(actual.get("documento"),"").isBlank();
        boolean documentoFijo = perfil && conDocumento;
        if (!documentoFijo && (!p.containsKey("documento") || (!empresa && !p.containsKey("tipoDocumento"))))
            throw new IllegalArgumentException("Revisa los datos de identificación.");

        String nombres = null, apellidos = null, razon = null;
        if (empresa) {
            razon = perfil && !Objects.toString(actual.get("razonSocial"),"").isBlank()
                    ? datoFijo(actual,"razonSocial") : campo("razonSocial",200);
        } else if (perfil && !Objects.toString(actual.get("apellidos"),"").isBlank()) {
            nombres = datoFijo(actual,"nombres");
            apellidos = datoFijo(actual,"apellidos");
        } else {
            nombres = campo("nombres",100);
            apellidos = campo("apellidos",100);
            if (perfil && !conservaNombre(Objects.toString(actual.get("nombres"),""),nombres,apellidos))
                throw new IllegalArgumentException("Conserva el nombre registrado. Administración puede corregirlo.");
        }
        Contactos c = contactos();
        if (c.correo() == null || c.telefono() == null)
            throw new IllegalArgumentException("Completa el correo y el teléfono.");

        if (c.telefono().replaceAll("\\D","").length() > 15)
            throw new IllegalArgumentException("El teléfono admite hasta 15 dígitos.");
        if (documentoFijo)
            return new DatosCliente(tipo,nombres,apellidos,razon,datoFijo(actual,"tipoDocumento"),
                    datoFijo(actual,"documento"),c);
        String numeroDoc = valor("documento").toUpperCase(Locale.ROOT);
        String clase = empresa ? "RUC" : valor("tipoDocumento");
        if (empresa && p.containsKey("tipoDocumento") && !"RUC".equals(valor("tipoDocumento")))
            throw new IllegalArgumentException("Una empresa debe registrar su RUC.");
        if (!empresa && numeroDoc.isEmpty()) {
            if (conDocumento || !clase.isEmpty())
                throw new IllegalArgumentException("Completa el número de documento.");
            clase = null;
            numeroDoc = null;
        } else {
            if ("RUC".equals(clase)) validarRuc(empresa, numeroDoc);
            if (!documentoValido(clase, numeroDoc))
                throw new IllegalArgumentException("Revisa el tipo y número de documento.");
            if (numero("""
                    SELECT COUNT(*) FROM persona
                    WHERE tipo_documento=? AND numero_documento=? AND id_persona<>?
                    """, clase, numeroDoc, id) > 0)
                throw new IllegalArgumentException("El documento ya está registrado.");
        }
        return new DatosCliente(tipo, nombres, apellidos, razon, clase, numeroDoc, c);
    }

    private int crearPersonaCliente() {
        var d = datosCliente(0);
        var c = d.contacto();
        return insertar("""
                INSERT INTO persona(tipo_persona,nombres,apellidos,razon_social,tipo_documento,
                    numero_documento,correo,telefono,direccion)
                VALUES (?,?,?,?,?,?,?,?,?)
                """, d.tipo(), d.nombres(), d.apellidos(), d.razon(), d.tipoDocumento(),
                d.documento(), c.correo(), c.telefono(), c.direccion());
    }

    void actualizarPersonaCliente(int id) {
        var d = datosCliente(id);
        var c = d.contacto();
        int n = ejecutar("""
                UPDATE p SET nombres=?, apellidos=?, razon_social=?,
                    tipo_documento=?, numero_documento=?, correo=?, telefono=?, direccion=? FROM persona p JOIN cliente c ON c.id_persona=p.id_persona WHERE p.id_persona=? AND (1=? OR (c.activo=1 AND p.activo=1))
                """, d.nombres(), d.apellidos(), d.razon(), d.tipoDocumento(), d.documento(),
                c.correo(), c.telefono(), c.direccion(), id, "ADMINISTRADOR".equals(rol) ? 1 : 0);
        if (n != 1) throw new IllegalArgumentException("No se pudo actualizar el cliente.");
    }

    public void guardarPerfil() {
        if (!"CLIENTE".equals(rol)) throw new SecurityException();
        actualizarPersonaCliente(uid);
    }

    protected BigDecimal porcentajeIgv() {
        var filas = lista("SELECT porcentaje_igv igv FROM configuracion_sistema WHERE id_configuracion=1");
        if (filas.isEmpty() || filas.get(0).get("igv") == null) return new BigDecimal("18.00");
        return (BigDecimal) filas.get(0).get("igv");
    }

    public int guardar(String accion) {
        exigir();
        String entidad = accion.equals("estado") ? valor("tabla") : accion;
        if (Set.of("categoria", "marca", "producto", "presentacion").contains(entidad))
            return new Catalogo(sesion, this).guardar(accion);
        return new Administracion(sesion, this).guardar(accion);
    }

    /** Búsqueda bajo demanda para caja y cotizaciones. No expone el documento completo. */
    public List<Map<String,Object>> buscarClientes() {
        exigir("CAJERO","ASESOR_COMERCIAL");
        String q = campo("consulta", 80).replaceAll("\\s+", " ");
        if (q.length() < 2) return List.of();
        int pagina = entero("pagina");
        if (pagina < 1 || pagina > 1000000) throw new IllegalArgumentException("Página inválida.");
        String[] palabras = q.split(" ", 8);
        var args = new ArrayList<Object>();
        for (String palabra : palabras) {
            String literal = palabra.replace("~","~~").replace("%","~%")
                    .replace("_","~_").replace("[","~[");
            args.add("%" + literal + "%");
        }
        args.add(q);
        args.add(q);
        args.add(q);
        args.add((pagina-1)*5);
        String filtro = String.join(" AND ", Collections.nCopies(palabras.length,
                "texto COLLATE Latin1_General_100_CI_AI LIKE ? ESCAPE '~'"));
        return lista("""
                WITH activos AS (
                    SELECT c.id_persona id,u.username usuario,p.numero_documento documento,
                           p.tipo_documento tipoDocumento,
                           COALESCE(p.razon_social,CONCAT_WS(' ',p.nombres,p.apellidos)) nombre,
                           CONCAT_WS(' ',p.razon_social,p.nombres,p.apellidos,u.username,p.numero_documento) texto
                    FROM cliente c JOIN persona p ON p.id_persona=c.id_persona
                    JOIN usuario u ON u.id_persona=c.id_persona
                    WHERE c.activo=1 AND u.activo=1 AND p.activo=1
                )
                SELECT id,nombre,usuario,tipoDocumento,RIGHT(documento,4) finalDoc FROM activos
                WHERE %s
                ORDER BY CASE WHEN documento=? THEN 0 WHEN usuario=? THEN 1 WHEN nombre=? THEN 2 ELSE 3 END,
                         nombre,id
                OFFSET ? ROWS FETCH NEXT 6 ROWS ONLY
                """.formatted(filtro), args.toArray());
    }



    // Solo el flujo de efectivo modifica el saldo físico del turno.
    protected static final String RESUMEN_CAJA =
            """
        SELECT TOP 1 s.id_sesion_caja id,s.monto_inicial inicial,s.efectivo_contado contado,
          CONVERT(varchar(16),s.fecha_cierre,120) cierre, COUNT(d.id_movimiento) operaciones,
          COALESCE(SUM(CASE WHEN m.nombre='EFECTIVO' THEN IIF(d.tipo_flujo='INGRESO',d.monto,-d.monto) ELSE 0 END),0) cobros,
          COALESCE(SUM(CASE WHEN m.nombre<>'EFECTIVO' THEN IIF(d.tipo_flujo='INGRESO',d.monto,-d.monto) ELSE 0 END),0) digitales
        FROM sesion_caja s LEFT JOIN movimiento_dinero d ON d.id_sesion_caja=s.id_sesion_caja AND d.estado='CONFIRMADO'
        LEFT JOIN metodo_pago m ON m.id_metodo_pago=d.id_metodo_pago
        WHERE s.id_cajero=? AND s.estado=? GROUP BY s.id_sesion_caja,s.monto_inicial,s.efectivo_contado,s.fecha_cierre
        ORDER BY s.id_sesion_caja DESC
        """;

    public Map<String, Object> panel() {
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("rol", rol);
        if (!rol.equals("CLIENTE"))
            d.put(
                    "nombre",
                    fila("SELECT CONCAT_WS(' ',nombres,apellidos) nombre FROM persona WHERE id_persona=?", uid).get("nombre"));
        d.put(
                "categorias",
                sesion.createQuery("from Categoria order by nombre", Categoria.class).list());
        d.put("marcas", sesion.createQuery("from Marca order by nombre", Marca.class).list());
        String filtro =
                puede("ALMACENERO")
                        ? ""
                        : " AND p.activo=1 AND c.activo=1 AND COALESCE(m.activo,1)=1 AND p.visible_web=1";
        d.put(
                "productos",
                lista(
                        """
            SELECT p.id_producto id,p.nombre,p.codigo_producto codigo,p.descripcion,p.imagen_url imagen,p.id_categoria categoria,
            p.id_marca marca,p.stock_minimo_unidades minimo,p.controla_vencimiento vence,p.activo,
            b.precio_venta precio, c.nombre grupo, m.nombre fabricante
            FROM producto p JOIN categoria c ON p.id_categoria=c.id_categoria LEFT JOIN marca m ON m.id_marca=p.id_marca
            JOIN producto_presentacion b ON b.id_producto=p.id_producto AND b.es_base=1 AND b.activo=1 WHERE 1=1
            """
                                + filtro
                                + " ORDER BY p.nombre"));
        new Panel(sesion).completar(d, uid, rol, filtro);
        if (puede()) new Administracion(sesion, this).completar(d);
        if (rol.equals("CAJERO")) {
            d.put("caja", lista(RESUMEN_CAJA, uid, "ABIERTA"));
            d.put("ultimoCierre", lista(RESUMEN_CAJA, uid, "CERRADA"));
        }
        return d;
    }
}
