# Bixie en Matador

Bixie puede conectarse a Discord y Matador desde el mismo proceso de Node.js. La integración Matador es opcional y solo se inicia cuando existe `MATADOR_TOKEN`.

## Configuración para la instancia actual de Altare

No cambies el comando de inicio de tu instancia actual. Conserva:

```bash
npm start
```

En Altare → Bixie → Inicio / Variables, añade:

- `MATADOR_TOKEN`: token del bot de Matador. Es obligatorio para la conexión nueva.
- `MATADOR_URL`: opcional; por defecto es `https://matador.chat`.
- `MATADOR_APP_ID`: ID de la aplicación Matador; necesario para registrar comandos.
- `MATADOR_REGISTER_PING`: déjalo en `false` o sin configurar inicialmente.

No reutilices `TOKEN` de Discord como token Matador. No guardes ningún token en Git, archivos del repositorio, capturas ni mensajes.

Al iniciar `npm start`:

1. Bixie conecta a Discord usando la variable actual `TOKEN`.
2. Si existe `MATADOR_TOKEN`, consulta `GET /api/v1/bot` con `Authorization: Bot <token>`.
3. Abre el Gateway `/api/v1/gateway` por WebSocket con el mismo encabezado.
4. Espera `READY` y escucha eventos de Matador.
5. Mantiene la conexión con reconexión progresiva y espera un segundo ante `429 slow_down`.

Si `MATADOR_TOKEN` no existe, Bixie funciona como antes, solo en Discord. Un error de conexión de Matador se registra sin cancelar el inicio de Discord.

## Primera prueba con /ping

El registro de comandos de Matador reemplaza toda la lista con una sola solicitud `PUT /api/v1/apps/{app}/commands`.

Solo si tu aplicación Matador es nueva o de pruebas y puedes reemplazar su lista de comandos:

1. Configura `MATADOR_APP_ID`.
2. Establece temporalmente `MATADOR_REGISTER_PING=true`.
3. Reinicia Bixie.
4. Ejecuta `/ping` en Matador y comprueba la respuesta de Bixie.
5. Después de la prueba, vuelve a dejar `MATADOR_REGISTER_PING=false`.

Esta opción registra únicamente `/ping`; no la actives si tienes comandos Matador que deseas conservar.

## Proceso Matador independiente (opcional)

Si más adelante alojas Matador en otra instancia separada, puedes usar:

```bash
npm run start:matador
```

No ejecutes simultáneamente `npm start` y `npm run start:matador` con el mismo token Matador: ambos abrirían dos conexiones para el mismo bot.

## Arquitectura y estado

- `matadorAdapter.js`: API HTTP, respuestas a interacciones y Gateway WebSocket.
- `matadorRuntime.js`: conexión opcional a Matador desde el proceso principal de Bixie; maneja eventos y el comando de prueba.
- `matador.js`: punto de entrada alternativo para una instancia Matador independiente.
- `index.js`: proceso principal de Discord; Matador no reemplaza Discord.

La autenticación HTTP, el Gateway, la reconexión, el manejo acotado de `slow_down`, el registro explícito de comandos y las respuestas a interacciones tienen pruebas automatizadas. Las pruebas están en `tests/matador-adapter.test.js` y `tests/matador-runtime.test.js`.

Aún falta adaptar los módulos funcionales de Bixie a Matador. Los controladores de Discord utilizan objetos y componentes de Discord.js; Matador utiliza eventos, tarjetas, botones, menús y formularios propios. Se migrarán por módulos, manteniendo la misma lógica de negocio y adaptando cada interfaz a las capacidades reales de Matador.

## Límites y seguridad

- No registres el token ni el contenido privado de las interacciones en la consola.
- Respeta los límites de Matador: 1000 solicitudes por 20 segundos y 10 mensajes por canal cada 8 segundos.
- Las interacciones deben responderse en cinco segundos. Para tareas largas, utiliza `wait` y completa la respuesta dentro del plazo documentado.
- OAuth es independiente del token del bot. Un problema de `/authorize` no debería bloquear la autenticación directa de Matador, aunque sí limita funciones que necesiten identificar cuentas humanas.
