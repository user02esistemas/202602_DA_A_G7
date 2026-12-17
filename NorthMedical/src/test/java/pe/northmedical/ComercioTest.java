package pe.northmedical;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

import pe.northmedical.servicio.Comercio;

import java.math.BigDecimal;
import java.util.Map;

class ComercioTest {
    @Test
    void separaImpuesto() {
        assertEquals(new BigDecimal("100.00"), Comercio.baseImponible(new BigDecimal("118")));
        assertEquals(new BigDecimal("8.47"), Comercio.baseImponible(new BigDecimal("10")));
        assertEquals(new BigDecimal("100.00"), Comercio.baseImponible(new BigDecimal("100.00"), BigDecimal.ZERO));
        assertEquals(new BigDecimal("100.00"), Comercio.baseImponible(new BigDecimal("110.00"), BigDecimal.TEN));
    }

    @Test
    void conservaProductos() {
        assertEquals(Map.of(1, 3, 2, 5), Comercio.carrito("2:5,1:3"));
    }

    @Test
    void validaLineas() {
        for (String invalido :
                new String[] {"1:-1", "0:3", "3:0", "", "1:3,1:4", "3:1.5", "5:100000"})
            assertThrows(IllegalArgumentException.class, () -> Comercio.carrito(invalido));
    }

    @Test
    void topePorPresentacion() {
        BigDecimal precio = new BigDecimal("25.00");
        assertFalse(Comercio.superaLimite(precio, new BigDecimal("22.50"), BigDecimal.TEN));
        assertTrue(Comercio.superaLimite(precio, new BigDecimal("22.49"), BigDecimal.TEN));
        assertTrue(Comercio.superaLimite(precio, new BigDecimal("22.00"), BigDecimal.TEN));
    }

    @Test
    void ofertaValida() {
        for (String importe : new String[] {"-1", "0.00", "25.01"})
            assertThrows(
                    IllegalArgumentException.class,
                    () ->
                            Comercio.superaLimite(
                                    new BigDecimal("25"), new BigDecimal(importe), BigDecimal.TEN));
    }

    @Test
    void cantidadesMixtas() {
        assertEquals(Map.of(7, 6, 8, 100), Comercio.carrito("7:6,8:100"));
        assertThrows(IllegalArgumentException.class, () -> Comercio.carrito("7:6,"));
    }

    @Test
    void pedidoMixtoConIgvIncluido() {
        var total =
                new BigDecimal("25.00")
                        .multiply(BigDecimal.valueOf(2))
                        .add(new BigDecimal("0.40").multiply(BigDecimal.valueOf(5)));
        assertEquals(new BigDecimal("44.07"), Comercio.baseImponible(total));
        assertEquals(new BigDecimal("7.93"), total.subtract(Comercio.baseImponible(total)));
    }

    @Test
    void limiteDeLineas() {
        String cien =
                java.util.stream.IntStream.rangeClosed(1, 100)
                        .mapToObj(i -> i + ":99999")
                        .collect(java.util.stream.Collectors.joining(","));
        assertEquals(100, Comercio.carrito(cien).size());
        assertThrows(IllegalArgumentException.class, () -> Comercio.carrito(cien + ",101:1"));
    }
}
