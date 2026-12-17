package pe.northmedical.controlador;

import jakarta.servlet.*;
import jakarta.servlet.annotation.WebFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;

/**
 * Filtro global de seguridad HTTP y codificación UTF-8 para todas las solicitudes de la aplicación.
 */
@WebFilter("/*")
public class SeguridadFilter implements Filter {
    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        request.setCharacterEncoding("UTF-8");
        if (request instanceof HttpServletRequest req && response instanceof HttpServletResponse res) {
            res.setHeader("X-Content-Type-Options", "nosniff");
            res.setHeader("X-Frame-Options", "DENY");
            res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
            res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
            res.setHeader(
                    "Content-Security-Policy",
                    "default-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; img-src 'self' data:");
            String ruta = req.getServletPath();
            if ("/api".equals(ruta) || "/inicio".equals(ruta) || "/".equals(ruta) || ruta.isEmpty()) {
                res.setHeader("Cache-Control", "no-store");
            }
        }
        chain.doFilter(request, response);
    }
}
