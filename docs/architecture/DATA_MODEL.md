# Modelo inicial
```mermaid
erDiagram
 users ||--o{ sessions : posee
 users ||--o{ members : integra
 spaces ||--|{ members : incluye
 spaces ||--o{ tasks : contiene
 spaces ||--o{ projects : organiza
 projects o|--o{ tasks : agrupa
```
Una membresía por par. El primer acceso elige el espacio personal. Clave externa compuesta para impedir cruces de proyecto. Día civil nullable para planificación, separado del estado. Bandeja es el estado inicial de la tarea. Sin borrado físico de tareas. Índices por espacio y día y tokens por digest.
En siguientes cortes, un inbox general conservará la captura original con claves opcionales únicas a tarea, nota o evento. Objetivos y cursos se unirán mediante tablas puente. Una competencia admite muchas evaluaciones con evidencias independientes de las sesiones.

## Migración 002
```mermaid
erDiagram
 spaces ||--o{ notes : contiene
 spaces ||--o{ events : contiene
 spaces ||--o{ journal : contiene
 notes ||--o{ note_links : origen
 notes ||--o{ note_links : destino
 notes o|--o{ tasks : inspira
 projects o|--o{ notes : agrupa
 projects o|--o{ events : planifica
 projects o|--o{ journal : imputa
```

Las referencias incluyen el espacio. El diario fija un único importe para las dos cuentas. Ver [ADR 002](../adr/002-connected-workspace.md).

## Migraciones 003–005

```mermaid
erDiagram
 spaces ||--o{ resources : delimita
 resources ||--o{ connections : origen
 resources ||--o{ connections : destino
 notes {
   uuid id PK
   jsonb blocks
   text body
 }
```

Una identidad corresponde exactamente a un proyecto, tarea, nota, evento o asiento. Las FK generadas y el registro tras la inserción mantienen el ámbito. La vista search_documents reúne texto y filtros. El orden del array blocks corresponde al orden de lectura. Ver [ADR 003](../adr/003-second-brain.md).

## Migraciones 006–007

```mermaid
erDiagram
 notes ||--|{ note_versions : conserva
 resources ||--o| graph_positions : ubica
 spaces ||--o{ note_versions : delimita
 spaces ||--o{ graph_positions : delimita
```

note_versions se identifica por espacio, nota y revisión. La clave única de espacio y request_id permite reintentos. graph_positions se identifica por espacio y recurso. Ambas claves foráneas compuestas impiden cruzar espacios. Ver [ADR 004](../adr/004-revisions-and-layout.md).

## Migraciones 008–012

```mermaid
erDiagram
 goals o|--o{ projects : orienta
 goals o|--o{ tasks : orienta
 goals o|--o{ courses : orienta
 skills ||--o{ evidence : demuestra
 courses o|--o{ evidence : origina
 tasks o|--o{ time_entries : ocupa
 courses o|--o{ time_entries : ocupa
 skills o|--o{ time_entries : ejercita
 habits ||--o{ habit_entries : marca
 spaces ||--o{ reviews : resume
 spaces ||--o{ trash : aparta
```

- 008 añade revisión e identificador de operación a tareas y eventos, y el de creación también a proyectos y asientos.
- 009 crea goals, amplía tareas, proyectos y eventos y define la recurrencia de tareas.
- 010 crea courses, skills, evidence, time_entries, habits, habit_entries y reviews.
- 011 incorpora objetivos, recursos y competencias al grafo y a la búsqueda.
- 012 crea trash y las funciones que apartan, recuperan e importan en una transacción.

Los resultados clave y los pasos de una tarea son listas JSONB acotadas porque se editan siempre con su registro. Hay una revisión por tipo y período. Ver [ADR 005](../adr/005-registry-recurrence-and-trash.md).

## Migración 013

```mermaid
erDiagram
 accounts ||--o{ movements : origen
 accounts o|--o{ movements : destino
 categories o|--o{ movements : clasifica
 plans o|--o{ movements : genera
 accounts ||--o{ plans : origen
 categories o|--o{ plans : clasifica
 projects o|--o{ movements : imputa
```

La clave de espacio, recurrente y fecha impide registrar dos veces el mismo pago. La clave foránea de categoría incluye el tipo. Una meta de ahorro es una cuenta con target_cents y due. Ver [ADR 006](../adr/006-money.md).

## Migración 014

Reemplaza post_due. Antes de registrar pagos, adelanta settled en las series cuya siguiente fecha ya tiene un movimiento importado. No cambia tablas ni datos.

## Migraciones 015 y 016

015 añade a accounts la persona, las cuotas y el ritmo, y a movements la deuda y la cuota que paga. La clave de espacio, deuda y cuota impide pagar dos veces.

016 añade version a spaces, con disparadores por sentencia en las tablas del espacio, y a sessions un identificador público, el nombre del dispositivo, el último uso y si se recuerda. El token nunca sale de la base. Ver [ADR 007](../adr/007-debts-and-devices.md).
