# 005 · Registro de módulos, recurrencia, papelera e importación

Aceptada.

## Registro único

Cada módulo se declara una vez como esquema en entities.ts. De ahí salen sus rutas, las columnas que se escriben, la lectura del espacio y la validación de una copia. Los nombres de tabla y columna proceden solo de esas constantes, nunca de la petición. Las notas conservan sus propias rutas por el historial. Añadir un módulo exige una migración, su esquema y, si participa en el grafo, ampliar resources y search_documents.

## Recurrencia

Una tarea recurrente es una sola fila abierta. Al completarla, un disparador crea la siguiente en la misma transacción, con los pasos sin marcar. Las repeticiones diarias omiten los días perdidos para no acumular copias vencidas. Los eventos guardan la regla y el cliente calcula las fechas visibles.

Límites conocidos:
- Una tarea mensual del día 31 pasa al último día del mes corto y continúa desde ese día.
- La fecha de referencia del servidor usa la zona America/Guayaquil.
- No hay excepciones para una fecha concreta de un evento.

## Papelera

Al eliminar se guarda la fila y sus dependencias como JSONB y se vacían las referencias que apuntaban a ella. Recuperar repone ambas si los extremos siguen existiendo. Se eligió esta opción frente a una columna de borrado para no tener que filtrar cada consulta. A cambio, la recuperación depende de la forma de la fila. Una migración futura que añada columnas obligatorias debe convertir también trash.data. No hay purga automática.

## Importación

La copia se valida completa antes de escribir y se inserta en una transacción. Los conflictos se omiten, por lo que combinar nunca sobrescribe. Si algún identificador pertenece a otro espacio, todos se derivan de forma determinista del espacio y del original. Repetir la importación da el mismo resultado.

## Evidencia frente a avance

Terminar un recurso no cambia ninguna competencia. El nivel procede de evidencias fechadas, con el grado de autonomía declarado. El avance de un objetivo procede de sus resultados clave, no del número de tareas cerradas.
