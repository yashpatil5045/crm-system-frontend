"use client";

import React, { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import {
  Button,
  Dialog,
  EmptyState,
  LoadingState,
  MessageStrip,
  ObjectStatus,
  Pagination,
  statusToneFor,
} from "@/components/ui";
import {
  LEAD_STAGES,
  SOURCE_OPTIONS,
  apiFetch,
  buildQuery,
  formatDate,
  sourceLabel,
  type Delivery,
  type Lead,
  type Paginated,
} from "@/lib/api";

function getSourceDetail(lead: Lead): string {
  const meta = lead.source_meta || {};
  const candidate =
    (typeof meta.form_name === "string" && meta.form_name) ||
    (typeof meta.campaign_name === "string" && meta.campaign_name) ||
    (typeof meta.campaign === "string" && meta.campaign) ||
    (typeof meta.subject === "string" && meta.subject) ||
    (typeof meta.product === "string" && meta.product) ||
    lead.source ||
    "";
  return candidate;
}

function renderValue(val: unknown): string {
  if (val === null || val === undefined || val === "") return "—";
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

export default function LeadsPage() {
  const [data, setData] = useState<Paginated<Lead> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter inputs
  const [q, setQ] = useState("");
  const [sourceType, setSourceType] = useState("");
  const [stage, setStage] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Applied filters & page
  const [applied, setApplied] = useState({
    q: "",
    source_type: "",
    stage: "",
    from: "",
    to: "",
    page: 1,
  });

  // Detail dialog
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [stageSaving, setStageSaving] = useState(false);
  const [detailMessage, setDetailMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const qs = buildQuery({
      q: applied.q,
      source_type: applied.source_type,
      stage: applied.stage,
      from: applied.from,
      to: applied.to,
      page: applied.page,
    });
    apiFetch<Paginated<Lead>>(`/leads${qs}`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load leads.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applied, refreshKey]);

  const handleRefresh = () => {
    setLoading(true);
    setError(null);
    setRefreshKey((k) => k + 1);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setApplied({
      q,
      source_type: sourceType,
      stage,
      from,
      to,
      page: 1,
    });
  };

  const handleReset = () => {
    setQ("");
    setSourceType("");
    setStage("");
    setFrom("");
    setTo("");
    setLoading(true);
    setError(null);
    setApplied({
      q: "",
      source_type: "",
      stage: "",
      from: "",
      to: "",
      page: 1,
    });
  };

  const openLeadDetail = async (lead: Lead) => {
    setSelectedLead(lead);
    setDetailMessage(null);
    setDetailLoading(true);
    try {
      const detail = await apiFetch<Lead | { lead: Lead }>(`/leads/${lead.id}`);
      const resolved =
        detail && typeof detail === "object" && "lead" in detail
          ? detail.lead
          : (detail as Lead);
      setSelectedLead(resolved);
    } catch {
      // Keep the row data if detail fetch fails
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStageChange = async (nextStage: string) => {
    if (!selectedLead) return;
    setStageSaving(true);
    setDetailMessage(null);
    try {
      const updated = await apiFetch<Lead | { lead: Lead }>(
        `/leads/${selectedLead.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ stage: nextStage }),
        }
      );
      const resolved =
        updated && typeof updated === "object" && "lead" in updated
          ? updated.lead
          : { ...selectedLead, stage: nextStage };

      setSelectedLead(resolved);
      setData((prev) =>
        prev
          ? {
              ...prev,
              data: prev.data.map((item) =>
                item.id === selectedLead.id
                  ? { ...item, stage: nextStage }
                  : item
              ),
            }
          : prev
      );
      setDetailMessage({ tone: "success", text: `Stage updated to ${nextStage}.` });
    } catch (err) {
      setDetailMessage({
        tone: "error",
        text: err instanceof Error ? err.message : "Failed to update stage.",
      });
    } finally {
      setStageSaving(false);
    }
  };

  const leads = data?.data || [];
  const dataEntries = Object.entries(selectedLead?.data || {});
  const metaEntries = Object.entries(selectedLead?.source_meta || {});
  const deliveries: Delivery[] = selectedLead?.deliveries || [];

  return (
    <Shell
      title="Leads"
      actions={
        <Button onClick={handleRefresh} disabled={loading}>
          Refresh
        </Button>
      }
    >
      <form className="lh-filter-bar" onSubmit={handleSearch}>
        <div className="lh-field is-grow">
          <label className="lh-label" htmlFor="filter-q">
            Search
          </label>
          <input
            id="filter-q"
            className="lh-input"
            type="text"
            placeholder="Name, email, phone..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <div className="lh-field">
          <label className="lh-label" htmlFor="filter-source">
            Source
          </label>
          <select
            id="filter-source"
            className="lh-select"
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value)}
          >
            <option value="">All sources</option>
            {SOURCE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lh-field">
          <label className="lh-label" htmlFor="filter-stage">
            Stage
          </label>
          <select
            id="filter-stage"
            className="lh-select"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
          >
            <option value="">All stages</option>
            {LEAD_STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="lh-field">
          <label className="lh-label" htmlFor="filter-from">
            From
          </label>
          <input
            id="filter-from"
            className="lh-input"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>

        <div className="lh-field">
          <label className="lh-label" htmlFor="filter-to">
            To
          </label>
          <input
            id="filter-to"
            className="lh-input"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>

        <div className="lh-actions-cell">
          <Button type="submit" variant="emphasized">
            Go
          </Button>
          <Button variant="transparent" onClick={handleReset}>
            Clear
          </Button>
        </div>
      </form>

      {error ? (
        <MessageStrip tone="error" onClose={() => setError(null)}>
          {error}
        </MessageStrip>
      ) : null}

      <div className="lh-card">
        {loading && !data ? (
          <LoadingState text="Loading leads..." />
        ) : leads.length === 0 ? (
          <EmptyState text="No data" />
        ) : (
          <>
            <div className="lh-table-wrap">
              <table className="lh-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Source</th>
                    <th>Stage</th>
                    <th>Received</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead) => {
                    const detail = getSourceDetail(lead);
                    return (
                      <tr
                        key={lead.id}
                        className="is-clickable"
                        tabIndex={0}
                        onClick={() => openLeadDetail(lead)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openLeadDetail(lead);
                          }
                        }}
                      >
                        <td>{lead.name || "Unnamed"}</td>
                        <td className="lh-mono">
                          {lead.phone_e164 || lead.phone || "—"}
                        </td>
                        <td>{lead.email || "—"}</td>
                        <td>
                          <div>{sourceLabel(lead.source_type)}</div>
                          {detail ? (
                            <div className="lh-muted">{detail}</div>
                          ) : null}
                        </td>
                        <td>
                          <ObjectStatus tone={statusToneFor(lead.stage)}>
                            {lead.stage || "New"}
                          </ObjectStatus>
                        </td>
                        <td>{formatDate(lead.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              data={data}
              onPageChange={(page) =>
                setApplied((prev) => ({ ...prev, page }))
              }
            />
          </>
        )}
      </div>

      <Dialog
        open={Boolean(selectedLead)}
        title={selectedLead?.name || "Lead details"}
        onClose={() => setSelectedLead(null)}
        wide
        footer={
          <Button onClick={() => setSelectedLead(null)}>Close</Button>
        }
      >
        {selectedLead ? (
          <>
            {detailMessage ? (
              <MessageStrip
                tone={detailMessage.tone}
                onClose={() => setDetailMessage(null)}
              >
                {detailMessage.text}
              </MessageStrip>
            ) : null}

            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div className="lh-field" style={{ minWidth: 180 }}>
                <label className="lh-label" htmlFor="lead-stage-select">
                  Stage
                </label>
                <select
                  id="lead-stage-select"
                  className="lh-select"
                  value={selectedLead.stage || "New"}
                  disabled={stageSaving}
                  onChange={(e) => handleStageChange(e.target.value)}
                >
                  {LEAD_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lh-muted">
                Received: {formatDate(selectedLead.created_at)}
              </div>
            </div>

            <div className="lh-card">
              <div className="lh-card-header">
                <h3 className="lh-card-title">Contact &amp; Lead Data</h3>
              </div>
              <div className="lh-card-body">
                <dl className="lh-kv-list">
                  <dt>Name</dt>
                  <dd>{selectedLead.name || "—"}</dd>
                  <dt>Phone</dt>
                  <dd className="lh-mono">
                    {selectedLead.phone_e164 || selectedLead.phone || "—"}
                  </dd>
                  <dt>Email</dt>
                  <dd>{selectedLead.email || "—"}</dd>
                  <dt>Source</dt>
                  <dd>{sourceLabel(selectedLead.source_type)}</dd>
                  {dataEntries.map(([key, value]) => (
                    <React.Fragment key={key}>
                      <dt>{key}</dt>
                      <dd>{renderValue(value)}</dd>
                    </React.Fragment>
                  ))}
                </dl>
              </div>
            </div>

            {metaEntries.length > 0 ? (
              <div className="lh-card">
                <div className="lh-card-header">
                  <h3 className="lh-card-title">Source Details</h3>
                </div>
                <div className="lh-card-body">
                  <dl className="lh-kv-list">
                    {metaEntries.map(([key, value]) => (
                      <React.Fragment key={key}>
                        <dt>{key}</dt>
                        <dd>{renderValue(value)}</dd>
                      </React.Fragment>
                    ))}
                  </dl>
                </div>
              </div>
            ) : null}

            <div className="lh-card">
              <div className="lh-card-header">
                <h3 className="lh-card-title">Delivery Status</h3>
              </div>
              {detailLoading && deliveries.length === 0 ? (
                <LoadingState text="Loading deliveries..." />
              ) : deliveries.length === 0 ? (
                <EmptyState text="No deliveries recorded for this lead." />
              ) : (
                <div className="lh-table-wrap">
                  <table className="lh-table">
                    <thead>
                      <tr>
                        <th>Destination</th>
                        <th>Status</th>
                        <th className="lh-num">Attempts</th>
                        <th className="lh-num">HTTP</th>
                        <th>Error</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deliveries.map((del) => (
                        <tr key={del.id}>
                          <td>
                            {del.destination?.name ||
                              del.destination_name ||
                              `Destination #${del.destination_id ?? del.id}`}
                          </td>
                          <td>
                            <ObjectStatus tone={statusToneFor(del.status)}>
                              {del.status}
                            </ObjectStatus>
                          </td>
                          <td className="lh-num">{del.attempts}</td>
                          <td className="lh-num">{del.http_status ?? "—"}</td>
                          <td className="lh-muted">{del.error || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : null}
      </Dialog>
    </Shell>
  );
}
