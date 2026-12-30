# Catálogo de comandos de Bixie

Esta carpeta conserva el catálogo local de respaldo y el validador de compatibilidad. El catálogo editable principal ahora vive en [michuucrac-max/bixie-cmds](https://github.com/michuucrac-max/bixie-cmds). Bixie lo descarga en un directorio aislado y lo carga mediante un worker independiente.

## Archivos

- `manifest.json`: enumera las secciones y sus archivos.
- `sections/*.json`: un archivo por sección del dashboard y por grupo de comandos personales.
- `registry.js`: carga y valida los JSON, comprueba que cada controlador exista y entrega los conjuntos que utiliza el router.
- `../scripts/validate-command-catalog.mjs`: prueba que el catálogo siga coherente con el proyecto.

## Worker independiente y actualizaciones

El repositorio `bixie-cmds` es la fuente principal de las definiciones Slash, secciones y rutas. Bixie arranca el worker automáticamente después de conectar Discord y aplica su catálogo antes de publicar los comandos. El checkout local se guarda fuera del repositorio principal en `BIXIE_CMDS_HOME`; si no configuras esa variable, se utiliza `/tmp/bixie-cmds`.

Controles disponibles para desarrolladores verificados:

- `b;ejecutar commands`: inicia el worker y aplica el catálogo.
- `b;reload commands`: hace un fast-forward de `main`, valida el nuevo catálogo, inicia un worker nuevo y sincroniza los Slash commands. El worker anterior se conserva hasta que el nuevo haya cargado correctamente.
- `b;apagar commands`: detiene únicamente el worker; Bixie conserva el último catálogo válido en memoria.
- `b;estado commands`: muestra estado, versión, PID y número de secciones.

El Gateway, la caché de Discord, las conexiones de voz y Matator permanecen en el proceso principal. Por seguridad, no se abre una segunda sesión Gateway. En esta primera etapa se separan el catálogo, los datos de publicación y su ciclo de actualización; los controladores funcionales siguen ejecutándose desde el núcleo de Bixie y no se trasladan todavía a otro proceso.

## Cómo editar

1. Abre únicamente el JSON de la sección que necesitas.
2. Para que un comando abra un panel agrupado, añádelo a `commands.dashboardRoutes`.
3. Para conservarlo como comando individual, añádelo a `commands.standalone`.
4. Los módulos personales se documentan en `commands.personalModules`. La sección Herramientas conserva `/emoji` como gestor por servidor para agregar, editar y eliminar emojis; la biblioteca y los comandos antiguos de emojis ya no forman parte del catálogo. Las URLs HTTPS se usan solo como imágenes fuente; después se conservan los IDs del servidor y el emoji real de Discord.

Los JSON organizan el catálogo y el enrutamiento; no contienen código ejecutable. La lógica de cada función permanece en los controladores JavaScript indicados en `controllers`. Por ejemplo, las reglas de economía se implementan en `economyFeatures.js`, mientras que su sección y sus comandos directos están descritos en `sections/economy.json`. Así un cambio de organización no obliga a editar los módulos de otras funciones.

Para añadir una sección nueva, crea su JSON, regístralo en `manifest.json` y asocia los controladores correspondientes. La validación detendrá el arranque si falta un archivo, un controlador o hay nombres duplicados.

## Invocación de comandos personales

Además del prefijo configurable del servidor (por defecto `b;`; `b!` también se acepta), el router acepta `bix <comando>` o `bixie <comando>` y una mención a Bixie seguida del comando. Ejemplos: `b;afk`, `b!afk`, `bix afk`, `bixie afk`, mención + `afk`, `bix hug @usuario` y `bix abrazar @usuario`. Las respuestas AFK, de regreso y de interacciones sociales quedan excluidas del botón automático `Salir`.

## Selección de animaciones

El selector de GIF mantiene un historial reciente por categoría: evita las dos animaciones anteriores cuando hay tres o más alternativas y alterna cuando solo hay dos. Las categorías con una sola animación necesariamente reutilizan esa animación. La selección se comparte entre interacciones por prefijo, Slash y respuestas a botones.
