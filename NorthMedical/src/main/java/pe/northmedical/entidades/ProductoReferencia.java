package pe.northmedical.entidades;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "producto_referencia")
@IdClass(ProductoReferenciaId.class)
public class ProductoReferencia {
    @Id
    @Column(name = "id_movimiento", nullable = false)
    private Integer idMovimiento;

    @Id
    @Column(name = "id_producto_lote", nullable = false)
    private Integer idProductoLote;

    @Id
    @Column(name = "id_producto_kardex", nullable = false)
    private Integer idProductoKardex;

    @Column(name = "grupos_abiertos", nullable = false, precision = 14, scale = 3)
    private BigDecimal gruposAbiertos;

    @Column(name = "unidades_generadas", nullable = false, precision = 14, scale = 3)
    private BigDecimal unidadesGeneradas;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_producto_kardex", insertable = false, updatable = false)
    private ProductoKardex productoKardex;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_producto_lote", insertable = false, updatable = false)
    private ProductoLote productoLote;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_movimiento", insertable = false, updatable = false)
    private Movimiento movimiento;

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

    public BigDecimal getGruposAbiertos() {
        return gruposAbiertos;
    }

    public void setGruposAbiertos(BigDecimal gruposAbiertos) {
        this.gruposAbiertos = gruposAbiertos;
    }

    public BigDecimal getUnidadesGeneradas() {
        return unidadesGeneradas;
    }

    public void setUnidadesGeneradas(BigDecimal unidadesGeneradas) {
        this.unidadesGeneradas = unidadesGeneradas;
    }

    public ProductoKardex getProductoKardex() {
        return productoKardex;
    }

    public void setProductoKardex(ProductoKardex productoKardex) {
        this.productoKardex = productoKardex;
    }

    public ProductoLote getProductoLote() {
        return productoLote;
    }

    public void setProductoLote(ProductoLote productoLote) {
        this.productoLote = productoLote;
    }

    public Movimiento getMovimiento() {
        return movimiento;
    }

    public void setMovimiento(Movimiento movimiento) {
        this.movimiento = movimiento;
    }
}
