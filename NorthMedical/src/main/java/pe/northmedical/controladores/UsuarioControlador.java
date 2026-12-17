package pe.northmedical.controladores;

import jakarta.persistence.EntityManager;
import pe.northmedical.entidades.Usuario;
import pe.northmedical.entidades.Persona;
import pe.northmedical.entidades.UsuarioRol;
import pe.northmedical.entidades.Cliente;

public final class UsuarioControlador {
    private final EntityManager em;

    public UsuarioControlador(EntityManager em) {
        this.em = em;
    }

    public int insertarUsuario(Persona persona, String login, String hash, String rol) {
        Integer idRol = em.createQuery(
                        "SELECT r.id FROM Rol r WHERE r.nombre = :rol AND r.activo = true", Integer.class)
                .setParameter("rol", rol)
                .getResultList().stream().findFirst()
                .orElseThrow(() -> new IllegalArgumentException("El rol no está disponible."));

        persona.setActivo(true);
        em.persist(persona);
        int id = persona.getIdPersona();

        Usuario cuenta = new Usuario();
        cuenta.setIdPersona(id);
        cuenta.setUsername(login);
        cuenta.setPasswordHash(hash);
        cuenta.setRevisionSesion(0L);
        cuenta.setActivo(true);
        em.persist(cuenta);

        UsuarioRol asignacion = new UsuarioRol();
        asignacion.setIdPersona(id);
        asignacion.setIdRol(idRol);
        em.persist(asignacion);

        if ("CLIENTE".equals(rol)) {
            Cliente cliente = new Cliente();
            cliente.setIdPersona(id);
            cliente.setTipoCliente("MINORISTA");
            cliente.setActivo(true);
            em.persist(cliente);
        }
        // El panel consulta la cuenta con JDBC antes de confirmar la transacción.
        em.flush();
        return id;
    }

    public long cambiarClave(int id, long revision, String hash) {
        int filas = em.createQuery("""
                UPDATE Usuario u SET u.passwordHash = :hash, u.revisionSesion = u.revisionSesion + 1
                WHERE u.idPersona = :id AND u.activo = true AND u.revisionSesion = :revision
                """)
                .setParameter("id", id)
                .setParameter("hash", hash)
                .setParameter("revision", revision)
                .executeUpdate();
        if (filas != 1) throw new SecurityException();
        return revision + 1;
    }

    public Usuario buscarActivo(String usuario) {
        return em.createQuery(
                        "SELECT u FROM Usuario u WHERE u.username = :usuario AND u.activo = true",
                        Usuario.class)
                .setParameter("usuario", usuario)
                .getResultList().stream()
                .findFirst().orElse(null);
    }

    public Usuario buscarActivo(int id) {
        Usuario usuario = em.find(Usuario.class, id);
        if (usuario == null || !usuario.isActivo()) throw new SecurityException();
        return usuario;
    }
}
