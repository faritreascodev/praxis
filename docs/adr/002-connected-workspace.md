# 002 · Conexiones entre módulos

Aceptada. Una nota se referencia por UUID estable aunque cambie de título. Cada enlace dirigido se guarda una vez y se consulta al revés para mostrar menciones. Una tarea admite una nota de origen. El vínculo de proyecto permite reunir entidades sin copiar su contenido. Se evita una tabla genérica con identificadores de destino sin FK.

El primer libro admite asientos simples. Una fila contiene un importe en centavos y las dos cuentas. Esto garantiza que debe y haber sean iguales y evita saldos persistidos que se desactualicen. Los asientos compuestos necesitarán cabecera y líneas con validación transaccional.

Para el volumen personal inicial, la API entrega una instantánea y el navegador filtra. El editor y la vista de notas están separados. El renderizador Markdown se carga al leer una nota. Con bibliotecas grandes se debe paginar, recuperar contenido bajo demanda y buscar en PostgreSQL. No hay mediciones de carga suficientes para fijar un umbral.
