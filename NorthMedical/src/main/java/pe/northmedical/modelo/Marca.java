package pe.northmedical.modelo;

import jakarta.persistence.*;

@Entity
@Table(name = "marca")
public class Marca {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_marca")
    public Integer id;

    public String nombre;
    public boolean activo = true;
}
