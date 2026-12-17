package pe.northmedical.modelo;

import jakarta.persistence.*;

@Entity
@Table(name = "metodo_pago")
public class MetodoPago {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_metodo_pago")
    public Integer id;

    @Column(nullable = false, unique = true, length = 60)
    public String nombre;

    @Column(name = "habilitado_web", nullable = false)
    public boolean habilitadoWeb;

    @Column(name = "habilitado_pos", nullable = false)
    public boolean habilitadoPos = true;

    public boolean activo = true;
}
