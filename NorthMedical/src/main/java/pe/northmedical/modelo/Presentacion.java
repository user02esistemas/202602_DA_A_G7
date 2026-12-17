package pe.northmedical.modelo;

import jakarta.persistence.*;

import java.math.BigDecimal;

@Entity
@Table(name = "producto_presentacion")
public class Presentacion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_presentacion")
    public Integer id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_producto", nullable = false)
    public Producto producto;

    public boolean activo = true;
    public String nombre = "Unidad";

    @Column(name = "es_base")
    public boolean base = true;

    @Column(name = "factor_unidades")
    public int factor = 1;

    @Column(name = "precio_venta")
    public BigDecimal precio;
}
