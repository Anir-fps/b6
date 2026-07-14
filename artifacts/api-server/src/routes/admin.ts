import { Router, type Request } from "express";
import { db, pool, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import OpenAI from "openai";
import { ObjectStorageService } from "../lib/objectStorage";

const router = Router();
const objectStorageService = new ObjectStorageService();

function getOpenAIClient(): OpenAI {
  const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("No OpenAI API key configured.");
  }
  return new OpenAI({
    apiKey,
    ...(process.env.AI_INTEGRATIONS_OPENAI_BASE_URL
      ? { baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL }
      : {}),
  });
}

function getSessionUserId(req: Request): string | null {
  return req.session.userId ?? null;
}

async function requireAdmin(req: Request): Promise<boolean> {
  const userId = getSessionUserId(req);
  if (!userId) return false;
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkId, userId))
    .limit(1);
  return !!user?.isAdmin;
}

const CATEGORIES = [
  { name: "Photorealistic", slug: "photorealistic", icon_emoji: "📷" },
  { name: "Cinematic", slug: "cinematic", icon_emoji: "🎬" },
  { name: "Illustration", slug: "illustration", icon_emoji: "🎨" },
  { name: "Fantasy", slug: "fantasy", icon_emoji: "🧙" },
  { name: "Sci-Fi", slug: "sci-fi", icon_emoji: "🚀" },
  { name: "Portrait", slug: "portrait", icon_emoji: "👤" },
  { name: "Architecture", slug: "architecture", icon_emoji: "🏛️" },
  { name: "Nature", slug: "nature", icon_emoji: "🌿" },
];

