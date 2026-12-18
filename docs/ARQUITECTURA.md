
# Arquitectura del sistema North Medical

## 1. Arquitectura general

El sistema utiliza el patrón Modelo-Vista-Controlador (MVC)
y una organización por capas que separa la presentación,
el control de solicitudes, la lógica de negocio y la
persistencia de datos.

## 2. Capas de la aplicación

### Capa de presentación

Utiliza JSP, HTML, CSS, Bootstrap y JavaScript para mostrar
las interfaces y gestionar la interacción con los usuarios.

### Capa de control

PortalServlet recibe las solicitudes HTTP, verifica la sesión
y procesa las peticiones. PortalControlador distribuye las
acciones hacia los servicios correspondientes.

### Capa de negocio

Implementa las reglas y validaciones de las operaciones
comerciales, administrativas y de inventario.

| Servicio | Responsabilidad |
| --- | --- |
| Comercio | Cotizaciones, pedidos, ventas y pagos |
| Inventario | Existencias, reservas y movimientos por lote |
| Gestion | Gestión de usuarios y operaciones administrativas |
| Catalogo | Consultas y gestión del catálogo |
| Administracion | Administración de registros y configuraciones |
| Numeracion | Numeración de documentos comerciales |
| Panel | Información de los paneles por perfil |

### Capa de persistencia

Utiliza JPA, Hibernate y JDBC para gestionar el acceso a la
base de datos SQL Server 2022. Las operaciones relacionadas
se ejecutan dentro de transacciones para garantizar la
consistencia de la información.

## 3. Organización del código fuente

| Directorio | Contenido |
| --- | --- |
| conexion | Conexión y gestión de transacciones |
| controladores | Controladores de la aplicación |
| datos | Consultas y acceso a datos |
| dto | Objetos de transferencia de datos |
| entidades | Modelo de entidades JPA |
| servicio | Lógica de negocio |
| servlets | Procesamiento de solicitudes HTTP |
| resources | Configuración de persistencia |
| webapp | Vistas JSP y recursos de presentación |
| src/test | Pruebas automatizadas |

## 4. Flujo de comunicación

1. El usuario realiza una acción desde el navegador.
2. PortalServlet recibe la solicitud HTTP.
3. PortalControlador identifica la operación solicitada.
4. Los servicios aplican las reglas de negocio.
5. La capa de persistencia consulta o actualiza SQL Server.
6. El servidor devuelve la respuesta a la interfaz.

## 5. Seguridad

- Autenticación mediante usuario y contraseña.
- Protección de contraseñas mediante BCrypt.
- Control de acceso según roles y permisos.
- Gestión de sesiones.
- Protección contra solicitudes CSRF.
- Consultas SQL parametrizadas.
- Registro de eventos de auditoría.

## 6. Despliegue local

- Servidor de aplicaciones: Apache Tomcat 11.
- Base de datos: SQL Server 2022.
- Puerto de la aplicación: 8091.
- Puerto de la base de datos: 1433.
- Base de datos: NorthMedicalDB.

## 7. Pruebas automatizadas

El proyecto contiene 23 pruebas automatizadas mediante
JUnit 5, relacionadas con las reglas comerciales,
validaciones de datos y numeración de documentos.

Las pruebas pueden ejecutarse mediante el comando:

    mvn test

## 8. Alcance

La aplicación está orientada a un entorno académico local.
Los pagos en línea son simulados y los comprobantes
generados son de uso interno.
