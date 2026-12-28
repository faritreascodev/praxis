import { useEffect, useRef, type ReactNode } from "react";
import { House, Landmark, Menu, Plus, Sun, X } from "lucide-react";

export type Quick = { label: string; Icon: typeof Plus; run: () => void };
// Everyday places and the create button stay under the thumb on a phone.
export function Dock({
  view,
  select,
  menu,
  open,
  create,
  alerts,
}: {
  view: string;
  select: (id: string) => void;
  menu: () => void;
  open: boolean;
  create: () => void;
  alerts: number;
}) {
  const go = (id: string, label: string, icon: ReactNode) => (
    <button
      aria-current={view === id ? "page" : undefined}
      onClick={() => select(id)}
    >
      {icon}
      {label}
      {id === "home" && alerts > 0 && (
        <b className="badge" aria-label={alerts + " avisos"}>
          {alerts}
        </b>
      )}
    </button>
  );
  return (
    <nav className="dock" aria-label="Accesos rápidos">
      {go("home", "Inicio", <House />)}
      {go("day", "Mi día", <Sun />)}
      <button className="create" aria-label="Crear" onClick={create}>
        <Plus />
      </button>
      {go("money", "Dinero", <Landmark />)}
      <button aria-expanded={open} onClick={menu}>
        <Menu />
        Más
      </button>
    </nav>
  );
}
export function CreateSheet({
  items,
  close,
}: {
  items: Quick[];
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="sheetTitle"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="line">
        <h2 id="sheetTitle">Crear</h2>
        <button aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      <div className="quickGrid">
        {items.map(({ label, Icon, run }) => (
          <button
            key={label}
            onClick={() => {
              close();
              run();
            }}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
    </dialog>
  );
}
