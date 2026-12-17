package pe.northmedical.dto;

import java.math.BigDecimal;

/** Datos de catálogo que comparten la tienda y el inventario. */
public record ProductoDto(
        Integer id, String nombre, String codigo, String descripcion, String imagen,
        Integer categoria, Integer marca, BigDecimal minimo, boolean vence, boolean activo,
        BigDecimal precio, String grupo, String fabricante) {}
