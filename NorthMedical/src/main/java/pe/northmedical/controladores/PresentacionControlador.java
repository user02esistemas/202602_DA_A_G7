package pe.northmedical.controladores;

import jakarta.persistence.EntityManager;
import pe.northmedical.entidades.Presentacion;

public final class PresentacionControlador {
    private final EntityManager em;

    public PresentacionControlador(EntityManager em) {
        this.em = em;
    }

    public Presentacion obtenerBase(int producto) {
        return em.createQuery(
                        "SELECT p FROM Presentacion p WHERE p.producto.id = :id AND p.base = true",
                        Presentacion.class)
                .setParameter("id", producto)
                .getSingleResult();
    }

    public Presentacion buscarPresentacion(int id) {
        Presentacion presentacion = em.find(Presentacion.class, id);
        if (presentacion == null) throw new IllegalArgumentException("No se encontró el registro.");
        return presentacion;
    }

    public void insertarPresentacion(Presentacion presentacion) {
        em.persist(presentacion);
    }

    public void cambiarEstado(Presentacion presentacion) {
        presentacion.setActivo(!presentacion.isActivo());
    }
}
