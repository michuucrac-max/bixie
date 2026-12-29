# Arquitectura de plataformas de Bixie

Bixie comparte funciones de negocio cuando resulta útil, pero Discord y Matador tienen capas de plataforma distintas. Una interacción Matador no se debe convertir en una interacción Discord para que el SDK la acepte; cada plataforma conserva su entrada, conexión, eventos, componentes, cliente y adaptador de permisos.

## Entradas y procesos

| Entrada | Responsabilidad |
|---|---|
| `index.js` | Lanzador combinado de Altare. Carga Matador y Discord en el mismo proceso. |
| `platforms/discord/index.js` | Cliente, Gateway, comandos, componentes, eventos y cierre de Discord. |
| `platforms/matador/index.js` | Runtime, Gateway, comandos, componentes, formularios, eventos y cierre de Matador. |
| `platforms/matador/state.js` | Puente mínimo para que el portal y el lanzador combinado consulten el estado del runtime Matador. |

Comandos npm disponibles:

```bash
npm start
npm run start:discord
npm run start:matador
```

Altare debe conservar `npm start` para el funcionamiento completo. `npm run start:discord` inicia Discord solo. `npm run start:matador` inicia el Gateway y el despachador Matador sin crear un cliente Discord, pero **todavía no sincroniza ni reconstruye el catálogo de comandos**: esa fuente de compatibilidad se obtiene temporalmente de Discord cuando funciona el proceso combinado. Por tanto, el modo Matador aislado sirve para depurar la conexión y las interacciones que ya tengan rutas cargadas; no reemplaza todavía al arranque combinado para ejecutar el catálogo completo de comandos. No se debe ejecutar dos instancias combinadas que usen el mismo token de Discord o Matador a la vez.

## Capas de Matador

- `platforms/matador/adapter.js`: cliente HTTP/Gateway y operaciones nativas documentadas.
- `platforms/matador/runtime.js`: conexión y ciclo de vida; enruta eventos Matador.
- `platforms/matador/command-bridge.js`: traduce datos Matador a una fachada limitada para reutilizar lógica de negocio compatible.
- `platforms/matador/command-dispatcher.js`: despacho de comandos y componentes Matador.
- `platforms/matador/dashboard-input.js`: entrada de texto mediante formularios nativos Matador.
- `platforms/matador/server-sync.js`: utilidades de estructura, desactivadas en el arranque normal.

Los archivos Matador de la raíz son adaptadores de compatibilidad que reexportan desde `platforms/matador/`. El código nuevo debe importar directamente la ruta de su plataforma.

La caché Matador de roles/canales combina el snapshot `READY`, las escrituras REST exitosas y eventos de recursos del Gateway. Se actualiza solo el servidor identificado por cada respuesta o evento; no sincroniza estructura entre servidores. Las respuestas parciales se fusionan y las eliminaciones limpian tanto canales planos como canales dentro de categorías.

## Catálogos de comandos

Los despachadores y mapas de rutas de Discord y Matador son independientes. Ninguna actualización del catálogo Discord debe sobrescribir automáticamente el mapa de rutas de Matador ni viceversa.

**Puente actual, todavía transitorio:** el registro de compatibilidad de Matador obtiene las definiciones activas desde el catálogo Discord después de que Discord termina de registrar su catálogo. El runtime Matador traduce y conserva su propio catálogo global y su propio mapa de rutas. Esto permite preservar el conjunto actual de comandos mientras se completa la migración, pero la fuente de las definiciones todavía no está totalmente desacoplada. No sustituir este puente por una lista nativa parcial: Matador reemplaza su lista completa de hasta 100 comandos en cada registro.

La siguiente etapa para independencia completa es un manifiesto nativo Matador versionado y pruebas de paridad por ruta. Debe migrarse por bloques, y publicarse solo cuando el manifiesto esté completo y validado.

## Interacciones y formularios

Discord utiliza sus eventos y componentes de Discord.js. Matador utiliza los tipos nativos `button`, `menu`, `form` y `suggest`. El editor de embeds recoge texto con un formulario Matador; no intenta usar `awaitMessages`, `createMessageCollector` ni borrar mensajes en el canal.

Las funciones de negocio compartidas deben recibir una interfaz mínima explícita. No deben asumir que una interacción Matador tiene métodos de Discord que no están implementados.

## Permisos y seguridad

- Los permisos de la persona que ejecuta una acción se comprueban en el contexto de la plataforma.
- En Discord, los permisos efectivos del bot se pueden comprobar localmente con Discord.js.
- En Matador, un snapshot `READY` parcial no es prueba de que un permiso falte. Las operaciones nativas de Matador deben confirmar si el bot puede completar la acción; los errores reales de la API se muestran como tales.
- Una falta de datos no concede acceso. No se fabrican permisos de administrador ni se permite que un usuario evada sus propios requisitos.
- No se reconcilian automáticamente roles, canales, categorías ni overwrites de Matador al iniciar.
- No se implementan rutas HTTP ni permisos que no estén documentados o verificados.

## Funciones que requieren API nativa confirmada

Las salas de voz temporales no están disponibles en Matador mientras la documentación no especifique las operaciones y parámetros necesarios para gestionar canales de voz y mover miembros. La misma regla se aplica a cualquier otra función sin método o ruta documentada: se marca como no compatible en lugar de fingir que se completó.
