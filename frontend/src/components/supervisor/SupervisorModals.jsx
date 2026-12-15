import React, { useState } from "react";
import { X, Lock, Upload, CheckCircle2, AlertCircle, Copy } from "lucide-react";
import * as XLSX from "xlsx";
import api from "../../services/api";
import "./Supervisor.css";

const PRODUCT_OPTIONS = [
  "Agri Loan", "Auto Loan", "Business Loan", "CASA", "Commercial Business",
  "Commercial Vehicle", "Credit Card", "Gold Loan", "Home Loan", "Mortgage",
  "Personal Loan", "Tractor", "Two Wheeler", "Consumer Durable"
];

const BUCKET_OPTIONS = [
  "Post Due", "Pre Due", "Bucket 1", "Bucket 2", "Bucket 3", "Bucket 4",
  "Bucket 5", "Bucket 6", "Sup", "NPA", "NILPOS", "PDM", "Live",
  "Recovery", "ODBC", "Writeoff"
];

export function CreateAgentModal({ onClose, onSubmit, loading }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [role, setRole] = useState("CALLER");
  const [error, setError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !mobile.trim()) {
      setError("Agent Name, Email, and Mobile Number are required.");
      return;
    }
    onSubmit({ name: name.trim(), email: email.trim(), mobile: mobile.trim(), role });
  };

  return (
    <div className="ssup-modal-overlay" onClick={onClose}>
      <div className="ssup-modal max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="ssup-modal-header">
          <div>
            <h3 className="ssup-modal-title">Create Agent</h3>
          </div>
          <button type="button" onClick={onClose} className="ssup-modal-close"><X className="w-4 h-4" /></button>
        </div>

        {error && <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">{error}</div>}

        <form onSubmit={handleSubmit} className="ssup-form">
          <div className="ssup-form-group">
            <label className="ssup-form-label">Agent Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="ssup-form-group">
            <label className="ssup-form-label">Email *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="ssup-form-group">
            <label className="ssup-form-label">Mobile Number *</label>
            <input
              type="text"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              required
            />
          </div>
          <div className="ssup-form-group">
            <label className="ssup-form-label">Agent Role *</label>
            <select value={role} onChange={(e) => setRole(e.target.value)} required>
              <option value="CALLER">Telecaller</option>
              <option value="FIELD_AGENT">Field Agent</option>
            </select>
          </div>
          <div className="ssup-modal-footer">
            <button type="button" onClick={onClose} className="ssup-btn ssup-btn-outline">Cancel</button>
            <button type="submit" disabled={loading} className="ssup-btn ssup-btn-primary">
              {loading ? "Saving..." : "Create Agent"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CompleteAgentModal({ agent, onClose, onSubmit, loading }) {
  const [form, setForm] = useState({
    yucollectId: agent.yucollect_id || "",
    agencyEmployeeId: agent.agency_employee_id || "",
    channel: agent.channel || "CALL",
    product: agent.product || "Personal Loan",
    bucket: agent.bucket || "Writeoff",
    dra: agent.dra || "No",
    area: agent.area || "",
    basePincode: agent.base_pincode || "",
    residencePincode: agent.residence_pincode || "",
    currentAddress: agent.current_address || "",
    permanentAddress: agent.permanent_address || "",
    experience: agent.experience || "",
    aadharNumber: agent.aadhar_number || "",
    panNumber: agent.pan_number || "",
    bankAccount: agent.bank_account || "",
    ifscCode: agent.ifsc_code || ""
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(agent.id, form);
  };

  return (
    <div className="ssup-modal-overlay" onClick={onClose}>
      <div className="ssup-modal max-w-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="text-lg font-bold text-foreground">Complete Agent Profile — {agent.name}</h3>
            <p className="text-xs text-muted-foreground">{agent.email} • {agent.mobile}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"><X className="w-4 h-4" /></button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { key: "yucollectId", label: "Yucollect ID", placeholder: "e.g. YC7428" },
            { key: "agencyEmployeeId", label: "Agency Employee ID", placeholder: "e.g. PM2610MS0004" },
            { key: "area", label: "Area / City", placeholder: "e.g. Pune" },
            { key: "experience", label: "Experience", placeholder: "e.g. 2 Years / Fresher" },
            { key: "basePincode", label: "Base Pincode", placeholder: "e.g. 411001" },
            { key: "residencePincode", label: "Residence Pincode", placeholder: "e.g. 411001" },
            { key: "aadharNumber", label: "Aadhaar Number", placeholder: "12-digit Aadhaar" },
            { key: "panNumber", label: "PAN Number", placeholder: "ABCDE1234F" },
            { key: "bankAccount", label: "Bank Account Number", placeholder: "Account No." },
            { key: "ifscCode", label: "IFSC Code", placeholder: "e.g. HDFC0001234" }
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-[11px] font-semibold text-muted-foreground mb-1">{f.label}</label>
              <input
                type="text"
                value={form[f.key]}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground outline-none focus:border-blue-500"
              />
            </div>
          ))}

          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">Channel</label>
            <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground">
              <option value="CALL">CALL (Telecaller)</option>
              <option value="FIELD">FIELD (Field Agent)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">DRA Certified</label>
            <select value={form.dra} onChange={(e) => setForm({ ...form, dra: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground">
              <option value="No">No</option>
              <option value="Yes">Yes</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">Product</label>
            <select value={form.product} onChange={(e) => setForm({ ...form, product: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground">
              {PRODUCT_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">Bucket</label>
            <select value={form.bucket} onChange={(e) => setForm({ ...form, bucket: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground">
              {BUCKET_OPTIONS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">Current Address</label>
            <input type="text" value={form.currentAddress} onChange={(e) => setForm({ ...form, currentAddress: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">Permanent Address</label>
            <input type="text" value={form.permanentAddress} onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground" />
          </div>

          <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-border">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-muted text-foreground text-xs font-bold">Cancel</button>
            <button type="submit" disabled={loading} className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{loading ? "Saving..." : "Save & Mark Complete"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function SimpleNameModal({ title, buttonLabel, onClose, onSubmit, loading }) {
  const [name, setName] = useState("");
  return (
    <div className="ssup-modal-overlay" onClick={onClose}>
      <div className="ssup-modal max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="ssup-modal-header">
          <div>
            <h3 className="ssup-modal-title">{title}</h3>
          </div>
          <button type="button" onClick={onClose} className="ssup-modal-close"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSubmit({ name: name.trim() }); }} className="ssup-form">
          <div className="ssup-form-group">
            <label className="ssup-form-label">Name *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="ssup-modal-footer">
            <button type="button" onClick={onClose} className="ssup-btn ssup-btn-outline">Cancel</button>
            <button type="submit" disabled={loading || !name.trim()} className="ssup-btn ssup-btn-primary">
              {loading ? "Saving..." : buttonLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CreateCampaignModal({ client, editingCampaign = null, onClose, onSubmit, onAddCallerId, loading }) {
  const isEdit = Boolean(editingCampaign);
  const [form, setForm] = useState({
    name: editingCampaign?.name || "",
    category: editingCampaign?.category || "",
    workingDays: Array.isArray(editingCampaign?.working_days) && editingCampaign.working_days.length > 0
      ? editingCampaign.working_days
      : ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
    ringTimeSeconds: editingCampaign?.ring_time_seconds != null ? String(editingCampaign.ring_time_seconds) : "30",
    ratio: editingCampaign?.ratio != null ? String(editingCampaign.ratio) : "",
    autoDisposeWrapupTime: editingCampaign?.auto_dispose_wrapup_time != null ? String(editingCampaign.auto_dispose_wrapup_time) : "15",
    callerIds: Array.isArray(editingCampaign?.caller_ids) ? editingCampaign.caller_ids : [],
    enableAutochurn: Boolean(editingCampaign?.enable_autochurn),
    enableIntensity: Boolean(editingCampaign?.enable_intensity)
  });
  const [file, setFile] = useState(null);
  const [fileColumns, setFileColumns] = useState([]);
  const [loanColumn, setLoanColumn] = useState("");
  const [parsingFile, setParsingFile] = useState(false);
  const [newCallerId, setNewCallerId] = useState("");
  const [error, setError] = useState("");
  const [loadingLast, setLoadingLast] = useState(false);
  const [settingStatusMsg, setSettingStatusMsg] = useState("");

  const detectLoanColumn = (cols) => {
    const exact = cols.find((c) => /loan.*(no|num|id|acc)|^lan$|account.*no/i.test(String(c)));
    if (exact) return exact;
    return cols.find((c) => /loan/i.test(String(c))) || "";
  };

  const handleFileSelect = async (selectedFile) => {
    setFile(selectedFile || null);
    setFileColumns([]);
    setLoanColumn("");
    setError("");
    if (!selectedFile) return;
    try {
      setParsingFile(true);
      const buffer = await selectedFile.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setError("Uploaded file contains no sheets.");
        return;
      }
      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { header: 1, defval: "" });
      const headerRow = (rows || []).find((r) => Array.isArray(r) && r.some((c) => String(c).trim() !== "")) || [];
      const cols = headerRow.map((c) => String(c).trim()).filter(Boolean);
      setFileColumns(cols);
      setLoanColumn(detectLoanColumn(cols));
    } catch {
      setError("Could not read the uploaded file. Please use a valid .xlsx, .xls, or .csv file.");
    } finally {
      setParsingFile(false);
    }
  };

  const availableCallerIds = client?.caller_ids?.length > 0 ? client.caller_ids : ["+91 70381 55166"];

  const applySettingsPayload = (d, label) => {
    setForm((prev) => ({
      ...prev,
      category: d.category || "",
      workingDays: Array.isArray(d.workingDays) && d.workingDays.length > 0 ? d.workingDays : prev.workingDays,
      ringTimeSeconds: d.ringTimeSeconds ?? "30",
      ratio: d.ratio ?? "",
      autoDisposeWrapupTime: d.autoDisposeWrapupTime ?? "15",
      callerIds: Array.isArray(d.callerIds) ? d.callerIds : [],
      enableAutochurn: Boolean(d.enableAutochurn),
      enableIntensity: Boolean(d.enableIntensity)
    }));
    if (!isEdit) {
      setFile(null);
      setFileColumns([]);
      setLoanColumn("");
    }
    setSettingStatusMsg(label);
  };

  const handleUseLastSetting = async () => {
    try {
      setLoadingLast(true);
      setError("");
      const res = await api.get(`/supervisor/clients/${client.id}/campaigns/last-settings`);
      const d = res?.data;
      if (!d) return setError("No previous campaign settings found.");
      applySettingsPayload(d, `Loaded last settings from "${d.sourceCampaignName || "Previous Campaign"}".`);
    } catch (err) {
      setError(err.message || "No previous campaign settings found in database.");
    } finally {
      setLoadingLast(false);
    }
  };

  const handleApplyStaticSetting = async () => {
    try {
      setLoadingLast(true);
      setError("");
      const res = await api.get("/supervisor/campaign-static-setting");
      if (!res?.data) return setError("No static campaign setting saved yet.");
      applySettingsPayload(res.data, "Applied saved Static Setting.");
    } catch (err) {
      setError(err.message || "No static campaign setting saved yet.");
    } finally {
      setLoadingLast(false);
    }
  };

  const handleSaveStaticSetting = async () => {
    try {
      setLoadingLast(true);
      setError("");
      if (!form.category) return setError("Select Campaign Type before saving Static Setting.");
      await api.post("/supervisor/campaign-static-setting", {
        category: form.category,
        workingDays: form.workingDays,
        ringTimeSeconds: form.ringTimeSeconds,
        ratio: form.ratio,
        autoDisposeWrapupTime: form.autoDisposeWrapupTime,
        callerIds: form.callerIds,
        enableAutochurn: form.enableAutochurn,
        enableIntensity: form.enableIntensity
      });
      setSettingStatusMsg("Saved current configuration as Static Setting.");
    } catch (err) {
      setError(err.message || "Failed to save static setting.");
    } finally {
      setLoadingLast(false);
    }
  };

  const handleAddNumber = async () => {
    const clean = newCallerId.trim();
    if (!clean) return;
    await onAddCallerId(client.id, clean);
    setForm((prev) => ({
      ...prev,
      callerIds: prev.callerIds.includes(clean) ? prev.callerIds : [...prev.callerIds, clean]
    }));
    setNewCallerId("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) return setError("Campaign Name is required.");
    if (!form.category) return setError("Campaign Type is required.");
    if (form.workingDays.length === 0) return setError("Please select at least one working day.");
    if (form.category === "PREDICTIVE") {
      if (!form.ringTimeSeconds || Number(form.ringTimeSeconds) <= 0) return setError("Ring Time (Seconds) is required.");
      if (form.autoDisposeWrapupTime === "" || Number(form.autoDisposeWrapupTime) < 0) return setError("Auto Dispose Wrapup Time is required.");
      if (form.callerIds.length === 0) return setError("Please select at least one Caller ID.");
    }
    if (form.category === "MANUAL") {
      if (form.autoDisposeWrapupTime === "" || Number(form.autoDisposeWrapupTime) < 0) return setError("Auto Dispose Wrapup Time is required.");
    }
    if (form.category === "INBOUND" && form.callerIds.length === 0) {
      return setError("Please select at least one Caller ID.");
    }
    if (!isEdit && !file) return setError("Please upload an Excel/CSV file (.xlsx, .xls, .csv) for this campaign.");
    if (!isEdit && !loanColumn) return setError("Please select the Loan Number column from the uploaded file.");

    if (isEdit) {
      onSubmit({
        id: editingCampaign.id,
        name: form.name.trim(),
        category: form.category,
        workingDays: form.workingDays,
        ringTimeSeconds: form.ringTimeSeconds,
        ratio: form.ratio,
        autoDisposeWrapupTime: form.autoDisposeWrapupTime,
        callerIds: form.callerIds,
        enableAutochurn: form.enableAutochurn,
        enableIntensity: form.enableIntensity
      });
      return;
    }

    const fd = new FormData();
    fd.append("name", form.name.trim());
    fd.append("category", form.category);
    fd.append("workingDays", JSON.stringify(form.workingDays));
    fd.append("ringTimeSeconds", form.ringTimeSeconds);
    fd.append("ratio", form.ratio);
    fd.append("autoDisposeWrapupTime", form.autoDisposeWrapupTime);
    fd.append("callerIds", JSON.stringify(form.callerIds));
    fd.append("enableAutochurn", String(form.enableAutochurn));
    fd.append("enableIntensity", String(form.enableIntensity));
    fd.append("loanColumn", loanColumn);
    fd.append("file", file);

    onSubmit(fd);
  };

  return (
    <div className="ssup-modal-overlay" onClick={onClose}>
      <div className="ssup-modal max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="ssup-modal-header">
          <div>
            <h3 className="ssup-modal-title">
              {isEdit ? `Edit Campaign — ${editingCampaign.name}` : `Create Campaign — ${client?.name}`}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="ssup-modal-close"><X className="w-4 h-4" /></button>
        </div>

        <div className="ssup-last-setting-bar">
          <div className="text-xs text-foreground">
            {settingStatusMsg ? (
              <span className="text-emerald-400 font-semibold">{settingStatusMsg}</span>
            ) : (
              <span className="text-muted-foreground font-semibold">Campaign Settings Presets</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleUseLastSetting} disabled={loadingLast} className="ssup-btn ssup-btn-outline">
              <Copy className="w-3.5 h-3.5" />
              <span>{loadingLast ? "Loading..." : "Use Last Setting"}</span>
            </button>
            <button type="button" onClick={handleApplyStaticSetting} disabled={loadingLast} className="ssup-btn ssup-btn-outline">
              <span>Apply Static Setting</span>
            </button>
            <button type="button" onClick={handleSaveStaticSetting} disabled={loadingLast} className="ssup-btn ssup-btn-primary">
              <span>Save Static Setting</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="ssup-error-box">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="ssup-form">
          <div className="ssup-form-group">
            <label className="ssup-form-label">
              Campaign Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="ssup-form-group">
            <label className="ssup-form-label">
              Campaign Type <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              <option value="">Select an option</option>
              <option value="PREDICTIVE">Predictive</option>
              <option value="MANUAL">Manual</option>
              <option value="INBOUND">Inbound</option>
            </select>
          </div>

          <div className="ssup-form-group">
            <label className="ssup-form-label">
              Working Days <span className="text-red-500">*</span>
            </label>
            <div className="ssup-days-row">
              {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((day) => {
                const isSelected = form.workingDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      const next = isSelected ? form.workingDays.filter((d) => d !== day) : [...form.workingDays, day];
                      setForm({ ...form, workingDays: next });
                    }}
                    className={`ssup-day-btn ${isSelected ? "ssup-day-btn-active" : ""}`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          {form.category === "PREDICTIVE" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="ssup-form-group">
                <label className="ssup-form-label">Ring Time (Seconds) *</label>
                <input type="number" min="1" required value={form.ringTimeSeconds} onChange={(e) => setForm({ ...form, ringTimeSeconds: e.target.value })} />
              </div>
              <div className="ssup-form-group">
                <label className="ssup-form-label">Set Ratio</label>
                <select value={form.ratio} onChange={(e) => setForm({ ...form, ratio: e.target.value })}>
                  <option value="">Select an option</option>
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                </select>
              </div>
              <div className="sm:col-span-2 ssup-form-group">
                <label className="ssup-form-label">Auto Dispose Wrapup Time (Second) *</label>
                <input type="number" min="0" required value={form.autoDisposeWrapupTime} onChange={(e) => setForm({ ...form, autoDisposeWrapupTime: e.target.value })} />
              </div>
            </div>
          )}

          {form.category === "MANUAL" && (
            <div className="ssup-form-group">
              <label className="ssup-form-label">Auto Dispose Wrapup Time (Second) *</label>
              <input type="number" min="0" required value={form.autoDisposeWrapupTime} onChange={(e) => setForm({ ...form, autoDisposeWrapupTime: e.target.value })} />
            </div>
          )}

          {(form.category === "PREDICTIVE" || form.category === "INBOUND") && (
            <div className="ssup-caller-box">
              <label className="ssup-form-label">
                Choose Caller IDs ({client?.name}) *
              </label>
              <div className="ssup-days-row">
                {availableCallerIds.map((num) => {
                  const checked = form.callerIds.includes(num);
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        const next = checked ? form.callerIds.filter((n) => n !== num) : [...form.callerIds, num];
                        setForm({ ...form, callerIds: next });
                      }}
                      className={`ssup-caller-pill ${checked ? "ssup-caller-pill-active" : ""}`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCallerId}
                  onChange={(e) => setNewCallerId(e.target.value)}
                />
                <button type="button" onClick={handleAddNumber} className="ssup-btn ssup-btn-primary shrink-0">
                  + Assign Number
                </button>
              </div>
            </div>
          )}

          {form.category === "PREDICTIVE" && (
            <div className="ssup-toggle-grid">
              <div className="ssup-toggle-card">
                <span className="text-xs font-semibold text-foreground">Enable Autochurn</span>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, enableAutochurn: !form.enableAutochurn })}
                  className={`ssup-toggle-btn ${form.enableAutochurn ? "ssup-toggle-btn-on" : "ssup-toggle-btn-off"}`}
                >
                  <span className="ssup-toggle-dot" />
                  <span>{form.enableAutochurn ? "ON" : "OFF"}</span>
                </button>
              </div>
              <div className="ssup-toggle-card">
                <span className="text-xs font-semibold text-foreground">Enable Intensity</span>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, enableIntensity: !form.enableIntensity })}
                  className={`ssup-toggle-btn ${form.enableIntensity ? "ssup-toggle-btn-on" : "ssup-toggle-btn-off"}`}
                >
                  <span className="ssup-toggle-dot" />
                  <span>{form.enableIntensity ? "ON" : "OFF"}</span>
                </button>
              </div>
            </div>
          )}

          {/* Immutable File Section */}
          {isEdit ? (
            <div className="ssup-upload-box">
              <div className="ssup-upload-header">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>{editingCampaign.file_name} ({editingCampaign.total_records} records)</span>
                </span>
                <span className="ssup-lock-pill">
                  <Lock className="w-3 h-3" /> Locked • Read-Only
                </span>
              </div>
            </div>
          ) : (
            <div className="ssup-upload-box">
              <div className="ssup-upload-header">
                <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-blue-400" />
                  <span>Upload Campaign File (.xlsx, .xls, .csv) *</span>
                </label>
                <span className="ssup-lock-pill">
                  <Lock className="w-3 h-3" /> Immutable After Upload
                </span>
              </div>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                className="ssup-file-input"
              />
              {parsingFile && (
                <p className="text-[11px] text-blue-400 m-0">Reading file columns…</p>
              )}
              {!parsingFile && fileColumns.length > 0 && (
                <div className="ssup-form-group" style={{ marginTop: "10px" }}>
                  <label className="ssup-form-label">
                    Loan Number Column <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={loanColumn}
                    onChange={(e) => setLoanColumn(e.target.value)}
                  >
                    <option value="">Select the column that contains the Loan / Account Number</option>
                    {fileColumns.map((col) => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                  <p className="text-[11px] text-muted-foreground m-0">
                    Used to detect duplicate records across this work and previous works in View File.
                  </p>
                </div>
              )}
              <p className="text-[11px] text-muted-foreground m-0">
                Once created, no one can modify or replace the uploaded file content or its records.
              </p>
            </div>
          )}

          <div className="ssup-modal-footer">
            <button type="button" onClick={onClose} className="ssup-btn ssup-btn-outline">Cancel</button>
            <button type="submit" disabled={loading} className="ssup-btn ssup-btn-primary">
              {loading ? "Saving..." : isEdit ? "Save Campaign Settings" : "Create Campaign"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function DuplicateRecordModal({ detail, matchColumn, onClose }) {
  if (!detail) return null;
  const { current, previous, columns } = detail;

  const renderFields = (rowData, columns, highlightKey) => {
    const cols = Array.isArray(columns) && columns.length > 0
      ? columns
      : Object.keys(rowData || {});
    return (
      <div className="ssup-dup-fields">
        {cols.map((col) => {
          const isMatch = highlightKey && col === highlightKey;
          return (
            <div key={col} className={`ssup-dup-field${isMatch ? " ssup-dup-field-match" : ""}`}>
              <span className="ssup-dup-field-label">{col}</span>
              <span className="ssup-dup-field-value">{String(rowData?.[col] ?? "—")}</span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="ssup-modal-overlay" onClick={onClose}>
      <div className="ssup-modal max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="ssup-modal-header">
          <div>
            <h3 className="ssup-modal-title">Duplicate Record — Previous Details</h3>
            <p className="ssup-modal-subtitle">
              This record already exists in a previous campaign{matchColumn ? ` (matched on "${matchColumn}")` : ""}.
            </p>
          </div>
          <button type="button" onClick={onClose} className="ssup-modal-close"><X className="w-4 h-4" /></button>
        </div>

        <div className="ssup-dup-section">
          <h4 className="ssup-dup-section-title">Current File Record (Row #{current?.row_index})</h4>
          {renderFields(current?.row_data, columns, matchColumn)}
        </div>

        {previous ? (
          <div className="ssup-dup-section">
            <h4 className="ssup-dup-section-title">
              Previous Record — {previous.campaign_name || "Unknown Campaign"}
            </h4>
            <div className="ssup-dup-meta">
              <span className="ssup-pill-channel">Row #{previous.row_index}</span>
              <span className="ssup-pill-channel">Status: {previous.status || "—"}</span>
              {previous.created_at && (
                <span className="ssup-pill-channel">
                  {new Date(previous.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                </span>
              )}
            </div>
            {renderFields(previous.row_data, previous.file_columns, matchColumn)}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">No previous record details available.</p>
        )}

        <div className="ssup-modal-footer">
          <button type="button" onClick={onClose} className="ssup-btn ssup-btn-outline">Close</button>
        </div>
      </div>
    </div>
  );
}