const SEED_PROMPTS = [
  {
    title: "Golden Hour Forest",
    text: "A misty ancient forest at golden hour, shafts of warm light piercing through towering redwood trees, soft bokeh background, ultra-realistic, photographic, 8k resolution, Canon EOS R5",
    category: "photorealistic",
    image_url: "https://images.unsplash.com/photo-1448375240586-882707db888b?w=800&q=80",
    tags: ["forest", "golden hour", "nature", "realistic"],
    is_featured: true,
    copy_count: 891,
  },
  {
    title: "Cyberpunk Alley Rain",
    text: "Neon-lit cyberpunk alley at night, heavy rain reflecting neon signs in puddles, lone figure in a trench coat, cinematic composition, volumetric fog, Blade Runner aesthetic, moody atmosphere",
    category: "cinematic",
    image_url: "https://images.unsplash.com/photo-1542831371-29b0f74f9713?w=800&q=80",
    tags: ["cyberpunk", "neon", "rain", "cinematic"],
    is_featured: true,
    copy_count: 1240,
  },
  {
    title: "Fantasy Castle Cliff",
    text: "Majestic fantasy castle perched on dramatic sea cliffs at sunset, waterfalls cascading down, dragons circling distant peaks, epic scale, digital matte painting, highly detailed, concept art",
    category: "fantasy",
    image_url: "https://images.unsplash.com/photo-1520637836862-4d197d17c38a?w=800&q=80",
    tags: ["castle", "fantasy", "epic", "dragons"],
    is_featured: true,
    copy_count: 1102,
  },
  {
    title: "Studio Portrait Light",
    text: "Elegant female portrait, dramatic Rembrandt lighting, deep shadows, pearl jewelry, vintage Hollywood glamour, medium format film photography, shallow depth of field, grain texture",
    category: "portrait",
    image_url: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=800&q=80",
    tags: ["portrait", "dramatic", "lighting", "glamour"],
    is_featured: false,
    copy_count: 634,
  },
  {
    title: "Space Station Orbit",
    text: "Massive orbital space station above glowing Earth, detailed mechanical structure, solar panels catching sunlight, astronaut doing spacewalk, photorealistic CGI, volumetric atmosphere glow, 4K",
    category: "sci-fi",
    image_url: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=800&q=80",
    tags: ["space", "sci-fi", "station", "orbit"],
    is_featured: true,
    copy_count: 1532,
  },
  {
    title: "Watercolor Garden",
    text: "Enchanted secret garden, loose watercolor illustration, blooming wisteria arch, stone path, morning light, botanical art style, warm pastel palette, detailed flowers, dreamy atmosphere",
    category: "illustration",
    image_url: "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800&q=80",
    tags: ["watercolor", "garden", "illustration", "pastel"],
    is_featured: false,
    copy_count: 445,
  },
  {
    title: "Brutalist Architecture",
    text: "Striking brutalist concrete architecture, geometric forms, dramatic overcast sky, low-angle perspective, black and white photography, architectural photography, strong shadows, mid-century modern",
    category: "architecture",
    image_url: "https://images.unsplash.com/photo-1486325212027-8081e485255e?w=800&q=80",
    tags: ["brutalist", "concrete", "architecture", "monochrome"],
    is_featured: false,
    copy_count: 312,
  },
  {
    title: "Aurora Borealis Lake",
    text: "Breathtaking aurora borealis over a perfectly still mountain lake, vivid greens and purples reflected in mirror-like water, snow-capped peaks, starry sky, long exposure, landscape photography",
    category: "nature",
    image_url: "https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=800&q=80",
    tags: ["aurora", "night", "lake", "reflection"],
    is_featured: true,
    copy_count: 2341,
  },
  {
    title: "Desert Dunes Sunrise",
    text: "Rolling Saharan sand dunes at sunrise, long shadows creating abstract patterns, camel caravan silhouette on the horizon, warm golden tones, aerial perspective, fine art photography, minimalist",
    category: "photorealistic",
    image_url: "https://images.unsplash.com/photo-1509316785289-025f5b846b35?w=800&q=80",
    tags: ["desert", "dunes", "sunrise", "minimalist"],
    is_featured: false,
    copy_count: 567,
  },
  {
    title: "Dragon Rider Sky",
    text: "Warrior riding a colossal iridescent dragon above storm clouds, lightning crackling in the background, epic battle composition, dynamic pose, detailed scales, fantasy concept art, Greg Rutkowski style",
    category: "fantasy",
    image_url: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&q=80",
    tags: ["dragon", "warrior", "epic", "fantasy"],
    is_featured: true,
    copy_count: 1876,
  },
  {
    title: "Art Nouveau Poster",
    text: "Art Nouveau decorative illustration, elegant woman surrounded by flowing botanical motifs, gold leaf accents, intricate border patterns, Alphonse Mucha inspired, rich jewel tones, vintage poster style",
    category: "illustration",
    image_url: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=800&q=80",
    tags: ["art nouveau", "vintage", "poster", "Mucha"],
    is_featured: true,
    copy_count: 1234,
  },
  {
    title: "Japanese Temple Mist",
    text: "Ancient Japanese pagoda in misty bamboo forest, cherry blossoms falling, koi pond in foreground, peaceful and serene, soft morning light, traditional architecture, ultra-detailed, photorealistic",
    category: "architecture",
    image_url: "https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=800&q=80",
    tags: ["japan", "temple", "mist", "cherry blossom"],
    is_featured: true,
    copy_count: 1567,
  },
  {
    title: "Snowy Mountain Peak",
    text: "Dramatic Himalayan mountain peak at blue hour, jagged ridgeline against deep blue sky, lone mountaineer silhouette near summit, storm clouds building, extreme landscape photography, telephoto compression",
    category: "nature",
    image_url: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&q=80",
    tags: ["mountain", "snow", "himalaya", "adventure"],
    is_featured: true,
    copy_count: 1189,
  },
  {
    title: "Retro Futurism City",
    text: "1960s retro-futurism cityscape, flying cars on elevated highways, dome-covered buildings, optimistic color palette of turquoise and orange, streamlined architecture, vintage sci-fi illustration style",
    category: "sci-fi",
    image_url: "https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?w=800&q=80",
    tags: ["retro", "futurism", "city", "1960s"],
    is_featured: false,
    copy_count: 612,
  },
  {
    title: "Epic Movie Chase",
    text: "High-speed car chase through narrow European streets, motion blur, cinematic wide angle, sparks flying, wet cobblestones reflecting headlights, tense atmosphere, film grain, anamorphic lens flare",
    category: "cinematic",
    image_url: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&q=80",
    tags: ["cinematic", "action", "car", "chase"],
    is_featured: false,
    copy_count: 789,
  },
  {
    title: "Analog Film Portrait",
    text: "Candid street portrait on analog film, Kodak Portra 400, natural window light, authentic expression, slightly grainy, soft focus background, warm tones, documentary photography style",
    category: "portrait",
    image_url: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&q=80",
    tags: ["film", "analog", "portrait", "candid"],
    is_featured: false,
    copy_count: 934,
  },
  {
    title: "Macro Water Droplets",
    text: "Extreme macro photograph of water droplets on a vibrant flower petal, each droplet refracting a tiny landscape, f/2.8 aperture, ring flash lighting, 1:1 magnification, razor-sharp focus",
    category: "nature",
    image_url: "https://images.unsplash.com/photo-1463936575829-25148e1db1b8?w=800&q=80",
    tags: ["macro", "water", "droplets", "flower"],
    is_featured: false,
    copy_count: 423,
  },
  {
    title: "Alien Planet Landscape",
    text: "Alien planet with twin suns setting over a vast crystalline desert, strange purple vegetation, bioluminescent plants glowing at dusk, vast alien ruins in distance, photorealistic sci-fi, cinematic lighting",
    category: "sci-fi",
    image_url: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=800&q=80",
    tags: ["alien", "planet", "sci-fi", "bioluminescent"],
    is_featured: false,
    copy_count: 901,
  },
  {
    title: "Underwater City Ruins",
    text: "Sunken ancient city beneath crystal-clear tropical waters, sunbeams filtering down through the ocean surface, colorful coral growing on marble columns, sea turtles swimming past, photorealistic underwater photography",
    category: "sci-fi",
    image_url: "https://images.unsplash.com/photo-1559825481-12a05cc00344?w=800&q=80",
    tags: ["underwater", "ruins", "ocean", "ancient"],
    is_featured: false,
    copy_count: 1023,
  },
  {
    title: "Ink Splash Portrait",
    text: "Dynamic ink splash portrait, half-face emerging from black ink explosion, dramatic contrast, high-speed photography aesthetic, editorial style, monochromatic with red ink accent, conceptual art",
    category: "illustration",
    image_url: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=800&q=80",
    tags: ["ink", "splash", "portrait", "monochrome"],
    is_featured: false,
    copy_count: 678,
  },
];

