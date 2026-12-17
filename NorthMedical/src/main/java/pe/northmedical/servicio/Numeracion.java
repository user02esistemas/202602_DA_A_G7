package pe.northmedical.servicio;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import pe.northmedical.datos.Consultas;

import java.util.*;
import java.math.BigDecimal;

/** Series internas. El último evento de configuración contiene el conjunto completo.
 * El número utilizado se obtiene siempre de la venta, dentro de la transacción de cobro. */
final class Numeracion extends Consultas {
    enum Tipo {
        BOLETA("B001"), FACTURA("F001"), NOTA_VENTA("NV01");
        final String inicial;
        Tipo(String inicial) { this.inicial = inicial; }
    }
    record Serie(String serie, int inicio) {}
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final int LIMITE = 99999999;
    Numeracion(EntityManager em) { super(em); }

    // Tanto el guardado como las cajas toman este bloqueo hasta confirmar o revertir.
    private void bloquear() {
        numero("SELECT id_operacion FROM operacion WITH (UPDLOCK,HOLDLOCK) WHERE codigo='VENTA'");
    }

    static Serie validar(Tipo tipo, String serie, String inicio) {
        String s = serie.strip().toUpperCase(Locale.ROOT);
        if (!s.matches(tipo.inicial.substring(0,1) + "[A-Z0-9]{3}"))
            throw new IllegalArgumentException("Serie inválida. Usa cuatro caracteres, por ejemplo " + tipo.inicial + ".");
        if (!inicio.matches("[0-9]{1,8}") || Integer.parseInt(inicio) < 1)
            throw new IllegalArgumentException("El número inicial debe estar entre 1 y 99999999.");
        return new Serie(s, Integer.parseInt(inicio));
    }

    static String formatear(long numero) {
        if (numero < 1 || numero > LIMITE)
            throw new IllegalArgumentException("La serie está agotada. Selecciona una nueva en Configuración.");
        return String.format(Locale.ROOT, "%08d", numero);
    }

    private Map<Tipo,Serie> actuales() {
        var evento = lista("""
                SELECT TOP 1 detalle_cambio datos FROM auditoria_evento
                WHERE modulo='Configuracion' AND accion='series' AND entidad='comprobantes'
                ORDER BY id_auditoria DESC
                """);
        if (evento.isEmpty()) {
            var inicial = new EnumMap<Tipo,Serie>(Tipo.class);
            for (Tipo t : Tipo.values()) inicial.put(t,new Serie(t.inicial,1));
            return inicial;
        }
        try {
            return JSON.readValue((String)evento.get(0).get("datos"),
                    JSON.getTypeFactory().constructMapType(EnumMap.class, Tipo.class, Serie.class));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Error al leer las series registradas.", e);
        }
    }

    private long ultimo(Tipo tipo, String serie) {
        var dato = fila("""
                SELECT COALESCE(MAX(TRY_CONVERT(bigint,numero_comprobante)),0) ultimo
                FROM movimiento WHERE tipo_comprobante=? AND serie=?
                """,tipo.name(),serie);
        return ((Number)dato.get("ultimo")).longValue();
    }

    List<Map<String,Object>> consultar() {
        var config = actuales();
        var resultado = new ArrayList<Map<String,Object>>();
        for (Tipo tipo : Tipo.values()) {
            Serie s = config.get(tipo);
            long n = ultimo(tipo, s.serie());
            long proximo = n == 0 ? s.inicio() : n+1;
            resultado.add(Map.of("tipo",tipo.name(),"serie",s.serie(),"inicio",s.inicio(),
                    "ultimo",n,"siguiente",n >= LIMITE ? "" : formatear(proximo)));
        }
        return resultado;
    }

    void configurar(Gestion g) {
        g.exigir();
        bloquear();
        var config = actuales();
        for (Tipo tipo : Tipo.values()) {
            Serie anterior = config.get(tipo);
            if (!anterior.serie().equals(g.valor("actual"+tipo)) ||
                    !String.valueOf(anterior.inicio()).equals(g.valor("base"+tipo)))
                throw new IllegalArgumentException("Otro administrador actualizó las series. Actualiza la página.");
            Serie nueva = validar(tipo,g.valor("serie"+tipo),g.valor("inicio"+tipo));
            if (!anterior.equals(nueva) && ultimo(tipo,nueva.serie()) > 0)
                throw new IllegalArgumentException("La serie " + nueva.serie() + " ya se utilizó. Elige una nueva.");
            config.put(tipo,nueva);
        }
        try {
            ejecutar("""
                    INSERT INTO auditoria_evento(id_usuario,modulo,accion,entidad,detalle_cambio)
                    VALUES (?,'Configuracion','series','comprobantes',?)
                    """,g.uid,JSON.writeValueAsString(config));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("No se pudo guardar la numeración.",e);
        }
    }

