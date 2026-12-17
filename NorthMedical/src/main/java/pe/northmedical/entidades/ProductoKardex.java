package pe.northmedical.entidades;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "producto_kardex")
public class ProductoKardex {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_producto_kardex", nullable = false)
    private Integer idProductoKardex;

    @Column(name = "id_producto", nullable = false)
    private Integer idProducto;

    @Column(name = "id_producto_lote")
    private Integer idProductoLote;

    @Column(name = "cantidad_disponible", nullable = false, precision = 14, scale = 3)
    private BigDecimal cantidadDisponible;

    @Column(name = "cantidad_reservada", nullable = false, precision = 14, scale = 3)
    private BigDecimal cantidadReservada;

    @Column(name = "fecha_actualizacion", nullable = false)
    private LocalDateTime fechaActualizacion;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_producto_lote", insertable = false, updatable = false)
    private ProductoLote productoLote;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_producto", insertable = false, updatable = false)
    private Producto producto;

    public Integer getIdProductoKardex() {
        return idProductoKardex;
    }

    public void setIdProductoKardex(Integer idProductoKardex) {
        this.idProductoKardex = idProductoKardex;
    }

    public Integer getIdProducto() {
        return idProducto;
    }

    public void setIdProducto(Integer idProducto) {
        this.idProducto = idProducto;
    }

    public Integer getIdProductoLote() {
        return idProductoLote;
    }

    public void setIdProductoLote(Integer idProductoLote) {
        this.idProductoLote = idProductoLote;
    }

    public BigDecimal getCantidadDisponible() {
        return cantidadDisponible;
    }

    public void setCantidadDisponible(BigDecimal cantidadDisponible) {
        this.cantidadDisponible = cantidadDisponible;
    }

    public BigDecimal getCantidadReservada() {
        return cantidadReservada;
    }

    public void setCantidadReservada(BigDecimal cantidadReservada) {
        this.cantidadReservada = cantidadReservada;
    }

    public LocalDateTime getFechaActualizacion() {
        return fechaActualizacion;
    }

    public void setFechaActualizacion(LocalDateTime fechaActualizacion) {
        this.fechaActualizacion = fechaActualizacion;
    }

    public ProductoLote getProductoLote() {
        return productoLote;
    }

    public void setProductoLote(ProductoLote productoLote) {
        this.productoLote = productoLote;
    }

    public Producto getProducto() {
        return producto;
    }

    public void setProducto(Producto producto) {
        this.producto = producto;
    }
}
