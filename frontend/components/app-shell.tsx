"use client";

import Link from "next/link";
import { ReactNode, useState } from "react";
import { usePathname } from "next/navigation";

const destinations = [
  ["Dashboard", "/", true],
  ["Decisions", "/", true],
  ["Frameworks", "/frameworks", true],
  ["Reports", "/", false],
  ["Settings", "/", false]
] as const;

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <div className="shell">
      <header className="mobile-header"><Link className="brand" href="/"><span className="dot" />BLIP</Link><button aria-expanded={open} aria-controls="primary-sidebar" onClick={() => setOpen(!open)}>Menu</button></header>
      <aside id="primary-sidebar" className={`sidebar ${open ? "open" : ""}`}>
        <Link className="brand" href="/"><span className="dot" />BLIP</Link>
        <nav className="nav" aria-label="Primary navigation">
          {destinations.map(([label, href, available]) => {
            const active = label === "Frameworks" ? pathname.startsWith("/frameworks") : label === "Dashboard" && pathname === "/";
            return available ? <Link key={label} className={active ? "active" : ""} aria-current={active ? "page" : undefined} href={href} onClick={() => setOpen(false)}>{label}</Link> : <span key={label} className="future-nav" title="Not yet available">{label}<small>Coming later</small></span>;
          })}
        </nav>
        <div className="sidebar-foot">Evidence over opinion.<br />BLIP product system</div>
      </aside>
      {open && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <main className="main"><div className="container">{children}</div></main>
    </div>
  );
}
