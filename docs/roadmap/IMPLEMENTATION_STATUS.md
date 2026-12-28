# Primer corte local
| Incremento | Implementación | Verificación y límites |
|---|---|---|
| Base | apps/api/src/{auth,db,setup,app}.ts y migrations/001.sql. Sesiones privadas y membresías | Supertest con PGlite en disco, origen, credenciales, revocación, aislamiento y reinicio. PostgreSQL remoto pendiente |
| Interfaz | apps/web/app/{layout,page}.tsx y style.css. Geist, Lucide, CSS con variables, navegación plegable y temas | Edge en escritorio y recarga a 390 px. Falta auditoría WCAG y ampliar preferencias |
| Bandeja | Captura por Enter de tareas, búsqueda local Ctrl K | Playwright con cuenta efímera. Falta captura de otros tipos y paleta global |
| Mi día | Fecha civil del navegador, edición y cierre de tarea | Prueba unitaria de fechas y recorrido de navegador. Faltan zona configurable y vencimiento separado |
| Proyectos | Alta, asignación, lista, tablero de cuatro estados, arrastre y selector | Playwright prueba asignación, cambio de estado y arrastre. Falta editar proyectos y estados personalizados |
| Infraestructura | Dockerfile, docker-compose.yml y CI de GitHub | Compose config válido, motor local inaccesible. No se ejecutó CI remoto |

Comprobaciones locales satisfactorias con Node 26.8.2 y pnpm 12.4.2. TypeScript estricto, Oxlint, Prettier, dos pruebas de backend, un recorrido E2E en Edge y build Next. No se ha ensayado el asistente interactivo ni la descarga JSON. Sin datos de usuario precargados.
Siguiente entrega funcional, notas y captura universal según [backlog](BACKLOG.md). El MVP completo continúa pendiente.
