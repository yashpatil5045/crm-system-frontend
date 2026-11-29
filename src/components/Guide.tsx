"use client";

import React from "react";
import { getGuide } from "@/lib/guides";
import type { LeadSource } from "@/lib/api";
import { Button, CopyButton, Dialog, ObjectStatus } from "@/components/ui";

export default function GuideDialog({
  open,
  guideKey,
  source,
  onClose,
}: {
  open: boolean;
  guideKey: string | null;
  source?: LeadSource | null;
  onClose: () => void;
}) {
  if (!open || !guideKey) return null;

  const guide = getGuide(guideKey);
  const webhookUrl = source?.webhook_url || "";
  const secret = source?.inbound_secret || "";

  return (
    <Dialog
      open={open}
      title={`Setup steps — ${guide.title}`}
      onClose={onClose}
      wide
      footer={
        <Button variant="emphasized" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <ObjectStatus tone="info">{guide.mode}</ObjectStatus>
        {source ? <span className="lh-muted">Source: {source.name}</span> : null}
      </div>

      <p style={{ margin: 0 }}>{guide.intro}</p>

      {guide.showWebhookUrl ? (
        <div className="lh-field">
          <label className="lh-label">Webhook URL</label>
          <div className="lh-copy-row">
            <input
              className="lh-input"
              readOnly
              value={webhookUrl || "Create a source to generate a Webhook URL"}
            />
            <CopyButton value={webhookUrl} />
          </div>
        </div>
      ) : null}

      {guide.showSecret ? (
        <div className="lh-field">
          <label className="lh-label">
            {guide.secretLabel || "Secret / Key"}
          </label>
          <div className="lh-copy-row">
            <input
              className="lh-input"
              readOnly
              value={secret || "Create a source to generate a Secret / Key"}
            />
            <CopyButton value={secret} />
          </div>
        </div>
      ) : null}

      <div>
        <div className="lh-label" style={{ marginBottom: 6 }}>
          Steps
        </div>
        <ol className="lh-steps">
          {guide.steps.map((step, index) => {
            const snippet = step.code
              ? step.code.replace(
                  /WEBHOOK_URL/g,
                  webhookUrl || "WEBHOOK_URL"
                )
              : null;

            return (
              <li key={index}>
                <div>{step.text}</div>
                {snippet ? (
                  <div style={{ marginTop: 8 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        marginBottom: 4,
                      }}
                    >
                      <CopyButton value={snippet} label="Copy code" />
                    </div>
                    <pre className="lh-pre">{snippet}</pre>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      {guide.notes && guide.notes.length > 0 ? (
        <div>
          <div className="lh-label" style={{ marginBottom: 6 }}>
            Notes
          </div>
          <ul className="lh-notes">
            {guide.notes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </Dialog>
  );
}
