import React, { useState, useEffect, useCallback } from "react";
import api from "../../services/api";
import ThemeToggle from "../ThemeToggle";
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
  Home,
  CheckSquare,
  Square,
  Send
} from "lucide-react";
import {
  CreateAgentModal,
  CompleteAgentModal,
  SimpleNameModal,
  CreateCampaignV2Modal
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
  const [agents, setAgents] = useState([]);

  // Agent assignment state inside campaign_assign
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [selectedColumns, setSelectedColumns] = useState([]);
  const [selectedRecordIds, setSelectedRecordIds] = useState([]);

  // Modals & status
  const [showCreateAgent, setShowCreateAgent] = useState(false);
  const [completingAgent, setCompletingAgent] = useState(null);
  const [showAddWork, setShowAddWork] = useState(false);
  const [showAddClient, setShowAddClient] = useState(false);
  const [showCreateCampaign, setShowCreateCampaign] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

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

  // Sync URL on initial load & browser Back/Forward
  const syncFromUrl = useCallback(async () => {
    if (typeof window === "undefined") return;
    const p = window.location.pathname;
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
  }, [goToAgentList, goToWorks, openCampaign, openClient, openWork]);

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

  const handleCreateAgent = async (payload) => {
    try {
      setLoading(true);
      await api.post("/v2/supervisor/agents", payload);
      setShowCreateAgent(false);
      notify("Agent created! Complete full details in Agent List.");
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

          <ThemeToggle theme={theme} toggleTheme={toggleTheme} />

          {onBackToHome && (
            <button onClick={onBackToHome} title="Website" className="sv2-btn sv2-btn-outline !px-2.5">
              <Home className="w-4 h-4" />
            </button>
          )}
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
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Completed works where all assigned records have been proceeded.
          </p>

          {historyWorks.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
              No fully proceeded works yet. Works stay out of History until all cases are proceeded.
            </div>
          ) : (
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
          {/* VIEW 1: WORKS DASHBOARD */}
          {view === "works" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-foreground">Works & Monthly Batches</h1>
                  <p className="text-xs text-muted-foreground">Select a work box to manage its clients, campaigns, and telecaller assignments.</p>
                </div>
                <button
                  onClick={() => setShowAddWork(true)}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Work</span>
                </button>
              </div>

              {works.length === 0 ? (
                <div className="sv2-empty-state space-y-3">
                  <FolderKanban className="w-10 h-10 text-muted-foreground mx-auto opacity-60" />
                  <h3 className="text-sm font-bold text-foreground">No Works Added Yet</h3>
                  <p className="text-xs text-muted-foreground">Click "Add New Work" (e.g., November 2026, December 2026) to get started.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {works.map((w) => (
                    <div
                      key={w.id}
                      onClick={() => openWork(w)}
                      className="sv2-card sv2-card-interactive p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400">
                          <FolderKanban className="w-5 h-5" />
                        </div>
                        {w.is_history_eligible ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400">
                            All Proceeded
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400">
                            Active
                          </span>
                        )}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-foreground">{w.name}</h3>
                        {w.description && <p className="text-xs text-muted-foreground mt-0.5">{w.description}</p>}
                      </div>
                      <div className="pt-2 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground">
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
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button onClick={() => goToWorks(false)} className="p-2 rounded-xl border border-border hover:bg-muted">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Work</p>
                    <h1 className="text-xl font-bold text-foreground">{selectedWork.name} — Clients</h1>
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
                <div className="sv2-empty-state space-y-2">
                  <Building2 className="w-10 h-10 text-muted-foreground mx-auto opacity-60" />
                  <h3 className="text-sm font-bold text-foreground">No Clients in {selectedWork.name}</h3>
                  <p className="text-xs text-muted-foreground">Add a client (e.g., BAJAJ FINSERVE, HDFC) to create campaigns.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {clients.map((cli) => (
                    <div key={cli.id} className="sv2-card p-5 flex flex-col justify-between gap-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="text-base font-bold text-foreground">{cli.name}</h3>
                          <p className="text-xs text-muted-foreground mt-1">{cli.campaign_count || 0} Campaigns</p>
                        </div>
                        <Building2 className="w-5 h-5 text-blue-400" />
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
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button onClick={() => openWork(selectedWork)} className="p-2 rounded-xl border border-border hover:bg-muted">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                      {selectedWork?.name} / {selectedClient.name}
                    </p>
                    <h1 className="text-xl font-bold text-foreground">Client Campaigns</h1>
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
                <div className="sv2-empty-state space-y-2">
                  <Megaphone className="w-10 h-10 text-muted-foreground mx-auto opacity-60" />
                  <h3 className="text-sm font-bold text-foreground">No Campaigns Created Yet</h3>
                  <p className="text-xs text-muted-foreground">Click "Create Campaign" to configure dialer settings and upload an immutable data file.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {campaigns.map((cmp) => (
                    <div key={cmp.id} className="sv2-card p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-foreground">{cmp.name}</h3>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/15 text-blue-400">
                            {cmp.category}
                          </span>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 flex items-center gap-1">
                          <Lock className="w-3 h-3" /> File Locked
                        </span>
                      </div>

                      <div className="text-xs text-muted-foreground space-y-1">
                        <p><strong>File:</strong> {cmp.file_name} ({cmp.total_records} records)</p>
                        <p><strong>Progress:</strong> {cmp.proceeded_records || 0} proceeded • {cmp.assigned_records || 0} assigned</p>
                      </div>

                      <button
                        onClick={() => openCampaign(cmp)}
                        className="sv2-btn sv2-btn-success w-full"
                      >
                        Select Agents & Assign Records
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW 4: CAMPAIGN AGENTS + IMMUTABLE RECORDS + COLUMN TICK MARKS */}
          {view === "campaign_assign" && selectedCampaign && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button onClick={() => openClient(selectedClient)} className="p-2 rounded-xl border border-border hover:bg-muted">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                      {selectedWork?.name} / {selectedClient?.name} / {selectedCampaign.name}
                    </p>
                    <h1 className="text-xl font-bold text-foreground">Assign Campaign Records & Columns</h1>
                  </div>
                </div>

                <div className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{selectedCampaign.file_name} (Locked • Read-Only)</span>
                </div>
              </div>

              {/* Agent Selector */}
              <div className="sv2-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-foreground">1. Select an Agent</h3>
                {agents.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No agents created yet. Click "Create Agent" in the top navbar.</p>
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    {agents.map((ag) => {
                      const active = selectedAgentId === ag.id;
                      return (
                        <button
                          key={ag.id}
                          onClick={() => handleSelectAgentForCampaign(ag.id)}
                          className={`px-4 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                            active
                              ? "bg-blue-600 border-blue-500 text-white"
                              : "bg-background border-border hover:border-blue-500/40 text-foreground"
                          }`}
                        >
                          <div className="text-xs font-bold">{ag.name}</div>
                          <div className={`text-[10px] ${active ? "text-blue-100" : "text-muted-foreground"}`}>
                            {ag.email} • {ag.mobile}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Records & Column Tick-Marks */}
              {selectedAgentId && (
                <div className="sv2-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-foreground">
                        2. Tick Columns (Shown to Telecaller) & Select Records
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Selected Columns: {selectedColumns.length}/{(selectedCampaign.file_columns || []).length} • Selected Records: {selectedRecordIds.length}/{campaignRecords.length}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={toggleSelectAllRecords}
                        className="px-3.5 py-2 rounded-xl bg-background border border-border hover:bg-muted text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {allRecordsSelected ? <CheckSquare className="w-4 h-4 text-blue-400" /> : <Square className="w-4 h-4" />}
                        <span>{allRecordsSelected ? "Unselect All Records" : "Select All Records"}</span>
                      </button>

                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleAssignRecords}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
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
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button onClick={() => goToWorks(false)} className="p-2 rounded-xl border border-border hover:bg-muted">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <h1 className="text-xl font-bold text-foreground">Agent List</h1>
                    <p className="text-xs text-muted-foreground">Complete remaining onboarding details for created agents.</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCreateAgent(true)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Agent</span>
                </button>
              </div>

              <div className="sv2-table-wrap">
                <table className="text-left whitespace-nowrap">
                  <thead className="bg-muted text-muted-foreground font-semibold">
                    <tr>
                      <th className="p-3.5">Agent Name</th>
                      <th className="p-3.5">Email</th>
                      <th className="p-3.5">Mobile Number</th>
                      <th className="p-3.5">Channel</th>
                      <th className="p-3.5">Profile Status</th>
                      <th className="p-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agents.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-muted-foreground">
                          No agents found. Click "Create Agent" to add one.
                        </td>
                      </tr>
                    ) : (
                      agents.map((ag) => (
                        <tr key={ag.id} className="border-t border-border hover:bg-muted/30">
                          <td className="p-3.5 font-bold text-foreground">{ag.name}</td>
                          <td className="p-3.5 text-muted-foreground">{ag.email}</td>
                          <td className="p-3.5 font-mono text-foreground">{ag.mobile}</td>
                          <td className="p-3.5">{ag.channel || "CALL"}</td>
                          <td className="p-3.5">
                            {ag.profile_completed ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Completed
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Incomplete
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-right">
                            <button
                              onClick={() => setCompletingAgent(ag)}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                ag.profile_completed
                                  ? "bg-muted hover:bg-muted/80 text-foreground"
                                  : "bg-emerald-600 hover:bg-emerald-500 text-white"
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
          subtitle="Create a monthly or batch work folder (e.g., November 2026)."
          placeholder="e.g. November 2026"
          buttonLabel="Add Work"
          onClose={() => setShowAddWork(false)}
          onSubmit={handleCreateWork}
          loading={loading}
        />
      )}
      {showAddClient && (
        <SimpleNameModal
          title={`Add Client to ${selectedWork?.name || "Work"}`}
          subtitle="Add an institutional client (e.g., BAJAJ FINSERVE, HDFC)."
          placeholder="e.g. BAJAJ FINSERVE"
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
    </div>
  );
}
