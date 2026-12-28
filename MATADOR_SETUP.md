# Bixie en Matador

Esta integración es un proceso independiente del cliente de Discord. No reemplaza ni modifica el arranque actual de Discord.

## Variables de entorno

Configura estas variables en Altare > App > Startup > Variables:

- `MATADOR_TOKEN`: token del bot creado en el portal de desarrolladores de Matador. Es obligatorio y nunca debe guardarse en Git.
- `MATADOR_URL`: opcional; por defecto es `https://matador.chat`.
- `MATADOR_APP_ID`: ID de la aplicación de Matador. Solo se necesita para registrar comandos.
- `MATADOR_REGISTER_PING`: opcional; utiliza `true` únicamente para registrar el comando inicial `/ping`.

No compartas el token ni lo pegues en archivos del repositorio, capturas o mensajes.

## Inicio en Altare

Usa este comando de inicio:

```bash
npm run start:matador
```

El paquete `ws` se instala junto con las dependencias de `package.json`. No necesitas abrir un puerto HTTP para el Gateway.

## Primera prueba

1. Crea la aplicación y el bot en el portal de Matador.
2. Copia el token directamente a la variable `MATADOR_TOKEN` de Altare.
3. Configura `MATADOR_APP_ID` con el identificador de esa aplicación.
4. En una aplicación nueva o de pruebas, establece `MATADOR_REGISTER_PING=true`.
5. Inicia la aplicación con `npm run start:matador`.
6. Comprueba en la consola que aparezcan la autenticación HTTP correcta y el evento `READY`.
7. Ejecuta `/ping) en el servidor donde hayas añadido la aplicación.

**Importante:** Matador reemplaza toda la lista de comandos con cada solicitud `PUT /api/v1/apps/{app}/commands`. La opción `MATADOR_REGISTER_PING=true` registra únicamente `/ping`, por lo que no debe activarse en una aplicación que ya tenga otros comandos que quieras conservar.

## Discord sigue separado

- Discord conserva el arranque existente: `npm start`, con su variable actual `TOKEN`.
- Matador usa el arranque nuevo: `npm run start:matador`, con `MATADOR_TOKEN`.

No ejecutes ambos procesos en una misma instancia a menos que hayas configurado y probado expresamente una arquitectura multi-plataforma. La integración actual de Matador es la base de conexión HTTP/WebSocket y el comando de prueba; las funciones de Discord todavía deben adaptarse a los eventos, permisos, tarjetas y formularios de Matador.
