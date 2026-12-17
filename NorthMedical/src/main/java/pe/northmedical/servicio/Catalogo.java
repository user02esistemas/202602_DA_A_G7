package pe.northmedical.servicio;

import jakarta.persistence.EntityManager;

import pe.northmedical.datos.Consultas;
import pe.northmedical.entidades.*;
import pe.northmedical.controladores.*;
import java.math.BigDecimal;

/** Mantenimiento de los maestros del inventario. La unidad base pertenece al producto. */
final class Catalogo extends Consultas {
    private final CategoriaControlador categorias;
    private final MarcaControlador marcas;
    private final ProductoControlador productos;
    private final PresentacionControlador presentaciones;
    private final Gestion g;

    Catalogo(EntityManager em, Gestion contexto) {
        super(em);
        contexto.exigir();
        categorias = new CategoriaControlador(em);
        marcas = new MarcaControlador(em);
        productos = new ProductoControlador(em);
        presentaciones = new PresentacionControlador(em);
        this.g = contexto;
    }

    int guardar(String accion) {
        int id = g.entero("id");
        switch (accion) {
            case "categoria" -> {
                Categoria c = id == 0 ? new Categoria() : categorias.buscarCategoria(id);
                c.setNombre(g.campo("nombre", 100));
                if (numero(
                                "SELECT COUNT(*) FROM categoria WITH (UPDLOCK,HOLDLOCK) WHERE nombre=? AND id_categoria<>?",
                                c.getNombre(),
                                id)
                        > 0)
                    throw new IllegalArgumentException("Ya existe una categoría con ese nombre.");
                c.setDescripcion(g.valor("descripcion"));
                if (c.getDescripcion().length() > 500)
                    throw new IllegalArgumentException("Máximo 500 caracteres.");
                if (id == 0) categorias.insertarCategoria(c);
                return c.getId();
            }
            case "marca" -> {
                Marca m = id == 0 ? new Marca() : marcas.buscarMarca(id);
                m.setNombre(g.campo("nombre", 100));
                if (numero(
                                "SELECT COUNT(*) FROM marca WITH (UPDLOCK,HOLDLOCK) WHERE nombre=? AND id_marca<>?",
                                m.getNombre(),
                                id)
                        > 0)
                    throw new IllegalArgumentException("Ya existe una marca con ese nombre.");
                if (id == 0) marcas.insertarMarca(m);
                return m.getId();
            }
            case "producto" -> {
                Producto a = id == 0 ? new Producto() : productos.buscarProducto(id);
                a.setCodigo(g.campo("codigo", 60));
                if (numero(
                                "SELECT COUNT(*) FROM producto WITH (UPDLOCK,HOLDLOCK) WHERE codigo_producto=? AND id_producto<>?",
                                a.getCodigo(),
                                id)
                        > 0)
                    throw new IllegalArgumentException("Ya existe un producto con ese código.");
                a.setNombre(g.campo("nombre", 200));
                a.setDescripcion(g.valor("descripcion"));
                if (a.getDescripcion().length() > 500)
                    throw new IllegalArgumentException(
                            "La descripción admite hasta 500 caracteres.");
                Categoria cat = categorias.buscarCategoria(g.entero("categoria"));
                Marca mar = g.valor("marca").isEmpty() ? null : marcas.buscarMarca(g.entero("marca"));
                if (!cat.isActivo() || (mar != null && !mar.isActivo()))
                    throw new IllegalArgumentException("Elige una categoría y marca activas.");
                a.setCategoria(cat);
                a.setMarca(mar);
                a.setMinimo(BigDecimal.valueOf(g.entero("minimo")));
                boolean vence = g.valor("vence").equals("on");
                if (id != 0
                        && vence
                        && !a.isVence()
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
                a.setVence(vence);
                if (g.p.containsKey("imagen")) {
                    String imagen = g.valor("imagen");
                    if (!imagen.isEmpty() && !imagen.matches("assets/productos/[a-z0-9-]+[.]svg"))
                        throw new IllegalArgumentException(
                                "Selecciona una ilustración disponible.");
                    a.setImagen(imagen.isEmpty() ? null : imagen);
                }
                if (id == 0) productos.insertarProducto(a);
                Presentacion base =
                        id == 0
                                ? new Presentacion()
                                : presentaciones.obtenerBase(id);
                base.setProducto(a);
                base.setPrecio(g.monto("precio"));
                if (base.getPrecio().signum() <= 0)
                    throw new IllegalArgumentException("El precio debe ser positivo.");
                if (id == 0) presentaciones.insertarPresentacion(base);
                return a.getId();
            }
            case "presentacion" -> {
                Producto producto = productos.buscarProducto(g.entero("producto"));
                int factor = g.entero("factor");
                if (factor < 2 || factor > 99999)
                    throw new IllegalArgumentException(
                            "La caja debe contener entre 2 y 99999 unidades.");
                Presentacion caja = id == 0 ? new Presentacion() : presentaciones.buscarPresentacion(id);
                if (id != 0
                        && (caja.isBase()
                                || !producto.getId().equals(caja.getProducto().getId())
                                || caja.getFactor().compareTo(BigDecimal.valueOf(factor)) != 0))
                    throw new IllegalArgumentException(
                            "Crea otra presentación para cambiar el tamaño de la caja.");
                String nombreCaja = "Caja x " + factor;
                if (numero(
                                "SELECT COUNT(*) FROM producto_presentacion WITH (UPDLOCK,HOLDLOCK) WHERE id_producto=? AND nombre=? AND id_presentacion<>?",
                                producto.getId(),
                                nombreCaja,
                                id)
                        > 0)
                    throw new IllegalArgumentException("Ya existe una presentación con ese tamaño.");
                caja.setProducto(producto);
                caja.setPrecio(g.monto("precio"));
                caja.setBase(false);
                caja.setFactor(BigDecimal.valueOf(factor));
                caja.setNombre(nombreCaja);
                if (caja.getPrecio().signum() <= 0)
                    throw new IllegalArgumentException("El precio debe ser positivo.");
                if (id == 0) presentaciones.insertarPresentacion(caja);
                return caja.getId();
            }
            case "estado" -> {
                switch (g.campo("tabla", 20)) {
                    case "categoria" -> {
                        var c = categorias.buscarCategoria(id);
                        if (c.isActivo()
                                && numero(
                                                "SELECT COUNT(*) FROM producto WITH (UPDLOCK,HOLDLOCK) WHERE activo=1 AND id_categoria=?",
                                                id)
                                        > 0)
                            throw new IllegalArgumentException(
                                    "Reasigna o desactiva los productos activos de esta categoría.");
                        categorias.cambiarEstado(c);
                    }
                    case "marca" -> {
                        var m = marcas.buscarMarca(id);
                        if (m.isActivo()
                                && numero(
                                                "SELECT COUNT(*) FROM producto WITH (UPDLOCK,HOLDLOCK) WHERE activo=1 AND id_marca=?",
                                                id)
                                        > 0)
                            throw new IllegalArgumentException(
                                    "Reasigna o desactiva los productos activos de esta marca.");
                        marcas.cambiarEstado(m);
                    }
                    case "producto" -> {
                        var a = productos.buscarProducto(id);
                        if (!a.isActivo()
                                && (!a.getCategoria().isActivo()
                                    || (a.getMarca() != null && !a.getMarca().isActivo())))
                            throw new IllegalArgumentException(
                                    "Activa o cambia la categoría y marca antes de reactivar el producto.");
                        productos.cambiarEstado(a);
                    }
                    case "presentacion" -> {
                        Presentacion f = presentaciones.buscarPresentacion(id);
                        if (f.isBase())
                            throw new IllegalArgumentException(
                                    "La unidad base se administra junto con el producto.");
                        if (f.isActivo()
                                && numero(
                                                "SELECT COUNT(*) FROM producto_lote WITH (UPDLOCK,HOLDLOCK) WHERE id_presentacion=? AND cantidad_grupos>0",
                                                id)
                                        > 0)
                            throw new IllegalArgumentException(
                                    "Aún hay cajas en almacén. Agota o fracciona las existencias antes de desactivar.");
                        presentaciones.cambiarEstado(f);
                    }
                    default -> throw new SecurityException();
                }
                return id;
            }
            default -> throw new SecurityException();
        }
    }
}
