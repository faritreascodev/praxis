# Límites
El servidor exige origen exacto en escrituras y no abre CORS. Cookie HttpOnly SameSite Strict con Secure en producción. Token aleatorio de 32 bytes, digest SHA-256 y vencimiento de 12 horas. Argon2id para contraseñas. Consultas parametrizadas y membresía obligatoria. Registro de método y código sin cuerpo.
Antes de publicar, separar usuario de migración y ejecución, limitar intentos por cliente detrás del proxy, sustituir CSP inline por nonces, probar restauración, limpiar sesiones caducadas y auditar dependencias. Compose define un rol de aplicación sin superusuario que también migra. Mantener en entorno privado.

