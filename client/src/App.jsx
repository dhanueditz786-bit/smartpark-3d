import React, { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  CarFront, ShieldCheck, LayoutDashboard, LogOut,
  Wallet, ParkingSquare, CheckCircle2,
  Ticket, Plus, ScanLine, RefreshCw, LockKeyhole, History, Receipt, Car,
  Menu, X, Clock3, Download, Users, BarChart3, Activity, MessageCircle, Send, Bot, Headphones
} from "lucide-react";

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const apiUrl = (configuredApiUrl || (import.meta.env.DEV ? "http://localhost:4000/api" : "/api"))
  .replace(/\/+$/, "");
const API = /\/api$/i.test(apiUrl) ? apiUrl : `${apiUrl}/api`;

function isCustomerBookingLocation() {
  const pathname = window.location.pathname.replace(/\/+$/, "") || "/";
  return pathname === "/book" ||
    new URLSearchParams(window.location.search).get("mode") === "customer";
}

function BrandLogo({ size = 42, className = "" }) {
  const gradientId = `brand-gradient-${React.useId().replace(/:/g, "")}`;
  return (
    <svg
      className={["brand-logo", className].filter(Boolean).join(" ")}
      style={{ width: size, height: size }}
      viewBox="0 0 100 100"
      fill="none"
      role="img"
      aria-label="SmartPark 3D logo"
    >
      <defs>
        <linearGradient id={gradientId} x1="13" y1="15" x2="83" y2="84" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38bdf8" />
          <stop offset="1" stopColor="#10b981" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="50" rx="43" ry="24" transform="rotate(-34 50 50)" stroke={`url(#${gradientId})`} strokeOpacity=".65" strokeWidth="2" />
      <path d="M50 8 79 21v25c0 20-12 36-29 46-17-10-29-26-29-46V21L50 8Z" fill="#07131c" fillOpacity=".82" stroke={`url(#${gradientId})`} strokeWidth="4" strokeLinejoin="round" />
      <path d="M36 28h19c10 0 16 6 16 15s-6 15-16 15h-7v15H36V28Zm12 10v10h7c3 0 5-1 5-5s-2-5-5-5h-7Z" fill={`url(#${gradientId})`} fillRule="evenodd" clipRule="evenodd" />
      <circle cx="83" cy="20" r="3" fill="#7ce8c0" />
    </svg>
  );
}

function StartupSplash({ exiting }) {
  return (
    <div className={`startup-splash${exiting ? " is-exiting" : ""}`} role="status" aria-label="Starting SmartPark 3D">
      <div className="splash-brand">
        <div className="splash-logo-wrap">
          <span className="splash-ring" aria-hidden="true" />
          <BrandLogo size={126} className="splash-logo" />
        </div>
        <h1 className="splash-title">SmartPark 3D</h1>
      </div>
      <div className="splash-signature">
        <span className="splash-from">from</span>
        <span className="splash-signature-name">DHANU HUB</span>
        <svg className="splash-infinity" viewBox="0 0 42 18" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="splash-infinity-gradient" x1="3" y1="3" x2="39" y2="15" gradientUnits="userSpaceOnUse">
              <stop stopColor="#06b6d4" />
              <stop offset="1" stopColor="#10b981" />
            </linearGradient>
          </defs>
          <path d="M12.5 3.5C7.6 3.5 3 6.7 3 9s4.6 5.5 9.5 5.5c6.1 0 10.1-11 17-11C34.4 3.5 39 6.7 39 9s-4.6 5.5-9.5 5.5c-6.1 0-10.1-11-17-11Z" stroke="url(#splash-infinity-gradient)" strokeWidth="2" />
        </svg>
      </div>
    </div>
  );
}

