<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="csrf" content="${sessionScope.csrf}">
<link rel="icon" type="image/svg+xml" href="assets/norte.svg">
<link rel="preload" href="assets/fuentes/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
<title>North Medical | Gestión comercial</title>
<link rel="stylesheet" href="assets/bootstrap.min.css">
<link rel="stylesheet" href="assets/portal.css?v=69">
<link rel="stylesheet" id="estilo-ticket" href="assets/ticket.css?v=62">
<script defer src="assets/iconos.js?v=48"></script>
<script defer src="assets/base.js?v=66"></script>
<script defer src="assets/inventario.js?v=23"></script>
<script defer src="assets/tienda.js?v=69"></script>
<script defer src="assets/operaciones.js?v=69"></script>
<script defer src="assets/administracion.js?v=66"></script>
<script defer src="assets/navegacion.js?v=69"></script>
<script defer src="assets/formularios.js?v=70"></script>
<script defer src="assets/ticket.js?v=69"></script>
<script defer src="assets/portal.js?v=69"></script>
</head>
<body>
<div id="app"><jsp:include page="${empty modo ? 'panel.jsp' : 'acceso.jsp'}"/></div>
<jsp:include page="catalogo.jsp"/>
<dialog id="modal" aria-labelledby="titulo"></dialog>
<dialog id="galeria" aria-labelledby="titulo-galeria"></dialog>
<dialog id="carrito-lateral" aria-labelledby="titulo-carrito"></dialog>
<div id="aviso" role="status" hidden></div>
<noscript>Activa JavaScript para administrar los pedidos.</noscript>
</body></html>
