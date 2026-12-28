# 004 · Versiones y distribución del grafo

## Notas

La migración 006 toma la nota actual y sus menciones como versión 1. No permite recuperar ediciones anteriores a esa migración. Cada escritura actualiza la nota y sus enlaces y registra una instantánea JSONB en la misma sentencia. La clave de revisión es local a la nota y al espacio. La copia incluye el proyecto, título, cuaderno, fijado, bloques, texto y referencias salientes. No se revierten los cambios en las tareas, los enlaces entrantes ni los vínculos manuales del grafo.

Se eligieron instantáneas completas por simplicidad de lectura y recuperación. No hay purga automática. El almacenamiento crece con las revisiones. La lista solicita 20 metadatos por página y difiere el cuerpo hasta la vista previa. Restaurar crea otra revisión. Las versiones nunca se actualizan desde la API.

El editor agrupa cambios durante 1,2 segundos con un máximo de 12 segundos de escritura continua cuando no hay una solicitud pendiente. Al ocultar la pestaña intenta guardar. Una generación identifica los cambios mientras se espera la respuesta. El editor no recarga el espacio ni vuelve a construir el grafo por cada pulsación. Se exige título y cuaderno. No se conservan borradores privados en localStorage. Cerrar antes de recibir confirmación puede perder cambios.

La revisión esperada evita sobrescrituras entre pestañas. Un requestId identifica una sola operación, incluido su contenido. Ante una respuesta perdida se reenvía la misma operación antes de procesar las siguientes. Si la revisión ya cambió, la interfaz permite conservar el borrador en una nota separada. No se combinan textos automáticamente.

## Grafo

La migración 007 vincula cada coordenada al recurso y su espacio. Las posiciones en unidades del lienzo se recuperan al entrar en el grafo. Las posiciones faltantes se generan una vez. Agregar elementos conserva los anteriores. Los cambios se envían al soltar el nodo o al redistribuir, en lotes de hasta 400. Si la misma posición se modifica mientras hay una petición pendiente se conserva la última. Una recarga mientras hay cambios sin confirmar puede perderlos.

La posición pertenece al espacio. Entre sesiones concurrentes se conserva la última escritura de cada nodo. Los filtros, el zoom, el encuadre y deshacer la última redistribución son locales y temporales. El ajuste de encuadre adapta el dibujo al tamaño del dispositivo.

