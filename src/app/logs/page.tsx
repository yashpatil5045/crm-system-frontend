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
  Pagination,
  statusToneFor,
} from "@/components/ui";
import {
  SOURCE_OPTIONS,
  apiFetch,
  buildQuery,
  formatDate,
  sourceLabel,
  type Delivery,
  type InboundEvent,
  type Paginated,
} from "@/lib/api";

const EVENT_STATUSES = ["received", "processed", "failed", "ignored"];
const DELIVERY_STATUSES = ["pending", "success", "failed", "dead"];

export default function LogsPage() {
  const [tab, setTab] = useState<"events" | "deliveries">("events");
  const [statusFilter, setStatusFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [applied, setApplied] = useState({
    status: "",
    source_type: "",
    page: 1,
  });

  const [eventsData, setEventsData] = useState<Paginated<InboundEvent> | null>(
    null
  );
  const [deliveriesData, setDeliveriesData] =
    useState<Paginated<Delivery> | null>(null);
  const [loading, setLoading] = useState(true);
  const [strip, setStrip] = useState<{
    tone: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<InboundEvent | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQuery({
        status: applied.status,
        source_type: applied.source_type,
        page: applied.page,
      });
      if (tab === "events") {
        const res = await apiFetch<Paginated<InboundEvent>>(
          `/logs/events${qs}`
        );
        setEventsData(res);
      } else {
        const res = await apiFetch<Paginated<Delivery>>(
          `/logs/deliveries${qs}`
        );
        setDeliveriesData(res);
      }
    } catch (err) {
      setStrip({
        tone: "error",
        text: err instanceof Error ? err.message : "Failed to load logs.",
      });
    } finally {
      setLoading(false);
    }
  }, [tab, applied]);

  useEffect(() => {
    let cancelled = false;
    const qs = buildQuery({
      status: applied.status,
      source_type: applied.source_type,
      page: applied.page,
    });
    if (tab === "events") {
      apiFetch<Paginated<InboundEvent>>(`/logs/events${qs}`)
        .then((res) => {
          if (!cancelled) setEventsData(res);
        })
        .catch((err) => {
          if (!cancelled) {
            setStrip({
              tone: "error",
              text: err instanceof Error ? err.message : "Failed to load logs.",
            });
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else {
      apiFetch<Paginated<Delivery>>(`/logs/deliveries${qs}`)
        .then((res) => {
          if (!cancelled) setDeliveriesData(res);
        })
        .catch((err) => {
          if (!cancelled) {
            setStrip({
              tone: "error",
              text: err instanceof Error ? err.message : "Failed to load logs.",
            });
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [tab, applied]);

  const handleSwitchTab = (nextTab: "events" | "deliveries") => {
    setLoading(true);
    setTab(nextTab);
    setStatusFilter("");
    setSourceFilter("");
    setApplied({ status: "", source_type: "", page: 1 });
    setStrip(null);
  };

  const handleApplyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setApplied({
      status: statusFilter,
      source_type: sourceFilter,
      page: 1,
    });
  };

  const handleReplay = async (
    e: React.MouseEvent,
    eventItem: InboundEvent
  ) => {
    e.stopPropagation();
    setBusyId(eventItem.id);
    setStrip(null);
    try {
      await apiFetch(`/logs/events/${eventItem.id}/replay`, {
        method: "POST",
      });
      setStrip({
        tone: "success",
        text: `Event #${eventItem.id} replayed.`,
      });
      await loadLogs();
    } catch (err) {
      setStrip({
        tone: "error",
        text: err instanceof Error ? err.message : "Replay failed.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRetry = async (delivery: Delivery) => {
    setBusyId(delivery.id);
    setStrip(null);
    try {
      await apiFetch(`/logs/deliveries/${delivery.id}/retry`, {
        method: "POST",
      });
      setStrip({
        tone: "success",
        text: `Delivery #${delivery.id} queued for retry.`,
      });
      await loadLogs();
    } catch (err) {
      setStrip({
        tone: "error",
        text: err instanceof Error ? err.message : "Retry failed.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const statusOptions = tab === "events" ? EVENT_STATUSES : DELIVERY_STATUSES;
  const events = eventsData?.data || [];
  const deliveries = deliveriesData?.data || [];
  const rawPayloadText = selectedEvent
    ? JSON.stringify(selectedEvent.payload ?? {}, null, 2)
    : "";

  return (
    <Shell
      title="Logs"
      actions={
        <Button onClick={loadLogs} disabled={loading}>
          Refresh
        </Button>
      }
    >
      {strip ? (
        <MessageStrip tone={strip.tone} onClose={() => setStrip(null)}>
          {strip.text}
        </MessageStrip>
      ) : null}

      <div className="lh-card">
        <div className="lh-tabs" role="tablist" aria-label="Log views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "events"}
            className={`lh-tab ${tab === "events" ? "is-active" : ""}`}
            onClick={() => handleSwitchTab("events")}
          >
            Inbound events
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "deliveries"}
            className={`lh-tab ${tab === "deliveries" ? "is-active" : ""}`}
            onClick={() => handleSwitchTab("deliveries")}
          >
            Deliveries
          </button>
        </div>

        <form
          className="lh-filter-bar"
          style={{ border: "none", borderBottom: "1px solid var(--border-color)", borderRadius: 0 }}
          onSubmit={handleApplyFilter}
        >
          <div className="lh-field">
            <label className="lh-label" htmlFor="log-status">
              Status
            </label>
            <select
              id="log-status"
              className="lh-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="lh-field">
            <label className="lh-label" htmlFor="log-source">
              Source
            </label>
            <select
              id="log-source"
              className="lh-select"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
            >
              <option value="">All sources</option>
              {SOURCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <Button type="submit" variant="emphasized">
            Go
          </Button>
        </form>

        {loading ? (
          <LoadingState
            text={
              tab === "events"
                ? "Loading inbound events..."
                : "Loading deliveries..."
            }
          />
        ) : tab === "events" ? (
          events.length === 0 ? (
            <EmptyState text="No data" />
          ) : (
            <>
              <div className="lh-table-wrap">
                <table className="lh-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Source</th>
                      <th>External lead ID</th>
                      <th>Signature valid</th>
                      <th>Status</th>
                      <th>Error</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.map((item) => {
                      const st =
                        item.processing_status || item.status || "received";
                      const errText =
                        item.processing_error || item.error || "—";
                      const srcName =
                        item.source?.name ||
                        item.source_name ||
                        sourceLabel(
                          item.source?.source_type || item.source_type
                        );
                      return (
                        <tr
                          key={item.id}
                          className="is-clickable"
                          tabIndex={0}
                          onClick={() => setSelectedEvent(item)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedEvent(item);
                            }
                          }}
                        >
                          <td>{formatDate(item.created_at)}</td>
                          <td>{srcName}</td>
                          <td className="lh-mono">
                            {item.external_lead_id || "—"}
                          </td>
                          <td>
                            {item.signature_valid === true ? (
                              <ObjectStatus tone="success">Valid</ObjectStatus>
                            ) : item.signature_valid === false ? (
                              <ObjectStatus tone="error">Invalid</ObjectStatus>
                            ) : (
                              <span className="lh-muted">—</span>
                            )}
                          </td>
                          <td>
                            <ObjectStatus tone={statusToneFor(st)}>
                              {st}
                            </ObjectStatus>
                          </td>
                          <td className="lh-muted">{errText}</td>
                          <td>
                            <Button
                              small
                              disabled={busyId === item.id}
                              onClick={(e) => handleReplay(e, item)}
                            >
                              Replay
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                data={eventsData}
                onPageChange={(page) =>
                  setApplied((prev) => ({ ...prev, page }))
                }
              />
            </>
          )
        ) : deliveries.length === 0 ? (
          <EmptyState text="No data" />
        ) : (
          <>
            <div className="lh-table-wrap">
              <table className="lh-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Lead</th>
                    <th>Destination</th>
                    <th>Status</th>
                    <th className="lh-num">Attempts</th>
                    <th className="lh-num">HTTP status</th>
                    <th>Error</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveries.map((del) => (
                    <tr key={del.id}>
                      <td>{formatDate(del.created_at)}</td>
                      <td>
                        {del.lead?.name || `Lead #${del.lead_id ?? del.id}`}
                        {del.lead?.source_type ? (
                          <div className="lh-muted">
                            {sourceLabel(del.lead.source_type)}
                          </div>
                        ) : null}
                      </td>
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
                      <td>
                        <Button
                          small
                          disabled={busyId === del.id}
                          onClick={() => handleRetry(del)}
                        >
                          Retry
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              data={deliveriesData}
              onPageChange={(page) =>
                setApplied((prev) => ({ ...prev, page }))
              }
            />
          </>
        )}
      </div>

      <Dialog
        open={Boolean(selectedEvent)}
        title={`Inbound event #${selectedEvent?.id ?? ""}`}
        onClose={() => setSelectedEvent(null)}
        wide
        footer={
          <>
            <CopyButton value={rawPayloadText} label="Copy JSON" />
            <Button
              variant="emphasized"
              onClick={() => setSelectedEvent(null)}
            >
              Close
            </Button>
          </>
        }
      >
        {selectedEvent ? (
          <>
            <dl className="lh-kv-list">
              <dt>Time</dt>
              <dd>{formatDate(selectedEvent.created_at)}</dd>
              <dt>Status</dt>
              <dd>
                {selectedEvent.processing_status ||
                  selectedEvent.status ||
                  "received"}
              </dd>
              <dt>External lead ID</dt>
              <dd className="lh-mono">
                {selectedEvent.external_lead_id || "—"}
              </dd>
            </dl>
            <div className="lh-field">
              <span className="lh-label">Raw JSON payload</span>
              <pre className="lh-pre">{rawPayloadText}</pre>
            </div>
          </>
        ) : null}
      </Dialog>
    </Shell>
  );
}
