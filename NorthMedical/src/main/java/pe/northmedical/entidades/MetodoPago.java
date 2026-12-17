package pe.northmedical.entidades;

import jakarta.persistence.*;

@Entity
@Table(name = "metodo_pago")
public class MetodoPago {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_metodo_pago", nullable = false)
    private Integer id;

    @Column(name = "nombre", nullable = false, length = 60)
    private String nombre;

    @Column(name = "habilitado_web", nullable = false)
    private boolean habilitadoWeb;

    @Column(name = "habilitado_pos", nullable = false)
    private boolean habilitadoPos = true;

    @Column(name = "activo", nullable = false)
    private boolean activo = true;

    public Integer getId() {
        return id;
    }

    public void setId(Integer id) {
        this.id = id;
    }

    public String getNombre() {
        return nombre;
    }

    public void setNombre(String nombre) {
        this.nombre = nombre;
    }

    public boolean isHabilitadoWeb() {
        return habilitadoWeb;
    }

    public void setHabilitadoWeb(boolean habilitadoWeb) {
        this.habilitadoWeb = habilitadoWeb;
    }

    public boolean isHabilitadoPos() {
        return habilitadoPos;
    }

    public void setHabilitadoPos(boolean habilitadoPos) {
        this.habilitadoPos = habilitadoPos;
    }

    public boolean isActivo() {
        return activo;
    }

    public void setActivo(boolean activo) {
        this.activo = activo;
    }
}
