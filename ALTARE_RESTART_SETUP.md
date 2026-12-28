# Despliegue y reinicio de Bixie en Altare desde GitHub Actions

El workflow `.github/workflows/restart-bixie-altare.yml` llama a un Deploy Hook de Altare. El hook inicia el despliegue del último commit de la rama que se seleccionó al crearlo. Cuando el despliegue termina correctamente, Altare sustituye el proceso de Bixie por la nueva versión.

## Qué lo activa

- Cada push a `main`: GitHub Actions envía un `POST` al Deploy Hook.
- Manualmente: GitHub → Actions → Deploy Bixie to Altare → Run workflow.

No se programa un reinicio horario. El objetivo es desplegar la última versión de `main` cuando se publique o cuando se solicite manualmente.

## Crear el Deploy Hook en Altare

1. Abre la aplicación Bixie en la consola de Altare.
2. Entra en **Deployments → Deploy hooks**.
3. Crea un hook y selecciona la rama `main`.
4. Copia la URL completa que genera Altare. Esa URL contiene un secreto; no la publiques ni la envíes por chat.

Altare documenta los Deploy Hooks como URLs secretas que inician un despliegue al recibir una solicitud `POST`.

## Guardar el hook en GitHub

Abre GitHub → Settings → Secrets and variables → Actions → New repository secret.

Crea este secreto:

- `ALTARE_DEPLOY_HOOK_URL`: pega la URL completa del Deploy Hook que generó Altare.

El workflow actual solo necesita este secreto. Los secretos anteriores `ALTARE_API_TOKEN`, `ALTARE_TENANT_ID` y `ALTARE_BIXIE_APP_ID` ya no se utilizan en este método; puedes dejarlos guardados mientras verificas que el hook funciona y eliminarlos después desde GitHub si ya no los necesitas.

## Evitar dos despliegues simultáneos

Las apps de Altare conectadas a GitHub despliegan cada push automáticamente por defecto. Como este workflow también despliega cada push, configura en la app de Altare:

**Deployments → Settings → When you push → Do nothing**

Así GitHub Actions será el único responsable de iniciar los despliegues. Si dejas el despliegue automático de Altare activado, un push puede iniciar dos despliegues del mismo commit.

## Qué confirma GitHub

El workflow comprueba que el hook devuelve una respuesta HTTP 2xx y que no sea una página de desafío de Cloudflare. Esto confirma que la solicitud al hook fue aceptada, pero no sustituye la comprobación de que el nuevo proceso de Bixie haya quedado activo.

Después de una ejecución correcta, revisa **Deployments → History** y la consola de Bixie en Altare para confirmar que el commit de `main` está activo y que el proceso arrancó correctamente.

El Deploy Hook no utiliza OAuth de Matador ni una sesión interactiva de Altare. Su URL debe tratarse como una contraseña: cualquier persona que la obtenga podría solicitar despliegues de la rama configurada.
