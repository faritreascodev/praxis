# Estado del producto

| Área | Disponible | Pendiente |
|---|---|---|
| Identidad | Alta local, Argon2id, cookies, revocación por dispositivo, aislamiento y cambio de contraseña | Roles, auditoría y recuperación de cuenta |
| Navegación | Inicio personalizable, temas, menú adaptable, paleta y atajos | Atajos configurables y auditoría WCAG manual |
| Notas | Cuadernos, Markdown, bloques, versiones, enlaces inversos y tareas vinculadas | Adjuntos y dibujo |
| Calendario | Mes, agenda, eventos recurrentes, Próximamente y descarga ICS | Excepciones de una serie, zonas horarias, vista semanal y sincronización externa |
| Tareas y proyectos | Bandeja, Mi día, prioridad, plan y fecha límite, pasos, recurrencia, filtros, lista y Kanban | Hitos, comentarios, archivos, recordatorios fuera de la aplicación, sprints y colaboración |
| Objetivos | Ciclos anuales, áreas y resultados clave ponderados | Historial de mediciones |
| Aprendizaje | Biblioteca, importación CSV, competencias y evidencias | XLSX y rutas de aprendizaje |
| Tiempo y hábitos | Temporizador, registro manual, hábitos semanales y revisiones por período | Informes comparativos |
| Dinero | Cuentas, tarjetas, deudas por cuotas, movimientos, sueldo y pagos recurrentes, presupuesto por categoría, metas de ahorro, previsión del mes, libro e importación de extractos CSV con conciliación | Extractos XLSX o PDF, otras monedas e intereses |
| Segundo cerebro | Grafo con posiciones persistentes, relaciones, búsqueda SQL y filtros | Optimización para grandes volúmenes |
| Datos | Papelera, exportación e importación verificadas, migraciones 001 a 016 | Retención configurable y paginación |
| Dispositivos | Cambios en vivo entre web y móvil, barra inferior y menú Crear, sesiones recordadas | Dirección HTTPS para el teléfono, carga incremental |
| Sin conexión | PWA instalable, cola local, conflictos con elección de versión | Notificaciones push |

## Verificación

- apps/api/src/test.ts y life.test.ts cubren acceso, aislamiento, concurrencia, recurrencia, papelera, copia y restauración.
- apps/web/unit cubre fechas, métricas, finanzas, extractos, CSV, ICS y la cola sin conexión.
- apps/web/tests recorre los flujos en Chromium y revisa accesibilidad y ancho móvil.
- apps/web/compat comprueba el modo sin conexión en Chromium, Firefox y WebKit.
- El CI ejecuta life.test.ts sobre PostgreSQL 17. Compose, el proxy HTTPS y el rol limitado siguen sin validarse en un servidor.

Universidad y carrera no se han iniciado. La aplicación móvil es la PWA. Ver [ADR 007](../adr/007-debts-and-devices.md).

Siguiente entrega recomendada. Recordatorios y carga incremental del espacio.
