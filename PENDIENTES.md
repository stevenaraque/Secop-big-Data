# Pendientes

Estado al 2026-12-09. Lo ya hecho está en el historial de git; esto es lo que falta.

## Reforma del dashboard (en curso)

### Hecho
- Paso 1 de la reforma visual: top chart en chunk lazy, sparkline + delta en los KPIs, glass con specular de 2 capas, CTA "Crear Radar" duplicado eliminado, tabla con skeleton y carga diferida.
- Endpoints públicos nuevos en el backend: `GET /api/optimized/por-modalidad/?depto=` y `GET /api/optimized/actividad-diaria/?depto=&dias=`, cacheados 1 hora.

### Lote 2 (a medias)
- Donut de modalidad de contratación (el endpoint ya existe; falta el componente recharts).
- Heatmap calendario estilo GitHub de actividad diaria (el endpoint ya existe; falta el componente).
- Command palette Cmd+K: salto a sección, cambio de departamento y acciones rápidas.

### Resto del plan
- Sankey del dinero (entidad → modalidad → sector).
- Race bar chart de top contratistas.
- Drill-down global: clic en gráfica → filtra la tabla + breadcrumb.
- Insight cards auto-generadas (ej. "Directa subió 23% en Boyacá").
- Comparación split-screen de dos departamentos.
- Ticker de contratos recientes en la topbar.
- Filtros de rango de fechas y modalidad.
- Breadcrumb + estado de error en los KPIs.
- Favoritos, modo presentación y exportar gráficas como PNG.

### Bugs conocidos del dashboard
- Scrollspy escribe con `replace` y el clic del sidebar con `push`: historial inconsistente.
- `activeRef` es frágil como fuente de verdad del scrollspy.
- `autenticado` no vuelve a `false` si el refresh de sesión falla.
- `exportando` no se resetea si el componente se desmonta a mitad.
- KPIs sin estado de error.
- Gráfica de top vacía sin mensaje.
- `max-w-[1400px]` desbalanceado respecto del sidebar.

## Verificación pendiente

- Tests del backend para los endpoints nuevos: NO se ejecutaron (el entorno de dependencias no estaba montado al momento del commit). Se validó solo la sintaxis con `py_compile`.
- El frontend quedó verificado antes de este commit: 36/36 tests, build OK y lint sin warnings nuevos.

## Para producción

- **Cookies**: si el front y la API quedan en dominios distintos, definir `AUTH_COOKIE_SAMESITE=None` y `AUTH_COOKIE_SECURE=True`, y agregar el origen del front a `CORS_ALLOWED_ORIGINS` y `CSRF_TRUSTED_ORIGINS`.
- **Redespliegue**: backend y front deben desplegarse juntos; el login ya no devuelve tokens en el body.
- **SEO**: al definir el dominio público, agregar `canonical`, `og:url`, `og:image` y `sitemap.xml` (hoy solo hay meta tags y `robots.txt`).
