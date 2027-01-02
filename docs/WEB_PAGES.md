# Bixie Web — páginas públicas, rutas y accesos

## Propiedad de cada servicio

Bixie Hub es la página de entrada general y no inicia sesión. Bixie Web contiene los archivos de interfaz, mientras que el proceso Bixie Discord mantiene OAuth, sesiones, permisos, APIs y operaciones de Discord. Matator y Bridge tienen sus propios dominios y procesos.

La portada raíz del dominio Bixie se dirige al Hub. Eso no significa que todas las páginas públicas de Bixie hayan sido retiradas: las rutas activas de Babel, perfiles, donaciones, fanarts, formularios y verificación siguen perteneciendo a Bixie Web y usan las APIs de Bixie Discord.

## Páginas activas de Bixie

| Ruta | Uso | Acceso |
| --- | --- | --- |
| /dashboard | Configuración de Bixie para servidores Discord. | Discord OAuth; exige permisos para el servidor seleccionado. |
| /babel | Torre de Babel pública. | Lectura pública; aportar requiere identificar al usuario con Discord. |
| /my-profile | Abre el perfil del usuario que inició sesión. | Redirige a Discord OAuth y después al perfil propio. |
| /profile/:userId | Perfil público de un usuario. | Lectura pública; acciones personales requieren sesión. |
| /donate | Página de apoyo voluntario y mural de mensajes. | Lectura pública; publicar un mensaje requiere Discord OAuth. |
| /fanarts | Galería pública de obras de la comunidad. | Lectura pública; enviar, votar o moderar requiere autorización. |
| /verify?guild=:id | Verificación de acceso a una comunidad concreta. | Requiere el ID del servidor; puede llevar el ID del verificador. |
| /apply/:guildId | Cuestionario público de un servidor. | Requiere el ID del servidor y que exista un formulario publicado. |
| /apply/:guildId/:formId | Cuestionario específico. | Requiere ambos identificadores. |
| /terms, /privacy, /legal | Avisos legales y privacidad del servicio Bixie. | Público. |

Los enlaces de verificación y cuestionarios se generan desde cada comunidad. No hay un enlace genérico que pueda completar por sí solo el ID del servidor o del formulario.

## Páginas redirigidas al Hub

Estas rutas antiguas se conservan como accesos de compatibilidad y llevan al portal o a su biblioteca de documentación:

- /: portada anterior de Bixie; redirige a la página principal de Hub.
- /help, /help.html, /info, /info.html, /docs: documentación central del Hub.
- /projects: portal Hub; /projects.html abre directamente la ficha de proyectos y licencias.
- /matador, /matador-docs, /matador-docs.html, /bridge-docs: documentación alojada en Hub.
- /matador?doc=... y /matador-docs?doc=...: conservan el documento seleccionado y lo abren en la ficha equivalente de Hub.
- /matador-docs/source/:document: resuelve las antiguas referencias de fuente (guía, SDK, setup, ejemplos, Bixie, Bridge y código) hacia su ficha correspondiente en Hub.
- /matador-docs/source/:document: alias de las antiguas referencias Matator; dirige a la biblioteca documental de Hub.
- /community, /social, /economy, /preferences: rutas antiguas sin página independiente vigente; regresan al punto de entrada del ecosistema.

El dominio del Hub es https://bixiehub.go.altare.global/. No crea sesiones, no almacena configuraciones y no sustituye la autenticación de los servicios de destino.

## Rutas a otros servicios

| Ruta heredada en Bixie | Destino |
| --- | --- |
| /matator y /matator/* | https://bixiematator.go.altare.global |
| /bridge y /bridge/* | https://bixie-bridge.go.altare.global |

Se conserva el sufijo de ruta y los parámetros de consulta seguros al cambiar de dominio.

## Rutas retiradas

El creador de páginas web dejó de pertenecer a Bixie. Las rutas antiguas del editor y de publicación ya no deben aparecer en la navegación. Entre las rutas que responden 410 Gone están:

- /builder, /builder.html y los recursos antiguos builder*.js / builder*.css.
- /servers, /bots y sus subrutas antiguas.
- /api/page-builder y /api/public-sites.
- Los atajos públicos /s y /p.

No volver a registrar estas rutas en el servidor Bixie. Las capacidades del portal central pertenecen al repositorio y la aplicación Bixie Hub, no al bot Discord.

## APIs activas

Las páginas activas llaman a APIs del mismo dominio de Bixie. Entre ellas:

- /api/babel/*: estado, sesión, eventos y aportaciones.
- /api/donate/messages: lista y recepción de mensajes de apoyo.
- /api/profiles/* y /api/races/catalog: perfiles, conexiones, personalización y colección.
- /api/fanarts/*: galería, envíos, votos y moderación.
- /api/public-forms/* y /apply/*: lectura y envío de cuestionarios publicados.
- /api/auth/* y /auth/discord/*: diagnóstico, sesión, OAuth y cierre de sesión.

Estas APIs son parte de la implementación activa. No se deben bloquear con respuestas 410 por el hecho de que otras páginas se hayan trasladado al Hub.

## Reglas para cambios futuros

1. Añade una página al Hub solo como enlace de entrada, salvo que se haya implementado de verdad una copia funcional de la página y sus servicios.
2. No pongas en Hub un botón genérico de verificación o formularios si el enlace necesita IDs específicos; explica que debe usarse el enlace emitido por la comunidad.
3. No redirijas una página activa sin mover o conservar también sus APIs y autenticación.
4. Mantén los prefijos de API y los controladores bajo Bixie Discord.
5. Actualiza la navegación de Bixie Hub, esta tabla y las pruebas de rutas en el mismo cambio.
