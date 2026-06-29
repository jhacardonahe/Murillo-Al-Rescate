# 🐾 Murillo al Rescate — Sistema de Gestión de Mascotas

> En honor a **Nerón** y **Trufa**. 🐶🐱
>
> *Todos los derechos reservados… a quien no quiera a los animales.*
> Para quienes sí los quieren: este proyecto es para ustedes.

**Murillo al Rescate** es una aplicación web (PWA) para **registrar, consultar,
buscar, actualizar y gestionar mascotas** de un refugio o fundación animal.
Incluye autenticación con **JWT**, control de **roles**, carga de **fotos** y un
**dashboard** de métricas. La lógica de negocio (base de datos, almacenamiento de
fotos) se resuelve mediante flujos de automatización en **n8n**, mientras que un
backend en **Flask** actúa como puerta de enlace segura.

---

## 📑 Tabla de contenidos

1. [¿Qué hace el proyecto?](#-qué-hace-el-proyecto)
2. [Arquitectura](#-arquitectura)
3. [Estructura del proyecto](#-estructura-del-proyecto)
4. [Requerimientos](#-requerimientos)
5. [Instalación paso a paso](#-instalación-paso-a-paso)
6. [Archivos que DEBES modificar](#-archivos-que-debes-modificar)
7. [Integración con n8n](#-integración-con-n8n)
8. [Tutorial de uso](#-tutorial-de-uso)
9. [Roles y permisos](#-roles-y-permisos)
10. [Despliegue en producción](#-despliegue-en-producción)
11. [Seguridad](#-seguridad)
12. [Solución de problemas](#-solución-de-problemas)

---

## 🎯 ¿Qué hace el proyecto?

- **Registro de mascotas** con datos (especie, raza, sexo, edad, descripción,
  conducta, ubicación GPS, datos del tutor) y hasta **3 fotos** (frontal,
  lateral, superior).
- **Consulta y búsqueda avanzada** por múltiples filtros.
- **Actualización** de la ficha y de las fotos de una mascota existente.
- **Dashboard** con métricas e indicadores.
- **Gestión de usuarios** con tres roles diferenciados.
- Funciona como **PWA** (instalable en el móvil, con `manifest.json` e iconos).

---

## 🏗 Arquitectura

```
┌─────────────────────┐
│   Navegador (PWA)    │  index.html + js/ + css/
└──────────┬──────────┘
           │ HTTPS (token JWT en cada petición)
           ▼
┌─────────────────────┐
│        Nginx        │  TLS + reverse proxy
└──────────┬──────────┘
           ▼
┌─────────────────────┐
│  Flask (server.py)  │  :8090
│  • Login + JWT      │  • Roles/permisos
│  • SQLite users.db  │  • Proxy /api/* (protegido)
└──────────┬──────────┘
           │ reenvía la petición autenticada
           ▼
┌─────────────────────┐
│   n8n (Webhooks)    │  lógica de negocio
│  • Google Sheets    │  ← base de datos
│  • Google Drive     │  ← almacenamiento de fotos
└─────────────────────┘
```

**Idea clave:** el navegador **nunca** llama a n8n directamente. Toda petición
pasa por `/api/*` en Flask, que valida el **token JWT** y el **rol** antes de
reenviarla al webhook de n8n correspondiente. Así, las URLs de n8n (que son
secretas) nunca quedan expuestas en el frontend.

---

## 📂 Estructura del proyecto

```
.
├── index.html                 # Interfaz completa (login, formularios, modales)
├── server.py                  # Backend Flask: auth JWT, usuarios y proxy a n8n
├── requirements.txt           # Dependencias Python
├── package.json               # Dependencia de Tailwind (build de CSS)
├── manifest.json              # Configuración PWA
├── favicon.ico
├── css/
│   └── styles.css             # Estilos compilados
├── src/
│   └── input.css              # Fuente de Tailwind
├── js/
│   ├── auth.js                # Manejo de sesión y token JWT (localStorage)
│   ├── api.js                 # Cliente API → /api/* (añade el token, reintentos)
│   ├── forms.js               # Lógica de formularios, fotos y validaciones
│   └── dashboard.js           # Render del dashboard y métricas
├── images/                    # Iconos PWA
├── n8n/
│   ├── Al_Rescate_Buscador_v3.workflow.json   # Plantilla del flujo (saneada)
│   └── README.md              # Cómo importar/sanear el flujo de n8n
├── nginx-murilloalrescate.conf.example        # Plantilla de configuración Nginx
├── .env.example               # Plantilla de variables de entorno
└── .gitignore
```

> `users.db`, `.env`, certificados y los exports `*.local.json` de n8n **no**
> están en el repositorio: se generan o se configuran localmente.

---

## ✅ Requerimientos

| Componente | Versión / Nota |
|---|---|
| **Python** | 3.10 o superior |
| **pip** | Para instalar dependencias |
| **n8n** | Una instancia accesible (cloud o self-hosted) con webhooks |
| **Cuenta Google** | Google Sheets (base de datos) + Google Drive (fotos) |
| **Node.js** | *Opcional*, solo si vas a recompilar Tailwind |
| **Nginx** | *Opcional*, recomendado para producción con HTTPS |

Dependencias Python (en `requirements.txt`):

```
flask>=3.0.0
PyJWT>=2.8.0
bcrypt>=4.0.0
```

---

## 🚀 Instalación paso a paso

```bash
# 1. Entra a la carpeta del proyecto
cd 0_Murillo_Al_Rescate_GIT

# 2. Crea y activa un entorno virtual
python3 -m venv .venv
source .venv/bin/activate        # En Windows: .venv\Scripts\activate

# 3. Instala las dependencias
pip install -r requirements.txt

# 4. Crea tu archivo de configuración a partir de la plantilla
cp .env.example .env

# 5. Genera un secreto JWT fuerte y pégalo en .env (JWT_SECRET)
python3 -c "import secrets; print(secrets.token_urlsafe(48))"

# 6. Edita .env y completa las URLs de los webhooks de n8n (ver más abajo)

# 7. Arranca el servidor
python3 server.py
```

El servidor queda disponible en **http://localhost:8090**.

En el **primer arranque** se crea automáticamente `users.db` con un usuario
inicial:

```
usuario:    admin
contraseña: admin123
```

> ⚠️ **Cambia esa contraseña de inmediato** desde la pantalla de gestión de
> usuarios.

---

## 🔧 Archivos que DEBES modificar

Para que el proyecto funcione en tu entorno, edita estos archivos:

| Archivo | Qué configurar | Obligatorio |
|---|---|---|
| **`.env`** | `JWT_SECRET` (secreto de los tokens) | ✅ Sí |
| **`.env`** | `WEBHOOK_REGISTRO`, `WEBHOOK_BASE`, `WEBHOOK_ACTUALIZAR`, `WEBHOOK_FOTOS`, `WEBHOOK_DASHBOARD` (URLs de tus webhooks de n8n) | ✅ Sí |
| **`.env`** | `PORT` (puerto, por defecto `8090`) | Opcional |
| **`n8n/Al_Rescate_Buscador_v3.workflow.json`** | Importarlo en n8n y vincular **tus** credenciales de Google Sheets/Drive y el ID de tu hoja/carpeta | ✅ Sí |
| **`nginx-murilloalrescate.conf.example`** | Tu dominio y rutas de certificados (solo producción) | Producción |

> 🔒 **No** edites secretos dentro del código fuente. Todo lo sensible vive en
> `.env`, que está excluido del repositorio por `.gitignore`.

---

## 🔌 Integración con n8n

El backend reenvía cada petición autenticada a un webhook de n8n. Cada ruta del
proxy mapea a una variable de entorno:

| Ruta Flask | Variable de entorno | Uso |
|---|---|---|
| `POST /api/registro` | `WEBHOOK_REGISTRO` | Alta de una mascota |
| `GET/POST /api/consulta` | `WEBHOOK_BASE` | Consulta de registros |
| `GET/POST /api/buscar` | `WEBHOOK_BASE` | Búsqueda avanzada |
| `POST/PUT /api/actualizar` | `WEBHOOK_ACTUALIZAR` | Actualización de un registro |
| `POST /api/fotos` | `WEBHOOK_FOTOS` | Actualización de fotos |
| `GET /api/dashboard` | `WEBHOOK_DASHBOARD` | Métricas del dashboard |

### Cómo conectar tu instancia de n8n

1. En n8n, ve a **Import from File** y carga
   `n8n/Al_Rescate_Buscador_v3.workflow.json` (la plantilla incluida).
2. Reemplaza los placeholders `REEMPLAZAR-*`:
   - **Credenciales** de Google Sheets y Google Drive (vincula las tuyas).
   - **IDs** de tu hoja de cálculo (`documentId`) y carpeta de Drive (`folderId`).
3. En cada nodo **Webhook**, copia su *Production URL* (incluye un UUID que actúa
   como secreto) y pégala en la variable correspondiente de tu `.env`.
4. Cada flujo debe terminar con un nodo **Respond to Webhook** que devuelva JSON.
5. Activa el workflow en n8n.

> 🔒 Las URLs de webhook contienen UUIDs que funcionan como credenciales:
> trátalas como secretos. Nunca las pongas en el código ni en el repositorio.
> Más detalles en [`n8n/README.md`](n8n/README.md).

---

## 📖 Tutorial de uso

1. **Inicia sesión** en `http://localhost:8090` con tu usuario y contraseña.
2. **Registrar una mascota:** abre el formulario de registro, completa los datos
   (especie, raza, sexo, edad, descripción, ubicación, datos del tutor) y sube
   hasta **3 fotos**. Las imágenes se comprimen automáticamente antes de enviarse.
3. **Buscar / consultar:** usa la búsqueda avanzada con filtros para encontrar
   mascotas registradas; abre la ficha para ver todos sus datos.
4. **Actualizar:** desde la ficha puedes editar la información o reemplazar las
   fotos.
5. **Dashboard:** revisa las métricas e indicadores del refugio.
6. **Gestión de usuarios** (solo `admin`): crea, edita el rol, cambia la
   contraseña o desactiva usuarios.

---

## 👥 Roles y permisos

Definidos en `server.py` (`ROLE_PERMISSIONS`):

| Permiso | admin | operador | registrador |
|---|:---:|:---:|:---:|
| Registrar (`registro`) | ✅ | ✅ | ✅ |
| Consultar (`consulta`) | ✅ | ✅ | ✅ |
| Buscar (`buscar`) | ✅ | ✅ | ✅ |
| Actualizar (`actualizar`) | ✅ | ✅ | ✅ |
| Dashboard (`dashboard`) | ✅ | ✅ | ❌ |
| Gestionar usuarios (`users`) | ✅ | ❌ | ❌ |

---

## 🌐 Despliegue en producción

1. Copia `nginx-murilloalrescate.conf.example` al servidor, renómbralo y ajusta:
   - `server_name` con tu dominio.
   - Las rutas de los certificados SSL (por ejemplo, generados con Certbot).
2. Sirve **siempre por HTTPS**.
3. Ejecuta `server.py` como servicio gestionado (systemd) o detrás de
   `gunicorn`, con las variables de entorno cargadas.
4. Asegúrate de que el firewall solo exponga los puertos necesarios (443).

---

## 🔐 Seguridad

- **Secretos fuera del repo:** `.env`, `users.db`, certificados (`*.pem`/`*.key`)
  y los exports reales de n8n (`*.local.json`) están en `.gitignore`.
- **Contraseñas:** se almacenan con **bcrypt** (nunca en texto plano).
- **Sesiones:** tokens **JWT** firmados con `JWT_SECRET`, expiran a las 8 horas.
- **Cambia `admin123`** en el primer uso.
- **Rota los UUIDs de los webhooks** de n8n si alguna vez se filtraron.
- El frontend nunca conoce las URLs de n8n: todo pasa por el proxy autenticado.

---

## 🛠 Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| El servidor no arranca y pide `JWT_SECRET` | Falta la variable | Define `JWT_SECRET` en `.env` |
| Error 401 al usar la app | Sesión expirada o token inválido | Vuelve a iniciar sesión |
| Error 403 en una acción | Tu rol no tiene ese permiso | Usa un usuario con el rol adecuado |
| Las peticiones a `/api/*` fallan | Webhook de n8n vacío o flujo inactivo | Revisa las variables `WEBHOOK_*` y activa el workflow |
| Las fotos no se guardan | Credenciales/ID de Drive sin configurar en n8n | Vincula Google Drive y ajusta el `folderId` |

---

## 📄 Licencia

Distribuido bajo la licencia **MIT**. Consulta el archivo [`LICENSE`](LICENSE)
para más detalles. En resumen: puedes usar, copiar y modificar el código
libremente, siempre que conserves el aviso de copyright.

---

<p align="center">
  Hecho con ❤️ por y para quienes rescatan. <br>
  <strong>En memoria y honor de Nerón y Trufa.</strong> 🐾
</p>
