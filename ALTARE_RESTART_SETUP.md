# Reinicio automático de Bixie en Altare (instancia tradicional)

## Comando de inicio recomendado

Usa este comando de una sola línea en la configuración de inicio de la instancia:

```sh
git pull --ff-only origin main && npm install --no-audit --no-fund && npm run preflight && npm start
```

El paso `preflight` comprueba la sintaxis del launcher y de los módulos críticos, prueba que el puerto de salud abra antes de cargar el árbol de módulos, valida el almacenamiento cifrado de Discord y revisa las funciones principales antes de iniciar el bot. Si una validación falla, el encadenamiento `&&` detiene el arranque y deja visible el paso que falló. No omitas el error para forzar un inicio con código sin validar.

El launcher abre primero el receptor HTTP de salud. Mientras se carga el módulo principal, `/health` responde como proceso iniciado y `/ready` permanece en estado de arranque. Cuando Express está listo, toma el control del mismo servidor HTTP; no se abre un segundo puerto.

Bixie está alojada como una instancia tradicional de Altare, en una ruta `/server/{id}`. Este tipo de instancia utiliza la sección **Programaciones**; no tiene los Deploy Hooks de App Hosting. Por eso, el workflow de GitHub Actions basado en Deploy Hooks se eliminó y no se debe volver a configurar.

## Crear una programación desde el panel

1. Abre la instancia Bixie en Altare.
2. Entra en **Programaciones**.
3. Pulsa **Nueva programación**.
4. Ponle un nombre, por ejemplo `Reinicio diario de Bixie`.
5. Selecciona una frecuencia diaria y una hora de poco uso.
6. Guarda la programación y añade una tarea.
7. En la tarea, selecciona **Acción de energía / Power action → Restart / Reiniciar**.
8. Guarda y asegúrate de que la programación quede **Activada**.
9. Comprueba el campo **Próxima ejecución** para verificar la hora y la zona horaria que muestra Altare.

Las programaciones de Altare ejecutan sus tareas en orden y pueden realizar acciones de energía como iniciar, detener o reiniciar la instancia. Consulta la próxima ejecución mostrada por el panel: los horarios pueden usar una zona horaria distinta de la local.

## Repositorios independientes

La misma aplicación de Altare ejecuta Bixie Discord y sirve la web desde el repositorio independiente `michuucrac-max/bixie-web`. Al iniciar, el controlador de Bixie comprueba y actualiza ese repositorio en `/tmp/bixie-web`. No hace falta crear una segunda aplicación de Altare ni copiar archivos web dentro del repositorio Discord.

La variable opcional `BIXIE_WEB_HOME` permite cambiar esa carpeta local. Debe estar fuera del checkout de Bixie Discord. El código del dashboard, OAuth y API sigue en los controladores de Discord porque valida permisos y accede a los datos del bot; las páginas, estilos, scripts, imágenes y documentación viven en Bixie Web.

## Iniciar y administrar Matator

Matator se ejecuta como un proceso Python independiente dentro de la misma instancia de Altare. No requiere una segunda aplicación de Altare. El proceso no se inicia automáticamente con Discord: un desarrollador verificado lo inicia desde un servidor o mensaje directo con estos comandos:

- `b;ejecutar matator`: descarga o actualiza el repositorio y arranca el bot.
- `b;reload matator`: detiene Matator, actualiza `main`, reinstala dependencias y lo vuelve a iniciar.
- `b;apagar matator`: detiene únicamente Matator; Bixie en Discord sigue funcionando.

Los controles están restringidos a IDs verificados en `developers.json`. El apagado general de Bixie también detiene el proceso hijo de Matator.

Configura en las variables protegidas de Altare:

| Variable | Requisito |
| --- | --- |
| `MATADOR_TOKEN` | Token del bot de Matador. |
| `MATADOR_APP_ID` | ID de la aplicación; recomendado. |
| `MATADOR_TEST_SERVER_ID` | Servidor de pruebas; requerido mientras no se habilite el registro global. |
| `MATADOR_ALLOW_GLOBAL_COMMANDS` | Déjalo en `false` hasta que el catálogo completo esté listo para reemplazar los comandos globales. |
| `MATATOR_PYTHON` | Opcional; intérprete Python 3.11 o posterior, por defecto `python3`. |
| `MATATOR_HOME` | Opcional; checkout externo del bot, por defecto `/tmp/bixie-matator`. |

La instancia debe disponer de Python 3.11+, Git, curl y conexión saliente para descargar el repositorio y sus dependencias. Matator instala las dependencias dentro de su propio checkout y no modifica los módulos Python del sistema. La aplicación de Discord no importa el SDK de Matador ni comparte su catálogo de comandos.

## Frecuencia recomendada

Para un bot de Discord, no programes reinicios cada pocos minutos ni cada hora: cada reinicio desconecta Bixie temporalmente y puede interrumpir comandos, tareas de voz y eventos activos. Empieza con un único reinicio diario en un horario de poco tráfico, y elimina la programación si deja de ser necesaria.

Una programación reinicia la instancia a la hora elegida. No se activa inmediatamente con cada push de GitHub ni repara el error OAuth; solo evita tener que pulsar manualmente Reiniciar en ese momento.

## GitHub y secretos antiguos

El workflow incompatible `.github/workflows/restart-bixie-altare.yml` se eliminó porque esta instancia no ofrece Deploy Hooks de App Hosting.

Los secretos `ALTARE_API_TOKEN`, `ALTARE_TENANT_ID`, `ALTARE_BIXIE_APP_ID` y `ALTARE_DEPLOY_HOOK_URL` ya no los utiliza ningún workflow de reinicio de esta instancia. Puedes eliminarlos de GitHub → Settings → Secrets and variables → Actions si no se usan en ningún otro flujo.

## Documentación oficial

- [Programaciones y reinicios automáticos](https://altare.gg/en/help/getting-started/schedules-automatic-restarts)
- [API de programaciones (endpoints y permisos)](https://docs.altare.gg/api/schedules)
- [Reiniciar una instancia desde el panel](https://altare.gg/zh/help/getting-started/start-stop-restart-server)
