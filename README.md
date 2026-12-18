
# North Medical - Sistema de Ventas e Inventario

Aplicación web desarrollada para integrar la gestión de ventas y el control
de inventario de North Medical del Perú S.R.L.

## Funcionalidades

- Catálogo de productos y tienda virtual.
- Gestión de clientes y proveedores.
- Carrito de compras, cotizaciones y pedidos.
- Gestión de ventas, cobros y entregas.
- Control de inventario, reservas y lotes.
- Fraccionamiento de productos y kardex.
- Gestión de usuarios, roles y auditoría.

## Tecnologías

- Java y Maven
- JSP y Jakarta Servlets
- JavaScript, HTML, CSS y Bootstrap
- JPA, Hibernate y JDBC
- SQL Server 2022
- Apache Tomcat 11
- JUnit 5

## Requisitos de instalación

- JDK 17 o superior compatible con Tomcat 11.
- Apache Maven.
- Apache Tomcat 11.
- SQL Server 2022.
- Controlador JDBC de Microsoft SQL Server.

## Instalación y ejecución

1. Clonar el repositorio.
2. Ejecutar NorthMedicalDB.sql en SQL Server Management Studio
   sobre una instancia que no tenga una base NorthMedicalDB.
3. Configurar JAVA_HOME, CATALINA_HOME y NM_JDBC_HOME
   según las rutas de instalación del equipo.
4. Verificar que SQL Server esté disponible por el puerto 1433
   y que la autenticación esté configurada.
5. Ingresar a la carpeta NorthMedical.
6. Ejecutar Iniciar.cmd desde Windows.
7. Acceder a http://127.0.0.1:8091/northmedical/.
8. Registrar al administrador durante el primer inicio.

Para detener la aplicación, ejecutar Detener.cmd.

## Pruebas unitarias

Desde la carpeta NorthMedical, ejecutar:

    mvn test

Las pruebas utilizan JUnit 5 y verifican reglas de negocio,
validaciones de datos y cálculos comerciales.

## Alcance

Proyecto académico de ejecución local. Los pagos web
son simulados y los comprobantes son de uso interno.
