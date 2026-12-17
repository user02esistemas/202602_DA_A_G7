package pe.northmedical.controladores;

import jakarta.persistence.EntityManager;
import pe.northmedical.entidades.Categoria;
import java.util.List;

public final class CategoriaControlador {
    private final EntityManager em;

    public CategoriaControlador(EntityManager em) {
        this.em = em;
    }

    public List<Categoria> obtenerCategorias() {
        return em.createQuery("SELECT c FROM Categoria c ORDER BY c.nombre", Categoria.class)
                .getResultList();
    }

    public Categoria buscarCategoria(int id) {
        Categoria categoria = em.find(Categoria.class, id);
        if (categoria == null) throw new IllegalArgumentException("No se encontró el registro.");
        return categoria;
    }

    public void insertarCategoria(Categoria categoria) {
        em.persist(categoria);
    }

    public void cambiarEstado(Categoria categoria) {
        categoria.setActivo(!categoria.isActivo());
    }
}
