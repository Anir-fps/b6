import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bookmark, Plus, Check, FolderOpen, Loader2, X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetMyCollections,
  useCreateCollection,
  useAddPromptToCollection,
  useRemovePromptFromCollection,
  getGetMyCollectionsQueryKey,
  getGetCollectionPromptsQueryKey,
  type Collection,
} from "@workspace/api-client-react";

interface SaveToCollectionButtonProps {
  promptId: number;
  variant?: "icon" | "full";
}

export function SaveToCollectionButton({ promptId, variant = "icon" }: SaveToCollectionButtonProps) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set());
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { isSignedIn } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: collections, isLoading } = useGetMyCollections({
    query: {
      queryKey: getGetMyCollectionsQueryKey(),
      enabled: !!isSignedIn && open,
    },
  });

  const createMutation = useCreateCollection();
  const addMutation = useAddPromptToCollection();
  const removeMutation = useRemovePromptFromCollection();

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setCreating(false);
        setNewName("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    if (creating && inputRef.current) inputRef.current.focus();
  }, [creating]);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isSignedIn) {
      toast({ title: "Sign in to save prompts", variant: "destructive" });
      return;
    }
    setOpen((o) => !o);
    setCreating(false);
    setNewName("");
  };

  const handleSave = (col: Collection) => {
    const isSaved = savedIds.has(col.id);
    if (isSaved) {
      removeMutation.mutate(
        { id: col.id, promptId },
        {
          onSuccess: () => {
            setSavedIds((prev) => { const next = new Set(prev); next.delete(col.id); return next; });
            qc.invalidateQueries({ queryKey: getGetCollectionPromptsQueryKey(col.id) });
            toast({ title: "Removed from collection" });
          },
        },
      );
    } else {
      addMutation.mutate(
        { id: col.id, data: { promptId } },
        {
          onSuccess: () => {
            setSavedIds((prev) => new Set(prev).add(col.id));
            qc.invalidateQueries({ queryKey: getGetCollectionPromptsQueryKey(col.id) });
            toast({ title: `Saved to "${col.name}"` });
          },
        },
      );
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createMutation.mutate(
      { data: { name: newName.trim() } },
      {
        onSuccess: (col) => {
          qc.invalidateQueries({ queryKey: getGetMyCollectionsQueryKey() });
          setSavedIds((prev) => new Set(prev).add(col.id));
          addMutation.mutate({ id: col.id, data: { promptId } });
          toast({ title: `Saved to "${col.name}"` });
          setCreating(false);
          setNewName("");
        },
      },
    );
  };

  const isSavedAnywhere = savedIds.size > 0;

  return (
    <div ref={ref} className="relative group/save" onClick={(e) => e.stopPropagation()}>
      {/* Icon-only trigger — tooltip reveals on hover */}
      <button
        onClick={handleToggle}
        aria-label="Save to collection"
        className={`relative p-1.5 rounded-lg text-xs transition-all ${
          isSavedAnywhere
            ? "text-primary bg-primary/10"
            : "text-muted-foreground hover:text-primary hover:bg-primary/10"
        }`}
      >
        <Bookmark className="w-3.5 h-3.5" fill={isSavedAnywhere ? "currentColor" : "none"} />

        {/* Tooltip — slides up on hover, only when dropdown is closed */}
        {!open && (
          <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2 py-0.5 text-[10px] font-medium text-white opacity-0 group-hover/save:opacity-100 transition-opacity duration-150 shadow-lg">
            {isSavedAnywhere ? "Saved" : "Save"}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-full mb-2 right-0 z-50 bg-white rounded-xl shadow-2xl border border-gray-100 overflow-hidden w-52"
          >
            <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                <FolderOpen className="w-3.5 h-3.5 text-primary" /> Collections
              </span>
              <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="max-h-48 overflow-y-auto">
              {isLoading ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                </div>
              ) : collections?.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-3 px-3">No collections yet</p>
              ) : (
                collections?.map((col) => {
                  const saved = savedIds.has(col.id);
                  return (
                    <button
                      key={col.id}
                      onClick={() => handleSave(col)}
                      disabled={addMutation.isPending || removeMutation.isPending}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-gray-50 transition-colors text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-gray-800 truncate">{col.name}</p>
                        <p className="text-[10px] text-gray-400">{col.promptCount} prompts</p>
                      </div>
                      {saved && <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>

            <div className="border-t border-gray-100">
              {creating ? (
                <form onSubmit={handleCreate} className="p-2 flex gap-1.5">
                  <input
                    ref={inputRef}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Collection name"
                    className="flex-1 text-xs px-2 py-1.5 rounded-lg border border-gray-200 outline-none focus:border-primary bg-white"
                    maxLength={50}
                  />
                  <button
                    type="submit"
                    disabled={!newName.trim() || createMutation.isPending}
                    className="px-2 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary/90 disabled:opacity-50"
                  >
                    {createMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : "Add"}
                  </button>
                </form>
              ) : (
                <button
                  onClick={() => setCreating(true)}
                  className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-gray-50 transition-colors text-xs font-medium text-primary"
                >
                  <Plus className="w-3.5 h-3.5" /> New collection
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
