package pe.northmedical.conexion;

import jakarta.persistence.*;
import java.util.HashMap;
import java.util.function.Function;

public final class Conexion implements AutoCloseable {
    private final EntityManagerFactory fabrica;

    public Conexion() {
        String bd = System.getenv().getOrDefault("NM_DATABASE", "NorthMedicalDB");
        if (!bd.matches("NorthMedicalDB(_Test_[a-zA-Z0-9]+)?"))
            throw new IllegalArgumentException("Base incorrecta");
        String url =
                "jdbc:sqlserver://localhost:1433;databaseName="
                        + bd
                        + ";encrypt=true;trustServerCertificate=true;loginTimeout=6;applicationName=NorthMedical";
        var opciones = new HashMap<String, String>();
        String clave = System.getenv("NM_SQL_PASSWORD");
        if (clave == null) {
            url += ";integratedSecurity=true";
        } else {
            opciones.put("jakarta.persistence.jdbc.user",
                    System.getenv().getOrDefault("NM_SQL_USER", System.getProperty("user.name")));
            opciones.put("jakarta.persistence.jdbc.password", clave);
        }
        opciones.put("jakarta.persistence.jdbc.url", url);
        fabrica = Persistence.createEntityManagerFactory("NorthMedicalPU", opciones);
    }

    public <T> T lectura(Function<EntityManager, T> accion) {
        try (EntityManager em = fabrica.createEntityManager()) {
            em.setFlushMode(FlushModeType.COMMIT);
            return accion.apply(em);
        }
    }

    public <T> T transaccion(Function<EntityManager, T> accion) {
        try (EntityManager em = fabrica.createEntityManager()) {
            EntityTransaction tx = em.getTransaction();
            tx.begin();
            try {
                T resultado = accion.apply(em);
                tx.commit();
                return resultado;
            } catch (RuntimeException | Error e) {
                if (tx.isActive()) tx.rollback();
                throw e;
            }
        }
    }

    @Override
    public void close() {
        fabrica.close();
    }
}
