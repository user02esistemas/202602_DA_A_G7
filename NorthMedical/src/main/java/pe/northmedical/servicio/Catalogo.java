package pe.northmedical.servicio;

import org.hibernate.Session;

import pe.northmedical.datos.Consultas;
import pe.northmedical.modelo.*;

/** Mantenimiento de los maestros del inventario. La unidad base pertenece al producto. */
final class Catalogo extends Consultas {
    private final Gestion g;

    Catalogo(Session sesion, Gestion contexto) {
        super(sesion);
        contexto.exigir();
        this.g = contexto;
    }

    int guardar(String accion) {
        int id = g.entero("id");
        switch (accion) {
            case "categoria" -> {
                Categoria c = id == 0 ? new Categoria() : buscar(Categoria.class, id);
                c.nombre = g.campo("nombre", 100);
                if (numero(
                                "SELECT COUNT(*) FROM categoria WITH (UPDLOCK,HOLDLOCK) WHERE nombre=? AND id_categoria<>?",
                                c.nombre,
                                id)
                        > 0)
                    throw new IllegalArgumentException("Ya existe una categoría con ese nombre.");
                c.descripcion = g.valor("descripcion");
                if (c.descripcion.length() > 500)
                    throw new IllegalArgumentException("Máximo 500 caracteres.");
                if (id == 0) sesion.persist(c);
                return c.id;
            }
            case "marca" -> {
                Marca m = id == 0 ? new Marca() : buscar(Marca.class, id);
                m.nombre = g.campo("nombre", 100);
                if (numero(
                                "SELECT COUNT(*) FROM marca WITH (UPDLOCK,HOLDLOCK) WHERE nombre=? AND id_marca<>?",
                                m.nombre,
                                id)
                        > 0)
                    throw new IllegalArgumentException("Ya existe una marca con ese nombre.");
                if (id == 0) sesion.persist(m);
                return m.id;
            }
            case "producto" -> {
                Producto a = id == 0 ? new Producto() : buscar(Producto.class, id);
                a.codigo = g.campo("codigo", 60);
                if (numero(
                                "SELECT COUNT(*) FROM producto WITH (UPDLOCK,HOLDLOCK) WHERE codigo_producto=? AND id_producto<>?",
                                a.codigo,
                                id)
                        > 0)
                    throw new IllegalArgumentException("Ya existe un producto con ese código.");
                a.nombre = g.campo("nombre", 200);
                a.descripcion = g.valor("descripcion");
                if (a.descripcion.length() > 500)
                    throw new IllegalArgumentException(
                            "La descripción admite hasta 500 caracteres.");
                Categoria cat = buscar(Categoria.class, g.entero("categoria"));
                Marca mar = g.valor("marca").isEmpty() ? null : buscar(Marca.class, g.entero("marca"));
                if (!cat.activo || (mar != null && !mar.activo))
                    throw new IllegalArgumentException("Elige una categoría y marca activas.");
                a.categoria = cat;
                a.marca = mar;
                a.minimo = g.entero("minimo");
                boolean vence = g.valor("vence").equals("on");
                if (id != 0
                        && vence
                        && !a.vence
                        && numero(
                                        """
                    SELECT COUNT(*) FROM producto_lote l WITH (UPDLOCK,HOLDLOCK)
                    LEFT JOIN producto_kardex k ON k.id_producto_lote=l.id_producto_lote
                    WHERE l.id_producto=? AND l.fecha_vencimiento IS NULL
                    AND (l.cantidad_grupos>0 OR k.cantidad_disponible>0)
                    """,
                                        id)
                                > 0)
                    throw new IllegalArgumentException(
                            "Hay existencias sin vencimiento. Revisa primero sus lotes.");
                a.vence = vence;
                if (g.p.containsKey("imagen")) {
                    String imagen = g.valor("imagen");
                    if (!imagen.isEmpty() && !imagen.matches("assets/productos/[a-z0-9-]+[.]svg"))
                        throw new IllegalArgumentException(
                                "Selecciona una ilustración disponible.");
                    a.imagen = imagen.isEmpty() ? null : imagen;
                }
                if (id == 0) sesion.persist(a);
                Presentacion base =
                        id == 0
                                ? new Presentacion()
                                : sesion.createQuery(
                                                "from Presentacion where producto.id=:id and base=true",
                                                Presentacion.class)
                                        .setParameter("id", id)
                                        .getSingleResult();
                base.producto = a;
                base.precio = g.monto("precio");
                if (base.precio.signum() <= 0)
                    throw new IllegalArgumentException("El precio debe ser positivo.");
                if (id == 0) sesion.persist(base);
                return a.id;
            }
            case "presentacion" -> {
                Producto producto = buscar(Producto.class, g.entero("producto"));
                int factor = g.entero("factor");
                if (factor < 2 || factor > 99999)
                    throw new IllegalArgumentException(
                            "La caja debe contener entre 2 y 99999 unidades.");
                Presentacion caja = id == 0 ? new Presentacion() : buscar(Presentacion.class, id);
                if (id != 0
                        && (caja.base
                                || !producto.id.equals(org.hibernate.Hibernate.unproxy(caja.producto, Producto.class).id)
                                || caja.factor != factor))
                    throw new IllegalArgumentException(
                            "Crea otra presentación para cambiar el tamaño de la caja.");
                String nombreCaja = "Caja x " + factor;
                if (numero(
                                "SELECT COUNT(*) FROM producto_presentacion WITH (UPDLOCK,HOLDLOCK) WHERE id_producto=? AND nombre=? AND id_presentacion<>?",
                                producto.id,
                                nombreCaja,
                                id)
                        > 0)
                    throw new IllegalArgumentException("Ya existe una presentación con ese tamaño.");
                caja.producto = producto;
                caja.precio = g.monto("precio");
                caja.base = false;
                caja.factor = factor;
                caja.nombre = nombreCaja;
                if (caja.precio.signum() <= 0)
                    throw new IllegalArgumentException("El precio debe ser positivo.");
                if (id == 0) sesion.persist(caja);
                return caja.id;
            }
            case "estado" -> {
                switch (g.campo("tabla", 20)) {
                    case "categoria" -> {
                        var c = buscar(Categoria.class, id);
                        if (c.activo
                                && numero(
                                                "SELECT COUNT(*) FROM producto WITH (UPDLOCK,HOLDLOCK) WHERE activo=1 AND id_categoria=?",
                                                id)
                                        > 0)
                            throw new IllegalArgumentException(
                                    "Reasigna o desactiva los productos activos de esta categoría.");
                        c.activo = !c.activo;
                    }
                    case "marca" -> {
                        var m = buscar(Marca.class, id);
                        if (m.activo
                                && numero(
                                                "SELECT COUNT(*) FROM producto WITH (UPDLOCK,HOLDLOCK) WHERE activo=1 AND id_marca=?",
                                                id)
                                        > 0)
                            throw new IllegalArgumentException(
                                    "Reasigna o desactiva los productos activos de esta marca.");
                        m.activo = !m.activo;
                    }
                    case "producto" -> {
                        var a = buscar(Producto.class, id);
                        if (!a.activo
                                && (!org.hibernate.Hibernate.unproxy(a.categoria, Categoria.class).activo
                                    || (a.marca != null && !org.hibernate.Hibernate.unproxy(a.marca, Marca.class).activo)))
                            throw new IllegalArgumentException(
                                    "Activa o cambia la categoría y marca antes de reactivar el producto.");
                        a.activo = !a.activo;
                    }
                    case "presentacion" -> {
                        Presentacion f = buscar(Presentacion.class, id);
                        if (f.base)
                            throw new IllegalArgumentException(
                                    "La unidad base se administra junto con el producto.");
                        if (f.activo
                                && numero(
                                                "SELECT COUNT(*) FROM producto_lote WITH (UPDLOCK,HOLDLOCK) WHERE id_presentacion=? AND cantidad_grupos>0",
                                                id)
                                        > 0)
                            throw new IllegalArgumentException(
                                    "Aún hay cajas en almacén. Agota o fracciona las existencias antes de desactivar.");
                        f.activo = !f.activo;
                    }
                    default -> throw new SecurityException();
                }
                return id;
            }
            default -> throw new SecurityException();
        }
    }

    private <T> T buscar(Class<T> tipo, int id) {
        T obj = sesion.find(tipo, id);
        if (obj == null) throw new IllegalArgumentException("No se encontró el registro.");
        return org.hibernate.Hibernate.unproxy(obj, tipo);
    }
}
