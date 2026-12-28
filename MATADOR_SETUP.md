# Bixie en Matador

Bixie tiene una integración nativa en desarrollo para Matador. Utiliza la API HTTP y el Gateway WebSocket descritos por Matador, sin depender de un SDK de Rust.

## Arquitectura

- `matador.js`: proceso de inicio independiente para Matador.
- `matadorAdapter.js`: autenticación HTTP, operaciones de interacción, Gateway WebSocket y reconexión.
- `index.js`: conserva el proceso actual de Discord, sin cambiar su token ni su comando de inicio.

Durante la migración, Discord continúa usando `npm start`; Matador utiliza `npm run start:matador`. No sustituyas el comando de inicio de la instancia de Discord por el de Matador hasta haber decidido dónde se ejecutará cada proceso.

## Variables de entorno

Configura las variables en el entorno seguro de la aplicación:

- `MATADOR_TOKEN`: token del bot de Matador. Es obligatorio y nunca debe guardarse en Git.
- `MATADOR_URL`: opcional; por defecto es `https://matador.chat`.
- `MATADOR_APP_ID`: identificador de la aplicación; necesario para registrar comandos.
- `MATADOR_REGISTER_PING`: opcional; debe ser `true` solo para una aplicación nueva o de pruebas donde se pueda reemplazar la lista de comandos por `/ping`.

No reutilices `DISCORD_TOKEN` como token de Matador. No compartas el token en capturas, mensajes ni archivos del repositorio.

## Iniciar la conexión

Comando de inicio:

```bash
npm run start:matador
```

El proceso realiza lo siguiente:

1. Comprueba que existe `MATADOR_TOKEN`.
2. Consulta `GET /api/v1/bot` con `Authorization: Bot <token>`.
3. Abre `/api/v1/gateway` mediante WebSocket con el mismo encabezado.
4. Espera el evento inicial `READY` y emite los eventos recibidos por Matador.
5. Responde al comando de prueba `/ping` si ya está registrado.

La conexión utiliza retroceso progresivo cuando se pierde el Gateway. Para el error HTTP 429 con código `slow_down`, espera un segundo y limita los reintentos.

## Registro de comandos

Matador reemplaza toda la lista de comandos con una sola solicitud:

`PUT /api/v1/apps/{app}/commands`

Por tanto, `MATADOR_REGISTER_PING=true` registra únicamente `/ping`. No lo actives en una aplicación que ya tenga comandos que deban mantenerse. Para una prueba limitada a un servidor, el adaptador admite `serverId` y añade `?server={id}`.

Las interacciones deben responderse en cinco segundos. Si una acción necesita más tiempo, utiliza el mecanismo `wait` de Matador y completa la respuesta dentro del plazo documentado.

## Estado de la implementación

Ya están implementados la autenticación HTTP, el Gateway, la emisión de eventos, la reconexión, el manejo acotado de `slow_down`, el registro explícito de comandos y las respuestas a interacciones. Las pruebas de `tests/matador-adapter.test.js` verifican las rutas, encabezados, registro de comandos, respuestas y recepción de eventos en un Gateway local.

Aún falta adaptar los módulos funcionales de Bixie a Matador. Los controladores de Discord usan objetos y componentes propios de Discord.js, mientras Matador utiliza sus propios eventos, tarjetas, botones, menús y formularios. La migración se hará por módulos, sin importar Discord.js dentro del proceso Matador.

## Límites y seguridad

- No registres el token ni el contenido privado de las interacciones en la consola.
- Respeta los límites de Matador: 1000 solicitudes por 20 segundos y 10 mensajes por canal cada 8 segundos.
- La lista de comandos es reemplazada completa en cada registro.
- OAuth es independiente del token del bot. Un problema de `/authorize` no debería bloquear la autenticación directa del bot, aunque sí limita funciones que requieran identificar cuentas humanas.
