import { useLayoutEffect } from "react";
export function useShortcuts(
  enabled: boolean,
  actions: Record<string, () => void>,
) {
  useLayoutEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        !enabled ||
        e.repeat ||
        e.altKey ||
        e.isComposing ||
        document.querySelector("dialog[open]")
      )
        return;
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && key !== "k") return;
      if (
        !mod &&
        (e.target as HTMLElement)?.closest(
          "input,textarea,select,[contenteditable]",
        )
      )
        return;
      const action = actions[mod ? "palette" : key];
      if (action) {
        e.preventDefault();
        action();
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [enabled, actions]);
}
