import React, { useState, useEffect, useCallback } from "react";
import api from "../../services/api";
import { CheckCircle2, Megaphone, RefreshCw } from "lucide-react";

export default function TelecallerV2Assignments() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [proceedingId, setProceedingId] = useState(null);

  const loadAssignments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/v2/telecaller/assignments");
      setCampaigns(res?.data?.campaigns || []);
    } catch (err) {
      console.error("Failed to load V2 telecaller assignments:", err);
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
    } catch (err) {
      console.error("Failed to proceed record:", err);
    } finally {
      setProceedingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">Assigned Campaign Records</h2>
          <p className="text-xs text-muted-foreground">Showing only the columns selected by your Supervisor.</p>
        </div>
        <button
          onClick={loadAssignments}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-xs font-bold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {campaigns.length === 0 ? (
        <div className="p-8 rounded-2xl bg-card border border-dashed border-border text-center text-xs text-muted-foreground">
          No campaign records assigned to your account yet.
        </div>
      ) : (
        campaigns.map((cmp) => (
          <div key={cmp.assignment_id} className="p-4 rounded-2xl bg-card border border-border space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-bold text-foreground">{cmp.campaign_name}</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400">
                  {cmp.campaign_type}
                </span>
              </div>
              <span className="text-xs text-muted-foreground">{cmp.records.length} Records</span>
            </div>

            <div className="overflow-x-auto border border-border rounded-xl">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-muted text-muted-foreground font-semibold">
                  <tr>
                    <th className="p-3">#</th>
                    {(cmp.selected_columns || []).map((col) => (
                      <th key={col} className="p-3">{col}</th>
                    ))}
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {cmp.records.map((rec) => (
                    <tr key={rec.id} className="border-t border-border hover:bg-muted/30">
                      <td className="p-3 font-mono text-muted-foreground">{rec.row_index}</td>
                      {(cmp.selected_columns || []).map((col) => (
                        <td key={col} className="p-3 text-foreground">{String(rec.row_data?.[col] ?? "")}</td>
                      ))}
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          rec.status === "PROCEEDED" ? "bg-emerald-500/15 text-emerald-400" : "bg-blue-500/15 text-blue-400"
                        }`}>
                          {rec.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        {rec.status === "PROCEEDED" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-bold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Proceeded
                          </span>
                        ) : (
                          <button
                            onClick={() => handleProceed(rec.id)}
                            disabled={proceedingId === rec.id}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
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
