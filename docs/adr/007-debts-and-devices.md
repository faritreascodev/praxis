# 007 · Deudas y varios dispositivos

Aceptada.

## Deudas

Una deuda es una cuenta de tipo préstamo o «me deben», con la persona, el número de cuotas, el ritmo y la primera fecha. No hay una tabla de cuotas: se calculan a partir de la deuda y sus pagos. Así un abono, una corrección o un pago deshecho no dejan totales desfasados.

Marcar una cuota crea una transferencia que guarda qué cuota cubre. La base impide dos pagos de la misma cuota. Desmarcarla envía ese pago a la papelera. Las cuotas sin pagar se reparten lo que falta, y un abono acorta el final. Pagar una deuda no cuenta como gasto del mes, igual que pagar la tarjeta.

## Sincronización

El servidor es la única fuente. Cada escritura sube la versión del espacio con un disparador dentro de la misma transacción. Los dispositivos visibles mantienen una conexión SSE que solo anuncia la versión nueva, y cada uno pide después el espacio con su sesión. Si su versión es la actual, la respuesta es 304 y no viajan datos.

- **Edición simultánea.** Cada registro lleva revisión. El segundo guardado se rechaza y no borra el primero.
- **Reintentos.** Cada operación tiene un identificador. Repetirla no duplica.
- **Sin red.** La cola envía los cambios en orden. Si otro dispositivo ya pagó la misma cuota, el cambio se descarta porque la intención era la misma. Los demás conflictos los decide la persona.
- **Lectura coherente.** El espacio se lee en varias consultas. Si la versión cambia entre medias, se vuelve a leer.
- **Interbloqueos.** Cada llamada es una transacción. Si PostgreSQL cancela una por interbloqueo, se repite.

Se descartó WebSocket, porque el aviso va en un solo sentido, y CRDT, porque los conflictos en registros cortos se entienden mejor eligiendo una versión.

## Aplicación móvil

La aplicación móvil es la misma web instalada (PWA). Comparte código, pruebas y modo sin conexión con el escritorio. Sustituye por ahora al cliente Flutter previsto, que duplicaría cada pantalla. No está en las tiendas y no envía notificaciones con la aplicación cerrada.

Para abrirla en el teléfono hace falta una dirección HTTPS, porque el navegador no permite instalar ni guardar datos sin conexión de otro modo.

## Límites

- Los avisos en vivo viven en la memoria de un proceso de API. Con varios procesos, cada conexión comprueba la versión cada 20 segundos.
- Cuando algo cambia se descarga el espacio completo. La carga incremental sigue pendiente.
- La posición de los nodos del grafo no se actualiza en vivo.
- No se calculan intereses. Se escribe el total que se va a pagar.
