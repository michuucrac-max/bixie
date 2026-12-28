# Configuración del portal web de Bixie

El portal utiliza OAuth2 oficial de Discord. No compartas el Client Secret, el token del bot, la URL de la base de datos ni el secreto de sesión en mensajes, capturas o repositorios.

## 1. Aplicación de Discord y OAuth2

En Discord Developer Portal, abre la aplicación de Bixie.

En OAuth2 → Redirects agrega la URL exacta:

`https://bixie.go.altare.global/auth/discord/callback`

En las variables de entorno configura:
- `DISCORD_CLIENT_ID`: Application ID de Bixie.
- `DISCORD_CLIENT_SECRET`: Client Secret de OAuth2.
- `DISCORD_REDIRECT_URL`: la URL de callback anterior.
- `WEB_SESSION_SECRET`: secreto aleatorio, privado y largo.
- `TOKEN`: token del bot de Discord.

El portal utiliza los scopes OAuth2 necesarios para identificar al usuario y consultar los servidores a los que tiene acceso. No publiques credenciales ni copies valores secretos en este documento.

## 2. Instalación de Bixie en Discord

El botón de instalación de la web y el comando `/invite` usan el mismo enlace de Discord. En Discord Developer Portal → Installation:
1. Activa **Guild Install** y **User Install**.
2. Selecciona **Discord Provided Link** como Install Link.
3. Para User Install configura el scope `applications.commands`.
4. Para Guild Install configura `applications.commands` y `bot`, y selecciona los permisos que realmente necesite Bixie.

Guild Install añade el bot a un servidor y Discord crea su rol de integración. El administrador puede ajustar sus permisos y posición. User Install autoriza comandos personales compatibles en los mensajes directos de la cuenta; no añade Bixie a un servidor ni crea un rol de miembro. Los comandos que dependen de canales, roles o permisos del servidor requieren Guild Install.

## 3. Variables de entorno y base de datos

Bixie se ejecuta en Altare con Node.js 22 y utiliza PostgreSQL externo. Configura las variables del entorno de producción en el panel del servicio; usa los nombres nuevos indicados en la tabla y actualiza `GITHUB_REPO` después de renombrar el repositorio.

| Variable | Uso |
| --- | --- |
| `TOKEN` | Token del bot de Discord. |
| `DISCORD_CLIENT_ID` | Application ID de Discord. |
| `DISCORD_CLIENT_SECRET` | Client Secret OAuth2. |
| `DISCORD_REDIRECT_URL` | Callback OAuth2 exacto; debe coincidir con la URL registrada en Discord Developer Portal. |
| `DATABASE_URL` | URL de conexión PostgreSQL externa para los módulos generales del bot y portal. |
| `PUBLIC_BASE_URL` | URL pública del portal: `https://bixie.go.altare.global`. |
| `WEB_SESSION_SECRET` | Secreto privado para las sesiones web. |
| `GITHUB_TOKEN` | Token de GitHub, si el flujo de la aplicación lo requiere. |
| `BIXIE_STORAGE_GUILD_ID` | Servidor privado de respaldo del almacenamiento runtime general, independiente de los canales de proyectos de cada servidor. |
| `BIXIE_IMAGE_CHANNEL_ID` | ID del canal de Discord que contiene la biblioteca de GIF. |
| `BIXIE_STREAM_URL` | URL HTTPS opcional de Twitch o YouTube para la actividad Transmitiendo. |
| `BIXIE_PROFILE_AVATAR_URL` | URL HTTPS de un GIF alojado en un adjunto de Discord CDN para el avatar global del bot. Si no se configura, se usa el recurso inicial incluido en `bixieBranding.js`. |
| `BIXIE_PROFILE_BANNER_URL` | URL HTTPS de un GIF alojado en un adjunto de Discord CDN para el banner global del bot. Si no se configura, se usa el recurso inicial incluido en `bixieBranding.js`. |
| `BIXIE_HOME_GUILD_ID` | ID del servidor oficial, si utilizas la incorporación OAuth a ese servidor. |