router.post("/ai-generate", async (req, res) => {
  const isAdmin = await requireAdmin(req);
  if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

  const { theme } = (req.body ?? {}) as { theme?: string };
  const categorySlugs = CATEGORIES.map((c) => c.slug);

  try {
    const openai = getOpenAIClient();

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are a creative director for an AI image-prompt gallery. Invent ONE original, high-quality image generation prompt idea.
Respond with strict JSON only: {"title": string (short, catchy, 2-5 words), "text": string (a detailed, professional-grade AI image generation prompt, 2-4 sentences, mentioning composition/lighting/style/technical details), "category": one of [${categorySlugs.join(", ")}], "tags": array of 3-5 short lowercase tags}.`,
        },
        {
          role: "user",
          content: theme?.trim()
            ? `Theme/idea to build around: ${theme.trim()}`
            : "Surprise me with a random original idea.",
        },
      ],
      max_tokens: 400,
      temperature: 1,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) throw new Error("No response from AI");
    const parsed = JSON.parse(raw) as {
      title: string;
      text: string;
      category: string;
      tags: string[];
    };

    const category = categorySlugs.includes(parsed.category) ? parsed.category : categorySlugs[0];

    let imageUrl = "";
    let imageError: string | null = null;
    try {
      const imageResult = await openai.images.generate({
        model: "gpt-image-1",
        prompt: parsed.text.slice(0, 900),
        size: "1024x1024",
        n: 1,
      });

      const b64 = imageResult.data?.[0]?.b64_json;
      if (b64) {
        const buffer = Buffer.from(b64, "base64");
        const uploadURL = await objectStorageService.getObjectEntityUploadURL();
        const putRes = await fetch(uploadURL, {
          method: "PUT",
          headers: { "Content-Type": "image/png" },
          body: buffer,
        });
        if (!putRes.ok) throw new Error("Failed to store generated image");
        const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
        imageUrl = `/api/storage${objectPath}`;
      }
    } catch (imgErr: any) {
      req.log?.warn?.({ err: imgErr }, "AI image generation failed, continuing without image");
      imageError = imgErr?.status === 400 && /billing/i.test(imgErr?.message ?? "")
        ? "Image generation is unavailable (OpenAI billing limit reached). Prompt text was generated — add a photo manually."
        : "Image generation failed. Prompt text was generated — add a photo manually.";
    }

    return res.json({
      title: parsed.title,
      text: parsed.text,
      category,
      tags: Array.isArray(parsed.tags) ? parsed.tags : [],
      imageUrl,
      imageError,
    });
  } catch (err) {
    req.log?.error?.({ err }, "AI prompt generation failed");
    return res.status(500).json({ error: "AI generation failed. Please try again." });
  }
});

router.get("/analytics", async (req, res) => {
  const isAdmin = await requireAdmin(req);
  if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

  const client = await pool.connect();
  try {
    const totals = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM users)::int as total_users,
        (SELECT COUNT(*) FROM prompts)::int as total_prompts,
        (SELECT COALESCE(SUM(copy_count), 0) FROM prompts)::int as total_copies,
        (SELECT COUNT(*) FROM prompt_likes)::int as total_likes,
        (SELECT COUNT(*) FROM prompts WHERE is_featured = true)::int as featured_count,
        (SELECT COUNT(*) FROM users WHERE created_at >= NOW() - INTERVAL '7 days')::int as new_users_week,
        (SELECT COUNT(*) FROM prompts WHERE created_at >= NOW() - INTERVAL '7 days')::int as new_prompts_week
    `);

    const topPrompts = await client.query(`
      SELECT p.id, p.title, p.text, p.copy_count, p.like_count, p.is_featured, c.name as category_name
      FROM prompts p
      LEFT JOIN categories c ON c.id = p.category_id
      ORDER BY p.copy_count DESC
      LIMIT 10
    `);

    const categories = await client.query(`
      SELECT c.name, c.icon_emoji, COUNT(p.id)::int as prompt_count,
             COALESCE(SUM(p.copy_count), 0)::int as total_copies
      FROM categories c
      LEFT JOIN prompts p ON p.category_id = c.id
      GROUP BY c.id, c.name, c.icon_emoji
      ORDER BY prompt_count DESC
    `);

    const recentUsers = await client.query(`
      SELECT username, email, created_at, is_admin
      FROM users
      ORDER BY created_at DESC
      LIMIT 8
    `);

    const dailyPrompts = await client.query(`
      SELECT DATE(created_at) as day, COUNT(*)::int as count
      FROM prompts
      WHERE created_at >= NOW() - INTERVAL '14 days'
      GROUP BY DATE(created_at)
      ORDER BY day ASC
    `);

    return res.json({
      totals: totals.rows[0],
      topPrompts: topPrompts.rows,
      categories: categories.rows,
      recentUsers: recentUsers.rows,
      dailyPrompts: dailyPrompts.rows,
    });
  } finally {
    client.release();
  }
});