async function request(path, options = {}) {
  const token = localStorage.getItem("sp_token");
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || `Request failed with HTTP ${response.status} (${response.statusText}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

const money = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR"
  }).format((amount || 0) / 100);

const WALKIN_VEHICLE_CATEGORIES = {
  HATCHBACK_SEDAN: { label: "Hatchback/Sedan", hourlyRate: 40, apiType: "CAR" },
  SUV: { label: "SUV", hourlyRate: 60, apiType: "CAR" },
  LUXURY_SPORTS: { label: "Luxury/Sports Car", hourlyRate: 100, apiType: "CAR" },
  EV: { label: "EV", hourlyRate: 80, apiType: "CAR" }
};

const CUSTOMER_BOOKING_CATEGORIES = {
  ...WALKIN_VEHICLE_CATEGORIES,
  BIKE: { label: "Bike", apiType: "BIKE" }
};

function getWalkinApiType(category) {
  return WALKIN_VEHICLE_CATEGORIES[category]?.apiType || category;
}

function useCountUp(targetValue, duration = 800) {
  const target = Number.isFinite(Number(targetValue)) ? Number(targetValue) : 0;
  const [value, setValue] = useState(0);
  const currentValue = useRef(0);

  useEffect(() => {
    const from = currentValue.current;
    if (duration <= 0 || from === target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      currentValue.current = target;
      setValue(target);
      return undefined;
    }

    const start = performance.now();
    let frame;
    const animate = now => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (target - from) * eased;
      currentValue.current = next;
      setValue(next);
      if (progress < 1) frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return Math.round(value);
}

const SUPPORT_CHIPS = [
  "Slot Booking Help",
  "UPI Payment & Receipt",
  "OTP / Login Issue",
  "Gate Exit Help",
  "Talk to Admin"
];

function SupportChatWidget({ user }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Namaste! I’m SmartPark AI Help. Tell me what you need, or choose a quick topic below." }
  ]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsHuman, setNeedsHuman] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [category, setCategory] = useState("General support");
  const [ticketForm, setTicketForm] = useState({ name: "", contact: "", message: "" });
  const [ticketError, setTicketError] = useState("");

  useEffect(() => {
    setTicketForm(current => ({
      ...current,
      name: user?.name || current.name,
      contact: user?.phone || user?.email || current.contact
    }));
  }, [user]);

  async function sendMessage(value = draft, issueCategory = "General support") {
    const text = value.trim();
    if (!text || busy) return;
    setDraft("");
    setCategory(issueCategory);
    setMessages(current => [...current, { role: "user", text }]);
    setBusy(true);
    setNeedsHuman(false);
    try {
      const data = await request("/support/ai-chat", {
        method: "POST",
        body: JSON.stringify({ message: text })
      });
      setMessages(current => [...current, { role: "assistant", text: data.reply }]);
      setNeedsHuman(Boolean(data.needsHuman));
      setTicketForm(current => ({ ...current, message: text }));
    } catch (error) {
      setMessages(current => [...current, { role: "assistant", text: error.message }]);
      setNeedsHuman(true);
    } finally {
      setBusy(false);
    }
  }

  async function submitTicket(event) {
    event.preventDefault();
    setBusy(true);
    setTicketError("");
    try {
      const data = await request("/support", {
        method: "POST",
        body: JSON.stringify({ ...ticketForm, category })
      });
      setMessages(current => [...current, { role: "assistant", text: data.message }]);
      setTicketOpen(false);
      setNeedsHuman(false);
      setTicketForm(current => ({ ...current, message: "" }));
    } catch (error) {
      setTicketError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="support-widget">
      {open && (
        <section className="support-window" aria-label="SmartPark AI Support Chat">
          <header className="support-header">
            <div className="support-bot-icon"><Bot size={19} /></div>
            <div><strong>SmartPark AI Help</strong><small>Instant parking support · Hindi / English</small></div>
            <button type="button" className="support-close" aria-label="Close support chat" onClick={() => setOpen(false)}><X size={18} /></button>
          </header>
          <div className="support-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div className={`support-message ${message.role}`} key={`${message.role}-${index}`}>
                {message.role === "assistant" && <Bot size={14} />}
                <p>{message.text}</p>
              </div>
            ))}
            {busy && <div className="support-typing">SmartPark AI is replying…</div>}
          </div>
          {!ticketOpen && (
            <>
              {messages.length === 1 && (
                <div className="support-chips">
                  {SUPPORT_CHIPS.map(chip => (
                    <button type="button" key={chip} disabled={busy} onClick={() => sendMessage(chip, chip)}>{chip}</button>
                  ))}
                </div>
              )}
              {needsHuman && (
                <button type="button" className="support-ticket-cta" onClick={() => setTicketOpen(true)}>
                  <Headphones size={15} /> Raise Admin Ticket
                </button>
              )}
              <form className="support-input-row" onSubmit={event => { event.preventDefault(); sendMessage(); }}>
                <input aria-label="Message SmartPark AI" value={draft} onChange={event => setDraft(event.target.value)} placeholder="Ask in English, Hindi or Hinglish…" maxLength={1000} />
                <button type="submit" aria-label="Send message" disabled={busy || !draft.trim()}><Send size={17} /></button>
              </form>
            </>
          )}
          {ticketOpen && (
            <form className="support-ticket-form" onSubmit={submitTicket}>
              <strong>Raise a ticket for the admin</strong>
              <input required minLength="2" maxLength="100" aria-label="Your name" placeholder="Your name" value={ticketForm.name} onChange={event => setTicketForm({ ...ticketForm, name: event.target.value })} />
              <input required minLength="5" maxLength="160" aria-label="Phone or email" placeholder="Phone number or email" value={ticketForm.contact} onChange={event => setTicketForm({ ...ticketForm, contact: event.target.value })} />
              <textarea required minLength="5" maxLength="2000" aria-label="Describe the issue" placeholder="Briefly describe the issue" value={ticketForm.message} onChange={event => setTicketForm({ ...ticketForm, message: event.target.value })} />
              {ticketError && <p className="support-error">{ticketError}</p>}
              <div><button type="button" className="secondary-btn" onClick={() => setTicketOpen(false)}>Back to chat</button><button type="submit" className="primary-btn" disabled={busy}>Submit Ticket</button></div>
            </form>
          )}
        </section>
      )}
      <button type="button" className="support-launcher" aria-expanded={open} aria-label={open ? "Close SmartPark AI Help" : "Open SmartPark AI Help"} onClick={() => setOpen(value => !value)}>
        {open ? <X size={19} /> : <MessageCircle size={19} />}
        <span>{open ? "Close Help" : "SmartPark AI Help"}</span>
      </button>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [splashVisible, setSplashVisible] = useState(true);
  const [splashExiting, setSplashExiting] = useState(false);
  const [page, setPage] = useState("dashboard");
  const [publicBookingMode, setPublicBookingMode] = useState(isCustomerBookingLocation);
  const [mode, setMode] = useState("login");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [walkinEntries, setWalkinEntries] = useState([]);
  const [overview, setOverview] = useState(null);
  const [usersActivity, setUsersActivity] = useState({ users: [], loginLogs: [] });
  const [supportTickets, setSupportTickets] = useState([]);
  const [ticketResolutions, setTicketResolutions] = useState({});
  const [upiConfig, setUpiConfig] = useState({ upiId: "9579293124@ybl", merchantName: "SmartPark 3D" });
  const [upiDraft, setUpiDraft] = useState({ upiId: "9579293124@ybl", merchantName: "SmartPark 3D" });
  const [pendingUpi, setPendingUpi] = useState(null);
  const [utr, setUtr] = useState("");
  const [analyticsData, setAnalyticsData] = useState({ monthly: [], yearly: [], peakSlots: [] });
  const [analyticsYear, setAnalyticsYear] = useState(new Date().getFullYear());
  const [analyticsView, setAnalyticsView] = useState("monthly");
  const [ticket, setTicket] = useState(null);
  const [paymentTicket, setPaymentTicket] = useState(null);
  const [celebrationReceipt, setCelebrationReceipt] = useState(null);
  const celebrationTimer = useRef(null);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [carFilter, setCarFilter] = useState("");
  const [scanToken, setScanToken] = useState("");
  const [scanAction, setScanAction] = useState("CHECK_IN");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [installPrompt, setInstallPrompt] = useState(null);

  const [form, setForm] = useState({
    name: "", email: "", phone: "", password: ""
  });
  const [resetFlow, setResetFlow] = useState({
    identifier: "", otp: "", newPassword: "", demoOtp: ""
  });
  const [resetStep, setResetStep] = useState(1);

  const [bookingForm, setBookingForm] = useState({
    slotId: "", vehicleType: "CAR", vehicleNumber: "",
    startTime: "", endTime: ""
  });

  const [walkinForm, setWalkinForm] = useState({
    vehicleNumber: "",
    customerName: "",
    phone: "",
    vehicleType: "HATCHBACK_SEDAN",
    slotId: "",
    hours: 1,
    amountRupees: 40,
    paymentMode: "CASH"
  });

  const [newSlot, setNewSlot] = useState({
    slotNumber: "", floor: 1, vehicleType: "CAR", pricePerHour: 50
  });
  const [publicBookingForm, setPublicBookingForm] = useState({
    vehicleNumber: "", phone: "", customerName: "",
    vehicleCategory: "HATCHBACK_SEDAN", slotId: "", hours: 1
  });
  const [publicPaymentDraft, setPublicPaymentDraft] = useState(null);
  const [publicPass, setPublicPass] = useState(null);
  const [ownerQrAvailable, setOwnerQrAvailable] = useState(true);

  const [scanResult, setScanResult] = useState(null);
  const totalSlotsCount = useCountUp(overview?.slots ?? slots.length);
  const availableSlotsCount = useCountUp(slots.filter(slot => slot.status === "AVAILABLE").length);
  const totalEntriesCount = useCountUp(
    bookings.length + (user?.role === "ADMIN" ? walkinEntries.length : 0)
  );
  const paidRevenueCount = useCountUp(
    (overview?.revenue || 0) +
    (user?.role === "ADMIN" ? walkinEntries.reduce((sum, entry) => sum + (entry.totalAmount || 0), 0) : 0)
  );

  useEffect(() => {
    let removeTimer;
    const dismissTimer = window.setTimeout(() => {
      setSplashExiting(true);
      removeTimer = window.setTimeout(() => setSplashVisible(false), 650);
    }, 1800);
    return () => {
      window.clearTimeout(dismissTimer);
      if (removeTimer) window.clearTimeout(removeTimer);
    };
  }, []);

  useEffect(() => {
    if (!splashVisible) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [splashVisible]);

  useEffect(() => {
    const savedWalkins = localStorage.getItem("sp_walkins");
    if (savedWalkins) {
      try {
        setWalkinEntries(JSON.parse(savedWalkins));
      } catch {
        setWalkinEntries([]);
      }
    }
  }, []);

  function saveWalkins(list) {
    setWalkinEntries(list);
    localStorage.setItem("sp_walkins", JSON.stringify(list));
  }

  async function loadData(suppressStartupError = false) {
    setDashboardLoading(true);
    try {
      const slotData = await request("/slots");
      setSlots(slotData.slots || []);

      if (user?.role === "CUSTOMER") {
        const bookingData = await request("/bookings/mine");
        setBookings(bookingData.bookings || []);
      }

      if (user?.role === "ADMIN") {
        const overviewData = await request("/admin/overview");
        setOverview(overviewData);

        const bookingData = await request("/admin/bookings");
        setBookings(bookingData.bookings || []);
      }
      setLoadError("");
    } catch (error) {
      console.error("Dashboard data refresh failed:", error);
      if (!suppressStartupError) {
        setLoadError("Live data is temporarily unavailable. Showing the latest information available.");
      }
    } finally {
      setDashboardLoading(false);
    }
  }

  function showReceiptCelebration(receipt) {
    if (celebrationTimer.current) window.clearTimeout(celebrationTimer.current);
    setPaymentTicket(null);
    setCelebrationReceipt(receipt);
    const revealDelay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1000;
    celebrationTimer.current = window.setTimeout(() => {
      setCelebrationReceipt(null);
      setPaymentTicket(receipt);
      celebrationTimer.current = null;
    }, revealDelay);
  }

  useEffect(() => {
    const saved = localStorage.getItem("sp_user");
    const token = localStorage.getItem("sp_token");

    if (saved && token) {
      try {
        setUser(JSON.parse(saved));
      } catch {
        localStorage.clear();
      }
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setPublicBookingMode(isCustomerBookingLocation());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (!publicBookingMode) return undefined;
    let active = true;
    Promise.all([request("/slots"), request("/settings/upi")])
      .then(([slotData, config]) => {
        if (!active) return;
        setSlots(slotData.slots || []);
        setUpiConfig(config);
      })
      .catch(error => {
        if (active) setMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [publicBookingMode]);

  useEffect(() => {
    if (user && !publicBookingMode) loadData(splashVisible);
  }, [user, publicBookingMode]);

  useEffect(() => {
    if (!user || user.role !== "ADMIN" || publicBookingMode) return;
    if (page === "analytics" || page === "dashboard") {
      const startupRequest = splashVisible;
      request(`/slots/analytics?year=${analyticsYear}`)
        .then(setAnalyticsData)
        .catch(error => {
          console.error("Analytics refresh failed:", error);
          if (!startupRequest) {
            setLoadError("Some live data is temporarily unavailable. Showing the latest information available.");
          }
        });
    }
  }, [user, page, analyticsYear, publicBookingMode]);

  useEffect(() => {
    if (!user || user.role !== "ADMIN" || page !== "users") return undefined;
    const refreshActivity = () => {
      request("/auth/admin/users-activity")
        .then(setUsersActivity)
        .catch(error => setMessage(error.message));
    };
    refreshActivity();
    const timer = window.setInterval(refreshActivity, 30_000);
    return () => window.clearInterval(timer);
  }, [user, page]);

  useEffect(() => {
    if (!user || user.role !== "ADMIN" || page !== "helpline") return;
    request("/support/admin/tickets")
      .then(data => setSupportTickets(data.tickets || []))
      .catch(error => setMessage(error.message));
  }, [user, page]);

  useEffect(() => {
    if (!user || user.role !== "ADMIN" || publicBookingMode) return;
    const startupRequest = splashVisible;
    request("/settings/upi")
      .then(config => {
        setUpiConfig(config);
        setUpiDraft(config);
      })
      .catch(error => {
        console.error("UPI settings refresh failed:", error);
        if (!startupRequest) setMessage(error.message);
      });
  }, [user, publicBookingMode]);

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => () => {
    if (celebrationTimer.current) window.clearTimeout(celebrationTimer.current);
  }, []);

  useEffect(() => {
    function handleBeforeInstallPrompt(event) {
      event.preventDefault();
      setInstallPrompt(event);
    }

    function handleAppInstalled() {
      setInstallPrompt(null);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  async function installMobileApp() {
    if (!installPrompt) return;

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setMessage("SmartPark 3D is installing.");
      }
    } catch (error) {
      console.error("App installation prompt failed:", error);
      setMessage("Unable to start installation. Use your browser menu to install the app.");
    } finally {
      setInstallPrompt(null);
    }
  }

  async function submitAuth(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (mode === "register") {
        await request("/auth/register", {
          method: "POST",
          body: JSON.stringify(form)
        });
        setMessage("Registration successful! Now login.");
        setMode("login");
      } else {
        const data = await request("/auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: form.email,
            password: form.password
          })
        });

        localStorage.setItem("sp_token", data.token);
        localStorage.setItem("sp_user", JSON.stringify(data.user));
        setUser(data.user);
        setPage("dashboard");
        setMessage("Welcome to SmartPark 3D!");
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function submitPasswordReset(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (resetStep === 1) {
        const data = await request("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ identifier: resetFlow.identifier })
        });
        setResetFlow({ ...resetFlow, demoOtp: data.demoOtp || "" });
        setResetStep(2);
        setMessage(data.message);
      } else if (resetStep === 2) {
        const data = await request("/auth/verify-otp", {
          method: "POST",
          body: JSON.stringify({
            identifier: resetFlow.identifier,
            otp: resetFlow.otp
          })
        });
        setResetStep(3);
        setMessage(data.message);
      } else {
        const data = await request("/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({
            identifier: resetFlow.identifier,
            otp: resetFlow.otp,
            newPassword: resetFlow.newPassword
          })
        });
        setMode("login");
        setResetStep(1);
        setResetFlow({ identifier: "", otp: "", newPassword: "", demoOtp: "" });
        setMessage(data.message);
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function openPasswordReset() {
    setMode("forgot");
    setResetStep(1);
    setResetFlow({ identifier: "", otp: "", newPassword: "", demoOtp: "" });
    setMessage("");
  }

  function logout() {
    localStorage.removeItem("sp_token");
    localStorage.removeItem("sp_user");
    setUser(null);
    setBookings([]);
    setPage("dashboard");
    setTicket(null);
    setPaymentTicket(null);
    setShowAllHistory(false);
    setMessage("You have logged out.");
  }

  async function createBooking(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      await request("/bookings", {
        method: "POST",
        body: JSON.stringify(bookingForm)
      });

      setMessage("Booking created! Complete payment to confirm it.");
      setPage("bookings");
      await loadData();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleWalkinEntry(e) {
    e.preventDefault();
    setMessage("");

    const selectedSlot = slots.find(s => String(s.id) === String(walkinForm.slotId));
    if (!selectedSlot) {
      setMessage("Please select a valid slot.");
      return;
    }

    const selectedCategory = WALKIN_VEHICLE_CATEGORIES[walkinForm.vehicleType];
    const now = new Date();
    const hours = Number(walkinForm.hours);
    const amountInPaise = Math.round(Number(walkinForm.amountRupees) * 100);
    if (!Number.isFinite(hours) || hours < 1 || hours > 72 ||
        !Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
      setMessage("Enter a valid duration and amount.");
      return;
    }
    const vehNo = walkinForm.vehicleNumber.trim().toUpperCase();
    const receiptDraft = {
      vehicleNumber: vehNo,
      customerName: walkinForm.customerName.trim() || "Walk-in Customer",
      phone: walkinForm.phone.trim(),
      vehicleType: getWalkinApiType(walkinForm.vehicleType),
      vehicleCategory: selectedCategory?.label || walkinForm.vehicleType,
      hourlyRateRupees: selectedCategory?.hourlyRate || 0,
      slotId: selectedSlot.id,
      slot: { id: selectedSlot.id, slotNumber: selectedSlot.slotNumber, floor: selectedSlot.floor },
      startTime: now.toISOString(),
      endTime: new Date(now.getTime() + hours * 60 * 60 * 1000).toISOString(),
      totalAmount: amountInPaise,
      paymentMode: walkinForm.paymentMode
    };

    if (walkinForm.paymentMode === "UPI") {
      const upiParams = new URLSearchParams({
        pa: upiConfig.upiId,
        pn: upiConfig.merchantName,
        am: (amountInPaise / 100).toFixed(2),
        cu: "INR",
        tn: vehNo
      });
      setPendingUpi({
        ...receiptDraft,
        upiUri: `upi://pay?${upiParams.toString()}`,
        upiMerchantName: upiConfig.merchantName
      });
      setUtr("");
      return;
    }

    await finalizeWalkin(receiptDraft, "");
  }

  async function finalizeWalkin(receiptDraft, transactionId) {
    setLoading(true);
    setMessage("");
    try {
      const data = await request("/admin/walkins", {
        method: "POST",
        body: JSON.stringify({
          slotId: receiptDraft.slotId,
          vehicleType: receiptDraft.vehicleType,
          vehicleNumber: receiptDraft.vehicleNumber,
          phone: receiptDraft.phone,
          customerName: receiptDraft.customerName,
          startTime: receiptDraft.startTime,
          endTime: receiptDraft.endTime,
          totalAmount: receiptDraft.totalAmount,
          paymentMode: receiptDraft.paymentMode,
          ...(transactionId ? { utr: transactionId } : {})
        })
      });
      const newReceipt = {
        ...receiptDraft,
        ...data.booking,
        payment: {
          ...data.booking.payment,
          method: data.booking.paymentMode,
          utr: data.booking.payment?.providerPaymentId || ""
        },
        isWalkin: true
      };
      showReceiptCelebration(newReceipt);
      setPendingUpi(null);
      setUtr("");
      setMessage(`Car ${newReceipt.vehicleNumber} registered on Slot ${newReceipt.slot.slotNumber}. Receipt ready!`);
      setWalkinForm({
        vehicleNumber: "",
        customerName: "",
        phone: "",
        vehicleType: "HATCHBACK_SEDAN",
        slotId: "",
        hours: 1,
        amountRupees: 40,
        paymentMode: "CASH"
      });
      await loadData();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function confirmUpiPayment() {
    if (!/^\d{12}$/.test(utr)) {
      setMessage("Enter the 12-digit UPI transaction ID / UTR.");
      return;
    }
    if (pendingUpi) await finalizeWalkin(pendingUpi, utr);
  }

  async function saveUpiSettings(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const config = await request("/settings/upi", {
        method: "POST",
        body: JSON.stringify(upiDraft)
      });
      setUpiConfig(config);
      setUpiDraft(config);
      setMessage("UPI payment settings saved.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function resolveSupportTicket(ticket) {
    try {
      const data = await request(`/support/admin/tickets/${ticket.id}/resolve`, {
        method: "PATCH",
        body: JSON.stringify({ resolution: ticketResolutions[ticket.id] || "" })
      });
      setSupportTickets(current => current.map(item => item.id === ticket.id ? data.ticket : item));
      setMessage(`Ticket ${ticket.id.slice(0, 8)} marked resolved.`);
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function releaseSlot(slotId, slotNumber, vehicleNumber = "") {
    setLoading(true);
    setMessage("");
    try {
      await request(`/admin/slots/${slotId}/release`, { method: "POST" });
      saveWalkins(walkinEntries.map(item =>
        item.slotId === slotId && item.status !== "COMPLETED" && item.status !== "CANCELLED"
          ? { ...item, status: "COMPLETED" }
          : item
      ));
      setMessage(
        vehicleNumber
          ? `Car ${vehicleNumber} checked out. Slot ${slotNumber} is now AVAILABLE.`
          : `Slot ${slotNumber} is now AVAILABLE.`
      );
      await loadData();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function releaseWalkinSlot(entry) {
    return releaseSlot(entry.slotId, entry.slot?.slotNumber || "—", entry.vehicleNumber);
  }

  async function pay(booking) {
    setLoading(true);
    setMessage("");

    try {
      const order = await request("/payments/razorpay/order", {
        method: "POST",
        body: JSON.stringify({ bookingId: booking.id })
      });

      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";

      script.onload = () => {
        const checkout = new window.Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency,
          name: "SmartPark 3D",
          description: `Parking ${booking.bookingCode}`,
          order_id: order.orderId,

          handler: async (response) => {
            try {
              await request("/payments/razorpay/verify", {
                method: "POST",
                body: JSON.stringify({
                  bookingId: booking.id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature
                })
              });

              const paidReceipt = {
                ...booking,
                status: "CONFIRMED",
                payment: {
                  ...booking.payment,
                  status: "PAID",
                  method: booking.payment?.provider || "RAZORPAY"
                }
              };
              showReceiptCelebration(paidReceipt);
              setMessage("Payment successful! Booking confirmed.");
              await loadData();
            } catch (error) {
              setMessage(error.message);
            }
          }
        });

        checkout.open();
        setLoading(false);
      };

      script.onerror = () => {
        setMessage("Payment gateway could not load.");
        setLoading(false);
      };

      document.body.appendChild(script);
    } catch (error) {
      setMessage(error.message);
      setLoading(false);
    }
  }

  async function openTicket(booking) {
    if (booking.isWalkin) {
      setTicket(booking);
      return;
    }
    try {
      const data = await request(`/bookings/${booking.id}/ticket`);
      setTicket(data.booking);
    } catch (error) {
      setMessage(error.message);
    }
  }

  function openPaymentTicket(booking) {
    setPaymentTicket(booking);
  }

  function printReceiptReceipt(item) {
    if (!item) return;

    const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    })[character]);
    const qrSvgEl = document.querySelector(".smart-Receipt-card svg");
    const qrSvgHtml = qrSvgEl ? qrSvgEl.outerHTML : "";
    const verifyCode = item.qrToken || item.bookingCode || "";
    const phoneNo = escapeHtml(item.phone || item.user?.phone || "—");
    const entryTime = escapeHtml(new Date(item.startTime || Date.now()).toLocaleString("en-IN"));
    const categoryRow = item.vehicleCategory
      ? `<p><span>Vehicle Category</span><strong>${escapeHtml(item.vehicleCategory)}</strong></p>`
      : "";
    const hourlyRateRow = item.hourlyRateRupees
      ? `<p><span>Hourly Rate</span><strong>₹${escapeHtml(item.hourlyRateRupees)}/hr</strong></p>`
      : "";
    const transactionRow = item.payment?.utr
      ? `<p><span>UPI Transaction ID / UTR</span><strong>${escapeHtml(item.payment.utr)}</strong></p>`
      : "";
    const pendingPaymentWarning = item.payment?.status === "PENDING_VERIFICATION"
      ? `<div class="payment-warning">Payment Pending Gate/Admin Verification — Not valid until UPI receipt is verified.</div>`
      : "";

    const printWin = window.open("", "_blank", "width=440,height=680");
    if (!printWin) {
      window.print();
      return;
    }

    printWin.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>SmartPark 3D - Receipt (${escapeHtml(item.bookingCode || "")})</title>
          <style>
            * { box-sizing: border-box; font-family: Arial, sans-serif; }
            body {
              margin: 0;
              padding: 20px;
              background: #f8fafc;
              color: #0f172a;
              display: flex;
              justify-content: center;
            }
            .receipt {
              width: 100%;
              max-width: 360px;
              background: #ffffff;
              border: 1px solid #cbd5e1;
              border-radius: 16px;
              padding: 20px;
            }
            .top {
              display: flex;
              align-items: center;
              justify-content: space-between;
              padding-bottom: 12px;
              border-bottom: 1px dashed #94a3b8;
            }
            .brand {
              display: flex;
              align-items: center;
              gap: 10px;
            }
            .logo-frame {
              display: block;
              width: 42px;
              height: 42px;
              flex: 0 0 auto;
            }
            .logo-image {
              display: block;
              width: 100%;
              height: 100%;
              filter: drop-shadow(0 0 5px rgba(6, 182, 212, .3));
            }
            .badge {
              font-size: 11px;
              font-weight: 700;
              padding: 4px 10px;
              border-radius: 999px;
              background: #dcfce7;
              color: #166534;
            }
            .highlight {
              display: flex;
              justify-content: space-between;
              gap: 12px;
              margin-top: 14px;
              padding: 12px;
              border-radius: 10px;
              background: #f1f5f9;
            }
            .highlight small {
              display: block;
              font-size: 10px;
              color: #475569;
              text-transform: uppercase;
            }
            .highlight strong {
              font-size: 16px;
              color: #0f172a;
            }
            .qr-box {
              text-align: center;
              margin: 16px 0;
            }
            .code {
              font-weight: 700;
              font-size: 14px;
              margin-top: 8px;
            }
            .verify {
              font-size: 11px;
              color: #334155;
              margin-top: 4px;
              word-break: break-all;
            }
            .rows p {
              display: flex;
              justify-content: space-between;
              gap: 10px;
              margin: 8px 0;
              font-size: 13px;
              border-bottom: 1px solid #f1f5f9;
              padding-bottom: 6px;
            }
            .rows span { color: #475569; }
            .footer {
              margin-top: 14px;
              text-align: center;
              font-size: 12px;
              color: #15803d;
              font-weight: 600;
            }
            .payment-warning {
              margin-top: 12px;
              padding: 10px;
              border-radius: 7px;
              background: #fff7ed;
              color: #9a3412;
              font-size: 11px;
              font-weight: 700;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <div class="receipt">
            <div class="top">
              <div class="brand">
                <span class="logo-frame">
                  <svg class="logo-image" viewBox="0 0 100 100" fill="none" role="img" aria-label="SmartPark 3D logo">
                    <defs><linearGradient id="receipt-brand-gradient" x1="13" y1="15" x2="83" y2="84" gradientUnits="userSpaceOnUse"><stop stop-color="#38bdf8"/><stop offset="1" stop-color="#10b981"/></linearGradient></defs>
                    <ellipse cx="50" cy="50" rx="43" ry="24" transform="rotate(-34 50 50)" stroke="url(#receipt-brand-gradient)" stroke-opacity=".65" stroke-width="2"/>
                    <path d="M50 8 79 21v25c0 20-12 36-29 46-17-10-29-26-29-46V21L50 8Z" fill="#07131c" fill-opacity=".82" stroke="url(#receipt-brand-gradient)" stroke-width="4" stroke-linejoin="round"/>
                    <path d="M36 28h19c10 0 16 6 16 15s-6 15-16 15h-7v15H36V28Zm12 10v10h7c3 0 5-1 5-5s-2-5-5-5h-7Z" fill="url(#receipt-brand-gradient)" fill-rule="evenodd" clip-rule="evenodd"/>
                    <circle cx="83" cy="20" r="3" fill="#7ce8c0"/>
                  </svg>
                </span>
                <div>
                  <div style="font-weight:800;font-size:15px;">SmartPark 3D</div>
                  <div style="font-size:11px;color:#64748b;">SMART PARKING Receipt</div>
                </div>
              </div>
              <div class="badge">${escapeHtml(item.payment?.status || "PAID")} · ${escapeHtml(item.payment?.method || "CASH")}</div>
            </div>

            <div class="highlight">
              <div>
                <small>Car Number</small>
                <strong>${escapeHtml(item.vehicleNumber || "—")}</strong>
              </div>
              <div style="text-align:right;">
                <small>Slot Number</small>
                <strong>${escapeHtml(item.slot?.slotNumber || "—")}</strong>
              </div>
            </div>

            <div class="qr-box">
              <div>${qrSvgHtml}</div>
              <div class="code">${escapeHtml(item.bookingCode || "")}</div>
              <div class="verify">Verify Code: <strong>${escapeHtml(verifyCode)}</strong></div>
            </div>

            <div class="rows">
              <p><span>Phone Number</span><strong>${phoneNo}</strong></p>
              <p><span>Customer</span><strong>${escapeHtml(item.customerName || item.user?.name || "Walk-in")}</strong></p>
              ${categoryRow}
              ${hourlyRateRow}
              <p><span>${item.payment?.status === "PENDING_VERIFICATION" ? "Amount" : "Amount Paid"}</span><strong>${money(item.totalAmount)}</strong></p>
              ${transactionRow}
              <p><span>Entry Time</span><strong>${entryTime}</strong></p>
            </div>

            ${pendingPaymentWarning}
            <div class="footer">${item.payment?.status === "PENDING_VERIFICATION" ? "Do not allow entry until UPI receipt verification." : "Gate entry/exit ke waqt QR ya Verify Code dikhayein."}</div>
          </div>
          <script>
            window.onload = function () {
              setTimeout(function () {
                window.print();
              }, 200);
            };
          </script>
        </body>
      </html>
    `);
    printWin.document.close();
  }

  async function createSlot(e) {
    e.preventDefault();

    try {
      await request("/admin/slots", {
        method: "POST",
        body: JSON.stringify({
          ...newSlot,
          floor: Number(newSlot.floor),
          pricePerHour: Math.round(Number(newSlot.pricePerHour) * 100)
        })
      });

      setMessage("New parking slot added.");
      setNewSlot({
        slotNumber: "", floor: 1, vehicleType: "CAR", pricePerHour: 50
      });
      loadData();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function scanQR(e) {
    e.preventDefault();
    setScanResult(null);
    setMessage("");

    const inputToken = scanToken.trim();
    if (!inputToken) return;

    const matchedWalkin = walkinEntries.find(
      item =>
        (item.qrToken || "").toLowerCase() === inputToken.toLowerCase() ||
        (item.bookingCode || "").toLowerCase() === inputToken.toLowerCase()
    );

    if (matchedWalkin) {
      const isCheckout = scanAction === "CHECK_OUT";
      const updatedWalkins = walkinEntries.map(item =>
        item.id === matchedWalkin.id
          ? {
              ...item,
              status: isCheckout ? "COMPLETED" : "CHECKED_IN",
              lastScanAction: scanAction,
              lastScanAt: new Date().toISOString()
            }
          : item
      );
      saveWalkins(updatedWalkins);

      if (matchedWalkin.slotId) {
        setSlots(prev =>
          prev.map(s =>
            s.id === matchedWalkin.slotId
              ? { ...s, status: isCheckout ? "AVAILABLE" : "OCCUPIED" }
              : s
          )
        );
      }

      const verifiedResult = {
        message: isCheckout
          ? `Check-out verified for ${matchedWalkin.vehicleNumber}. Slot freed!`
          : `Check-in verified for ${matchedWalkin.vehicleNumber}. Ticket valid!`,
        booking: {
          bookingCode: matchedWalkin.bookingCode,
          vehicleNumber: matchedWalkin.vehicleNumber,
          customer: matchedWalkin.customerName || matchedWalkin.phone || "Walk-in Customer",
          slot: matchedWalkin.slot?.slotNumber || "—"
        }
      };

      setScanResult(verifiedResult);
      setMessage(verifiedResult.message);
      return;
    }

    try {
      if (!localStorage.getItem("sp_token")) {
        setMessage("Your Admin screen is open, but this browser has no SmartPark login token. Sign out and log in again before scanning.");
        return;
      }
      const result = await request("/security/scan", {
        method: "POST",
        body: JSON.stringify({
          qrToken: inputToken,
          action: scanAction
        })
      });
      setScanResult(result);
      setMessage(result.message);
      await loadData();
    } catch (error) {
      if (error.status === 401) {
        setMessage(`Ticket verification was rejected (401): ${error.message}. The saved login token may be expired or invalid; log out and back in.`);
      } else if (error.status === 403) {
        setMessage(`Ticket verification is not permitted (403): ${error.message}`);
      } else if (error.status === 404) {
        setMessage(`Ticket verification endpoint was not found (404): ${error.message}`);
      } else {
        setMessage(error.status
          ? `Ticket verification failed (${error.status}): ${error.message}`
          : `Ticket verification could not reach the server: ${error.message}`);
      }
    }
  }

  async function verifyPendingUpi(bookingId) {
    setLoading(true);
    setMessage("");
    try {
      const data = await request(`/security/bookings/${bookingId}/verify-upi`, {
        method: "POST"
      });
      setBookings(current => current.map(booking =>
        booking.id === bookingId
          ? {
              ...booking,
              status: "CONFIRMED",
              payment: { ...booking.payment, ...data.booking.payment, status: "PAID" }
            }
          : booking
      ));
      setScanResult(current =>
        current?.booking?.id === bookingId
          ? {
              ...current,
              message: data.message,
              needsPaymentVerification: false,
              booking: { ...current.booking, paymentStatus: "PAID" }
            }
          : current
      );
      setMessage(data.message);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function openPublicBooking() {
    window.history.pushState({}, "", "/book");
    setPublicBookingMode(true);
    setPublicPaymentDraft(null);
    setPublicPass(null);
    setMessage("");
  }

  function closePublicBooking() {
    window.history.pushState({}, "", "/");
    setPublicBookingMode(false);
    setPublicPaymentDraft(null);
    setMessage("");
  }

  function preparePublicPayment(event) {
    event.preventDefault();
    const category = CUSTOMER_BOOKING_CATEGORIES[publicBookingForm.vehicleCategory];
    const slot = slots.find(item => item.id === publicBookingForm.slotId);
    const hours = Number(publicBookingForm.hours);
    if (!slot || slot.status !== "AVAILABLE" || !category ||
        !Number.isInteger(hours) || hours < 1 || hours > 72) {
      setMessage("Choose an available slot and a valid duration.");
      return;
    }

    setMessage("");
    setPublicPaymentDraft({
      ...publicBookingForm,
      vehicleNumber: publicBookingForm.vehicleNumber.trim().toUpperCase(),
      phone: publicBookingForm.phone.trim(),
      customerName: publicBookingForm.customerName.trim(),
      vehicleType: category.apiType,
      amountPaise: hours * slot.pricePerHour,
      slotNumber: slot.slotNumber,
      floor: slot.floor,
      hours
    });
  }

  async function confirmPublicPayment() {
    if (!publicPaymentDraft) return;
    setLoading(true);
    setMessage("");
    try {
      const data = await request("/public/bookings/confirm", {
        method: "POST",
        body: JSON.stringify({
          slotId: publicPaymentDraft.slotId,
          vehicleType: publicPaymentDraft.vehicleType,
          vehicleCategory: publicPaymentDraft.vehicleCategory,
          vehicleNumber: publicPaymentDraft.vehicleNumber,
          phone: publicPaymentDraft.phone,
          customerName: publicPaymentDraft.customerName,
          hours: publicPaymentDraft.hours
        })
      });
      const booking = {
        ...data.booking,
        hourlyRateRupees: publicPaymentDraft.amountPaise / publicPaymentDraft.hours / 100
      };
      setPublicPass(booking);
      setPublicPaymentDraft(null);
      setSlots(current => current.map(slot =>
        slot.id === booking.slotId ? { ...slot, status: "OCCUPIED" } : slot
      ));
    } catch (error) {
      setMessage(error.message);
      if (error.message.includes("no longer available")) {
        setPublicPaymentDraft(null);
        try {
          const slotData = await request("/slots");
          setSlots(slotData.slots || []);
        } catch (refreshError) {
          console.error("Public slot refresh failed:", refreshError);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  const publicCategory = CUSTOMER_BOOKING_CATEGORIES[publicBookingForm.vehicleCategory];
  const publicAvailableSlots = slots.filter(slot =>
    slot.status === "AVAILABLE" && slot.vehicleType === publicCategory?.apiType
  );
  const publicSelectedSlot = publicAvailableSlots.find(slot => slot.id === publicBookingForm.slotId);
  const publicAmountPaise = publicSelectedSlot
    ? Number(publicBookingForm.hours || 0) * publicSelectedSlot.pricePerHour
    : 0;
  const publicUpiLink = publicPaymentDraft
    ? `upi://pay?${new URLSearchParams({
        pa: upiConfig.upiId,
        pn: "SmartPark",
        am: (publicPaymentDraft.amountPaise / 100).toFixed(2),
        cu: "INR",
        tn: publicPaymentDraft.vehicleNumber
      }).toString()}`
    : "";

  if (publicBookingMode) {
    return (
      <>
        <main className="self-booking-page">
          <header className="self-booking-header">
            <BrandLogo size={42} />
            <div>
              <strong>SmartPark 3D</strong>
              <small>Customer self-booking</small>
            </div>
            <button type="button" className="secondary-btn" onClick={closePublicBooking}>Login</button>
          </header>

          <section className="self-booking-card">
            {publicPass ? (
              <div className="public-pass smart-Receipt-card">
                <div className="self-booking-heading">
                  <span className="eyebrow">BOOKING PASS</span>
                  <h1>Your parking pass is ready</h1>
                  <p>Keep this pass ready for Gate/Admin payment verification.</p>
                </div>
                <div className="public-pass-qr">
                  <QRCodeSVG value={publicPass.qrToken || publicPass.bookingCode} size={210} />
                </div>
                <strong className="public-booking-code">{publicPass.bookingCode}</strong>
                <div className="public-pass-details">
                  <p><span>Vehicle</span><b>{publicPass.vehicleNumber}</b></p>
                  <p><span>Slot</span><b>{publicPass.slot?.slotNumber}</b></p>
                  <p><span>Phone</span><b>{publicPass.phone}</b></p>
                  {publicPass.customerName && <p><span>Customer</span><b>{publicPass.customerName}</b></p>}
                  <p><span>Category</span><b>{publicPass.vehicleCategory}</b></p>
                  <p>
                    <span>{publicPass.payment?.status === "PENDING_VERIFICATION" ? "Amount" : "Amount paid"}</span>
                    <b>{money(publicPass.totalAmount)}</b>
                  </p>
                  <p><span>Payment status</span><b>{publicPass.payment?.status}</b></p>
                </div>
                {publicPass.payment?.status === "PENDING_VERIFICATION" ? (
                  <p className="ticket-warning public-payment-warning">
                    Payment Pending Gate/Admin Verification — Not valid until UPI receipt is verified.
                  </p>
                ) : (
                  <p className="ticket-success public-payment-warning">
                    UPI receipt verified. Show this QR at the parking gate.
                  </p>
                )}
                <div className="public-pass-actions">
                  <button type="button" className="primary-btn" onClick={() => printReceiptReceipt(publicPass)}>
                    Print Pass
                  </button>
                  <button type="button" className="secondary-btn" onClick={() => printReceiptReceipt(publicPass)}>
                    Save Receipt as PDF
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="self-booking-heading">
                  <span className="eyebrow">NO ACCOUNT REQUIRED</span>
                  <h1>Book parking from your phone</h1>
                  <p>Choose an available slot, pay with UPI, and get your digital gate pass.</p>
                </div>

                <form className="self-booking-form" onSubmit={preparePublicPayment}>
                  <label>
                    Vehicle number *
                    <input
                      required
                      minLength={2}
                      maxLength={20}
                      placeholder="MH12AB1234"
                      autoCapitalize="characters"
                      value={publicBookingForm.vehicleNumber}
                      disabled={Boolean(publicPaymentDraft)}
                      onChange={event => setPublicBookingForm({
                        ...publicBookingForm,
                        vehicleNumber: event.target.value.toUpperCase()
                      })}
                    />
                  </label>
                  <label>
                    Phone number *
                    <input
                      required
                      type="tel"
                      minLength={5}
                      maxLength={30}
                      inputMode="tel"
                      placeholder="9876543210"
                      autoComplete="tel"
                      value={publicBookingForm.phone}
                      disabled={Boolean(publicPaymentDraft)}
                      onChange={event => setPublicBookingForm({
                        ...publicBookingForm,
                        phone: event.target.value
                      })}
                    />
                  </label>
                  <label>
                    Customer name (optional)
                    <input
                      maxLength={100}
                      placeholder="Your name"
                      autoComplete="name"
                      value={publicBookingForm.customerName}
                      disabled={Boolean(publicPaymentDraft)}
                      onChange={event => setPublicBookingForm({
                        ...publicBookingForm,
                        customerName: event.target.value
                      })}
                    />
                  </label>
                  <label>
                    Vehicle category *
                    <select
                      value={publicBookingForm.vehicleCategory}
                      disabled={Boolean(publicPaymentDraft)}
                      onChange={event => setPublicBookingForm({
                        ...publicBookingForm,
                        vehicleCategory: event.target.value,
                        slotId: ""
                      })}
                    >
                      {Object.entries(CUSTOMER_BOOKING_CATEGORIES).map(([key, category]) => (
                        <option key={key} value={key}>{category.label}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Available parking slot *
                    <select
                      required
                      value={publicBookingForm.slotId}
                      disabled={Boolean(publicPaymentDraft)}
                      onChange={event => setPublicBookingForm({
                        ...publicBookingForm,
                        slotId: event.target.value
                      })}
                    >
                      <option value="">Select an available slot</option>
                      {publicAvailableSlots.map(slot => (
                        <option key={slot.id} value={slot.id}>
                          {slot.slotNumber} · Floor {slot.floor} · {money(slot.pricePerHour)}/hour
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Duration (hours) *
                    <input
                      required
                      type="number"
                      min="1"
                      max="72"
                      step="1"
                      value={publicBookingForm.hours}
                      disabled={Boolean(publicPaymentDraft)}
                      onChange={event => setPublicBookingForm({
                        ...publicBookingForm,
                        hours: Number(event.target.value)
                      })}
                    />
                  </label>

                  <div className="public-total">
                    <span>Total amount</span>
                    <strong>{money(publicAmountPaise)}</strong>
                  </div>

                  {!publicPaymentDraft ? (
                    <button
                      type="submit"
                      className="primary-btn full"
                      disabled={!publicAvailableSlots.length || publicAmountPaise <= 0}
                    >
                      Proceed to UPI Pay ({money(publicAmountPaise)})
                    </button>
                  ) : (
                    <button type="button" className="secondary-btn full" onClick={() => setPublicPaymentDraft(null)}>
                      Edit booking details
                    </button>
                  )}
                  {!publicAvailableSlots.length && (
                    <p className="empty">No available slots for this vehicle category right now.</p>
                  )}
                </form>

                {publicPaymentDraft && (
                  <section className="public-upi-panel">
                    <h2>Pay ₹{(publicPaymentDraft.amountPaise / 100).toFixed(2)} with UPI</h2>
                    <p>Pay first using your UPI app or scan the QR, then confirm below to receive your pass.</p>
                    <a className="primary-btn full" href={publicUpiLink}>
                      Pay Now via GPay / PhonePe / Paytm
                    </a>
                    <div className="owner-upi-card">
                      <strong>Scan SmartPark's UPI QR</strong>
                      {ownerQrAvailable ? (
                        <img
                          src="/my-upi-qr.png"
                          alt="SmartPark owner UPI QR code"
                          onError={() => setOwnerQrAvailable(false)}
                        />
                      ) : (
                        <QRCodeSVG value={publicUpiLink} size={210} />
                      )}
                      <small>Use the exact amount shown above.</small>
                    </div>
                    <button
                      type="button"
                      className="primary-btn full"
                      disabled={loading}
                      onClick={confirmPublicPayment}
                    >
                      {loading ? "Confirming payment..." : "I Have Paid — Get My Parking Pass"}
                    </button>
                    <small className="payment-attestation">Only confirm after completing the UPI payment.</small>
                  </section>
                )}
              </>
            )}
            {message && <div className="notice" role="status">{message}</div>}
          </section>
        </main>
        {splashVisible && <StartupSplash exiting={splashExiting} />}
      </>
    );
  }

  if (!user) {
    return (
      <>
      <div className="auth-screen">
        <div className="auth-left">
          <div className="auth-brand-row">
            <div className="brand">
              <BrandLogo className="brand-icon" size={42} />
              <span>SmartPark <b>3D</b></span>
            </div>
            {installPrompt && (
              <button type="button" className="install-btn" onClick={installMobileApp} aria-label="Install Mobile App" title="Install Mobile App">
                <Download size={16} />
                <span>Install Mobile App</span>
              </button>
            )}
          </div>

          <div className="auth-hero">
            <span className="eyebrow">SMART PARKING MANAGEMENT</span>
            <h1>Parking made<br /><span>smarter.</span></h1>
            <p>Find your space. Book your slot. Park without stress.</p>
            <div className="hero-stats">
              <div><b>24/7</b><small>Smart Access</small></div>
              <div><b>3D</b><small>Parking System</small></div>
              <div><b>QR</b><small>Digital Tickets</small></div>
            </div>
          </div>
        </div>

        <div className="auth-right">
          <div className={`auth-card${mode === "forgot" ? " otp-modal" : ""}`}>
            <div className="auth-symbol"><LockKeyhole size={25} /></div>
            <h2>{mode === "login" ? "Welcome back" : mode === "register" ? "Create account" : "Reset password"}</h2>
            <p>{mode === "login"
              ? "Login to your SmartPark account"
              : mode === "register"
                ? "Register as a new customer"
                : `Step ${resetStep} of 3 · ${resetStep === 1 ? "Find your account" : resetStep === 2 ? "Enter your reset code" : "Choose a new password"}`}</p>

            {mode === "forgot" ? (
              <form onSubmit={submitPasswordReset}>
                {resetStep === 1 && (
                  <>
                    <label>Email or mobile number</label>
                    <input
                      required
                      autoComplete="username"
                      placeholder="you@example.com or 9876543210"
                      value={resetFlow.identifier}
                      onChange={e => setResetFlow({ ...resetFlow, identifier: e.target.value })}
                    />
                  </>
                )}
                {resetStep === 2 && (
                  <>
                    <label>6-digit code</label>
                    <input
                      required
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength="6"
                      placeholder="Enter your reset code"
                      value={resetFlow.otp}
                      onChange={e => setResetFlow({ ...resetFlow, otp: e.target.value.replace(/\D/g, "") })}
                    />
                    {resetFlow.demoOtp && <div className="demo-otp">Demo code: <b>{resetFlow.demoOtp}</b></div>}
                  </>
                )}
                {resetStep === 3 && (
                  <>
                    <label>New password</label>
                    <input
                      required
                      type="password"
                      minLength="6"
                      autoComplete="new-password"
                      placeholder="At least 6 characters"
                      value={resetFlow.newPassword}
                      onChange={e => setResetFlow({ ...resetFlow, newPassword: e.target.value })}
                    />
                  </>
                )}
                <button className="primary-btn full" disabled={loading}>
                  {loading ? "Please wait..." : resetStep === 1 ? "Send reset code" : resetStep === 2 ? "Verify code" : "Save new password"}
                </button>
                {resetStep > 1 && (
                  <button type="button" className="reset-back" onClick={() => { setResetStep(resetStep - 1); setMessage(""); }}>
                    Back
                  </button>
                )}
              </form>
            ) : (
              <form onSubmit={submitAuth}>
                {mode === "register" && (
                  <>
                    <label>Full name</label>
                    <input required placeholder="Enter your name"
                      value={form.name}
                      onChange={e => setForm({ ...form, name: e.target.value })} />

                    <label>Phone number</label>
                    <input required placeholder="10 digit mobile number"
                      value={form.phone}
                      onChange={e => setForm({ ...form, phone: e.target.value })} />
                  </>
                )}

                <label>Email address</label>
                <input required type="email" placeholder="you@example.com"
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })} />

                <label>Password</label>
                <input required type="password" minLength="6" placeholder="Minimum 6 characters"
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })} />

                {mode === "login" && (
                  <button type="button" className="forgot-link" onClick={openPasswordReset}>Forgot password?</button>
                )}
                <button className="primary-btn full" disabled={loading}>
                  {loading ? "Please wait..." : mode === "login" ? "Login to account" : "Create account"}
                </button>
              </form>
            )}

            {mode === "login" && (
              <button type="button" className="self-booking-shortcut" onClick={openPublicBooking}>
                <ParkingSquare size={19} />
                <span>
                  <strong>Customer Self-Booking</strong>
                  <small>Book &amp; Pay on Phone — no login required</small>
                </span>
              </button>
            )}

            <div className="auth-switch">
              {mode === "forgot" ? "Remembered your password?" : mode === "login" ? "New to SmartPark?" : "Already have an account?"}
              <button type="button" onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setMessage("");
              }}>
                {mode === "login" ? "Create account" : "Login"}
              </button>
            </div>

            {message && <div className="notice">{message}</div>}
          </div>
        </div>
      </div>
      <SupportChatWidget user={user} />
      {splashVisible && <StartupSplash exiting={splashExiting} />}
      </>
    );
  }

  const availableSlots = slots.filter(s =>
    s.status === "AVAILABLE" &&
    s.vehicleType === bookingForm.vehicleType
  );

  const walkinAvailableSlots = slots.filter(s =>
    s.status === "AVAILABLE" &&
    s.vehicleType === getWalkinApiType(walkinForm.vehicleType)
  );

  const allCombinedBookings = user.role === "ADMIN"
    ? [...walkinEntries, ...bookings]
    : bookings;

  const filteredBookings = allCombinedBookings.filter(b => {
    const query = carFilter.trim().toLowerCase();
    if (!query) return true;
    return (
      (b.vehicleNumber || "").toLowerCase().includes(query) ||
      (b.phone || b.user?.phone || "").toLowerCase().includes(query) ||
      (b.bookingCode || "").toLowerCase().includes(query) ||
      (b.slot?.slotNumber || "").toLowerCase().includes(query)
    );
  });

  const activeOnlyBookings = filteredBookings.filter(
    b => b.status !== "COMPLETED" && b.status !== "CANCELLED"
  );

  const listToRender = showAllHistory ? filteredBookings : activeOnlyBookings;
  function exportHistoryCsv() {
    const columns = [
      ["Receipt ID", item => item.bookingCode],
      ["Vehicle Plate", item => item.vehicleNumber],
      ["Vehicle Category", item => item.vehicleCategory || item.vehicleType],
      ["Customer", item => item.customerName || item.user?.name],
      ["Phone", item => item.phone || item.user?.phone],
      ["Slot", item => item.slot?.slotNumber],
      ["Status", item => item.status],
      ["Payment", item => item.payment?.status || "PAID"],
      ["Payment Mode", item => item.payment?.method],
      ["Amount (INR)", item => ((item.totalAmount || 0) / 100).toFixed(2)],
      ["Entry Time", item => item.startTime ? new Date(item.startTime).toLocaleString("en-IN") : ""],
      ["Exit Time", item => item.endTime ? new Date(item.endTime).toLocaleString("en-IN") : ""]
    ];
    const encodeCell = value => {
      const text = value == null ? "" : String(value);
      const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safeText.replace(/"/g, '""')}"`;
    };
    const csv = [
      columns.map(([label]) => encodeCell(label)).join(","),
      ...listToRender.map(item => columns.map(([, getValue]) => encodeCell(getValue(item))).join(","))
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `smartpark-history-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function exportAnalyticsCsv() {
    const reportRows = analyticsView === "monthly"
      ? analyticsData.monthly.map(item => [item.month, item.entries, (item.revenue / 100).toFixed(2)])
      : analyticsData.yearly.map(item => [item.year, item.entries, (item.revenue / 100).toFixed(2)]);
    const encodeCell = value => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [
      ["Period", "Entries", "Paid Revenue (INR)"].map(encodeCell).join(","),
      ...reportRows.map(row => row.map(encodeCell).join(","))
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `smartpark-${analyticsView}-report-${analyticsYear}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  const chartRows = analyticsView === "monthly" ? analyticsData.monthly : analyticsData.yearly;
  const maxEntries = Math.max(1, ...chartRows.map(item => item.entries || 0));
  const maxRevenue = Math.max(1, ...chartRows.map(item => item.revenue || 0));
  const maxMonthlyEntries = Math.max(1, ...analyticsData.monthly.map(item => item.entries || 0));

  const navigateTo = (nextPage) => {
    setPage(nextPage);
    setMobileNavOpen(false);
  };

  return (
    <>
    <div className="app-shell">
      {mobileNavOpen && (
        <button
          type="button"
          className="drawer-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside className={`sidebar${mobileNavOpen ? " sidebar-open" : ""}`}>
        <div className="brand">
          <BrandLogo className="brand-icon" size={42} />
          <span>SmartPark <b>3D</b></span>
        </div>
        <button type="button" className="drawer-close" aria-label="Close navigation menu" onClick={() => setMobileNavOpen(false)}>
          <X size={20} />
        </button>

        <div className="side-label">MAIN MENU</div>

        <button type="button" className={page === "dashboard" ? "nav active" : "nav"}
          onClick={() => navigateTo("dashboard")}>
          <LayoutDashboard size={19} /> Dashboard
        </button>

        {user.role === "CUSTOMER" && (
          <>
            <button type="button" className={page === "book" ? "nav active" : "nav"}
              onClick={() => navigateTo("book")}>
              <ParkingSquare size={19} /> Book Parking
            </button>
            <button type="button" className={page === "bookings" ? "nav active" : "nav"}
              onClick={() => navigateTo("bookings")}>
              <Ticket size={19} /> My Bookings
            </button>
          </>
        )}

        {user.role === "ADMIN" && (
          <>
            <button type="button" className={page === "walkin" ? "nav active" : "nav"}
              onClick={() => navigateTo("walkin")}>
              <Car size={19} /> Car Entry / Receipt
            </button>
            <button type="button" className={page === "slots" ? "nav active" : "nav"}
              onClick={() => navigateTo("slots")}>
              <ParkingSquare size={19} /> Manage Slots
            </button>
            <button type="button" className={page === "bookings" ? "nav active" : "nav"}
              onClick={() => navigateTo("bookings")}>
              <Ticket size={19} /> Bookings & History
            </button>
            <button type="button" className={page === "users" ? "nav active" : "nav"}
              onClick={() => navigateTo("users")}>
              <Users size={19} /> Users & Login Logs
            </button>
            <button type="button" className={page === "analytics" ? "nav active" : "nav"}
              onClick={() => navigateTo("analytics")}>
              <BarChart3 size={19} /> Analytics
            </button>
            <button type="button" className={page === "helpline" ? "nav active" : "nav"}
              onClick={() => navigateTo("helpline")}>
              <Headphones size={19} /> Customer Helpline
            </button>
          </>
        )}

        {(user.role === "SECURITY" || user.role === "ADMIN") && (
          <button type="button" className={page === "security" ? "nav active" : "nav"}
            onClick={() => navigateTo("security")}>
            <ScanLine size={19} /> Security Scanner
          </button>
        )}

        <div className="sidebar-bottom">
          <div className="user-mini">
            <div className="avatar">{user.name?.charAt(0).toUpperCase()}</div>
            <div><b>{user.name}</b><small>{user.role}</small></div>
          </div>
          <button type="button" className="nav logout" onClick={logout}>
            <LogOut size={19} /> Logout
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <button type="button" className="menu-toggle" aria-label="Open navigation menu" onClick={() => setMobileNavOpen(true)}>
              <Menu size={20} />
            </button>
            <div className="breadcrumb">SmartPark 3D / {page}</div>
            <h2>
              {page === "dashboard" ? "Dashboard" :
                page === "walkin" ? "Car Entry & Payment Receipt" :
                page === "book" ? "Book Parking" :
                page === "bookings" ? "Bookings & All History" :
                page === "slots" ? "Manage Parking Slots" :
                page === "users" ? "Users & Login Logs" :
                page === "analytics" ? "Parking Analytics" :
                page === "helpline" ? "Customer Helpline" : "Security Scanner"}
            </h2>
          </div>
          <div className="topbar-actions">
            {installPrompt && (
              <button type="button" className="install-btn" onClick={installMobileApp} aria-label="Install Mobile App" title="Install Mobile App">
                <Download size={16} />
                <span>Install Mobile App</span>
              </button>
            )}
            <div className="system-status">
              <span className="online-dot"></span>
              <span>System Online</span>
              <span className="status-divider">•</span>
              <b>{user.role}</b>
            </div>
            <div className="top-user">
              <div className="avatar">{user.name?.charAt(0).toUpperCase()}</div>
              <span>{user.name}</span>
            </div>
            <button type="button" className="top-logout" onClick={logout} aria-label="Log out" title="Log out">
              <LogOut size={17} />
            </button>
          </div>
        </header>

        {message && (
          <div className="notice">
            {message}
            <button type="button" onClick={() => setMessage("")}>×</button>
          </div>
        )}
        {page === "dashboard" && loadError && (
          <div className="load-fallback" role="status">
            <span>{loadError}</span>
            <button type="button" onClick={loadData} disabled={dashboardLoading}>
              {dashboardLoading ? "Refreshing…" : "Retry"}
            </button>
          </div>
        )}

        {page === "dashboard" && (
          <>
            <div className="welcome-banner">
              <div>
                <span className="eyebrow">SMARTPARK 3D CONTROL CENTER</span>
                <h1>Operations Overview</h1>
                <p>Real-time visibility into your parking operations.</p>
                <div className="banner-actions">
                  {user.role === "ADMIN" ? (
                    <>
                      <button type="button" className="primary-btn" onClick={() => navigateTo("walkin")}><Plus size={17} /> New Car Entry</button>
                      <button type="button" className="banner-secondary" onClick={() => navigateTo("security")}><ScanLine size={17} /> Scan Ticket</button>
                    </>
                  ) : user.role === "CUSTOMER" ? (
                    <button type="button" className="primary-btn" onClick={() => navigateTo("book")}><Plus size={17} /> Book Parking</button>
                  ) : (
                    <button type="button" className="primary-btn" onClick={() => navigateTo("security")}><ScanLine size={17} /> Scan Ticket</button>
                  )}
                  <span className="date-badge"><Clock3 size={15} />{currentTime.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                </div>
              </div>
              <div className="banner-art"><CarFront size={82} className="banner-car" /></div>
            </div>

            <div className={`stats-grid${user.role === "ADMIN" ? "" : " compact-stats"}`}>
              <div className="stat-card"><div className="stat-top"><small>Total Slots</small><div className="stat-icon blue"><ParkingSquare /></div></div><h2>{dashboardLoading && totalSlotsCount === 0 ? <span className="skeleton skeleton-number" aria-label="Loading total slots" /> : totalSlotsCount.toLocaleString("en-IN")}</h2><span className="stat-foot"><span className="stat-accent blue-accent"></span>Across all floors</span></div>
              <div className="stat-card"><div className="stat-top"><small>Available Slots</small><div className="stat-icon green"><CheckCircle2 /></div></div><h2>{dashboardLoading && availableSlotsCount === 0 ? <span className="skeleton skeleton-number" aria-label="Loading available slots" /> : availableSlotsCount.toLocaleString("en-IN")}</h2><span className="stat-foot"><span className="stat-accent green-accent"></span>Ready for parking</span></div>
              <div className="stat-card"><div className="stat-top"><small>{user.role === "CUSTOMER" ? "My Bookings" : "Total Entries"}</small><div className="stat-icon purple"><Ticket /></div></div><h2>{dashboardLoading && totalEntriesCount === 0 ? <span className="skeleton skeleton-number" aria-label="Loading entries" /> : totalEntriesCount.toLocaleString("en-IN")}</h2><span className="stat-foot"><span className="stat-accent purple-accent"></span>Recorded activity</span></div>
              {user.role === "ADMIN" && (
                <div className="stat-card">
                  <div className="stat-top"><small>Paid Revenue</small><div className="stat-icon orange"><Wallet /></div></div>
                  <h2 className="mono">{dashboardLoading && !overview ? <span className="skeleton skeleton-number" aria-label="Loading paid revenue" /> : money(paidRevenueCount)}</h2>
                  <span className="stat-foot"><span className="stat-accent orange-accent"></span>Confirmed payments</span>
                </div>
              )}
            </div>

            {user.role === "ADMIN" && (
              <section className="panel dashboard-analytics">
                <div className="panel-heading">
                  <div>
                    <h3>Analytics Snapshot · {analyticsYear}</h3>
                    <p>{analyticsData.monthly.reduce((sum, item) => sum + item.entries, 0).toLocaleString()} recorded check-ins this year</p>
                  </div>
                  <button type="button" className="secondary-btn" onClick={() => navigateTo("analytics")}>
                    <BarChart3 size={16} /> View analytics
                  </button>
                </div>
                <div className="snapshot-metrics">
                  <div><small>Paid revenue</small><strong>{money(analyticsData.monthly.reduce((sum, item) => sum + item.revenue, 0))}</strong></div>
                  <div><small>Most used slot</small><strong>{analyticsData.peakSlots[0]?.slotNumber || "—"}</strong></div>
                  <div><small>Peak slot check-ins</small><strong>{analyticsData.peakSlots[0]?.entries ?? 0}</strong></div>
                </div>
                <div className="mini-bars" aria-label="Monthly parking check-ins">
                  {analyticsData.monthly.map((item, index) => (
                    <div key={item.month} title={`${item.month}: ${item.entries} entries`} style={{ "--stagger-delay": `${index * 35}ms` }}>
                      <span style={{ height: `${Math.max(3, (item.entries / maxMonthlyEntries) * 100)}%` }} />
                      <small>{item.month.slice(0, 1)}</small>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {user.role === "CUSTOMER" && (
              <div className="panel">
                <h3>Quick Actions</h3>
                <p>Start your parking experience.</p>
                <button type="button" className="primary-btn" onClick={() => setPage("book")}><ParkingSquare size={18} /> Book a Parking Slot</button>
                <button type="button" className="secondary-btn" onClick={() => setPage("bookings")}>View My Bookings</button>
              </div>
            )}

            {user.role === "ADMIN" && (
              <div className="panel">
                <h3>Administrator Control Center</h3>
                <p>Register incoming cars, issue payment Receipt, and manage parking slots.</p>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <button type="button" className="primary-btn" onClick={() => setPage("walkin")}><Car size={18} /> Car Entry / Receipt</button>
                  <button type="button" className="secondary-btn" onClick={() => setPage("slots")}><Plus size={18} /> Add Parking Slot</button>
                  <button type="button" className="secondary-btn" onClick={() => { setShowAllHistory(true); setPage("bookings"); }}><History size={18} /> All History</button>
                </div>
              </div>
            )}

            {user.role === "SECURITY" && (
              <div className="panel">
                <h3>Gate Security</h3>
                <p>Verify customer tickets and manage entry and exit.</p>
                <button type="button" className="primary-btn" onClick={() => setPage("security")}><ScanLine size={18} /> Open Scanner</button>
              </div>
            )}
          </>
        )}

        {page === "users" && user.role === "ADMIN" && (
          <>
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h3>Registered Users</h3>
                  <p>{usersActivity.users.length} accounts · Login activity refreshes every 30 seconds</p>
                </div>
                <span className="live-label"><span className="online-dot" /> LIVE</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Total Bookings</th><th>Joined</th></tr></thead>
                  <tbody>
                    {usersActivity.users.map(account => (
                      <tr key={account.id}>
                        <td>{account.name}</td>
                        <td>{account.email}</td>
                        <td>{account.phone || "—"}</td>
                        <td><span className="status">{account.role}</span></td>
                        <td>{account.totalBookings}</td>
                        <td>{new Date(account.createdAt).toLocaleDateString("en-IN")}</td>
                      </tr>
                    ))}
                    {!usersActivity.users.length && <tr><td colSpan="6" className="empty-cell">No registered users found.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="panel">
              <div className="panel-heading">
                <div><h3><Activity size={17} /> Login Activity Audit Log</h3><p>Most recent 500 login attempts, including failed attempts</p></div>
              </div>
              <div className="table-wrap">
                <table className="activity-table">
                  <thead><tr><th>User</th><th>Email</th><th>Role</th><th>Login time</th><th>IP address</th><th>Device</th><th>Status</th></tr></thead>
                  <tbody>
                    {usersActivity.loginLogs.map((entry, index) => (
                      <tr key={`${entry.loginTime}-${entry.userEmail}-${index}`}>
                        <td>{entry.userName}</td>
                        <td>{entry.userEmail}</td>
                        <td>{entry.role}</td>
                        <td>{new Date(entry.loginTime).toLocaleString("en-IN")}</td>
                        <td className="mono">{entry.ipAddress}</td>
                        <td className="device-cell" title={entry.deviceInfo}>{entry.deviceInfo}</td>
                        <td><span className={`status ${entry.status === "SUCCESS" ? "status-paid" : "status-occupied"}`}>{entry.status}</span></td>
                      </tr>
                    ))}
                    {!usersActivity.loginLogs.length && <tr><td colSpan="7" className="empty-cell">No login attempts recorded yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {page === "helpline" && user.role === "ADMIN" && (
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h3>Customer Support Tickets</h3>
                <p>Review and resolve requests submitted through SmartPark AI Help.</p>
              </div>
              <span className="status">{supportTickets.filter(ticket => ticket.status === "OPEN").length} open</span>
            </div>
            <div className="support-admin-list">
              {supportTickets.map(ticket => (
                <article className="support-admin-ticket" key={ticket.id}>
                  <div className="support-admin-ticket-top">
                    <div><strong>{ticket.category}</strong><small>{ticket.name} · {ticket.contact}</small></div>
                    <span className={`status ${ticket.status === "RESOLVED" ? "status-paid" : "status-occupied"}`}>{ticket.status}</span>
                  </div>
                  <p>{ticket.message}</p>
                  <small>Submitted {new Date(ticket.createdAt).toLocaleString("en-IN")}</small>
                  {ticket.resolution && <div className="support-resolution"><b>Resolution:</b> {ticket.resolution}</div>}
                  {ticket.status !== "RESOLVED" && (
                    <div className="support-resolve-row">
                      <input
                        aria-label={`Resolution for ${ticket.name}`}
                        placeholder="Optional resolution note"
                        maxLength={1000}
                        value={ticketResolutions[ticket.id] || ""}
                        onChange={event => setTicketResolutions({ ...ticketResolutions, [ticket.id]: event.target.value })}
                      />
                      <button type="button" className="primary-btn" onClick={() => resolveSupportTicket(ticket)}>Mark Resolved</button>
                    </div>
                  )}
                </article>
              ))}
              {!supportTickets.length && <p className="empty">No customer support tickets yet.</p>}
            </div>
          </section>
        )}

        {page === "analytics" && user.role === "ADMIN" && (
          <>
            <section className="panel">
              <div className="analytics-toolbar">
                <div>
                  <h3>Parking Performance</h3>
                  <p>Check-ins are based on verified gate scans; revenue includes paid bookings.</p>
                </div>
                <div className="analytics-controls">
                  <select aria-label="Analytics year" value={analyticsYear} onChange={e => setAnalyticsYear(Number(e.target.value))}>
                    {Array.from({ length: 7 }, (_, index) => new Date().getFullYear() - index).map(year => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                  <div className="view-toggle" role="group" aria-label="Analytics period">
                    <button type="button" className={analyticsView === "monthly" ? "selected" : ""} onClick={() => setAnalyticsView("monthly")}>Monthly</button>
                    <button type="button" className={analyticsView === "yearly" ? "selected" : ""} onClick={() => setAnalyticsView("yearly")}>Yearly</button>
                  </div>
                  <button type="button" className="secondary-btn" onClick={exportAnalyticsCsv} disabled={!chartRows.length}>
                    <Download size={16} /> Export Report CSV
                  </button>
                </div>
              </div>
              <div className="chart-grid">
                <div className="chart-card">
                  <h4>{analyticsView === "monthly" ? "Monthly Entries" : "Entries by Year"}</h4>
                  <div className="chart-bars">
                    {chartRows.map((item, index) => (
                      <div className="chart-column" key={analyticsView === "monthly" ? item.month : item.year} style={{ "--stagger-delay": `${index * 35}ms` }}>
                        <span className="chart-value">{item.entries.toLocaleString()}</span>
                        <div className="chart-track"><div className="chart-bar entries-bar" style={{ height: `${Math.max(3, (item.entries / maxEntries) * 100)}%` }} /></div>
                        <span className="chart-label">{analyticsView === "monthly" ? item.month : item.year}</span>
                      </div>
                    ))}
                    {!chartRows.length && <p className="empty">No entry data for this period.</p>}
                  </div>
                </div>
                <div className="chart-card">
                  <h4>{analyticsView === "monthly" ? "Monthly Paid Revenue" : "Paid Revenue by Year"}</h4>
                  <div className="chart-bars">
                    {chartRows.map((item, index) => (
                      <div className="chart-column" key={analyticsView === "monthly" ? item.month : item.year} style={{ "--stagger-delay": `${index * 35}ms` }}>
                        <span className="chart-value">{money(item.revenue)}</span>
                        <div className="chart-track"><div className="chart-bar revenue-bar" style={{ height: `${Math.max(3, (item.revenue / maxRevenue) * 100)}%` }} /></div>
                        <span className="chart-label">{analyticsView === "monthly" ? item.month : item.year}</span>
                      </div>
                    ))}
                    {!chartRows.length && <p className="empty">No revenue data for this period.</p>}
                  </div>
                </div>
              </div>
            </section>
            <section className="panel">
              <div className="panel-heading"><div><h3>Peak Slot Usage</h3><p>Most frequently checked-in parking slots across all recorded activity</p></div></div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Rank</th><th>Slot</th><th>Floor</th><th>Verified Check-ins</th></tr></thead>
                  <tbody>
                    {analyticsData.peakSlots.map((slot, index) => (
                      <tr key={slot.id}><td>#{index + 1}</td><td>{slot.slotNumber}</td><td>{slot.floor}</td><td>{slot.entries}</td></tr>
                    ))}
                    {!analyticsData.peakSlots.length && <tr><td colSpan="4" className="empty-cell">No verified check-ins recorded yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {page === "walkin" && user.role === "ADMIN" && (
          <>
            <section className="panel">
              <div className="panel-heading">
                <div><h3>UPI Payment Settings</h3><p>Configure the merchant ID used to generate Google Pay and PhonePe QR codes.</p></div>
              </div>
              <form className="form-grid" onSubmit={saveUpiSettings}>
                <div><label>UPI ID</label><input required value={upiDraft.upiId} onChange={event => setUpiDraft({ ...upiDraft, upiId: event.target.value })} placeholder="merchant@bank" /></div>
                <div><label>Merchant Name</label><input required maxLength={80} value={upiDraft.merchantName} onChange={event => setUpiDraft({ ...upiDraft, merchantName: event.target.value })} /></div>
                <div className="form-action"><button type="submit" className="secondary-btn" disabled={loading}>Save UPI Settings</button></div>
              </form>
            </section>
            <div className="panel">
              <h3>New Car Entry & Payment Receipt</h3>
              <p>Vehicle, rate, duration aur payment details enter karke a digital parking pass generate karein.</p>

              <form onSubmit={handleWalkinEntry} className="form-grid">
                <div>
                  <label>Car / Vehicle Number *</label>
                  <input
                    required
                    placeholder="MH12AB1234"
                    value={walkinForm.vehicleNumber}
                    onChange={e => setWalkinForm({ ...walkinForm, vehicleNumber: e.target.value.toUpperCase() })}
                  />
                </div>

                <div>
                  <label>Phone Number *</label>
                  <input
                    required
                    type="tel"
                    placeholder="9876543210"
                    value={walkinForm.phone}
                    onChange={e => setWalkinForm({ ...walkinForm, phone: e.target.value })}
                  />
                </div>

                <div>
                  <label>Customer Name (Optional)</label>
                  <input
                    placeholder="Customer name"
                    value={walkinForm.customerName}
                    onChange={e => setWalkinForm({ ...walkinForm, customerName: e.target.value })}
                  />
                </div>

                <div>
                  <label>Vehicle Category</label>
                  <select
                    value={walkinForm.vehicleType}
                    onChange={e => {
                      const vehicleType = e.target.value;
                      const rate = WALKIN_VEHICLE_CATEGORIES[vehicleType].hourlyRate;
                      setWalkinForm({
                        ...walkinForm,
                        vehicleType,
                        slotId: "",
                        amountRupees: rate * Number(walkinForm.hours || 1)
                      });
                    }}
                  >
                    {Object.entries(WALKIN_VEHICLE_CATEGORIES).map(([value, category]) => (
                      <option key={value} value={value}>
                        {category.label} — ₹{category.hourlyRate}/hr
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rate-summary">
                  <span>Hourly rate</span>
                  <strong>₹{WALKIN_VEHICLE_CATEGORIES[walkinForm.vehicleType]?.hourlyRate || 0}<small> / hour</small></strong>
                  <small>Rate calculated from vehicle category</small>
                </div>

                <div>
                  <label>Parking Slot Number *</label>
                  <select
                    required
                    value={walkinForm.slotId}
                    onChange={e => {
                      setWalkinForm({
                        ...walkinForm,
                        slotId: e.target.value,
                      });
                    }}
                  >
                    <option value="">Select available slot</option>
                    {walkinAvailableSlots.map(slot => (
                      <option key={slot.id} value={slot.id}>
                        {slot.slotNumber} (Floor {slot.floor}) - ₹{WALKIN_VEHICLE_CATEGORIES[walkinForm.vehicleType]?.hourlyRate}/hr
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label>Duration (Hours)</label>
                  <input
                    required
                    type="number"
                    min="1"
                    max="72"
                    value={walkinForm.hours}
                    onChange={e => {
                      const hrs = Number(e.target.value || 1);
                      const hourlyRate = WALKIN_VEHICLE_CATEGORIES[walkinForm.vehicleType]?.hourlyRate || 0;
                      setWalkinForm({
                        ...walkinForm,
                        hours: hrs,
                        amountRupees: hourlyRate * hrs
                      });
                    }}
                  />
                </div>

                <div>
                  <label>Total Amount (₹) *</label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={walkinForm.amountRupees}
                    onChange={e => setWalkinForm({ ...walkinForm, amountRupees: e.target.value })}
                  />
                </div>

                <div>
                  <label>Payment Mode</label>
                  <select
                    value={walkinForm.paymentMode}
                    onChange={e => setWalkinForm({ ...walkinForm, paymentMode: e.target.value })}
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI / QR (GPay / PhonePe)</option>
                    <option value="CARD">Card</option>
                  </select>
                </div>

                <div className="form-action" style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <button type="submit" className="primary-btn" disabled={loading || !walkinAvailableSlots.length}>
                    <Receipt size={18} /> {loading ? "Processing..." : "Generate Receipt & Mark Slot"}
                  </button>

                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => { setShowAllHistory(true); setPage("bookings"); }}
                  >
                    <History size={18} /> All History
                  </button>
                </div>
              </form>

              {pendingUpi && (
                <section className="upi-payment-panel">
                  <div>
                    <h3>Scan to pay with UPI</h3>
                    <p>Pay ₹{(pendingUpi.totalAmount / 100).toFixed(2)} to {pendingUpi.upiMerchantName} using Google Pay, PhonePe, or another UPI app.</p>
                    <div className="upi-badges"><span>Google Pay</span><span>PhonePe</span><span>UPI</span></div>
                    <a className="primary-btn" href={pendingUpi.upiUri}>Pay via UPI App</a>
                  </div>
                  <div className="upi-qr"><QRCodeSVG value={pendingUpi.upiUri} size={190} /></div>
                  <div className="upi-confirm">
                    <label htmlFor="upi-utr">UPI Transaction ID / UTR (12 digits)</label>
                    <input
                      id="upi-utr"
                      required
                      inputMode="numeric"
                      pattern="[0-9]{12}"
                      maxLength={12}
                      placeholder="Enter 12-digit UTR"
                      value={utr}
                      onChange={event => setUtr(event.target.value.replace(/\D/g, ""))}
                    />
                    <button type="button" className="primary-btn" disabled={loading || !/^\d{12}$/.test(utr)} onClick={confirmUpiPayment}>
                      {loading ? "Saving payment..." : "Confirm Payment & Generate Receipt"}
                    </button>
                    <button type="button" className="secondary-btn" onClick={() => { setPendingUpi(null); setUtr(""); }}>Cancel UPI payment</button>
                  </div>
                </section>
              )}

              {!walkinAvailableSlots.length && (
                <p className="empty">No available slots for this vehicle category.</p>
              )}
            </div>

            <div className="panel">
              <h3>Live Slot Marking (Car Numbers)</h3>
              <div className="slot-grid">
                {slots.map((s, index) => {
                  const parked = allCombinedBookings.find(
                    b => (b.slotId === s.id || b.slot?.id === s.id || b.slot?.slotNumber === s.slotNumber) &&
                      b.status !== "COMPLETED" && b.status !== "CANCELLED"
                  );
                  const slotStatus = parked || s.status === "BOOKED" ? "OCCUPIED" : s.status;

                  return (
                    <div className={`slot-tile ${slotStatus.toLowerCase()}`} key={s.id} style={{ "--stagger-delay": `${index * 45}ms` }}>
                      <ParkingSquare size={22} />
                      <b>{s.slotNumber}</b>
                      <small>{s.vehicleType} · Floor {s.floor}</small>
                      {parked?.vehicleNumber && (
                        <>
                          <small><b>Car: {parked.vehicleNumber}</b></small>
                          {parked.phone && <small>Ph: {parked.phone}</small>}
                        </>
                      )}
                      <span className={`status status-${slotStatus.toLowerCase()}`}>{slotStatus}</span>
                      {slotStatus === "OCCUPIED" && user.role === "ADMIN" && (
                        <button
                          type="button"
                          className="small-btn"
                          disabled={loading}
                          onClick={() => releaseSlot(s.id, s.slotNumber, parked?.vehicleNumber || "")}
                        >
                          Release / Free Slot
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {page === "book" && user.role === "CUSTOMER" && (
          <div className="panel">
            <h3>Reserve your parking space</h3>
            <p>Select your vehicle and available parking slot.</p>
            <form onSubmit={createBooking} className="form-grid">
              <div>
                <label>Vehicle type</label>
                <select value={bookingForm.vehicleType}
                  onChange={e => setBookingForm({ ...bookingForm, vehicleType: e.target.value, slotId: "" })}>
                  <option value="CAR">Car</option>
                  <option value="BIKE">Bike</option>
                  <option value="SUV">SUV</option>
                </select>
              </div>
              <div>
                <label>Parking slot</label>
                <select required value={bookingForm.slotId}
                  onChange={e => setBookingForm({ ...bookingForm, slotId: e.target.value })}>
                  <option value="">Select available slot</option>
                  {availableSlots.map(slot => (
                    <option key={slot.id} value={slot.id}>
                      {slot.slotNumber} - Floor {slot.floor} - {money(slot.pricePerHour)}/hr
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Car / Vehicle number</label>
                <input required placeholder="MH12AB1234"
                  value={bookingForm.vehicleNumber}
                  onChange={e => setBookingForm({ ...bookingForm, vehicleNumber: e.target.value.toUpperCase() })} />
              </div>
              <div>
                <label>Start time</label>
                <input required type="datetime-local"
                  value={bookingForm.startTime}
                  onChange={e => setBookingForm({ ...bookingForm, startTime: e.target.value })} />
              </div>
              <div>
                <label>End time</label>
                <input required type="datetime-local"
                  value={bookingForm.endTime}
                  onChange={e => setBookingForm({ ...bookingForm, endTime: e.target.value })} />
              </div>
              <div className="form-action">
                <button type="submit" className="primary-btn" disabled={loading || !availableSlots.length}>
                  {loading ? "Creating..." : "Confirm Booking"}
                </button>
              </div>
            </form>
            {!availableSlots.length && <p className="empty">No available slots for this vehicle type.</p>}
          </div>
        )}

        {page === "bookings" && (
          <div className="panel">
            <div className="panel-heading">
              <div>
                <h3>
                  {showAllHistory
                    ? "All History (Sabhi Gaadiyon ka Record)"
                    : user.role === "CUSTOMER"
                      ? "My Parking Bookings"
                      : "Active Bookings"}
                </h3>
                <p>Car number, phone number, slot marking, aur payment Receipt dekhein.</p>
              </div>

              <div className="history-tools">
                <input
                  aria-label="Search booking history by vehicle plate, phone, receipt, or slot"
                  placeholder="Search plate, phone, receipt, or slot..."
                  value={carFilter}
                  onChange={e => setCarFilter(e.target.value)}
                />

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={loadData}
                >
                  <RefreshCw size={16} /> Refresh
                </button>

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={exportHistoryCsv}
                  disabled={!listToRender.length}
                >
                  <Download size={16} /> Export CSV
                </button>

                <button
                  type="button"
                  className={showAllHistory ? "primary-btn" : "secondary-btn"}
                  onClick={() => setShowAllHistory(prev => !prev)}
                >
                  <History size={16} /> {showAllHistory ? "Active Only" : "All History"}
                </button>
              </div>
            </div>

            {listToRender.length === 0 ? (
              <p className="empty">No records found yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Receipt / ID</th>
                      <th>Car Number</th>
                      <th>Phone</th>
                      <th>Slot</th>
                      <th>Paise</th>
                      <th>Status</th>
                      <th>Payment</th>
                      <th>Actions (Alag Buttons)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {listToRender.map(b => (
                      <tr key={b.id}>
                        <td className="receipt-id-cell">
                          <span className="mono receipt-id" title={b.bookingCode || ""}>
                            {(b.bookingCode || "").length > 9 ? `${b.bookingCode.slice(0, 9)}…` : b.bookingCode || "—"}
                          </span>
                        </td>
                        <td><b className="mono">{b.vehicleNumber || "—"}</b></td>
                        <td>{b.phone || b.user?.phone || "—"}</td>
                        <td><b className="mono">{b.slot?.slotNumber || "—"}</b></td>
                        <td className="mono">{money(b.totalAmount)}</td>
                        <td><span className={`status status-${(b.status || "").toLowerCase()}`}>{b.status}</span></td>
                        <td>
                          <span className={`status status-${(b.payment?.status || "PENDING").toLowerCase()}`}>
                            {b.payment?.status || "PENDING"}
                          </span>
                          {b.payment?.status === "PENDING_VERIFICATION" && (
                            <span className="status status-pending-verification">UPI VERIFY REQUIRED</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="small-btn"
                              onClick={() => openTicket(b)}
                            >
                              QR Ticket
                            </button>

                            <button
                              type="button"
                              className="small-btn"
                              onClick={() => openPaymentTicket(b)}
                            >
                              <Receipt size={14} style={{ marginRight: "4px", verticalAlign: "middle" }} />
                              Receipt
                            </button>

                            {user.role === "ADMIN" && b.payment?.status === "PENDING_VERIFICATION" && (
                              <button
                                type="button"
                                className="small-btn verify-upi-btn"
                                disabled={loading}
                                onClick={() => verifyPendingUpi(b.id)}
                              >
                                Mark UPI Paid &amp; Verify
                              </button>
                            )}

                            {b.payment?.status !== "PAID" && user.role === "CUSTOMER" && (
                              <button
                                type="button"
                                className="small-btn pay-btn"
                                onClick={() => pay(b)}
                              >
                                Pay Now
                              </button>
                            )}

                            {b.isWalkin && b.status !== "COMPLETED" && user.role === "ADMIN" && (
                              <button
                                type="button"
                                className="small-btn"
                                onClick={() => releaseWalkinSlot(b)}
                              >
                                Exit / Free Slot
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {page === "slots" && user.role === "ADMIN" && (
          <>
            <div className="panel">
              <h3>Add New Parking Slot</h3>
              <form onSubmit={createSlot} className="form-grid">
                <div><label>Slot number</label><input required placeholder="A21" value={newSlot.slotNumber} onChange={e => setNewSlot({ ...newSlot, slotNumber: e.target.value })} /></div>
                <div><label>Floor</label><input required type="number" min="1" value={newSlot.floor} onChange={e => setNewSlot({ ...newSlot, floor: e.target.value })} /></div>
                <div><label>Vehicle type</label><select value={newSlot.vehicleType} onChange={e => setNewSlot({ ...newSlot, vehicleType: e.target.value })}><option value="CAR">Car</option><option value="BIKE">Bike</option></select></div>
                <div><label>Price per hour (₹)</label><input required type="number" min="1" value={newSlot.pricePerHour} onChange={e => setNewSlot({ ...newSlot, pricePerHour: e.target.value })} /></div>
                <div className="form-action"><button type="submit" className="primary-btn"><Plus size={18} /> Add Slot</button></div>
              </form>
            </div>
            <div className="panel">
              <h3>Parking Layout</h3>
              <div className="slot-grid">
                {slots.map((s, index) => {
                  const parked = allCombinedBookings.find(
                    b => (b.slotId === s.id || b.slot?.id === s.id || b.slot?.slotNumber === s.slotNumber) &&
                      b.status !== "COMPLETED" && b.status !== "CANCELLED"
                  );
                  const slotStatus = parked || s.status === "BOOKED" ? "OCCUPIED" : s.status;

                  return (
                    <div className={`slot-tile ${slotStatus.toLowerCase()}`} key={s.id} style={{ "--stagger-delay": `${index * 45}ms` }}>
                      <ParkingSquare size={22} />
                      <b>{s.slotNumber}</b>
                      <small>{s.vehicleType} · Floor {s.floor}</small>
                      {parked?.vehicleNumber && (
                        <>
                          <small><b>Car: {parked.vehicleNumber}</b></small>
                          {parked.phone && <small>Ph: {parked.phone}</small>}
                        </>
                      )}
                      <span className={`status status-${slotStatus.toLowerCase()}`}>{slotStatus}</span>
                      {slotStatus === "OCCUPIED" && (
                        <button
                          type="button"
                          className="small-btn"
                          disabled={loading}
                          onClick={() => releaseSlot(s.id, s.slotNumber, parked?.vehicleNumber || "")}
                        >
                          Release / Free Slot
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {page === "security" && (user.role === "ADMIN" || user.role === "SECURITY") && (
          <div className="panel scanner-panel">
            <div className="scanner-icon"><ScanLine size={40} /></div>
            <h3>Parking Ticket Verification</h3>
            <p>Enter the QR token or Receipt code to verify entry or exit.</p>
            <form onSubmit={scanQR}>
              <label>QR Token / Receipt Code</label>
              <input required placeholder="Paste QR token or code here"
                value={scanToken} onChange={e => setScanToken(e.target.value)} />
              <label>Action</label>
              <select value={scanAction} onChange={e => setScanAction(e.target.value)}>
                <option value="CHECK_IN">Vehicle Check In</option>
                <option value="CHECK_OUT">Vehicle Check Out</option>
              </select>
              <button type="submit" className="primary-btn full"><ShieldCheck size={18} /> Verify Ticket</button>
            </form>
            {scanResult && (
              <div className="scan-result">
                <CheckCircle2 size={24} />
                <h3>{scanResult.message}</h3>
                {scanResult.needsPaymentVerification && (
                  <div className="scan-payment-warning">
                    <span className="status status-pending-verification">PAYMENT PENDING VERIFICATION</span>
                    <p>Check the UPI receipt against the bank/UPI transaction before approving. Entry is not valid yet.</p>
                  </div>
                )}
                <p>Booking: {scanResult.booking.bookingCode}</p>
                <p>Vehicle: {scanResult.booking.vehicleNumber}</p>
                <p>Customer: {scanResult.booking.customer}</p>
                <p>Slot: {scanResult.booking.slot}</p>
                {scanResult.booking.totalAmount !== undefined && (
                  <p>Amount: {money(scanResult.booking.totalAmount)}</p>
                )}
                {scanResult.booking.paymentStatus && (
                  <p>Payment status: <span className={`status status-${scanResult.booking.paymentStatus.toLowerCase()}`}>
                    {scanResult.booking.paymentStatus}
                  </span></p>
                )}
                {scanResult.needsPaymentVerification && (
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={loading}
                    onClick={() => verifyPendingUpi(scanResult.booking.id)}
                  >
                    {loading ? "Verifying..." : "Mark UPI Paid & Verify"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {ticket && (
        <div className="modal-backdrop" onClick={() => setTicket(null)}>
          <div className="ticket-modal" onClick={e => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setTicket(null)}>×</button>
            <div className="ticket-brand"><BrandLogo size={34} /> SmartPark 3D</div>
            <h2>Parking QR Ticket</h2>
            <div className="ticket-qr">
              <QRCodeSVG value={ticket.qrToken || ticket.bookingCode} size={190} />
            </div>
            <h3>{ticket.bookingCode}</h3>
            <div className="ticket-details">
              <p><span>Parking Slot</span><b>{ticket.slot?.slotNumber}</b></p>
              <p><span>Car Number</span><b>{ticket.vehicleNumber}</b></p>
              {ticket.phone && <p><span>Phone Number</span><b>{ticket.phone}</b></p>}
              <p><span>Amount</span><b>{money(ticket.totalAmount)}</b></p>
              <p><span>Booking Status</span><b>{ticket.status}</b></p>
              <p><span>Payment</span><b>{ticket.payment?.status}</b></p>
            </div>
            {ticket.status !== "CONFIRMED" || ticket.payment?.status !== "PAID"
              ? <p className="ticket-warning">Payment is pending. This ticket is not valid for entry yet.</p>
              : <p className="ticket-success">Payment confirmed. Show this QR at the parking gate.</p>}
            <button type="button" className="primary-btn full" onClick={() => printReceiptReceipt(ticket)}>Print / Save Ticket as PDF</button>
          </div>
        </div>
      )}

      {celebrationReceipt && (
        <div className="success-celebration" role="status" aria-live="assertive">
          <div className="success-check" aria-hidden="true">
            <svg viewBox="0 0 64 64">
              <circle cx="32" cy="32" r="28" />
              <path d="M18 33.5 27 42l19-21" />
            </svg>
          </div>
          <h2>Payment successful</h2>
          <p>Your paid parking receipt is ready.</p>
        </div>
      )}

      {paymentTicket && (
        <div className="modal-backdrop" onClick={() => setPaymentTicket(null)}>
          <div
            className="ticket-modal smart-Receipt-card"
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: "430px",
              width: "100%",
              padding: "22px",
              borderRadius: "18px"
            }}
          >
            <button type="button" className="modal-close" onClick={() => setPaymentTicket(null)}>×</button>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                paddingBottom: "14px",
                borderBottom: "1px dashed rgba(148, 163, 184, 0.35)"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <BrandLogo className="brand-icon" size={42} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: "16px", lineHeight: 1.1 }}>
                    SmartPark <span style={{ color: "#38bdf8" }}>3D</span>
                  </div>
                  <div style={{ fontSize: "11px", opacity: 0.75, letterSpacing: "0.06em" }}>
                    DIGITAL PARKING PASS
                  </div>
                </div>
              </div>

              <span
                style={{
                  padding: "5px 10px",
                  borderRadius: "999px",
                  fontSize: "11px",
                  fontWeight: 700,
                  background: "rgba(16, 185, 129, 0.16)",
                  color: "#34d399",
                  border: "1px solid rgba(16, 185, 129, 0.35)"
                }}
              >
                {paymentTicket.payment?.status || "PAID"} · {paymentTicket.payment?.method || "CASH"}
              </span>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px",
                marginTop: "14px",
                padding: "12px",
                borderRadius: "12px",
                background: "rgba(15, 23, 42, 0.55)",
                border: "1px solid rgba(148, 163, 184, 0.2)"
              }}
            >
              <div>
                <div style={{ fontSize: "11px", opacity: 0.7 }}>CAR NUMBER</div>
                <div style={{ fontSize: "16px", fontWeight: 800, marginTop: "2px" }}>
                  {paymentTicket.vehicleNumber || "—"}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: "11px", opacity: 0.7 }}>SLOT NUMBER</div>
                <div style={{ fontSize: "16px", fontWeight: 800, color: "#38bdf8", marginTop: "2px" }}>
                  {paymentTicket.slot?.slotNumber || "—"}
                </div>
              </div>
            </div>

            <div style={{ textAlign: "center", marginTop: "14px" }}>
              <div
                className="ticket-qr"
                style={{
                  display: "inline-flex",
                  padding: "10px",
                  borderRadius: "14px",
                  
                background: "#ffffff"
                }}
              >
                <QRCodeSVG
                  value={paymentTicket.qrToken || paymentTicket.bookingCode}
                  size={136}
                />
              </div>
              <div style={{ fontWeight: 700, marginTop: "8px", fontSize: "14px" }}>
                {paymentTicket.bookingCode}
              </div>
              <div style={{ fontSize: "11px", opacity: 0.75, marginTop: "2px", wordBreak: "break-all" }}>
                Verify Code: <b>{paymentTicket.qrToken || paymentTicket.bookingCode}</b>
              </div>
            </div>

            <div className="ticket-details" style={{ marginTop: "14px" }}>
              <p><span>Phone Number</span><b>{paymentTicket.phone || paymentTicket.user?.phone || "—"}</b></p>
              {paymentTicket.customerName && (
                <p><span>Customer</span><b>{paymentTicket.customerName}</b></p>
              )}
              {paymentTicket.vehicleCategory && (
                <p><span>Vehicle Category</span><b>{paymentTicket.vehicleCategory}</b></p>
              )}
              {paymentTicket.hourlyRateRupees > 0 && (
                <p><span>Hourly Rate</span><b>₹{paymentTicket.hourlyRateRupees}/hr</b></p>
              )}
              <p><span>Amount Paid</span><b>{money(paymentTicket.totalAmount)}</b></p>
              {paymentTicket.payment?.utr && <p><span>UPI Transaction ID / UTR</span><b>{paymentTicket.payment.utr}</b></p>}
              <p><span>Entry Time</span><b>{new Date(paymentTicket.startTime || Date.now()).toLocaleString("en-IN")}</b></p>
            </div>

            <p className="ticket-success" style={{ marginTop: "10px", fontSize: "12px" }}>
              Gate entry/exit ke waqt QR ya Verify Code scan karein.
            </p>

            <button
              type="button"
              className="primary-btn full"
              onClick={() => printReceiptReceipt(paymentTicket)}
            >
              Print / Save Parking Pass
            </button>
          </div>
        </div>
      )}
    </div>
    <SupportChatWidget user={user} />
    {splashVisible && <StartupSplash exiting={splashExiting} />}
    </>
  );
}