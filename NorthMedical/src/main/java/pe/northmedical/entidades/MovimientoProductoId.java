package pe.northmedical.entidades;

import java.io.Serializable;
import java.util.Objects;

public class MovimientoProductoId implements Serializable {
    private static final long serialVersionUID = 1L;
    private Integer idMovimiento;
    private Integer nroLinea;

    public Integer getIdMovimiento() {
        return idMovimiento;
    }

    public void setIdMovimiento(Integer idMovimiento) {
        this.idMovimiento = idMovimiento;
    }

    public Integer getNroLinea() {
        return nroLinea;
    }

    public void setNroLinea(Integer nroLinea) {
        this.nroLinea = nroLinea;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (!(obj instanceof MovimientoProductoId otro)) return false;
        return Objects.equals(idMovimiento, otro.idMovimiento)
                && Objects.equals(nroLinea, otro.nroLinea);
    }

    @Override
    public int hashCode() {
        return Objects.hash(idMovimiento, nroLinea);
    }
}
