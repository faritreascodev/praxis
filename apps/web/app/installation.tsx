"use client";
import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
interface Prompt extends Event {
  prompt: () => Promise<unknown>;
}
export function Installation() {
  const [prompt, offer] = useState<Prompt>();
  const [standalone, set] = useState(true);
  const [help, show] = useState(false);
  useEffect(() => {
    set(
      matchMedia("(display-mode: standalone)").matches ||
        !!(navigator as Navigator & { standalone?: boolean }).standalone,
    );
    const request = (e: Event) => {
      e.preventDefault();
      offer(e as Prompt);
    };
    const installed = () => {
      set(true);
      offer(undefined);
    };
    window.addEventListener("beforeinstallprompt", request);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", request);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  if (standalone) return null;
  return (
    <>
      <button
        onClick={async () => {
          if (!prompt) {
            show(!help);
            return;
          }
          offer(undefined);
          await prompt.prompt();
        }}
      >
        <Download />
        Instalar PRAXIS
      </button>
      {help && (
        <div className="installHelp">
          <button aria-label="Cerrar ayuda" onClick={() => show(false)}>
            <X />
          </button>
          En Safari, abre Compartir y selecciona Añadir a pantalla de inicio. En
          Chrome o Edge, busca Instalar en el menú del navegador. La opción
          depende del dispositivo.
        </div>
      )}
    </>
  );
}