    record Receptor(String receptor, String tipo, String numero) {
        Tipo comprobante() { return "RUC".equals(tipo) ? Tipo.FACTURA : Tipo.BOLETA; }

        String json() {
            try {
                return JSON.writeValueAsString(this);
            } catch (JsonProcessingException e) {
                throw new IllegalStateException("No se pudo guardar el receptor del comprobante.", e);
            }
        }

        static Receptor leer(String valor) {
            try {
                Receptor r = JSON.readValue(valor, Receptor.class);
                if (r == null || r.receptor() == null || r.numero() == null || r.tipo() == null)
                    throw new IllegalArgumentException("Datos del comprobante incompletos.");
                return r;
            } catch (JsonProcessingException e) {
                throw new IllegalArgumentException("Vuelve a ingresar los datos del comprobante.");
            }
        }

        Receptor protegerDocumentoPersonal() {
            if (numero.isBlank() || "RUC".equals(tipo)) return this;
            return new Receptor(receptor,tipo,"****"+numero.substring(Math.max(0,numero.length()-4)));
        }

        void validar(BigDecimal total) {
            validar(total,false);
        }

        void validar(BigDecimal total, boolean guardadoDeCuenta) {
            if (numero == null || tipo == null || receptor == null)
                throw new IllegalArgumentException("Completa los datos del comprobante.");
            if (!receptor.isBlank() && (receptor.length()>201 || receptor.chars().noneMatch(Character::isLetter)))
                throw new IllegalArgumentException("Revisa el nombre del comprador.");
            if (numero.isBlank() && tipo.isBlank()) {
                if (total.compareTo(BigDecimal.valueOf(700)) > 0)
                    throw new IllegalArgumentException("Para importes mayores a S/ 700 identifica al comprador.");
                return;
            }
            boolean protegido = guardadoDeCuenta && Set.of("DNI","CE","PASAPORTE").contains(tipo)
                    && numero.matches("[*]{4}[A-Z0-9-]{1,4}");
            if (!protegido && !Gestion.documentoValido(tipo, numero))
                throw new IllegalArgumentException("Revisa el número de documento del comprador.");
            if ("RUC".equals(tipo)) Gestion.validarRuc(numero.startsWith("20"),numero);
            if (receptor.isBlank())
                throw new IllegalArgumentException("Completa el nombre o razón social del comprador.");
        }
    }

    static Receptor manual(Gestion g, BigDecimal total) {
        String opcion = g.valor("comprobantePos");
        String numero = g.valor("numeroPos").toUpperCase(Locale.ROOT);
        String nombre = g.valor("nombrePos").replaceAll("\\s+", " ");
        String tipo = g.valor("documentoPos");
        if ("FACTURA".equals(opcion)) tipo = "RUC";
        else if ("BOLETA".equals(opcion)) {
            if (numero.isEmpty() && nombre.isEmpty()) tipo = "";
            else if (!Set.of("DNI","CE","PASAPORTE").contains(tipo))
                throw new IllegalArgumentException("Selecciona un documento personal para la boleta.");
        } else throw new IllegalArgumentException("Selecciona boleta o factura.");
        Receptor r = new Receptor(nombre,tipo,numero);
        r.validar(total);
        return r;
    }

