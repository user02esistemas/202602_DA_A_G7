package pe.northmedical.modelo;

import jakarta.persistence.*;

import java.math.BigDecimal;

@Entity
@Table(name = "rol")
public class Rol {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_rol")
    public Integer id;

    @Column(nullable = false, unique = true, length = 50)
    public String nombre;

    @Column(length = 250)
    public String descripcion;

    @Column(name = "descuento_maximo_pct", nullable = false, precision = 5, scale = 2)
    public BigDecimal limite = BigDecimal.ZERO;

    public boolean activo = true;
}
