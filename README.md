# PRAXIS

[![CI](https://github.com/faritreascodev/praxis/actions/workflows/check.yml/badge.svg)](https://github.com/faritreascodev/praxis/actions/workflows/check.yml)

Espacio personal en español para conectar objetivos, trabajo, aprendizaje, hábitos, notas y contabilidad. Next.js, Express y PostgreSQL en un monorepo TypeScript. Funciona localmente con PGlite y sin servicios de IA.

## Qué incluye

- **Inicio** reúne lo de hoy, los avisos, los objetivos y los hábitos. Personalizar oculta los bloques que no uses.
- **Tareas** con plan, fecha límite, pasos, prioridad y repetición. Al completar una recurrente aparece la siguiente.
- **Objetivos** por año con resultados clave. El avance sale de las mediciones, no de las tareas cerradas.
- **Aprendizaje** con biblioteca, importación CSV con vista previa y competencias. Terminar un curso no sube el nivel. Lo hace la evidencia.
- **Dinero** registra tu sueldo en su fecha, tus gastos, tarjetas, deudas y metas de ahorro. Muestra lo disponible, lo que queda de cada presupuesto y la previsión de fin de mes. Importa el extracto CSV del banco, sugiere categorías y no repite lo que ya anotaste.
- **Deudas** guarda lo que debes y lo que te deben. Marcas cada cuota al pagarla y ves lo que falta.
- **Varios dispositivos** ven los cambios al momento. Desde Ajustes puedes cerrar la sesión de cualquiera.
- **Enfoque** mide sesiones sin solapes. **Hábitos** y **Revisiones** cierran la semana.
- **Modo offline** permite trabajar sin red y resolver conflictos al volver.
- **Datos y ajustes** contiene la papelera, la copia, la importación y el cambio de contraseña.

## Second Brain

![Proyecto de ejemplo con siete vecinos de una nota](docs/product/graph-example.png)

*Captura de una prueba automatizada con datos ficticios.*

- **G** o **7** abre el grafo. Selecciona un nodo o usa la lista «Elemento activo». Filtra por tipo, aísla sus vecinos y abre cualquier registro desde el panel. Arrastra los nodos, amplía con la rueda y recupera el encuadre con Ajustar vista.
- **Conectar** crea un enlace manual entre dos registros. Elige el destino y escribe el significado del vínculo. Repite la operación para cambiar el nombre. Desvincular mantiene ambos registros intactos. Las flechas se modifican editando el proyecto, el origen de la tarea o las menciones de la nota.
- **B** u **8** abre la búsqueda avanzada. Combina texto, #etiquetas, proyecto, fechas y tipo. Si eliges Nota puedes acotar por cuaderno o fijadas. Si eliges Tarea puedes filtrar por estado. Busca por ejemplo `"movilidad urbana" OR transporte -borrador`. Usa el botón Grafo del resultado para abrir su entorno.
- **N** abre el editor. Escribe `/` en un bloque vacío y elige con ↑, ↓ y Enter. Se admiten texto Markdown, encabezados, listas, pendientes, citas y código. Usa Shift + Enter para insertar, Alt + ↑ o ↓ para mover, Ctrl/Cmd + S para guardar. Los pendientes del documento no crean tareas automáticamente.

## Guardado e historial

El editor guarda notas con título y cuaderno después de 1,2 segundos de pausa. Puedes seguir escribiendo durante el envío. Espera **Guardado** antes de salir del navegador. Si se corta la conexión, **Reintentar** vuelve a enviar la misma operación sin duplicarla. Si otra pestaña guardó primero, elige **Guardar como copia** para conservar los dos textos.

Abre **Notas → Historial**, selecciona una versión y revisa el contenido. Al confirmar **Restaurar** se crea una nueva revisión. Las versiones anteriores se conservan. La versión 1 de las notas que ya existían corresponde al momento de la migración.

![Vista previa y restauración de una nota de prueba](docs/product/versions.png)

El grafo guarda las posiciones al soltar cada nodo. **Redistribuir** afecta solo a los elementos visibles. Puedes deshacer la última redistribución mientras el lienzo siga abierto y antes de volver a mover nodos. El zoom y el encuadre se adaptan a la pantalla.

[Diseño del historial y la persistencia](docs/adr/004-revisions-and-layout.md) · [Diseño del grafo](docs/adr/003-second-brain.md)



## De una idea a una tarea

1. Pulsa **N** y escribe una nota en Markdown. Elige un cuaderno y añade una etiqueta como #lectura en el texto.
2. Crea otra nota y abre **Vincular notas**. La primera mostrará un enlace de regreso.
3. En la nota, elige **Crear tarea**. Asígnale una fecha y proyecto. Abre la tarea desde el calendario para volver a la fuente.
4. En el proyecto, revisa la lista o el Kanban y agrega un evento o un gasto asociado.
5. En **Mi día**, consulta tus tareas, la agenda y las notas fijadas. Descarga una copia desde **Datos y ajustes**.

| Tecla | Acción |
|---|---|
| Ctrl/Cmd + K, / o ? | Buscar y ejecutar comandos |
| ↑ ↓, Enter, Esc | Navegar, abrir y cerrar la paleta |
| T, N, E, P, A | Crear tarea, nota, evento, proyecto o movimiento de dinero |
| 1–8 | Mi día, bandeja, tareas, notas, calendario, dinero, grafo y búsqueda |
| C, D | Abrir el menú Crear y anotar una deuda |
| H, U | Inicio y Próximamente |
| O, R, L | Objetivos, hábitos y aprendizaje |
| F, V | Enfoque y revisiones |
| , | Datos y ajustes |

Las teclas individuales se desactivan al escribir. El calendario usa hora civil local. El dinero se registra en USD. Los movimientos se corrigen directamente. Los asientos manuales del Libro se corrigen con el inverso. La aplicación está en desarrollo para uso personal.

[Arquitectura](docs/architecture/SYSTEM_DESIGN.md) · [STRIDE](docs/architecture/STRIDE.md) · [API](docs/api/openapi.yaml) · [Estado](docs/roadmap/IMPLEMENTATION_STATUS.md) · [Riesgos](docs/architecture/SECURITY.md)


## Arranque local en Windows
Con Node 24 LTS, pnpm 12.4.2 y PowerShell, desde la raíz ejecutar

```powershell
.\infrastructure\scripts\start.ps1
```

En el primer arranque indica tu correo y contraseña de 12 a 128 caracteres. Abre http://localhost:3100 usando ese nombre de host exacto. Para detener usa Ctrl+C. Repite el comando para volver. El script usa PGlite en apps/api/.data y deja allí un marcador de configuración. Una sola instancia. Con la aplicación detenida copia toda esa carpeta a un destino privado para conservar una copia. La copia de **Datos y ajustes** contiene todos los módulos, las versiones y las posiciones, y se puede volver a importar. No incluye la cuenta ni la papelera. Para conservarlas usa una copia completa de la carpeta.

## Abrirla en el móvil
El teléfono necesita una dirección HTTPS que llegue a este equipo. Una opción privada y sin abrir puertos es [Tailscale](https://tailscale.com/kb/1312/serve), instalado en el equipo y en el teléfono con la misma cuenta. Este recorrido aún no se ha comprobado en un teléfono real.

1. En el equipo, publica la web dentro de tu red privada. El comando muestra la dirección.

```powershell
tailscale serve --bg 3100
```

2. Arranca PRAXIS con esa dirección.

```powershell
.\infrastructure\scripts\start.ps1 -Origen https://equipo.red.ts.net
```

3. Ábrela en el teléfono, entra marcando **Mantener la sesión** y usa **Instalar** o **Añadir a pantalla de inicio**. Activa el **Modo offline** para trabajar cuando el equipo esté apagado. Los cambios se envían cuando vuelve.

No uses Tailscale Funnel ni abras el puerto en el router, porque harían pública la aplicación.

## Otras plataformas
Ejecuta pnpm install --frozen-lockfile. Con ADMIN_EMAIL y ADMIN_PASSWORD temporales en el entorno ejecuta pnpm --filter api run setup una vez antes de iniciar el servidor. Retira esas variables y ejecuta pnpm dev, o pnpm start para la versión de producción que admite instalación y modo offline. La API escucha en 127.0.0.1 puerto 4100. Si defines DATABASE_URL en ambos procesos se usa PostgreSQL. Las migraciones se aplican al abrir la conexión.

## Verificación
Con los puertos 3100, 4100 y 4111 libres ejecuta los comandos siguientes. WEB_PORT cambia el primero si la aplicación está en uso.

```sh
pnpm check
pnpm test
pnpm --filter web build
pnpm --filter web exec playwright install chromium firefox webkit
pnpm --filter web exec playwright test
pnpm --filter web exec playwright test --config playwright.pwa.config.ts
```

Con Edge instalado puedes omitir la instalación de Chromium definiendo BROWSER_CHANNEL=msedge. El test usa su propia base efímera. Para formatear usa pnpm exec prettier --write apps.

## Servidor privado de prueba
Copia .env.example a .env y asigna dos secretos distintos, aleatorios y hexadecimales de al menos 32 bytes y ORIGIN igual al origen HTTPS sin barra final. Admite varios separados por comas. El archivo .env lo lee Compose. El rol se crea solo en un volumen nuevo.

```sh
docker compose config -q
docker compose up -d --build
docker compose exec -e ADMIN_EMAIL -e ADMIN_PASSWORD api pnpm --filter api run setup
```

En la última orden inyecta las dos variables de cuenta desde el entorno del operador y retíralas después. Publica únicamente web mediante un proxy TLS hacia 127.0.0.1:3100 en el host. Si Traefik está en la red Compose usa web:3100. API_INTERNAL se fija en compilación para los rewrites. HOST_API controla la escucha interna de Express. Comprueba docker compose ps y los health checks. Para detener sin borrar datos usa docker compose down. No publicar antes de verificar el despliegue y la recuperación.





