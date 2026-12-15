import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  PhoneCall,
  PhoneOff,
  PauseCircle,
  PlayCircle,
  Mic,
  ThumbsUp,
  ThumbsDown,
  Clock,
  CheckCircle2,
  MessageSquare
} from "lucide-react";
import "./Supervisor.css";

const FEEDBACK_TYPES = [
  "Call Back",
  "Call Back (Follow-up)",
  "PTP",
  "RTP",
  "Wrong Number",
  "Dispute",
  "Right Party Connect",
  "Third Party Connect",
  "Call Disconnected",
  "RNR",
  "Not Connected"
];

function detectPhoneNumber(rowData = {}) {
  const entries = Object.entries(rowData);
  const keyMatch = entries.find(([k]) =>
    /phone|mobile|contact|cell|tel|number|mob/i.test(k)
  );
  if (keyMatch && String(keyMatch[1]).trim()) {
    return String(keyMatch[1]).trim();
  }
  const valMatch = entries.find(([, v]) => /\d{10}/.test(String(v || "")));
  return valMatch ? String(valMatch[1]).trim() : "";
}

export default function TelecallerProceedModal({
  record,
  columns = [],
  campaignName = "",
  onClose,
  onSaveFeedback,
  saving = false
}) {
  const detectedPhone = useMemo(() => detectPhoneNumber(record?.row_data), [record]);
  const [customerPhone, setCustomerPhone] = useState(detectedPhone);

  // Live call state
  const [callState, setCallState] = useState("IDLE"); // "IDLE" | "ACTIVE" | "HOLD" | "ENDED"
  const [callSeconds, setCallSeconds] = useState(0);

  // Feedback form state
  const [pollType, setPollType] = useState("POSITIVE"); // "POSITIVE" | "NEGATIVE"
  const [feedbackType, setFeedbackType] = useState("");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (callState !== "ACTIVE") return;
    const timer = setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [callState]);

  const formatDuration = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleStartCall = () => {
    setError("");
    setCallState("ACTIVE");
    // Attempt native tel: dial if a valid phone number is present
    if (customerPhone) {
      try {
        const cleanTel = customerPhone.replace(/[^+\d]/g, "");
        if (cleanTel) {
          const link = document.createElement("a");
          link.href = `tel:${cleanTel}`;
          link.style.display = "none";
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      } catch {
        // Ignore browser tel: handler restrictions
      }
    }
  };

  const handleToggleHold = () => {
    setCallState((prev) => (prev === "ACTIVE" ? "HOLD" : "ACTIVE"));
  };

  const handleCutCall = () => {
    setCallState("ENDED");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    if (!feedbackType) {
      setError("Please select a Feedback Type before saving.");
      return;
    }
    onSaveFeedback({
      recordId: record.id,
      pollType,
      feedbackType,
      remarks,
      callDurationSeconds: callSeconds,
      customerPhone,
      recordingStatus: callSeconds > 0 || callState !== "IDLE" ? "RECORDED" : "NOT_RECORDED"
    });
  };

  const callLogs = record?.call_logs || [];

  return (
    <div className="ssup-modal-overlay" onClick={onClose}>
      <div className="ssup-modal max-w-3xl space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="ssup-modal-header">
          <div>
            <p className="ssup-breadcrumb">{campaignName} • Record #{record.row_index}</p>
            <h3 className="ssup-modal-title">Customer Details &amp; Call Feedback</h3>
          </div>
          <button type="button" onClick={onClose} className="ssup-modal-close">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1. Customer / Record Details */}
        <div className="ssup-card p-4 space-y-3">
          <h4 className="ssup-section-title">Customer Details</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {columns.map((col) => (
              <div key={col} className="p-2.5 rounded-lg bg-muted/40 border border-border">
                <div className="text-[10px] font-bold uppercase text-muted-foreground">{col}</div>
                <div className="text-xs font-semibold text-foreground mt-0.5 break-words">
                  {String(record.row_data?.[col] ?? "-")}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Live Call Console (Call, Timing, Recording in Process, Hold, Cut) */}
        <div className="ssup-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <h4 className="ssup-section-title">Call Console</h4>
              {customerPhone && (
                <span className="ssup-pill-channel font-mono">{customerPhone}</span>
              )}
              {(callState === "ACTIVE" || callState === "HOLD") && (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-500/15 text-red-400 border border-red-500/35 inline-flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 animate-pulse" />
                  <span>{callState === "HOLD" ? "Recording Paused (On Hold)" : "Recording in Process"}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 font-mono text-sm font-bold text-foreground">
              <Clock className="w-4 h-4 text-blue-400" />
              <span>{formatDuration(callSeconds)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {callState === "IDLE" || callState === "ENDED" ? (
              <>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Customer phone number"
                  className="!w-52"
                />
                <button
                  type="button"
                  onClick={handleStartCall}
                  className="ssup-btn ssup-btn-success"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>{callState === "ENDED" ? "Call Again" : "Call Customer"}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleToggleHold}
                  className="ssup-btn ssup-btn-outline"
                >
                  {callState === "HOLD" ? (
                    <>
                      <PlayCircle className="w-4 h-4 text-emerald-400" />
                      <span>Resume Call</span>
                    </>
                  ) : (
                    <>
                      <PauseCircle className="w-4 h-4 text-amber-400" />
                      <span>Keep on Hold</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleCutCall}
                  className="ssup-btn ssup-btn-danger-outline"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>Cut Call</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* 3. Previous Call Feedback History (if a call happened) */}
        {callLogs.length > 0 && (
          <div className="ssup-card p-4 space-y-2.5">
            <h4 className="ssup-section-title flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-blue-400" />
              <span>Previous Call Feedback ({callLogs.length})</span>
            </h4>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {callLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-lg bg-muted/40 border border-border flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-foreground">{log.feedback_type}</span>
                    <span
                      className={
                        log.poll_type === "POSITIVE" ? "ssup-pill-completed" : "ssup-pill-incomplete"
                      }
                    >
                      {log.poll_type === "POSITIVE" ? "Positive Poll" : "Negative Poll"}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {formatDuration(log.call_duration_seconds || 0)}
                    </span>
                  </div>
                  <div className="text-muted-foreground">
                    {log.remarks ? `"${log.remarks}" • ` : ""}
                    {log.created_at ? new Date(log.created_at).toLocaleString() : ""}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. Feedback Form (Poll + 11 Feedback Types + Remarks) */}
        <form onSubmit={handleSubmit} className="ssup-card p-4 ssup-form">
          <h4 className="ssup-section-title">Call Feedback Form</h4>

          {error && <div className="ssup-error-box">{error}</div>}

          <div className="ssup-form-group">
            <label className="ssup-form-label">Call Poll *</label>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setPollType("POSITIVE")}
                className={`ssup-btn ${
                  pollType === "POSITIVE" ? "ssup-btn-success" : "ssup-btn-outline"
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>Positive Poll</span>
              </button>
              <button
                type="button"
                onClick={() => setPollType("NEGATIVE")}
                className={`ssup-btn ${
                  pollType === "NEGATIVE" ? "ssup-btn-danger-outline !bg-red-500/20" : "ssup-btn-outline"
                }`}
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span>Negative Poll</span>
              </button>
            </div>
          </div>

          <div className="ssup-form-group">
            <label className="ssup-form-label">Feedback Type (Total Calls) *</label>
            <select
              required
              value={feedbackType}
              onChange={(e) => setFeedbackType(e.target.value)}
            >
              <option value="">Select feedback type</option>
              {FEEDBACK_TYPES.map((type, idx) => (
                <option key={type} value={type}>
                  {idx + 1}) {type}
                </option>
              ))}
            </select>
          </div>

          <div className="ssup-form-group">
            <label className="ssup-form-label">Remarks</label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter call notes or customer commitment..."
            />
          </div>

          <div className="ssup-modal-footer">
            <button type="button" onClick={onClose} className="ssup-btn ssup-btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="ssup-btn ssup-btn-primary">
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? "Saving..." : "Save Feedback & Proceed"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
