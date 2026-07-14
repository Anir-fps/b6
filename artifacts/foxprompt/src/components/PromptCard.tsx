import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Copy, Sparkles, Check, Star, Heart, ExternalLink, ChevronDown, Upload, Eye } from "lucide-react";
import { useCopyPrompt, useLikePrompt } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import type { Prompt } from "@workspace/api-client-react";
import { SaveToCollectionButton } from "./SaveToCollectionButton";

interface PromptCardProps {
  prompt: Prompt;
  onEnhance?: (text: string) => void;
}

const AI_TOOLS = [
  {
    name: "ChatGPT",
    icon: "https://cdn.jsdelivr.net/gh/simple-icons/simple-icons/icons/openai.svg",
    color: "#10A37F",
    url: (text: string) => `https://chat.openai.com/?q=${encodeURIComponent(text)}`,
  },
  {
    name: "Gemini",
    icon: "https://www.gstatic.com/lamda/images/gemini_sparkle_v002_d4735304ff6292a690345.svg",
    color: "#4285F4",
    url: (text: string) => `https://gemini.google.com/app?text=${encodeURIComponent(text)}`,
  },
  {
    name: "Grok",
    icon: "https://cdn.jsdelivr.net/gh/simple-icons/simple-icons/icons/x.svg",
    color: "#000000",
    url: (text: string) => `https://grok.com/?q=${encodeURIComponent(text)}`,
  },
];


export function PromptCard({ prompt, onEnhance }: PromptCardProps) {
  const [copied, setCopied] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [optimisticLiked, setOptimisticLiked] = useState<boolean | null>(null);
  const [optimisticCount, setOptimisticCount] = useState<number | null>(null);
  const copyMutation = useCopyPrompt();
  const likeMutation = useLikePrompt();
  const { isSignedIn } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLocation] = useLocation();

  const isLiked = optimisticLiked ?? prompt.isLikedByMe ?? false;
  const likeCount = optimisticCount ?? prompt.likeCount ?? 0;

  const handleCopy = async () => {
    copyMutation.mutate(
      { id: prompt.id },
      {
        onSuccess: (result) => {
          const text = result.enhancedText ?? result.text;
          navigator.clipboard.writeText(text).catch(() => {});
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
          toast({ title: "Copied!", description: "Prompt copied to clipboard" });
        },
      },
    );
  };

  const handleLike = () => {
    if (!isSignedIn) {
      toast({ title: "Sign in to like prompts", variant: "destructive" });
      return;
    }
    const newLiked = !isLiked;
    const newCount = likeCount + (newLiked ? 1 : -1);
    setOptimisticLiked(newLiked);
    setOptimisticCount(newCount);
    likeMutation.mutate(
      { id: prompt.id },
      {
        onSuccess: (result) => {
          setOptimisticLiked(result.isLikedByMe);
          setOptimisticCount(result.likeCount);
          qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).includes("/api/prompts") });
        },
        onError: () => {
          setOptimisticLiked(null);
          setOptimisticCount(null);
        },
      },
    );
  };

  const promptText = prompt.enhancedText ?? prompt.text;

  return (
    <motion.div
      className="masonry-item"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      data-testid={`card-prompt-${prompt.id}`}
    >
      <div className="relative rounded-xl overflow-hidden bg-card border border-card-border neon-glow transition-all duration-300 group">
        {/* Image — hidden prompt text; click navigates to detail page */}
        {prompt.imageUrl && (
          <div
            className="relative overflow-hidden cursor-pointer"
            onClick={() => setLocation(`/prompt/${prompt.id}`)}
            data-testid={`link-prompt-detail-${prompt.id}`}
          >
            <img
              src={prompt.imageUrl}
              alt={prompt.title ?? "AI generated"}
              className="w-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
            {/* Subtle hover darkening */}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors duration-300 pointer-events-none" />

            {/* TOP-LEFT: view counter overlay — appears on hover */}
            <AnimatePresence>
              {hovered && (
                <motion.div
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  transition={{ duration: 0.18 }}
                  className="absolute top-2 left-2 flex items-center gap-1 bg-black/55 backdrop-blur-sm text-white rounded-full px-2 py-1 pointer-events-none"
                >
                  <Eye className="w-3 h-3 opacity-80" />
                  <span className="text-[10px] font-semibold leading-none">
                    {(prompt.copyCount ?? 0).toLocaleString()} views
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Bottom bar — always visible */}
        <div className="p-3 space-y-2">
          {/* Creator row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 min-w-0">
              {prompt.authorName ? (
                <>
                  <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center text-[9px] font-bold text-primary uppercase flex-shrink-0">
                    {prompt.authorName.charAt(0)}
                  </div>
                  <span className="text-xs text-muted-foreground truncate">{prompt.authorName}</span>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-accent text-accent-foreground font-medium">
                    {prompt.categoryName}
                  </span>
                  {prompt.isFeatured && <Star className="w-3 h-3 text-primary fill-primary" />}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                data-testid={`button-like-text-${prompt.id}`}
                onClick={handleLike}
                disabled={likeMutation.isPending}
                className={`flex items-center gap-1 px-1.5 py-1 rounded-lg text-xs transition-all ${
                  isLiked ? "text-red-500 bg-red-500/10" : "text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                }`}
              >
                <Heart className="w-3 h-3" fill={isLiked ? "currentColor" : "none"} />
                <span>{likeCount.toLocaleString()}</span>
              </button>
              <SaveToCollectionButton promptId={prompt.id} />
              <button
                data-testid={`button-copy-text-${prompt.id}`}
                onClick={handleCopy}
                disabled={copyMutation.isPending}
                className="p-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
          </div>

          {/* Create button — always visible */}
          <CreateMenuLight promptText={promptText} fullWidth />
        </div>
      </div>
    </motion.div>
  );
}

function CreateMenuLight({ promptText, fullWidth }: { promptText: string; fullWidth?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(o => !o); }}
        className={`flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-secondary text-secondary-foreground text-xs font-semibold hover:bg-secondary/80 transition-colors border border-border ${fullWidth ? "w-full" : ""}`}
      >
        <Sparkles className="w-3 h-3 text-primary" />
        Create with AI
        <ChevronDown className={`w-3 h-3 transition-transform ml-auto ${open ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-full mb-2 right-0 z-50 bg-white rounded-xl shadow-2xl border border-gray-100 overflow-hidden min-w-[140px]"
          >
            {AI_TOOLS.map((tool) => (
              <a
                key={tool.name}
                href={tool.url(promptText)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-gray-50 transition-colors text-gray-800 text-xs font-medium"
              >
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: tool.color + "18" }}
                >
                  <img
                    src={tool.icon}
                    alt={tool.name}
                    className="w-3 h-3"
                  />
                </div>
                <span>{tool.name}</span>
                <ExternalLink className="w-2.5 h-2.5 text-gray-400 ml-auto" />
              </a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
