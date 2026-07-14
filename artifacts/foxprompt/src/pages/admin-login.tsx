import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth-context";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, Lock, Eye, EyeOff, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";

// ── Creator photo pool (randomised on mount, cycles every 5 s) ──────────────
const CREATOR_PHOTOS = [
  {
    url: "https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=1200&q=85",
    keyword: "Aurora Borealis Lake",
    creator: "Landscape Creator",
  },
  {
    url: "https://images.unsplash.com/photo-1448375240586-882707db888b?w=1200&q=85",
    keyword: "Golden Hour Forest",
    creator: "Nature Creator",
  },
  {
    url: "https://images.unsplash.com/photo-1520637836862-4d197d17c38a?w=1200&q=85",
    keyword: "Fantasy Castle Cliff",
    creator: "Fantasy Creator",
  },
  {
    url: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=1200&q=85",
    keyword: "Space Station Orbit",
    creator: "Sci-Fi Creator",
  },
  {
    url: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200&q=85",
    keyword: "Snowy Mountain Peak",
    creator: "Adventure Creator",
  },
  {
    url: "https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=1200&q=85",
    keyword: "Japanese Temple Mist",
    creator: "Cultural Creator",
  },
  {
    url: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=1200&q=85",
    keyword: "Dragon Rider Sky",
    creator: "Epic Creator",
  },
  {
    url: "https://images.unsplash.com/photo-1509316785289-025f5b846b35?w=1200&q=85",
    keyword: "Desert Dunes Sunrise",
    creator: "Minimalist Creator",
  },
];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Animated photo panel ─────────────────────────────────────────────────────
function CreatorPhotoPanel() {
  const [queue] = useState(() => shuffle(CREATOR_PHOTOS));
  const [index, setIndex] = useState(0);

  // Cycle every 5 s
  useEffect(() => {
    const id = setInterval(() => setIndex((i) => (i + 1) % queue.length), 5000);
    return () => clearInterval(id);
  }, [queue.length]);

  const photo = queue[index];

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Background photo — crossfade between items */}
      <AnimatePresence mode="wait">
        <motion.img
          key={photo.url}
          src={photo.url}
          alt={photo.keyword}
          className="absolute inset-0 w-full h-full object-cover"
          initial={{ opacity: 0, scale: 1.06 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.9, ease: "easeInOut" }}
        />
      </AnimatePresence>

      {/* Gradient scrim */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/10" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/30 to-transparent" />

      {/* Top badge */}
      <div className="absolute top-6 left-6">
        <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md border border-white/15 rounded-full px-3 py-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
          <span className="text-white/80 text-xs font-medium tracking-wide">Live · Creator Feed</span>
        </div>
      </div>

      {/* Bottom prompt info */}
      <div className="absolute bottom-0 left-0 right-0 p-7">
        <AnimatePresence mode="wait">
          <motion.div
            key={photo.keyword}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            {/* Creator label */}
            <p className="text-orange-400 text-xs font-semibold tracking-widest uppercase mb-1.5">
              {photo.creator}
            </p>

            {/* Keyword / prompt */}
            <h2 className="text-white text-2xl font-black leading-tight mb-3">
              {photo.keyword}
            </h2>

            {/* Prompt chip */}
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-3 py-1.5">
              <span className="text-white/60 text-[11px] font-medium">Prompt by</span>
              <span className="text-white text-[11px] font-semibold">the creator user</span>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Progress dots */}
        <div className="flex gap-1.5 mt-5">
          {queue.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              className="h-1 rounded-full transition-all duration-300"
              style={{
                width: i === index ? "20px" : "6px",
                backgroundColor: i === index ? "#f97316" : "rgba(255,255,255,0.3)",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function AdminLoginPage() {
  const [, setLocation] = useLocation();
  const { user, isLoaded, refetch } = useAuth();

  const [adminExists, setAdminExists] = useState<boolean | null>(null);
  const [mode, setMode] = useState<"login" | "setup">("login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [setupSuccess, setSetupSuccess] = useState(false);

  useEffect(() => {
    if (isLoaded && user?.isAdmin) setLocation("/admin");
  }, [isLoaded, user, setLocation]);

  useEffect(() => {
    fetch("/api/auth/admin-exists", { credentials: "include" })
      .then((r) => r.json())
      .then((d: { exists: boolean }) => {
        setAdminExists(d.exists);
        setMode(d.exists ? "login" : "setup");
      })
      .catch(() => setAdminExists(true));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json() as { error?: string; isAdmin?: boolean };
      if (!res.ok) { setError(data.error || "Login failed"); return; }
      if (!data.isAdmin) { setError("This account does not have admin privileges."); return; }
      await refetch();
      setLocation("/admin");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) { setError("Passwords do not match."); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/setup-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json() as { error?: string };
      if (!res.ok) { setError(data.error || "Setup failed"); return; }
      setSetupSuccess(true);
      await refetch();
      setTimeout(() => setLocation("/admin"), 1200);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (adminExists === null || !isLoaded) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-950">
      {/* ── Left: sign-in form ──────────────────────────────────────────── */}
      <div className="relative flex flex-col items-center justify-center w-full lg:w-[440px] xl:w-[480px] shrink-0 px-8 py-12">
        {/* Subtle grid bg */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff06_1px,transparent_1px),linear-gradient(to_bottom,#ffffff06_1px,transparent_1px)] bg-[size:40px_40px]" />

        <div className="relative w-full max-w-sm">
          {/* Brand */}
          <div className="mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/20 mb-5">
              <Shield className="w-6 h-6 text-orange-400" />
            </div>
            <h1 className="text-2xl font-black text-white">Admin Portal</h1>
            <p className="text-slate-400 text-sm mt-1">FoxPrompt · Secure Access</p>
          </div>

          {/* Card */}
          <div className="bg-slate-800/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-7 shadow-2xl">
            {mode === "setup" ? (
              <>
                <div className="mb-5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs font-semibold">
                    ✦ First-time setup
                  </span>
                  <h2 className="text-base font-bold text-white mt-3">Create admin account</h2>
                  <p className="text-slate-400 text-xs mt-1">No admin exists yet. Set your credentials to get started.</p>
                </div>

                {setupSuccess ? (
                  <div className="flex flex-col items-center gap-3 py-6">
                    <CheckCircle2 className="w-10 h-10 text-green-400" />
                    <p className="text-white font-semibold">Admin created! Redirecting…</p>
                  </div>
                ) : (
                  <form onSubmit={handleSetup} className="space-y-3.5">
                    <InputField label="Admin Email" type="email" value={email} onChange={setEmail}
                      placeholder="admin@example.com" autoComplete="email" />
                    <PasswordField label="Password" value={password} onChange={setPassword}
                      placeholder="Min. 8 characters" show={showPassword} onToggle={() => setShowPassword(v => !v)}
                      autoComplete="new-password" />
                    <InputField label="Confirm Password" type={showPassword ? "text" : "password"}
                      value={confirmPassword} onChange={setConfirmPassword}
                      placeholder="Repeat password" autoComplete="new-password" />
                    {error && <ErrorBox message={error} />}
                    <SubmitButton loading={loading} label="Create Admin Account" />
                  </form>
                )}
              </>
            ) : (
              <>
                <div className="mb-5">
                  <h2 className="text-base font-bold text-white">Sign in</h2>
                  <p className="text-slate-400 text-xs mt-1">Enter your admin credentials to continue.</p>
                </div>
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <InputField label="Admin Email" type="email" value={email} onChange={setEmail}
                    placeholder="admin@example.com" autoComplete="email" />
                  <PasswordField label="Password" value={password} onChange={setPassword}
                    placeholder="••••••••" show={showPassword} onToggle={() => setShowPassword(v => !v)}
                    autoComplete="current-password" />
                  {error && <ErrorBox message={error} />}
                  <SubmitButton loading={loading} icon={<Lock className="w-3.5 h-3.5" />} label="Sign in to Admin" />
                </form>
              </>
            )}
          </div>

          <p className="text-center text-slate-700 text-xs mt-5">Protected area · FoxPrompt Admin Portal</p>
        </div>
      </div>

      {/* ── Right: animated creator photo panel (hidden on small screens) ── */}
      <div className="hidden lg:block flex-1 relative">
        <CreatorPhotoPanel />
      </div>
    </div>
  );
}

// ── Shared micro-components ───────────────────────────────────────────────────
function InputField({ label, type, value, onChange, placeholder, autoComplete }: {
  label: string; type: string; value: string; onChange: (v: string) => void;
  placeholder: string; autoComplete?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-300 mb-1.5">{label}</label>
      <input
        type={type} value={value} onChange={(e) => onChange(e.target.value)}
        required placeholder={placeholder} autoComplete={autoComplete}
        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/60 border border-slate-600/50 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500/60 text-sm transition"
      />
    </div>
  );
}

function PasswordField({ label, value, onChange, placeholder, show, onToggle, autoComplete }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder: string; show: boolean; onToggle: () => void; autoComplete?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-300 mb-1.5">{label}</label>
      <div className="relative">
        <input
          type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
          required placeholder={placeholder} autoComplete={autoComplete}
          className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-900/60 border border-slate-600/50 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500/60 text-sm transition"
        />
        <button type="button" onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition">
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2 text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2.5">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function SubmitButton({ loading, label, icon }: { loading: boolean; label: string; icon?: React.ReactNode }) {
  return (
    <button type="submit" disabled={loading}
      className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-white font-semibold text-sm disabled:opacity-60 disabled:cursor-not-allowed transition-colors mt-1 flex items-center justify-center gap-2">
      {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Working…</> : <>{icon}{label}</>}
    </button>
  );
}
