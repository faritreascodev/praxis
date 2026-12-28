export const priorities = ["Normal", "Importante", "Urgente"];
export const goalStates = {
  active: "Activo",
  paused: "En pausa",
  done: "Alcanzado",
  dropped: "Abandonado",
};
export const projectStates = {
  active: "Activo",
  paused: "En pausa",
  done: "Terminado",
};
export const courseKinds: Record<string, string> = {
  course: "Curso",
  book: "Libro",
  video: "Video",
  docs: "Documentación",
  article: "Artículo",
  lab: "Laboratorio",
  certification: "Certificación",
};
export const courseStates = {
  pending: "Pendiente",
  planned: "Planificado",
  doing: "En progreso",
  paused: "En pausa",
  done: "Completado",
  dropped: "Abandonado",
};
export const ownerships = { owned: "Lo tengo", wishlist: "Lista de deseos" };
export const autonomies: Record<string, string> = {
  alone: "Sin IA",
  docs: "Con documentación",
  tutor: "IA como tutoría conceptual",
  assisted: "Asistencia parcial de IA",
  generated: "Código generado con IA",
};
export const activities: Record<string, string> = {
  work: "Trabajo",
  theory: "Teoría",
  guided: "Práctica guiada",
  practice: "Práctica autónoma",
  reading: "Lectura",
  review: "Repaso",
  project: "Proyecto",
};
