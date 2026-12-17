package pe.northmedical.controladores;

import jakarta.persistence.EntityManager;
import pe.northmedical.entidades.Marca;
import java.util.List;

public final class MarcaControlador {
    private final EntityManager em;

    public MarcaControlador(EntityManager em) {
        this.em = em;
    }

    public List<Marca> obtenerMarcas() {
        return em.createQuery("SELECT c FROM Marca c ORDER BY c.nombre", Marca.class)
                .getResultList();
    }

    public Marca buscarMarca(int id) {
        Marca marca = em.find(Marca.class, id);
        if (marca == null) throw new IllegalArgumentException("No se encontró el registro.");
        return marca;
    }

    public void insertarMarca(Marca marca) {
        em.persist(marca);
    }

    public void cambiarEstado(Marca marca) {
        marca.setActivo(!marca.isActivo());
    }
}
