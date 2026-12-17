package pe.northmedical.controladores;

import jakarta.persistence.EntityManager;
import pe.northmedical.entidades.Producto;
import pe.northmedical.dto.ProductoDto;
import java.util.List;

public final class ProductoControlador {
    private final EntityManager em;

    public ProductoControlador(EntityManager em) {
        this.em = em;
    }

    public List<ProductoDto> obtenerProductos(boolean inventarioCompleto) {
        String consulta = """
                SELECT NEW pe.northmedical.dto.ProductoDto(
                    p.id, p.nombre, p.codigo, p.descripcion, p.imagen, c.id, m.id,
                    p.minimo, p.vence, p.activo, b.precio, c.nombre, m.nombre)
                FROM Presentacion b JOIN b.producto p JOIN p.categoria c LEFT JOIN p.marca m
                WHERE b.base = true AND b.activo = true
                """;
        if (!inventarioCompleto) {
            consulta += """
                    AND p.activo = true AND p.visibleWeb = true AND c.activo = true
                    AND (m.id IS NULL OR m.activo = true)
                    """;
        }
        return em.createQuery(consulta + " ORDER BY p.nombre", ProductoDto.class).getResultList();
    }

    public Producto buscarProducto(int id) {
        Producto producto = em.find(Producto.class, id);
        if (producto == null) throw new IllegalArgumentException("No se encontró el registro.");
        return producto;
    }

    public void insertarProducto(Producto producto) {
        em.persist(producto);
    }

    public void cambiarEstado(Producto producto) {
        producto.setActivo(!producto.isActivo());
    }
}
