# Criterios
1. Sin cookie la lectura devuelve 401. Con origen distinto la escritura devuelve 403. Tras logout la sesión queda revocada.
2. Enter crea una sola tarea. Título vacío falla y una cuenta distinta recibe 404 al editar.
3. La fecha local determina Mi día. Cambiar el estado en una vista conserva proyecto y fecha en la otra tras reiniciar. El selector debe permitir cambiar de columna sin arrastrar.
4. Completar un curso no altera la evaluación de una competencia. Solo cambia al registrar una evidencia con fecha, nivel y autonomía.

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

## Vida y trabajo

- El avance de un objetivo pondera sus resultados clave, admite metas descendentes y queda entre 0 y 100.
- Completar una tarea recurrente deja una hecha y una nueva abierta con los pasos sin marcar. Repetir la petición no crea otra.
- Dos sesiones de tiempo no se solapan. Iniciar un segundo temporizador se rechaza.
- Marcar dos veces el mismo día de un hábito conserva una marca.
- Eliminar permite deshacer. Recuperar desde la papelera repone las relaciones cuyos extremos existen. Otra cuenta no ve ni recupera esos elementos.
- Exportar e importar en una cuenta vacía reproduce registros, versiones y posiciones. Repetir añade 0. Una copia inválida no guarda nada.
- La importación CSV muestra una vista previa, señala filas inválidas y omite duplicados.
- Sin conexión se puede crear un hábito y marcarlo. Al volver la red se sincroniza una sola vez.
- Las vistas principales superan las comprobaciones automáticas WCAG A y AA en claro y oscuro y no se desbordan a 390 px.

## Dinero

- El sueldo automático se registra una vez por fecha, aunque se abra en dos pestañas. Editarlo o eliminarlo no lo duplica.
- Un gasto variable pide confirmar el importe y se puede omitir.
- Pagar con tarjeta aumenta la deuda y cuenta como gasto. Pagar la tarjeta es una transferencia y no se cuenta otra vez.
- El límite mensual muestra lo que queda o el exceso con texto, no solo con color.
- La previsión de fin de mes parte de banco y efectivo y suma solo lo pendiente.
- Una cuenta con movimientos no se puede eliminar. Otra cuenta de usuario no puede usarla.
- Se puede empezar y anotar gastos sin conexión. Al volver la red se guardan una vez.

## Extractos del banco

- Lee archivos con líneas previas, punto y coma, acentos de Windows, coma decimal y columnas separadas de débito y crédito.
- Muestra todas las líneas antes de guardar. Las filas que no se entienden se indican con su número y motivo.
- Lo ya anotado queda sin marcar. Importar el mismo archivo otra vez no duplica.
- El sueldo que aparece en el extracto resuelve su fecha recurrente y no se registra dos veces.
- Cambiar la categoría de un comercio la aplica a sus otras líneas sin tocar lo ya decidido.
- Si el extracto trae saldo, se compara con el de PRAXIS. El saldo inicial solo cambia con la casilla marcada.

## Deudas

- Se anota a quién se debe, cuánto, en cuántas cuotas y desde cuándo. También lo que otros deben.
- Marcar una cuota descuenta el dinero de la cuenta elegida y reduce la deuda. Desmarcarla lo revierte.
- Dos dispositivos que marcan la misma cuota dejan un solo pago, también si uno estaba sin red.
- Un abono reduce lo que falta. Una deuda pagada pasa a Saldadas.
- Las cuotas próximas y atrasadas aparecen en Inicio, Próximamente y la previsión de fin de mes.

## Varios dispositivos

- Un cambio aparece en otro dispositivo abierto sin recargar.
- Si dos dispositivos editan lo mismo, el segundo recibe un aviso y no borra el primero.
- Desde Datos y ajustes se cierra la sesión de otro dispositivo.
- En el móvil, crear, Inicio, Mi día y Dinero están en la barra inferior, y Guardar queda siempre visible.
- Los controles táctiles miden al menos 44 píxeles de alto.
