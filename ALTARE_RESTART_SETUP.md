# Reinicio de Bixie en Altare desde GitHub Actions

El workflow `.github/workflows/restart-bixie-altare.yml` envía la señal oficial `restart` a la API de Altare. Así se puede reiniciar Bixie desde GitHub sin abrir la consola de Altare cada vez.

## Qué lo activa

- Cada push a `main`: GitHub Actions solicita el reinicio de Bixie.
- Manualmente: GitHub → Actions → Restart Bixie on Altare → Run workflow.

No se programa un reinicio horario. El objetivo es reiniciar después de publicar cambios, no interrumpir el bot sin necesidad.

## Configuración necesaria una sola vez

En Altare, crea un token de equipo para este workflow:

1. Team → Settings → API tokens → Create token.
2. Selecciona un token personalizado con el ámbito `servers:power`.
3. Limítalo a la aplicación de Bixie (Only some apps).
4. Copia el token una sola vez.

En GitHub, abre Settings → Secrets and variables → Actions y añade estos Repository secrets:

- `ALTARE_API_TOKEN`: el token de equipo de Altare.
- `ALTARE_TENANT_ID`: ID del equipo (tenant) en Altare.
- `ALTARE_BIXIE_APP_ID`: ID de la instancia de Bixie en Altare.

Nunca guardes el token en archivos del repositorio ni en variables de texto plano.

## Qué hace y qué no hace

El workflow llama a:

`POST https://console.altare.gg/api/tenants/{tenantId}/servers/{serverId}/power`

con el cuerpo `{"signal":"restart"}`.

Altare confirma que recibió la señal; eso no equivale a comprobar que el proceso de Node.js arrancó correctamente. Después del reinicio, revisa la consola y el estado de Bixie.

El workflow no usa ni modifica OAuth de Matador. Tampoco genera un token de Altare: ese token debe crearse una vez en Altare. Si el fallo de autenticación impide entrar también a Altare y no existe ya un token de API válido, primero habrá que recuperar ese acceso o pedir a un administrador del equipo que cree el token limitado.
