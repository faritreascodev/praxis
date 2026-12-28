# Criterios
1. Sin cookie la lectura devuelve 401. Con origen distinto la escritura devuelve 403. Tras logout la sesión queda revocada.
2. Enter crea una sola tarea. Título vacío falla y una cuenta distinta recibe 404 al editar.
3. La fecha local determina Mi día. Cambiar el estado en una vista conserva proyecto y fecha en la otra tras reiniciar. El selector debe permitir cambiar de columna sin arrastrar.
4. Pendiente. Completar un curso no altera la evaluación hasta registrar evidencia y revisión.

## Second Brain
- Un usuario crea una conexión entre dos módulos. Tras volver a entrar puede recorrerla en ambos sentidos. Desvincular no borra los registros. Otra cuenta no puede leer ni alterar ese enlace.
- Reordenar bloques, deshacer una eliminación y guardar conserva tipos y orden. Cancelar el descarte mantiene el borrador.
- Una consulta por contenido y cuaderno encuentra la nota, respeta el espacio y permite abrir el grafo en ese nodo.
- Un proyecto que reúne notas, eventos, tareas y asientos permite recorrer ambos tipos de relación, filtrar por módulo y abrir el asiento asociado.

## Persistencia del segundo cerebro

- Una pausa guarda la nota válida sin recargar el espacio. Una respuesta perdida se puede reintentar sin duplicar la revisión. Los cambios realizados durante el envío se conservan.
- La vista previa carga el contenido seleccionado. Restaurar la versión 1 desde la 2 genera la 3 y conserva la 2. Una edición concurrente no sobrescribe el contenido más reciente.
- El historial funciona en 390 px de ancho. Las ediciones incompatibles pueden guardarse como copia.
- Tras arrastrar un nodo se escribe solo ese recurso. Recargar conserva las coordenadas y no provoca una nueva escritura. Se puede deshacer la última redistribución.
