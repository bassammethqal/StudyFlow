import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

function resolveApiUrl() {
  const env = (import.meta.env.VITE_API_URL || "").trim();
  if (env) {
    const clean = env.replace(/\/+$/, "");
    return clean.endsWith("/api") ? clean : `${clean}/api`;
  }
  if (typeof window !== "undefined" && window.location) {
    return "/api";
  }
  return "http://localhost:4000/api";
}

const API = resolveApiUrl();

async function api(path, opt = {}) {
  const token = localStorage.getItem("sf_token");
  try {
    const r = await fetch(API + path, {
      ...opt,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(opt.headers || {})
      }
    });
    if (r.status === 401) {
      const err = new Error("UNAUTHORIZED");
      err.status = 401;
      throw err;
    }
    if (!r.ok) {
      const x = await r.json().catch(() => ({ message: "حدث خطأ" }));
      throw new Error(x.message || "حدث خطأ في الخادم");
    }
    return r.status === 204 ? null : r.json();
  } catch (err) {
    throw err;
  }
}

// ==============================================================================
// In-App Custom Dialog & Notification System (RTL Design System)
// ==============================================================================

const UIContext = React.createContext({
  showToast: () => {},
  showSuccess: () => {},
  showError: () => {},
  showWarning: () => {},
  showInfo: () => {},
  askConfirm: () => {},
  askPrompt: () => {}
});

function useUI() {
  return React.useContext(UIContext);
}

