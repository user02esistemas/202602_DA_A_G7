package pe.northmedical.controladores;

import jakarta.persistence.EntityManager;
import pe.northmedical.entidades.ConfiguracionSistema;
import pe.northmedical.entidades.Rol;
import pe.northmedical.entidades.Operacion;
import pe.northmedical.entidades.MetodoPago;
import java.math.BigDecimal;
import java.util.List;

public final class ConfiguracionControlador {
    private final EntityManager em;

    public ConfiguracionControlador(EntityManager em) {
        this.em = em;
    }

    public BigDecimal obtenerIgv() {
        ConfiguracionSistema configuracion = em.find(ConfiguracionSistema.class, 1);
        return configuracion == null ? new BigDecimal("18.00") : configuracion.getPorcentajeIgv();
    }

    public void actualizarLimiteAsesor(int id, BigDecimal limite) {
        int cambios = em.createQuery("""
                UPDATE Rol r SET r.limite = :limite
                WHERE r.id = :id AND r.nombre = 'ASESOR_COMERCIAL'
                """)
                .setParameter("limite", limite)
                .setParameter("id", id)
                .executeUpdate();
        if (cambios != 1) throw new SecurityException();
    }

    public List<Rol> obtenerRolesActivos() {
        return em.createQuery("SELECT r FROM Rol r WHERE r.activo = true ORDER BY r.nombre", Rol.class)
                .getResultList();
    }

    public List<Operacion> obtenerOperaciones() {
        return em.createQuery("SELECT o FROM Operacion o ORDER BY o.descripcion", Operacion.class)
                .getResultList();
    }

    public List<MetodoPago> obtenerMedios() {
        return em.createQuery("""
                SELECT m FROM MetodoPago m WHERE m.activo = true
                AND m.nombre IN ('EFECTIVO', 'TARJETA', 'YAPE_PLIN') ORDER BY m.nombre
                """, MetodoPago.class).getResultList();
    }
}
