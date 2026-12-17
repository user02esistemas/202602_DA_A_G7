package pe.northmedical.servicio;

import java.util.HashMap;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class FichaClienteTest {
    @Test
    void separaLosRucPorTipoDePersona() {
        for (String prefijo : new String[]{"10","15","17"}) {
            assertTrue(Gestion.rucCompatible(false,prefijo+"123456789"));
            assertFalse(Gestion.rucCompatible(true,prefijo+"123456789"));
        }
        assertTrue(Gestion.rucCompatible(true,"20123456789"));
        assertFalse(Gestion.rucCompatible(false,"20123456789"));
        assertFalse(Gestion.rucCompatible(false,"1012345678"));
        assertFalse(Gestion.rucCompatible(true,"20ABC456789"));
    }

    @Test
    void elRucSeValidaAntesDeGuardarClientesYProveedores() {
        assertDoesNotThrow(() -> Gestion.validarRuc(false,"10123456789"));
        assertDoesNotThrow(() -> Gestion.validarRuc(true,"20123456789"));
        assertThrows(IllegalArgumentException.class, () -> Gestion.validarRuc(true,""));
        assertThrows(IllegalArgumentException.class, () -> Gestion.validarRuc(true,"10123456789"));
        assertThrows(IllegalArgumentException.class, () -> Gestion.validarRuc(false,"20123456789"));
    }

    @Test
    void soloPermiteSepararOCompletarElNombreAnterior() {
        assertTrue(Gestion.conservaNombre("Lucía Rojas","Lucía","Rojas"));
        assertTrue(Gestion.conservaNombre("Lucía Ana","Lucía Ana","Prado"));
        assertFalse(Gestion.conservaNombre("Lucía Rojas","Ana","Prado"));
    }

    @Test
    void validaElNumeroSegunElTipo() {
        assertTrue(Gestion.documentoValido("DNI", "01234567"));
        assertFalse(Gestion.documentoValido("DNI", "1234567"));
        assertTrue(Gestion.documentoValido("RUC", "20123456789"));
        assertFalse(Gestion.documentoValido("RUC", "12345678"));
        assertTrue(Gestion.documentoValido("CE", "E-12345"));
        assertTrue(Gestion.documentoValido("PASAPORTE", "P123456"));
        assertFalse(Gestion.documentoValido("CE", "---"));
        assertFalse(Gestion.documentoValido("PASAPORTE", "X".repeat(21)));
        assertFalse(Gestion.documentoValido("", "12345678"));
    }

    @Test
    void soloVigilaLosCamposQuePuedeGuardarCadaRol() {
        var ficha = new HashMap<String,Object>();
        ficha.put("nombres","Eva");
        ficha.put("apellidos","Díaz");
        String perfil = Gestion.versionFicha(ficha,false);
        String admin = Gestion.versionFicha(ficha,true);
        ficha.put("tipoCliente","MAYORISTA");
        assertEquals(perfil,Gestion.versionFicha(ficha,false));
        assertNotEquals(admin,Gestion.versionFicha(ficha,true));
        ficha.put("telefono","999123456");
        assertNotEquals(perfil,Gestion.versionFicha(ficha,false));
    }

    @Test
    void validaYHasheaContrasenaCorrectamente() {
        String hash = Gestion.hashearClave("ClaveSegura2026");
        assertTrue(Gestion.verificarClave("ClaveSegura2026", hash));
        assertFalse(Gestion.verificarClave("OtraClave", hash));
        assertThrows(IllegalArgumentException.class, () -> Gestion.hashearClave("corta"));
        assertThrows(IllegalArgumentException.class, () -> Gestion.hashearClave("a".repeat(73)));
    }
}
