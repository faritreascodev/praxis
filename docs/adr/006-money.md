# 006 · Dinero

Aceptada. Amplía el libro del ADR 002.

## Movimientos y libro

El uso diario necesita cuentas propias, categorías y corrección directa. Exigir Debe y Haber para anotar un almuerzo frena el registro. Los movimientos guardan gasto, ingreso o transferencia entre cuentas reales y se pueden editar, eliminar y recuperar. La pestaña Libro los presenta como partida doble junto con los asientos manuales. El diario anterior se conserva sin cambios y no se convierte, porque sus cuentas genéricas no equivalen a una cuenta real.

Los saldos se calculan siempre. Una corrección en el pasado no deja totales desfasados. Una cuenta con historial se archiva en lugar de eliminarse.

## Recurrentes

Una serie guarda su origen, su regla y la última fecha resuelta. Las fechas se cuentan desde el origen, de modo que el día 31 no se desplaza tras febrero. La misma regla está en SQL y en el cliente, con los mismos casos de prueba.

Las series automáticas se registran al abrir el espacio, sin un proceso en segundo plano. Si la aplicación pasa días cerrada, al abrirla se registran todas las fechas vencidas. Sin conexión esperan a la siguiente sincronización. Las series con confirmación admiten el importe real. Eliminar un pago registrado no lo vuelve a crear. Al reanudar una serie en pausa se ignoran las fechas de la pausa.

## Límites

- Solo USD. La fecha del servidor usa la zona America/Guayaquil. Desde un dispositivo en otra zona, un pago automático puede aparecer unas horas antes o después.
- El límite de una categoría es mensual y se aplica también a los meses anteriores.
- No se ajustan los pagos que caen en feriado o fin de semana, ni se calculan intereses.
- Los movimientos no aparecen en el grafo ni en la búsqueda avanzada, para no saturarlos. Se buscan en su pestaña y en la paleta.
- PRAXIS no se conecta a bancos ni mueve dinero.

## Extractos del banco

El archivo CSV se interpreta en el navegador y no se envía ni se guarda. Solo se guardan los movimientos elegidos. Se detectan el separador, la codificación, la fila de títulos, el orden de la fecha y el signo decimal, y las columnas se pueden corregir. No hay plantillas por banco, porque cada uno cambia su formato sin aviso.

Cada línea se compara con los movimientos de la cuenta que tienen el mismo importe. Los anotados a mano coinciden hasta con cuatro días de diferencia, y los que vienen de otro extracto solo en el mismo día. Un movimiento explica una sola línea. Lo que ya está anotado queda sin marcar y el usuario decide.

La identidad se deriva del contenido (UUID versión 8), así que repetir una petición no duplica. Una línea que corresponde a un recurrente resuelve su fecha, y la migración 014 evita que el pago se registre otra vez.

La categoría sugerida sale del historial propio y, si no lo hay, de una lista corta de comercios conocidos. No interviene ningún servicio externo.

Límites: CSV o texto, no XLSX ni PDF, hasta 5 MB y 5000 filas. Necesita conexión con el servidor. No guarda qué extractos se importaron.
