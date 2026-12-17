package pe.northmedical.entidades;

import java.io.Serializable;
import java.util.Objects;

public class MovimientoReferenciaId implements Serializable {
    private static final long serialVersionUID = 1L;
    private Integer idMovimiento;
    private Integer idMovimientoReferencia;
    private String tipoRelacion;

    public Integer getIdMovimiento() {
        return idMovimiento;
    }

    public void setIdMovimiento(Integer idMovimiento) {
        this.idMovimiento = idMovimiento;
    }

    public Integer getIdMovimientoReferencia() {
        return idMovimientoReferencia;
    }

    public void setIdMovimientoReferencia(Integer idMovimientoReferencia) {
        this.idMovimientoReferencia = idMovimientoReferencia;
    }

    public String getTipoRelacion() {
        return tipoRelacion;
    }

    public void setTipoRelacion(String tipoRelacion) {
        this.tipoRelacion = tipoRelacion;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (!(obj instanceof MovimientoReferenciaId otro)) return false;
        return Objects.equals(idMovimiento, otro.idMovimiento)
                && Objects.equals(idMovimientoReferencia, otro.idMovimientoReferencia)
                && Objects.equals(tipoRelacion, otro.tipoRelacion);
    }

    @Override
    public int hashCode() {
        return Objects.hash(idMovimiento, idMovimientoReferencia, tipoRelacion);
    }
}
