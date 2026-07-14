import { useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/lib/auth-context";
import { Copy, Grid2x2, Star, FolderOpen, Trash2, Plus, Loader2 } from "lucide-react";
import {
  useGetMyProfile,
  useGetMyPrompts,
  useGetMyCollections,
  useGetCollectionPrompts,
  useCreateCollection,
  useDeleteCollection,
  getGetMyProfileQueryKey,
  getGetMyPromptsQueryKey,
  getGetMyCollectionsQueryKey,
  getGetCollectionPromptsQueryKey,
  type Collection,
} from "@workspace/api-client-react";
import { Navbar } from "@/components/Navbar";
import { PromptCard } from "@/components/PromptCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

type Tab = "prompts" | "collections";

function CollectionDetail({ collection, onBack }: { collection: Collection; onBack: () => void }) {
  const { data: prompts, isLoading } = useGetCollectionPrompts(collection.id, {
    query: { queryKey: getGetCollectionPromptsQueryKey(collection.id) },
  });

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={onBack}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Collections
        </button>
        <span className="text-muted-foreground">/</span>
        <h2 className="text-lg font-bold flex items-center gap-2">
          <FolderOpen className="w-4 h-4 text-primary" /> {collection.name}
        </h2>
        <span className="ml-auto text-sm text-muted-foreground">{collection.promptCount} prompts</span>
      </div>

      {isLoading ? (
        <div className="masonry-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="masonry-item">
              <Skeleton className="w-full h-48 rounded-xl" />
            </div>
          ))}
        </div>
      ) : !prompts?.length ? (
        <div className="text-center py-16 text-muted-foreground">
          <FolderOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">This collection is empty</p>
          <p className="text-sm mt-1">Save prompts from the feed using the bookmark button</p>
        </div>
      ) : (
        <div className="masonry-grid">
          {prompts.map((prompt, i) => (
            <motion.div
              key={prompt.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <PromptCard prompt={prompt} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

function CollectionsTab() {
  const [selectedCollection, setSelectedCollection] = useState<Collection | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: collections, isLoading } = useGetMyCollections({
    query: { queryKey: getGetMyCollectionsQueryKey() },
  });

  const createMutation = useCreateCollection();
  const deleteMutation = useDeleteCollection();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createMutation.mutate(
      { data: { name: newName.trim() } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetMyCollectionsQueryKey() });
          toast({ title: "Collection created" });
          setCreating(false);
          setNewName("");
        },
      },
    );
  };

  const handleDelete = (col: Collection, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteMutation.mutate(
      { id: col.id },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetMyCollectionsQueryKey() });
          if (selectedCollection?.id === col.id) setSelectedCollection(null);
          toast({ title: "Collection deleted" });
        },
      },
    );
  };

  if (selectedCollection) {
    return (
      <CollectionDetail
        collection={selectedCollection}
        onBack={() => setSelectedCollection(null)}
      />
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <FolderOpen className="w-4 h-4 text-primary" /> My Collections
        </h2>
        <button
          onClick={() => setCreating((c) => !c)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> New
        </button>
      </div>

      {creating && (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleCreate}
          className="flex gap-2 mb-5"
        >
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Collection name"
            className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-sm outline-none focus:border-primary"
            maxLength={50}
          />
          <button
            type="submit"
            disabled={!newName.trim() || createMutation.isPending}
            className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1.5"
          >
            {createMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Create"}
          </button>
          <button
            type="button"
            onClick={() => { setCreating(false); setNewName(""); }}
            className="px-3 py-2 rounded-xl border border-border text-sm hover:bg-accent transition-colors"
          >
            Cancel
          </button>
        </motion.form>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : !collections?.length ? (
        <div className="text-center py-16 text-muted-foreground">
          <FolderOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No collections yet</p>
          <p className="text-sm mt-1">Save prompts from the feed to start building collections</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {collections.map((col, i) => (
            <motion.div
              key={col.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => setSelectedCollection(col)}
              className="relative rounded-xl border border-card-border bg-card p-4 cursor-pointer hover:border-primary/40 hover:shadow-md transition-all group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <FolderOpen className="w-4 h-4 text-primary flex-shrink-0" />
                    <h3 className="font-semibold truncate text-sm">{col.name}</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">{col.promptCount} prompts</p>
                </div>
                <button
                  onClick={(e) => handleDelete(col, e)}
                  disabled={deleteMutation.isPending}
                  className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProfilePage() {
  const [tab, setTab] = useState<Tab>("prompts");
  const { isSignedIn } = useAuth();
  const { data: profile, isLoading: profileLoading } = useGetMyProfile({
    query: { queryKey: getGetMyProfileQueryKey(), enabled: !!isSignedIn },
  });
  const { data: myPrompts, isLoading: promptsLoading } = useGetMyPrompts({
    query: { queryKey: getGetMyPromptsQueryKey(), enabled: !!isSignedIn },
  });

  if (!isSignedIn) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-md mx-auto px-4 py-24 text-center">
          <h2 className="text-2xl font-bold mb-2">Sign in to view profile</h2>
          <Link href="/sign-in">
            <span className="inline-block mt-4 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 cursor-pointer transition-colors">
              Sign in
            </span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 py-12">
        {/* Profile header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-5 mb-10"
        >
          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-2xl font-black text-primary border-2 border-primary/30">
                {(profile?.username ?? "U").charAt(0).toUpperCase()}
              </div>
          <div>
            {profileLoading ? (
              <Skeleton className="h-7 w-40 mb-2" />
            ) : (
              <h1 className="text-2xl font-black">{profile?.username ?? "Prompt Creator"}</h1>
            )}
            {profile?.isPremium && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/20 text-primary text-xs font-semibold">
                <Star className="w-3 h-3 fill-primary" /> Premium
              </span>
            )}
          </div>
          <div className="ml-auto flex gap-6 text-center">
            <div data-testid="stat-prompts">
              <div className="text-2xl font-black text-primary">{profile?.promptCount ?? 0}</div>
              <div className="text-xs text-muted-foreground flex items-center gap-1"><Grid2x2 className="w-3 h-3" /> Prompts</div>
            </div>
          </div>
        </motion.div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-secondary rounded-xl mb-8 w-fit">
          {(["prompts", "collections"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold capitalize transition-all ${
                tab === t
                  ? "bg-background shadow text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t === "prompts" ? (
                <span className="flex items-center gap-1.5"><Copy className="w-3.5 h-3.5" /> My Prompts</span>
              ) : (
                <span className="flex items-center gap-1.5"><FolderOpen className="w-3.5 h-3.5" /> Collections</span>
              )}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {tab === "prompts" ? (
          <>
            {promptsLoading ? (
              <div className="masonry-grid">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="masonry-item">
                    <Skeleton className="w-full h-48 rounded-xl" />
                  </div>
                ))}
              </div>
            ) : !myPrompts?.length ? (
              <div className="text-center py-16 text-muted-foreground">
                <Grid2x2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="font-medium">No prompts yet</p>
                <Link href="/submit">
                  <span className="inline-block mt-4 px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 cursor-pointer transition-colors">
                    Submit your first prompt
                  </span>
                </Link>
              </div>
            ) : (
              <div className="masonry-grid">
                {myPrompts.map((prompt, i) => (
                  <motion.div
                    key={prompt.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <PromptCard prompt={prompt} />
                  </motion.div>
                ))}
              </div>
            )}
          </>
        ) : (
          <CollectionsTab />
        )}
      </div>
    </div>
  );
}
