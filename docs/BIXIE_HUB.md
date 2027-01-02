# Bixie Hub

Bixie Hub es el portal central de entrada y documentación del ecosistema Bixie.

## Dirección pública

https://bixiehub.go.altare.global/

El runtime de Bixie comprueba el repositorio michuucrac-max/bixiehub en main y sirve su carpeta public/ cuando la petición llega al Host de Hub. La ruta de checkout predeterminada es /tmp/bixie-hub.

## Accesos del Hub

El portal enlaza a:

- Dashboard de Bixie Discord: https://bixie.go.altare.global/dashboard
- Torre de Babel: https://bixie.go.altare.global/babel
- Perfil propio: https://bixie.go.altare.global/my-profile
- Fanarts: https://bixie.go.altare.global/fanarts
- Apoyo voluntario: https://bixie.go.altare.global/donate
- Dashboard de Bixie Matator: https://bixiematator.go.altare.global
- Workspace de Bixie Bridge: https://bixie-bridge.go.altare.global
- Biblioteca documental: https://bixiehub.go.altare.global/docs/

Los enlaces de verificación y formularios se generan en cada servidor y contienen sus identificadores. No deben sustituirse por enlaces genéricos que omitan dichos datos.

## Configuración de Altare

Añade bixiehub.go.altare.global como dominio público adicional en el servicio Node.js existente de Bixie. No crees otro proceso ni publiques un puerto interno para Hub: el servidor HTTP principal enruta las peticiones según el Host.

Variables opcionales:

- BIXIE_HUB_PUBLIC_HOST=bixiehub.go.altare.global
- BIXIE_HUB_HOME=/tmp/bixie-hub

Después de añadir el dominio, reinicia el servicio Bixie para que obtenga el repositorio Hub y sirva su contenido.

## Sin inicio de sesión

Hub es una página estática de entrada y documentación. No inicia sesión, no solicita credenciales, no crea cookies de sesión, no almacena preferencias ni configura servidores. Cuando un destino necesita autenticación, el usuario inicia sesión dentro de ese servicio.

## Límites de servicio

Bixie Discord, Matator y Bridge conservan sus propios sistemas de autenticación, permisos, APIs, datos y catálogos de comandos. Hub no realiza proxy de solicitudes de Discord ni aloja sus bases de datos.

No expongas directamente los puertos privados 127.0.0.1:10001 de Matator ni 127.0.0.1:10002 de Bridge. Su acceso público se mantiene mediante sus dominios independientes y el enrutamiento por Host.

## Documentación

La biblioteca central se encuentra en /docs/. Las fuentes originales permanecen en los repositorios propietarios; Hub contiene copias estáticas para facilitar la consulta conjunta. Al actualizar una fuente, actualiza también su copia alojada y el catálogo docs.js.
