package pe.northmedical.entidades;

import jakarta.persistence.*;

@Entity
@Table(name = "operacion")
public class Operacion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_operacion", nullable = false)
    private Integer id;

    @Column(name = "codigo", nullable = false, length = 35)
    private String codigo;

    @Column(name = "descripcion", nullable = false, length = 120)
    private String descripcion;

    @Column(name = "signo_stock", nullable = false)
    private short signo;

    @Column(name = "genera_reserva", nullable = false)
    private boolean generaReserva;

    @Column(name = "requiere_comprobante", nullable = false)
    private boolean requiereComprobante;

    @Column(name = "activo", nullable = false)
    private boolean activo = true;

    public Integer getId() {
        return id;
    }

    public void setId(Integer id) {
        this.id = id;
    }

    public String getCodigo() {
        return codigo;
    }

    public void setCodigo(String codigo) {
        this.codigo = codigo;
    }

    public String getDescripcion() {
        return descripcion;
    }

    public void setDescripcion(String descripcion) {
        this.descripcion = descripcion;
    }

    public short getSigno() {
        return signo;
    }

    public void setSigno(short signo) {
        this.signo = signo;
    }

    public boolean isGeneraReserva() {
        return generaReserva;
    }

    public void setGeneraReserva(boolean generaReserva) {
        this.generaReserva = generaReserva;
    }

    public boolean isRequiereComprobante() {
        return requiereComprobante;
    }

    public void setRequiereComprobante(boolean requiereComprobante) {
        this.requiereComprobante = requiereComprobante;
    }

    public boolean isActivo() {
        return activo;
    }

    public void setActivo(boolean activo) {
        this.activo = activo;
    }
}
