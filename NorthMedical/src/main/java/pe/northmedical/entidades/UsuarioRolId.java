package pe.northmedical.entidades;

import java.io.Serializable;
import java.util.Objects;

public class UsuarioRolId implements Serializable {
    private static final long serialVersionUID = 1L;
    private Integer idPersona;
    private Integer idRol;

    public Integer getIdPersona() {
        return idPersona;
    }

    public void setIdPersona(Integer idPersona) {
        this.idPersona = idPersona;
    }

    public Integer getIdRol() {
        return idRol;
    }

    public void setIdRol(Integer idRol) {
        this.idRol = idRol;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (!(obj instanceof UsuarioRolId otro)) return false;
        return Objects.equals(idPersona, otro.idPersona)
                && Objects.equals(idRol, otro.idRol);
    }

    @Override
    public int hashCode() {
        return Objects.hash(idPersona, idRol);
    }
}
