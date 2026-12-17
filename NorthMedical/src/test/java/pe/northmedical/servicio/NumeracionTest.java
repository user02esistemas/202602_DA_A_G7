package pe.northmedical.servicio;

import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import static org.junit.jupiter.api.Assertions.*;

class NumeracionTest {
    @Test void identificaAlCompradorPorEncimaDelLimite() {
        var general = new Numeracion.Receptor("", "", "");
        general.validar(new BigDecimal("700.00"));
        assertThrows(IllegalArgumentException.class, () -> general.validar(new BigDecimal("700.01")));
        var persona = new Numeracion.Receptor("María Pérez","DNI","01234567");
        persona.validar(new BigDecimal("700.01"));
        assertEquals(Numeracion.Tipo.BOLETA, persona.comprobante());
        assertEquals(persona, Numeracion.Receptor.leer(persona.json()));
    }

    @Test void validaReceptorDeMostrador() {
        var total = BigDecimal.TEN;
        var empresa = new Numeracion.Receptor("Servicios SAC","RUC","20123456789");
        empresa.validar(total);
        assertEquals(Numeracion.Tipo.FACTURA,empresa.comprobante());
        assertThrows(IllegalArgumentException.class, () -> new Numeracion.Receptor("","DNI","12345678").validar(total));
        assertThrows(IllegalArgumentException.class, () -> new Numeracion.Receptor("Ana","DNI","123").validar(total));
        assertThrows(IllegalArgumentException.class, () -> new Numeracion.Receptor("Servicios","RUC","99123456789").validar(total));
    }

    @Test void noAceptaUnaMascaraComoDocumentoManual() {
        var original = new Numeracion.Receptor("Ana Castro","DNI","01234567");
        var protegido = original.protegerDocumentoPersonal();
        assertEquals("****4567",protegido.numero());
        protegido.validar(BigDecimal.TEN,true);
        assertThrows(IllegalArgumentException.class, () -> protegido.validar(BigDecimal.TEN));
    }

    @Test void pedidoFijadoSoloAdmiteSuReceptor() {
        Numeracion.comprobarSeleccion("PEDIDO",false);
        Numeracion.comprobarSeleccion("",false);
        for (String opcion : new String[]{"BOLETA","FACTURA","CUENTA","OTRO"})
            assertThrows(IllegalArgumentException.class, () -> Numeracion.comprobarSeleccion(opcion,false));
        assertThrows(IllegalArgumentException.class, () -> Numeracion.comprobarSeleccion("PEDIDO",true));
        assertThrows(IllegalArgumentException.class, () -> Numeracion.comprobarSeleccion("",true));
    }

    @Test void conservaLaBoletaAunqueNoHayaDocumento() {
        for (String nombre : new String[]{"","Ana Castro"}) {
            var r = new Numeracion.Receptor(nombre,"","");
            var guardado = Numeracion.Receptor.leer(r.json());
            assertEquals(r,guardado);
            assertEquals(Numeracion.Tipo.BOLETA,guardado.comprobante());
            guardado.validar(new BigDecimal("700"));
            assertThrows(IllegalArgumentException.class, () -> guardado.validar(new BigDecimal("700.01")));
        }
    }

    @Test void noConvierteUnaFacturaIncompletaEnBoleta() {
        assertThrows(IllegalArgumentException.class, () -> Numeracion.Receptor.leer("{}"));
        assertThrows(IllegalArgumentException.class, () -> Numeracion.Receptor.leer("null"));
        var r = new Numeracion.Receptor("Empresa SAC","RUC","");
        assertThrows(IllegalArgumentException.class, () -> r.validar(BigDecimal.TEN));
    }

    @Test void seriesSeparadas() {
        assertEquals("B0A1",Numeracion.validar(Numeracion.Tipo.BOLETA,"b0a1","1").serie());
        assertEquals(12,Numeracion.validar(Numeracion.Tipo.FACTURA,"F001","00000012").inicio());
        assertEquals("NV01",Numeracion.validar(Numeracion.Tipo.NOTA_VENTA,"NV01","1").serie());
        for (String invalida : new String[]{"B001","F01","F0001","F***","F 11"})
            assertThrows(IllegalArgumentException.class,()-> Numeracion.validar(Numeracion.Tipo.FACTURA,invalida,"1"));
    }

    @Test void rechazaIniciosInvalidos() {
        for (String n : new String[]{"0","-5","1.5","100000000","5a",""})
            assertThrows(IllegalArgumentException.class,()->Numeracion.validar(Numeracion.Tipo.BOLETA,"B001",n));
    }

    @Test void correlativoSinReinicio() {
        assertEquals("00000001", Numeracion.formatear(1));
        assertEquals("00000051", Numeracion.formatear(51));
        assertEquals("99999999", Numeracion.formatear(99999999));
        assertThrows(IllegalArgumentException.class,()->Numeracion.formatear(100000000));
    }
}
