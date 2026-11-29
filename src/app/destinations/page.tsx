"use client";

import React, { useCallback, useEffect, useState } from "react";
import Shell from "@/components/Shell";
import {
  Button,
  CopyButton,
  Dialog,
  EmptyState,
  LoadingState,
  MessageStrip,
  ObjectStatus,
  statusToneFor,
} from "@/components/ui";
import {
  SOURCE_OPTIONS,
  apiFetch,
  maskSecret,
  sourceLabel,
  type Destination,
  type Paginated,
} from "@/lib/api";

export default function DestinationsPage() {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [strip, setStrip] = useState<{
    tone: "success" | "error" | "info";
    text: string;
  } | null>(null);

  // Add dialog state
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [headerName, setHeaderName] = useState("");
  const [headerValue, setHeaderValue] = useState("");
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [createdDest, setCreatedDest] = useState<Destination | null>(null);

  // Action states
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Destination | null>(null);

  const loadDestinations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<Destination[] | Paginated<Destination>>(
        "/destinations"
      );
      const list = Array.isArray(res) ? res : res.data || [];
      setDestinations(list);
    } catch (err) {
      setStrip({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to load destinations.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiFetch<Destination[] | Paginated<Destination>>("/destinations")
      .then((res) => {
        if (!cancelled) {
          setDestinations(Array.isArray(res) ? res : res.data || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setStrip({
            tone: "error",
            text:
              err instanceof Error
                ? err.message
                : "Failed to load destinations.",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openAddDialog = () => {
    setName("");
    setUrl("");
    setHeaderName("");
    setHeaderValue("");
    setSelectedSources([]);
    setAddError(null);
    setCreatedDest(null);
    setAddOpen(true);
  };

  const toggleSourceFilter = (val: string) => {
    setSelectedSources((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    if (!name.trim() || !url.trim()) {
      setAddError("Name and URL are required.");
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        type: "webhook",
        url: url.trim(),
      };
      if (headerName.trim() && headerValue.trim()) {
        payload.auth = { [headerName.trim()]: headerValue.trim() };
      }
      if (selectedSources.length > 0) {
        payload.filters = { source_type: selectedSources };
      }

      const res = await apiFetch<Destination | { destination: Destination }>(
        "/destinations",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
      const created =
        res && typeof res === "object" && "destination" in res
          ? res.destination
          : (res as Destination);

      setCreatedDest(created);
      await loadDestinations();
    } catch (err) {
      setAddError(
        err instanceof Error ? err.message : "Failed to save destination."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (dest: Destination) => {
    setBusyId(dest.id);
    setStrip(null);
    try {
      const res = await apiFetch<{
        status?: number;
        http_status?: number;
        ok?: boolean;
        message?: string;
      }>(`/destinations/${dest.id}/test`, { method: "POST" });
      const code = res?.http_status ?? res?.status;
      setStrip({
        tone: code && code >= 200 && code < 300 ? "success" : "info",
        text: code
          ? `Test webhook sent to "${dest.name}". HTTP status returned: ${code}.`
          : res?.message || `Test webhook sent to "${dest.name}".`,
      });
    } catch (err) {
      setStrip({
        tone: "error",
        text:
          err instanceof Error
            ? `Test failed for "${dest.name}": ${err.message}`
            : "Test failed.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (dest: Destination) => {
    setBusyId(dest.id);
    setStrip(null);
    try {
      await apiFetch(`/destinations/${dest.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !dest.is_active }),
      });
      await loadDestinations();
      setStrip({
        tone: "success",
        text: `"${dest.name}" ${!dest.is_active ? "enabled" : "disabled"}.`,
      });
    } catch (err) {
      setStrip({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to update destination.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setStrip(null);
    try {
      await apiFetch(`/destinations/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      await loadDestinations();
      setStrip({
        tone: "success",
        text: `Destination "${deleteTarget.name}" deleted.`,
      });
    } catch (err) {
      setStrip({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to delete destination.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Shell
      title="Destinations"
      actions={
        <Button variant="emphasized" onClick={openAddDialog}>
          Add destination
        </Button>
      }
    >
      {strip ? (
        <MessageStrip tone={strip.tone} onClose={() => setStrip(null)}>
          {strip.text}
        </MessageStrip>
      ) : null}

      <div className="lh-card">
        {loading ? (
          <LoadingState text="Loading destinations..." />
        ) : destinations.length === 0 ? (
          <EmptyState text="No data" />
        ) : (
          <div className="lh-table-wrap">
            <table className="lh-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>URL</th>
                  <th>Filter</th>
                  <th>Signing secret</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {destinations.map((dest) => {
                  const filterSources = dest.filters?.source_type || [];
                  const isBusy = busyId === dest.id;
                  return (
                    <tr key={dest.id}>
                      <td>{dest.name}</td>
                      <td className="lh-mono">{dest.url}</td>
                      <td>
                        {filterSources.length > 0
                          ? filterSources.map((s) => sourceLabel(s)).join(", ")
                          : "All sources"}
                      </td>
                      <td>
                        <div className="lh-actions-cell">
                          <span className="lh-mono">
                            {maskSecret(dest.signing_secret)}
                          </span>
                          {dest.signing_secret ? (
                            <CopyButton value={dest.signing_secret} />
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <ObjectStatus
                          tone={statusToneFor(
                            dest.is_active ? "active" : "disabled"
                          )}
                        >
                          {dest.is_active ? "Active" : "Disabled"}
                        </ObjectStatus>
                      </td>
                      <td>
                        <div className="lh-actions-cell">
                          <Button
                            small
                            disabled={isBusy}
                            onClick={() => handleTest(dest)}
                          >
                            Test
                          </Button>
                          <Button
                            small
                            disabled={isBusy}
                            onClick={() => handleToggleActive(dest)}
                          >
                            {dest.is_active ? "Disable" : "Enable"}
                          </Button>
                          <Button
                            small
                            variant="danger"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(dest)}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog
        open={addOpen}
        title={createdDest ? "Destination created" : "Add destination"}
        onClose={() => setAddOpen(false)}
        footer={
          createdDest ? (
            <Button variant="emphasized" onClick={() => setAddOpen(false)}>
              Done
            </Button>
          ) : (
            <>
              <Button onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button
                type="submit"
                form="add-destination-form"
                variant="emphasized"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save"}
              </Button>
            </>
          )
        }
      >
        {createdDest ? (
          <>
            <MessageStrip tone="success">
              Destination &ldquo;{createdDest.name}&rdquo; is ready.
            </MessageStrip>
            <div className="lh-field">
              <label className="lh-label">Signing secret</label>
              <div className="lh-copy-row">
                <input
                  className="lh-input"
                  readOnly
                  value={createdDest.signing_secret || ""}
                />
                <CopyButton value={createdDest.signing_secret} />
              </div>
            </div>
            <MessageStrip tone="info">
              Every request carries{" "}
              <code className="lh-mono">
                X-LeadHub-Signature: sha256=&lt;HMAC-SHA256 of body with the
                secret&gt;
              </code>
              .
            </MessageStrip>
          </>
        ) : (
          <form
            id="add-destination-form"
            onSubmit={handleCreate}
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
          >
            {addError ? (
              <MessageStrip tone="error" onClose={() => setAddError(null)}>
                {addError}
              </MessageStrip>
            ) : null}

            <div className="lh-field">
              <label className="lh-label" htmlFor="dest-name">
                Name
              </label>
              <input
                id="dest-name"
                className="lh-input"
                type="text"
                placeholder="ERP Lead Webhook"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="lh-field">
              <label className="lh-label" htmlFor="dest-url">
                URL
              </label>
              <input
                id="dest-url"
                className="lh-input"
                type="url"
                placeholder="https://crm.example.com/webhooks/leads"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
              />
            </div>

            <div className="lh-grid-2">
              <div className="lh-field">
                <label className="lh-label" htmlFor="dest-header-name">
                  Optional header name
                </label>
                <input
                  id="dest-header-name"
                  className="lh-input"
                  type="text"
                  placeholder="Authorization"
                  value={headerName}
                  onChange={(e) => setHeaderName(e.target.value)}
                />
              </div>
              <div className="lh-field">
                <label className="lh-label" htmlFor="dest-header-value">
                  Optional header value
                </label>
                <input
                  id="dest-header-value"
                  className="lh-input"
                  type="text"
                  placeholder="Bearer ..."
                  value={headerValue}
                  onChange={(e) => setHeaderValue(e.target.value)}
                />
              </div>
            </div>

            <div className="lh-field">
              <span className="lh-label">
                Send only these sources (leave unchecked for all sources)
              </span>
              <div className="lh-checkbox-grid">
                {SOURCE_OPTIONS.map((opt) => (
                  <label key={opt.value} className="lh-checkbox-label">
                    <input
                      type="checkbox"
                      checked={selectedSources.includes(opt.value)}
                      onChange={() => toggleSourceFilter(opt.value)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        title="Delete destination"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={busyId === deleteTarget?.id}
              onClick={handleDelete}
            >
              Delete
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Delete destination &ldquo;{deleteTarget?.name}&rdquo;? Leads will no
          longer be delivered to this URL.
        </p>
      </Dialog>
    </Shell>
  );
}
