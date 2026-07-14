import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard, Users, Sparkles, LogOut, Shield,
  Copy, Heart, TrendingUp, Star, StarOff, Trash2,
  Plus, Loader2, Menu, X, ChevronRight, Activity,
  AlertCircle, ImagePlus, CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  useListPrompts, useListCategories, useToggleFeaturePrompt,
  useDeletePrompt, useCreatePrompt, getListPromptsQueryKey,
} from "@workspace/api-client-react";

// ─── Types ───────────────────────────────────────────────────────────────────

type Section = "dashboard" | "users" | "prompts" | "add";

interface AnalyticsData {
  totals: {
    total_users: number; total_prompts: number; total_copies: number;
    total_likes: number; featured_count: number;
    new_users_week: number; new_prompts_week: number;
  };
  topPrompts: { id: number; title: string; copy_count: number; like_count: number; is_featured: boolean; category_name: string }[];
  categories: { name: string; icon_emoji: string; prompt_count: number; total_copies: number }[];
  recentUsers: { username: string; email: string; created_at: string; is_admin: boolean }[];
}

// ─── Stat Card ───────────────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, sub, accent = "orange" }: {
  icon: React.ElementType; label: string; value: number | string; sub?: string; accent?: string;
}) {
  const colors: Record<string, string> = {
    orange: "bg-orange-500/10 border-orange-500/20 text-orange-400",
    blue:   "bg-blue-500/10 border-blue-500/20 text-blue-400",
    green:  "bg-green-500/10 border-green-500/20 text-green-400",
    purple: "bg-purple-500/10 border-purple-500/20 text-purple-400",
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 flex items-start gap-4"
    >
      <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${colors[accent]}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-2xl font-black text-white">{typeof value === "number" ? value.toLocaleString() : value}</p>
        <p className="text-sm font-medium text-slate-300">{label}</p>
        {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
      </div>
    </motion.div>
  );
}

// ─── Dashboard Section ────────────────────────────────────────────────────────

function DashboardSection() {
  const { data, isLoading } = useQuery<AnalyticsData>({
    queryKey: ["admin-analytics"],
    queryFn: () => fetch("/api/admin/analytics", { credentials: "include" }).then((r) => r.json()),
    staleTime: 30_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl bg-slate-700/40" />)}
        </div>
        <Skeleton className="h-64 rounded-2xl bg-slate-700/40" />
      </div>
    );
  }
  if (!data || !data.totals) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-slate-500">
        <AlertCircle className="w-8 h-8" />
        <p>Could not load analytics. You may need to seed some data first.</p>
      </div>
    );
  }

  const { totals, topPrompts = [], categories = [], recentUsers = [] } = data;
  const maxCopies = Math.max(...topPrompts.map((p) => p.copy_count), 1);

  return (
    <div className="space-y-8">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users}     label="Total Users"   value={totals.total_users}   sub={`+${totals.new_users_week} this week`} accent="blue" />
        <StatCard icon={Sparkles}  label="Total Prompts" value={totals.total_prompts} sub={`+${totals.new_prompts_week} this week`} accent="orange" />
        <StatCard icon={Copy}      label="Total Copies"  value={totals.total_copies}  sub="all-time" accent="green" />
        <StatCard icon={Heart}     label="Total Likes"   value={totals.total_likes}   sub={`${totals.featured_count} featured`} accent="purple" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Top Prompts */}
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-orange-400" /> Top Prompts by Copies
          </h3>
          <div className="space-y-3">
            {topPrompts.slice(0, 5).map((p) => (
              <div key={p.id} className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{p.title}</p>
                  <p className="text-xs text-slate-500">{p.category_name}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="flex items-center gap-1.5 justify-end mb-1">
                    <Copy className="w-3 h-3 text-slate-500" />
                    <span className="text-xs text-slate-300 font-medium">{p.copy_count.toLocaleString()}</span>
                  </div>
                  <div className="w-24 h-1.5 rounded-full bg-slate-700">
                    <div
                      className="h-full rounded-full bg-orange-500"
                      style={{ width: `${(p.copy_count / maxCopies) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
            {topPrompts.length === 0 && <p className="text-slate-500 text-sm">No prompts yet.</p>}
          </div>
        </div>

        {/* Recent Users */}
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-400" /> Recent Users
          </h3>
          <div className="space-y-3">
            {recentUsers.slice(0, 6).map((u, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-slate-300 text-xs font-bold shrink-0">
                  {(u.username || u.email)[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{u.username || "—"}</p>
                  <p className="text-xs text-slate-500 truncate">{u.email}</p>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  {u.is_admin && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400 font-medium">Admin</span>
                  )}
                  <span className="text-xs text-slate-600">{new Date(u.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
            {recentUsers.length === 0 && <p className="text-slate-500 text-sm">No users yet.</p>}
          </div>
        </div>
      </div>

      {/* Categories */}
      {categories.length > 0 && (
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-green-400" /> Categories Overview
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {categories.map((c) => (
              <div key={c.name} className="bg-slate-900/50 rounded-xl p-4 border border-slate-700/40">
                <p className="text-2xl mb-1">{c.icon_emoji}</p>
                <p className="text-sm font-semibold text-white">{c.name}</p>
                <p className="text-xs text-slate-500">{c.prompt_count} prompts · {c.total_copies.toLocaleString()} copies</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Users Section ────────────────────────────────────────────────────────────

function UsersSection() {
  const { data, isLoading } = useQuery<AnalyticsData>({
    queryKey: ["admin-analytics"],
    queryFn: () => fetch("/api/admin/analytics", { credentials: "include" }).then((r) => r.json()),
    staleTime: 30_000,
  });

  if (isLoading) return <Skeleton className="h-64 rounded-2xl bg-slate-700/40" />;

  const users = data?.recentUsers ?? [];

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-700/50">
        <h3 className="text-sm font-semibold text-slate-300">Recent Users ({users.length})</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-xs text-slate-500 font-medium border-b border-slate-700/50">
              <th className="text-left px-6 py-3">User</th>
              <th className="text-left px-6 py-3">Email</th>
              <th className="text-left px-6 py-3">Joined</th>
              <th className="text-left px-6 py-3">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/30">
            {users.map((u, i) => (
              <tr key={i} className="hover:bg-slate-700/20 transition-colors">
                <td className="px-6 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-slate-300 text-xs font-bold shrink-0">
                      {(u.username || u.email)[0].toUpperCase()}
                    </div>
                    <span className="text-sm text-white font-medium">{u.username || "—"}</span>
                  </div>
                </td>
                <td className="px-6 py-3 text-sm text-slate-400">{u.email}</td>
                <td className="px-6 py-3 text-sm text-slate-500">{new Date(u.created_at).toLocaleDateString()}</td>
                <td className="px-6 py-3">
                  {u.is_admin
                    ? <span className="text-xs px-2 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400 font-medium">Admin</span>
                    : <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700/60 text-slate-400 border border-slate-600/40 font-medium">User</span>
                  }
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr><td colSpan={4} className="px-6 py-10 text-center text-slate-500 text-sm">No users found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Prompts Section ──────────────────────────────────────────────────────────

function PromptsSection() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: prompts, isLoading } = useListPrompts({ limit: 50 });
  const toggleFeature = useToggleFeaturePrompt();
  const deletePrompt = useDeletePrompt();

  if (isLoading) return <Skeleton className="h-64 rounded-2xl bg-slate-700/40" />;

  const items = prompts?.prompts ?? [];

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-700/50">
        <h3 className="text-sm font-semibold text-slate-300">All Prompts ({items.length})</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-xs text-slate-500 font-medium border-b border-slate-700/50">
              <th className="text-left px-6 py-3">Title</th>
              <th className="text-left px-6 py-3">Category</th>
              <th className="text-left px-6 py-3">Copies</th>
              <th className="text-left px-6 py-3">Status</th>
              <th className="text-right px-6 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/30">
            {items.map((p) => (
              <tr key={p.id} className="hover:bg-slate-700/20 transition-colors">
                <td className="px-6 py-3">
                  <p className="text-sm text-white font-medium max-w-xs truncate">{p.title}</p>
                </td>
                <td className="px-6 py-3 text-sm text-slate-400">{p.category?.name ?? "—"}</td>
                <td className="px-6 py-3 text-sm text-slate-400">{p.copyCount?.toLocaleString() ?? 0}</td>
                <td className="px-6 py-3">
                  {p.isFeatured
                    ? <span className="text-xs px-2 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400 font-medium">Featured</span>
                    : <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700/60 text-slate-400 border border-slate-600/40 font-medium">Standard</span>
                  }
                </td>
                <td className="px-6 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={async () => {
                        await toggleFeature.mutateAsync(p.id);
                        queryClient.invalidateQueries({ queryKey: getListPromptsQueryKey({ limit: 50 }) });
                        toast({ title: p.isFeatured ? "Unfeatured" : "Featured", description: p.title });
                      }}
                      className="p-1.5 rounded-lg hover:bg-slate-700 transition text-slate-400 hover:text-orange-400"
                      title={p.isFeatured ? "Unfeature" : "Feature"}
                    >
                      {p.isFeatured ? <StarOff className="w-4 h-4" /> : <Star className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={async () => {
                        if (!confirm(`Delete "${p.title}"?`)) return;
                        await deletePrompt.mutateAsync(p.id);
                        queryClient.invalidateQueries({ queryKey: getListPromptsQueryKey({ limit: 50 }) });
                        toast({ title: "Deleted", description: p.title });
                      }}
                      className="p-1.5 rounded-lg hover:bg-slate-700 transition text-slate-400 hover:text-red-400"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={5} className="px-6 py-10 text-center text-slate-500 text-sm">No prompts yet. Use "Add Prompt" to seed some.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Add Prompt Section ───────────────────────────────────────────────────────

function AddPromptSection() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: cats } = useListCategories();
  const createPrompt = useCreatePrompt();

  const [form, setForm] = useState({ title: "", text: "", imageUrl: "", categoryId: "", tags: "" });
  const [done, setDone] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.categoryId) { toast({ title: "Pick a category", variant: "destructive" }); return; }
    await createPrompt.mutateAsync({
      title: form.title, text: form.text,
      imageUrl: form.imageUrl || undefined,
      categoryId: Number(form.categoryId),
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
    });
    queryClient.invalidateQueries({ queryKey: getListPromptsQueryKey({ limit: 50 }) });
    setDone(true);
    setForm({ title: "", text: "", imageUrl: "", categoryId: "", tags: "" });
    setTimeout(() => setDone(false), 3000);
    toast({ title: "Prompt created!" });
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/admin/seed", { method: "POST", credentials: "include" });
      const d = await res.json() as { inserted?: number; skipped?: number };
      queryClient.invalidateQueries({ queryKey: getListPromptsQueryKey({ limit: 50 }) });
      toast({ title: `Seeded ${d.inserted ?? 0} prompts (${d.skipped ?? 0} skipped)` });
    } catch {
      toast({ title: "Seed failed", variant: "destructive" });
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Quick seed */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
        <h3 className="text-sm font-semibold text-slate-300 mb-1">Quick Seed</h3>
        <p className="text-xs text-slate-500 mb-4">Populate the database with sample prompts and categories for testing.</p>
        <button onClick={handleSeed} disabled={seeding}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm font-medium transition disabled:opacity-60">
          {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {seeding ? "Seeding…" : "Seed Sample Data"}
        </button>
      </div>

      {/* Manual create */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
        <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
          <Plus className="w-4 h-4" /> Create New Prompt
        </h3>
        {done && (
          <div className="flex items-center gap-2 text-green-400 text-sm mb-4 bg-green-500/10 border border-green-500/20 rounded-xl px-3 py-2.5">
            <CheckCircle2 className="w-4 h-4" /> Prompt created successfully!
          </div>
        )}
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Title *</label>
              <input value={form.title} onChange={(e) => set("title", e.target.value)} required
                placeholder="e.g. Golden Hour Forest"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900/60 border border-slate-600/50 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-orange-500/40 text-sm transition" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Category *</label>
              <select value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900/60 border border-slate-600/50 text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40 text-sm transition">
                <option value="">Select category…</option>
                {cats?.categories?.map((c) => <option key={c.id} value={c.id}>{c.iconEmoji} {c.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Prompt Text *</label>
            <textarea value={form.text} onChange={(e) => set("text", e.target.value)} required rows={4}
              placeholder="Describe the image you want to generate…"
              className="w-full px-3 py-2.5 rounded-xl bg-slate-900/60 border border-slate-600/50 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-orange-500/40 text-sm transition resize-none" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5 flex items-center gap-1">
                <ImagePlus className="w-3 h-3" /> Image URL
              </label>
              <input value={form.imageUrl} onChange={(e) => set("imageUrl", e.target.value)}
                placeholder="https://…"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900/60 border border-slate-600/50 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-orange-500/40 text-sm transition" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Tags (comma-separated)</label>
              <input value={form.tags} onChange={(e) => set("tags", e.target.value)}
                placeholder="e.g. forest, nature, realistic"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900/60 border border-slate-600/50 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-orange-500/40 text-sm transition" />
            </div>
          </div>
          <button type="submit" disabled={createPrompt.isPending}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-white font-semibold text-sm transition disabled:opacity-60">
            {createPrompt.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {createPrompt.isPending ? "Creating…" : "Create Prompt"}
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────

const NAV = [
  { id: "dashboard" as Section, label: "Dashboard",    icon: LayoutDashboard },
  { id: "users"     as Section, label: "Users",        icon: Users },
  { id: "prompts"   as Section, label: "Prompts",      icon: Sparkles },
  { id: "add"       as Section, label: "Add Prompt",   icon: Plus },
] as const;

function Sidebar({ section, onSelect, onLogout, email, mobile, onClose }: {
  section: Section; onSelect: (s: Section) => void; onLogout: () => void;
  email: string; mobile?: boolean; onClose?: () => void;
}) {
  return (
    <div className={`flex flex-col h-full bg-slate-900 border-r border-slate-700/50 ${mobile ? "w-72" : "w-64"}`}>
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-700/50">
        <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center shrink-0">
          <Shield className="w-5 h-5 text-orange-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-white leading-none">Admin Portal</p>
          <p className="text-xs text-slate-500 mt-0.5">FoxPrompt</p>
        </div>
        {mobile && onClose && (
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white transition">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => { onSelect(id); onClose?.(); }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
              section === id
                ? "bg-orange-500/10 text-orange-400 border border-orange-500/20"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
            {section === id && <ChevronRight className="w-3 h-3 ml-auto" />}
          </button>
        ))}
      </nav>

      {/* User / Logout */}
      <div className="px-3 pb-4 border-t border-slate-700/50 pt-4 space-y-2">
        <div className="flex items-center gap-2.5 px-3 py-2">
          <div className="w-7 h-7 rounded-full bg-orange-500/20 flex items-center justify-center text-orange-400 text-xs font-bold shrink-0">
            {email[0].toUpperCase()}
          </div>
          <p className="text-xs text-slate-400 truncate flex-1">{email}</p>
        </div>
        <button onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all">
          <LogOut className="w-4 h-4 shrink-0" />
          Sign Out
        </button>
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

const SECTION_TITLES: Record<Section, string> = {
  dashboard: "Dashboard",
  users:     "Users",
  prompts:   "Prompts",
  add:       "Add Prompt",
};

export default function AdminPage() {
  const { user, isLoaded, logout } = useAuth();
  const [, setLocation] = useLocation();
  const [section, setSection] = useState<Section>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Route protection
  useEffect(() => {
    if (!isLoaded) return;
    if (!user) { setLocation("/admin/login"); return; }
    if (!user.isAdmin) { setLocation("/admin/login"); }
  }, [isLoaded, user, setLocation]);

  const handleLogout = async () => {
    await logout();
    setLocation("/admin/login");
  };

  if (!isLoaded || !user?.isAdmin) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-950 text-white overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex shrink-0">
        <Sidebar section={section} onSelect={setSection} onLogout={handleLogout} email={user.email} />
      </div>

      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.div
              initial={{ x: -288 }} animate={{ x: 0 }} exit={{ x: -288 }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="fixed left-0 top-0 bottom-0 z-50 lg:hidden"
            >
              <Sidebar section={section} onSelect={setSection} onLogout={handleLogout}
                email={user.email} mobile onClose={() => setSidebarOpen(false)} />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top header */}
        <header className="shrink-0 flex items-center gap-4 px-6 py-4 border-b border-slate-700/50 bg-slate-900/80 backdrop-blur">
          <button onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-base font-bold text-white">{SECTION_TITLES[section]}</h1>
            <p className="text-xs text-slate-500">FoxPrompt Admin Portal</p>
          </div>
          <div className="flex items-center gap-2 bg-slate-800 border border-slate-700/50 rounded-xl px-3 py-2">
            <div className="w-6 h-6 rounded-full bg-orange-500/20 flex items-center justify-center text-orange-400 text-xs font-bold">
              {user.email[0].toUpperCase()}
            </div>
            <span className="text-xs text-slate-300 font-medium hidden sm:block">{user.email}</span>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            <motion.div key={section}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }}
            >
              {section === "dashboard" && <DashboardSection />}
              {section === "users"     && <UsersSection />}
              {section === "prompts"   && <PromptsSection />}
              {section === "add"       && <AddPromptSection />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
