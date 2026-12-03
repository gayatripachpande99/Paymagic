import React, { useState } from "react";
import { X, Lock, Upload, CheckCircle2, AlertCircle } from "lucide-react";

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
  const [error, setError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !mobile.trim()) {
      setError("Agent Name, Email, and Mobile Number are required.");
      return;
    }
    onSubmit({ name: name.trim(), email: email.trim(), mobile: mobile.trim() });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-card border border-border p-6 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="text-lg font-bold text-foreground">Create Agent</h3>
            <p className="text-xs text-muted-foreground">Quick onboard with basic details. Complete full profile later in Agent List.</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"><X className="w-4 h-4" /></button>
        </div>

        {error && <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Agent Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rahul Sharma"
              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm text-foreground outline-none focus:border-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Email *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. rahul@paymagic.in"
              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm text-foreground outline-none focus:border-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Mobile Number *</label>
            <input
              type="text"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm text-foreground outline-none focus:border-blue-500"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-muted text-foreground text-xs font-bold">Cancel</button>
            <button type="submit" disabled={loading} className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold">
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-card border border-border p-6 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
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
                placeholder={f.placeholder}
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

export function SimpleNameModal({ title, subtitle, placeholder, buttonLabel, onClose, onSubmit, loading }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-card border border-border p-6 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="text-lg font-bold text-foreground">{title}</h3>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSubmit({ name: name.trim(), description: description.trim() }); }} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Name *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder={placeholder} className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm text-foreground outline-none focus:border-blue-500" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Description (Optional)</label>
            <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional notes..." className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm text-foreground outline-none focus:border-blue-500" />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-muted text-foreground text-xs font-bold">Cancel</button>
            <button type="submit" disabled={loading || !name.trim()} className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold">
              {loading ? "Saving..." : buttonLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CreateCampaignV2Modal({ client, onClose, onSubmit, onAddCallerId, loading }) {
  const [form, setForm] = useState({
    name: "",
    category: "",
    workingDays: ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
    ringTimeSeconds: "30",
    ratio: "",
    autoDisposeWrapupTime: "15",
    callerIds: [],
    enableAutochurn: false,
    enableIntensity: false
  });
  const [file, setFile] = useState(null);
  const [newCallerId, setNewCallerId] = useState("");
  const [error, setError] = useState("");

  const availableCallerIds = client?.caller_ids?.length > 0 ? client.caller_ids : ["+91 70381 55166"];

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
    if (!file) return setError("Please upload an Excel/CSV file (.xlsx, .xls, .csv) for this campaign.");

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
    fd.append("file", file);

    onSubmit(fd);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-card border border-border p-6 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="text-lg font-bold text-foreground">Create Campaign — {client?.name}</h3>
            <p className="text-xs text-muted-foreground">Configure dialer settings & upload immutable campaign data file.</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"><X className="w-4 h-4" /></button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Campaign Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Bajaj Writeoff Nov Dialer"
              className="w-full px-3 py-2.5 rounded-xl bg-background border border-border text-xs text-foreground outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Campaign Type <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-background border border-border text-xs text-foreground outline-none focus:border-blue-500"
            >
              <option value="">Select an option</option>
              <option value="PREDICTIVE">Predictive</option>
              <option value="MANUAL">Manual</option>
              <option value="INBOUND">Inbound</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Working Days <span className="text-red-500">*</span>
            </label>
            <div className="flex flex-wrap gap-2">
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
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition ${
                      isSelected ? "bg-blue-600 border-blue-500 text-white" : "bg-background border-border text-muted-foreground"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          {form.category === "PREDICTIVE" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-muted-foreground mb-1">Ring Time (Seconds) *</label>
                <input type="number" min="1" required value={form.ringTimeSeconds} onChange={(e) => setForm({ ...form, ringTimeSeconds: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-muted-foreground mb-1">Set Ratio</label>
                <select value={form.ratio} onChange={(e) => setForm({ ...form, ratio: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground">
                  <option value="">Select an option</option>
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase text-muted-foreground mb-1">Auto Dispose Wrapup Time (Second) *</label>
                <input type="number" min="0" required value={form.autoDisposeWrapupTime} onChange={(e) => setForm({ ...form, autoDisposeWrapupTime: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground" />
              </div>
            </div>
          )}

          {form.category === "MANUAL" && (
            <div>
              <label className="block text-[11px] font-semibold uppercase text-muted-foreground mb-1">Auto Dispose Wrapup Time (Second) *</label>
              <input type="number" min="0" required value={form.autoDisposeWrapupTime} onChange={(e) => setForm({ ...form, autoDisposeWrapupTime: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground" />
            </div>
          )}

          {(form.category === "PREDICTIVE" || form.category === "INBOUND") && (
            <div className="p-3 rounded-xl bg-background border border-border space-y-2.5">
              <label className="block text-[11px] font-semibold uppercase text-muted-foreground">
                Choose Caller IDs ({client?.name}) *
              </label>
              <div className="flex flex-wrap gap-2">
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
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border ${
                        checked ? "bg-emerald-500/15 border-emerald-400 text-emerald-400" : "bg-card border-border text-muted-foreground"
                      }`}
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
                  placeholder="Add new caller ID number..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-foreground"
                />
                <button type="button" onClick={handleAddNumber} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold">
                  + Assign Number
                </button>
              </div>
            </div>
          )}

          {form.category === "PREDICTIVE" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-background border border-border">
                <span className="text-xs font-semibold text-foreground">Enable Autochurn</span>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, enableAutochurn: !form.enableAutochurn })}
                  style={{ border: "1.5px solid #000000", color: "#000000", backgroundColor: form.enableAutochurn ? "#34d399" : "#e2e8f0" }}
                  className="px-3.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                >
                  {form.enableAutochurn ? "ON" : "OFF"}
                </button>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-background border border-border">
                <span className="text-xs font-semibold text-foreground">Enable Intensity</span>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, enableIntensity: !form.enableIntensity })}
                  style={{ border: "1.5px solid #000000", color: "#000000", backgroundColor: form.enableIntensity ? "#34d399" : "#e2e8f0" }}
                  className="px-3.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                >
                  {form.enableIntensity ? "ON" : "OFF"}
                </button>
              </div>
            </div>
          )}

          {/* NEW FIELD: Upload Immutable File */}
          <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/30 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-blue-400" />
                <span>Upload Campaign File (.xlsx, .xls, .csv) *</span>
              </label>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 flex items-center gap-1">
                <Lock className="w-3 h-3" /> Immutable After Upload
              </span>
            </div>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-muted-foreground file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-500 cursor-pointer"
            />
            <p className="text-[11px] text-muted-foreground">
              Once created, no one can modify or replace the uploaded file content or its records.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-muted text-foreground text-xs font-bold">Cancel</button>
            <button type="submit" disabled={loading} className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold">
              {loading ? "Uploading & Locking..." : "Create Campaign"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
