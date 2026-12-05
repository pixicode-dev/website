// strapi-to-hugo-v5.mjs
import fs from "node:fs/promises";
import path from "node:path";
import fetch from "node-fetch";

// sharp (conversion WebP) est chargé à la demande : s'il n'est pas installé
// (`npm install` pas relancé), la synchro tourne quand même et garde les
// images d'origine, avec un avertissement, au lieu de planter.
let sharp = null;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.warn(
    "[WARN] Module « sharp » introuvable : images conservées dans leur format d'origine (pas de WebP). Lancer `npm install` pour l'activer.",
  );
}

// ENV config
const STRAPI_URL = process.env.STRAPI_URL || "https://cms.pixicode.dev";
const STRAPI_TOKEN = process.env.STRAPI_TOKEN || "";
const DRY_RUN = (process.env.DRY_RUN || "false").toLowerCase() === "true";
// Qualité des WebP (0-100) : 80 = bon compromis poids / netteté pour des
// photos comme pour des captures d'écran.
const WEBP_QUALITY = Number(process.env.WEBP_QUALITY || 80);
const PRUNE_MEDIA =
  (process.env.PRUNE_MEDIA || "false").toLowerCase() === "true";

const authHeaders = STRAPI_TOKEN
  ? { Authorization: `Bearer ${STRAPI_TOKEN}` }
  : {};

// CLI args
const TYPE = process.argv[2]?.replace("--type=", "") || "articles";
const VALID_TYPES = ["articles", "projects", "testimonials"];

if (!VALID_TYPES.includes(TYPE)) {
  console.error(
    `❌ Usage: node strapi-to-hugo-v5.mjs --type=${VALID_TYPES.join("|")}`,
  );
  process.exit(1);
}

const ROOT = process.cwd();

// PATH CONFIGURATION
let CONTENT_DIR;
let DATA_FILE_PATH;

if (TYPE === "testimonials") {
  CONTENT_DIR = path.join(ROOT, "data");
  DATA_FILE_PATH = path.join(CONTENT_DIR, "testimonials.yml");
} else {
  CONTENT_DIR = path.join(
    ROOT,
    "content",
    TYPE === "projects" ? "portfolio" : "blog",
  );
}

const MEDIA_DIR = path.join(
  ROOT,
  "static",
  "uploads",
  TYPE === "projects" ? "portfolio" : TYPE,
);

function log(step, msg) {
  console.log(`[${step}] ${msg}`);
}
async function ensureDir(p) {
  await fs.mkdir(p, { recursive: true });
}

