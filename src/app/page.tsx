"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import {
  Button,
  EmptyState,
  LoadingState,
  MessageStrip,
  ObjectStatus,
  statusToneFor,
} from "@/components/ui";
import {
  apiFetch,
  formatDate,
  sourceLabel,
  type LeadSource,
  type Paginated,
  type StatsResponse,
} from "@/lib/api";

export default function OverviewPage() {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [hasSources, setHasSources] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiFetch<StatsResponse>("/stats"),
      apiFetch<LeadSource[] | Paginated<LeadSource>>("/sources").catch(
        () => null
      ),
    ])
      .then(([statsRes, sourcesRes]) => {
        if (cancelled) return;
        setStats(statsRes);
        setError(null);
        if (typeof statsRes.sources_count === "number") {
          setHasSources(statsRes.sources_count > 0);
        } else if (sourcesRes) {
          const list = Array.isArray(sourcesRes)
            ? sourcesRes
            : sourcesRes.data || [];
          setHasSources(list.length > 0);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load overview."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const handleRefresh = () => {
    setLoading(true);
    setError(null);
    setRefreshKey((k) => k + 1);
  };

  const totalLeads = stats?.total_leads ?? stats?.total ?? 0;
  const todayLeads = stats?.today ?? stats?.today_leads ?? 0;
  const last30Days = stats?.last_30_days ?? 0;
  const failedDeliveries = stats?.failed_deliveries ?? 0;

  const rawBySource = stats?.by_source ?? stats?.leads_by_source ?? [];
  const bySource = rawBySource.map((row) => ({
    source_type: row.source_type,
    count: Number(row.count ?? row.total ?? 0),
  }));
  const maxSourceCount = Math.max(1, ...bySource.map((r) => r.count));
  const recentLeads = stats?.recent_leads ?? [];

  return (
    <Shell
      title="Overview"
      actions={
        <Button onClick={handleRefresh} disabled={loading}>
          Refresh
        </Button>
      }
    >
      {error ? (
        <MessageStrip tone="error" onClose={() => setError(null)}>
          {error}
        </MessageStrip>
      ) : null}

      {!loading && !hasSources ? (
        <MessageStrip tone="info">
          <span>No lead sources configured yet.</span>
          <Link href="/connections">Connect your first lead source</Link>
        </MessageStrip>
      ) : null}

      {loading && !stats ? (
        <div className="lh-card">
          <LoadingState text="Loading dashboard metrics..." />
        </div>
      ) : (
        <>
          <section className="lh-grid-4" aria-label="Key metrics">
            <div className="lh-tile">
              <div className="lh-tile-label">Total leads</div>
              <div className="lh-tile-value">{totalLeads.toLocaleString("en-IN")}</div>
            </div>
            <div className="lh-tile">
              <div className="lh-tile-label">Today</div>
              <div className="lh-tile-value">{todayLeads.toLocaleString("en-IN")}</div>
            </div>
            <div className="lh-tile">
              <div className="lh-tile-label">Last 30 days</div>
              <div className="lh-tile-value">{last30Days.toLocaleString("en-IN")}</div>
            </div>
            <div className="lh-tile">
              <div className="lh-tile-label">Failed deliveries</div>
              <div
                className={`lh-tile-value ${failedDeliveries > 0 ? "is-error" : ""}`}
              >
                {failedDeliveries.toLocaleString("en-IN")}
              </div>
            </div>
          </section>

          <div className="lh-grid-2">
            <section className="lh-card">
              <div className="lh-card-header">
                <h2 className="lh-card-title">Leads by source (last 30 days)</h2>
              </div>
              {bySource.length === 0 ? (
                <EmptyState text="No data" />
              ) : (
                <div className="lh-table-wrap">
                  <table className="lh-table">
                    <thead>
                      <tr>
                        <th>Source</th>
                        <th style={{ width: "45%" }}>Share</th>
                        <th className="lh-num">Leads</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bySource.map((row) => {
                        const pct = Math.round((row.count / maxSourceCount) * 100);
                        return (
                          <tr key={row.source_type}>
                            <td>{sourceLabel(row.source_type)}</td>
                            <td>
                              <div className="lh-bar-track" aria-hidden="true">
                                <div
                                  className="lh-bar-fill"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </td>
                            <td className="lh-num">
                              {row.count.toLocaleString("en-IN")}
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
                <h2 className="lh-card-title">Recent leads</h2>
                <Link href="/leads">View all</Link>
              </div>
              {recentLeads.length === 0 ? (
                <EmptyState text="No data" />
              ) : (
                <div className="lh-table-wrap">
                  <table className="lh-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Source</th>
                        <th>Stage</th>
                        <th>Received</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentLeads.map((lead) => (
                        <tr key={lead.id}>
                          <td>{lead.name || "Unnamed"}</td>
                          <td>{sourceLabel(lead.source_type)}</td>
                          <td>
                            <ObjectStatus tone={statusToneFor(lead.stage)}>
                              {lead.stage || "New"}
                            </ObjectStatus>
                          </td>
                          <td>{formatDate(lead.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </Shell>
  );
}
