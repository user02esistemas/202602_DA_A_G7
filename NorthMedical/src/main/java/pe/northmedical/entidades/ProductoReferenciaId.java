package pe.northmedical.entidades;

import java.io.Serializable;
import java.util.Objects;

public class ProductoReferenciaId implements Serializable {
    private static final long serialVersionUID = 1L;
    private Integer idMovimiento;
    private Integer idProductoLote;
    private Integer idProductoKardex;

    public Integer getIdMovimiento() {
        return idMovimiento;
    }

    public void setIdMovimiento(Integer idMovimiento) {
        this.idMovimiento = idMovimiento;
    }

    public Integer getIdProductoLote() {
        return idProductoLote;
    }

    public void setIdProductoLote(Integer idProductoLote) {
        this.idProductoLote = idProductoLote;
    }

    public Integer getIdProductoKardex() {
        return idProductoKardex;
    }

    public void setIdProductoKardex(Integer idProductoKardex) {
        this.idProductoKardex = idProductoKardex;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (!(obj instanceof ProductoReferenciaId otro)) return false;
        return Objects.equals(idMovimiento, otro.idMovimiento)
                && Objects.equals(idProductoLote, otro.idProductoLote)
                && Objects.equals(idProductoKardex, otro.idProductoKardex);
    }

    @Override
    public int hashCode() {
        return Objects.hash(idMovimiento, idProductoLote, idProductoKardex);
    }
}
