# Automatización n8n — Al Rescate

Aquí va el flujo de trabajo (workflow) de n8n que da soporte al backend.

## Dónde pegar el JSON

Exporta el flujo desde n8n (**⋯ → Download** o *Copy to clipboard*) y guárdalo
en esta carpeta, por ejemplo:

```
n8n/murillo-al-rescate.workflow.json
```

Para reimportarlo: en n8n usa **Import from File** y selecciona ese archivo.

## ⚠️ Antes de subirlo a GitHub — sanea el JSON

El export de n8n contiene datos sensibles. **Revisa y limpia** estos campos:

- **`"path"`** dentro de los nodos *Webhook*: es el UUID que actúa como
  secreto. Reemplázalo por un placeholder, p. ej. `"xxxxxxxx-registro"`.
- **`"webhookId"`**: mismo criterio.
- **`"credentials"`**: nombres/IDs de credenciales (DB, Google, APIs).
  n8n normalmente no exporta el secreto en sí, pero sí el nombre/ID; bórralos
  o renómbralos a algo genérico.
- Cualquier **host, usuario, token, ruta o email** que aparezca en los nodos.

> Regla práctica: si al reimportar el JSON alguien pudiera invocar tus webhooks
> o ver a qué cuentas te conectas, todavía no está saneado.

## Convención sugerida

- `*.workflow.json`  → versión **saneada** (segura para el repo).
- `*.local.json`     → versión **real** con UUIDs/credenciales; **se ignora**
  por `.gitignore` y nunca se sube.
