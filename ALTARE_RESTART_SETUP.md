# Despliegue y reinicio de Bixie en Altare desde GitHub Actions

El workflow `.github/workflows/restart-bixie-altare.yml` utiliza la acción oficial `altare-gg/deploy-action@v1`. Esta acción inicia un nuevo despliegue desde el repositorio, transmite los registros de compilación y espera a que el despliegue termine. Un despliegue correcto reemplaza la versión en ejecución de Bixie.

## Qué lo activa

- Cada push a `main`: GitHub Actions despliega el commit que activó el workflow.
- Manualmente: GitHub → Actions → Deploy Bixie to Altare → Run workflow.

No se programa un reinicio horario. El objetivo es publicar la versión de `main` y reiniciar el proceso como parte del despliegue.

## Token de Altare requerido

El token creado previamente con solo `servers:power` no es el token recomendado por la guía oficial de Deploy from CI.

En Altare:

1. Team → Settings → API tokens → Create token.
2. Selecciona el preset **Deploy from CI**.
3. Limítalo a la aplicación de Bixie (Only some apps), si la consola lo permite.
4. Copia el token una sola vez.

El preset oficial incluye `servers:view`, `servers:power` y `servers:console`.

En GitHub, abre Settings → Secrets and variables → Actions. Conserva estos nombres:

- `ALTARE_API_TOKEN`: reemplaza su valor por el nuevo token creado con el preset Deploy from CI.
- `ALTARE_TENANT_ID`: ID del equipo (tenant) en Altare.
- `ALTARE_BIXIE_APP_ID`: ID de la aplicación Bixie en Altare.

No es necesario cambiar el nombre del secreto a `ALTARE_TOKEN`: el workflow pasa explícitamente `ALTARE_API_TOKEN` a la acción oficial.

Nunca guardes el token en archivos del repositorio, variables de texto plano o capturas públicas.

## Evitar dos despliegues simultáneos

Las apps de Altare conectadas a GitHub despliegan cada push automáticamente por defecto. Como este workflow también despliega cada push, configura en la app de Altare:

**Deployments → Settings → When you push → Do nothing**

Así GitHub Actions será el único responsable de iniciar los despliegues. Si dejas el despliegue automático de Altare activado, un push puede iniciar dos despliegues del mismo commit.

Si no puedes cambiar ese ajuste todavía, evita hacer varios pushes de prueba hasta que la configuración esté coordinada.

## Qué hace y qué no hace

El workflow utiliza:

`altare-gg/deploy-action@v1`

con el ID de la app y del equipo guardados en los secretos. No llama directamente al endpoint de energía que recibió el desafío de Cloudflare.

El workflow no usa ni modifica OAuth de Matador. La acción oficial se encarga de iniciar el despliegue, mostrar sus registros y fallar si el despliegue no termina correctamente.

Un estado `live` confirma que Altare completó el despliegue; después, revisa los registros de la aplicación para verificar que el proceso de Bixie haya iniciado correctamente.
