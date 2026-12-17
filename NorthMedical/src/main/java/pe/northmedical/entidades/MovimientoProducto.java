package pe.northmedical.entidades;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "movimiento_producto")
@IdClass(MovimientoProductoId.class)
public class MovimientoProducto {
    @Id
    @Column(name = "id_movimiento", nullable = false)
    private Integer idMovimiento;

    @Id
    @Column(name = "nro_linea", nullable = false)
    private Integer nroLinea;

    @Column(name = "id_producto", nullable = false)
    private Integer idProducto;

    @Column(name = "id_presentacion", nullable = false)
    private Integer idPresentacion;

    @Column(name = "id_producto_lote")
    private Integer idProductoLote;

    @Column(name = "id_producto_kardex")
    private Integer idProductoKardex;

    @Column(name = "cantidad", nullable = false, precision = 14, scale = 3)
    private BigDecimal cantidad;

    @Column(name = "precio_unitario", nullable = false, precision = 14, scale = 2)
    private BigDecimal precioUnitario;

    @Column(name = "descuento_unitario", nullable = false, precision = 14, scale = 2)
    private BigDecimal descuentoUnitario;

    @Column(name = "subtotal", nullable = false, precision = 14, scale = 2)
    private BigDecimal subtotal;

    @Column(name = "saldo_anterior", precision = 14, scale = 3)
    private BigDecimal saldoAnterior;

    @Column(name = "saldo_posterior", precision = 14, scale = 3)
    private BigDecimal saldoPosterior;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_producto_kardex", insertable = false, updatable = false)
    private ProductoKardex productoKardex;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_producto_lote", insertable = false, updatable = false)
    private ProductoLote productoLote;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_movimiento", insertable = false, updatable = false)
    private Movimiento movimiento;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_presentacion", insertable = false, updatable = false)
    private Presentacion presentacion;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_producto", insertable = false, updatable = false)
    private Producto producto;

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

    public Integer getIdProducto() {
        return idProducto;
    }

    public void setIdProducto(Integer idProducto) {
        this.idProducto = idProducto;
    }

    public Integer getIdPresentacion() {
        return idPresentacion;
    }

    public void setIdPresentacion(Integer idPresentacion) {
        this.idPresentacion = idPresentacion;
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

    public BigDecimal getCantidad() {
        return cantidad;
    }

    public void setCantidad(BigDecimal cantidad) {
        this.cantidad = cantidad;
    }

    public BigDecimal getPrecioUnitario() {
        return precioUnitario;
    }

    public void setPrecioUnitario(BigDecimal precioUnitario) {
        this.precioUnitario = precioUnitario;
    }

    public BigDecimal getDescuentoUnitario() {
        return descuentoUnitario;
    }

    public void setDescuentoUnitario(BigDecimal descuentoUnitario) {
        this.descuentoUnitario = descuentoUnitario;
    }

    public BigDecimal getSubtotal() {
        return subtotal;
    }

    public void setSubtotal(BigDecimal subtotal) {
        this.subtotal = subtotal;
    }

    public BigDecimal getSaldoAnterior() {
        return saldoAnterior;
    }

    public void setSaldoAnterior(BigDecimal saldoAnterior) {
        this.saldoAnterior = saldoAnterior;
    }

    public BigDecimal getSaldoPosterior() {
        return saldoPosterior;
    }

    public void setSaldoPosterior(BigDecimal saldoPosterior) {
        this.saldoPosterior = saldoPosterior;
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

    public Presentacion getPresentacion() {
        return presentacion;
    }

    public void setPresentacion(Presentacion presentacion) {
        this.presentacion = presentacion;
    }

    public Producto getProducto() {
        return producto;
    }

    public void setProducto(Producto producto) {
        this.producto = producto;
    }
}
