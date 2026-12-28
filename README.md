# PRAXIS
Espacio personal en español. Primer corte local de acceso, organización y ejecución. Ver [estado](docs/roadmap/IMPLEMENTATION_STATUS.md) y [riesgos](docs/architecture/SECURITY.md).

## Arranque local en Windows
Con Node 24 LTS, pnpm 12.4.2 y PowerShell, desde la raíz ejecutar

```powershell
.\infrastructure\scripts\start.ps1
```

En el primer arranque indica tu correo y contraseña de 12 a 128 caracteres. Abre http://localhost:3100 usando ese nombre de host exacto. Para detener usa Ctrl+C. Repite el comando para volver. El script usa PGlite en apps/api/.data y deja allí un marcador de configuración. Una sola instancia. Con la aplicación detenida copia toda esa carpeta a un destino privado para conservar una copia. La descarga JSON solo incluye proyectos y tareas.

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