function ToastItem({ toast, onDismiss }) {
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (!toast.duration || toast.duration <= 0) return;
    const intervalTime = 50;
    const step = (intervalTime / toast.duration) * 100;
    const timer = setInterval(() => {
      if (!isPaused) {
        setProgress((prev) => {
          if (prev <= step) {
            clearInterval(timer);
            onDismiss(toast.id);
            return 0;
          }
          return prev - step;
        });
      }
    }, intervalTime);
    return () => clearInterval(timer);
  }, [toast, isPaused, onDismiss]);

  const icon =
    toast.type === "success" ? "✓" :
    toast.type === "error" ? "✕" :
    toast.type === "warning" ? "⚠" : "ℹ";

  return (
    <div
      className={`sf-toast-item sf-toast-${toast.type}`}
      role={toast.type === "error" ? "alert" : "status"}
      aria-live={toast.type === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="sf-toast-content">
        <span className="sf-toast-icon" aria-hidden="true">{icon}</span>
        <span className="sf-toast-msg">{toast.message}</span>
      </div>
      <button
        type="button"
        className="sf-toast-close"
        onClick={() => onDismiss(toast.id)}
        aria-label="إغلاق التنبيه"
      >
        ✕
      </button>
      {toast.duration > 0 && (
        <div
          className="sf-toast-progress"
          style={{ width: `${progress}%` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

function ToastContainer({ toasts, onDismiss }) {
  if (!toasts || !toasts.length) return null;
  return (
    <div
      className="sf-toast-container"
      role="region"
      aria-label="الإشعارات والتنبيهات"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ConfirmModal({ config, onClose }) {
  const cancelBtnRef = React.useRef(null);
  const confirmBtnRef = React.useRef(null);

  useEffect(() => {
    if (!config) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        if (config.onCancel) config.onCancel();
      }
      if (e.key === "Tab") {
        const focusable = [cancelBtnRef.current, confirmBtnRef.current].filter(Boolean);
        if (focusable.length < 2) return;
        if (e.shiftKey && document.activeElement === focusable[0]) {
          e.preventDefault();
          focusable[1].focus();
        } else if (!e.shiftKey && document.activeElement === focusable[1]) {
          e.preventDefault();
          focusable[0].focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    setTimeout(() => {
      cancelBtnRef.current?.focus();
    }, 50);
    return () => window.removeEventListener("keydown", onKey);
  }, [config, onClose]);

  if (!config) return null;

  const isDanger = config.variant === "danger";
  const isWarning = config.variant === "warning";
  const isSuccess = config.variant === "success";
  const icon = isDanger ? "⚠️" : isWarning ? "⚠️" : isSuccess ? "✓" : "ℹ️";
  const badgeClass = isDanger ? "danger" : isWarning ? "warning" : isSuccess ? "success" : "primary";

  const handleConfirm = async () => {
    onClose();
    if (config.onConfirm) await config.onConfirm();
  };

  const handleCancel = () => {
    onClose();
    if (config.onCancel) config.onCancel();
  };

  return (
    <div
      className="modal-overlay"
      onClick={handleCancel}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      aria-describedby="confirm-modal-desc"
    >
      <div className="modal-card confirm-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="confirm-icon-title">
            <span className={`confirm-badge ${badgeClass}`} aria-hidden="true">
              {icon}
            </span>
            <h3 id="confirm-modal-title">{config.title || "تأكيد الإجراء"}</h3>
          </div>
          <button className="ghost close-modal" onClick={handleCancel} aria-label="إغلاق النافذة">
            ✕
          </button>
        </div>
        <div className="modal-body">
          <p id="confirm-modal-desc" className="confirm-modal-msg">
            {config.message}
          </p>
        </div>
        <div className="modal-foot">
          <button
            ref={cancelBtnRef}
            type="button"
            className="secondary-btn"
            onClick={handleCancel}
          >
            {config.cancelText || "إلغاء"}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            className={isDanger ? "danger-btn" : isWarning ? "warning-btn" : "primary"}
            onClick={handleConfirm}
          >
            {config.confirmText || "تأكيد"}
          </button>
        </div>
      </div>
    </div>
  );
}

function PromptModal({ config, onClose }) {
  const [val, setVal] = useState(config?.defaultValue || "");
  const inputRef = React.useRef(null);
  const cancelBtnRef = React.useRef(null);
  const submitBtnRef = React.useRef(null);

  useEffect(() => {
    if (config) {
      setVal(config.defaultValue || "");
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [config]);

  useEffect(() => {
    if (!config) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        if (config.onCancel) config.onCancel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [config, onClose]);

  if (!config) return null;

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    onClose();
    if (config.onConfirm) config.onConfirm(val);
  };

  const handleCancel = () => {
    onClose();
    if (config.onCancel) config.onCancel();
  };

  return (
    <div
      className="modal-overlay"
      onClick={handleCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompt-modal-title"
      aria-describedby="prompt-modal-desc"
    >
      <div className="modal-card confirm-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="confirm-icon-title">
            <span className="confirm-badge primary" aria-hidden="true">
              ✏️
            </span>
            <h3 id="prompt-modal-title">{config.title || "إدخال نص"}</h3>
          </div>
          <button className="ghost close-modal" onClick={handleCancel} aria-label="إغلاق النافذة">
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {config.message && (
              <p id="prompt-modal-desc" className="confirm-modal-msg">
                {config.message}
              </p>
            )}
            <input
              ref={inputRef}
              type={config.inputType || "text"}
              value={val}
              onChange={(e) => setVal(e.target.value)}
              placeholder={config.placeholder || ""}
              style={{ width: "100%", marginTop: "6px" }}
            />
          </div>
          <div className="modal-foot">
            <button
              ref={cancelBtnRef}
              type="button"
              className="secondary-btn"
              onClick={handleCancel}
            >
              {config.cancelText || "إلغاء"}
            </button>
            <button
              ref={submitBtnRef}
              type="submit"
              className="primary"
            >
              {config.confirmText || "موافق"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [promptDialog, setPromptDialog] = useState(null);

  const showToast = React.useCallback((message, type = "info", duration = 3500) => {
    if (!message) return;
    let inferredType = type;
    if (type === "info") {
      const text = String(message);
      if (text.includes("✓") || text.includes("نجاح") || text.includes("أحسنت") || text.startsWith("تم ") || text.startsWith("تمت ")) {
        inferredType = "success";
      } else if (text.includes("خطأ") || text.includes("فشل") || text.includes("غير صحيحة") || text.toLowerCase().includes("error")) {
        inferredType = "error";
      } else if (text.includes("الرجاء") || text.includes("يجب") || text.includes("مطلوب") || text.includes("أولاً")) {
        inferredType = "warning";
      }
    }

    const id = Date.now() + Math.random();
    setToasts((prev) => {
      const next = [...prev, { id, message: String(message), type: inferredType, duration }];
      return next.slice(-5);
    });

    return id;
  }, []);

  const showSuccess = React.useCallback((msg, dur) => showToast(msg, "success", dur), [showToast]);
  const showError = React.useCallback((msg, dur) => showToast(msg, "error", dur), [showToast]);
  const showWarning = React.useCallback((msg, dur) => showToast(msg, "warning", dur), [showToast]);
  const showInfo = React.useCallback((msg, dur) => showToast(msg, "info", dur), [showToast]);

  const dismissToast = React.useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const askConfirm = React.useCallback(({
    title,
    message,
    confirmText = "تأكيد",
    cancelText = "إلغاء",
    variant = "danger",
    onConfirm,
    onCancel
  }) => {
    setConfirmDialog({
      title,
      message,
      confirmText,
      cancelText,
      variant,
      onConfirm,
      onCancel
    });
  }, []);

  const closeConfirm = React.useCallback(() => {
    setConfirmDialog(null);
  }, []);

  const askPrompt = React.useCallback(({
    title,
    message,
    defaultValue = "",
    placeholder = "",
    confirmText = "موافق",
    cancelText = "إلغاء",
    inputType = "text",
    onConfirm,
    onCancel
  }) => {
    setPromptDialog({
      title,
      message,
      defaultValue,
      placeholder,
      confirmText,
      cancelText,
      inputType,
      onConfirm,
      onCancel
    });
  }, []);

  const closePrompt = React.useCallback(() => {
    setPromptDialog(null);
  }, []);

  // Safety net: override native alert, confirm, and prompt to avoid any browser dialogs
  useEffect(() => {
    window.alert = (msg) => {
      showToast(String(msg), "warning");
    };

    window.confirm = (msg) => {
      console.warn("Blocked native window.confirm call:", msg);
      showToast(String(msg), "warning");
      return false;
    };

    window.prompt = (msg) => {
      console.warn("Blocked native window.prompt call:", msg);
      showToast(String(msg), "warning");
      return null;
    };
  }, [showToast]);

  return (
    <UIContext.Provider
      value={{
        showToast,
        showSuccess,
        showError,
        showWarning,
        showInfo,
        askConfirm,
        askPrompt
      }}
    >
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <ConfirmModal config={confirmDialog} onClose={closeConfirm} />
      <PromptModal config={promptDialog} onClose={closePrompt} />
    </UIContext.Provider>
  );
}

const priorityLabel = { high: "عالية", medium: "متوسطة", low: "منخفضة" };
const ARABIC_DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function getTodayArabicDay() {
  const dayIndex = new Date().getDay(); // 0 is Sunday
  return ARABIC_DAYS[dayIndex];
}

function getTodayIsoDate() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getRelativeDateStr(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTaskDateStatus(dueDate, done) {
  if (!dueDate) return null;
  const today = getTodayIsoDate();
  const tomorrow = getRelativeDateStr(1);
  if (done) {
    return { type: "normal", text: dueDate };
  }
  if (dueDate < today) {
    const d1 = new Date(today);
    const d2 = new Date(dueDate);
    const diffDays = Math.max(1, Math.round((d1 - d2) / (1000 * 60 * 60 * 24)));
    return {
      type: "overdue",
      text: diffDays === 1 ? "متأخرة منذ يوم ⚠️" : diffDays === 2 ? "متأخرة منذ يومين ⚠️" : `متأخرة منذ ${diffDays} أيام ⚠️`
    };
  }
  if (dueDate === today) {
    return { type: "today", text: "تُستحق اليوم 📅" };
  }
  if (dueDate === tomorrow) {
    return { type: "tomorrow", text: "تُستحق غداً" };
  }
  return { type: "future", text: dueDate };
}

function formatTime12(timeStr) {
  if (!timeStr) return "";
  const parts = timeStr.split(":");
  let h = parseInt(parts[0], 10);
  const m = parts[1] || "00";
  const ampm = h >= 12 ? "م" : "ص";
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${m} ${ampm}`;
}

function playChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playTone = (freq, start, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };
    playTone(523.25, now, 0.5);        // C5
    playTone(659.25, now + 0.15, 0.5); // E5
    playTone(783.99, now + 0.3, 0.8);  // G5
  } catch (e) {
    console.warn("Audio chime:", e);
  }
}

// ==============================================================================
// Web Audio API Ambient Focus Sound Engine (Rain, Fire, Alpha 10Hz)
// ==============================================================================
const ambientEngine = {
  ctx: null,
  masterGain: null,
  nodes: [],
  intervals: [],

  stop() {
    this.intervals.forEach((id) => clearInterval(id));
    this.intervals = [];
    this.nodes.forEach((n) => {
      try {
        if (typeof n.stop === "function") n.stop();
        n.disconnect();
      } catch {}
    });
    this.nodes = [];
  },

  setVolume(val) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.05);
    }
  },

  play(type, volume = 0.45) {
    this.stop();
    if (!type) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }

      const ctx = this.ctx;
      const master = ctx.createGain();
      master.gain.setValueAtTime(volume, ctx.currentTime);
      master.connect(ctx.destination);
      this.masterGain = master;
      this.nodes.push(master);

      if (type === "rain") {
        // Pink-ish noise buffer for natural steady rain
        const bufferSize = ctx.sampleRate * 3;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
          b6 = white * 0.115926;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 1100;

        noise.connect(filter);
        filter.connect(master);
        noise.start();
        this.nodes.push(noise, filter);
      } else if (type === "fire") {
        // Warm brown noise hearth rumble
        const bufferSize = ctx.sampleRate * 3;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 1.8;
        }
        const rumble = ctx.createBufferSource();
        rumble.buffer = buffer;
        rumble.loop = true;

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = "lowpass";
        lowpass.frequency.value = 260;

        rumble.connect(lowpass);
        lowpass.connect(master);
        rumble.start();
        this.nodes.push(rumble, lowpass);

        // Periodic gentle crackle pop every ~10 seconds
        const crackleInterval = setInterval(() => {
          if (!this.ctx || !this.masterGain) return;
          const popDur = 0.025 + Math.random() * 0.03;
          const popBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * popDur), ctx.sampleRate);
          const popData = popBuf.getChannelData(0);
          for (let i = 0; i < popData.length; i++) {
            popData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (popData.length * 0.25));
          }
          const popSrc = ctx.createBufferSource();
          popSrc.buffer = popBuf;
          const hp = ctx.createBiquadFilter();
          hp.type = "highpass";
          hp.frequency.value = 1400 + Math.random() * 900;
          const popGain = ctx.createGain();
          popGain.gain.value = 0.12 + Math.random() * 0.12;
          popSrc.connect(hp);
          hp.connect(popGain);
          popGain.connect(master);
          popSrc.start();
        }, 10000);
        this.intervals.push(crackleInterval);
      } else if (type === "alpha10") {
        // 10 Hz Alpha Binaural Beats (200 Hz Left, 210 Hz Right)
        const oscLeft = ctx.createOscillator();
        const oscRight = ctx.createOscillator();
        oscLeft.type = "sine";
        oscRight.type = "sine";
        oscLeft.frequency.value = 200;
        oscRight.frequency.value = 210;

        const alphaGain = ctx.createGain();
        alphaGain.gain.value = 0.28;

        if (typeof ctx.createStereoPanner === "function") {
          const panL = ctx.createStereoPanner();
          const panR = ctx.createStereoPanner();
          panL.pan.value = -1;
          panR.pan.value = 1;
          oscLeft.connect(panL);
          oscRight.connect(panR);
          panL.connect(alphaGain);
          panR.connect(alphaGain);
          this.nodes.push(panL, panR);
        } else {
          oscLeft.connect(alphaGain);
          oscRight.connect(alphaGain);
        }

        alphaGain.connect(master);
        oscLeft.start();
        oscRight.start();
        this.nodes.push(oscLeft, oscRight, alphaGain);
      }
    } catch (e) {
      console.warn("Ambient sound error:", e);
    }
  }
};

function Auth({ onLogin }) {
  const { showToast } = useUI();
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [err, setErr] = useState("");
  const [success, setSuccess] = useState("");
  const [devCode, setDevCode] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const emailParam = params.get("email");
    const codeParam = params.get("code");
    if (emailParam) setResetEmail(emailParam);
    if (codeParam) setResetCode(codeParam);
    if (emailParam && codeParam) {
      setMode("reset");
    }
  }, []);

  function switchMode(newMode) {
    setMode(newMode);
    setErr("");
    setSuccess("");
    setDevCode("");
  }

  async function handleAuth() {
    if (mode === "register" && !f.name.trim()) {
      setErr("الرجاء إدخال الاسم الكامل");
      showToast("الرجاء إدخال الاسم الكامل", "warning");
      return;
    }
    if (!f.email.trim()) {
      setErr("الرجاء إدخال البريد الإلكتروني");
      showToast("الرجاء إدخال البريد الإلكتروني", "warning");
      return;
    }
    if (!f.password) {
      setErr("الرجاء إدخال كلمة المرور");
      showToast("الرجاء إدخال كلمة المرور", "warning");
      return;
    }
    if (mode === "register" && f.password.length < 6) {
      setErr("كلمة المرور يجب ألا تقل عن 6 أحرف");
      showToast("كلمة المرور يجب ألا تقل عن 6 أحرف", "warning");
      return;
    }
    setErr("");
    setSuccess("");
    setBusy(true);
    try {
      const endpoint = mode === "register" ? "/auth/register" : "/auth/login";
      const x = await api(endpoint, {
        method: "POST",
        body: JSON.stringify(f)
      });
      localStorage.setItem("sf_token", x.token);
      localStorage.setItem("sf_user", JSON.stringify(x.user));
      showToast(
        mode === "register"
          ? "تم إنشاء الحساب بنجاح! مرحباً بك في StudyFlow 🎉"
          : `مرحباً بك مجدداً، ${x.user?.name || ""}! 👋`,
        "success"
      );
      onLogin(x.user);
    } catch (e) {
      setErr(e.message);
      showToast(e.message || "حدث خطأ في المصادقة", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotPassword() {
    if (!resetEmail.trim()) {
      setErr("الرجاء إدخال البريد الإلكتروني");
      showToast("الرجاء إدخال البريد الإلكتروني", "warning");
      return;
    }
    setErr("");
    setSuccess("");
    setDevCode("");
    setBusy(true);
    try {
      const res = await api("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: resetEmail.trim() })
      });
      setSuccess(res.message);
      showToast(res.message || "تم إرسال رمز التحقق بنجاح ✓", "success");
      if (res.devCode) {
        setDevCode(res.devCode);
        setResetCode(res.devCode);
      }
      setMode("reset");
    } catch (e) {
      setErr(e.message);
      showToast(e.message || "تعذر إرسال رمز التحقق", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword() {
    if (!resetEmail.trim() || !resetCode.trim() || !newPassword) {
      setErr("الرجاء إدخال البريد الإلكتروني ورمز التحقق وكلمة المرور الجديدة");
      showToast("الرجاء إدخال البريد الإلكتروني ورمز التحقق وكلمة المرور الجديدة", "warning");
      return;
    }
    if (newPassword.length < 6) {
      setErr("كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف");
      showToast("كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف", "warning");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErr("كلمتا المرور غير متطابقتين");
      showToast("كلمتا المرور غير متطابقتين", "warning");
      return;
    }
    setErr("");
    setSuccess("");
    setBusy(true);
    try {
      const res = await api("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email: resetEmail.trim(),
          code: resetCode.trim(),
          newPassword
        })
      });
      setSuccess(res.message);
      showToast(res.message || "تم تغيير كلمة المرور بنجاح! يمكنك الآن تسجيل الدخول ✓", "success");
      setF({ ...f, email: resetEmail, password: "" });
      setMode("login");
    } catch (e) {
      setErr(e.message);
      showToast(e.message || "تعذر إعادة تعيين كلمة المرور", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="authbox">
        <div style={{ textAlign: "center", marginBottom: "22px" }}>
          <div className="eyebrow" style={{ justifyContent: "center", marginBottom: "6px" }}>
            STUDENT OS // v4.1
          </div>
          <div className="brand" style={{ fontSize: "28px", alignItems: "center" }}>Study<span>Flow</span></div>
        </div>

        {mode === "login" && (
          <>
            <p>منصة دراسية متكاملة تساعدك على تنظيم يومك ومتابعة تقدمك بذكاء.</p>
            {success && <div className="success-msg">{success}</div>}
            <input
              placeholder="البريد الإلكتروني"
              type="email"
              value={f.email}
              onChange={(e) => setF({ ...f, email: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && handleAuth()}
            />
            <input
              type="password"
              placeholder="كلمة المرور"
              value={f.password}
              onChange={(e) => setF({ ...f, password: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && handleAuth()}
            />
            {err && <div className="err">{err}</div>}
            <button className="primary wide" disabled={busy} onClick={handleAuth}>
              {busy ? "جارٍ تسجيل الدخول..." : "تسجيل الدخول"}
            </button>
            <div className="auth-links">
              <button
                className="link"
                onClick={() => {
                  setResetEmail(f.email);
                  switchMode("forgot");
                }}
              >
                هل نسيت كلمة المرور؟
              </button>
              <button className="link" onClick={() => switchMode("register")}>
                إنشاء حساب جديد
              </button>
            </div>
          </>
        )}

        {mode === "register" && (
          <>
            <p>أنشئ حسابك وابدأ تنظيم دراستك، ومحاضراتك، وجلسات تركيزك اليومية.</p>
            <input
              autoFocus
              placeholder="الاسم الكامل"
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && handleAuth()}
            />
            <input
              placeholder="البريد الإلكتروني"
              type="email"
              value={f.email}
              onChange={(e) => setF({ ...f, email: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && handleAuth()}
            />
            <input
              type="password"
              placeholder="كلمة المرور (6 أحرف على الأقل)"
              value={f.password}
              onChange={(e) => setF({ ...f, password: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && handleAuth()}
            />
            {err && <div className="err">{err}</div>}
            <button className="primary wide" disabled={busy} onClick={handleAuth}>
              {busy ? "جارٍ إنشاء الحساب..." : "إنشاء حساب"}
            </button>
            <div className="auth-links">
              <button className="link" onClick={() => switchMode("login")}>
                لدي حساب بالفعل (تسجيل الدخول)
              </button>
            </div>
          </>
        )}

        {mode === "forgot" && (
          <>
            <h3>استعادة كلمة المرور</h3>
            <p>أدخل بريدك الإلكتروني وسنرسل لك رمز تحقق لتغيير كلمة المرور.</p>
            <input
              autoFocus
              placeholder="البريد الإلكتروني"
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleForgotPassword()}
            />
            {err && <div className="err">{err}</div>}
            <button className="primary wide" disabled={busy} onClick={handleForgotPassword}>
              {busy ? "جارٍ إرسال الرمز..." : "إرسال رمز التحقق"}
            </button>
            <div className="auth-links">
              <button className="link" onClick={() => switchMode("login")}>
                ← العودة لتسجيل الدخول
              </button>
            </div>
          </>
        )}

        {mode === "reset" && (
          <>
            <h3>تغيير كلمة المرور</h3>
            <p>أدخل رمز التحقق المكون من 6 أرقام وكلمة المرور الجديدة.</p>
            {success && <div className="success-msg">{success}</div>}
            {devCode && (
              <div className="dev-notice">
                💡 <b>رمز التحقق:</b> {devCode}
              </div>
            )}
            <input
              placeholder="البريد الإلكتروني"
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
            />
            <input
              placeholder="رمز التحقق (6 أرقام)"
              value={resetCode}
              maxLength={6}
              onChange={(e) => setResetCode(e.target.value)}
              style={{ letterSpacing: "4px", textAlign: "center", fontWeight: "bold", fontSize: "16px" }}
            />
            <input
              type="password"
              placeholder="كلمة المرور الجديدة (6 أحرف على الأقل)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <input
              type="password"
              placeholder="تأكيد كلمة المرور الجديدة"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleResetPassword()}
            />
            {err && <div className="err">{err}</div>}
            <button className="primary wide" disabled={busy} onClick={handleResetPassword}>
              {busy ? "جارٍ تحديث كلمة المرور..." : "تأكيد وتغيير كلمة المرور"}
            </button>
            <div className="auth-links">
              <button className="link" onClick={() => switchMode("forgot")}>
                إعادة إرسال رمز جديد
              </button>
              <button className="link" onClick={() => switchMode("login")}>
                إلغاء والعودة
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ==============================================================================
// 3D Glass & Tactical Vector Icons System
// ==============================================================================

function IconDashboard3D() {
  return (
    <svg className="icon-3d" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="dbTop" x1="16" y1="2" x2="16" y2="14" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A5B4FC" />
          <stop offset="1" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id="dbLeft" x1="4" y1="10" x2="16" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="1" stopColor="#312E81" />
        </linearGradient>
        <linearGradient id="dbRight" x1="28" y1="10" x2="16" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#4338CA" />
        </linearGradient>
      </defs>
      <path d="M16 3L28 9.5L16 16L4 9.5L16 3Z" fill="url(#dbTop)" />
      <path d="M4 9.5L16 16V28L4 21.5V9.5Z" fill="url(#dbLeft)" />
      <path d="M16 16L28 9.5V21.5L16 28V16Z" fill="url(#dbRight)" />
      <path d="M16 3L28 9.5L16 16L4 9.5L16 3Z" stroke="rgba(255,255,255,0.5)" strokeWidth="0.8" />
      <circle cx="16" cy="9.5" r="2.5" fill="#FFFFFF" opacity="0.9" />
    </svg>
  );
}

function IconTasks3D() {
  return (
    <svg className="icon-3d" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="taskBoard" x1="5" y1="5" x2="27" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1E293B" />
          <stop offset="1" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="taskSheet" x1="7" y1="8" x2="25" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id="taskCheck" x1="15" y1="15" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34D399" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect x="5" y="5" width="22" height="24" rx="4" fill="url(#taskBoard)" />
      <rect x="5" y="5" width="22" height="24" rx="4" stroke="rgba(255,255,255,0.18)" strokeWidth="0.8" />
      <rect x="7.5" y="8" width="17" height="19" rx="2.5" fill="url(#taskSheet)" />
      <rect x="11" y="3" width="10" height="4.5" rx="1.5" fill="#94A3B8" stroke="#475569" strokeWidth="0.8" />
      <circle cx="16" cy="5.2" r="1.2" fill="#334155" />
      <rect x="10" y="12" width="12" height="1.8" rx="0.9" fill="#94A3B8" opacity="0.6" />
      <rect x="10" y="16" width="7" height="1.8" rx="0.9" fill="#94A3B8" opacity="0.6" />
      <circle cx="21" cy="21" r="6" fill="url(#taskCheck)" />
      <path d="M18.5 21L20.2 22.8L23.8 19.2" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconSubjects3D() {
  return (
    <svg className="icon-3d" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bookBottom" x1="4" y1="18" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3B82F6" />
          <stop offset="1" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="bookTop" x1="6" y1="8" x2="26" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <path d="M6 19L26 15V22L6 26V19Z" fill="url(#bookBottom)" />
      <path d="M6 19L26 15L24 13L4 17L6 19Z" fill="#60A5FA" />
      <path d="M26 15L27 16V22L26 22V15Z" fill="#CBD5E1" />
      <path d="M5 11L25 7V14L5 18V11Z" fill="url(#bookTop)" />
      <path d="M5 11L25 7L23 5L3 9L5 11Z" fill="#A78BFA" />
      <path d="M25 7L26 8V14L25 14V7Z" fill="#FFFFFF" />
      <path d="M12 9V17L14.5 15.2L17 17V8" fill="#F59E0B" />
    </svg>
  );
}

function IconSchedule3D() {
  return (
    <svg className="icon-3d" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="calBg" x1="5" y1="7" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id="calHeader" x1="5" y1="5" x2="27" y2="12" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EF4444" />
          <stop offset="1" stopColor="#B91C1C" />
        </linearGradient>
      </defs>
      <rect x="5" y="7" width="22" height="21" rx="4" fill="url(#calBg)" />
      <rect x="5" y="7" width="22" height="21" rx="4" stroke="rgba(0,0,0,0.12)" strokeWidth="0.8" />
      <path d="M5 11C5 8.79086 6.79086 7 9 7H23C25.2091 7 27 8.79086 27 11V13H5V11Z" fill="url(#calHeader)" />
      <rect x="9" y="3.5" width="2.5" height="5" rx="1.25" fill="#475569" stroke="#94A3B8" strokeWidth="0.6" />
      <rect x="20.5" y="3.5" width="2.5" height="5" rx="1.25" fill="#475569" stroke="#94A3B8" strokeWidth="0.6" />
      <circle cx="10" cy="17" r="1.5" fill="#94A3B8" />
      <circle cx="16" cy="17" r="1.5" fill="#94A3B8" />
      <circle cx="22" cy="17" r="1.5" fill="#94A3B8" />
      <circle cx="10" cy="22" r="1.5" fill="#94A3B8" />
      <rect x="13.5" y="19.5" width="5" height="5" rx="1.5" fill="#6366F1" />
      <circle cx="22" cy="22" r="1.5" fill="#94A3B8" />
    </svg>
  );
}

function IconFocus3D() {
  return (
    <svg className="icon-3d" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="stopwatchRim" x1="4" y1="6" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E2E8F0" />
          <stop offset="0.5" stopColor="#94A3B8" />
          <stop offset="1" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="stopwatchFace" x1="7" y1="9" x2="25" y2="27" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0F172A" />
          <stop offset="1" stopColor="#1E293B" />
        </linearGradient>
      </defs>
      <rect x="14" y="2" width="4" height="4" rx="1" fill="#94A3B8" />
      <rect x="13" y="1" width="6" height="2" rx="0.8" fill="#CBD5E1" />
      <rect x="22.5" y="4.5" width="3" height="3" rx="0.8" transform="rotate(35 22.5 4.5)" fill="#94A3B8" />
      <circle cx="16" cy="18" r="12" fill="url(#stopwatchRim)" />
      <circle cx="16" cy="18" r="9.5" fill="url(#stopwatchFace)" />
      <circle cx="16" cy="18" r="7.5" stroke="#38BDF8" strokeWidth="1" strokeDasharray="3 2" opacity="0.6" />
      <line x1="16" y1="18" x2="16" y2="12" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="16" y1="18" x2="20" y2="18" stroke="#38BDF8" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="16" cy="18" r="1.8" fill="#FFFFFF" />
    </svg>
  );
}

function IconStats3D() {
  return (
    <svg className="icon-3d" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bar1" x1="6" y1="18" x2="11" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" />
          <stop offset="1" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="bar2" x1="13" y1="12" x2="18" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#818CF8" />
          <stop offset="1" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id="bar3" x1="20" y1="6" x2="25" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34D399" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect x="5" y="19" width="6" height="9" rx="1.5" fill="url(#bar1)" />
      <path d="M5 20.5L8 19L11 20.5L8 22L5 20.5Z" fill="#BAE6FD" />
      <rect x="13" y="13" width="6" height="15" rx="1.5" fill="url(#bar2)" />
      <path d="M13 14.5L16 13L19 14.5L16 16L13 14.5Z" fill="#C7D2FE" />
      <rect x="21" y="7" width="6" height="21" rx="1.5" fill="url(#bar3)" />
      <path d="M21 8.5L24 7L27 8.5L24 10L21 8.5Z" fill="#A7F3D0" />
      <path d="M6 16L14 10L23 4" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 4H23V8" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconProfile3D() {
  return (
    <svg className="icon-3d" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="profHead" x1="10" y1="4" x2="22" y2="16" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F472B6" />
          <stop offset="1" stopColor="#DB2777" />
        </linearGradient>
        <linearGradient id="profBody" x1="6" y1="16" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#818CF8" />
          <stop offset="1" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="14" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
      <circle cx="16" cy="10" r="5" fill="url(#profHead)" />
      <circle cx="14.5" cy="8.5" r="1.5" fill="#FFFFFF" opacity="0.6" />
      <path d="M6.5 25C6.5 20.5 10.5 17 16 17C21.5 17 25.5 20.5 25.5 25C25.5 26.5 24 27.5 22.5 27.5H9.5C8 27.5 6.5 26.5 6.5 25Z" fill="url(#profBody)" />
      <path d="M8 24C9.5 20 12.5 18 16 18C19.5 18 22.5 20 24 24" stroke="rgba(255,255,255,0.3)" strokeWidth="0.8" />
    </svg>
  );
}

function Icon3D({ name }) {
  switch (name) {
    case "dashboard":
      return <IconDashboard3D />;
    case "tasks":
      return <IconTasks3D />;
    case "subjects":
      return <IconSubjects3D />;
    case "schedule":
      return <IconSchedule3D />;
    case "focus":
      return <IconFocus3D />;
    case "stats":
      return <IconStats3D />;
    case "profile":
      return <IconProfile3D />;
    default:
      return <IconDashboard3D />;
  }
}

function App({ user, onLogout }) {
  const { showToast, askConfirm } = useUI();
  const [currentUser, setCurrentUser] = useState(user);
  const [page, setPage] = useState("dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [stats, setStats] = useState({});
  const [profile, setProfile] = useState(null);
  const [dark, setDark] = useState(localStorage.getItem("sf_dark") === "1");
  const [loading, setLoading] = useState(true);

  // Task form state
  const [task, setTask] = useState({
    name: "",
    tag: "عام",
    priority: "medium",
    dueDate: "",
    estimatedMinutes: 30,
    subjectId: ""
  });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [editingTask, setEditingTask] = useState(null);

  // Subject form & edit modal state
  const [subject, setSubject] = useState({ name: "", code: "", progress: 0 });
  const [editingSubject, setEditingSubject] = useState(null);

  // Schedule form & edit modal state
  const [sch, setSch] = useState({
    subject: "",
    day: getTodayArabicDay(),
    startTime: "09:00",
    endTime: "10:30",
    room: ""
  });
  const [editingSchedule, setEditingSchedule] = useState(null);

  // Profile edit states
  const [editName, setEditName] = useState(user.name);
  const [pwdForm, setPwdForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });

  // Focus Pomodoro states
  const [focusMode, setFocusMode] = useState("pomodoro"); // pomodoro | shortBreak | longBreak
  const [focusMinutes, setFocusMinutes] = useState(25); // user-selected focus minutes
  const [breakMinutes, setBreakMinutes] = useState(5); // user-selected break minutes
  const [totalSessions, setTotalSessions] = useState(4); // number of sessions
  const [currentSession, setCurrentSession] = useState(1); // active session index
  const [focusDuration, setFocusDuration] = useState(25); // active timer duration in minutes
  const [sec, setSec] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [focusSubjectId, setFocusSubjectId] = useState("");
  const [focusTaskId, setFocusTaskId] = useState("");
  const [ambientSound, setAmbientSound] = useState(null); // null | 'rain' | 'fire' | 'alpha10'
  const [ambientVolume, setAmbientVolume] = useState(0.45);

  useEffect(() => {
    return () => ambientEngine.stop();
  }, []);

  function toggleAmbientSound(type) {
    if (ambientSound === type) {
      ambientEngine.stop();
      setAmbientSound(null);
    } else {
      ambientEngine.play(type, ambientVolume);
      setAmbientSound(type);
    }
  }

  function handleAmbientVolume(val) {
    const num = Number(val);
    setAmbientVolume(num);
    ambientEngine.setVolume(num);
  }

  const load = async () => {
    try {
      const [a, b, c, d, e] = await Promise.all([
        api("/tasks"),
        api("/subjects"),
        api("/schedule"),
        api("/profile"),
        api("/stats")
      ]);
      setTasks(a);
      setSubjects(b);
      setSchedule(c);
      setProfile(d);
      setStats(e);
      if (d?.name) {
        setEditName(d.name);
        setCurrentUser((prev) => ({ ...prev, name: d.name }));
      }
    } catch (err) {
      if (err.status === 401 || err.message === "UNAUTHORIZED") {
        onLogout();
      } else {
        showToast(err.message || "تعذر الاتصال بالخادم", "error");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Synchronize document.body with dark mode
  useEffect(() => {
    if (dark) {
      document.body.classList.add("dark");
    } else {
      document.body.classList.remove("dark");
    }
  }, [dark]);

  // Keyboard accessibility: close open modals on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (editingSubject) setEditingSubject(null);
        if (editingSchedule) setEditingSchedule(null);
        if (editingTask) setEditingTask(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editingSubject, editingSchedule, editingTask]);

  // Pomodoro countdown effect
  useEffect(() => {
    if (!running) return;
    const x = setInterval(() => {
      setSec((s) => {
        if (s <= 1) {
          setRunning(false);
          playChime();
          handleFocusSessionComplete();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(x);
  }, [running, focusMode, focusDuration, focusMinutes, breakMinutes, totalSessions, currentSession, focusSubjectId, focusTaskId]);

  async function handleFocusSessionComplete() {
    if (focusMode === "pomodoro") {
      try {
        await api("/focus", {
          method: "POST",
          body: JSON.stringify({
            durationMinutes: focusDuration,
            subjectId: focusSubjectId ? Number(focusSubjectId) : null,
            taskId: focusTaskId ? Number(focusTaskId) : null,
            markTaskDone: false
          })
        });
        refreshStats();
      } catch (e) {
        console.error("Focus log error:", e);
        showToast("تعذر تسجيل وقت التركيز: " + (e.message || "خطأ غير متوقع"), "error");
      }

      if (currentSession < totalSessions) {
        showToast(
          `🎉 اكتملت الجلسة ${currentSession} من ${totalSessions}! حان وقت الاستراحة (${breakMinutes} دقيقة) ☕`,
          "success"
        );
        setFocusMode("shortBreak");
        setFocusDuration(breakMinutes);
        setSec(breakMinutes * 60);
      } else {
        showToast(
          `🏆 رائع! أتممت جميع الجلسات (${totalSessions} جلسات) بنجاح!`,
          "success"
        );
        setCurrentSession(1);
        setFocusDuration(focusMinutes);
        setSec(focusMinutes * 60);
      }
    } else {
      const nextSession = Math.min(totalSessions, currentSession + 1);
      setCurrentSession(nextSession);
      setFocusMode("pomodoro");
      setFocusDuration(focusMinutes);
      setSec(focusMinutes * 60);
      showToast(`☕ انتهت الاستراحة! ابدأ الجلسة ${nextSession} من ${totalSessions} 🎯`, "info");
    }
  }

  function changeFocusMode(mode, defaultMins) {
    setRunning(false);
    setFocusMode(mode);
    const mins = mode === "pomodoro" ? focusMinutes : mode === "shortBreak" ? breakMinutes : defaultMins;
    setFocusDuration(mins);
    setSec(mins * 60);
  }

  function setCustomFocusDuration(mins) {
    const valid = Math.max(1, Math.min(180, Number(mins) || 25));
    setRunning(false);
    setFocusMinutes(valid);
    if (focusMode === "pomodoro") {
      setFocusDuration(valid);
      setSec(valid * 60);
    }
  }

  function setCustomBreakDuration(mins) {
    const valid = Math.max(1, Math.min(60, Number(mins) || 5));
    setRunning(false);
    setBreakMinutes(valid);
    if (focusMode === "shortBreak") {
      setFocusDuration(valid);
      setSec(valid * 60);
    }
  }

  function note(x, type = "info") {
    showToast(x, type);
  }

  function go(p) {
    setPage(p);
  }

  async function refreshStats() {
    try {
      const [s, p] = await Promise.all([api("/stats"), api("/profile")]);
      setStats(s);
      setProfile(p);
    } catch {}
  }

  // --- Task Handlers ---
  async function addTask() {
    if (!task.name.trim()) return showToast("اكتب اسم المهمة أولاً", "warning");
    try {
      const x = await api("/tasks", {
        method: "POST",
        body: JSON.stringify({
          ...task,
          estimatedMinutes: Number(task.estimatedMinutes) || 30,
          subjectId: task.subjectId ? Number(task.subjectId) : null
        })
      });
      setTasks([x, ...tasks]);
      setTask({
        name: "",
        tag: "عام",
        priority: "medium",
        dueDate: "",
        estimatedMinutes: 30,
        subjectId: ""
      });
      showToast("تمت إضافة المهمة بنجاح ✓", "success");
      refreshStats();
    } catch (e) {
      showToast(e.message || "تعذر إضافة المهمة", "error");
    }
  }

  async function toggle(t) {
    try {
      const x = await api("/tasks/" + t.id, {
        method: "PATCH",
        body: JSON.stringify({ done: !t.done })
      });
      setTasks(tasks.map((a) => (a.id === t.id ? x : a)));
      refreshStats();
      if (!t.done) {
        showToast("أحسنت! تم إكمال المهمة بنجاح 🎯", "success");
      } else {
        showToast("تمت إعادة تعيين المهمة كغير منجزة", "info");
      }
    } catch (e) {
      showToast(e.message || "تعذر تحديث حالة المهمة", "error");
    }
  }

  function removeTask(id) {
    askConfirm({
      title: "حذف المهمة",
      message: "هل أنت متأكد من حذف هذه المهمة نهائياً؟ لا يمكن التراجع عن هذا الإجراء.",
      confirmText: "نعم، احذف المهمة",
      cancelText: "إلغاء",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api("/tasks/" + id, { method: "DELETE" });
          setTasks(tasks.filter((x) => x.id !== id));
          showToast("تم حذف المهمة بنجاح ✓", "success");
          refreshStats();
        } catch (e) {
          showToast(e.message || "تعذر حذف المهمة", "error");
        }
      }
    });
  }

  function startEditTask(t) {
    setEditingTask({
      id: t.id,
      name: t.name,
      tag: t.tag || "عام",
      priority: t.priority || "medium",
      dueDate: t.dueDate || "",
      estimatedMinutes: t.estimatedMinutes || 30,
      subjectId: t.subjectId || ""
    });
  }

  async function updateTask() {
    if (!editingTask || !editingTask.name.trim()) return showToast("اكتب اسم المهمة أولاً", "warning");
    try {
      const x = await api("/tasks/" + editingTask.id, {
        method: "PATCH",
        body: JSON.stringify({
          name: editingTask.name,
          tag: editingTask.tag,
          priority: editingTask.priority,
          dueDate: editingTask.dueDate || null,
          estimatedMinutes: Number(editingTask.estimatedMinutes) || 30,
          subjectId: editingTask.subjectId ? Number(editingTask.subjectId) : null
        })
      });
      setTasks(tasks.map((a) => (a.id === editingTask.id ? x : a)));
      setEditingTask(null);
      showToast("تم تعديل المهمة بنجاح ✓", "success");
      refreshStats();
    } catch (e) {
      showToast(e.message || "تعذر تعديل المهمة", "error");
    }
  }

  function clearCompletedTasks() {
    if (done === 0) {
      showToast("لا توجد مهام مكتملة لمسحها", "info");
      return;
    }
    askConfirm({
      title: "مسح جميع المهام المكتملة",
      message: `هل تريد بالتأكيد مسح جميع المهام المكتملة (${done} مهمة) نهائياً؟`,
      confirmText: "مسح الكل",
      cancelText: "إلغاء",
      variant: "danger",
      onConfirm: async () => {
        try {
          const res = await api("/tasks", { method: "DELETE" });
          setTasks(tasks.filter((t) => !t.done));
          showToast(`تم مسح ${res?.removed || done} مهمة مكتملة بنجاح ✓`, "success");
          refreshStats();
        } catch (e) {
          showToast(e.message || "تعذر مسح المهام المكتملة", "error");
        }
      }
    });
  }

  // --- Subject Handlers ---
  async function addSubject() {
    if (!subject.name.trim()) return showToast("اكتب اسم المادة أولاً", "warning");
    try {
      const x = await api("/subjects", {
        method: "POST",
        body: JSON.stringify({
          name: subject.name.trim(),
          code: subject.code.trim(),
          progress: Number(subject.progress) || 0
        })
      });
      setSubjects([...subjects, { ...x, totalTasks: 0, completedTasks: 0, taskProgress: 0 }]);
      setSubject({ name: "", code: "", progress: 0 });
      showToast("تمت إضافة المادة الدراسية بنجاح ✓", "success");
      refreshStats();
    } catch (e) {
      showToast(e.message || "تعذر إضافة المادة", "error");
    }
  }

  function startEditSubject(s) {
    setEditingSubject({
      id: s.id,
      name: s.name,
      code: s.code || "",
      progress: s.progress || 0
    });
  }

  async function saveSubjectEdit() {
    if (!editingSubject || !editingSubject.name.trim()) return showToast("اسم المادة مطلوب", "warning");
    try {
      const x = await api("/subjects/" + editingSubject.id, {
        method: "PATCH",
        body: JSON.stringify({
          name: editingSubject.name.trim(),
          code: editingSubject.code.trim(),
          progress: Number(editingSubject.progress) || 0
        })
      });
      setSubjects(subjects.map((s) => (s.id === editingSubject.id ? { ...s, ...x } : s)));
      setEditingSubject(null);
      showToast("تم تعديل بيانات المادة بنجاح ✓", "success");
      refreshStats();
    } catch (e) {
      showToast(e.message || "تعذر تعديل المادة", "error");
    }
  }

  function removeSubject(id) {
    askConfirm({
      title: "حذف المادة الدراسية",
      message: "هل تريد حذف هذه المادة؟ ستظل المهام السابقة المرتبطة بها محفوظة بدون مادة.",
      confirmText: "نعم، احذف المادة",
      cancelText: "إلغاء",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api("/subjects/" + id, { method: "DELETE" });
          setSubjects(subjects.filter((x) => x.id !== id));
          setTasks(
            tasks.map((t) =>
              t.subjectId === id ? { ...t, subjectId: null, subjectName: null } : t
            )
          );
          refreshStats();
          showToast("تم حذف المادة بنجاح ✓", "success");
        } catch (e) {
          showToast(e.message || "تعذر حذف المادة", "error");
        }
      }
    });
  }

  // --- Schedule Handlers ---
  async function addSchedule() {
    if (!sch.subject.trim()) return showToast("اكتب أو اختر اسم المادة للحصة", "warning");
    if (sch.startTime >= sch.endTime) return showToast("وقت نهاية الحصة يجب أن يكون بعد وقت بدايتها", "warning");
    try {
      const x = await api("/schedule", {
        method: "POST",
        body: JSON.stringify(sch)
      });
      setSchedule([...schedule, x]);
      setSch({
        subject: "",
        day: sch.day,
        startTime: "09:00",
        endTime: "10:30",
        room: ""
      });
      showToast("تمت إضافة الحصة في الجدول بنجاح ✓", "success");
    } catch (e) {
      showToast(e.message || "تعذر إضافة الحصة", "error");
    }
  }

  function startEditSchedule(x) {
    setEditingSchedule({
      id: x.id,
      subject: x.subject,
      day: x.day,
      startTime: x.startTime,
      endTime: x.endTime,
      room: x.room || ""
    });
  }

  async function saveScheduleEdit() {
    if (!editingSchedule || !editingSchedule.subject.trim()) return showToast("اسم المادة مطلوب", "warning");
    if (editingSchedule.startTime >= editingSchedule.endTime) {
      return showToast("وقت نهاية الحصة يجب أن يكون بعد وقت بدايتها", "warning");
    }
    try {
      const res = await api("/schedule/" + editingSchedule.id, {
        method: "PATCH",
        body: JSON.stringify(editingSchedule)
      });
      setSchedule(schedule.map((x) => (x.id === editingSchedule.id ? res : x)));
      setEditingSchedule(null);
      showToast("تم تعديل بيانات الحصة بنجاح ✓", "success");
    } catch (e) {
      showToast(e.message || "تعذر تعديل بيانات الحصة", "error");
    }
  }

  function removeSchedule(id) {
    askConfirm({
      title: "حذف الحصة من الجدول",
      message: "هل أنت متأكد من حذف هذه الحصة من الجدول الأسبوعي؟",
      confirmText: "حذف الحصة",
      cancelText: "إلغاء",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api("/schedule/" + id, { method: "DELETE" });
          setSchedule(schedule.filter((x) => x.id !== id));
          showToast("تم حذف الحصة بنجاح ✓", "success");
        } catch (e) {
          showToast(e.message || "تعذر حذف الحصة", "error");
        }
      }
    });
  }

  // --- Profile Handlers ---
  async function saveProfile() {
    if (!editName.trim()) return showToast("الاسم مطلوب", "warning");
    try {
      const x = await api("/profile", {
        method: "PATCH",
        body: JSON.stringify({ name: editName.trim() })
      });
      setProfile({ ...profile, ...x });
      const u = { ...currentUser, name: x.name };
      setCurrentUser(u);
      localStorage.setItem("sf_user", JSON.stringify(u));
      showToast("تم تحديث الاسم بنجاح ✓", "success");
    } catch (e) {
      showToast(e.message || "تعذر تحديث الاسم", "error");
    }
  }

  async function handleChangePassword() {
    if (!pwdForm.currentPassword || !pwdForm.newPassword) {
      return showToast("الرجاء إدخال كلمة المرور الحالية والجديدة", "warning");
    }
    if (pwdForm.newPassword.length < 6) {
      return showToast("كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف", "warning");
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      return showToast("كلمتا المرور الجديدتان غير متطابقتين", "warning");
    }
    try {
      const res = await api("/profile/password", {
        method: "PATCH",
        body: JSON.stringify({
          currentPassword: pwdForm.currentPassword,
          newPassword: pwdForm.newPassword
        })
      });
      showToast(res.message || "تم تغيير كلمة المرور بنجاح ✓", "success");
      setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (e) {
      showToast(e.message || "تعذر تغيير كلمة المرور", "error");
    }
  }

  // Filtering tasks
  const todayStr = getTodayIsoDate();
  const done = tasks.filter((t) => t.done).length;

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === "open" && t.done) return false;
      if (filter === "done" && !t.done) return false;
      if (filter === "overdue" && (t.done || !t.dueDate || t.dueDate >= todayStr)) return false;
      if (filter === "today" && (t.done || t.dueDate !== todayStr)) return false;
      if (["high", "medium", "low"].includes(filter) && t.priority !== filter) return false;

      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        (t.name || "").toLowerCase().includes(q) ||
        (t.tag || "").toLowerCase().includes(q) ||
        (t.subjectName || "").toLowerCase().includes(q)
      );
    });
  }, [tasks, search, filter, todayStr]);

  const nav = [
    ["dashboard", "dashboard", "لوحة التحكم"],
    ["tasks", "tasks", "المهام"],
    ["subjects", "subjects", "المواد والمناهج"],
    ["schedule", "schedule", "الجدول الأسبوعي"],
    ["focus", "focus", "مؤقت التركيز"],
    ["stats", "stats", "التحليلات"],
    ["profile", "profile", "الملف الشخصي"]
  ];

  function handleLogout() {
    askConfirm({
      title: "تسجيل الخروج",
      message: "هل تريد بالتأكيد تسجيل الخروج من حسابك في StudyFlow؟",
      confirmText: "تسجيل الخروج",
      cancelText: "البقاء",
      variant: "danger",
      onConfirm: () => {
        onLogout();
        showToast("تم تسجيل الخروج بنجاح 👋", "info");
      }
    });
  }

  if (loading) return <div className="loading">جاري تجهيز StudyFlow...</div>;

  return (
    <div className={dark ? "app dark" : "app"}>
      <div
        className={`mobile-drawer-backdrop ${mobileNavOpen ? "open" : ""}`}
        onClick={() => setMobileNavOpen(false)}
        aria-hidden="true"
      />
      <aside className={mobileNavOpen ? "open" : ""}>
        <div className="aside-top-row">
          <div className="logo">
            Study<span>Flow</span>
            <small>Student OS</small>
          </div>
          <button
            className="mobile-drawer-close"
            onClick={() => setMobileNavOpen(false)}
            aria-label="إغلاق القائمة"
          >
            ✕
          </button>
        </div>
        <nav>
          {nav.map((n) => (
            <button
              key={n[0]}
              className={page === n[0] ? "active" : ""}
              onClick={() => {
                go(n[0]);
                setMobileNavOpen(false);
              }}
            >
              <b className="nav-icon-wrapper">
                <Icon3D name={n[1]} />
              </b>
              <span>{n[2]}</span>
            </button>
          ))}
        </nav>
        <div className="side">
          <div className="avatar mini">{currentUser.name ? currentUser.name[0] : "؟"}</div>
          <div>
            <b>{currentUser.name}</b>
            <small>{currentUser.email}</small>
          </div>
        </div>
      </aside>

      <main>
        <header>
          <div className="header-title-group">
            <button
              className="mobile-menu-btn"
              onClick={() => setMobileNavOpen(true)}
              aria-label="فتح القائمة"
            >
              ☰
            </button>
            <div>
              <div className="eyebrow">STUDYFLOW 4.1</div>
              <h1>
                {page === "dashboard"
                  ? `مرحباً، ${currentUser.name} 👋`
                  : nav.find((n) => n[0] === page)?.[2]}
              </h1>
              <small>
                {page === "dashboard"
                  ? "نظّم دراستك، وخلّ الإنجاز عادة يومية."
                  : "كل أدواتك الدراسية في مكان واحد بتنظيم واقعي."}
              </small>
            </div>
          </div>
          <div className="header-actions">
            <button
              className="ghost"
              title="الوضع الليلي"
              onClick={() => {
                setDark(!dark);
                localStorage.setItem("sf_dark", !dark ? "1" : "0");
              }}
            >
              {dark ? "☀" : "☾"}
            </button>
            <button className="ghost logout" onClick={handleLogout}>
              ↪ خروج
            </button>
          </div>
        </header>

        <div key={page} className="page-transition-wrapper">
        {page === "dashboard" && (
          <Dashboard
            tasks={tasks}
            done={done}
            subjects={subjects}
            schedule={schedule}
            stats={stats}
            go={go}
            toggle={toggle}
          />
        )}

        {page === "tasks" && (
          <section className="card">
            <div className="sectionhead">
              <div>
                <h2>إدارة المهام الدراسية</h2>
                <p>حوّل المطلوب منك إلى خطوات واضحة ومحددة المواعيد والأولويات.</p>
              </div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <span className="pill">
                  {done}/{tasks.length} مكتملة
                </span>
                {done > 0 && (
                  <button className="ghost" style={{ fontSize: "12px", padding: "6px 10px" }} onClick={clearCompletedTasks}>
                    مسح المكتملة ({done})
                  </button>
                )}
              </div>
            </div>

            <div className="form taskform">
              <input
                value={task.name}
                onChange={(e) => setTask({ ...task, name: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && addTask()}
                placeholder="اسم المهمة — مثلاً: حل واجب قواعد البيانات"
              />
              <input
                value={task.tag}
                onChange={(e) => setTask({ ...task, tag: e.target.value })}
                placeholder="التصنيف (واجب، مذاكرة...)"
              />
              <select
                value={task.priority}
                onChange={(e) => setTask({ ...task, priority: e.target.value })}
              >
                <option value="high">أولوية عالية 🔥</option>
                <option value="medium">أولوية متوسطة ⚡</option>
                <option value="low">أولوية منخفضة ☕</option>
              </select>
              <select
                value={task.subjectId}
                onChange={(e) => setTask({ ...task, subjectId: e.target.value })}
              >
                <option value="">بدون مادة محددة</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.code ? `(${s.code})` : ""}
                  </option>
                ))}
              </select>
              <div>
                <input
                  type="date"
                  value={task.dueDate}
                  onChange={(e) => setTask({ ...task, dueDate: e.target.value })}
                  title="تاريخ الاستحقاق"
                />
                <div className="quick-dates">
                  <span>سريع:</span>
                  <button type="button" className="quick-date-btn" onClick={() => setTask({ ...task, dueDate: getTodayIsoDate() })}>
                    اليوم
                  </button>
                  <button type="button" className="quick-date-btn" onClick={() => setTask({ ...task, dueDate: getRelativeDateStr(1) })}>
                    غداً
                  </button>
                  <button type="button" className="quick-date-btn" onClick={() => setTask({ ...task, dueDate: getRelativeDateStr(3) })}>
                    +3 أيام
                  </button>
                </div>
              </div>
              <input
                type="number"
                min="5"
                max="600"
                value={task.estimatedMinutes}
                onChange={(e) => setTask({ ...task, estimatedMinutes: e.target.value })}
                placeholder="الوقت (دقيقة)"
              />
              <button className="primary" onClick={addTask}>
                + إضافة
              </button>
            </div>

            <div className="toolbar">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="⌕ ابحث في المهام حسب الاسم، المادة، أو التصنيف..."
              />
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="all">كل المهام ({tasks.length})</option>
                <option value="open">غير مكتملة ({tasks.filter((t) => !t.done).length})</option>
                <option value="overdue">⚠️ متأخرة ({stats.overdueTasks || 0})</option>
                <option value="today">📅 مهام اليوم ({stats.dueToday || 0})</option>
                <option value="done">مكتملة ({done})</option>
                <option value="high">أولوية عالية</option>
                <option value="medium">أولوية متوسطة</option>
                <option value="low">أولوية منخفضة</option>
              </select>
            </div>

            {editingTask && (
              <div className="card edit-modal" style={{ margin: "15px 0", padding: "18px" }}>
                <div className="sectionhead">
                  <h3>تعديل المهمة</h3>
                </div>
                <div className="form taskform">
                  <input
                    value={editingTask.name}
                    onChange={(e) => setEditingTask({ ...editingTask, name: e.target.value })}
                    placeholder="اسم المهمة"
                  />
                  <input
                    value={editingTask.tag}
                    onChange={(e) => setEditingTask({ ...editingTask, tag: e.target.value })}
                    placeholder="التصنيف"
                  />
                  <select
                    value={editingTask.priority}
                    onChange={(e) => setEditingTask({ ...editingTask, priority: e.target.value })}
                  >
                    <option value="high">أولوية عالية</option>
                    <option value="medium">أولوية متوسطة</option>
                    <option value="low">أولوية منخفضة</option>
                  </select>
                  <select
                    value={editingTask.subjectId}
                    onChange={(e) => setEditingTask({ ...editingTask, subjectId: e.target.value })}
                  >
                    <option value="">بدون مادة</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={editingTask.dueDate}
                    onChange={(e) => setEditingTask({ ...editingTask, dueDate: e.target.value })}
                  />
                  <input
                    type="number"
                    min="5"
                    max="600"
                    value={editingTask.estimatedMinutes}
                    onChange={(e) => setEditingTask({ ...editingTask, estimatedMinutes: e.target.value })}
                    placeholder="الدقائق"
                  />
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button className="primary" onClick={updateTask}>
                      حفظ
                    </button>
                    <button className="ghost" onClick={() => setEditingTask(null)}>
                      إلغاء
                    </button>
                  </div>
                </div>
              </div>
            )}

            <TaskList
              tasks={filteredTasks}
              toggle={toggle}
              remove={removeTask}
              onEdit={startEditTask}
            />
          </section>
        )}

        {page === "subjects" && (
          <section className="card">
            <div className="sectionhead">
              <div>
                <h2>المواد والمقررات الدراسية</h2>
                <p>متابعة متقدمة تجمع بين تقدم المنهج الدراسي وإنجاز الواجبات والمهام المرتبطة بكل مادة.</p>
              </div>
            </div>
            <div className="form">
              <input
                value={subject.name}
                onChange={(e) => setSubject({ ...subject, name: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && addSubject()}
                placeholder="اسم المادة (مثلاً: قواعد البيانات)"
              />
              <input
                value={subject.code}
                onChange={(e) => setSubject({ ...subject, code: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && addSubject()}
                placeholder="رمز المادة (مثلاً: CS201)"
              />
              <input
                type="number"
                min="0"
                max="100"
                value={subject.progress}
                onChange={(e) => setSubject({ ...subject, progress: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && addSubject()}
                placeholder="تقدم المنهج %"
              />
              <button className="primary" onClick={addSubject}>
                + إضافة المادة
              </button>
            </div>

            {subjects.length === 0 && (
              <div className="empty large">
                لم تُضف أي مادة بعد. اكتب اسم مقررك الدراسي ورمزه (بحسب قسمك وتخصصك) في النموذج أعلاه ثم اضغط «+ إضافة المادة».
              </div>
            )}

            <div className="subjectgrid">
              {subjects.map((s) => (
                <div className="subjectbox" key={s.id}>
                  <div className="row">
                    <div>
                      <b>{s.name}</b>
                      <small>{s.code ? `رمز: ${s.code}` : "بدون رمز"}</small>
                    </div>
                    <strong>{s.progress}% منهج</strong>
                  </div>

                  <div className="bar" title={`تقدم المنهج: ${s.progress}%`}>
                    <em style={{ width: s.progress + "%" }} />
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--muted)", margin: "4px 0 12px" }}>
                    <span>
                      📋 إنجاز المهام: <b>{s.completedTasks || 0}/{s.totalTasks || 0}</b>
                    </span>
                    <span>{s.taskProgress || 0}% مهام</span>
                  </div>

                  <div className="row actions">
                    <button className="link" onClick={() => startEditSubject(s)}>
                      ✎ تعديل المادة
                    </button>
                    <button
                      className="link"
                      onClick={() => {
                        setSearch(s.name);
                        go("tasks");
                      }}
                    >
                      عرض المهام →
                    </button>
                    <button className="dangerlink" onClick={() => removeSubject(s.id)}>
                      حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {editingSubject && (
              <div className="modal-overlay" onClick={() => setEditingSubject(null)}>
                <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                  <div className="modal-head">
                    <h3>تعديل بيانات المادة</h3>
                    <button className="ghost" onClick={() => setEditingSubject(null)}>×</button>
                  </div>
                  <div className="modal-body">
                    <div>
                      <label style={{ fontSize: "12px", color: "var(--muted)", display: "block", marginBottom: "5px" }}>اسم المادة:</label>
                      <input
                        value={editingSubject.name}
                        onChange={(e) => setEditingSubject({ ...editingSubject, name: e.target.value })}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", color: "var(--muted)", display: "block", marginBottom: "5px" }}>رمز المادة (اختياري):</label>
                      <input
                        value={editingSubject.code}
                        onChange={(e) => setEditingSubject({ ...editingSubject, code: e.target.value })}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", color: "var(--muted)", display: "block", marginBottom: "5px" }}>نسبة تقدم المنهج:</label>
                      <div className="range-wrapper">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={editingSubject.progress}
                          onChange={(e) => setEditingSubject({ ...editingSubject, progress: Number(e.target.value) })}
                        />
                        <span>{editingSubject.progress}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="modal-foot">
                    <button className="secondary-btn" onClick={() => setEditingSubject(null)}>إلغاء</button>
                    <button className="primary" onClick={saveSubjectEdit}>حفظ التعديلات</button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {page === "schedule" && (
          <section className="card">
            <div className="sectionhead">
              <div>
                <h2>الجدول الأسبوعي للمحاضرات</h2>
                <p>رتّب أوقات حصصك ومحاضراتك الأسبوعية، مع إبراز جدول اليوم تلقائياً.</p>
              </div>
            </div>

            <div className="form wrap">
              <div style={{ flex: "2", minWidth: "180px" }}>
                <input
                  list="subjects-datalist"
                  value={sch.subject}
                  onChange={(e) => setSch({ ...sch, subject: e.target.value })}
                  placeholder="المادة (اكتب أو اختر من القائمة)"
                />
                <datalist id="subjects-datalist">
                  {subjects.map((s) => (
                    <option key={s.id} value={s.name} />
                  ))}
                </datalist>
              </div>

              <select
                value={sch.day}
                onChange={(e) => setSch({ ...sch, day: e.target.value })}
                style={{ flex: "1", minWidth: "120px" }}
              >
                {ARABIC_DAYS.map((x) => (
                  <option key={x} value={x}>
                    {x} {x === getTodayArabicDay() ? "(اليوم)" : ""}
                  </option>
                ))}
              </select>

              <input
                type="time"
                value={sch.startTime}
                onChange={(e) => setSch({ ...sch, startTime: e.target.value })}
                title="وقت البداية"
                style={{ flex: "1", minWidth: "110px" }}
              />

              <input
                type="time"
                value={sch.endTime}
                onChange={(e) => setSch({ ...sch, endTime: e.target.value })}
                title="وقت النهاية"
                style={{ flex: "1", minWidth: "110px" }}
              />

              <input
                value={sch.room}
                onChange={(e) => setSch({ ...sch, room: e.target.value })}
                placeholder="القاعة أو الرابط"
                style={{ flex: "1.2", minWidth: "140px" }}
              />

              <button className="primary" onClick={addSchedule}>
                + إضافة للجدول
              </button>
            </div>

            <div className="weekgrid">
              {ARABIC_DAYS.map((day) => {
                const isToday = day === getTodayArabicDay();
                const daySlots = schedule.filter((x) => x.day === day);
                return (
                  <div className={isToday ? "daycol is-today" : "daycol"} key={day}>
                    <h3>
                      {day}
                      {isToday && (
                        <span className="day-badge-today">
                          <span className="live-dot" style={{ width: "5px", height: "5px", display: "inline-block", marginInlineEnd: "4px" }} />
                          اليوم
                        </span>
                      )}
                    </h3>
                    {daySlots.map((x) => (
                      <div className="slot" key={x.id}>
                        <div className="slot-actions">
                          <button className="slot-btn" title="تعديل الحصة" onClick={() => startEditSchedule(x)}>
                            ✎
                          </button>
                          <button className="slot-btn danger" title="حذف" onClick={() => removeSchedule(x.id)}>
                            ×
                          </button>
                        </div>
                        <strong>{x.subject}</strong>
                        <span>
                          {formatTime12(x.startTime)} — {formatTime12(x.endTime)}
                        </span>
                        <small>{x.room || "بدون قاعة محددة"}</small>
                      </div>
                    ))}
                    {daySlots.length === 0 && <div className="empty">لا توجد حصص</div>}
                  </div>
                );
              })}
            </div>

            {editingSchedule && (
              <div className="modal-overlay" onClick={() => setEditingSchedule(null)}>
                <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                  <div className="modal-head">
                    <h3>تعديل موعد الحصة</h3>
                    <button className="ghost" onClick={() => setEditingSchedule(null)}>×</button>
                  </div>
                  <div className="modal-body">
                    <div>
                      <label style={{ fontSize: "12px", color: "var(--muted)", display: "block", marginBottom: "5px" }}>اسم المادة:</label>
                      <input
                        value={editingSchedule.subject}
                        onChange={(e) => setEditingSchedule({ ...editingSchedule, subject: e.target.value })}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", color: "var(--muted)", display: "block", marginBottom: "5px" }}>اليوم:</label>
                      <select
                        value={editingSchedule.day}
                        onChange={(e) => setEditingSchedule({ ...editingSchedule, day: e.target.value })}
                      >
                        {ARABIC_DAYS.map((x) => (
                          <option key={x} value={x}>{x}</option>
                        ))}
                      </select>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                      <div>
                        <label style={{ fontSize: "12px", color: "var(--muted)", display: "block", marginBottom: "5px" }}>وقت البداية:</label>
                        <input
                          type="time"
                          value={editingSchedule.startTime}
                          onChange={(e) => setEditingSchedule({ ...editingSchedule, startTime: e.target.value })}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: "12px", color: "var(--muted)", display: "block", marginBottom: "5px" }}>وقت النهاية:</label>
                        <input
                          type="time"
                          value={editingSchedule.endTime}
                          onChange={(e) => setEditingSchedule({ ...editingSchedule, endTime: e.target.value })}
                        />
                      </div>
                    </div>
                    <div>
                      <label style={{ fontSize: "12px", color: "var(--muted)", display: "block", marginBottom: "5px" }}>القاعة أو الرابط:</label>
                      <input
                        value={editingSchedule.room}
                        onChange={(e) => setEditingSchedule({ ...editingSchedule, room: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="modal-foot">
                    <button className="secondary-btn" onClick={() => setEditingSchedule(null)}>إلغاء</button>
                    <button className="primary" onClick={saveScheduleEdit}>حفظ التعديلات</button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {page === "focus" && (
          <section className="focuspage">
            <div className="card focus">
              <div className="focus-modes">
                <button
                  className={focusMode === "pomodoro" ? "focus-mode-btn active" : "focus-mode-btn"}
                  onClick={() => changeFocusMode("pomodoro", 25)}
                >
                  🎯 تركيز دراسي
                </button>
                <button
                  className={focusMode === "shortBreak" ? "focus-mode-btn active" : "focus-mode-btn"}
                  onClick={() => changeFocusMode("shortBreak", 5)}
                >
                  ☕ استراحة قصيرة (5د)
                </button>
                <button
                  className={focusMode === "longBreak" ? "focus-mode-btn active" : "focus-mode-btn"}
                  onClick={() => changeFocusMode("longBreak", 15)}
                >
                  🌿 استراحة طويلة (15د)
                </button>
              </div>

              <h2>
                {focusMode === "pomodoro"
                  ? `${focusDuration} دقيقة تركيز عميق`
                  : focusMode === "shortBreak"
                  ? "استراحة قصيرة وممتعة"
                  : "استراحة طويلة لتجديد النشاط"}
              </h2>

              <p>
                {focusMode === "pomodoro"
                  ? "اختر مهمة أو مادة، وركز دون أي تشتيت. عند انتهاء المؤقت سينبهك الصوت ويُسجَّل وقتك تلقائياً."
                  : "خذ نفساً عميقاً، اشرب بعض الماء، وابتعد قليلاً عن الشاشة."}
              </p>

              <div className="focus-session-pill">
                <span className="pill">
                  الجلسة {currentSession} من {totalSessions}
                </span>
              </div>

              {focusMode === "pomodoro" && (
                <div className="focus-presets">
                  <button
                    className={focusMinutes === 25 ? "active" : ""}
                    onClick={() => setCustomFocusDuration(25)}
                  >
                    25 دقيقة
                  </button>
                  <button
                    className={focusMinutes === 45 ? "active" : ""}
                    onClick={() => setCustomFocusDuration(45)}
                  >
                    45 دقيقة
                  </button>
                  <button
                    className={focusMinutes === 50 ? "active" : ""}
                    onClick={() => setCustomFocusDuration(50)}
                  >
                    50 دقيقة
                  </button>
                </div>
              )}

              <div className="focus-planner-grid">
                <label className="focus-planner-field">
                  <span>⏱ مدة الجلسة (د)</span>
                  <input
                    type="number"
                    min="1"
                    max="180"
                    value={focusMinutes}
                    onChange={(e) => setCustomFocusDuration(e.target.value)}
                  />
                </label>
                <label className="focus-planner-field">
                  <span>🔁 عدد الجلسات</span>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={totalSessions}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(12, Number(e.target.value) || 1));
                      setTotalSessions(val);
                      if (currentSession > val) setCurrentSession(1);
                    }}
                  />
                </label>
                <label className="focus-planner-field">
                  <span>☕ الاستراحة (د)</span>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={breakMinutes}
                    onChange={(e) => setCustomBreakDuration(e.target.value)}
                  />
                </label>
              </div>

              {focusMode === "pomodoro" && (
                <div className="focus-link-select">
                  <select
                    value={focusSubjectId}
                    onChange={(e) => setFocusSubjectId(e.target.value)}
                  >
                    <option value="">ربط بمادة (اختياري)</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Living Telemetry Dial */}
              <div className="focus-telemetry-dial">
                <svg className="focus-svg-ring" viewBox="0 0 280 280">
                  <circle className="focus-svg-bg" cx="140" cy="140" r="120" />
                  <circle
                    className="focus-svg-progress"
                    cx="140"
                    cy="140"
                    r="120"
                    strokeDasharray={2 * Math.PI * 120}
                    strokeDashoffset={
                      2 * Math.PI * 120 *
                      (1 -
                        (focusDuration * 60 > 0
                          ? Math.max(0, Math.min(1, (focusDuration * 60 - sec) / (focusDuration * 60)))
                          : 0))
                    }
                  />
                </svg>
                <div className="focus-dial-content">
                  <span className="focus-dial-mode">
                    {focusMode === "pomodoro" ? "جلسة تركيز دراسي" : "فترة استراحة"}
                  </span>
                  <div className="timer">
                    {String(Math.floor(sec / 60)).padStart(2, "0")}:
                    {String(sec % 60).padStart(2, "0")}
                  </div>
                  {running ? (
                    <>
                      <div className="focus-wave" title="موجات التركيز">
                        <span className="wave-bar" />
                        <span className="wave-bar" />
                        <span className="wave-bar" />
                        <span className="wave-bar" />
                        <span className="wave-bar" />
                      </div>
                      <span className="focus-dial-status">
                        <span className="live-dot" />
                        جلسة جارية
                      </span>
                    </>
                  ) : (
                    <span className="focus-dial-status" style={{ opacity: 0.75 }}>
                      جاهز للبدء
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "center", gap: "10px" }}>
                <button
                  className="primary"
                  style={{ minWidth: "140px", fontSize: "16px" }}
                  onClick={() => setRunning(!running)}
                >
                  {running ? "⏸ إيقاف مؤقت" : "▶ ابدأ الجلسة"}
                </button>
                <button
                  className="ghost"
                  onClick={() => {
                    if (running) {
                      askConfirm({
                        title: "إعادة ضبط المؤقت",
                        message: "جلسة التركيز قيد التشغيل حالياً. هل أنت متأكد من إعادة ضبط المؤقت وإلغاء تقدم الجلسة الحالية؟",
                        confirmText: "نعم، أعد الضبط",
                        cancelText: "متابعة التركيز",
                        variant: "warning",
                        onConfirm: () => {
                          setRunning(false);
                          setSec(focusDuration * 60);
                          showToast("تمت إعادة ضبط المؤقت", "info");
                        }
                      });
                    } else {
                      setSec(focusDuration * 60);
                    }
                  }}
                >
                  ↺ إعادة ضبط
                </button>
              </div>

              {/* Ambient Focus Sounds Selector */}
              <div className="ambient-panel">
                <div className="ambient-head">
                  <span>🎧 أصوات التركيز المحيطية</span>
                  {ambientSound && (
                    <button
                      type="button"
                      className="ambient-stop-btn"
                      onClick={() => toggleAmbientSound(ambientSound)}
                    >
                      إيقاف الصوت ✕
                    </button>
                  )}
                </div>
                <div className="ambient-grid">
                  <button
                    type="button"
                    className={`ambient-btn ${ambientSound === "rain" ? "active" : ""}`}
                    onClick={() => toggleAmbientSound("rain")}
                  >
                    <span className="ambient-emoji">🌧️</span>
                    <b>صوت المطر</b>
                    <small>مطر هادئ</small>
                  </button>
                  <button
                    type="button"
                    className={`ambient-btn ${ambientSound === "fire" ? "active" : ""}`}
                    onClick={() => toggleAmbientSound("fire")}
                  >
                    <span className="ambient-emoji">🔥</span>
                    <b>صوت النار</b>
                    <small>موقد دافئ</small>
                  </button>
                  <button
                    type="button"
                    className={`ambient-btn ${ambientSound === "alpha10" ? "active" : ""}`}
                    onClick={() => toggleAmbientSound("alpha10")}
                  >
                    <span className="ambient-emoji">🧠</span>
                    <b>ألفا 10 هيرتز</b>
                    <small>موجات التركيز</small>
                  </button>
                </div>
                <div className="ambient-volume">
                  <span>🔊 مستوى الصوت</span>
                  <input
                    type="range"
                    min="0.05"
                    max="1"
                    step="0.05"
                    value={ambientVolume}
                    onChange={(e) => handleAmbientVolume(e.target.value)}
                    aria-label="مستوى صوت التركيز"
                  />
                  <b>{Math.round(ambientVolume * 100)}%</b>
                </div>
              </div>

              <div style={{ marginTop: "32px", borderTop: "1px solid var(--line)", paddingTop: "20px", display: "flex", justifyContent: "space-around" }}>
                <div>
                  <b style={{ fontSize: "20px", color: "var(--brand)" }}>{stats.todayFocusSessions || 0}</b>
                  <small style={{ display: "block", color: "var(--muted)" }}>جلسات تركيز اليوم</small>
                </div>
                <div>
                  <b style={{ fontSize: "20px", color: "var(--brand)" }}>{stats.todayFocusMinutes || 0} د</b>
                  <small style={{ display: "block", color: "var(--muted)" }}>وقت تركيز اليوم</small>
                </div>
                <div>
                  <b style={{ fontSize: "20px", color: "var(--brand)" }}>{stats.studyHours || 0} س</b>
                  <small style={{ display: "block", color: "var(--muted)" }}>إجمالي وقت الدراسة</small>
                </div>
              </div>
            </div>
          </section>
        )}

        {page === "stats" && (
          <Stats stats={stats} tasks={tasks} subjects={subjects} />
        )}

        {page === "profile" && (
          <section className="card profile">
            <div className="avatar">{currentUser.name ? currentUser.name[0] : "؟"}</div>
            <h2>{profile?.name || currentUser.name}</h2>
            <p>{profile?.email || currentUser.email}</p>
            {profile?.createdAt && (
              <small style={{ color: "var(--muted)", display: "block", marginBottom: "15px" }}>
                عضو منذ: {profile.createdAt.slice(0, 10)}
              </small>
            )}
            <div className="form profileform">
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && saveProfile()}
                placeholder="الاسم"
              />
              <button className="primary" onClick={saveProfile}>
                تعديل الاسم
              </button>
            </div>
            <div className="profilegrid">
              <div>
                <b>{stats.completedTasks || 0}</b>
                <small>مهام مكتملة</small>
              </div>
              <div>
                <b>{stats.focusSessionsCount || 0}</b>
                <small>جلسات تركيز منجزة</small>
              </div>
              <div>
                <b>{stats.studyHours || 0}h</b>
                <small>إجمالي ساعات الدراسة</small>
              </div>
              <div>
                <b>{subjects.length}</b>
                <small>مواد مسجلة</small>
              </div>
            </div>

            {/* Change Password Section */}
            <div style={{ marginTop: "35px", borderTop: "1px solid var(--line)", paddingTop: "25px", textAlign: "right" }}>
              <h3 style={{ marginBottom: "14px", fontSize: "16px" }}>🔒 تغيير كلمة المرور</h3>
              <div style={{ display: "grid", gap: "10px", maxWidth: "450px", margin: "0 auto" }}>
                <input
                  type="password"
                  placeholder="كلمة المرور الحالية"
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                />
                <input
                  type="password"
                  placeholder="كلمة المرور الجديدة (6 أحرف على الأقل)"
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                />
                <input
                  type="password"
                  placeholder="تأكيد كلمة المرور الجديدة"
                  value={pwdForm.confirmPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                />
                <button className="secondary-btn" onClick={handleChangePassword}>
                  تحديث كلمة المرور
                </button>
              </div>
            </div>
          </section>
        )}
        </div>
      </main>
    </div>
  );
}

function Dashboard({ tasks, done, subjects, schedule, stats, go, toggle }) {
  const next = tasks.find((t) => !t.done);
  const todayArabic = getTodayArabicDay();
  const todayLectures = schedule.filter((x) => x.day === todayArabic);
  const currentHour = new Date().getHours();
  const greetingPeriod =
    currentHour < 12
      ? "صباح الهمّة والنشاط ☀️"
      : currentHour < 17
      ? "طاب يومك بالتركيز والإنجاز 🌤️"
      : "مساء التميّز والهدوء 🌙";

  const completionRate = stats.completionRate || 0;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - Math.max(0, Math.min(100, completionRate)) / 100);

  return (
    <>
      {stats.overdueTasks > 0 && (
        <div className="alert-banner">
          <div>
            ⚠️ <b>تنبيه المهام:</b> لديك <b>{stats.overdueTasks}</b> مهام متأخرة تجاوزت موعد تسليمها!
          </div>
          <button onClick={() => go("tasks")}>عرض المتأخرات →</button>
        </div>
      )}

      <section className="hero">
        <div>
          <span className="pill light">
            <span className="live-dot" style={{ width: "6px", height: "6px" }} />
            {greetingPeriod} · {todayArabic}
          </span>
          <h2>{next ? `ابدأ بـ: ${next.name}` : "أحسنت! أنجزت كل مهامك اليوم 🎉"}</h2>
          <p>
            {done} من {tasks.length} مهام مكتملة — لديك اليوم {todayLectures.length} محاضرات مجدولة.
          </p>
          <div style={{ display: "flex", gap: "10px", marginTop: "18px", flexWrap: "wrap" }}>
            <button className="heroBtn" onClick={() => go(next ? "tasks" : "stats")}>
              {next ? "إدارة المهام" : "عرض الإحصائيات"} →
            </button>
            <button
              className="heroBtn"
              style={{ background: "rgba(255,255,255,0.15)", color: "#fff", border: "1px solid rgba(255,255,255,0.3)" }}
              onClick={() => go("focus")}
            >
              ⏱ جلسة تركيز (Pomodoro)
            </button>
          </div>
        </div>
        <div className="ring-container">
          <svg className="ring-svg" viewBox="0 0 130 130">
            <circle className="ring-bg" cx="65" cy="65" r={radius} strokeWidth="8" />
            <circle
              className="ring-progress"
              cx="65"
              cy="65"
              r={radius}
              strokeWidth="8"
              strokeDasharray={circumference}
              strokeDashoffset={strokeOffset}
              strokeLinecap="round"
            />
          </svg>
          <div className="ring-content">
            <b>{completionRate}%</b>
            <small>إنجاز المهام</small>
          </div>
        </div>
      </section>

      <div className="stats">
        <Stat icon="✓" value={done} label="مهام مكتملة" />
        <Stat icon="◷" value={(stats.studyHours || 0) + "h"} label="ساعات الدراسة (مهام + تركيز)" />
        <Stat icon="!" value={stats.highPriorityOpen || 0} label="مهام عالية الأولوية" />
        <Stat icon="◫" value={(stats.averageProgress || 0) + "%"} label="متوسط تقدم المناهج" />
      </div>

      <div className="grid">
        {/* Today's Lectures Widget */}
        <section className="card">
          <div className="sectionhead">
            <h3>محاضرات اليوم ({todayArabic})</h3>
            <button className="link" onClick={() => go("schedule")}>
              الجدول الكامل →
            </button>
          </div>
          {todayLectures.length === 0 ? (
            <div className="empty">لا توجد محاضرات مجدولة اليوم — يوم ممتاز للتركيز على المهام! ☕</div>
          ) : (
            <div className="today-schedule-list">
              {todayLectures.map((item) => (
                <div className="today-lecture-item" key={item.id}>
                  <div className="today-lecture-info">
                    <b>{item.subject}</b>
                    <small>{item.room ? `القاعة: ${item.room}` : "بدون قاعة محددة"}</small>
                  </div>
                  <div className="today-lecture-time">
                    {formatTime12(item.startTime)} — {formatTime12(item.endTime)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Priority & Next Tasks */}
        <section className="card">
          <div className="sectionhead">
            <h3>أقرب المهام المطلوبة</h3>
            <button className="link" onClick={() => go("tasks")}>
              كل المهام →
            </button>
          </div>
          <TaskList tasks={tasks.filter((x) => !x.done).slice(0, 4)} toggle={toggle} />
        </section>
      </div>

      {/* Subjects Progress Bar */}
      <section className="card" style={{ marginTop: "17px" }}>
        <div className="sectionhead">
          <h3>تقدم المواد الدراسية</h3>
          <button className="link" onClick={() => go("subjects")}>
            إدارة المواد →
          </button>
        </div>
        <div className="subjectgrid">
          {subjects.slice(0, 4).map((s) => (
            <div className="subject" key={s.id}>
              <div>
                <b>{s.name}</b>
                <small>{s.code ? `رمز: ${s.code}` : ""} · {s.completedTasks || 0}/{s.totalTasks || 0} مهام منجزة</small>
              </div>
              <span>{s.progress}% منهج</span>
              <i>
                <em style={{ width: s.progress + "%" }} />
              </i>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function Stat({ icon, value, label }) {
  return (
    <div className="stat">
      <span>{icon}</span>
      <b>{value}</b>
      <small>{label}</small>
    </div>
  );
}

function TaskList({ tasks, toggle, remove, onEdit }) {
  if (!tasks.length) return <div className="empty large">لا توجد مهام مطابقة.</div>;
  return (
    <div>
      {tasks.map((t) => {
        const dateStatus = formatTaskDateStatus(t.dueDate, t.done);
        return (
          <div className={"task " + (t.done ? "done" : "")} key={t.id}>
            <button className="check" onClick={() => toggle(t)} title={t.done ? "تحديد كغير منجزة" : "تحديد كمنجزة"}>
              {t.done ? "✓" : ""}
            </button>
            <div className="taskbody">
              <b>{t.name}</b>
              <small>
                {t.subjectName ? <span><b>{t.subjectName}</b> · </span> : ""}
                {t.tag} · {t.estimatedMinutes || 30} دقيقة
                {dateStatus && (
                  <span className={`date-badge ${dateStatus.type}`}>
                    {dateStatus.text}
                  </span>
                )}
              </small>
            </div>
            <span className={"priority " + t.priority}>{priorityLabel[t.priority]}</span>
            <div className="task-actions">
              {onEdit && (
                <button className="edit" onClick={() => onEdit(t)} title="تعديل المهمة">
                  ✎
                </button>
              )}
              {remove && (
                <button className="delete" onClick={() => remove(t.id)} title="حذف المهمة">
                  ×
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Stats({ stats, tasks, subjects }) {
  const bars = subjects.map((s) => ({
    name: s.name,
    syllabus: s.progress || 0,
    tasksPct: s.taskProgress || 0,
    completed: s.completedTasks || 0,
    total: s.totalTasks || 0
  }));

  return (
    <section>
      <div className="stats bigstats">
        <Stat icon="✓" value={stats.completedTasks || 0} label="مهام مكتملة" />
        <Stat icon="%" value={(stats.completionRate || 0) + "%"} label="نسبة الإنجاز" />
        <Stat icon="◷" value={(stats.studyHours || 0) + "h"} label="ساعات الدراسة الفعلية" />
        <Stat icon="⏱" value={stats.focusSessionsCount || 0} label="جلسات تركيز منجزة" />
      </div>

      <div className="grid">
        <section className="card">
          <h2>مقارنة تقدم المواد</h2>
          <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "20px" }}>
            مقارنة بين تقدم المنهج الدراسي ونسبة إنجاز المهام لكل مادة
          </p>
          {bars.length === 0 ? (
            <div className="empty">لا توجد مواد مسجلة لعرض إحصائياتها.</div>
          ) : (
            bars.map((x) => (
              <div className="statbar" key={x.name}>
                <div>
                  <b>{x.name}</b>
                  <small style={{ color: "var(--muted)" }}>{x.completed}/{x.total} مهام</small>
                  <span>{x.syllabus}% منهج</span>
                </div>
                <div className="bar" title={`تقدم المنهج: ${x.syllabus}%`}>
                  <em style={{ width: x.syllabus + "%" }} />
                </div>
              </div>
            ))
          )}
        </section>

        <section className="card">
          <h2>ملخص الأداء والدراسة</h2>
          <div className="insight">
            <b style={{ color: (stats.overdueTasks || 0) > 0 ? "var(--danger)" : "var(--brand)" }}>
              {stats.overdueTasks || 0}
            </b>
            <span>مهام متأخرة تجاوزت موعدها</span>
          </div>
          <div className="insight">
            <b>{stats.dueToday || 0}</b>
            <span>مهام تستحق التسليم اليوم</span>
          </div>
          <div className="insight">
            <b>{stats.highPriorityOpen || 0}</b>
            <span>مهام عالية الأولوية مفتوحة</span>
          </div>
          <div className="insight">
            <b>{stats.todayFocusMinutes || 0} د</b>
            <span>وقت تركيز اليوم</span>
          </div>
          <div className="insight">
            <b>{tasks.length - (stats.completedTasks || 0)}</b>
            <span>إجمالي المهام المتبقية</span>
          </div>
        </section>
      </div>
    </section>
  );
}

function Root() {
  const [u, setU] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("sf_user"));
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (localStorage.getItem("sf_dark") === "1") {
      document.body.classList.add("dark");
    }
  }, []);

  function out() {
    localStorage.removeItem("sf_token");
    localStorage.removeItem("sf_user");
    setU(null);
  }

  return (
    <UIProvider>
      {u ? <App user={u} onLogout={out} /> : <Auth onLogin={setU} />}
    </UIProvider>
  );
}

createRoot(document.getElementById("root")).render(<Root />);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((err) => {
      console.warn("Service Worker registration failed:", err);
    });
  });
}
