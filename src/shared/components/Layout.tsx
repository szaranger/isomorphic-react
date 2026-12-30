import type { PropsWithChildren } from "react";

type LayoutProps = PropsWithChildren<{
  title?: string;
}>;

export default function Layout({ title = "Isomorphic JavaScript", children }: LayoutProps) {
  return (
    <div className="app">
      <header className="app-header">
        <img
          src="/logo.png"
          alt="Isomorphic React"
          width="64"
          height="64"
          style={{ display: "block", marginBottom: "12px", borderRadius: "12px" }}
        />
        <p className="app-kicker">TypeScript + React + Vite</p>
        <h1 className="app-title">{title}</h1>
      </header>
      <main className="app-main">{children}</main>
    </div>
  );
}
