# PRAXIS

[![CI](https://github.com/faritreascodev/praxis/actions/workflows/check.yml/badge.svg)](https://github.com/faritreascodev/praxis/actions/workflows/check.yml)

Espacio personal en español para conectar ideas, trabajo, tiempo y contabilidad. Next.js, Express y PostgreSQL en un monorepo TypeScript. Funciona localmente con PGlite y sin servicios de IA.

## De una idea a una tarea

1. Pulsa **N** y escribe una nota en Markdown. Elige un cuaderno y añade una etiqueta como #lectura en el texto.
2. Crea otra nota y abre **Vincular notas**. La primera mostrará un enlace de regreso.
3. En la nota, elige **Crear tarea**. Asígnale una fecha y proyecto. Abre la tarea desde el calendario para volver a la fuente.
4. En el proyecto, revisa la lista o el Kanban y agrega un evento o un asiento asociado.
5. En **Mi día**, consulta tus tareas, la agenda y las notas fijadas. Descarga el espacio en JSON desde la barra lateral.

| Tecla | Acción |
|---|---|
| Ctrl/Cmd + K, / o ? | Buscar y ejecutar comandos |
| ↑ ↓, Enter, Esc | Navegar, abrir y cerrar la paleta |
| T, N, E, P, A | Crear tarea, nota, evento, proyecto o asiento |
| 1–6 | Mi día, bandeja, tareas, notas, calendario y contabilidad |

Las teclas individuales se desactivan al escribir. El calendario usa hora civil local. El diario admite una moneda (USD), seis cuentas y asientos simples. Para corregirlos, registra el inverso. La aplicación está en desarrollo para uso personal.

[Arquitectura](docs/architecture/SYSTEM_DESIGN.md) · [STRIDE](docs/architecture/STRIDE.md) · [API](docs/api/openapi.yaml) · [Estado](docs/roadmap/IMPLEMENTATION_STATUS.md) · [Riesgos](docs/architecture/SECURITY.md)


## Arranque local en Windows
Con Node 24 LTS, pnpm 12.4.2 y PowerShell, desde la raíz ejecutar

```powershell
.\infrastructure\scripts\start.ps1
```

En el primer arranque indica tu correo y contraseña de 12 a 128 caracteres. Abre http://localhost:3100 usando ese nombre de host exacto. Para detener usa Ctrl+C. Repite el comando para volver. El script usa PGlite en apps/api/.data y deja allí un marcador de configuración. Una sola instancia. Con la aplicación detenida copia toda esa carpeta a un destino privado para conservar una copia. La descarga JSON incluye los cinco módulos y no sirve como copia de las credenciales.

## Otras plataformas
Ejecuta pnpm install --frozen-lockfile. Con ADMIN_EMAIL y ADMIN_PASSWORD temporales en el entorno ejecuta pnpm --filter api run setup una vez antes de iniciar el servidor. Retira esas variables y ejecuta pnpm dev. La API escucha en 127.0.0.1 puerto 4100. Si defines DATABASE_URL en ambos procesos se usa PostgreSQL. Las migraciones se aplican al abrir la conexión.

## Verificación
Con los puertos 3100 y 4111 libres ejecuta

```sh
pnpm check
pnpm test
pnpm --filter web build
pnpm --filter web exec playwright install chromium
pnpm --filter web exec playwright test
```

Con Edge instalado puedes omitir la instalación de Chromium definiendo BROWSER_CHANNEL=msedge. El test usa su propia base efímera. Para formatear usa pnpm exec prettier --write apps.

## Servidor privado de prueba
Copia .env.example a .env y asigna dos secretos distintos, aleatorios y hexadecimales de al menos 32 bytes y ORIGIN igual al origen HTTPS sin barra final. El archivo .env lo lee Compose. El rol se crea solo en un volumen nuevo.

```sh
docker compose config -q
docker compose up -d --build
docker compose exec -e ADMIN_EMAIL -e ADMIN_PASSWORD api pnpm --filter api run setup
```

En la última orden inyecta las dos variables de cuenta desde el entorno del operador y retíralas después. Publica únicamente web mediante un proxy TLS hacia 127.0.0.1:3100 en el host. Si Traefik está en la red Compose usa web:3100. API_INTERNAL se fija en compilación para los rewrites. HOST_API controla la escucha interna de Express. Comprueba docker compose ps y los health checks. Para detener sin borrar datos usa docker compose down. No publicar antes de verificar el despliegue y la recuperación.



