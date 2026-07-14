import { Router, type Request } from "express";
import { db } from "@workspace/db";
import { collectionsTable, collectionPromptsTable, promptsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

function getSessionUserId(req: Request): string | null {
  return req.session.userId ?? null;
}

const router = Router();

router.get("/mine", async (req, res) => {
  const userId = getSessionUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const collections = await db
    .select()
    .from(collectionsTable)
    .where(eq(collectionsTable.clerkId, userId))
    .orderBy(collectionsTable.createdAt);

  const withCounts = await Promise.all(
    collections.map(async (col) => {
      const countResult = await db.execute(
        `SELECT COUNT(*) as count FROM collection_prompts WHERE collection_id = ${col.id}`,
      );
      return {
        ...col,
        promptCount: Number((countResult.rows[0] as { count: string }).count),
      };
    }),
  );

  return res.json(withCounts);
});

router.post("/", async (req, res) => {
  const userId = getSessionUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const { name, isPublic } = req.body as { name: string; isPublic?: boolean };
  if (!name?.trim()) return res.status(400).json({ error: "name is required" });

  const [col] = await db
    .insert(collectionsTable)
    .values({ name: name.trim(), clerkId: userId, isPublic: isPublic ?? false })
    .returning();

  return res.status(201).json({ ...col, promptCount: 0 });
});

router.delete("/:id", async (req, res) => {
  const userId = getSessionUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const [col] = await db
    .select()
    .from(collectionsTable)
    .where(and(eq(collectionsTable.id, id), eq(collectionsTable.clerkId, userId)))
    .limit(1);

  if (!col) return res.status(404).json({ error: "Not found" });

  await db.delete(collectionPromptsTable).where(eq(collectionPromptsTable.collectionId, id));
  await db.delete(collectionsTable).where(eq(collectionsTable.id, id));

  return res.status(204).send();
});

router.get("/:id/prompts", async (req, res) => {
  const userId = getSessionUserId(req);
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const [col] = await db
    .select()
    .from(collectionsTable)
    .where(eq(collectionsTable.id, id))
    .limit(1);

  if (!col) return res.status(404).json({ error: "Not found" });
  if (!col.isPublic && col.clerkId !== userId) return res.status(403).json({ error: "Forbidden" });

  const rows = await db.execute(`
    SELECT p.*, c.name as category_name,
           u.username as author_name, u.avatar_url as author_avatar_url,
           false as is_liked_by_me,
           (SELECT COUNT(*) FROM prompt_likes pl WHERE pl.prompt_id = p.id) as like_count
    FROM collection_prompts cp
    JOIN prompts p ON p.id = cp.prompt_id
    LEFT JOIN categories c ON p.category_id = c.id
    LEFT JOIN users u ON p.author_id = u.clerk_id
    WHERE cp.collection_id = ${id}
    ORDER BY cp.created_at DESC
  `);

  const prompts = (rows.rows as Record<string, unknown>[]).map((row) => ({
    id: row.id,
    title: row.title,
    text: row.text,
    enhancedText: row.enhanced_text,
    imageUrl: row.image_url,
    videoUrl: row.video_url,
    categoryId: row.category_id,
    categoryName: row.category_name || "Uncategorized",
    authorId: row.author_id,
    authorName: row.author_name,
    authorAvatarUrl: row.author_avatar_url,
    copyCount: row.copy_count,
    likeCount: Number(row.like_count ?? 0),
    isLikedByMe: false,
    isFeatured: row.is_featured,
    isAdminCurated: row.is_admin_curated,
    tags: row.tags || [],
    createdAt: row.created_at,
  }));

  return res.json(prompts);
});

router.post("/:id/prompts", async (req, res) => {
  const userId = getSessionUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const { promptId } = req.body as { promptId: number };
  if (!promptId) return res.status(400).json({ error: "promptId is required" });

  const [col] = await db
    .select()
    .from(collectionsTable)
    .where(and(eq(collectionsTable.id, id), eq(collectionsTable.clerkId, userId)))
    .limit(1);

  if (!col) return res.status(404).json({ error: "Collection not found" });

  const [prompt] = await db.select().from(promptsTable).where(eq(promptsTable.id, promptId)).limit(1);
  if (!prompt) return res.status(404).json({ error: "Prompt not found" });

  try {
    await db.insert(collectionPromptsTable).values({ collectionId: id, promptId }).onConflictDoNothing();
  } catch {
    // already exists
  }

  return res.status(201).json({ success: true });
});

router.delete("/:id/prompts/:promptId", async (req, res) => {
  const userId = getSessionUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = parseInt(req.params.id);
  const promptId = parseInt(req.params.promptId);
  if (isNaN(id) || isNaN(promptId)) return res.status(400).json({ error: "Invalid id" });

  const [col] = await db
    .select()
    .from(collectionsTable)
    .where(and(eq(collectionsTable.id, id), eq(collectionsTable.clerkId, userId)))
    .limit(1);

  if (!col) return res.status(404).json({ error: "Not found" });

  await db.delete(collectionPromptsTable).where(
    and(eq(collectionPromptsTable.collectionId, id), eq(collectionPromptsTable.promptId, promptId)),
  );

  return res.status(204).send();
});

export default router;
