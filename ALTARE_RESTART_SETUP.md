# Reinicio automático de Bixie en Altare (instancia tradicional)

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
