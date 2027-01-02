# Bixie Discord — guía funcional

## Alcance

Bixie es el bot de Discord del ecosistema. Sus funciones de servidor, comunidad, seguridad, roles, niveles, tickets, economía, herramientas y funciones personales se ejecutan en el proceso principal de Bixie. La interfaz web está en el repositorio independiente **Bixie Web**; la página de entrada general está en **Bixie Hub**.

Este documento describe el bot Discord. No describe los comandos de Matator ni los de Bixie Bridge.

## Comandos y catálogo

El catálogo principal de definiciones Slash, secciones y rutas se mantiene en [Bixie Commands](https://github.com/michuucrac-max/bixie-cmds). El repositorio Bixie conserva un catálogo de respaldo y los controladores que ejecutan las acciones.

- Los nombres de los comandos y las opciones públicas se escriben en inglés.
- Las descripciones, formularios y respuestas para usuarios se presentan en español.
- El prefijo predeterminado es **b;**. También se aceptan **b!**, **bix**, **bixie** y una mención seguida del comando.
- El prefijo configurable del servidor se gestiona desde las opciones generales del servidor.
- Los comandos Slash y los de prefijo pueden compartir funciones internas, pero sus registros son independientes de los comandos Matator.

Controles de desarrollador del catálogo:

| Comando | Función |
| --- | --- |
| b;ejecutar commands | Inicia el worker del catálogo. |
| b;reload commands | Actualiza main, valida el catálogo y aplica la nueva versión. |
| b;apagar commands | Detiene solo el worker; conserva en memoria el último catálogo válido. |
| b;estado commands | Consulta el estado y la versión activa. |

El worker no abre otra sesión Gateway. La conexión de Discord, los eventos y los controladores funcionales siguen perteneciendo al proceso principal de Bixie. Consulta [la guía del catálogo](https://github.com/michuucrac-max/bixie/blob/main/commands/README.md) y [el esquema externo](https://github.com/michuucrac-max/bixie-cmds).

## Secciones del catálogo

El manifiesto contiene diez grupos:

| Grupo | Alcance | Contenido |
| --- | --- | --- |
| Comunidad | Dashboard | Bienvenida, despedida, cumpleaños, sugerencias, confesiones, mensajes anónimos, automatizaciones, alianzas, invitaciones, sorteos y Torre de Babel. |
| Seguridad | Dashboard | Verificación, CAPTCHA, AutoMod, Honeypot, reportes y moderación. |
| Roles | Dashboard | Autorroles, roles por reacción, actividad, asignación y programación. |
| Experiencia | Dashboard | XP, niveles, clasificación y recompensas. |
| Tickets | Dashboard | Paneles, soporte, canales privados y seguimiento. |
| Servidor | Dashboard | Identidad de Bixie por servidor y salas temporales de voz. |
| Herramientas | Dashboard | Embeds, emojis, contadores, autorreacciones, plantillas y utilidades. |
| Economía | Dashboard | Saldo, banco, tienda, trabajos, misiones, objetos, fabricación y colecciones. |
| Social | Comandos independientes | Perfiles, avatar, conexiones sociales y razas. |
| Funciones personales | Módulos personales | TTS e interacciones. |

El manifiesto y sus JSON determinan la organización y el enrutamiento; no sustituyen el código de los controladores.

## Dashboard de Discord

El panel está disponible en:

https://bixie.go.altare.global/dashboard

La autenticación utiliza Discord OAuth2. La sesión identifica la cuenta, obtiene los servidores administrables y verifica permisos en el servidor antes de cada operación protegida. El acceso al panel requiere ser propietario, tener Administrador o Gestionar servidor en el servidor seleccionado. El estado de la interfaz no sustituye esa comprobación del lado del servidor.

Las pantallas administrativas actuales son:

1. Resumen del servidor.
2. Perfil de Bixie.
3. Comunidad.
4. Bienvenidas y eventos.
5. Formularios.
6. Alianzas.
7. Moderación.
8. Verificación CAPTCHA.
9. Honeypot.
10. Tickets.
11. Roles voluntarios.
12. Roles por nivel.
13. Roles por actividad.
14. Embeds.
15. Autorreacciones.
16. Canales y contenido.

El panel también incluye selector de servidores, buscador de herramientas, accesos recientes y enlace a Bixie Hub. Consulta [Bixie Web: páginas y rutas](https://github.com/michuucrac-max/bixie-web/blob/main/docs/PUBLIC_PAGES.md) para distinguir las páginas web de sus APIs.

## Funciones principales

### Comunidad

- Bienvenidas, despedidas, avisos de boost y registros de actividad.
- Cumpleaños con canal y zona horaria configurables.
- Sugerencias con revisión y estado.
- Mensajes anónimos y confesiones con controles y enfriamientos.
- Automatizaciones de respuesta, invitaciones y alianzas.
- Encuestas, anuncios, eventos y sorteos según el módulo habilitado.
- Torre de Babel: página pública y comando /babel; las aportaciones comparten el estado y el enfriamiento global de una hora.

### Seguridad y moderación

- Perfiles de verificación y paneles CAPTCHA múltiples.
- Integración opcional de Cloudflare Turnstile para los verificadores configurados con ese modo.
- Honeypot, reglas AutoMod, protección de spam, filtros, reportes y herramientas de moderación.
- Las reglas, excepciones y canales de registro se validan dentro del servidor al que pertenecen.

### Roles y experiencia

- Autorroles, roles voluntarios, roles por reacción y roles por actividad.
- Recompensas por nivel y seguimiento de experiencia por servidor.
- Programaciones de entrega o retirada de roles.
- Las operaciones respetan jerarquía y permisos de Discord.

### Soporte y herramientas

- Tickets con panel, tipos, canales privados y registros.
- Embeds guardados o de publicación directa.
- Gestión manual de emojis del servidor mediante /emoji o b;emoji.
- Contadores, autorreacciones y plantillas de canal o rol.
- Salas temporales de voz y herramientas de diagnóstico.

### Economía y funciones personales

La economía de Discord mantiene datos globales del usuario en los módulos económicos de Bixie. No es la economía local de Matator. TTS se controla desde un panel privado con /tts o b;tts; la lectura ocurre mientras el usuario está conectado a voz y respeta sus preferencias. Las interacciones personales y los perfiles son funciones del bot Discord, no funciones del dashboard de Matator.

## Datos y límites

- Discord es el almacenamiento principal de Bixie.
- Los archivos JSON guardados en Discord se gestionan mediante la capa de almacenamiento dedicada y sus rutinas de recuperación.
- PostgreSQL puede actuar como almacenamiento secundario o caché; no debe documentarse como el origen principal.
- La configuración por servidor y los datos globales de usuario tienen ámbitos distintos.
- Los IDs de servidores, canales, roles y miembros de Discord no se deben reutilizar como IDs nativos de Matator.
- El catálogo de comandos de Discord y el registro de comandos de Matator son independientes.

## Enlaces

- [Dashboard de Discord](https://bixie.go.altare.global/dashboard)
- [Bixie Hub](https://bixiehub.go.altare.global/)
- [Repositorio del bot](https://github.com/michuucrac-max/bixie)
- [Catálogo de comandos](https://github.com/michuucrac-max/bixie-cmds)
- [Manual y referencias del ecosistema](https://bixiehub.go.altare.global/docs/)
