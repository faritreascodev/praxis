# Estado del producto

| Área | Disponible | Pendiente |
|---|---|---|
| Identidad | Alta local, Argon2id, cookies, revocación y aislamiento | Roles, auditoría y recuperación de cuenta |
| Navegación | Temas, menú adaptable, paleta, comandos, animación con movimiento reducido | Personalización de atajos y auditoría WCAG |
| Notas | Cuadernos, Markdown, fijado, enlaces inversos, búsqueda textual, tareas vinculadas | Historial, adjuntos, dibujo y autoguardado |
| Calendario | Mes, agenda por día, creación y edición de eventos, tareas compartidas | Recurrencia, cambios de zona, vista semanal, eliminación y sincronización |
| Tareas y proyectos | Bandeja, Mi día, prioridades, lista, Kanban, progreso y contexto | Subtareas, hitos, comentarios, archivos, recordatorios, colaboración |
| Contabilidad | Asiento simple USD, diario, caja y banco, resultado acumulado | Cuentas configurables, facturas, conciliación e informes por período |
| Segundo cerebro | Grafo, relaciones automáticas y manuales, búsqueda SQL paginada y filtros | Persistir la distribución, optimizar el espacio para grandes volúmenes |
| Datos | JSON de los cinco módulos, migraciones 001 a 005 | Importación, prueba de restauración y paginación |

Pruebas en apps/api/src/test.ts y apps/web/tests cubren acceso, persistencia local, aislamiento, arrastre, navegación de notas, fechas, validación contable y ancho móvil. Compose requiere validación con PostgreSQL en servidor. El alcance ampliado de las aplicaciones de referencia y las fases 3 a 6 siguen en desarrollo.

Siguiente entrega recomendada. Versionado de notas y recuperación de cambios, seguido de carga incremental del espacio y recordatorios.

