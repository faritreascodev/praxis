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
