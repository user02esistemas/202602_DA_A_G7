package pe.northmedical.modelo;

import jakarta.persistence.*;

@Entity
@Table(name = "producto")
public class Producto {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_producto")
    public Integer id;

    @Column(name = "codigo_producto")
    public String codigo;

    public String nombre;
    public String descripcion;

    @Column(name = "imagen_url")
    public String imagen;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_categoria", nullable = false)
    public Categoria categoria;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_marca")
    public Marca marca;

    @Column(name = "unidad_base", nullable = false, length = 30)
    public String unidadBase = "UNIDAD";

    @Column(name = "controla_vencimiento")
    public boolean vence;

    @Column(name = "stock_minimo_unidades")
    public int minimo;

    @Column(name = "visible_web", nullable = false)
    public boolean visibleWeb = true;

    public boolean activo = true;
}
