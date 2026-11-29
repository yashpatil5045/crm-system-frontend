"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  APP_NAME,
  apiFetch,
  clearToken,
  getToken,
  setUnauthorizedHandler,
  type User,
} from "@/lib/api";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/leads", label: "Leads" },
  { href: "/connections", label: "Connections" },
  { href: "/destinations", label: "Destinations" },
  { href: "/logs", label: "Logs" },
];

export default function Shell({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (pathname !== "/login") {
        router.replace("/login");
      }
    });
    return () => setUnauthorizedHandler(null);
  }, [pathname, router]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    let cancelled = false;
    apiFetch<User | { user: User }>("/auth/me")
      .then((res) => {
        if (cancelled) return;
        const resolved =
          res && typeof res === "object" && "user" in res
            ? res.user
            : (res as User);
        setUser(resolved);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (!navOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navOpen]);

  const handleSignOut = async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // Clear local session regardless of network failure
    } finally {
      clearToken();
      router.replace("/login");
    }
  };

  if (!ready) {
    return (
      <div className="lh-shell">
        <header className="lh-shellbar">
          <div className="lh-shellbar-left">
            <span className="lh-shellbar-brand">{APP_NAME}</span>
          </div>
        </header>
        <div className="lh-content">
          <div className="lh-empty">Loading workspace...</div>
        </div>
      </div>
    );
  }

  const customerName = user?.customer?.name;
  const userIdentity = user?.name || user?.email || user?.mobile || "";

  return (
    <div className="lh-shell">
      <header className="lh-shellbar">
        <div className="lh-shellbar-left">
          <button
            type="button"
            className="lh-menu-btn"
            aria-label="Toggle navigation menu"
            aria-expanded={navOpen}
            onClick={() => setNavOpen((prev) => !prev)}
          >
            ☰
          </button>
          <Link href="/" className="lh-shellbar-brand">
            {APP_NAME}
          </Link>
        </div>

        <div className="lh-shellbar-right">
          <div className="lh-shellbar-meta">
            {customerName ? <span>{customerName}</span> : null}
            {customerName && userIdentity ? (
              <span className="lh-shellbar-sep">|</span>
            ) : null}
            {userIdentity ? <span>{userIdentity}</span> : null}
          </div>
          <button
            type="button"
            className="lh-shell-btn"
            onClick={handleSignOut}
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="lh-body">
        <div
          className={`lh-nav-backdrop ${navOpen ? "is-open" : ""}`}
          onClick={() => setNavOpen(false)}
          aria-hidden="true"
        />

        <nav
          className={`lh-sidenav ${navOpen ? "is-open" : ""}`}
          aria-label="Main navigation"
        >
          <ul className="lh-nav-list">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`lh-nav-link ${active ? "is-active" : ""}`}
                    onClick={() => setNavOpen(false)}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <main className="lh-main">
          <div className="lh-page-header">
            <h1 className="lh-page-title">{title}</h1>
            {actions ? (
              <div className="lh-page-actions">{actions}</div>
            ) : null}
          </div>
          <div className="lh-content">{children}</div>
        </main>
      </div>
    </div>
  );
}
