package pe.northmedical.controladores;

import jakarta.persistence.EntityManager;

public final class MovimientoControlador {
    private final EntityManager em;

    public MovimientoControlador(EntityManager em) {
        this.em = em;
    }

    public int buscarId(String codigo) {
        return em.createQuery(
                        "SELECT m.idMovimiento FROM Movimiento m WHERE m.codigoDocumento = :codigo",
                        Integer.class)
                .setParameter("codigo", codigo)
                .getSingleResult();
    }
}