function yamlEscape(v) {
  if (v == null) return "";
  const s = String(v);
  // JSON.stringify produit un scalaire YAML double-quoted valide
  // (échappe aussi les retours à la ligne, contrairement à un simple replace)
  return /[:\-\n"#]/.test(s) ? JSON.stringify(s) : s;
}

// FrontMatter Generator - AMÉLIORÉ
function frontMatter(obj) {
  const lines = Object.entries(obj)
    // On filtre : on ne garde pas les null, ni les tableaux vides, ni les undefined
    .filter(([, v]) => {
      if (v == null) return false;
      if (Array.isArray(v) && v.length === 0) return false;
      return true;
    })
    .map(([k, v]) => {
      if (Array.isArray(v))
        return `${k}:\n${v.map((x) => `  - ${yamlEscape(x)}`).join("\n")}`;
      if (typeof v === "object" && v !== null) {
        return `${k}:\n${Object.entries(v)
          .map(([kk, vv]) => `  ${kk}: ${yamlEscape(vv)}`)
          .join("\n")}`;
      }
      return `${k}: ${yamlEscape(v)}`;
    });
  return `---\n${lines.join("\n")}\n---\n`;
}

async function fetchBuffer(url) {
  const isStrapi = url.startsWith(STRAPI_URL);
  const r = await fetch(url, isStrapi ? { headers: authHeaders } : undefined);
  if (!r.ok) throw new Error(`Download failed ${r.status} ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

async function writeStatic(destRel, buf) {
  const destAbs = path.join(ROOT, "static", destRel);
  await ensureDir(path.dirname(destAbs));
  if (!DRY_RUN) await fs.writeFile(destAbs, buf);
  return `/${destRel.replace(/\\/g, "/")}`;
}

// ==========================================
// IMAGES → WebP
// ==========================================
// Strapi conserve le format d'origine (souvent des PNG de 100 à 900 Ko) :
// chaque image est convertie en WebP ici, avant d'être publiée par Hugo.
// - baseRel : chemin sous static/ SANS extension (elle dépend du résultat) ;
// - les SVG (vectoriels) sont gardés tels quels ;
// - les GIF animés restent animés (animated: true) ;
// - si la conversion échoue (format exotique), l'original est conservé.
// Renvoie { rel, url, source } : rel pour le nettoyage (expectedMedia), url
// pour le front matter, source = octets d'origine (réutilisés pour l'og:image).
async function saveImage(url, baseRel, srcExt) {
  const source = await fetchBuffer(url);
  const ext = (srcExt || "").toLowerCase();
  if (ext === ".svg" || !sharp) {
    const rel = `${baseRel}${ext || ".jpg"}`;
    return { rel, url: await writeStatic(rel, source), source };
  }
  try {
    const webp = await sharp(source, { animated: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();
    const rel = `${baseRel}.webp`;
    log(
      "WEBP",
      `${rel} (${Math.round(source.length / 1024)} Ko → ${Math.round(webp.length / 1024)} Ko)`,
    );
    return { rel, url: await writeStatic(rel, webp), source };
  } catch (e) {
    log(
      "WARN",
      `Conversion WebP impossible pour ${url} : ${e.message} — original conservé`,
    );
    const rel = `${baseRel}${ext || ".jpg"}`;
    return { rel, url: await writeStatic(rel, source), source };
  }
}

// Copie JPEG de la couverture pour les aperçus de partage (og:image /
// twitter:image, cf. head.html) : tous les réseaux ne lisent pas le WebP
// (LinkedIn notamment). La transparence éventuelle est aplatie sur blanc.
async function saveOgJpeg(source, baseRel) {
  // Sans sharp, la couverture est restée dans son format d'origine (JPEG ou
  // PNG, lisibles partout) : head.html se rabat dessus, pas de copie utile.
  if (!sharp) return null;
  try {
    const jpeg = await sharp(source)
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer();
    const rel = `${baseRel}.jpg`;
    return { rel, url: await writeStatic(rel, jpeg) };
  } catch (e) {
    log("WARN", `Copie JPEG de partage impossible (${baseRel}) : ${e.message}`);
    return null;
  }
}

function strToSlug(s) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// ==========================================
// HISTORIQUE DES SLUGS \u2192 ALIASES HUGO
// ==========================================
// Quand un slug change dans Strapi, l'ancienne URL renverrait 404 (perte SEO).
// On persiste l'historique des slugs par documentId dans tools/slug-history.json
// (committ\u00e9 par le workflow) et on \u00e9met des `aliases` Hugo pour chaque ancien
// slug : Hugo g\u00e9n\u00e8re alors une page de redirection (meta refresh + canonical).
const SLUG_HISTORY_PATH = path.join(ROOT, "tools", "slug-history.json");

async function loadSlugHistory() {
  try {
    return JSON.parse(await fs.readFile(SLUG_HISTORY_PATH, "utf8"));
  } catch {
    return {};
  }
}

async function saveSlugHistory(history) {
  const sorted = {};
  for (const type of Object.keys(history).sort()) {
    sorted[type] = {};
    for (const key of Object.keys(history[type]).sort()) {
      sorted[type][key] = history[type][key];
    }
  }
  if (!DRY_RUN)
    await fs.writeFile(
      SLUG_HISTORY_PATH,
      JSON.stringify(sorted, null, 2) + "\n",
      "utf8",
    );
}

function pickImage(imageObj) {
  if (!imageObj) return null;
  const img = Array.isArray(imageObj) ? imageObj[0] : imageObj;
  if (!img || !img.url) return null;
  const preferred =
    img.formats?.medium?.url || img.formats?.small?.url || img.url;
  const absolute = preferred.startsWith("http")
    ? preferred
    : `${STRAPI_URL}${preferred}`;
  const ext = path.extname(preferred) || ".jpg";
  return { absolute, ext };
}

// Format « small » généré automatiquement par Strapi (≈ 500 px sur le plus
// grand côté), servi aux cartes des carrousels de l'accueil. Renvoie null si
// Strapi ne l'a pas produit (original plus petit que le seuil) ou s'il est
// déjà l'image principale choisie par pickImage (rien à gagner).
// Renvoie aussi les largeurs, pour les descripteurs `w` du srcset.
function pickSmallFormat(imageObj) {
  if (!imageObj) return null;
  const img = Array.isArray(imageObj) ? imageObj[0] : imageObj;
  const small = img?.formats?.small;
  if (!small?.url) return null;
  // Même ordre de préférence que pickImage : l'image principale téléchargée.
  const main = img.formats?.medium || img.formats?.small || img;
  if (!main.url || main.url === small.url) return null;
  if (main.width && small.width && small.width >= main.width) return null;
  return {
    absolute: small.url.startsWith("http")
      ? small.url
      : `${STRAPI_URL}${small.url}`,
    ext: path.extname(small.url) || ".jpg",
    width: small.width || null,
    mainWidth: main.width || null,
  };
}

async function listFiles(dir, extFilter = null) {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return entries
      .filter((d) => d.isFile())
      .map((d) => d.name)
      .filter((n) => (extFilter ? n.toLowerCase().endsWith(extFilter) : true));
  } catch {
    return [];
  }
}

async function fetchAllEntries() {
  const pageSize = 100;
  let page = 1;
  const all = [];
  const apiEndpoint = TYPE;
  for (;;) {
    const qs = `?populate=*&sort=publishedAt:desc&pagination[pageSize]=${pageSize}&pagination[page]=${page}`;
    const url = `${STRAPI_URL}/api/${apiEndpoint}${qs}`;
    const res = await fetch(url, { headers: authHeaders });
    if (!res.ok) throw new Error(`Fetch failed ${res.status} for ${url}`);
    const json = await res.json();
    const batch = json.data;
    if (!batch || batch.length === 0) break;
    all.push(...batch);
    const pageCount = json.meta?.pagination?.pageCount || 1;
    if (page >= pageCount) break;
    page++;
  }
  return all;
}

async function syncEntries() {
  await ensureDir(CONTENT_DIR);
  await ensureDir(MEDIA_DIR);

  log("FETCH", `Fetching ${TYPE} from Strapi v5...`);
  const entries = await fetchAllEntries();
  const expectedMedia = new Set();

  if (TYPE === "testimonials") {
    const items = [];

    for (const entry of entries) {
      // 1. Map Strapi fields to YAML fields
      const company = entry.company;
      const quote = entry.content || entry.quote || entry.text || "";
      const color = entry.color;

      // 2. Handle Image (Avatar/Logo)
      let imagePath = "";
      const imgObj = pickImage(entry.logo);

      if (imgObj) {
        const slug = strToSlug(company);
        const saved = await saveImage(
          imgObj.absolute,
          `uploads/testimonials/${slug}`,
          imgObj.ext,
        );

        // Add to Set to prevent deletion during cleanup
        expectedMedia.add(saved.rel);

        imagePath = saved.url;
      }

      items.push({ company, color, quote, image: imagePath });
    }

    // 3. Generate YAML Content manually
    let yamlContent = `title: "TÉMOIGNAGES"\nitems:\n`;

    items.forEach((item) => {
      yamlContent += `  - company: ${yamlEscape(item.company)}\n`;
      if (item.role) yamlContent += `    role: ${yamlEscape(item.role)}\n`;
      if (item.color) yamlContent += `    color: ${yamlEscape(item.color)}\n`;
      yamlContent += `    quote: ${yamlEscape(item.quote)}\n`;
      if (item.image) yamlContent += `    image: "${item.image}"\n`;
    });

    // 4. Write to data/testimonials.yml
    if (!DRY_RUN) await fs.writeFile(DATA_FILE_PATH, yamlContent, "utf8");
    log("WRITE", path.relative(ROOT, DATA_FILE_PATH));
  } else {
    const expectedMd = new Set();
    const sectionUrl = TYPE === "projects" ? "portfolio" : "blog";
    const history = await loadSlugHistory();
    history[TYPE] = history[TYPE] || {};

    for (const entry of entries) {
      const title = entry.title || "Sans titre";
      const slug = entry.slug || strToSlug(title);

      // Historique des slugs (aliases) — clé stable Strapi v5 : documentId
      const historyKey = String(entry.documentId ?? entry.id ?? slug);
      const knownSlugs = history[TYPE][historyKey] || [];
      if (!knownSlugs.includes(slug)) knownSlugs.push(slug);
      history[TYPE][historyKey] = knownSlugs;
      const aliases = knownSlugs
        .filter((s) => s !== slug)
        .map((s) => `/${sectionUrl}/${s}/`);
      const description = entry.description || "";
      const body = (entry.content || "").trim();
      const date = entry.date_publication || entry.createdAt;
      const lastmod = entry.updatedAt;
      const external_link = entry.external_link;
      const keywords = entry.keywords || "";

      let categories = ["Web"];
      if (entry.categories) {
        categories = [entry.categories];
      }

      let tags = [];
      if (entry.tags && typeof entry.tags === "string") {
        tags = entry.tags
          .split(",")
          .map((t) => t.trim())
          .filter((t) => t !== "");
      }

      let cover = null;
      let og_image = null;
      const cov = pickImage(entry.cover);
      if (cov) {
        const saved = await saveImage(
          cov.absolute,
          `uploads/${TYPE}/${slug}-cover`,
          cov.ext,
        );
        expectedMedia.add(saved.rel);
        cover = saved.url;

        // Copie JPEG pour les aperçus de partage (og:image), cf. saveOgJpeg.
        const og = await saveOgJpeg(
          saved.source,
          `uploads/${TYPE}/${slug}-cover-og`,
        );
        if (og) {
          expectedMedia.add(og.rel);
          og_image = og.url;
        }
      }

      // Variante légère pour les cartes de l'accueil (news.html,
      // portfolio.html) : cover_small + largeurs pour le srcset.
      let cover_small = null;
      let cover_small_width = null;
      let cover_width = null;
      const covSmall = cover ? pickSmallFormat(entry.cover) : null;
      if (covSmall) {
        const saved = await saveImage(
          covSmall.absolute,
          `uploads/${TYPE}/${slug}-cover-small`,
          covSmall.ext,
        );
        expectedMedia.add(saved.rel);
        cover_small = saved.url;
        cover_small_width = covSmall.width;
        cover_width = covSmall.mainWidth;
      }

      let project_images = [];
      if (TYPE === "projects" && entry.project_images) {
        const imgs = Array.isArray(entry.project_images)
          ? entry.project_images
          : [entry.project_images];
        for (const [i, img] of imgs.entries()) {
          if (!img || !img.url) continue;
          const src = img.url.startsWith("http")
            ? img.url
            : `${STRAPI_URL}${img.url}`;
          const ext = path.extname(img.url) || ".jpg";
          const saved = await saveImage(
            src,
            `uploads/${TYPE}/${slug}/${i}`,
            ext,
          );
          expectedMedia.add(saved.rel);
          project_images.push(saved.url);
        }
      }

      const front = {
        title,
        date,
        lastmod,
        draft: false,
        description,
        cover,
        cover_width,
        cover_small,
        cover_small_width,
        og_image,
        categories,
        tags,
        keywords,
        aliases,
      };

      if (external_link) front.external_link = external_link;

      if (TYPE === "projects") {
        front.image = cover;
        // On n'ajoute la clé que si le tableau n'est pas vide
        if (project_images.length > 0) {
          front.project_images = project_images;
        }
      }

      const fm = frontMatter(front);
      const mdContent = `${fm}\n${body}\n`;
      const mdName = `${slug}.md`;
      expectedMd.add(mdName);
      const outPath = path.join(CONTENT_DIR, mdName);

      if (!DRY_RUN) await fs.writeFile(outPath, mdContent, "utf8");
      log("WRITE", path.relative(ROOT, outPath));
    }

    await saveSlugHistory(history);
    log("HISTORY", path.relative(ROOT, SLUG_HISTORY_PATH));

    // Clean up obsolete markdown files
    const existingMd = (await listFiles(CONTENT_DIR, ".md")).filter(
      (n) => n !== "_index.md",
    );
    const toDeleteMd = existingMd.filter((n) => !expectedMd.has(n));
    for (const f of toDeleteMd) {
      const p = path.join(CONTENT_DIR, f);
      if (DRY_RUN) {
        log("DRY", `Would delete ${path.relative(ROOT, p)}`);
      } else {
        await fs.unlink(p);
        log("DELETE", path.relative(ROOT, p));
      }
    }
  }

  // ==========================================
  // MEDIA CLEANUP
  // ==========================================
  // Note: This cleanup logic assumes flat structure for most,
  // it skips folder deletion to avoid breaking project subfolders logic in this simple script.
  const existingMedia = await listFiles(MEDIA_DIR);

  const toDeleteMedia = existingMedia.filter((n) => {
    const rel = `uploads/${TYPE}/${n}`.replace(/\\/g, "/");
    return !expectedMedia.has(rel);
  });

  for (const f of toDeleteMedia) {
    const p = path.join(MEDIA_DIR, f);
    try {
      const stat = await fs.stat(p);
      if (stat.isDirectory()) continue;

      if (DRY_RUN) {
        log("DRY", `Would delete ${path.relative(ROOT, p)}`);
      } else {
        await fs.unlink(p);
        log("DELETE", path.relative(ROOT, p));
      }
    } catch (e) {
      /* ignore */
    }
  }

  log("DONE", `Synced ${entries.length} ${TYPE}.`);
}

(async () => {
  try {
    await syncEntries();
    console.log(`✅ Sync complete for ${TYPE}.`);
  } catch (e) {
    console.error("❌ Sync failed:", e);
    process.exit(1);
  }
})();
