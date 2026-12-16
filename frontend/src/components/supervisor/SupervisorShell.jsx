import React, { useState, useEffect, useCallback } from "react";
import api from "../../services/api";
import ThemeToggle from "../ThemeToggle";
import AgentPresenceDialerWidget from "../common/AgentPresenceDialerWidget";
import { verifyHeadsetHardware } from "../../services/headsetDetector";
import "./Supervisor.css";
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
  FileSpreadsheet,
  Search,
  X
} from "lucide-react";
import {
  CreateAgentModal,
  CompleteAgentModal,
  SimpleNameModal,
  CreateCampaignModal,
  DuplicateRecordModal
} from "./SupervisorModals";

export default function SupervisorShell({ user, onLogout, onBackToHome, theme = "dark", toggleTheme }) {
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
  const [viewFileFilter, setViewFileFilter] = useState("all");
  const [viewFileSearch, setViewFileSearch] = useState("");
  const [assignSearch, setAssignSearch] = useState("");
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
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
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!createdAgentCreds) return;
    const timer = setTimeout(() => setCreatedAgentCreds(null), 5000);
    return () => clearTimeout(timer);
  }, [createdAgentCreds]);

  const loadWorks = useCallback(async () => {
    try {
      const res = await api.get("/supervisor/works");
      setWorks(res?.data?.works || []);
      setHistoryWorks(res?.data?.historyWorks || []);
    } catch (err) {
      notify(err.message || "Failed to load works", "error");
    }
  }, []);

  const loadAgents = useCallback(async () => {
    try {
      const res = await api.get("/supervisor/agents");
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
      const res = await api.get(`/supervisor/works/${workId}/clients`);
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
      const res = await api.get(`/supervisor/clients/${clientId}/campaigns`);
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
        api.get(`/supervisor/campaigns/${campaignId}`),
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
      setAssignSearch("");
      setRangeFrom("");
      setRangeTo("");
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

  const openCampaignViewFile = useCallback(async (campaignOrId, workIdOverride = null, clientIdOverride = null, skipPush = false) => {
    const campaignId = typeof campaignOrId === "string" ? campaignOrId : campaignOrId.id;
    try {
      setLoading(true);
      const res = await api.get(`/supervisor/campaigns/${campaignId}/view-file`);
      const payload = res?.data;
      const cmp = payload?.campaign || (typeof campaignOrId === "object" ? campaignOrId : { id: campaignId, name: "Campaign" });
      setSelectedCampaign(cmp);
      setViewFileData(payload);
      setViewFileFilter("all");
      setViewFileSearch("");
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
  }, [pushRoute, selectedClient, selectedWork]);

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
    setRangeFrom("");
    setRangeTo("");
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

  const handleSelectRange = () => {
    const start = parseInt(rangeFrom, 10);
    const end = parseInt(rangeTo, 10);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 1 || end < 1) {
      return notify("Enter valid record numbers (e.g. 1 to 14).", "error");
    }
    const min = Math.min(start, end);
    const max = Math.max(start, end);
    const matchedIds = campaignRecords
      .filter((r) => Number(r.row_index) >= min && Number(r.row_index) <= max)
      .map((r) => r.id);
    if (matchedIds.length === 0) {
      return notify(`No records found between ${min} and ${max}.`, "error");
    }
    setSelectedRecordIds(matchedIds);
    notify(`Selected ${matchedIds.length} records (${min} to ${max}).`);
  };

  const handleAssignRecords = async () => {
    if (!selectedAgentId) return notify("Please select an agent first.", "error");
    if (selectedColumns.length === 0) return notify("Tick at least one column to show to telecaller.", "error");
    if (selectedRecordIds.length === 0) return notify("Select at least one record (or Select All).", "error");

    try {
      setLoading(true);
      const res = await api.post(`/supervisor/campaigns/${selectedCampaign.id}/assign`, {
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
      await api.post("/supervisor/works", payload);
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
      await api.post(`/supervisor/works/${selectedWork.id}/clients`, payload);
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
      const res = await api.patch(`/supervisor/clients/${clientId}/caller-ids`, { addNumber: number });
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
      const res = await api.postForm(`/supervisor/clients/${selectedClient.id}/campaigns`, formData);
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
      const res = await api.patch(`/supervisor/campaigns/${payload.id}`, payload);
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
      const res = await api.post("/supervisor/agents", payload);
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
      await api.patch(`/supervisor/agents/${agentId}/complete`, payload);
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
    <div className={`ssup-root theme-${theme}`} data-theme={theme}>
      {/* ── TOP NAVBAR ── */}
      <header className="ssup-navbar">
        <div className="ssup-brand" onClick={() => goToWorks(false)}>
          <img src="/Logo_Name_PayMagic.png" alt="PayMagic" className="h-7 object-contain" />
          <span className="ssup-brand-badge">
            Supervisor Panel
          </span>
        </div>

        {/* Right Side: Create Agent & Agent List buttons */}
        <div className="ssup-nav-actions">
          <button
            type="button"
            onClick={() => setShowCreateAgent(true)}
            className="ssup-btn ssup-btn-primary"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Create Agent</span>
          </button>

          <button
            type="button"
            onClick={() => goToAgentList(false)}
            className={`ssup-btn ${
              view === "agent_list" ? "ssup-btn-success" : "ssup-btn-outline"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Agent List ({agents.length})</span>
          </button>

          <button
            type="button"
            onClick={() => togglePresenceOnline(!presenceOnline)}
            className={`ssup-presence-btn ${presenceOnline ? "ssup-presence-online" : "ssup-presence-offline"}`}
            title="Headset-verified Online / Offline status"
          >
            <span className="ssup-presence-dot" />
            <span>{presenceStatus}</span>
          </button>

          <ThemeToggle theme={theme} toggleTheme={toggleTheme} />

          {onLogout && (
            <button onClick={onLogout} title="Logout" className="ssup-btn ssup-btn-danger-outline">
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
      <div className="ssup-layout">
        {/* Left Sidebar: History (Only works where ALL records are proceeded) */}
        <aside className="ssup-sidebar">
          <div className="ssup-sidebar-header">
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
                  className="ssup-history-card space-y-1"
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
        <main className="ssup-main space-y-6">
          {createdAgentCreds && (
            <div className="ssup-cred-banner">
              <div className="ssup-cred-info">
                <div className="ssup-cred-title">
                  {createdAgentCreds.role} Created: {createdAgentCreds.name} ({createdAgentCreds.email})
                </div>
                <div className="ssup-cred-sub">
                  Agent ID &amp; Temporary Password: <span className="ssup-cred-code">{createdAgentCreds.agentCode}</span>
                </div>
              </div>
              <button type="button" onClick={() => setCreatedAgentCreds(null)} className="ssup-btn ssup-btn-outline">
                Dismiss
              </button>
            </div>
          )}
          {/* VIEW 1: WORKS DASHBOARD */}
          {view === "works" && (
            <div>
              <div className="ssup-page-header">
                <div>
                  <h1 className="ssup-page-title">Works &amp; Monthly Batches</h1>
                </div>
                <button
                  onClick={() => setShowAddWork(true)}
                  className="ssup-btn ssup-btn-primary"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Work</span>
                </button>
              </div>

              {works.length === 0 ? (
                <div className="ssup-empty-state">
                  <div className="ssup-empty-icon">
                    <FolderKanban className="w-7 h-7" />
                  </div>
                  <h3 className="ssup-empty-title">No Works Added Yet</h3>
                  <p className="ssup-empty-desc">
                    Click &quot;Add New Work&quot; (e.g., November 2026, December 2026) to get started.
                  </p>
                </div>
              ) : (
                <div className="ssup-works-grid">
                  {works.map((w) => (
                    <div
                      key={w.id}
                      onClick={() => openWork(w)}
                      className="ssup-card ssup-card-interactive ssup-work-card"
                    >
                      <div className="ssup-work-card-top">
                        <div className="ssup-work-icon">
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
                      <div className="ssup-work-meta">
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
              <div className="ssup-page-header">
                <div className="ssup-header-left">
                  <button onClick={() => goToWorks(false)} className="ssup-back-btn">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="ssup-breadcrumb">Work</p>
                    <h1 className="ssup-page-title">{selectedWork.name} — Clients</h1>
                  </div>
                </div>
                <button
                  onClick={() => setShowAddClient(true)}
                  className="ssup-btn ssup-btn-primary"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Client</span>
                </button>
              </div>

              {clients.length === 0 ? (
                <div className="ssup-empty-state">
                  <div className="ssup-empty-icon">
                    <Building2 className="w-7 h-7" />
                  </div>
                  <h3 className="ssup-empty-title">No Clients in {selectedWork.name}</h3>
                </div>
              ) : (
                <div className="ssup-clients-grid">
                  {clients.map((cli) => (
                    <div key={cli.id} className="ssup-card ssup-card-interactive ssup-client-card">
                      <div className="ssup-client-card-top">
                        <div>
                          <h3 className="text-base font-bold text-foreground m-0">{cli.name}</h3>
                          <p className="text-xs text-muted-foreground mt-1 mb-0">{cli.campaign_count || 0} Campaigns</p>
                        </div>
                        <div className="ssup-work-icon">
                          <Building2 className="w-5 h-5" />
                        </div>
                      </div>
                      <button
                        onClick={() => openClient(cli)}
                        className="ssup-btn ssup-btn-primary w-full"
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
              <div className="ssup-page-header">
                <div className="ssup-header-left">
                  <button onClick={() => openWork(selectedWork)} className="ssup-back-btn">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="ssup-breadcrumb">
                      {selectedWork && (
                        <button type="button" onClick={() => openWork(selectedWork)} className="ssup-breadcrumb-link">
                          {selectedWork.name}
                        </button>
                      )}
                      <span>/</span>
                      <span>{selectedClient.name}</span>
                    </p>
                    <h1 className="ssup-page-title">Client Campaigns</h1>
                  </div>
                </div>
                <button
                  onClick={() => setShowCreateCampaign(true)}
                  className="ssup-btn ssup-btn-primary"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Campaign</span>
                </button>
              </div>

              {campaigns.length === 0 ? (
                <div className="ssup-empty-state">
                  <div className="ssup-empty-icon">
                    <Megaphone className="w-7 h-7" />
                  </div>
                  <h3 className="ssup-empty-title">No Campaigns Created Yet</h3>
                </div>
              ) : (
                <div className="ssup-campaigns-grid">
                  {campaigns.map((cmp) => (
                    <div key={cmp.id} className="ssup-card ssup-card-interactive ssup-campaign-card">
                      <div className="ssup-campaign-card-top">
                        <div>
                          <h3 className="ssup-campaign-title">{cmp.name}</h3>
                          <span className="ssup-campaign-type-pill">
                            {cmp.category}
                          </span>
                        </div>
                        <span className="ssup-lock-pill">
                          <Lock className="w-3 h-3" /> File Locked
                        </span>
                      </div>

                      <div className="ssup-campaign-meta">
                        <p className="m-0"><strong>File:</strong> {cmp.file_name} ({cmp.total_records} records)</p>
                        <p className="m-0"><strong>Progress:</strong> {cmp.proceeded_records || 0} proceeded • {cmp.assigned_records || 0} assigned</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => openCampaign(cmp)}
                          className="ssup-btn ssup-btn-success flex-1"
                        >
                          File Allocation
                        </button>
                        <button
                          type="button"
                          onClick={() => openCampaignViewFile(cmp)}
                          className="ssup-btn ssup-btn-primary"
                          title="View new records not present previously in DB"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          <span>View File</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCampaign(cmp)}
                          className="ssup-btn ssup-btn-outline"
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
              <div className="ssup-page-header">
                <div className="ssup-header-left">
                  <button onClick={() => openClient(selectedClient)} className="ssup-back-btn">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="ssup-breadcrumb">
                      {selectedWork && (
                        <>
                          <button type="button" onClick={() => openWork(selectedWork)} className="ssup-breadcrumb-link">
                            {selectedWork.name}
                          </button>
                          <span>/</span>
                        </>
                      )}
                      {selectedClient && (
                        <>
                          <button type="button" onClick={() => openClient(selectedClient)} className="ssup-breadcrumb-link">
                            {selectedClient.name}
                          </button>
                          <span>/</span>
                        </>
                      )}
                      <span>{selectedCampaign.name}</span>
                    </p>
                    <h1 className="ssup-page-title">View File — Records &amp; Duplicates</h1>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openCampaign(selectedCampaign)}
                    className="ssup-btn ssup-btn-success"
                  >
                    File Allocation
                  </button>
                </div>
              </div>

              <div className="ssup-card ssup-section-card">
                <div className="ssup-assign-counters !mt-0">
                  <span className="ssup-pill-channel">
                    Loan Column: {viewFileData.matchColumn || "Not Configured"}
                  </span>
                  <div className="ssup-viewfile-filters">
                    <button
                      type="button"
                      className={`ssup-filter-btn${viewFileFilter === "all" ? " ssup-filter-btn-active" : ""}`}
                      onClick={() => setViewFileFilter("all")}
                    >
                      Total File Records: {viewFileData.totalRecords}
                    </button>
                    <button
                      type="button"
                      className={`ssup-filter-btn ssup-filter-btn-danger${viewFileFilter === "duplicate" ? " ssup-filter-btn-active" : ""}`}
                      onClick={() => setViewFileFilter("duplicate")}
                    >
                      Duplicates in DB: {viewFileData.duplicateCount}
                    </button>
                    <button
                      type="button"
                      className={`ssup-filter-btn ssup-filter-btn-success${viewFileFilter === "new" ? " ssup-filter-btn-active" : ""}`}
                      onClick={() => setViewFileFilter("new")}
                    >
                      New Records: {viewFileData.newRecordsCount}
                    </button>
                  </div>
                </div>

                <div className="mt-3 mb-3">
                  <div className="ssup-search-bar">
                    <Search className="ssup-search-icon" />
                    <input
                      type="text"
                      value={viewFileSearch}
                      onChange={(e) => setViewFileSearch(e.target.value)}
                      placeholder="Search by name, loan number, mobile, etc..."
                      className="ssup-search-input"
                    />
                    {viewFileSearch && (
                      <button
                        type="button"
                        onClick={() => setViewFileSearch("")}
                        className="ssup-search-clear"
                        title="Clear search"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {(() => {
                  const q = viewFileSearch.trim().toLowerCase();
                  const filteredRecords = (viewFileData.records || []).filter((rec) => {
                    const matchesTab =
                      viewFileFilter === "all" ? true : viewFileFilter === "duplicate" ? rec.is_duplicate : !rec.is_duplicate;
                    if (!matchesTab) return false;
                    if (!q) return true;
                    if (String(rec.row_index ?? "").toLowerCase().includes(q)) return true;
                    return Object.values(rec.row_data || {}).some((val) =>
                      String(val ?? "").toLowerCase().includes(q)
                    );
                  });
                  return filteredRecords.length === 0 ? (
                    <div className="ssup-empty-state">
                      <h3 className="ssup-empty-title">No Records</h3>
                      <p className="ssup-empty-desc">
                        {viewFileFilter === "all"
                          ? "This campaign file contains no records."
                          : viewFileFilter === "duplicate"
                            ? "No duplicate records found for the selected loan column."
                            : "No new records — every record already exists in the database."}
                      </p>
                    </div>
                  ) : (
                  <div className="ssup-table-wrap">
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
                        {filteredRecords.map((rec) => (
                          <tr
                            key={rec.id}
                            className={rec.is_duplicate ? "ssup-row-duplicate" : ""}
                            onClick={rec.is_duplicate ? () => setDuplicateDetail({ current: rec, previous: rec.previous_match, columns: selectedCampaign.file_columns }) : undefined}
                            style={rec.is_duplicate ? { cursor: "pointer" } : undefined}
                            title={rec.is_duplicate ? "Click to view previous record details" : undefined}
                          >
                            <td className="font-mono text-muted-foreground">{rec.row_index}</td>
                            <td>
                              {rec.is_duplicate ? (
                                <span className="ssup-pill-danger">DUPLICATE</span>
                              ) : (
                                <span className="ssup-pill-completed">NEW</span>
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
                  );
                })()}
              </div>
            </div>
          )}

          {/* VIEW 4: CAMPAIGN AGENTS + IMMUTABLE RECORDS + COLUMN TICK MARKS */}
          {view === "campaign_assign" && selectedCampaign && (
            <div className="space-y-5">
              <div className="ssup-page-header">
                <div className="ssup-header-left">
                  <button onClick={() => openClient(selectedClient)} className="ssup-back-btn">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="ssup-breadcrumb">
                      {selectedWork && (
                        <>
                          <button type="button" onClick={() => openWork(selectedWork)} className="ssup-breadcrumb-link">
                            {selectedWork.name}
                          </button>
                          <span>/</span>
                        </>
                      )}
                      {selectedClient && (
                        <>
                          <button type="button" onClick={() => openClient(selectedClient)} className="ssup-breadcrumb-link">
                            {selectedClient.name}
                          </button>
                          <span>/</span>
                        </>
                      )}
                      <span>{selectedCampaign.name}</span>
                    </p>
                    <h1 className="ssup-page-title">Assign Campaign Records &amp; Columns</h1>
                  </div>
                </div>
              </div>

              {/* Agent Selector */}
              <div className="ssup-card ssup-section-card">
                <h3 className="ssup-section-title">1. Select an Agent</h3>
                {agents.length === 0 ? (
                  <div className="ssup-agent-empty">
                    <span className="text-xs text-muted-foreground">No agents created yet.</span>
                    <button
                      type="button"
                      onClick={() => setShowCreateAgent(true)}
                      className="ssup-btn ssup-btn-primary"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Create Telecaller Agent</span>
                    </button>
                  </div>
                ) : (
                  <div className="ssup-agent-grid">
                    {agents.map((ag) => {
                      const active = selectedAgentId === ag.id;
                      const isAssigned = campaignAssignments.some((a) => a.agent_id === ag.id);
                      return (
                        <button
                          key={ag.id}
                          onClick={() => handleSelectAgentForCampaign(ag.id)}
                          className={`ssup-agent-chip ${active ? "ssup-agent-chip-active" : ""}`}
                        >
                          <div className="ssup-agent-chip-top">
                            <span className="ssup-agent-name">{ag.name}</span>
                            {isAssigned && (
                              <span className="ssup-assigned-badge">
                                Assigned
                              </span>
                            )}
                          </div>
                          <div className={`ssup-agent-meta ${active ? "ssup-agent-meta-active" : ""}`}>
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
                <div className="ssup-card ssup-section-card">
                  <div className="ssup-assign-toolbar">
                    <div>
                      <h3 className="ssup-section-title">
                        2. Tick Columns (Shown to Telecaller) &amp; Select Records
                      </h3>
                      <div className="ssup-assign-counters">
                        <span className="ssup-pill-completed">
                          Columns: {selectedColumns.length}/{(selectedCampaign.file_columns || []).length}
                        </span>
                        <span className="ssup-pill-channel">
                          Records: {selectedRecordIds.length}/{campaignRecords.length}
                        </span>
                      </div>
                    </div>

                    <div className="ssup-assign-actions">
                      <button
                        type="button"
                        onClick={() => {
                          const allCols = selectedCampaign.file_columns || [];
                          setSelectedColumns(selectedColumns.length === allCols.length ? [] : allCols);
                        }}
                        className="ssup-btn ssup-btn-outline"
                      >
                        {selectedColumns.length === (selectedCampaign.file_columns || []).length ? "Unselect All Columns" : "Select All Columns"}
                      </button>

                      <button
                        type="button"
                        onClick={toggleSelectAllRecords}
                        className="ssup-btn ssup-btn-outline"
                      >
                        {allRecordsSelected ? <CheckSquare className="w-4 h-4 text-blue-400" /> : <Square className="w-4 h-4" />}
                        <span>{allRecordsSelected ? "Unselect All Records" : "Select All Records"}</span>
                      </button>

                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleAssignRecords}
                        className="ssup-btn ssup-btn-success"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{loading ? "Assigning..." : "Assign to Agent"}</span>
                      </button>
                    </div>
                  </div>

                  <div className="ssup-filter-row">
                    <div className="ssup-search-bar">
                      <Search className="ssup-search-icon" />
                      <input
                        type="text"
                        value={assignSearch}
                        onChange={(e) => setAssignSearch(e.target.value)}
                        placeholder="Search by name, loan number, mobile, etc..."
                        className="ssup-search-input"
                      />
                      {assignSearch && (
                        <button
                          type="button"
                          onClick={() => setAssignSearch("")}
                          className="ssup-search-clear"
                          title="Clear search"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="ssup-range-box">
                      <span className="ssup-range-title">Select Records by Range</span>
                      <div className="ssup-range-fields">
                        <div className="ssup-range-col">
                          <label className="ssup-range-label">From</label>
                          <input
                            type="number"
                            min={1}
                            max={campaignRecords.length || undefined}
                            value={rangeFrom}
                            onChange={(e) => setRangeFrom(e.target.value)}
                            placeholder="1"
                            className="ssup-range-input"
                          />
                        </div>
                        <span className="ssup-range-sep">to</span>
                        <div className="ssup-range-col">
                          <label className="ssup-range-label">To</label>
                          <input
                            type="number"
                            min={1}
                            max={campaignRecords.length || undefined}
                            value={rangeTo}
                            onChange={(e) => setRangeTo(e.target.value)}
                            placeholder={String(campaignRecords.length || 14)}
                            className="ssup-range-input"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleSelectRange}
                          className="ssup-btn ssup-btn-outline"
                        >
                          Select Range
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="ssup-table-wrap">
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
                          <th className="p-3 border-b border-border">Duplicate</th>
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
                        {campaignRecords
                          .filter((rec) => {
                            const q = assignSearch.trim().toLowerCase();
                            if (!q) return true;
                            if (String(rec.row_index ?? "").toLowerCase().includes(q)) return true;
                            if (String(rec.status ?? "").toLowerCase().includes(q)) return true;
                            return Object.values(rec.row_data || {}).some((val) =>
                              String(val ?? "").toLowerCase().includes(q)
                            );
                          })
                          .map((rec) => {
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
                                {rec.is_duplicate ? (
                                  <span
                                    className="ssup-pill-danger"
                                    title={rec.previous_match?.campaign_name ? `Duplicate from ${rec.previous_match.campaign_name}` : "Duplicate record"}
                                  >
                                    DUPLICATE
                                  </span>
                                ) : (
                                  <span className="ssup-pill-completed">NOT DUPLICATE</span>
                                )}
                              </td>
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
              <div className="ssup-page-header">
                <div className="ssup-header-left">
                  <button onClick={() => goToWorks(false)} className="ssup-back-btn">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="ssup-breadcrumb">Directory</p>
                    <h1 className="ssup-page-title">Agent List</h1>
                  </div>
                </div>
                <button
                  onClick={() => setShowCreateAgent(true)}
                  className="ssup-btn ssup-btn-primary"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Agent</span>
                </button>
              </div>

              <div className="ssup-table-wrap">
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
                        <td colSpan={7} className="ssup-table-empty">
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
                            <span className="ssup-pill-channel">
                              {ag.role === "FIELD_AGENT" || ag.channel === "FIELD" ? "Field Agent" : "Telecaller"}
                            </span>
                          </td>
                          <td>
                            {ag.profile_completed ? (
                              <span className="ssup-pill-completed">
                                <CheckCircle2 className="w-3 h-3" /> Completed
                              </span>
                            ) : (
                              <span className="ssup-pill-incomplete">
                                <Clock className="w-3 h-3" /> Incomplete
                              </span>
                            )}
                          </td>
                          <td className="text-right">
                            <button
                              onClick={() => setCompletingAgent(ag)}
                              className={`ssup-btn ${
                                ag.profile_completed ? "ssup-btn-outline" : "ssup-btn-success"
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
        <CreateCampaignModal
          client={selectedClient}
          onClose={() => setShowCreateCampaign(false)}
          onSubmit={handleCreateCampaign}
          onAddCallerId={handleAddCallerId}
          loading={loading}
        />
      )}
      {editingCampaign && (
        <CreateCampaignModal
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
