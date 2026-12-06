import React, { useState, useEffect, useCallback } from "react";
import api from "../../services/api";
import { CheckCircle2, Megaphone, RefreshCw } from "lucide-react";
import "./SupervisorV2.css";

export default function TelecallerV2Assignments({ theme = "dark", onRecordProceeded }) {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [proceedingId, setProceedingId] = useState(null);

  const loadAssignments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/v2/telecaller/assignments");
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

  const handleProceed = async (recordId) => {
    try {
      setProceedingId(recordId);
      await api.post(`/v2/telecaller/records/${recordId}/proceed`, { disposition: "Proceeded" });
      await loadAssignments();
      if (typeof onRecordProceeded === "function") onRecordProceeded();
    } catch (err) {
      console.error("Failed to proceed record:", err);
    } finally {
      setProceedingId(null);
    }
  };

  return (
    <div className={`space-y-4 theme-${theme}`} data-theme={theme}>
      <div className="sv2-page-header !mb-2 !pb-3">
        <div>
          <h2 className="sv2-page-title !text-lg">Assigned Campaign Records</h2>
          <p className="sv2-page-subtitle">Showing only the columns selected by your Supervisor.</p>
        </div>
        <button
          onClick={loadAssignments}
          disabled={loading}
          className="sv2-btn sv2-btn-outline"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {campaigns.length === 0 ? (
        <div className="sv2-empty-state !py-8">
          <div className="sv2-empty-icon">
            <Megaphone className="w-6 h-6" />
          </div>
          <h3 className="sv2-empty-title !text-sm">No campaign records assigned to your account yet.</h3>
        </div>
      ) : (
        campaigns.map((cmp) => (
          <div key={cmp.assignment_id} className="sv2-card p-5 space-y-4">
            <div className="sv2-campaign-card-top">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="sv2-work-icon !w-9 !h-9">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="sv2-campaign-title !text-sm">{cmp.campaign_name}</h3>
                  <span className="sv2-campaign-type-pill !mt-1">
                    {cmp.campaign_type}
                  </span>
                </div>
              </div>
              <span className="sv2-pill-channel">{cmp.records.length} Records</span>
            </div>

            <div className="sv2-table-wrap">
              <table className="text-left whitespace-nowrap">
                <thead>
                  <tr>
                    <th>#</th>
                    {(cmp.selected_columns || []).map((col) => (
                      <th key={col}>{col}</th>
                    ))}
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {cmp.records.map((rec) => (
                    <tr key={rec.id}>
                      <td className="font-mono text-muted-foreground">{rec.row_index}</td>
                      {(cmp.selected_columns || []).map((col) => (
                        <td key={col} className="text-foreground">{String(rec.row_data?.[col] ?? "")}</td>
                      ))}
                      <td>
                        {rec.status === "PROCEEDED" ? (
                          <span className="sv2-pill-completed">
                            <CheckCircle2 className="w-3 h-3" /> {rec.status}
                          </span>
                        ) : (
                          <span className="sv2-pill-channel">{rec.status}</span>
                        )}
                      </td>
                      <td className="text-right">
                        {rec.status === "PROCEEDED" ? (
                          <span className="sv2-pill-completed">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Proceeded
                          </span>
                        ) : (
                          <button
                            onClick={() => handleProceed(rec.id)}
                            disabled={proceedingId === rec.id}
                            className="sv2-btn sv2-btn-success"
                          >
                            {proceedingId === rec.id ? "Saving..." : "Proceed"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
