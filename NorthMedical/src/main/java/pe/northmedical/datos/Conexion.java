package pe.northmedical.datos;

import org.hibernate.*;
import org.hibernate.cfg.Configuration;

import pe.northmedical.modelo.*;

import java.util.function.Function;

public final class Conexion implements AutoCloseable {
    private final SessionFactory factory;

    public Conexion() {
        String bd = System.getenv().getOrDefault("NM_DATABASE", "NorthMedicalDB");
        if (!bd.matches("NorthMedicalDB(_Test_[a-zA-Z0-9]+)?"))
            throw new IllegalArgumentException("Base incorrecta");
        String url =
                "jdbc:sqlserver://localhost:1433;databaseName="
                        + bd
                        + ";encrypt=true;trustServerCertificate=true;loginTimeout=6;applicationName=NorthMedical";
        Configuration c = new Configuration();
        c.addAnnotatedClass(Categoria.class)
                .addAnnotatedClass(Marca.class)
                .addAnnotatedClass(Producto.class)
                .addAnnotatedClass(Presentacion.class)
                .addAnnotatedClass(Rol.class)
                .addAnnotatedClass(Operacion.class)
                .addAnnotatedClass(MetodoPago.class)
                .addAnnotatedClass(ConfiguracionSistema.class);
        c.setProperty(
                "hibernate.connection.driver_class",
                "com.microsoft.sqlserver.jdbc.SQLServerDriver");
        if (System.getenv("NM_SQL_PASSWORD") == null) url += ";integratedSecurity=true";
        else {
            c.setProperty(
                    "hibernate.connection.username",
                    System.getenv().getOrDefault("NM_SQL_USER",System.getProperty("user.name")));
            c.setProperty("hibernate.connection.password", System.getenv("NM_SQL_PASSWORD"));
        }
        c.setProperty("hibernate.connection.url", url);
        c.setProperty("hibernate.default_schema", "dbo");
        c.setProperty("hibernate.hbm2ddl.auto", "none");
        c.setProperty(
                "hibernate.connection.provider_class",
                "org.hibernate.hikaricp.internal.HikariCPConnectionProvider");
        c.setProperty("hibernate.hikari.maximumPoolSize", "16");
        c.setProperty("hibernate.hikari.minimumIdle", "2");
        factory = c.buildSessionFactory();
    }

    public <T> T lectura(Function<Session, T> accion) {
        try (Session s = factory.openSession()) {
            s.setDefaultReadOnly(true);
            return accion.apply(s);
        }
    }

    public <T> T transaccion(Function<Session, T> accion) {
        try (Session s = factory.openSession()) {
            Transaction tx = s.beginTransaction();
            try {
                T resultado = accion.apply(s);
                tx.commit();
                return resultado;
            } catch (RuntimeException e) {
                if (tx.isActive()) tx.rollback();
                throw e;
            }
        }
    }

    public void close() {
        factory.close();
    }
}
