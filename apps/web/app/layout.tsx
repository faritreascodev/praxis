import { Register } from "./register";
export const viewport = {
  themeColor: "#5142c6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover" as const,
};
import { GeistSans } from "geist/font/sans";
import "./style.css";
export const metadata = {
  manifest: "/manifest.webmanifest",
  icons: { apple: "/praxis-180.png", icon: "/praxis-192.png" },
  title: "PRAXIS · Espacio personal",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className={GeistSans.className}>
        <Register />
        {children}
      </body>
    </html>
  );
}
