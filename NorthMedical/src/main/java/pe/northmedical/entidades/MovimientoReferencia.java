package pe.northmedical.entidades;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "movimiento_referencia")
@IdClass(MovimientoReferenciaId.class)
public class MovimientoReferencia {
    @Id
    @Column(name = "id_movimiento", nullable = false)
    private Integer idMovimiento;

    @Id
    @Column(name = "id_movimiento_referencia", nullable = false)
    private Integer idMovimientoReferencia;

    @Id
    @Column(name = "tipo_relacion", nullable = false, length = 35)
    private String tipoRelacion;

    @Column(name = "fecha_vinculo", nullable = false)
    private LocalDateTime fechaVinculo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_movimiento", insertable = false, updatable = false)
    private Movimiento movimiento;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_movimiento_referencia", insertable = false, updatable = false)
    private Movimiento movimientoReferencia;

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

    public LocalDateTime getFechaVinculo() {
        return fechaVinculo;
    }

    public void setFechaVinculo(LocalDateTime fechaVinculo) {
        this.fechaVinculo = fechaVinculo;
    }

    public Movimiento getMovimiento() {
        return movimiento;
    }

    public void setMovimiento(Movimiento movimiento) {
        this.movimiento = movimiento;
    }

    public Movimiento getMovimientoReferencia() {
        return movimientoReferencia;
    }

    public void setMovimientoReferencia(Movimiento movimientoReferencia) {
        this.movimientoReferencia = movimientoReferencia;
    }
}
