package pe.northmedical.modelo;

import jakarta.persistence.*;

@Entity
@Table(name = "categoria")
public class Categoria {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_categoria")
    public Integer id;

    public String nombre;
    public String descripcion;
    public boolean activo = true;
}
