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
