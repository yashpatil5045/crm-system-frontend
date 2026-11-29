"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Shell from "@/components/Shell";
import GuideDialog from "@/components/Guide";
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
  WEBHOOK_SOURCE_OPTIONS,
  apiFetch,
  formatDate,
  sourceLabel,
  type FacebookPage,
  type GoogleAdsAccount,
  type LeadSource,
  type Paginated,
} from "@/lib/api";

interface MappingRow {
  sourceKey: string;
  targetKey: string;
}

function ConnectionsContent() {
  const searchParams = useSearchParams();
  const connectedParam = searchParams.get("connected");
  const errorParam = searchParams.get("error");

  const [oauthStripDismissed, setOauthStripDismissed] = useState(false);

  const oauthStrip: {
    tone: "success" | "error";
    text: string;
  } | null = oauthStripDismissed
    ? null
    : connectedParam
    ? {
        tone: "success",
        text: `${
          connectedParam === "facebook"
            ? "Facebook"
            : connectedParam === "google" || connectedParam === "google_ads"
            ? "Google Ads"
            : connectedParam
        } connected successfully.`,
      }
    : errorParam
    ? { tone: "error", text: errorParam }
    : null;

  const [strip, setStrip] = useState<{
    tone: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const [pages, setPages] = useState<FacebookPage[]>([]);
  const [accounts, setAccounts] = useState<GoogleAdsAccount[]>([]);
  const [sources, setSources] = useState<LeadSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Add webhook source form
  const [newType, setNewType] = useState<string>("webform");
  const [newName, setNewName] = useState("");
  const [creatingSource, setCreatingSource] = useState(false);

  // Guide dialog
  const [guideState, setGuideState] = useState<{
    key: string;
    source?: LeadSource | null;
  } | null>(null);

  // Field mapping dialog
  const [mappingSource, setMappingSource] = useState<LeadSource | null>(null);
  const [mappingRows, setMappingRows] = useState<MappingRow[]>([]);
  const [mappingSaving, setMappingSaving] = useState(false);
  const [mappingError, setMappingError] = useState<string | null>(null);

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = useState<LeadSource | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pagesRes, accountsRes, sourcesRes] = await Promise.all([
        apiFetch<FacebookPage[] | Paginated<FacebookPage>>(
          "/facebook/pages"
        ).catch(() => [] as FacebookPage[]),
        apiFetch<GoogleAdsAccount[] | Paginated<GoogleAdsAccount>>(
          "/google-ads/accounts"
        ).catch(() => [] as GoogleAdsAccount[]),
        apiFetch<LeadSource[] | Paginated<LeadSource>>("/sources"),
      ]);

      setPages(Array.isArray(pagesRes) ? pagesRes : pagesRes.data || []);
      setAccounts(
        Array.isArray(accountsRes) ? accountsRes : accountsRes.data || []
      );
      setSources(
        Array.isArray(sourcesRes) ? sourcesRes : sourcesRes.data || []
      );
    } catch (err) {
      setStrip({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to load connections.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiFetch<FacebookPage[] | Paginated<FacebookPage>>(
        "/facebook/pages"
      ).catch(() => [] as FacebookPage[]),
      apiFetch<GoogleAdsAccount[] | Paginated<GoogleAdsAccount>>(
        "/google-ads/accounts"
      ).catch(() => [] as GoogleAdsAccount[]),
      apiFetch<LeadSource[] | Paginated<LeadSource>>("/sources"),
    ])
      .then(([pagesRes, accountsRes, sourcesRes]) => {
        if (cancelled) return;
        setPages(Array.isArray(pagesRes) ? pagesRes : pagesRes.data || []);
        setAccounts(
          Array.isArray(accountsRes) ? accountsRes : accountsRes.data || []
        );
        setSources(
          Array.isArray(sourcesRes) ? sourcesRes : sourcesRes.data || []
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setStrip({
            tone: "error",
            text:
              err instanceof Error
                ? err.message
                : "Failed to load connections.",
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

  const startOAuth = async (provider: "facebook" | "google-ads") => {
    setBusyKey(`oauth-${provider}`);
    setStrip(null);
    try {
      const res = await apiFetch<{ url: string }>(`/${provider}/connect`);
      if (res?.url) {
        window.location.href = res.url;
      } else {
        throw new Error("Missing authorization URL from server.");
      }
    } catch (err) {
      setStrip({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : `Failed to connect ${provider}.`,
      });
      setBusyKey(null);
    }
  };

  const handleFacebookPageAction = async (
    page: FacebookPage,
    action: "connect" | "sync-forms" | "disconnect"
  ) => {
    setBusyKey(`fb-${page.id}-${action}`);
    setStrip(null);
    try {
      if (action === "disconnect") {
        await apiFetch(`/facebook/pages/${page.id}`, { method: "DELETE" });
        setStrip({
          tone: "info",
          text: `Disconnected Facebook page "${page.name}".`,
        });
      } else {
        await apiFetch(`/facebook/pages/${page.id}/${action}`, {
          method: "POST",
        });
        setStrip({
          tone: "success",
          text:
            action === "connect"
              ? `Subscribed "${page.name}" to lead notifications and imported forms.`
              : `Synced Instant Forms for "${page.name}".`,
        });
      }
      await loadAll();
    } catch (err) {
      setStrip({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Facebook page action failed.",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleGoogleAdsAction = async (
    account: GoogleAdsAccount,
    action: "toggle" | "sync"
  ) => {
    setBusyKey(`gads-${account.id}-${action}`);
    setStrip(null);
    try {
      await apiFetch(`/google-ads/accounts/${account.id}/${action}`, {
        method: "POST",
      });
      setStrip({
        tone: "success",
        text:
          action === "toggle"
            ? `Sync ${account.is_active ? "disabled" : "enabled"} for "${
                account.descriptive_name || account.name || account.customer_id
              }".`
            : `Sync completed for "${
                account.descriptive_name || account.name || account.customer_id
              }".`,
      });
      await loadAll();
    } catch (err) {
      setStrip({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Google Ads account action failed.",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    setStrip(null);
    if (!newName.trim()) {
      setStrip({ tone: "error", text: "Enter a name for the webhook source." });
      return;
    }

    setCreatingSource(true);
    try {
      const res = await apiFetch<LeadSource | { source: LeadSource }>(
        "/sources",
        {
          method: "POST",
          body: JSON.stringify({
            source_type: newType,
            name: newName.trim(),
          }),
        }
      );
      const created =
        res && typeof res === "object" && "source" in res
          ? res.source
          : (res as LeadSource);

      setNewName("");
      await loadAll();
      setGuideState({
        key: created.source_type || newType,
        source: created,
      });
    } catch (err) {
      setStrip({
        tone: "error",
        text: err instanceof Error ? err.message : "Failed to add source.",
      });
    } finally {
      setCreatingSource(false);
    }
  };

  const handleToggleSource = async (src: LeadSource) => {
    setBusyKey(`src-toggle-${src.id}`);
    setStrip(null);
    try {
      await apiFetch(`/sources/${src.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !src.is_active }),
      });
      await loadAll();
    } catch (err) {
      setStrip({
        tone: "error",
        text: err instanceof Error ? err.message : "Failed to update source.",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteSource = async () => {
    if (!deleteTarget) return;
    setBusyKey(`src-del-${deleteTarget.id}`);
    setStrip(null);
    try {
      await apiFetch(`/sources/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      await loadAll();
      setStrip({
        tone: "success",
        text: `Source "${deleteTarget.name}" deleted.`,
      });
    } catch (err) {
      setStrip({
        tone: "error",
        text: err instanceof Error ? err.message : "Failed to delete source.",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const openMappingDialog = (src: LeadSource) => {
    const entries = Object.entries(src.field_mapping || {});
    setMappingRows(
      entries.length > 0
        ? entries.map(([sourceKey, targetKey]) => ({ sourceKey, targetKey }))
        : [{ sourceKey: "", targetKey: "name" }]
    );
    setMappingError(null);
    setMappingSource(src);
  };

  const saveFieldMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mappingSource) return;
    setMappingSaving(true);
    setMappingError(null);

    const field_mapping: Record<string, string> = {};
    for (const row of mappingRows) {
      const sk = row.sourceKey.trim();
      const tk = row.targetKey.trim();
      if (sk && tk) {
        field_mapping[sk] = tk;
      }
    }

    try {
      await apiFetch(`/sources/${mappingSource.id}`, {
        method: "PATCH",
        body: JSON.stringify({ field_mapping }),
      });
      setMappingSource(null);
      await loadAll();
      setStrip({
        tone: "success",
        text: `Field mapping updated for "${mappingSource.name}".`,
      });
    } catch (err) {
      setMappingError(
        err instanceof Error ? err.message : "Failed to save field mapping."
      );
    } finally {
      setMappingSaving(false);
    }
  };

  const openGuideForSource = (src: LeadSource) => {
    const guideKey =
      src.source_type === "google_ads" && src.integration_mode === "connector"
        ? "google_ads_connector"
        : src.source_type;
    setGuideState({ key: guideKey, source: src });
  };

  const webhookSources = sources.filter(
    (s) => s.integration_mode !== "connector"
  );

  return (
    <Shell
      title="Connections"
      actions={
        <Button onClick={loadAll} disabled={loading}>
          Refresh
        </Button>
      }
    >
      {oauthStrip ? (
        <MessageStrip
          tone={oauthStrip.tone}
          onClose={() => setOauthStripDismissed(true)}
        >
          {oauthStrip.text}
        </MessageStrip>
      ) : null}

      {strip ? (
        <MessageStrip tone={strip.tone} onClose={() => setStrip(null)}>
          {strip.text}
        </MessageStrip>
      ) : null}

      {/* Block A: Connectors */}
      <div className="lh-grid-2">
        <section className="lh-card">
          <div className="lh-card-header">
            <div>
              <h2 className="lh-card-title">Facebook Lead Ads</h2>
              <p className="lh-card-subtitle">
                Connector — Instant Forms &amp; leadgen webhooks
              </p>
            </div>
            <div className="lh-actions-cell">
              <Button
                variant="transparent"
                small
                onClick={() => setGuideState({ key: "facebook" })}
              >
                Setup steps
              </Button>
              <Button
                variant="emphasized"
                disabled={busyKey === "oauth-facebook"}
                onClick={() => startOAuth("facebook")}
              >
                Connect Facebook
              </Button>
            </div>
          </div>
          {loading && pages.length === 0 ? (
            <LoadingState text="Loading pages..." />
          ) : pages.length === 0 ? (
            <EmptyState text="No data" />
          ) : (
            <div className="lh-table-wrap">
              <table className="lh-table">
                <thead>
                  <tr>
                    <th>Page</th>
                    <th className="lh-num">Forms</th>
                    <th>Status</th>
                    <th>Last error</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pages.map((page) => {
                    const connected = Boolean(
                      page.is_connected ||
                        page.is_subscribed ||
                        page.status === "connected" ||
                        page.status === "active"
                    );
                    const statusLabel =
                      page.status || (connected ? "Connected" : "Available");
                    return (
                      <tr key={page.id}>
                        <td>
                          {page.page_url ? (
                            <a
                              href={page.page_url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {page.name}
                            </a>
                          ) : (
                            page.name
                          )}
                        </td>
                        <td className="lh-num">{page.sources_count ?? 0}</td>
                        <td>
                          <ObjectStatus tone={statusToneFor(statusLabel)}>
                            {statusLabel}
                          </ObjectStatus>
                        </td>
                        <td className="lh-muted">{page.last_error || "—"}</td>
                        <td>
                          <div className="lh-actions-cell">
                            <Button
                              small
                              disabled={busyKey === `fb-${page.id}-connect`}
                              onClick={() =>
                                handleFacebookPageAction(page, "connect")
                              }
                            >
                              Connect
                            </Button>
                            <Button
                              small
                              disabled={busyKey === `fb-${page.id}-sync-forms`}
                              onClick={() =>
                                handleFacebookPageAction(page, "sync-forms")
                              }
                            >
                              Sync forms
                            </Button>
                            <Button
                              small
                              variant="danger"
                              disabled={busyKey === `fb-${page.id}-disconnect`}
                              onClick={() =>
                                handleFacebookPageAction(page, "disconnect")
                              }
                            >
                              Disconnect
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
        </section>

        <section className="lh-card">
          <div className="lh-card-header">
            <div>
              <h2 className="lh-card-title">Google Ads</h2>
              <p className="lh-card-subtitle">
                Connector — Syncs lead form submissions every 10 minutes
              </p>
            </div>
            <div className="lh-actions-cell">
              <Button
                variant="transparent"
                small
                onClick={() => setGuideState({ key: "google_ads_connector" })}
              >
                Setup steps
              </Button>
              <Button
                variant="emphasized"
                disabled={busyKey === "oauth-google-ads"}
                onClick={() => startOAuth("google-ads")}
              >
                Connect Google Ads
              </Button>
            </div>
          </div>
          {loading && accounts.length === 0 ? (
            <LoadingState text="Loading accounts..." />
          ) : accounts.length === 0 ? (
            <EmptyState text="No data" />
          ) : (
            <div className="lh-table-wrap">
              <table className="lh-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Enable sync</th>
                    <th>Last synced</th>
                    <th>Last error</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((acc) => (
                    <tr key={acc.id}>
                      <td>
                        <div>
                          {acc.descriptive_name ||
                            acc.name ||
                            acc.customer_id ||
                            `Account #${acc.id}`}
                        </div>
                        {acc.customer_id ? (
                          <div className="lh-muted lh-mono">
                            {acc.customer_id}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <label className="lh-toggle">
                          <input
                            type="checkbox"
                            checked={Boolean(acc.is_active)}
                            disabled={busyKey === `gads-${acc.id}-toggle`}
                            onChange={() =>
                              handleGoogleAdsAction(acc, "toggle")
                            }
                          />
                          <span>{acc.is_active ? "Enabled" : "Off"}</span>
                        </label>
                      </td>
                      <td>{formatDate(acc.last_synced_at)}</td>
                      <td className="lh-muted">{acc.last_error || "—"}</td>
                      <td>
                        <Button
                          small
                          disabled={busyKey === `gads-${acc.id}-sync`}
                          onClick={() => handleGoogleAdsAction(acc, "sync")}
                        >
                          Sync now
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Block B: Webhook sources */}
      <section className="lh-card">
        <div className="lh-card-header">
          <div>
            <h2 className="lh-card-title">Webhook sources</h2>
            <p className="lh-card-subtitle">
              Web form, IndiaMART, Interakt, and Google Ads webhook endpoints
            </p>
          </div>
          <form
            onSubmit={handleAddSource}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <select
              className="lh-select"
              aria-label="Webhook source type"
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
            >
              {WEBHOOK_SOURCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <input
              className="lh-input"
              type="text"
              aria-label="Source name"
              placeholder="Source name (e.g. Website Contact)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              style={{ minWidth: 220 }}
            />
            <Button
              type="submit"
              variant="emphasized"
              disabled={creatingSource}
            >
              {creatingSource ? "Adding..." : "Add source"}
            </Button>
          </form>
        </div>

        {loading && sources.length === 0 ? (
          <LoadingState text="Loading webhook sources..." />
        ) : webhookSources.length === 0 ? (
          <EmptyState text="No data" />
        ) : (
          <div className="lh-table-wrap">
            <table className="lh-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Mode</th>
                  <th>Webhook URL</th>
                  <th className="lh-num">Leads</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {webhookSources.map((src) => (
                  <tr key={src.id}>
                    <td>{src.name}</td>
                    <td>{sourceLabel(src.source_type)}</td>
                    <td>
                      {src.integration_mode === "connector"
                        ? "Connector"
                        : "Webhook"}
                    </td>
                    <td>
                      <div className="lh-actions-cell">
                        <span
                          className="lh-mono"
                          style={{
                            maxWidth: 280,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            display: "inline-block",
                          }}
                          title={src.webhook_url || ""}
                        >
                          {src.webhook_url || "—"}
                        </span>
                        {src.webhook_url ? (
                          <CopyButton value={src.webhook_url} />
                        ) : null}
                      </div>
                    </td>
                    <td className="lh-num">
                      {(src.leads_count ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td>
                      <ObjectStatus
                        tone={statusToneFor(
                          src.is_active ? "active" : "disabled"
                        )}
                      >
                        {src.is_active ? "Active" : "Disabled"}
                      </ObjectStatus>
                    </td>
                    <td>
                      <div className="lh-actions-cell">
                        <Button
                          small
                          onClick={() => openGuideForSource(src)}
                        >
                          Setup steps
                        </Button>
                        <Button
                          small
                          disabled={busyKey === `src-toggle-${src.id}`}
                          onClick={() => handleToggleSource(src)}
                        >
                          {src.is_active ? "Disable" : "Enable"}
                        </Button>
                        <Button
                          small
                          variant="danger"
                          disabled={busyKey === `src-del-${src.id}`}
                          onClick={() => setDeleteTarget(src)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Block C: All sources */}
      <section className="lh-card">
        <div className="lh-card-header">
          <div>
            <h2 className="lh-card-title">All sources</h2>
            <p className="lh-card-subtitle">
              All configured sources including imported Facebook Instant Forms
            </p>
          </div>
        </div>
        {loading && sources.length === 0 ? (
          <LoadingState text="Loading all sources..." />
        ) : sources.length === 0 ? (
          <EmptyState text="No data" />
        ) : (
          <div className="lh-table-wrap">
            <table className="lh-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Mode</th>
                  <th className="lh-num">Leads</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((src) => (
                  <tr key={src.id}>
                    <td>{src.name}</td>
                    <td>{sourceLabel(src.source_type)}</td>
                    <td>
                      {src.integration_mode === "connector"
                        ? "Connector"
                        : "Webhook"}
                    </td>
                    <td className="lh-num">
                      {(src.leads_count ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td>
                      <ObjectStatus
                        tone={statusToneFor(
                          src.is_active ? "active" : "disabled"
                        )}
                      >
                        {src.is_active ? "Active" : "Disabled"}
                      </ObjectStatus>
                    </td>
                    <td>
                      <div className="lh-actions-cell">
                        <Button
                          small
                          onClick={() => openMappingDialog(src)}
                        >
                          Field mapping
                        </Button>
                        <Button
                          small
                          onClick={() => openGuideForSource(src)}
                        >
                          Setup steps
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <GuideDialog
        open={Boolean(guideState)}
        guideKey={guideState?.key || null}
        source={guideState?.source || null}
        onClose={() => setGuideState(null)}
      />

      {/* Field mapping dialog */}
      <Dialog
        open={Boolean(mappingSource)}
        title={`Field mapping — ${mappingSource?.name || ""}`}
        onClose={() => setMappingSource(null)}
        wide
        footer={
          <>
            <Button onClick={() => setMappingSource(null)}>Cancel</Button>
            <Button
              type="submit"
              form="field-mapping-form"
              variant="emphasized"
              disabled={mappingSaving}
            >
              {mappingSaving ? "Saving..." : "Save"}
            </Button>
          </>
        }
      >
        <form
          id="field-mapping-form"
          onSubmit={saveFieldMapping}
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          {mappingError ? (
            <MessageStrip
              tone="error"
              onClose={() => setMappingError(null)}
            >
              {mappingError}
            </MessageStrip>
          ) : null}

          <p className="lh-muted" style={{ margin: 0 }}>
            Map incoming payload field keys to standard targets (
            <code>name</code>, <code>email</code>, <code>phone</code>) or any
            custom field name.
          </p>

          <datalist id="mapping-targets">
            <option value="name" />
            <option value="email" />
            <option value="phone" />
          </datalist>

          {mappingRows.map((row, index) => (
            <div
              key={index}
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr auto",
                gap: 8,
                alignItems: "end",
              }}
            >
              <div className="lh-field">
                <label className="lh-label">Source field</label>
                <input
                  className="lh-input"
                  type="text"
                  placeholder="e.g. your_full_name"
                  value={row.sourceKey}
                  onChange={(e) =>
                    setMappingRows((prev) =>
                      prev.map((item, idx) =>
                        idx === index
                          ? { ...item, sourceKey: e.target.value }
                          : item
                      )
                    )
                  }
                />
              </div>
              <div className="lh-field">
                <label className="lh-label">Target field</label>
                <input
                  className="lh-input"
                  type="text"
                  list="mapping-targets"
                  placeholder="name, email, phone, or custom"
                  value={row.targetKey}
                  onChange={(e) =>
                    setMappingRows((prev) =>
                      prev.map((item, idx) =>
                        idx === index
                          ? { ...item, targetKey: e.target.value }
                          : item
                      )
                    )
                  }
                />
              </div>
              <Button
                variant="transparent"
                onClick={() =>
                  setMappingRows((prev) =>
                    prev.filter((_, idx) => idx !== index)
                  )
                }
              >
                Remove
              </Button>
            </div>
          ))}

          <div>
            <Button
              small
              onClick={() =>
                setMappingRows((prev) => [
                  ...prev,
                  { sourceKey: "", targetKey: "" },
                ])
              }
            >
              Add mapping row
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        title="Delete source"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={busyKey === `src-del-${deleteTarget?.id}`}
              onClick={handleDeleteSource}
            >
              Delete
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Delete source &ldquo;{deleteTarget?.name}&rdquo;? Its webhook URL will
          stop accepting leads.
        </p>
      </Dialog>
    </Shell>
  );
}

export default function ConnectionsPage() {
  return (
    <Suspense
      fallback={
        <Shell title="Connections">
          <div className="lh-card">
            <LoadingState text="Loading connections..." />
          </div>
        </Shell>
      }
    >
      <ConnectionsContent />
    </Suspense>
  );
}