Usa la URL pooled de tu proveedor PostgreSQL cuando corresponda y sigue sus requisitos de SSL. La base de datos es externa a Altare; no reemplaces `DATABASE_URL` por la URL pública de la web. No guardes secretos en archivos versionados ni los incluyas en capturas.

## 4. Rutas principales

- `/`: sitio público de Bixie.
- `/dashboard`: panel web y selección de servidores autorizados.
- `/servers`: directorio público Bixie Servers.
- `/help`: documentación oficial.
- `/matador-docs`: documentación técnica de la integración Matador, junto a la documentación general.
- `/matador`: página detallada de estado de Matador.
- `/api/matador/status`: métricas agregadas de conexión, latencia, tiempo en línea, miembros y servidores conectados; la portada solo presenta el contador resumido y no lista comunidades.
- `/auth/discord`: inicio de sesión OAuth2.
- `/auth/discord/callback`: retorno de Discord.
- `/api/auth/status`: diagnóstico público de OAuth: variables ausentes (solo nombres), coincidencia entre dominio y callback y estado de PostgreSQL. Nunca muestra secretos.
- `/api/public-status`: versión, compilación, estado del bot y disponibilidad de la base de datos.
- `/api/public-release`: novedades de la versión activa.
- `/health`: estado, versión y conexión de los servicios.
- `/ready`: confirma si Discord y PostgreSQL están listos para operar.

Para una instalación de producción, `PUBLIC_BASE_URL` debe ser `https://bixie.go.altare.global` y `DISCORD_REDIRECT_URL` debe ser exactamente `https://bixie.go.altare.global/auth/discord/callback`. La misma URL de callback debe figurar en OAuth2 → Redirects del Developer Portal. `WEB_SESSION_SECRET` debe tener al menos 32 caracteres y `DATABASE_URL` debe permitir que PostgreSQL acepte conexiones desde la instancia.

## 5. Acceso y permisos del dashboard

El dashboard de administración está publicado en `/dashboard`; no existe una ruta independiente `/panel`. La documentación pública y los enlaces de navegación usan la ruta canónica.

El dashboard muestra los servidores que Discord autorizó para la cuenta autenticada y en los que Bixie está instalada. Para cada operación protegida, el servidor consulta de nuevo al miembro en Discord y comprueba que siga siendo propietario o conserve un permiso compatible (Administrador, Gestionar servidor, Gestionar roles, Gestionar mensajes o Moderar miembros). Por ello, retirar los permisos o expulsar a la cuenta del servidor revoca el acceso a las operaciones en el siguiente intento. Tener User Install no concede permisos de administración de un servidor.

Las escrituras requieren el token CSRF de la sesión. Los canales y roles enviados por el navegador se vuelven a resolver dentro del servidor seleccionado; la interfaz nunca debe considerarse una fuente de autorización. Si un servidor recién administrable no aparece, vuelve a autorizar Discord para actualizar la lista OAuth2.

El registro y la edición de una ficha pública de Bixie Servers requieren cumplir las condiciones indicadas por la propia web y mantener una invitación válida.

## 5 bis. Funciones disponibles desde la web

El dashboard web comparte los datos de configuración de Bixie y expone paneles para el resumen, eventos de comunidad, plantillas de embeds y botones, formularios, tickets, moderación/AutoMod, CAPTCHA, Honeypot, roles por actividad, autorreacciones, alianzas, perfil de Bixie y la ficha pública de Bixie Servers.

El selector de servidor requiere que Bixie esté instalada para ejecutar acciones. Los formularios públicos pueden responderse desde la web cuando el administrador habilita el modo web o ambos modos. Los cambios muestran el resultado o el error que entrega la API y se guardan en el almacenamiento correspondiente del bot.

