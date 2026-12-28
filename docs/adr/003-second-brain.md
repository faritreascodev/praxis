# 003 · Conocimiento conectado

## Identidad e integridad

Cada proyecto, tarea, nota, evento y asiento registra su UUID en resources dentro de la misma transacción. En 003 se importan los registros existentes. Cada tipo activa exactamente una FK generada que verifica espacio e identidad. Si se incorpora otro módulo, ampliar el conjunto de tipos, la FK, el disparador, la migración de filas y la vista de búsqueda.

Las relaciones de dominio se proyectan al leer los datos. Mover una tarea de proyecto cambia el grafo sin sincronizar duplicados. Las relaciones manuales son simétricas. El orden canónico de UUID evita duplicados en sentido inverso y permite renombrar con PUT. Eliminar una relación manual conserva los dos registros y cualquier vínculo de dominio.

## Editor y recuperación

Los bloques forman un documento ordenado JSONB. La API deriva el Markdown en la misma escritura. Se conserva la lectura de documentos anteriores como un único bloque para evitar reinterpretar su sintaxis. El texto y el Markdown resultante tienen un máximo de 30 000 caracteres cada uno. El aviso de salida no sustituye al historial de versiones ni al guardado automático.

## Rendimiento

La búsqueda consulta la vista search_documents por espacio. PostgreSQL combina websearch_to_tsquery con coincidencias parciales, sin depender de extensiones externas. La migración 004 añade un índice GIN para el contenido de notas. Las coincidencias parciales y el ranking pueden seguir requiriendo escaneos. Medir con EXPLAIN antes de dimensionar para bibliotecas grandes.

El cliente agrupa vecinos en un Map y carga Cytoscape solo al abrir el grafo. Se usa distribución de fuerzas para conjuntos conectados inferiores a 160 nodos y rejilla para conjuntos mayores o sin relaciones. El usuario puede acotar a vecinos o tipos. Las posiciones se conservan mientras el lienzo siga montado. El espacio completo aún se transfiere al iniciar y después de guardar.

