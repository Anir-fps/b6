import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth-context";
import { motion } from "framer-motion";
import { useState } from "react";
import { LogOut, User } from "lucide-react";
import foxLogo from "/logo.png";
import foxLogoHover from "/logo-hover.png";

export function Navbar() {
  const [location, setLocation] = useLocation();
  const { isSignedIn, user, logout } = useAuth();
  const [hovered, setHovered] = useState(false);
  const [shineKey, setShineKey] = useState(0);
  const [shineDir, setShineDir] = useState<"in" | "out">("in");
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "Discover" },
    { href: "/enhance", label: "Enhance" },
    { href: "/submit", label: "Submit" },
  ];

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    setLocation("/");
  };

  const initial = user?.username?.charAt(0)?.toUpperCase() ?? user?.email?.charAt(0)?.toUpperCase() ?? "U";

  return (
    <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/">
          <motion.div
            className="flex items-center gap-2 cursor-pointer select-none"
            data-testid="nav-logo"
            onHoverStart={() => { setHovered(true); setShineDir("in"); setShineKey(k => k + 1); }}
            onHoverEnd={() => { setHovered(false); setShineDir("out"); setShineKey(k => k + 1); }}
          >
            <div className="relative w-9 h-9 overflow-hidden" style={{ borderRadius: 4 }}>
              <motion.img
                src={foxLogo}
                alt="FoxPrompt"
                className="absolute inset-0 w-full h-full object-contain"
                animate={{ opacity: hovered ? 0 : 1, scale: hovered ? 0.85 : 1 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
              />
              <motion.img
                src={foxLogoHover}
                alt=""
                className="absolute inset-0 w-full h-full object-contain"
                animate={{ opacity: hovered ? 1 : 0, scale: hovered ? 1 : 1.1 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
              />
              {shineKey > 0 && (
                <motion.div
                  key={shineKey}
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      "linear-gradient(105deg, transparent 25%, rgba(255,255,255,0.6) 50%, transparent 75%)",
                    backgroundSize: "200% 100%",
                  }}
                  initial={{ backgroundPosition: shineDir === "in" ? "-100% 0" : "220% 0", opacity: 1 }}
                  animate={{ backgroundPosition: shineDir === "in" ? "220% 0" : "-100% 0", opacity: [1, 1, 0] }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
              )}
            </div>
            <span className="font-black text-lg tracking-tight">
              Fox<span className="text-primary">Prompt</span>
            </span>
          </motion.div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map(({ href, label }) => (
            <Link key={href} href={href}>
              <span
                data-testid={`nav-${label.toLowerCase()}`}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  location === href
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                }`}
              >
                {label}
              </span>
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          {!isSignedIn ? (
            <>
              <Link href="/sign-in">
                <span
                  data-testid="nav-signin"
                  className="text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                >
                  Sign in
                </span>
              </Link>
              <Link href="/sign-up">
                <span
                  data-testid="nav-signup"
                  className="px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 cursor-pointer transition-colors"
                >
                  Get started
                </span>
              </Link>
            </>
          ) : (
            <div className="relative">
              <button
                onClick={() => setMenuOpen(o => !o)}
                className="flex items-center gap-2 focus:outline-none"
                data-testid="nav-user-menu"
              >
                <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary border border-primary/30 hover:border-primary transition-colors">
                  {initial}
                </div>
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-10 z-50 w-52 bg-card border border-border rounded-xl shadow-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-border">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {user?.username || user?.email?.split("@")[0]}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                    </div>
                    <Link href="/profile">
                      <button
                        onClick={() => setMenuOpen(false)}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground hover:bg-secondary transition-colors"
                        data-testid="nav-profile"
                      >
                        <User className="w-4 h-4 text-muted-foreground" />
                        Profile
                      </button>
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-500 hover:bg-red-500/10 transition-colors"
                      data-testid="nav-signout"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
