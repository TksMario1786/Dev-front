# Dev-front

Frontend estático (HTML5, CSS3 y JavaScript modular ES6) del portafolio personal, DevBlog y panel de administración conectado al backend **Dev-cms**.

## Vistas principales

- **`index.html`** — Landing / portafolio dinámico alimentado por `GET /api/landing`, formulario de contacto (`POST /api/contact`) y registro de visitas/eventos (`POST /api/metrics/event`).
- **`blog.html`** — Listado de artículos publicados (`GET /api/posts`), filtro dinámico por categorías y modal lector de artículos (`GET /api/posts/:id`).
- **`login.html`** — Autenticación de administrador mediante `X-API-Key` validada contra `Dev-cms` y almacenada en `sessionStorage`.
- **`admin.html`** — Panel de administración con 4 módulos:
  - **Artículos:** crear, editar, publicar/pasar a borrador y eliminar entradas.
  - **Landing y Perfil:** editar nombre, rol, biografía, foto de perfil (subida con compresión automática a Base64 o URL), habilidades, proyectos y certificados.
  - **Mensajes:** bandeja de contacto con estados (`unread`, `read`, `archived`) y eliminación.
  - **Métricas:** estado de salud del CMS (`/health`) y consulta de eventos (`/api/metrics`).

## Estructura del proyecto

```text
Dev-front/
├── index.html
├── blog.html
├── login.html
├── admin.html
├── assets/
│   └── images/
├── css/
│   ├── global.css
│   ├── landing.css
│   ├── blog.css
│   ├── login.css
│   └── admin.css
└── js/
    ├── api.js
    ├── landing.js
    ├── blog.js
    ├── login.js
    ├── admin.js
    ├── admin-posts.js
    ├── admin-landing.js
    ├── admin-contact.js
    └── admin-metrics.js