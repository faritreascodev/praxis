# Estado del producto

| Área | Disponible | Pendiente |
|---|---|---|
| Identidad | Alta local, Argon2id, cookies, revocación, aislamiento y cambio de contraseña | Roles, auditoría y recuperación de cuenta |
| Navegación | Inicio personalizable, temas, menú adaptable, paleta y atajos | Atajos configurables y auditoría WCAG manual |
| Notas | Cuadernos, Markdown, bloques, versiones, enlaces inversos y tareas vinculadas | Adjuntos y dibujo |
| Calendario | Mes, agenda, eventos recurrentes, Próximamente y descarga ICS | Excepciones de una serie, zonas horarias, vista semanal y sincronización externa |
| Tareas y proyectos | Bandeja, Mi día, prioridad, plan y fecha límite, pasos, recurrencia, filtros, lista y Kanban | Hitos, comentarios, archivos, recordatorios fuera de la aplicación, sprints y colaboración |
| Objetivos | Ciclos anuales, áreas y resultados clave ponderados | Historial de mediciones |
| Aprendizaje | Biblioteca, importación CSV, competencias y evidencias | XLSX y rutas de aprendizaje |
| Tiempo y hábitos | Temporizador, registro manual, hábitos semanales y revisiones por período | Informes comparativos |
| Contabilidad | Asiento simple USD, diario, caja y banco, resultado acumulado | Presupuestos, metas de ahorro, cuentas configurables, conciliación e informes |
| Segundo cerebro | Grafo con posiciones persistentes, relaciones, búsqueda SQL y filtros | Optimización para grandes volúmenes |
| Datos | Papelera, exportación e importación verificadas, migraciones 001 a 012 | Retención configurable y paginación |
| Sin conexión | PWA instalable, cola local, conflictos con elección de versión | Notificaciones push |

## Verificación

- apps/api/src/test.ts y life.test.ts cubren acceso, aislamiento, concurrencia, recurrencia, papelera, copia y restauración.
- apps/web/unit cubre fechas, métricas, CSV, ICS y la cola sin conexión.
- apps/web/tests recorre los flujos en Chromium y revisa accesibilidad y ancho móvil.
- apps/web/compat comprueba el modo sin conexión en Chromium, Firefox y WebKit.
- El CI ejecuta life.test.ts sobre PostgreSQL 17. Compose, el proxy HTTPS y el rol limitado siguen sin validarse en un servidor.

Universidad, carrera y la aplicación Flutter no se han iniciado.

Siguiente entrega recomendada. Presupuestos y metas de ahorro, recordatorios y carga incremental del espacio.
