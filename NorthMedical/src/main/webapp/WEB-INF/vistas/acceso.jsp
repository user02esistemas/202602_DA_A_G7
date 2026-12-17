<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<main class="acceso">
  <section class="portada">
    <div class="logo"><img src="assets/norte.svg" alt="">North<span>Medical</span></div>
    <div class="intro">
      <small>SUMINISTROS MÉDICOS</small>
      <h1>North Medical<br>del Perú</h1>
      <p>Catálogo, pedidos y control de inventario por lote.</p>
    </div>
    <div class="ilustracion"><img src="assets/productos/estetoscopio.svg" alt=""></div>
  </section>
  <section class="ingreso">
    <form data-form="${modo}" method="post">
      <small>${modo=='inicial'?'CONFIGURACIÓN INICIAL':modo=='entrar'?'NORTH MEDICAL':'CUENTA DE CLIENTE'}</small>
      <h2>${modo=='inicial'?'Crea tu administrador':modo=='entrar'?'Inicia sesión':'Regístrate'}</h2>
      <% if ("inicial".equals(request.getAttribute("modo"))) { %>
      <p>Esta cuenta podrá administrar los usuarios y sus permisos.</p>
      <% } %>
      <% if ("registro".equals(request.getAttribute("modo"))) { %>
      <div id="registro-cliente"></div>
      <% } else if ("inicial".equals(request.getAttribute("modo"))) { %>
      <label>Nombres
        <input class="form-control" name="nombre" maxlength="100" autocomplete="given-name" required>
      </label>
      <label>Apellidos
        <input class="form-control" name="apellidos" maxlength="100" autocomplete="family-name" required>
      </label>
      <% } %>
      <div class="${modo=='registro'?'credenciales-cliente':'credenciales-acceso'}">
      <label>Usuario
        <input class="form-control" name="usuario" required minlength="3" maxlength="60" autocomplete="username">
      </label>
      <label>Contraseña
        <span class="clave"><input class="form-control" id="claveAcceso" name="clave" type="password" required ${modo=='entrar' ? '' : 'minlength="8"'} maxlength="72" autocomplete="${modo=='entrar'?'current-password':'new-password'}" placeholder="${modo=='entrar' ? 'Ingresa tu contraseña' : 'Mínimo 8 caracteres'}"><button type="button" id="verClave" data-op="ojo" aria-label="Mostrar contraseña"></button></span>
      </label>
      </div>
      <button id="ingresar" type="submit" class="btn principal">${modo=='inicial'?'Crear administrador':modo=='entrar'?'Ingresar':'Crear cuenta'}</button>
      <a class="btn enlace" ${modo=='inicial'?'hidden':''} href="${modo=='entrar'?'?vista=registro':'./'}">${modo=='entrar'?'Registrarme como cliente':'Ya tengo una cuenta'}</a>
    </form>
  </section>
</main>
