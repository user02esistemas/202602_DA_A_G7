package pe.northmedical.controladores;

import jakarta.persistence.EntityManager;
import pe.northmedical.servicio.Comercio;
import java.util.Map;

public final class PortalControlador {
    private final EntityManager em;

    public PortalControlador(EntityManager em) {
        this.em = em;
    }

    public void ejecutarAccion(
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
                registro = String.valueOf(new MovimientoControlador(em).buscarId(codigo));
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
        new AuditoriaControlador(em).registrar(
                uid,
                op,
                "estado".equals(op) ? p.get("tabla") : op,
                idEntidad);
    }
}
