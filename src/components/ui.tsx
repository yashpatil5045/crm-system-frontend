"use client";

import React, { useEffect, useId, useState } from "react";
import type { Paginated } from "@/lib/api";

type ButtonVariant = "emphasized" | "default" | "transparent" | "danger";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  small?: boolean;
}

export function Button({
  variant = "default",
  small = false,
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    "lh-btn",
    `lh-btn-${variant}`,
    small ? "lh-btn-sm" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}

export type StatusTone = "success" | "warning" | "error" | "info" | "neutral";

export function ObjectStatus({
  tone = "neutral",
  children,
}: {
  tone?: StatusTone;
  children: React.ReactNode;
}) {
  const cls =
    tone === "neutral" ? "lh-status" : `lh-status lh-status-${tone}`;
  return <span className={cls}>{children}</span>;
}

export function statusToneFor(status?: string | null): StatusTone {
  const val = (status || "").toLowerCase();
  if (
    val === "success" ||
    val === "processed" ||
    val === "active" ||
    val === "connected" ||
    val === "won" ||
    val === "qualified" ||
    val === "valid"
  ) {
    return "success";
  }
  if (
    val === "warning" ||
    val === "pending" ||
    val === "received" ||
    val === "contacted" ||
    val === "ignored"
  ) {
    return "warning";
  }
  if (
    val === "error" ||
    val === "failed" ||
    val === "dead" ||
    val === "lost" ||
    val === "disabled" ||
    val === "invalid"
  ) {
    return "error";
  }
  if (val === "new" || val === "info") {
    return "info";
  }
  return "neutral";
}

export function MessageStrip({
  tone = "info",
  children,
  onClose,
}: {
  tone?: "success" | "warning" | "error" | "info";
  children: React.ReactNode;
  onClose?: () => void;
}) {
  return (
    <div className={`lh-strip lh-strip-${tone}`} role="status">
      <div className="lh-strip-content">{children}</div>
      {onClose ? (
        <button
          type="button"
          className="lh-strip-close"
          onClick={onClose}
          aria-label="Dismiss message"
        >
          ×
        </button>
      ) : null}
    </div>
  );
}

export function CopyButton({
  value,
  label = "Copy",
}: {
  value?: string | null;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for non-HTTPS contexts
      const input = document.createElement("textarea");
      input.value = value;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <Button
      variant="default"
      small
      onClick={handleCopy}
      disabled={!value}
      title={label}
    >
      {copied ? "Copied" : label}
    </Button>
  );
}

export function Dialog({
  open,
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="lh-dialog-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`lh-dialog ${wide ? "lh-dialog-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="lh-dialog-header">
          <h2 id={titleId} className="lh-dialog-title">
            {title}
          </h2>
          <Button
            variant="transparent"
            small
            onClick={onClose}
            aria-label="Close dialog"
          >
            Close
          </Button>
        </div>
        <div className="lh-dialog-body">{children}</div>
        {footer ? <div className="lh-dialog-footer">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Pagination<T>({
  data,
  onPageChange,
}: {
  data: Paginated<T> | null;
  onPageChange: (page: number) => void;
}) {
  if (!data || data.last_page <= 1) {
    if (!data) return null;
    return (
      <div className="lh-pagination">
        <span>
          {data.total} {data.total === 1 ? "item" : "items"}
        </span>
      </div>
    );
  }

  return (
    <div className="lh-pagination">
      <span>
        Page {data.current_page} of {data.last_page} ({data.total} total)
      </span>
      <div className="lh-pagination-controls">
        <Button
          small
          disabled={data.current_page <= 1}
          onClick={() => onPageChange(data.current_page - 1)}
        >
          Previous
        </Button>
        <Button
          small
          disabled={data.current_page >= data.last_page}
          onClick={() => onPageChange(data.current_page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

export function EmptyState({ text = "No data" }: { text?: string }) {
  return <div className="lh-empty">{text}</div>;
}

export function LoadingState({ text = "Loading..." }: { text?: string }) {
  return <div className="lh-empty">{text}</div>;
}
