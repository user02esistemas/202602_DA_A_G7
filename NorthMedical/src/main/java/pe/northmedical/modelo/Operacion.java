package pe.northmedical.modelo;

import jakarta.persistence.*;

@Entity
@Table(name = "operacion")
public class Operacion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_operacion")
    public Integer id;

    @Column(nullable = false, unique = true, length = 35)
    public String codigo;

    @Column(nullable = false, length = 120)
    public String descripcion;

    @Column(name = "signo_stock", nullable = false)
    public short signo;

    @Column(name = "genera_reserva", nullable = false)
    public boolean generaReserva;

    @Column(name = "requiere_comprobante", nullable = false)
    public boolean requiereComprobante;

    public boolean activo = true;
}