Las páginas generales utilizan un fondo fijo de tonos violetas, azules y morados, sin fondos estacionales, fotografías de fondo ni partículas. La Torre de Babel (`/babel`) conserva su escena independiente y su paleta propia.

### Identidad global animada de Bixie

Bixie puede actualizar el avatar y el banner global de la aplicación desde Discord usando GIF. Las URLs de origen se definen en `bixieBranding.js` y se pueden sustituir en Altare con `BIXIE_PROFILE_AVATAR_URL` y `BIXIE_PROFILE_BANNER_URL`. El banner debe medir al menos 680 × 240 píxeles y ambos archivos deben ser GIF de hasta 10 MB, alojados en un adjunto de `cdn.discordapp.com`. Después de aplicar cada recurso, Bixie guarda su huella para no subirlo de nuevo en cada reinicio. Si un enlace firmado caduca antes de que se aplique, reemplázalo por una URL nueva mediante la variable de entorno correspondiente. El avatar y el banner globales son independientes del perfil personalizado de Bixie dentro de un servidor (`/botprofile`).

### Estructura del servidor oficial

El comando `/bixie-setup` está reservado a los IDs verificados de `developers.json` y solo funciona en el servidor oficial indicado por `BIXIE_HOME_GUILD_ID`. Requiere que Bixie tenga Gestionar servidor, Gestionar canales y Gestionar roles. Crea y sincroniza roles, categorías, canales públicos y privados, paneles, el selector de intereses y colores, roles por reacción, rangos de experiencia y filtros iniciales de AutoMod cuando Discord los permite. Conecta bienvenida, despedida, boosts, CAPTCHA, tickets, contadores y salas temporales. Puede ejecutarse varias veces: reutiliza roles y canales gestionados, actualiza paneles identificados con el marcador `BIXIE-SETUP` y evita borrar mensajes de miembros o tickets abiertos. La limpieza solo retira canales antiguos que puede verificar como vacíos o gestionados por Bixie; si no puede comprobarlo, los conserva.

El rol Desarrollador se asigna únicamente a miembros de la lista verificada de `developers.json`. El rol Administrador se crea, pero no se asigna automáticamente. Los roles de Moderador y Soporte son roles internos; Miembro y Bots se asignan automáticamente. Los roles de interés, colores, avisos y reacción son voluntarios y no incluyen permisos administrativos. Los siete rangos se entregan en los niveles 10, 50, 100, 150, 200, 250 y 300. Impulsor se asigna mientras el miembro tenga un boost activo y se retira cuando deja de impulsarlo.

La ejecución automática no sustituye los pasos de configuración que Discord exige al propietario: activa Community, completa sus requisitos de seguridad, configura Rules Screening y Onboarding, y publica el panel CAPTCHA desde Seguridad → Verificación en el dashboard de Bixie. El estado de AutoMod se resume en la respuesta de `/bixie-setup`; si Discord no permite crear una regla, la advertencia aparece ahí para revisión manual.

## 6. Bumps

Los bumps desde la web y desde Discord comparten el sistema de enfriamiento configurado por Bixie. Primero hay que registrar y publicar el servidor en Bixie Servers. Las confirmaciones de servicios externos solo actualizan el recordatorio cuando corresponda; no sustituyen el bump propio del directorio.

## 7. Despliegue y comprobación

Después de actualizar el repositorio, comprueba que Altare ejecuta la rama `main`, utiliza Node.js 22 y completa el comando de inicio `npm start`. Tras reiniciar, verifica:
- `/health` informa la versión esperada y el estado de Discord y PostgreSQL.
- `/api/public-release` devuelve el título y la descripción de la versión activa.
- El botón web y `/invite` muestran el mismo enlace de instalación.
- La documentación pública corresponde a la versión desplegada.

No marques un despliegue como correcto hasta comprobar el estado real del servicio y el flujo de autorización en Discord.


### Lista de servidores del dashboard

