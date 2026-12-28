# Monolito modular
```mermaid
flowchart LR
 Web[Next.js] -->|proxy /api/v1| API[Express]
 Movil[PWA en el móvil] -->|proxy /api/v1| API
 API -.->|SSE con la versión| Web
 API -.->|SSE con la versión| Movil
 API --> Auth
 API --> Trabajo
 Auth --> PostgreSQL
 Trabajo --> PostgreSQL
```
Un origen público. La API resuelve identidad y espacio antes de operar. El servidor decide las transiciones. 

El modo sin conexión es opcional por dispositivo. Una copia local y una cola guardan los cambios con su identificador de operación y la revisión de partida. Al volver la red se envían en orden. Si el servidor tiene una revisión distinta, la persona elige conservar una de las dos o ambas. Los módulos comparten un registro validado. Ver [ADR 005](../adr/005-registry-recurrence-and-trash.md).