router.post("/seed", async (req, res) => {
  const isAdmin = await requireAdmin(req);
  if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const catIdMap: Record<string, number> = {};
    for (const cat of CATEGORIES) {
      const existing = await client.query(
        "SELECT id FROM categories WHERE slug = $1",
        [cat.slug],
      );
      if (existing.rows.length > 0) {
        catIdMap[cat.slug] = existing.rows[0].id;
      } else {
        const result = await client.query(
          "INSERT INTO categories (name, slug, icon_emoji) VALUES ($1, $2, $3) RETURNING id",
          [cat.name, cat.slug, cat.icon_emoji],
        );
        catIdMap[cat.slug] = result.rows[0].id;
      }
    }

    let inserted = 0;
    let skipped = 0;
    for (const p of SEED_PROMPTS) {
      const catId = catIdMap[p.category];
      if (!catId) continue;

      const existing = await client.query(
        "SELECT id FROM prompts WHERE title = $1 AND category_id = $2",
        [p.title, catId],
      );
      if (existing.rows.length > 0) {
        skipped++;
        continue;
      }

      await client.query(
        `INSERT INTO prompts (title, text, image_url, category_id, copy_count, is_featured, is_admin_curated, tags, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
        [
          p.title,
          p.text,
          p.image_url,
          catId,
          p.copy_count,
          p.is_featured,
          p.is_featured,
          `{${p.tags.map((t) => `"${t}"`).join(",")}}`,
        ],
      );
      inserted++;
    }

    await client.query("COMMIT");
    return res.json({ inserted, skipped, total: SEED_PROMPTS.length });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
});

export default router;
