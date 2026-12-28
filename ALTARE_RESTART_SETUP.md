# Despliegue y reinicio de Bixie en Altare desde GitHub Actions

El workflow `.github/workflows/restart-bixie-altare.yml` instala y utiliza el CLI oficial de Altare (`altr`). Inicia un nuevo despliegue desde el commit que activó GitHub Actions, transmite los registros de compilación y falla si Altare no completa el despliegue. Un despliegue correcto reemplaza la versión en ejecución de Bixie.

## Qué lo activa

- Cada push a `main`: GitHub Actions despliega exactamente el commit que activó el workflow.
- Manualmente: GitHub → Actions → Deploy Bixie to Altare → Run workflow.

No se programa un reinicio horario. Publicar un despliegue exitoso reemplaza el proceso que estaba en ejecución.

## Token de Altare requerido

El token creado previamente con solo `servers:power` no es el token recomendado por la guía oficial de CI.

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

El workflow pasa `ALTARE_API_TOKEN` al CLI como `ALTARE_TOKEN`, y el ID de equipo como `ALTARE_TEAM`. No es necesario cambiar los nombres de los secretos.

Nunca guardes el token en archivos del repositorio, variables de texto plano o capturas públicas.

## Evitar dos despliegues simultáneos

Las apps de Altare conectadas a GitHub despliegan cada push automáticamente por defecto. Como este workflow también despliega cada push, configura en la app de Altare:

**Deployments → Settings → When you push → Do nothing**

Así GitHub Actions será el único responsable de iniciar los despliegues. Si dejas el despliegue automático de Altare activado, un push puede iniciar dos despliegues del mismo commit.

Si no puedes cambiar ese ajuste todavía, evita hacer varios pushes de prueba hasta coordinar ambos mecanismos.

## Qué hace y qué no hace

El workflow instala el CLI oficial mediante el instalador de Altare, que comprueba el checksum del ejecutable, y ejecuta:

`altr deploy "$ALTARE_BIXIE_APP_ID" --ref "$GITHUB_SHA"`

El CLI usa el token del equipo; no necesita iniciar una sesión OAuth interactiva. La app debe estar desplegada desde GitHub para usar el mecanismo de despliegue Git.

El workflow no usa ni modifica OAuth de Matador. Tampoco llama al endpoint de energía que recibió el desafío de Cloudflare. Cuando termina, revisa los registros de la ejecución y de la app para confirmar que el proceso de Bixie inició correctamente.
