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
