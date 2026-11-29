"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  APP_NAME,
  apiFetch,
  getToken,
  setToken,
  type AuthResponse,
} from "@/lib/api";
import { Button, MessageStrip } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sign in fields
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // Register fields
  const [company, setCompany] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [regPassword, setRegPassword] = useState("");

  useEffect(() => {
    if (getToken()) {
      router.replace("/");
    }
  }, [router]);

  const switchMode = (nextMode: "signin" | "register") => {
    setMode(nextMode);
    setError(null);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError("Enter your email or mobile number and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });
      setToken(res.token);
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!company.trim() || !name.trim() || !regPassword) {
      setError("Company, your name, and password are required.");
      return;
    }
    if (!email.trim() && !mobile.trim()) {
      setError("Provide at least an email address or a mobile number.");
      return;
    }

    setLoading(true);
    try {
      const payload: Record<string, string> = {
        company: company.trim(),
        company_name: company.trim(),
        name: name.trim(),
        password: regPassword,
      };
      if (email.trim()) payload.email = email.trim();
      if (mobile.trim()) payload.mobile = mobile.trim();

      const res = await apiFetch<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setToken(res.token);
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lh-login-page">
      <div className="lh-login-card">
        <div className="lh-login-brand">{APP_NAME}</div>

        <div className="lh-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            className={`lh-tab ${mode === "signin" ? "is-active" : ""}`}
            onClick={() => switchMode("signin")}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            className={`lh-tab ${mode === "register" ? "is-active" : ""}`}
            onClick={() => switchMode("register")}
          >
            Register
          </button>
        </div>

        {mode === "signin" ? (
          <form className="lh-login-form" onSubmit={handleSignIn}>
            {error ? (
              <MessageStrip tone="error" onClose={() => setError(null)}>
                {error}
              </MessageStrip>
            ) : null}

            <div className="lh-field">
              <label className="lh-label" htmlFor="signin-identifier">
                Email or mobile number
              </label>
              <input
                id="signin-identifier"
                className="lh-input"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>

            <div className="lh-field">
              <label className="lh-label" htmlFor="signin-password">
                Password
              </label>
              <input
                id="signin-password"
                className="lh-input"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <Button
              type="submit"
              variant="emphasized"
              disabled={loading}
              style={{ marginTop: 4 }}
            >
              {loading ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        ) : (
          <form className="lh-login-form" onSubmit={handleRegister}>
            {error ? (
              <MessageStrip tone="error" onClose={() => setError(null)}>
                {error}
              </MessageStrip>
            ) : null}

            <div className="lh-field">
              <label className="lh-label" htmlFor="reg-company">
                Company
              </label>
              <input
                id="reg-company"
                className="lh-input"
                type="text"
                autoComplete="organization"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                required
              />
            </div>

            <div className="lh-field">
              <label className="lh-label" htmlFor="reg-name">
                Your name
              </label>
              <input
                id="reg-name"
                className="lh-input"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="lh-field">
              <label className="lh-label" htmlFor="reg-email">
                Email (optional if mobile provided)
              </label>
              <input
                id="reg-email"
                className="lh-input"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="lh-field">
              <label className="lh-label" htmlFor="reg-mobile">
                Mobile (optional if email provided)
              </label>
              <input
                id="reg-mobile"
                className="lh-input"
                type="tel"
                autoComplete="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
              />
            </div>

            <div className="lh-field">
              <label className="lh-label" htmlFor="reg-password">
                Password
              </label>
              <input
                id="reg-password"
                className="lh-input"
                type="password"
                autoComplete="new-password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                required
              />
            </div>

            <Button
              type="submit"
              variant="emphasized"
              disabled={loading}
              style={{ marginTop: 4 }}
            >
              {loading ? "Creating account..." : "Create account"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
