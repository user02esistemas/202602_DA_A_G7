package pe.northmedical.controladores;

import jakarta.persistence.EntityManager;
import pe.northmedical.entidades.AuditoriaEvento;

public final class AuditoriaControlador {
    private final EntityManager em;

    public AuditoriaControlador(EntityManager em) {
        this.em = em;
    }

    public void registrar(int usuario, String accion, String entidad, Long idEntidad) {
        AuditoriaEvento evento = new AuditoriaEvento();
        evento.setIdUsuario(usuario);
        evento.setModulo("Portal");
        evento.setAccion(accion);
        evento.setEntidad(entidad);
        evento.setIdEntidad(idEntidad);
        em.persist(evento);
    }

    public void registrarAcceso(int usuario, String accion) {
        registrar(usuario, accion, "usuario", (long) usuario);
    }
}
