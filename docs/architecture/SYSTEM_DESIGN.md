# Monolito modular
```mermaid
flowchart LR
 Web[Next.js] -->|proxy /api/v1| API[Express]
 Flutter[Futuro cliente] -.-> API
 API --> Auth
 API --> Trabajo
 Auth --> PostgreSQL
 Trabajo --> PostgreSQL
```
Un origen público. La API resuelve identidad y espacio antes de operar. El servidor decide las transiciones. Para sincronización futura usar versiones por registro, cola local idempotente y resolución explícita de ediciones concurrentes. No hay modo offline.
