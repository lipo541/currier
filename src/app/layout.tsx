import type { Metadata } from "next";
import "./globals.css";
import { AuthStatus } from "../components/auth/AuthStatus";

export const metadata: Metadata = { title: "App", description: "" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="app-header">
          <div className="container app-header-inner">
            <div className="brand">Currier</div>
            <AuthStatus />
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
