# Gitbot · instalación coordinada de Bixie

Gitbot centraliza los comandos de instalación de los componentes independientes de Bixie. Los comandos solo están disponibles para desarrolladores verificados.

## Comandos

- `b;gitbot list`: muestra todos los componentes instalables y sus comandos individuales.
- `b;iniciar all`: prepara y arranca todos los componentes en el orden definido.
- `b;iniciar web`: habilita/actualiza los archivos de Bixie Web.
- `b;iniciar commands`: prepara el catálogo externo y su worker.
- `b;iniciar bridge`: prepara y arranca el servidor web independiente de Bixie Bridge.
- `b;iniciar matator`: prepara y arranca Matator.

## Orden de `all`

1. **Bixie Web:** prepara la web pública servida por el Express principal de Bixie.
2. **Bixie Commands:** arranca el worker independiente y aplica su catálogo al bot; después vuelve a registrar el dashboard.
3. **Bixie Bridge:** clona/actualiza el repositorio y arranca el proceso web local detrás del subdominio Bridge.
4. **Matator:** prepara el checkout Python, instala sus dependencias aisladas y arranca el bot independiente.

El plan es secuencial para no saturar la instancia durante instalaciones simultáneas. Si un componente falla, Gitbot registra el error y continúa con los siguientes. Los gestores existentes mantienen su propio estado y evitan arrancar duplicados. Dos planes de instalación no pueden ejecutarse al mismo tiempo.

## Separación y continuidad

- Bixie Discord es el proceso anfitrión; no se reinicia ni se instala a sí mismo con `all`.
- Cada worker/bot mantiene su propio repositorio, proceso, configuración y ciclo de vida.
- Bixie Web comparte el servidor Express principal, por eso se habilita sin crear otro bot ni un servidor público independiente.
- Bixie Bridge escucha en `127.0.0.1:10002` y se publica mediante el proxy del hostname dedicado.
- Matator escucha en su propio proceso y usa el dashboard local reservado para Matator.
- Los workers pueden seguir funcionando cuando el comando de Discord termina, pero todos comparten el ciclo de vida del contenedor de Bixie: un redeploy o reinicio de Altare los detiene.

## Requisitos

- Node.js 22 o superior para Bixie y Bridge.
- Git disponible en el contenedor.
- Python 3.11 o superior para Matator.
- `MATADOR_TOKEN` y `MATADOR_TEST_SERVER_ID` configurados antes de iniciar Matator.
- `BIXIE_BRIDGE_PUBLIC_HOST=bixie-bridge.go.altare.global` y el hostname HTTPS añadido a la misma aplicación Altare que ejecuta Bixie Discord.

El instalador no cambia de rama ni hace force-push: los checkouts externos se mantienen en `main` y las actualizaciones existentes usan fast-forward-only.

## Comprobaciones

```bash
node --check controllers/gitbotInstallControls.js
node --test tests/gitbot-install-controls.test.js
```
