import { GeistSans } from "geist/font/sans";
import "./style.css";
export const metadata = { title: "PRAXIS · Espacio personal" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className={GeistSans.className}>{children}</body>
    </html>
  );
}
