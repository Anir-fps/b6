import { useState } from "react";
import { motion } from "framer-motion";
import { useParams, Link, useLocation } from "wouter";
import { ArrowLeft, Copy, Check, Heart, Sparkles, Star, ExternalLink, ChevronDown, Upload } from "lucide-react";
import { useGetPrompt, useCopyPrompt, useLikePrompt } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Navbar } from "@/components/Navbar";
import { SaveToCollectionButton } from "@/components/SaveToCollectionButton";
import { Skeleton } from "@/components/ui/skeleton";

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

export default function PromptDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [, setLocation] = useLocation();
  const { data: prompt, isLoading } = useGetPrompt(id, { query: { enabled: !!id } });
  const [copied, setCopied] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [optimisticLiked, setOptimisticLiked] = useState<boolean | null>(null);
  const [optimisticCount, setOptimisticCount] = useState<number | null>(null);
  const copyMutation = useCopyPrompt();
  const likeMutation = useLikePrompt();
  const { isSignedIn } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-10">
          <Skeleton className="h-8 w-40 mb-6" />
          <Skeleton className="h-96 w-full rounded-2xl mb-6" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (!prompt) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-lg font-semibold mb-2">Prompt not found</p>
          <Link href="/">
            <span className="text-primary text-sm font-semibold cursor-pointer hover:underline">Back to feed</span>
          </Link>
        </div>
      </div>
    );
  }

  const promptText = prompt.enhancedText ?? prompt.text;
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

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 py-8">
        <button
          onClick={() => setLocation("/")}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
          data-testid="button-back"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to feed
        </button>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="grid md:grid-cols-2 gap-6"
        >
          {prompt.imageUrl && (
            <div className="rounded-2xl overflow-hidden border border-card-border bg-card">
              <img
                src={prompt.imageUrl}
                alt={prompt.title ?? "AI generated"}
                className="w-full h-auto object-cover"
              />
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs px-2.5 py-1 rounded-full bg-accent text-accent-foreground font-medium">
                {prompt.categoryName}
              </span>
              {prompt.isFeatured && (
                <span className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium">
                  <Star className="w-3 h-3 fill-primary" /> Featured
                </span>
              )}
            </div>

            {prompt.title && <h1 className="text-2xl font-black">{prompt.title}</h1>}

            {prompt.authorName && (
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary uppercase">
                  {prompt.authorName.charAt(0)}
                </div>
                <span className="text-sm text-muted-foreground">by {prompt.authorName}</span>
              </div>
            )}

            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-xs font-semibold text-muted-foreground mb-2">Full Prompt</p>
              <p
                className="text-sm leading-relaxed font-mono whitespace-pre-wrap"
                data-testid="text-full-prompt"
              >
                {promptText}
              </p>
            </div>

            {prompt.tags && prompt.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {prompt.tags.map((tag) => (
                  <span key={tag} className="text-xs px-2 py-1 rounded-full bg-secondary text-secondary-foreground">
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <button
                onClick={handleLike}
                disabled={likeMutation.isPending}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                  isLiked ? "bg-red-500/10 text-red-500" : "hover:bg-red-500/10 hover:text-red-400"
                }`}
                data-testid="button-like-detail"
              >
                <Heart className="w-4 h-4" fill={isLiked ? "currentColor" : "none"} />
                {likeCount.toLocaleString()}
              </button>
              <SaveToCollectionButton promptId={prompt.id} />
              <span>{prompt.copyCount.toLocaleString()} copies</span>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                onClick={handleCopy}
                disabled={copyMutation.isPending}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
                data-testid="button-copy-detail"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? "Copied!" : "Copy Prompt"}
              </button>
              <button
                onClick={() => setLocation(`/enhance?text=${encodeURIComponent(prompt.text)}`)}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-secondary text-secondary-foreground text-sm font-semibold hover:bg-secondary/80 transition-colors"
                data-testid="button-enhance-detail"
              >
                <Sparkles className="w-4 h-4" />
                Enhance
              </button>
              <button
                onClick={() => setLocation("/submit")}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-secondary text-secondary-foreground text-sm font-semibold hover:bg-secondary/80 transition-colors"
                data-testid="button-submit-detail"
              >
                <Upload className="w-4 h-4" />
                Submit
              </button>

              <div className="relative">
                <button
                  onClick={() => setCreateOpen((o) => !o)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-secondary text-secondary-foreground text-sm font-semibold hover:bg-secondary/80 transition-colors"
                  data-testid="button-create-with-ai-detail"
                >
                  <Sparkles className="w-4 h-4 text-primary" />
                  Create with AI
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${createOpen ? "rotate-180" : ""}`} />
                </button>
                {createOpen && (
                  <div className="absolute top-full mt-2 left-0 z-50 bg-white rounded-xl shadow-2xl border border-gray-100 overflow-hidden min-w-[160px]">
                    {AI_TOOLS.map((tool) => (
                      <a
                        key={tool.name}
                        href={tool.url(promptText)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setCreateOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-gray-50 transition-colors text-gray-800 text-xs font-medium"
                      >
                        <div
                          className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{ backgroundColor: tool.color + "18" }}
                        >
                          <img src={tool.icon} alt={tool.name} className="w-3 h-3" />
                        </div>
                        <span>{tool.name}</span>
                        <ExternalLink className="w-2.5 h-2.5 text-gray-400 ml-auto" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
