# Documentación de Bixie Discord

Este índice reúne la documentación propia del bot Bixie. Los documentos de Bixie Web, Hub, Matator, Bridge y Bixie Commands se mantienen en sus repositorios propietarios.

## Guías principales

| Documento | Contenido |
| --- | --- |
| [Guía funcional de Bixie Discord](DISCORD_BOT.md) | Catálogo de funciones, dashboard, comandos y límites entre módulos. |
| [Páginas web y rutas](WEB_PAGES.md) | Páginas activas, rutas redirigidas, APIs y enlaces específicos de servidor/formulario. |
| [Arquitectura operativa](OPERATIONS.md) | Procesos, dominios, almacenamiento, variables de entorno y despliegue. |
| [Bixie Hub](BIXIE_HUB.md) | Portal central, botones de entrada, no-login y configuración del Host. |
| [Catálogo local de respaldo](../commands/README.md) | Organización del catálogo y worker de comandos Discord. |

## Repositorios relacionados

- [Bixie Web](https://github.com/michuucrac-max/bixie-web) — páginas, estilos y scripts del navegador. Su documentación se encuentra en docs/.
- [Bixie Hub](https://github.com/michuucrac-max/bixiehub) — portal y copias estáticas de la biblioteca documental.
- [Bixie Matator](https://github.com/michuucrac-max/bixie-matator) — bot, dashboard y catálogo de comandos independientes para Matator.
- [Bixie Bridge](https://github.com/michuucrac-max/bixie-bridge) — toolkit y workspace para inspección y preparación de migraciones.
- [Bixie Commands](https://github.com/michuucrac-max/bixie-cmds) — fuente externa del catálogo de comandos Discord.

## Reglas de mantenimiento

1. Actualiza el documento del repositorio propietario de la función.
2. Si la documentación aparece en Hub, sincroniza también su copia en public/docs/content/.
3. Actualiza el catálogo public/docs/docs.js y scripts/check-docs.mjs si agregas una página.
4. No mezcles comandos, IDs, sesiones ni almacenamiento de Discord y Matator.
5. Asegúrate de que las rutas documentadas siguen registradas y que las APIs activas no se bloquean con 410.
6. Ejecuta las pruebas del repositorio afectado y revisa el despliegue por separado.