    // Solo el alta permite elegir el receptor. Los pedidos pendientes conservan
    // la decisión incluso si después cambia el perfil de la cuenta vinculada.
    private Receptor elegir(Gestion g, Object cliente, BigDecimal total) {
        String opcion = g.valor("comprobantePos");
        if ("CLIENTE".equals(g.rol)) {
            if (!opcion.isEmpty()) throw new IllegalArgumentException("Revisa los datos de tu cuenta.");
            opcion = "CUENTA";
        }
        if (!"CUENTA".equals(opcion)) return manual(g, total);
        if (cliente == null) throw new IllegalArgumentException("Selecciona una cuenta.");
        var datos = fila("""
            SELECT COALESCE(razon_social,CONCAT_WS(' ',nombres,apellidos)) receptor,
                tipo_persona tipoPersona,tipo_documento tipo,numero_documento numero
            FROM persona WITH (HOLDLOCK) WHERE id_persona=?
            """, cliente);
        String documento = Objects.toString(datos.get("numero"), "");
        boolean empresa = "JURIDICA".equals(datos.get("tipoPersona"));
        String tipo = Objects.toString(datos.get("tipo"),"");
        if (empresa && (!"RUC".equals(tipo) || !Gestion.rucCompatible(true,documento)))
            throw new IllegalArgumentException("Completa el RUC de la empresa antes de cobrar.");
        if ("RUC".equals(tipo)) Gestion.validarRuc(empresa,documento);
        if (documento.isBlank() && total.compareTo(BigDecimal.valueOf(700)) > 0)
            throw new IllegalArgumentException("Completa el documento del comprador antes de confirmar el pedido.");
        var receptor = new Receptor(Objects.toString(datos.get("receptor"),""),tipo,documento);
        receptor.validar(total);
        if (!g.valor("tipoPrevisto").isEmpty() && !receptor.comprobante().name().equals(g.valor("tipoPrevisto")))
            throw new IllegalArgumentException("Cambió el documento de la cuenta. Actualiza y revisa el comprobante.");
        return receptor.protegerDocumentoPersonal();
    }

    void fijarPedido(Gestion g, int pedido, Object cliente, BigDecimal total) {
        Receptor receptor = elegir(g, cliente, total);
        if (ejecutar("""
                UPDATE movimiento SET observaciones=? WHERE id_movimiento=? AND estado='PENDIENTE'
                AND observaciones IS NULL AND canal IN ('COMERCIAL','WEB')
                """, receptor.json(), pedido) != 1)
            throw new IllegalStateException("No se pudo guardar el comprobante del pedido.");
    }

    static void comprobarSeleccion(String opcion, boolean contieneDatos) {
        if ((!opcion.isEmpty() && !"PEDIDO".equals(opcion)) || contieneDatos)
            throw new IllegalArgumentException("El pedido ya tiene un comprobante definido. Actualiza Caja.");
    }

    private Receptor resolver(Gestion g, int pedido, Object cliente, BigDecimal total, boolean desdeCaja) {
        if (!desdeCaja) return elegir(g, cliente, total);
        // El pedido ya está bloqueado por Comercio.resolver. Se consulta siempre,
        // incluso si se omite el selector o se intenta enviar otro receptor.
        var datos = fila("""
                SELECT CASE WHEN JSON_VALUE(CASE WHEN ISJSON(observaciones)=1 THEN observaciones END,
                        '$.receptor') IS NOT NULL THEN observaciones END receptor
                FROM movimiento WHERE id_movimiento=?
                """, pedido);
        if (datos.get("receptor") instanceof String json) {
            comprobarSeleccion(g.valor("comprobantePos"), !g.valor("numeroPos").isEmpty()
                    || !g.valor("nombrePos").isEmpty() || !g.valor("documentoPos").isEmpty());
            Receptor receptor = Receptor.leer(json);
            receptor.validar(total, cliente != null);
            return receptor;
        }
        // Compatibilidad con reservas anteriores que nunca eligieron comprobante.
        return elegir(g, cliente, total);
    }

    void asignar(int venta, int pedido, Object cliente, BigDecimal total, Gestion g, boolean desdeCaja) {
        Receptor datos = resolver(g,pedido,cliente,total,desdeCaja);
        Tipo tipo = datos.comprobante();
        String receptor = datos.receptor().isBlank() ? new Receptor("Público general","","").json() : datos.json();
        bloquear();
        Serie s = actuales().get(tipo);
        long ultimo = ultimo(tipo,s.serie());
        String numero = formatear(ultimo == 0 ? s.inicio() : ultimo+1);
        if (ejecutar("""
                UPDATE movimiento SET tipo_comprobante=?,serie=?,numero_comprobante=?,
                    observaciones=COALESCE(observaciones,?)
                WHERE id_movimiento=? AND tipo_comprobante IS NULL
                """,tipo.name(),s.serie(),numero,receptor,venta) != 1)
            throw new IllegalStateException("La venta ya tiene un comprobante.");
    }
}
