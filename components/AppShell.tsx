
"use client";

import Link from "next/link";
import {
  MessageCircle,
  CalendarDays,
  Palette,
  CircleHelp,
  LogOut,
  House,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const nav = [
  ["Chat", "/chat", MessageCircle],
  ["Calendar", "/calendar", CalendarDays],
  ["Drawing Room", "/drawing", Palette],
  ["Our Questions", "/questions", CircleHelp],
  ["Our Room", "/our-room", House],
] as const;

export function AppShell({
  children,
  active,
}: {
  children: React.ReactNode;
  active: string;
}) {
  const path = usePathname();

  async function logout() {
    await createClient().auth.signOut();
    window.location.href = "/login";
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <Link href="/chat" className="brand">
          Between Us <span>♡</span>
        </Link>

        <button
          className="logout"
          onClick={logout}
          aria-label="تسجيل الخروج"
        >
          <LogOut size={18} />
        </button>
      </header>

      <div className="content">{children}</div>

      <nav className="bottom-nav">
        {nav.map(([name, href, Icon]) => (
          <Link
            key={name}
            href={href}
            className={
              active === name || path === href
                ? "selected"
                : ""
            }
          >
            <Icon size={19} />
            <small>
              {name === "Drawing Room"
                ? "Draw"
                : name === "Our Questions"
                ? "Questions"
                : name === "Our Room"
                ? "Our Room"
                : name}
            </small>
          </Link>
        ))}
      </nav>
    </main>
  );
}