El inicio de sesión de Discord solicita `identify` y `guilds`. La sesión conserva la lista completa de servidores a los que pertenece la cuenta junto con los permisos OAuth. El endpoint `/api/dashboard/guilds` distingue los servidores donde Bixie está instalada, los que admiten una invitación y aquellos donde el usuario no tiene permisos de gestión. La administración sigue protegida por la validación de permisos en vivo de cada ruta. El enlace `/auth/discord?next=dashboard` vuelve a autorizar OAuth y actualiza la lista.

El selector web usa filas de texto en lugar de tarjetas o botones grandes. Incluye búsqueda, filtros, orden por actividad reciente/nombre/miembros y un buscador de herramientas con historial de accesos recientes.


## 8. Organización del código web

El portal se encuentra dentro de `web/`:

- `web/portal.js`: servidor Express, OAuth2, sesiones, rutas API y páginas.
- `web/public/`: HTML, CSS, JavaScript del navegador, imágenes e iconos.
- `web/README.md`: mapa breve de los archivos y reglas de edición.

El punto de entrada general sigue siendo `index.js`, que importa `web/portal.js`. Las rutas públicas conservan sus direcciones actuales; solo cambió la ubicación física de los archivos. No vuelvas a crear una carpeta `public/` en la raíz.

## 7. Sincronización funcional del servidor oficial

Después de desplegar la versión actualizada, una cuenta de desarrollador verificada debe ejecutar **`/bixie-setup` dentro del servidor oficial**. El comando es repetible y conecta módulos reales de Bixie:
- Bienvenida y despedida públicas y privadas (modo `both` por defecto). Los mensajes privados dependen de que la persona permita recibir mensajes directos.
- CAPTCHA de entrada con botón interactivo; al completarlo se asigna el rol Verificado.
- Panel de tickets y botón de reporte rápido conectados al sistema existente de soporte.
- Botones de navegación hacia reglas, ayuda, dashboard, Torre de Babel y canales relacionados.
- Reglas iniciales de AutoMod, sujetas a los permisos y límites que Discord permita.

El comando no elimina canales ajenos. Solo puede retirar canales de texto antiguos que tengan una marca de propiedad `[BIXIE-SETUP:clave]`, cuya clave ya no figure en el plan actual y cuyo historial esté vacío. Si existe contenido, no se puede consultar el historial o falta la marca inequívoca, el canal se conserva. Los paneles informativos CAPTCHA y tickets anteriores solo se sustituyen si fueron publicados por Bixie y conservan su marca. Una categoría solo se sincroniza cuando todos sus canales de texto hijos se reconocen como gestionados por Bixie; los canales de voz sin marca no se reclaman por su nombre.

Las categorías de Bixie, comunidad, soporte y voz se mantienen ocultas para `@everyone` hasta que el miembro reciba el rol Verificado; el área de inicio y el canal de CAPTCHA permanecen visibles. Comprueba que el rol de Bixie esté por encima del rol Verificado y que tenga permisos para gestionar roles y canales.

Discord no permite que el bot active por API todas las opciones de Community, Rules Screening y Onboarding como si fuera el propietario del servidor. El propietario debe revisar esos ajustes desde **Ajustes del servidor → Community / Seguridad / Onboarding** y habilitar manualmente las funciones compatibles.

## 8. Diagnóstico del avatar y banner globales

Al iniciar, Bixie descarga cada GIF, lo aplica y vuelve a consultar el perfil de la aplicación para comprobar que Discord devolvió un avatar o banner. El estado se almacena junto con el hash remoto; si el banner falta o ha cambiado, Bixie puede volver a intentarlo. Los errores de avatar y banner se registran de forma independiente con mensaje, código y estado HTTP. Si una URL firmada de Discord CDN ya caducó, sustitúyela con una URL actual mediante `BIXIE_PROFILE_BANNER_URL` o `BIXIE_PROFILE_AVATAR_URL`.

