# STRIDE · PRAXIS

El navegador cruza una frontera de confianza al escribir en /api/v1. El proxy entrega la cookie a Express. El router resuelve la membresía antes de consultar datos. La descarga JSON, el directorio PGlite y las copias salen de esa protección y requieren controles del sistema operativo.

| Amenaza | Caso de abuso | Control aplicado | Riesgo pendiente |
|---|---|---|---|
| Suplantación | Reutilizar una sesión cerrada | Token aleatorio, digest en base, caducidad, logout cierre de las demás sesiones al cambiar la contraseña, lista de dispositivos y cierre remoto | Segundo factor. Una sesión recordada dura hasta 30 días sin uso |
| Manipulación | Alterar un importe o un enlace | Validación estricta, entero positivo, dos cuentas distintas, FK compuestas y escritura atómica de enlaces, revisión esperada en cada edición e importación validada en una transacción | Marcas de hábito sin revisión, gana la última |
| Repudio | Negar la creación de un asiento | Diario sin edición por API y fecha del servidor | Registrar actor y auditoría protegida antes de colaborar |
| Divulgación | Consultar otra cuenta o cargar píxeles externos | Ámbito por sesión, Markdown sin HTML ni imágenes, enlaces HTTP(S) sin referrer, copia sin datos de sesión, avisos en vivo sin contenido | Cifrado de copias y control de exportaciones |
| Denegación | Saturar login o enviar contenido grande | Límite de login por cuenta y global, hasta 24 conexiones en vivo por espacio, cuerpo de 256 KiB, 25 MB solo para importar con sesión y notas de 30 000 caracteres | Consulta de espacio sin paginar, límites globales y pruebas de carga |
| Elevación | Asignar un proyecto ajeno o forzar space | Claves compuestas y espacio derivado de sesión, pruebas con dos cuentas | Separar rol migrador, privilegios por miembro y políticas a nivel de fila |

La revisión es de diseño. Falta una auditoría independiente. Para reportar vulnerabilidades, evita publicar credenciales, volcados o información personal en issues.
