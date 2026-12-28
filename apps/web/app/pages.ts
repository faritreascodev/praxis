import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  House,
  Inbox,
  Landmark,
  Network,
  NotebookText,
  Repeat2,
  Search,
  Settings2,
  SquareCheckBig,
  Sun,
  Target,
  Telescope,
  Timer,
  type LucideIcon,
} from "lucide-react";
export type PageInfo = {
  id: string;
  name: string;
  Icon: LucideIcon;
  key: string;
  group: string;
};
export const pages: PageInfo[] = [
  { id: "home", name: "Inicio", Icon: House, key: "h", group: "Hoy" },
  { id: "day", name: "Mi día", Icon: Sun, key: "1", group: "Hoy" },
  {
    id: "inbox",
    name: "Bandeja de entrada",
    Icon: Inbox,
    key: "2",
    group: "Hoy",
  },
  {
    id: "upcoming",
    name: "Próximamente",
    Icon: CalendarRange,
    key: "u",
    group: "Hoy",
  },
  {
    id: "all",
    name: "Tareas",
    Icon: SquareCheckBig,
    key: "3",
    group: "Planificar",
  },
  {
    id: "calendar",
    name: "Calendario",
    Icon: CalendarDays,
    key: "5",
    group: "Planificar",
  },
  {
    id: "goals",
    name: "Objetivos",
    Icon: Target,
    key: "o",
    group: "Planificar",
  },
  {
    id: "habits",
    name: "Hábitos",
    Icon: Repeat2,
    key: "r",
    group: "Planificar",
  },
  {
    id: "notes",
    name: "Notas",
    Icon: NotebookText,
    key: "4",
    group: "Conocer",
  },
  {
    id: "learning",
    name: "Aprendizaje",
    Icon: BookOpen,
    key: "l",
    group: "Conocer",
  },
  { id: "graph", name: "Grafo", Icon: Network, key: "7", group: "Conocer" },
  {
    id: "discover",
    name: "Búsqueda avanzada",
    Icon: Search,
    key: "8",
    group: "Conocer",
  },
  { id: "focus", name: "Enfoque", Icon: Timer, key: "f", group: "Medir" },
  {
    id: "journal",
    name: "Contabilidad",
    Icon: Landmark,
    key: "6",
    group: "Medir",
  },
  {
    id: "reviews",
    name: "Revisiones",
    Icon: Telescope,
    key: "v",
    group: "Medir",
  },
  {
    id: "settings",
    name: "Datos y ajustes",
    Icon: Settings2,
    key: ",",
    group: "Medir",
  },
];
