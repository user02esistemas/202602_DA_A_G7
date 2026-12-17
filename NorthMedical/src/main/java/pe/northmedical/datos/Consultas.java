package pe.northmedical.datos;

import org.hibernate.Session;

import java.sql.*;
import java.util.*;

// El mismo contexto transaccional de Hibernate cubre la entidad y los movimientos de inventario.
public class Consultas {
    protected final Session sesion;

    public Consultas(Session sesion) {
        this.sesion = sesion;
    }

    private PreparedStatement preparar(Connection c, String sql, Object[] args)
            throws SQLException {
        PreparedStatement st = c.prepareStatement(sql);
        for (int i = 0; i < args.length; i++) st.setObject(i + 1, args[i]);
        return st;
    }

    public int ejecutar(String sql, Object... args) {
        return sesion.doReturningWork(
                c -> {
                    try (var st = preparar(c, sql, args)) {
                        return st.executeUpdate();
                    }
                });
    }

    public int insertar(String sql, Object... args) {
        return sesion.doReturningWork(
                c -> {
                    try (var st = c.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
                        for (int i = 0; i < args.length; i++) st.setObject(i + 1, args[i]);
                        int n = st.executeUpdate();
                        if (n != 1)
                            throw new IllegalArgumentException("No se pudo registrar el elemento.");
                        try (var rs = st.getGeneratedKeys()) {
                            if (rs.next()) return rs.getInt(1);
                        }
                        throw new IllegalStateException("No se obtuvo el identificador generado.");
                    }
                });
    }

    protected static int num(Object v) {
        return ((Number) v).intValue();
    }

    protected static boolean bool(Object v) {
        if (v instanceof Boolean b) return b;
        if (v instanceof Number n) return n.intValue() != 0;
        return false;
    }

    public List<Map<String, Object>> lista(String sql, Object... args) {
        return sesion.doReturningWork(
                c -> {
                    var filas = new ArrayList<Map<String, Object>>();
                    try (var st = preparar(c, sql, args);
                            var rs = st.executeQuery()) {
                        var md = rs.getMetaData();
                        while (rs.next()) {
                            var fila = new LinkedHashMap<String, Object>();
                            for (int i = 1; i <= md.getColumnCount(); i++)
                                fila.put(md.getColumnLabel(i), rs.getObject(i));
                            filas.add(fila);
                        }
                    }
                    return filas;
                });
    }

    public Map<String, Object> fila(String sql, Object... args) {
        var filas = lista(sql, args);
        if (filas.isEmpty()) throw new IllegalArgumentException("Registro inexistente o inactivo.");
        return filas.get(0);
    }

    public int numero(String sql, Object... args) {
        return ((Number) fila(sql, args).values().iterator().next()).intValue();
    }
}
