# REST v1
Base /api/v1. JSON y cookie sid. Origin obligatorio en POST y PUT.
| Método | Ruta | Entrada y respuesta |
|---|---|---|
|POST|/login|email, password de 12 a 128 caracteres → 204|
|POST|/logout|revoca sesión → 204|
|GET|/workspace|tasks y projects del espacio → 200|
|POST|/projects|name de 1 a 80 caracteres → 201 con id|
|POST|/tasks|tarea completa → 201 con id|
|PUT|/tasks/{id}|reemplazo de campos editables → 200 con id|

Tarea editable requiere title de 1 a 240 caracteres, state (inbox, todo, doing, done), project UUID o null y day YYYY-MM-DD o null. La lectura añade id y created.
Errores HTTP en texto. 400 validación, 401 sesión, 403 origen, 404 referencia no disponible, 409 duplicado, 413 tamaño, 429 límite. GET /health fuera de la base comprueba conexión.
## Ampliación 002

GET /workspace añade notes, events y journal. Las tareas aceptan priority de 0 a 2 y note UUID nullable. PUT sustituye campos editables, incluidos los opcionales. Las omisiones restablecen sus valores predeterminados.

POST /notes y PUT /notes/{id} escriben contenido y conexiones en una sola operación. POST /events y PUT /events/{id} requieren inicio anterior al fin dentro del día. POST /journal recibe centavos de USD y cuentas distintas. Los tres módulos admiten un proyecto opcional y devuelven el id guardado. Límite de cuerpo actualizado a 256 KiB. Ver [OpenAPI](openapi.yaml).

## Ampliación 003–005
GET /workspace añade connections y notes[].blocks. Los UUID de PUT /connections se ordenan de forma canónica dentro del espacio. DELETE /connections/{source}/{target} acepta cualquier orden. La operación solo afecta los enlaces manuales.

GET /search acepta texto y filtros combinables. Cada página devuelve hasta 25 elementos y more indica si hay una siguiente página. Las fechas son inclusivas. Para notas se utiliza la última edición en UTC. Cuando hay límites temporales se excluyen resultados sin fecha.

Las notas aceptan body o blocks. Si se envían ambos, manda blocks. La API genera el Markdown. Reemplazar una nota enviando únicamente body elimina la estructura de bloques. Los clientes deben conservar blocks cuando los reciben.

## Ampliación 006–007

GET /workspace incluye revision por nota. POST /notes y PUT /notes/{id} devuelven la nota completa. PUT exige la revisión que se editó. Un 409 indica que ha cambiado. Cada envío admite un requestId UUID que se debe reutilizar únicamente al reintentar esa misma operación. Los clientes anteriores deben actualizarse para enviar revision al editar.

GET /notes/{id}/versions admite before como cursor exclusivo. GET /notes/{id}/versions/{number} recupera una versión puntual. POST /notes/{id}/versions/{number}/restore recibe revision actual y opcionalmente requestId. Si el documento cambió, revisar la versión más reciente antes de intentarlo otra vez.

GET /graph/positions devuelve las coordenadas del espacio. PUT recibe un array de 1 a 400 puntos distintos con id, x e y en unidades del grafo. No se eliminan los elementos omitidos. Se rechaza el lote completo si incluye un recurso de otro espacio.

## Ampliación 008–012

Todos los módulos salvo las notas se sirven desde un registro único en entities.ts. Cada uno admite POST /{módulo}, PUT /{módulo}/{id} y DELETE /{módulo}/{id}. Módulos: goals, projects, tasks, events, courses, skills, evidence, time_entries, habits y reviews. El diario contable solo admite POST. PUT sustituye todos los campos editables.

Cabeceras de escritura. X-Praxis-Id fija el UUID al crear. X-Praxis-Op identifica la operación y permite repetirla sin duplicar. X-Praxis-Revision es la revisión editada y produce 409 si ya cambió. X-Praxis-Owner rechaza operaciones de otra cuenta.

Completar una tarea con repeat cierra esa ocurrencia y crea la siguiente. La ocurrencia cerrada deja de repetirse. Las sesiones de tiempo no se solapan y solo puede haber una en marcha. El nivel de una competencia se lee de su evidencia. No existe un campo para escribirlo.

DELETE mueve a la papelera. POST /trash/{id}/restore recupera el registro con las relaciones cuyos extremos existan. DELETE /trash/{id} es definitivo.

GET /export devuelve el formato praxis-2. POST /import acepta esa copia y las descargas anteriores, hasta 25 MB. Se valida entera y se guarda en una transacción. Lo existente no se sobrescribe, repetirla añade 0 y un proyecto con el mismo nombre se considera el mismo. Una copia de otra cuenta recibe identificadores nuevos.

POST /password exige la contraseña actual y cierra las demás sesiones.

## Ampliación 013

Módulos nuevos: accounts, categories, plans y movements. Los importes son centavos enteros de USD y siempre positivos. El tipo indica el sentido. Una transferencia exige target distinto de account y no admite category. La categoría debe ser del mismo tipo que el movimiento, o se responde 404.

Los saldos no se guardan. Se calculan desde opening y los movimientos. En card y loan, opening es la deuda inicial.

GET /workspace registra antes las fechas vencidas de los recurrentes con auto. Cada fecha se registra una vez aunque coincidan varias peticiones. Con auto en false, el cliente resuelve la fecha pendiente más antigua con PUT /plans/{id}/occurrences/{day} y el importe real, o la omite con skip. Los campos plan, occurrence y settled son de solo lectura.

DELETE /accounts/{id} responde 409 si la cuenta tiene movimientos o recurrentes. Se debe archivar. POST /journal sigue disponible para asientos manuales, que no cambian el saldo de las cuentas.

## Ampliación 014

La importación de extractos usa POST /import con movements. Cada movimiento puede llevar plan y occurrence para indicar qué fecha de un recurrente cubre. El siguiente GET /workspace da esa fecha por resuelta, también en series con confirmación o en pausa. Un id repetido se ignora y no cuenta en added.

## Ampliación 015 y 016

accounts admite party, installments y repeat. Las cuotas exigen tipo loan o receivable, due y un opening positivo. movements admite debt e installment, siempre juntos y solo en transferencias que entran o salen de esa deuda. Un segundo pago de la misma cuota responde 409.

GET /workspace incluye version y un ETag. Con If-None-Match y la misma versión responde 304. GET /changes es un flujo SSE con {version, by}. by repite la cabecera X-Praxis-Client de quien hizo el cambio y falta en la primera notificación. No incluye contenido.

POST /login admite remember con valor on, que mantiene la sesión hasta 30 días sin uso. Se permiten 8 intentos por cuenta y minuto. GET /sessions lista los dispositivos y DELETE /sessions/{id} cierra uno. Un flujo abierto con esa sesión termina en menos de 20 segundos.

ORIGIN admite varias direcciones separadas por comas.
