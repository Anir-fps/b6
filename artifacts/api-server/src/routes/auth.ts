import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

function getGoogleOAuthURL(redirectUri: string) {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

function getRedirectUri(req: import("express").Request) {
  const host = process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : `${req.protocol}://${req.get("host")}`;
  return `${host}/api/auth/google/callback`;
}

const router = Router();

router.post("/register", async (req, res) => {
  const { email, password, username } = req.body as {
    email?: string;
    password?: string;
    username?: string;
  };

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const emailLower = email.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
    return res.status(400).json({ error: "Invalid email address" });
  }

  if (password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }

  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, emailLower))
    .limit(1);

  if (existing.length > 0) {
    return res.status(409).json({ error: "An account with this email already exists" });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const clerkId = randomUUID();
  const derivedUsername = username?.trim() || emailLower.split("@")[0];

  const [user] = await db
    .insert(usersTable)
    .values({ email: emailLower, passwordHash, clerkId, username: derivedUsername })
    .returning();

  req.session.userId = clerkId;

  return res.status(201).json({
    id: user.id,
    email: user.email,
    username: user.username,
    isAdmin: user.isAdmin,
    isPremium: user.isPremium,
    avatarUrl: user.avatarUrl,
  });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const emailLower = email.trim().toLowerCase();

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, emailLower))
    .limit(1);

  if (!user || !user.passwordHash) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  req.session.userId = user.clerkId!;

  return res.json({
    id: user.id,
    email: user.email,
    username: user.username,
    isAdmin: user.isAdmin,
    isPremium: user.isPremium,
    avatarUrl: user.avatarUrl,
  });
});

router.get("/google", (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(503).send("Google OAuth is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.");
  }
  const redirectUri = getRedirectUri(req);
  return res.redirect(getGoogleOAuthURL(redirectUri));
});

router.get("/google/callback", async (req, res) => {
  const { code, error } = req.query as { code?: string; error?: string };

  if (error || !code) {
    return res.redirect("/?auth_error=google_denied");
  }

  try {
    const redirectUri = getRedirectUri(req);

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID ?? "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return res.redirect("/?auth_error=google_token");
    }

    const tokens = await tokenRes.json() as { access_token?: string };
    if (!tokens.access_token) return res.redirect("/?auth_error=google_token");

    const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!userRes.ok) return res.redirect("/?auth_error=google_userinfo");

    const googleUser = await userRes.json() as {
      sub: string; email: string; name?: string; picture?: string;
    };

    if (!googleUser.email) return res.redirect("/?auth_error=google_no_email");

    const emailLower = googleUser.email.toLowerCase();

    let [user] = await db.select().from(usersTable).where(eq(usersTable.email, emailLower)).limit(1);

    if (!user) {
      const username = googleUser.name?.replace(/\s+/g, "").toLowerCase() ?? emailLower.split("@")[0];
      const [created] = await db.insert(usersTable).values({
        email: emailLower,
        clerkId: randomUUID(),
        username,
        avatarUrl: googleUser.picture ?? null,
        passwordHash: null,
      }).returning();
      user = created;
    } else if (googleUser.picture && !user.avatarUrl) {
      await db.update(usersTable).set({ avatarUrl: googleUser.picture }).where(eq(usersTable.id, user.id));
    }

    req.session.userId = user.clerkId!;
    return res.redirect("/");
  } catch {
    return res.redirect("/?auth_error=google_failed");
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: "Logout failed" });
    }
    res.clearCookie("connect.sid");
    return res.json({ success: true });
  });
});

// Returns whether any admin user exists (used for first-run setup flow)
router.get("/admin-exists", async (req, res) => {
  const admins = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.isAdmin, true))
    .limit(1);
  return res.json({ exists: admins.length > 0 });
});

// First-run: create the initial admin account (only works when no admins exist)
router.post("/setup-admin", async (req, res) => {
  const admins = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.isAdmin, true))
    .limit(1);

  if (admins.length > 0) {
    return res.status(403).json({ error: "Admin already exists. Use the login form." });
  }

  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }
  const emailLower = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
    return res.status(400).json({ error: "Invalid email address" });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }

  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, emailLower))
    .limit(1);

  let user;
  if (existing.length > 0) {
    // Promote existing account to admin
    const [updated] = await db
      .update(usersTable)
      .set({ isAdmin: true })
      .where(eq(usersTable.email, emailLower))
      .returning();
    user = updated;
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    const clerkId = randomUUID();
    const [created] = await db
      .insert(usersTable)
      .values({
        email: emailLower,
        passwordHash,
        clerkId,
        username: emailLower.split("@")[0],
        isAdmin: true,
      })
      .returning();
    user = created;
  }

  req.session.userId = user.clerkId!;
  return res.status(201).json({
    id: user.id,
    email: user.email,
    username: user.username,
    isAdmin: user.isAdmin,
    isPremium: user.isPremium,
    avatarUrl: user.avatarUrl,
  });
});

router.get("/me", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkId, userId))
    .limit(1);

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  return res.json({
    id: user.id,
    email: user.email,
    username: user.username,
    isAdmin: user.isAdmin,
    isPremium: user.isPremium,
    avatarUrl: user.avatarUrl,
  });
});

export default router;
