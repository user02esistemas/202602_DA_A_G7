package pe.northmedical.modelo;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "configuracion_sistema")
public class ConfiguracionSistema {
    @Id
    @Column(name = "id_configuracion")
    public Integer id = 1;

    @Column(name = "razon_social", nullable = false, length = 200)
    public String razonSocial;

    @Column(nullable = false, length = 11)
    public String ruc;

    @Column(name = "direccion_recojo", nullable = false, length = 250)
    public String direccionRecojo;

    @Column(length = 30)
    public String telefono;

    @Column(length = 150)
    public String correo;

    @Column(nullable = false, length = 3)
    public String moneda = "PEN";

    @Column(name = "porcentaje_igv", nullable = false, precision = 5, scale = 2)
    public BigDecimal porcentajeIgv = new BigDecimal("18.00");

    @Column(name = "dias_alerta_vencimiento", nullable = false)
    public int diasAlertaVencimiento = 30;

    @Column(name = "id_usuario_actualizacion")
    public Integer usuarioActualizacion;

    @Column(name = "fecha_actualizacion", nullable = false)
    public LocalDateTime fechaActualizacion;
}
