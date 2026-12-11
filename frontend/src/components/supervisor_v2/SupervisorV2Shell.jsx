import React, { useState, useEffect, useCallback } from "react";
import api from "../../services/api";
import ThemeToggle from "../ThemeToggle";
import AgentPresenceDialerWidget from "../common/AgentPresenceDialerWidget";
import { verifyHeadsetHardware } from "../../services/headsetDetector";
import "./SupervisorV2.css";
import {
  UserPlus,
  Users,
  Plus,
  History,
  FolderKanban,
  Building2,
  Megaphone,
  ArrowLeft,
  Lock,
  CheckCircle2,
  Clock,
  LogOut,
  CheckSquare,
  Square,
  Send,
  Edit3,
  FileSpreadsheet
} from "lucide-react";
import {
  CreateAgentModal,
  CompleteAgentModal,
  SimpleNameModal,
  CreateCampaignV2Modal,
  DuplicateRecordModal
} from "./V2Modals";

export default function SupervisorV2Shell({ user, onLogout, onBackToHome, theme = "dark", toggleTheme }) {
  const [view, setView] = useState("works"); // "works" | "work_clients" | "client_campaigns" | "campaign_assign" | "agent_list"
  const [works, setWorks] = useState([]);
  const [historyWorks, setHistoryWorks] = useState([]);
  const [selectedWork, setSelectedWork] = useState(null);
  const [clients, setClients] = useState([]);
  const [selectedClient, setSelectedClient] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [campaignRecords, setCampaignRecords] = useState([]);
  const [campaignAssignments, setCampaignAssignments] = useState([]);
  const [viewFileData, setViewFileData] = useState(null);
  const [dupCheckColumn, setDupCheckColumn] = useState("");
  const [duplicateDetail, setDuplicateDetail] = useState(null);
  const [agents, setAgents] = useState([]);

  // Agent assignment state inside campaign_assign
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [selectedColumns, setSelectedColumns] = useState([]);
  const [selectedRecordIds, setSelectedRecordIds] = useState([]);

  // Modals & status
  const [showCreateAgent, setShowCreateAgent] = useState(false);
  const [createdAgentCreds, setCreatedAgentCreds] = useState(null);
  const [completingAgent, setCompletingAgent] = useState(null);
  const [showAddWork, setShowAddWork] = useState(false);
  const [showAddClient, setShowAddClient] = useState(false);
  const [showCreateCampaign, setShowCreateCampaign] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [presenceOnline, setPresenceOnline] = useState(false);
  const [presenceStatus, setPresenceStatus] = useState("OFFLINE");
  const [activeBreakType, setActiveBreakType] = useState(null);
  const [breakSeconds, setBreakSeconds] = useState(0);
  const [isHeadsetConnected, setIsHeadsetConnected] = useState(false);
  const [isDialerWidgetOpen, setIsDialerWidgetOpen] = useState(false);

  const updatePresenceStatus = (status) => {
    setPresenceStatus(status);
    setPresenceOnline(status === "ONLINE");
  };

  const togglePresenceOnline = async (val) => {
    if (val) {
      const check = await verifyHeadsetHardware();
      if (!check.connected || !check.isExternalHeadset) {
        setIsHeadsetConnected(false);
        setIsDialerWidgetOpen(true);
        notify("Please connect an external headset to go ONLINE.", "error");
        return;
      }
      setIsHeadsetConnected(true);
      setPresenceOnline(true);
      setPresenceStatus("ONLINE");
      api.post("/employee/presence", { status: "ONLINE" }).catch(() => {});
    } else {
      setPresenceOnline(false);
      setPresenceStatus("OFFLINE");
      setActiveBreakType(null);
      api.post("/employee/presence", { status: "OFFLINE" }).catch(() => {});
    }
  };

  const notify = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadWorks = useCallback(async () => {
    try {
      const res = await api.get("/v2/supervisor/works");
      setWorks(res?.data?.works || []);
      setHistoryWorks(res?.data?.historyWorks || []);
    } catch (err) {
      notify(err.message || "Failed to load works", "error");
    }
  }, []);

  const loadAgents = useCallback(async () => {
    try {
      const res = await api.get("/v2/supervisor/agents");
      setAgents(res?.data || []);
    } catch (err) {
      console.error("Failed to load agents:", err);
    }
  }, []);

  const pushRoute = useCallback((url, title, skipPush = false) => {
    if (typeof window !== "undefined") {
      if (!skipPush && window.location.pathname !== url) {
        window.history.pushState(null, "", url);
      }
      if (title) document.title = title;
    }
  }, []);

  const goToWorks = useCallback((skipPush = false) => {
    setView("works");
    pushRoute("/supervisor/works", "PayMagic | Supervisor Works", skipPush);
  }, [pushRoute]);

  const goToAgentList = useCallback(async (skipPush = false) => {
    await loadAgents();
    setView("agent_list");
    pushRoute("/supervisor/agents", "PayMagic | Agent List", skipPush);
  }, [loadAgents, pushRoute]);

  const openWork = useCallback(async (workOrId, skipPush = false) => {
    const workId = typeof workOrId === "string" ? workOrId : workOrId.id;
    try {
      setLoading(true);
      const res = await api.get(`/v2/supervisor/works/${workId}/clients`);
      const w = res?.data?.work || (typeof workOrId === "object" ? workOrId : { id: workId, name: "Work" });
      setSelectedWork(w);
      setClients(res?.data?.clients || []);
      setView("work_clients");
      pushRoute(`/supervisor/works/${workId}/clients`, `PayMagic | ${w.name} — Clients`, skipPush);
    } catch (err) {
      notify(err.message || "Failed to open work", "error");
    } finally {
      setLoading(false);
    }
  }, [pushRoute]);

  const openClient = useCallback(async (clientOrId, workIdOverride = null, skipPush = false) => {
    const clientId = typeof clientOrId === "string" ? clientOrId : clientOrId.id;
    try {
      setLoading(true);
      const res = await api.get(`/v2/supervisor/clients/${clientId}/campaigns`);
      const cli = res?.data?.client || (typeof clientOrId === "object" ? clientOrId : { id: clientId, name: "Client" });
      const w = res?.data?.work || selectedWork;
      if (w) setSelectedWork(w);
      setSelectedClient(cli);
      setCampaigns(res?.data?.campaigns || []);
      setView("client_campaigns");
      const wId = workIdOverride || w?.id || cli.work_id;
      pushRoute(`/supervisor/works/${wId}/clients/${clientId}/campaigns`, `PayMagic | ${cli.name} — Campaigns`, skipPush);
    } catch (err) {
      notify(err.message || "Failed to open client campaigns", "error");
    } finally {
      setLoading(false);
    }
  }, [pushRoute, selectedWork]);

  const openCampaign = useCallback(async (campaignOrId, workIdOverride = null, clientIdOverride = null, skipPush = false) => {
    const campaignId = typeof campaignOrId === "string" ? campaignOrId : campaignOrId.id;
    try {
      setLoading(true);
      const [cmpRes] = await Promise.all([
        api.get(`/v2/supervisor/campaigns/${campaignId}`),
        loadAgents()
      ]);
      const cmp = cmpRes?.data?.campaign || (typeof campaignOrId === "object" ? campaignOrId : { id: campaignId, name: "Campaign" });
      const recs = cmpRes?.data?.records || [];
      setSelectedCampaign(cmp);
      setCampaignRecords(recs);
      setCampaignAssignments(cmpRes?.data?.assignments || []);
      setSelectedAgentId("");
      setSelectedColumns(cmp.file_columns || []);
      setSelectedRecordIds([]);
      setView("campaign_assign");
      const wId = workIdOverride || selectedWork?.id || cmp.work_id;
      const cId = clientIdOverride || selectedClient?.id || cmp.client_id;
      pushRoute(`/supervisor/works/${wId}/clients/${cId}/campaigns/${campaignId}`, `PayMagic | ${cmp.name} — Assign Records`, skipPush);
    } catch (err) {
      notify(err.message || "Failed to load campaign records", "error");
    } finally {
      setLoading(false);
    }
  }, [loadAgents, pushRoute, selectedClient, selectedWork]);

  const openCampaignViewFile = useCallback(async (campaignOrId, workIdOverride = null, clientIdOverride = null, skipPush = false, columnOverride) => {
    const campaignId = typeof campaignOrId === "string" ? campaignOrId : campaignOrId.id;
    const isSameCampaign = selectedCampaign?.id === campaignId;
    const column = columnOverride !== undefined ? columnOverride : (isSameCampaign ? dupCheckColumn : "");
    try {
      setLoading(true);
      const qs = column ? `?column=${encodeURIComponent(column)}` : "";
      const res = await api.get(`/v2/supervisor/campaigns/${campaignId}/view-file${qs}`);
      const payload = res?.data;
      const cmp = payload?.campaign || (typeof campaignOrId === "object" ? campaignOrId : { id: campaignId, name: "Campaign" });
      setSelectedCampaign(cmp);
      setViewFileData(payload);
      setDupCheckColumn(column || "");
      setDuplicateDetail(null);
      setView("campaign_view_file");
      const wId = workIdOverride || selectedWork?.id || cmp.work_id;
      const cId = clientIdOverride || selectedClient?.id || cmp.client_id;
      pushRoute(`/supervisor/works/${wId}/clients/${cId}/campaigns/${campaignId}/view-file`, `PayMagic | ${cmp.name} — View File`, skipPush);
    } catch (err) {
      notify(err.message || "Failed to load campaign file", "error");
    } finally {
      setLoading(false);
    }
  }, [pushRoute, selectedClient, selectedWork, selectedCampaign, dupCheckColumn]);

  const handleDupColumnChange = (e) => {
    const col = e.target.value;
    setDupCheckColumn(col);
    if (selectedCampaign?.id) {
      openCampaignViewFile(
        selectedCampaign.id,
        selectedWork?.id || selectedCampaign.work_id,
        selectedClient?.id || selectedCampaign.client_id,
        true,
        col
      );
    }
  };

  // Sync URL on initial load & browser Back/Forward
  const syncFromUrl = useCallback(async () => {
    if (typeof window === "undefined") return;
    const p = window.location.pathname;
    const viewFileMatch = p.match(/^\/supervisor\/works\/([^/]+)\/clients\/([^/]+)\/campaigns\/([^/]+)\/view-file\/?$/);
    if (viewFileMatch) {
      const [, wId, cId, cmpId] = viewFileMatch;
      await openCampaignViewFile(cmpId, wId, cId, true);
      return;
    }
    const cmpMatch = p.match(/^\/supervisor\/works\/([^/]+)\/clients\/([^/]+)\/campaigns\/([^/]+)\/?$/);
    if (cmpMatch) {
      const [, wId, cId, cmpId] = cmpMatch;
      await openCampaign(cmpId, wId, cId, true);
      return;
    }
    const cliMatch = p.match(/^\/supervisor\/works\/([^/]+)\/clients\/([^/]+)\/campaigns\/?$/);
    if (cliMatch) {
      const [, wId, cId] = cliMatch;
      await openClient(cId, wId, true);
      return;
    }
    const workMatch = p.match(/^\/supervisor\/works\/([^/]+)\/clients\/?$/);
    if (workMatch) {
      await openWork(workMatch[1], true);
      return;
    }
    if (p.startsWith("/supervisor/agents")) {
      await goToAgentList(true);
      return;
    }
    goToWorks(p === "/supervisor/works");
  }, [goToAgentList, goToWorks, openCampaign, openCampaignViewFile, openClient, openWork]);

  useEffect(() => {
    loadWorks();
    loadAgents();
    syncFromUrl();
    const onPop = () => syncFromUrl();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectAgentForCampaign = (agentId) => {
    setSelectedAgentId(agentId);
    const existing = campaignAssignments.find((a) => a.agent_id === agentId);
    if (existing) {
      setSelectedColumns(existing.selected_columns || selectedCampaign?.file_columns || []);
      setSelectedRecordIds(existing.record_ids || []);
    } else {
      setSelectedColumns(selectedCampaign?.file_columns || []);
      setSelectedRecordIds([]);
    }
  };

  const toggleColumn = (col) => {
    setSelectedColumns((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const toggleRecord = (recId) => {
    setSelectedRecordIds((prev) =>
      prev.includes(recId) ? prev.filter((id) => id !== recId) : [...prev, recId]
    );
  };

  const allRecordsSelected =
    campaignRecords.length > 0 && selectedRecordIds.length === campaignRecords.length;

  const toggleSelectAllRecords = () => {
    if (allRecordsSelected) {
      setSelectedRecordIds([]);
    } else {
      setSelectedRecordIds(campaignRecords.map((r) => r.id));
    }
  };

  const handleAssignRecords = async () => {
    if (!selectedAgentId) return notify("Please select an agent first.", "error");
    if (selectedColumns.length === 0) return notify("Tick at least one column to show to telecaller.", "error");
    if (selectedRecordIds.length === 0) return notify("Select at least one record (or Select All).", "error");

    try {
      setLoading(true);
      const res = await api.post(`/v2/supervisor/campaigns/${selectedCampaign.id}/assign`, {
        agentId: selectedAgentId,
        selectedColumns,
        recordIds: selectedRecordIds,
        selectAll: allRecordsSelected
      });
      notify(res?.message || "Records & columns assigned to agent!");
      await openCampaign(selectedCampaign);
      await loadWorks();
    } catch (err) {
      notify(err.message || "Assignment failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateWork = async (payload) => {
    try {
      setLoading(true);
      await api.post("/v2/supervisor/works", payload);
      setShowAddWork(false);
      notify("New work added.");
      await loadWorks();
    } catch (err) {
      notify(err.message || "Failed to add work", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateClient = async (payload) => {
    try {
      setLoading(true);
      await api.post(`/v2/supervisor/works/${selectedWork.id}/clients`, payload);
      setShowAddClient(false);
      notify("Client added to work.");
      await openWork(selectedWork);
      await loadWorks();
    } catch (err) {
      notify(err.message || "Failed to add client", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleAddCallerId = async (clientId, number) => {
    try {
      const res = await api.patch(`/v2/supervisor/clients/${clientId}/caller-ids`, { addNumber: number });
      setSelectedClient((prev) => ({
        ...prev,
        caller_ids: res?.data?.callerIds || [...(prev?.caller_ids || []), number]
      }));
    } catch (err) {
      notify(err.message || "Failed to add caller ID", "error");
    }
  };

  const handleCreateCampaign = async (formData) => {
    try {
      setLoading(true);
      const res = await api.postForm(`/v2/supervisor/clients/${selectedClient.id}/campaigns`, formData);
      setShowCreateCampaign(false);
      notify(res?.message || "Campaign created & file locked.");
      await openClient(selectedClient);
      await loadWorks();
      if (res?.data?.id) {
        await openCampaign(res.data);
      }
    } catch (err) {
      notify(err.message || "Failed to create campaign", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateCampaign = async (payload) => {
    try {
      setLoading(true);
      const res = await api.patch(`/v2/supervisor/campaigns/${payload.id}`, payload);
      setEditingCampaign(null);
      notify(res?.message || "Campaign settings updated.");
      await openClient(selectedClient);
    } catch (err) {
      notify(err.message || "Failed to update campaign", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAgent = async (payload) => {
    try {
      setLoading(true);
      const res = await api.post("/v2/supervisor/agents", payload);
      setShowCreateAgent(false);
      const tempId = res?.data?.tempPassword || res?.data?.agent_code;
      setCreatedAgentCreds({
        name: res?.data?.name || payload.name,
        email: res?.data?.email || payload.email,
        agentCode: tempId,
        role: res?.data?.role === "FIELD_AGENT" ? "Field Agent" : "Telecaller"
      });
      notify(`Agent created! Temp Password (Agent ID): ${tempId}`);
      await loadAgents();
    } catch (err) {
      notify(err.message || "Failed to create agent", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteAgent = async (agentId, payload) => {
    try {
      setLoading(true);
      await api.patch(`/v2/supervisor/agents/${agentId}/complete`, payload);
      setCompletingAgent(null);
      notify("Agent profile completed.");
      await loadAgents();
    } catch (err) {
      notify(err.message || "Failed to complete agent", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`sv2-root theme-${theme}`} data-theme={theme}>
      {/* ── TOP NAVBAR ── */}
      <header className="sv2-navbar">
        <div className="sv2-brand" onClick={() => goToWorks(false)}>
          <img src="/Logo_Name_PayMagic.png" alt="PayMagic" className="h-7 object-contain" />
          <span className="sv2-brand-badge">
            Supervisor Panel
          </span>
        </div>

        {/* Right Side: Create Agent & Agent List buttons */}
        <div className="sv2-nav-actions">
          <button
            type="button"
            onClick={() => setShowCreateAgent(true)}
            className="sv2-btn sv2-btn-primary"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Create Agent</span>
          </button>

          <button
            type="button"
            onClick={() => goToAgentList(false)}
            className={`sv2-btn ${
              view === "agent_list" ? "sv2-btn-success" : "sv2-btn-outline"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Agent List ({agents.length})</span>
          </button>

          <button
            type="button"
            onClick={() => togglePresenceOnline(!presenceOnline)}
            className={`sv2-presence-btn ${presenceOnline ? "sv2-presence-online" : "sv2-presence-offline"}`}
            title="Headset-verified Online / Offline status"
          >
            <span className="sv2-presence-dot" />
            <span>{presenceStatus}</span>
          </button>

          <ThemeToggle theme={theme} toggleTheme={toggleTheme} />

          {onLogout && (
            <button onClick={onLogout} title="Logout" className="sv2-btn sv2-btn-danger-outline">
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          )}
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl text-xs font-bold shadow-xl border ${
          toast.type === "error" ? "bg-red-950/90 border-red-500 text-red-200" : "bg-emerald-950/90 border-emerald-500 text-emerald-200"
        }`}>
          {toast.msg}
        </div>
      )}

      {/* ── BODY: LEFT SIDEBAR (HISTORY) + MAIN WORKSPACE ── */}
      <div className="sv2-layout">
        {/* Left Sidebar: History (Only works where ALL records are proceeded) */}
        <aside className="sv2-sidebar">
          <div className="sv2-sidebar-header">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-foreground">History</h2>
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
              {historyWorks.length}
            </span>
          </div>

          {historyWorks.length > 0 && (
            <div className="space-y-2">
              {historyWorks.map((hw) => (
                <button
                  key={hw.id}
                  onClick={() => openWork(hw)}
                  className="sv2-history-card space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">{hw.name}</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="text-[11px] text-emerald-400 font-semibold">
                    {hw.proceeded_records} / {hw.total_records} Records Proceeded
                  </div>
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Main Workspace */}
        <main className="sv2-main space-y-6">
          {createdAgentCreds && (
            <div className="sv2-cred-banner">
              <div className="sv2-cred-info">
                <div className="sv2-cred-title">
                  {createdAgentCreds.role} Created: {createdAgentCreds.name} ({createdAgentCreds.email})
                </div>
                <div className="sv2-cred-sub">
                  Agent ID &amp; Temporary Password: <span className="sv2-cred-code">{createdAgentCreds.agentCode}</span>
                </div>
              </div>
              <button type="button" onClick={() => setCreatedAgentCreds(null)} className="sv2-btn sv2-btn-outline">
                Dismiss
              </button>
            </div>
          )}
          {/* VIEW 1: WORKS DASHBOARD */}
          {view === "works" && (
            <div>
              <div className="sv2-page-header">
                <div>
                  <h1 className="sv2-page-title">Works &amp; Monthly Batches</h1>
                </div>
                <button
                  onClick={() => setShowAddWork(true)}
                  className="sv2-btn sv2-btn-primary"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Work</span>
                </button>
              </div>

              {works.length === 0 ? (
                <div className="sv2-empty-state">
                  <div className="sv2-empty-icon">
                    <FolderKanban className="w-7 h-7" />
                  </div>
                  <h3 className="sv2-empty-title">No Works Added Yet</h3>
                  <p className="sv2-empty-desc">
                    Click &quot;Add New Work&quot; (e.g., November 2026, December 2026) to get started.
                  </p>
                </div>
              ) : (
                <div className="sv2-works-grid">
                  {works.map((w) => (
                    <div
                      key={w.id}
                      onClick={() => openWork(w)}
                      className="sv2-card sv2-card-interactive sv2-work-card"
                    >
                      <div className="sv2-work-card-top">
                        <div className="sv2-work-icon">
                          <FolderKanban className="w-5 h-5" />
                        </div>
                        {w.is_history_eligible ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400">
                            All Proceeded
                          </span>
                        ) : (
                          <span
                            style={{ color: "#10b981", backgroundColor: "transparent" }}
                            className="text-[11px] font-bold"
                          >
                            Active
                          </span>
                        )}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-foreground m-0">{w.name}</h3>
                        {w.description && <p className="text-xs text-muted-foreground mt-1 mb-0">{w.description}</p>}
                      </div>
                      <div className="sv2-work-meta">
                        <span>{w.client_count || 0} Clients</span>
                        <span>{w.campaign_count || 0} Campaigns</span>
                        <span>{w.proceeded_records || 0}/{w.total_records || 0} Done</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW 2: WORK CLIENTS */}
          {view === "work_clients" && selectedWork && (
            <div>
              <div className="sv2-page-header">
                <div className="sv2-header-left">
                  <button onClick={() => goToWorks(false)} className="sv2-back-btn">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="sv2-breadcrumb">Work</p>
                    <h1 className="sv2-page-title">{selectedWork.name} — Clients</h1>
                  </div>
                </div>
                <button
                  onClick={() => setShowAddClient(true)}
                  className="sv2-btn sv2-btn-primary"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Client</span>
                </button>
              </div>

              {clients.length === 0 ? (
                <div className="sv2-empty-state">
                  <div className="sv2-empty-icon">
                    <Building2 className="w-7 h-7" />
                  </div>
                  <h3 className="sv2-empty-title">No Clients in {selectedWork.name}</h3>
                </div>
              ) : (
                <div className="sv2-clients-grid">
                  {clients.map((cli) => (
                    <div key={cli.id} className="sv2-card sv2-card-interactive sv2-client-card">
                      <div className="sv2-client-card-top">
                        <div>
                          <h3 className="text-base font-bold text-foreground m-0">{cli.name}</h3>
                          <p className="text-xs text-muted-foreground mt-1 mb-0">{cli.campaign_count || 0} Campaigns</p>
                        </div>
                        <div className="sv2-work-icon">
                          <Building2 className="w-5 h-5" />
                        </div>
                      </div>
                      <button
                        onClick={() => openClient(cli)}
                        className="sv2-btn sv2-btn-primary w-full"
                      >
                        Client
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW 3: CLIENT CAMPAIGNS */}
          {view === "client_campaigns" && selectedClient && (
            <div>
              <div className="sv2-page-header">
                <div className="sv2-header-left">
                  <button onClick={() => openWork(selectedWork)} className="sv2-back-btn">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="sv2-breadcrumb">
                      {selectedWork?.name} / {selectedClient.name}
                    </p>
                    <h1 className="sv2-page-title">Client Campaigns</h1>
                  </div>
                </div>
                <button
                  onClick={() => setShowCreateCampaign(true)}
                  className="sv2-btn sv2-btn-primary"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Campaign</span>
                </button>
              </div>

              {campaigns.length === 0 ? (
                <div className="sv2-empty-state">
                  <div className="sv2-empty-icon">
                    <Megaphone className="w-7 h-7" />
                  </div>
                  <h3 className="sv2-empty-title">No Campaigns Created Yet</h3>
                </div>
              ) : (
                <div className="sv2-campaigns-grid">
                  {campaigns.map((cmp) => (
                    <div key={cmp.id} className="sv2-card sv2-card-interactive sv2-campaign-card">
                      <div className="sv2-campaign-card-top">
                        <div>
                          <h3 className="sv2-campaign-title">{cmp.name}</h3>
                          <span className="sv2-campaign-type-pill">
                            {cmp.category}
                          </span>
                        </div>
                        <span className="sv2-lock-pill">
                          <Lock className="w-3 h-3" /> File Locked
                        </span>
                      </div>

                      <div className="sv2-campaign-meta">
                        <p className="m-0"><strong>File:</strong> {cmp.file_name} ({cmp.total_records} records)</p>
                        <p className="m-0"><strong>Progress:</strong> {cmp.proceeded_records || 0} proceeded • {cmp.assigned_records || 0} assigned</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => openCampaign(cmp)}
                          className="sv2-btn sv2-btn-success flex-1"
                        >
                          File Allocation
                        </button>
                        <button
                          type="button"
                          onClick={() => openCampaignViewFile(cmp)}
                          className="sv2-btn sv2-btn-primary"
                          title="View new records not present previously in DB"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          <span>View File</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCampaign(cmp)}
                          className="sv2-btn sv2-btn-outline"
                          title="Edit Campaign Settings"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW 4B: CAMPAIGN VIEW FILE (NEW RECORDS NOT PRESENT PREVIOUSLY IN DB BY LOAN NUMBER) */}
          {view === "campaign_view_file" && selectedCampaign && viewFileData && (
            <div className="space-y-5">
              <div className="sv2-page-header">
                <div className="sv2-header-left">
                  <button onClick={() => openClient(selectedClient)} className="sv2-back-btn">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="sv2-breadcrumb">
                      {selectedWork?.name} / {selectedClient?.name} / {selectedCampaign.name}
                    </p>
                    <h1 className="sv2-page-title">View File — Records &amp; Duplicates</h1>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="sv2-lock-pill">
                    <Lock className="w-3.5 h-3.5" />
                    <span>{selectedCampaign.file_name} (Locked • Read-Only)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCampaign(selectedCampaign)}
                    className="sv2-btn sv2-btn-success"
                  >
                    File Allocation
                  </button>
                </div>
              </div>

              <div className="sv2-card sv2-section-card">
                <div className="sv2-assign-counters !mt-0">
                  <label className="sv2-pill-channel" style={{ gap: "8px" }}>
                    Check Column:
                    <select
                      value={dupCheckColumn}
                      onChange={handleDupColumnChange}
                      style={{ background: "transparent", border: "none", color: "inherit", font: "inherit", cursor: "pointer" }}
                    >
                      <option value="">
                        Auto{viewFileData.autoDetectedColumn ? ` (${viewFileData.autoDetectedColumn})` : ""}
                      </option>
                      {(selectedCampaign.file_columns || []).map((col) => (
                        <option key={col} value={col}>{col}</option>
                      ))}
                    </select>
                  </label>
                  <span className="sv2-pill-channel">
                    Match Column: {viewFileData.matchColumn || "None"}
                  </span>
                  <span className="sv2-pill-channel">
                    Total File Records: {viewFileData.totalRecords}
                  </span>
                  <span className="sv2-pill-danger">
                    Duplicates in DB: {viewFileData.duplicateCount}
                  </span>
                  <span className="sv2-pill-completed">
                    New Records: {viewFileData.newRecordsCount}
                  </span>
                </div>

                {(viewFileData.records || []).length === 0 ? (
                  <div className="sv2-empty-state">
                    <h3 className="sv2-empty-title">No Records</h3>
                    <p className="sv2-empty-desc">
                      This campaign file contains no records.
                    </p>
                  </div>
                ) : (
                  <div className="sv2-table-wrap">
                    <table className="text-left whitespace-nowrap">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Match Status</th>
                          {(selectedCampaign.file_columns || []).map((col) => (
                            <th key={col}>{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(viewFileData.records || []).map((rec) => (
                          <tr
                            key={rec.id}
                            className={rec.is_duplicate ? "sv2-row-duplicate" : ""}
                            onClick={rec.is_duplicate ? () => setDuplicateDetail({ current: rec, previous: rec.previous_match, columns: selectedCampaign.file_columns }) : undefined}
                            style={rec.is_duplicate ? { cursor: "pointer" } : undefined}
                            title={rec.is_duplicate ? "Click to view previous record details" : undefined}
                          >
                            <td className="font-mono text-muted-foreground">{rec.row_index}</td>
                            <td>
                              {rec.is_duplicate ? (
                                <span className="sv2-pill-danger">DUPLICATE</span>
                              ) : (
                                <span className="sv2-pill-completed">NEW</span>
                              )}
                            </td>
                            {(selectedCampaign.file_columns || []).map((col) => (
                              <td key={col} className="text-foreground">
                                {String(rec.row_data?.[col] ?? "")}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW 4: CAMPAIGN AGENTS + IMMUTABLE RECORDS + COLUMN TICK MARKS */}
          {view === "campaign_assign" && selectedCampaign && (
            <div className="space-y-5">
              <div className="sv2-page-header">
                <div className="sv2-header-left">
                  <button onClick={() => openClient(selectedClient)} className="sv2-back-btn">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="sv2-breadcrumb">
                      {selectedWork?.name} / {selectedClient?.name} / {selectedCampaign.name}
                    </p>
                    <h1 className="sv2-page-title">Assign Campaign Records &amp; Columns</h1>
                  </div>
                </div>

                <div className="sv2-lock-pill">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{selectedCampaign.file_name} (Locked • Read-Only)</span>
                </div>
              </div>

              {/* Agent Selector */}
              <div className="sv2-card sv2-section-card">
                <h3 className="sv2-section-title">1. Select an Agent</h3>
                {agents.length === 0 ? (
                  <div className="sv2-agent-empty">
                    <span className="text-xs text-muted-foreground">No agents created yet.</span>
                    <button
                      type="button"
                      onClick={() => setShowCreateAgent(true)}
                      className="sv2-btn sv2-btn-primary"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Create Telecaller Agent</span>
                    </button>
                  </div>
                ) : (
                  <div className="sv2-agent-grid">
                    {agents.map((ag) => {
                      const active = selectedAgentId === ag.id;
                      const isAssigned = campaignAssignments.some((a) => a.agent_id === ag.id);
                      return (
                        <button
                          key={ag.id}
                          onClick={() => handleSelectAgentForCampaign(ag.id)}
                          className={`sv2-agent-chip ${active ? "sv2-agent-chip-active" : ""}`}
                        >
                          <div className="sv2-agent-chip-top">
                            <span className="sv2-agent-name">{ag.name}</span>
                            {isAssigned && (
                              <span className="sv2-assigned-badge">
                                Assigned
                              </span>
                            )}
                          </div>
                          <div className={`sv2-agent-meta ${active ? "sv2-agent-meta-active" : ""}`}>
                            {ag.agent_code || ag.email} • {ag.role === "FIELD_AGENT" || ag.channel === "FIELD" ? "Field Agent" : "Telecaller"}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Records & Column Tick-Marks */}
              {selectedAgentId && (
                <div className="sv2-card sv2-section-card">
                  <div className="sv2-assign-toolbar">
                    <div>
                      <h3 className="sv2-section-title">
                        2. Tick Columns (Shown to Telecaller) &amp; Select Records
                      </h3>
                      <div className="sv2-assign-counters">
                        <span className="sv2-pill-completed">
                          Columns: {selectedColumns.length}/{(selectedCampaign.file_columns || []).length}
                        </span>
                        <span className="sv2-pill-channel">
                          Records: {selectedRecordIds.length}/{campaignRecords.length}
                        </span>
                      </div>
                    </div>

                    <div className="sv2-assign-actions">
                      <button
                        type="button"
                        onClick={() => {
                          const allCols = selectedCampaign.file_columns || [];
                          setSelectedColumns(selectedColumns.length === allCols.length ? [] : allCols);
                        }}
                        className="sv2-btn sv2-btn-outline"
                      >
                        {selectedColumns.length === (selectedCampaign.file_columns || []).length ? "Unselect All Columns" : "Select All Columns"}
                      </button>

                      <button
                        type="button"
                        onClick={toggleSelectAllRecords}
                        className="sv2-btn sv2-btn-outline"
                      >
                        {allRecordsSelected ? <CheckSquare className="w-4 h-4 text-blue-400" /> : <Square className="w-4 h-4" />}
                        <span>{allRecordsSelected ? "Unselect All Records" : "Select All Records"}</span>
                      </button>

                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleAssignRecords}
                        className="sv2-btn sv2-btn-success"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{loading ? "Assigning..." : "Assign to Agent"}</span>
                      </button>
                    </div>
                  </div>

                  <div className="sv2-table-wrap">
                    <table className="text-left whitespace-nowrap">
                      <thead className="bg-muted text-foreground">
                        <tr>
                          <th className="p-3 border-b border-border">
                            <input
                              type="checkbox"
                              checked={allRecordsSelected}
                              onChange={toggleSelectAllRecords}
                              title="Select All Records"
                              className="cursor-pointer"
                            />
                          </th>
                          <th className="p-3 border-b border-border">#</th>
                          <th className="p-3 border-b border-border">Status</th>
                          {(selectedCampaign.file_columns || []).map((col) => {
                            const colTicked = selectedColumns.includes(col);
                            return (
                              <th key={col} className="p-3 border-b border-border">
                                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={colTicked}
                                    onChange={() => toggleColumn(col)}
                                    className="cursor-pointer accent-emerald-500"
                                  />
                                  <span className={colTicked ? "text-emerald-400 font-bold" : "text-muted-foreground line-through"}>
                                    {col}
                                  </span>
                                </label>
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {campaignRecords.map((rec) => {
                          const isChecked = selectedRecordIds.includes(rec.id);
                          return (
                            <tr key={rec.id} className={`border-b border-border/60 ${isChecked ? "bg-blue-500/10" : "hover:bg-muted/40"}`}>
                              <td className="p-3">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleRecord(rec.id)}
                                  className="cursor-pointer"
                                />
                              </td>
                              <td className="p-3 font-mono text-muted-foreground">{rec.row_index}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  rec.status === "PROCEEDED"
                                    ? "bg-emerald-500/15 text-emerald-400"
                                    : rec.status === "ASSIGNED"
                                    ? "bg-blue-500/15 text-blue-400"
                                    : "bg-muted text-muted-foreground"
                                }`}>
                                  {rec.status}
                                </span>
                              </td>
                              {(selectedCampaign.file_columns || []).map((col) => (
                                <td key={col} className="p-3 text-foreground">
                                  {String(rec.row_data?.[col] ?? "")}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEW 5: AGENT LIST (WITH COMPLETE BUTTON) */}
          {view === "agent_list" && (
            <div>
              <div className="sv2-page-header">
                <div className="sv2-header-left">
                  <button onClick={() => goToWorks(false)} className="sv2-back-btn">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="sv2-breadcrumb">Directory</p>
                    <h1 className="sv2-page-title">Agent List</h1>
                  </div>
                </div>
                <button
                  onClick={() => setShowCreateAgent(true)}
                  className="sv2-btn sv2-btn-primary"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Agent</span>
                </button>
              </div>

              <div className="sv2-table-wrap">
                <table className="text-left whitespace-nowrap">
                  <thead>
                    <tr>
                      <th>Agent ID</th>
                      <th>Agent Name</th>
                      <th>Email</th>
                      <th>Mobile Number</th>
                      <th>Role</th>
                      <th>Profile Status</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agents.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="sv2-table-empty">
                          No agents found. Click &quot;Create Agent&quot; to add one.
                        </td>
                      </tr>
                    ) : (
                      agents.map((ag) => (
                        <tr key={ag.id}>
                          <td className="font-mono font-bold text-blue-400">{ag.agent_code || ag.id}</td>
                          <td className="font-bold text-foreground">{ag.name}</td>
                          <td className="text-muted-foreground">{ag.email}</td>
                          <td className="font-mono text-foreground">{ag.mobile}</td>
                          <td>
                            <span className="sv2-pill-channel">
                              {ag.role === "FIELD_AGENT" || ag.channel === "FIELD" ? "Field Agent" : "Telecaller"}
                            </span>
                          </td>
                          <td>
                            {ag.profile_completed ? (
                              <span className="sv2-pill-completed">
                                <CheckCircle2 className="w-3 h-3" /> Completed
                              </span>
                            ) : (
                              <span className="sv2-pill-incomplete">
                                <Clock className="w-3 h-3" /> Incomplete
                              </span>
                            )}
                          </td>
                          <td className="text-right">
                            <button
                              onClick={() => setCompletingAgent(ag)}
                              className={`sv2-btn ${
                                ag.profile_completed ? "sv2-btn-outline" : "sv2-btn-success"
                              }`}
                            >
                              {ag.profile_completed ? "Edit Details" : "Complete"}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      {showCreateAgent && (
        <CreateAgentModal onClose={() => setShowCreateAgent(false)} onSubmit={handleCreateAgent} loading={loading} />
      )}
      {completingAgent && (
        <CompleteAgentModal agent={completingAgent} onClose={() => setCompletingAgent(null)} onSubmit={handleCompleteAgent} loading={loading} />
      )}
      {showAddWork && (
        <SimpleNameModal
          title="Add New Work"
          buttonLabel="Add Work"
          onClose={() => setShowAddWork(false)}
          onSubmit={handleCreateWork}
          loading={loading}
        />
      )}
      {showAddClient && (
        <SimpleNameModal
          title={`Add Client to ${selectedWork?.name || "Work"}`}
          buttonLabel="Add Client"
          onClose={() => setShowAddClient(false)}
          onSubmit={handleCreateClient}
          loading={loading}
        />
      )}
      {showCreateCampaign && (
        <CreateCampaignV2Modal
          client={selectedClient}
          onClose={() => setShowCreateCampaign(false)}
          onSubmit={handleCreateCampaign}
          onAddCallerId={handleAddCallerId}
          loading={loading}
        />
      )}
      {editingCampaign && (
        <CreateCampaignV2Modal
          client={selectedClient}
          editingCampaign={editingCampaign}
          onClose={() => setEditingCampaign(null)}
          onSubmit={handleUpdateCampaign}
          onAddCallerId={handleAddCallerId}
          loading={loading}
        />
      )}
      {duplicateDetail && (
        <DuplicateRecordModal
          detail={duplicateDetail}
          matchColumn={viewFileData?.matchColumn}
          onClose={() => setDuplicateDetail(null)}
        />
      )}

      {/* Bottom-Right Headset & Presence Dialer Widget */}
      <AgentPresenceDialerWidget
        presenceStatus={presenceStatus}
        setPresenceStatus={updatePresenceStatus}
        activeBreakType={activeBreakType}
        setActiveBreakType={setActiveBreakType}
        breakSeconds={breakSeconds}
        setBreakSeconds={setBreakSeconds}
        isHeadsetConnected={isHeadsetConnected}
        setIsHeadsetConnected={setIsHeadsetConnected}
        user={user}
        isOpen={isDialerWidgetOpen}
        setIsOpen={setIsDialerWidgetOpen}
        onPresenceChange={updatePresenceStatus}
      />
    </div>
  );
}
