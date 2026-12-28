import { api } from "./model";
import type { ReactNode } from "react";
export function Login({
  brand,
  warning,
  busy,
  data,
  run,
}: {
  brand: ReactNode;
  warning: ReactNode;
  busy: boolean;
  data: null | undefined;
  run: (fn?: () => Promise<unknown>) => void;
}) {
  return (
    <main className="login">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget));
          run(() => api("login", values));
        }}
      >
        {brand}
        <h1>Iniciar sesión</h1>
        {warning}
        {data === undefined ? (
          <button disabled={busy} type="button" onClick={() => run()}>
            {busy ? "Conectando…" : "Reintentar"}
          </button>
        ) : (
          <>
            <label>
              Correo electrónico
              <input
                type="email"
                name="email"
                required
                autoComplete="username"
              />
            </label>
            <label>
              Contraseña
              <input
                type="password"
                name="password"
                minLength={12}
                maxLength={128}
                required
                autoComplete="current-password"
              />
            </label>
            <label className="line option">
              <input type="checkbox" name="remember" />
              <span>
                Mantener la sesión en este dispositivo
                <small>Se cierra tras 30 días sin usarlo</small>
              </span>
            </label>
            <button className="primary" disabled={busy}>
              {busy ? "Entrando…" : "Entrar"}
            </button>
          </>
        )}
      </form>
    </main>
  );
}
