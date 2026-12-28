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
