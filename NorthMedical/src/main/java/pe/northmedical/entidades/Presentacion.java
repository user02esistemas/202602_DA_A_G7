package pe.northmedical.entidades;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "producto_presentacion")
public class Presentacion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_presentacion", nullable = false)
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_producto", nullable = false)
    private Producto producto;

    @Column(name = "nombre", nullable = false, length = 60)
    private String nombre = "Unidad";

    @Column(name = "factor_unidades", nullable = false, precision = 14, scale = 3)
    private BigDecimal factor = BigDecimal.ONE;

    @Column(name = "es_base", nullable = false)
    private boolean base = true;

    @Column(name = "precio_venta", nullable = false, precision = 14, scale = 2)
    private BigDecimal precio;

    @Column(name = "codigo_barras", length = 70)
    private String codigoBarras;

    @Column(name = "activo", nullable = false)
    private boolean activo = true;

    public Integer getId() {
        return id;
    }

    public void setId(Integer id) {
        this.id = id;
    }

    public Producto getProducto() {
        return producto;
    }

    public void setProducto(Producto producto) {
        this.producto = producto;
    }

    public String getNombre() {
        return nombre;
    }

    public void setNombre(String nombre) {
        this.nombre = nombre;
    }

    public BigDecimal getFactor() {
        return factor;
    }

    public void setFactor(BigDecimal factor) {
        this.factor = factor;
    }

    public boolean isBase() {
        return base;
    }

    public void setBase(boolean base) {
        this.base = base;
    }

    public BigDecimal getPrecio() {
        return precio;
    }

    public void setPrecio(BigDecimal precio) {
        this.precio = precio;
    }

    public String getCodigoBarras() {
        return codigoBarras;
    }

    public void setCodigoBarras(String codigoBarras) {
        this.codigoBarras = codigoBarras;
    }

    public boolean isActivo() {
        return activo;
    }

    public void setActivo(boolean activo) {
        this.activo = activo;
    }
}
