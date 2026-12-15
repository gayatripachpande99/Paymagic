import React, { useState, useEffect, useCallback, useMemo } from "react";
import api from "../../services/api";
import {
  CheckCircle2,
  RefreshCw,
  FolderKanban,
  Building2,
  ArrowLeft,
  PhoneCall,
  Search,
  X
} from "lucide-react";
import TelecallerProceedModal from "./TelecallerProceedModal";
import "./Supervisor.css";

export default function TelecallerAssignments({ theme = "dark", onRecordProceeded }) {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [proceedingId, setProceedingId] = useState(null);

  // Read-only drill-down: works -> clients -> campaigns -> records
  const [selectedWorkId, setSelectedWorkId] = useState(null);
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState(null);
  const [proceedRecord, setProceedRecord] = useState(null);
  const [recordSearch, setRecordSearch] = useState("");

  const loadAssignments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/telecaller/assignments");
      setCampaigns(res?.data?.campaigns || []);
    } catch (err) {
      console.error("Failed to load telecaller assignments:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const handleSaveCallFeedback = async (payload) => {
    try {
      setProceedingId(payload.recordId);
      await api.post(`/telecaller/records/${payload.recordId}/proceed`, payload);
      setProceedRecord(null);
      await loadAssignments();
      if (typeof onRecordProceeded === "function") onRecordProceeded();
    } catch (err) {
      console.error("Failed to save call feedback:", err);
    } finally {
      setProceedingId(null);
    }
  };

  // Group assigned campaigns by Work -> Client -> Campaigns
  const worksList = useMemo(() => {
    const map = new Map();
    campaigns.forEach((cmp) => {
      const wId = cmp.work_id || "work_default";
      if (!map.has(wId)) {
        map.set(wId, {
          id: wId,
          name: cmp.work_name || "Work",
          clientIds: new Set(),
          campaignCount: 0,
          totalRecords: 0,
          proceededRecords: 0
        });
      }
      const w = map.get(wId);
      if (cmp.client_id) w.clientIds.add(cmp.client_id);
      w.campaignCount += 1;
      w.totalRecords += (cmp.records || []).length;
      w.proceededRecords += (cmp.records || []).filter((r) => r.status === "PROCEEDED").length;
    });
    return Array.from(map.values()).map((w) => ({
      ...w,
      clientCount: w.clientIds.size
    }));
  }, [campaigns]);

  const selectedWork = worksList.find((w) => w.id === selectedWorkId) || null;

  const clientsList = useMemo(() => {
    if (!selectedWorkId) return [];
    const map = new Map();
    campaigns
      .filter((cmp) => (cmp.work_id || "work_default") === selectedWorkId)
      .forEach((cmp) => {
        const cId = cmp.client_id || "client_default";
        if (!map.has(cId)) {
          map.set(cId, {
            id: cId,
            name: cmp.client_name || "Client",
            campaignCount: 0,
            totalRecords: 0
          });
        }
        const c = map.get(cId);
        c.campaignCount += 1;
        c.totalRecords += (cmp.records || []).length;
      });
    return Array.from(map.values());
  }, [campaigns, selectedWorkId]);

  const selectedClient = clientsList.find((c) => c.id === selectedClientId) || null;

  const clientCampaigns = useMemo(() => {
    if (!selectedWorkId || !selectedClientId) return [];
    return campaigns.filter(
      (cmp) =>
        (cmp.work_id || "work_default") === selectedWorkId &&
        (cmp.client_id || "client_default") === selectedClientId
    );
  }, [campaigns, selectedWorkId, selectedClientId]);

  const activeCampaign =
    clientCampaigns.find((cmp) => cmp.campaign_id === selectedCampaignId) || null;

  return (
    <div className={`space-y-4 theme-${theme}`} data-theme={theme}>
      {/* LEVEL 4: ASSIGNED RECORDS FOR SELECTED CAMPAIGN */}
      {activeCampaign ? (
        <div>
          <div className="ssup-page-header">
            <div className="ssup-header-left">
              <button
                type="button"
                onClick={() => setSelectedCampaignId(null)}
                className="ssup-back-btn"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <p className="ssup-breadcrumb">
                  {selectedWork?.name} / {selectedClient?.name} / {activeCampaign.campaign_name}
                </p>
                <h2 className="ssup-page-title !text-lg">Assigned Records</h2>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="ssup-pill-channel">{activeCampaign.records.length} Records</span>
              <button
                type="button"
                onClick={loadAssignments}
                disabled={loading}
                className="ssup-btn ssup-btn-outline"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          <div className="mb-3">
            <div className="ssup-search-bar">
              <Search className="ssup-search-icon" />
              <input
                type="text"
                value={recordSearch}
                onChange={(e) => setRecordSearch(e.target.value)}
                placeholder="Search by name, loan number, mobile, etc..."
                className="ssup-search-input"
              />
              {recordSearch && (
                <button
                  type="button"
                  onClick={() => setRecordSearch("")}
                  className="ssup-search-clear"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="ssup-table-wrap">
            <table className="text-left whitespace-nowrap">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Proceed</th>
                  {(activeCampaign.selected_columns || []).map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(activeCampaign.records || [])
                  .filter((rec) => {
                    const q = recordSearch.trim().toLowerCase();
                    if (!q) return true;
                    if (String(rec.row_index ?? "").toLowerCase().includes(q)) return true;
                    if (String(rec.status ?? "").toLowerCase().includes(q)) return true;
                    if (String(rec.disposition ?? "").toLowerCase().includes(q)) return true;
                    return Object.values(rec.row_data || {}).some((val) =>
                      String(val ?? "").toLowerCase().includes(q)
                    );
                  })
                  .map((rec) => (
                  <tr key={rec.id}>
                    <td className="font-mono text-muted-foreground">{rec.row_index}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setProceedRecord(rec)}
                        className={`ssup-btn ${rec.status === "PROCEEDED" ? "ssup-btn-outline" : "ssup-btn-success"}`}
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>{rec.status === "PROCEEDED" ? "View / Call" : "Proceed"}</span>
                      </button>
                    </td>
                    {(activeCampaign.selected_columns || []).map((col) => (
                      <td key={col} className="text-foreground">
                        {String(rec.row_data?.[col] ?? "")}
                      </td>
                    ))}
                    <td>
                      {rec.status === "PROCEEDED" ? (
                        <span className="ssup-pill-completed">
                          <CheckCircle2 className="w-3 h-3" /> {rec.disposition || rec.status}
                        </span>
                      ) : (
                        <span className="ssup-pill-channel">{rec.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : selectedClientId ? (
        /* LEVEL 3: ASSIGNED CAMPAIGNS UNDER SELECTED CLIENT */
        <div>
          <div className="ssup-page-header">
            <div className="ssup-header-left">
              <button
                type="button"
                onClick={() => setSelectedClientId(null)}
                className="ssup-back-btn"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <p className="ssup-breadcrumb">
                  {selectedWork?.name} / {selectedClient?.name}
                </p>
                <h2 className="ssup-page-title !text-lg">Assigned Campaigns</h2>
              </div>
            </div>
            <button
              type="button"
              onClick={loadAssignments}
              disabled={loading}
              className="ssup-btn ssup-btn-outline"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="ssup-campaigns-grid">
            {clientCampaigns.map((cmp) => {
              const proceededCount = (cmp.records || []).filter((r) => r.status === "PROCEEDED").length;
              return (
                <div
                  key={cmp.assignment_id}
                  onClick={() => setSelectedCampaignId(cmp.campaign_id)}
                  className="ssup-card ssup-card-interactive ssup-campaign-card"
                >
                  <div className="ssup-campaign-card-top">
                    <div>
                      <h3 className="ssup-campaign-title">{cmp.campaign_name}</h3>
                      <span className="ssup-campaign-type-pill">{cmp.campaign_type}</span>
                    </div>
                    <span className="ssup-pill-channel">{cmp.records.length} Records</span>
                  </div>

                  <div className="ssup-campaign-meta">
                    <p className="m-0">
                      <strong>Columns Visible:</strong> {(cmp.selected_columns || []).length}
                    </p>
                    <p className="m-0">
                      <strong>Progress:</strong> {proceededCount} / {cmp.records.length} Proceeded
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedCampaignId(cmp.campaign_id);
                    }}
                    className="ssup-btn ssup-btn-success w-full"
                  >
                    Open Assigned Records
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : selectedWorkId ? (
        /* LEVEL 2: CLIENTS UNDER SELECTED WORK */
        <div>
          <div className="ssup-page-header">
            <div className="ssup-header-left">
              <button
                type="button"
                onClick={() => setSelectedWorkId(null)}
                className="ssup-back-btn"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <p className="ssup-breadcrumb">Work</p>
                <h2 className="ssup-page-title !text-lg">{selectedWork?.name} — Clients</h2>
              </div>
            </div>
            <button
              type="button"
              onClick={loadAssignments}
              disabled={loading}
              className="ssup-btn ssup-btn-outline"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="ssup-clients-grid">
            {clientsList.map((cli) => (
              <div
                key={cli.id}
                onClick={() => setSelectedClientId(cli.id)}
                className="ssup-card ssup-card-interactive ssup-client-card"
              >
                <div className="ssup-client-card-top">
                  <div>
                    <h3 className="text-base font-bold text-foreground m-0">{cli.name}</h3>
                    <p className="text-xs text-muted-foreground mt-1 mb-0">
                      {cli.campaignCount} Assigned Campaigns • {cli.totalRecords} Records
                    </p>
                  </div>
                  <div className="ssup-work-icon">
                    <Building2 className="w-5 h-5" />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedClientId(cli.id);
                  }}
                  className="ssup-btn ssup-btn-primary w-full"
                >
                  Client
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* LEVEL 1 (FIRST PAGE): WORKS ASSIGNED BY SUPERVISOR */
        <div>
          <div className="ssup-page-header">
            <div>
              <h2 className="ssup-page-title !text-lg">Assigned Works</h2>
              <p className="ssup-page-subtitle">Select a work to view its clients, assigned campaigns, and records.</p>
            </div>
            <button
              type="button"
              onClick={loadAssignments}
              disabled={loading}
              className="ssup-btn ssup-btn-outline"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>

          {worksList.length === 0 ? (
            <div className="ssup-empty-state !py-10">
              <div className="ssup-empty-icon">
                <FolderKanban className="w-6 h-6" />
              </div>
              <h3 className="ssup-empty-title !text-sm">No works or records assigned to your account yet.</h3>
            </div>
          ) : (
            <div className="ssup-works-grid">
              {worksList.map((w) => (
                <div
                  key={w.id}
                  onClick={() => setSelectedWorkId(w.id)}
                  className="ssup-card ssup-card-interactive ssup-work-card"
                >
                  <div className="ssup-work-card-top">
                    <div className="ssup-work-icon">
                      <FolderKanban className="w-5 h-5" />
                    </div>
                    <span
                      style={{ color: "#10b981", backgroundColor: "transparent" }}
                      className="text-[11px] font-bold"
                    >
                      {w.proceededRecords >= w.totalRecords && w.totalRecords > 0 ? "Completed" : "Active"}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground m-0">{w.name}</h3>
                  </div>
                  <div className="ssup-work-meta">
                    <span>{w.clientCount} Clients</span>
                    <span>{w.campaignCount} Campaigns</span>
                    <span>{w.proceededRecords}/{w.totalRecords} Done</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {proceedRecord && activeCampaign && (
        <TelecallerProceedModal
          record={proceedRecord}
          columns={activeCampaign.selected_columns || []}
          campaignName={activeCampaign.campaign_name}
          onClose={() => setProceedRecord(null)}
          onSaveFeedback={handleSaveCallFeedback}
          saving={proceedingId === proceedRecord.id}
        />
      )}
    </div>
  );
}
