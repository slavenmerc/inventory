import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Inventory — учёт инструментов",
  description: "Панель контроля оборудования, локаций и перемещений.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
