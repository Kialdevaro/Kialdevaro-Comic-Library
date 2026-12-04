const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.join(__dirname, "..");
const INDEX_PATH = path.join(ROOT_DIR, "index.json");
const STATE_PATH = path.join(__dirname, "comics-state.json");

const SHARD_SIZE = 1000;
const MAX_RESULTS_PER_CALL = 40;
const QUERIES_PER_RUN = 12;

const COMIC_CATEGORIES = [
  {
    id: "01",
    slug: "one-piece",
    label: "01. One Piece",
    queries: ["one piece manga eiichiro oda", "one piece comic", "one piece adventure"]
  },
  {
    id: "02",
    slug: "naruto-boruto",
    label: "02. Naruto & Boruto",
    queries: ["naruto manga masashi kishimoto", "boruto manga", "naruto comic"]
  },
  {
    id: "03",
    slug: "komik-jadul",
    label: "03. Komik Jadul & Arsip Klasik",
    queries: ["classic comics", "vintage comic book", "retro comics archive", "golden age comics"]
  },
  {
    id: "04",
    slug: "manga-jepang",
    label: "04. Manga Jepang",
    queries: ["japanese manga", "manga graphic novel", "shonen manga"]
  },
  {
    id: "05",
    slug: "manhwa-manhua",
    label: "05. Manhwa & Manhua",
    queries: ["manhwa comic", "manhua comic", "graphic novel comics"]
  },
  {
    id: "06",
    slug: "komik-superhero-petualangan",
    label: "06. Komik Petualangan & Superhero",
    queries: ["adventure comic book", "superhero comic", "fantasy comic"]
  },
  {
    id: "07",
    slug: "komik-edukasi-sejarah",
    label: "07. Komik Edukasi & Sejarah",
    queries: ["educational comic", "history comic book", "illustrated story"]
  },
  {
    id: "08",
    slug: "komik-lainnya",
    label: "08. Komik & Karya Bergambar Lainnya",
    queries: ["comic strip", "comics collection", "illustrated book"]
  }
];

const SEED_COMICS = [
  {
    id: "seed_one_piece_catalog",
    ia_identifier: "",
    embed_url: "",
    title: "One Piece — Indeks Katalog Seri Komik",
    creators: ["Eiichiro Oda"],
    publisher: "Katalog Layanan Perpustakaan",
    published_date: "1997",
    language: "ID",
    category: "one-piece",
    category_label: "01. One Piece",
    topic_query: "one piece manga eiichiro oda",
    thumbnail: "https://cdn-icons-png.flaticon.com/512/13/13973.png",
    info_url: "https://openlibrary.org/search?q=one+piece+manga"
  },
  {
    id: "seed_naruto_catalog",
    ia_identifier: "",
    embed_url: "",
    title: "Naruto — Indeks Katalog Seri Komik",
    creators: ["Masashi Kishimoto"],
    publisher: "Katalog Layanan Perpustakaan",
    published_date: "1999",
    language: "ID",
    category: "naruto-boruto",
    category_label: "02. Naruto & Boruto",
    topic_query: "naruto manga masashi kishimoto",
    thumbnail: "https://cdn-icons-png.flaticon.com/512/13/13973.png",
    info_url: "https://openlibrary.org/search?q=naruto+manga"
  },
  {
    id: "seed_boruto_catalog",
    ia_identifier: "",
    embed_url: "",
    title: "Boruto: Naruto Next Generations — Indeks Katalog Komik",
    creators: ["Ukyo Kodachi", "Masashi Kishimoto", "Mikio Ikemoto"],
    publisher: "Katalog Layanan Perpustakaan",
    published_date: "2016",
    language: "ID",
    category: "naruto-boruto",
    category_label: "02. Naruto & Boruto",
    topic_query: "boruto manga",
    thumbnail: "https://cdn-icons-png.flaticon.com/512/13/13973.png",
    info_url: "https://openlibrary.org/search?q=boruto+manga"
  },
  {
    id: "seed_classic_comics_ia",
    ia_identifier: "cb_classic_comics_archive",
    embed_url: "",
    title: "Arsip Komik Klasik & Cerita Bergambar Jadul",
    creators: ["Arsip Publik"],
    publisher: "Internet Archive",
    published_date: "",
    language: "EN",
    category: "komik-jadul",
    category_label: "03. Komik Jadul & Arsip Klasik",
    topic_query: "classic comics",
    thumbnail: "https://cdn-icons-png.flaticon.com/512/13/13973.png",
    info_url: "https://archive.org/details/cb_classic_comics_archive"
  }
];

function buildQueryQueue() {
  const queue = [];
  for (const cat of COMIC_CATEGORIES) {
    for (const q of cat.queries) {
      queue.push({
        categoryId: cat.id,
        category: cat.slug,
        categoryLabel: cat.label,
        query: q
      });
    }
  }
  return queue;
}

function cleanText(text = "") {
  if (!text) return "";
  return String(text)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function toHttpsUrl(url = "") {
  if (!url) return "";
  return String(url).replace(/^http:\/\//i, "https://");
}

function buildRichComicDescription(meta) {
  const rawDesc = cleanText(meta.description || "");
  const creatorsStr = Array.isArray(meta.creators) && meta.creators.length > 0
    ? meta.creators.join(", ")
    : "Kreator / Penulis Tidak Tercatat";
  const catLabel = meta.category_label || meta.category || "08. Komik & Karya Bergambar Lainnya";
  const topicStr = meta.topic_query || catLabel;
  const pubStr = meta.publisher && meta.publisher !== "Penerbit Resmi"
    ? ` yang diterbitkan oleh ${meta.publisher}`
    : "";
  const yearStr = meta.published_date ? ` pada tahun ${meta.published_date}` : "";
  const langStr = meta.language ? ` Bahasa entri tercatat sebagai ${String(meta.language).toUpperCase()}.` : "";

  const openingParagraph = `Karya komik dan ilustrasi berjudul "${meta.title}" disusun oleh ${creatorsStr}${pubStr}${yearStr}, dan ditempatkan di dalam klasifikasi ${catLabel} berdasarkan kata kunci penelusuran "${topicStr}".`;

  const detailParagraph = rawDesc.length > 0
    ? `Ringkasan arsip dan katalog mencatat informasi berikut: ${rawDesc}`
    : `Entri ini tercatat dalam indeks katalog perpustakaan sebagai rujukan metadata untuk membantu pembaca mengenali judul, kreator, tahun rilis, serta konteks topik "${topicStr}" pada kategori ${catLabel}.`;

  const serviceParagraph = `Layanan perpustakaan ini berperan sebagai media katalog dan penelusuran informasi untuk memudahkan pengguna menemukan referensi komik, memeriksa detail penerbitan, serta mengakses tautan sumber atau pemutar arsip bila tersedia.${langStr} Kami tidak mengklaim kepemilikan atas karya ini; seluruh hak cipta, merek, ilustrasi, alur cerita, dan hak penerbitan sepenuhnya milik kreator, ilustrator, penerbit, atau pemegang hak resminya.`;

  if (rawDesc.length >= 160) {
    return `${openingParagraph} ${detailParagraph} ${serviceParagraph}`.trim();
  }
  return `${openingParagraph}\n\n${detailParagraph}\n\n${serviceParagraph}`.trim();
}

function readJsonSafe(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function loadExistingComics() {
  const collected = [];
  const loadedFiles = new Set();
  const indexData = readJsonSafe(INDEX_PATH, null);

  if (indexData && Array.isArray(indexData.shards)) {
    for (const shardFile of indexData.shards) {
      const fullPath = path.join(ROOT_DIR, shardFile);
      if (loadedFiles.has(fullPath)) continue;
      loadedFiles.add(fullPath);
      const list = readJsonSafe(fullPath, []);
      if (Array.isArray(list)) collected.push(...list);
    }
  }

  for (const fname of fs.readdirSync(ROOT_DIR)) {
    if (/^comics-\d+\.json$/.test(fname)) {
      const fullPath = path.join(ROOT_DIR, fname);
      if (loadedFiles.has(fullPath)) continue;
      loadedFiles.add(fullPath);
      const list = readJsonSafe(fullPath, []);
      if (Array.isArray(list)) collected.push(...list);
    }
  }

  return collected;
}

function sortComicsNewestFirst(comics) {
  return [...comics].sort((a, b) => {
    const timeA = Date.parse((a && (a.updated_at || a.added_at)) || 0) || 0;
    const timeB = Date.parse((b && (b.updated_at || b.added_at)) || 0) || 0;
    if (timeB !== timeA) return timeB - timeA;
    const numA = Number(String((a && a.id) || "").replace(/\D+/g, "")) || 0;
    const numB = Number(String((b && b.id) || "").replace(/\D+/g, "")) || 0;
    return numB - numA;
  });
}

function writeShards(allComics) {
  const shardNames = [];
  const totalShards = Math.max(1, Math.ceil(allComics.length / SHARD_SIZE));

  for (let i = 0; i < totalShards; i++) {
    const start = i * SHARD_SIZE;
    const chunk = allComics.slice(start, start + SHARD_SIZE);
    const shardName = `comics-${i + 1}.json`;
    fs.writeFileSync(path.join(ROOT_DIR, shardName), JSON.stringify(chunk, null, 2) + "\n", "utf8");
    shardNames.push(shardName);
  }

  for (const fname of fs.readdirSync(ROOT_DIR)) {
    if (/^comics-\d+\.json$/.test(fname) && !shardNames.includes(fname)) {
      fs.unlinkSync(path.join(ROOT_DIR, fname));
    }
  }

  const categoryCounts = {};
  for (const c of allComics) {
    const key = c.category || "komik-lainnya";
    categoryCounts[key] = (categoryCounts[key] || 0) + 1;
  }

  fs.writeFileSync(
    INDEX_PATH,
    JSON.stringify(
      {
        title: "Katalog Layanan Perpustakaan Komik",
        total_comics: allComics.length,
        shard_size: SHARD_SIZE,
        shards: shardNames,
        categories: categoryCounts,
        updated_at: new Date().toISOString()
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  return shardNames;
}

async function fetchFromInternetArchiveComics(qItem, pageNum) {
  const q = `(${qItem.query}) AND mediatype:texts`;
  const url = `https://archive.org/services/search/v1/scrape?q=${encodeURIComponent(q)}&fields=identifier,title,creator,date,language,description&count=25&page=${pageNum}`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; KialdevaroComicBot/1.0)" },
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) return [];
    const json = await res.json();
    const docs = Array.isArray(json && json.items) ? json.items : [];

    return docs
      .filter((d) => d && d.identifier && d.title)
      .map((d) => {
        const identifier = String(d.identifier).trim();
        const rawCreator = Array.isArray(d.creator) ? d.creator.join(", ") : (d.creator || "");
        const creators = rawCreator
          ? String(rawCreator).split(",").map((a) => cleanText(a)).filter(Boolean).slice(0, 4)
          : ["Kreator / Penulis Tidak Tercatat"];

        const item = {
          id: `ia_${identifier}`,
          ia_identifier: identifier,
          embed_url: `https://archive.org/embed/${encodeURIComponent(identifier)}`,
          title: cleanText(Array.isArray(d.title) ? d.title[0] : d.title),
          creators: creators.length > 0 ? creators : ["Kreator / Penulis Tidak Tercatat"],
          publisher: "Internet Archive",
          published_date: d.date ? cleanText(String(d.date)).slice(0, 10) : "",
          language: Array.isArray(d.language) ? cleanText(String(d.language[0] || "")) : cleanText(String(d.language || "")),
          category: qItem.category,
          category_label: qItem.categoryLabel,
          topic_query: qItem.query,
          thumbnail: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
          description: cleanText(Array.isArray(d.description) ? d.description.join(" ") : (d.description || "")),
          info_url: `https://archive.org/details/${encodeURIComponent(identifier)}`
        };
        item.description = buildRichComicDescription(item);
        return item;
      });
  } catch {
    return [];
  }
}

async function fetchFromGoogleBooksComics(qItem, startIndex) {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY ? `&key=${encodeURIComponent(process.env.GOOGLE_BOOKS_API_KEY)}` : "";
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(qItem.query)}&startIndex=${startIndex}&maxResults=${MAX_RESULTS_PER_CALL}${apiKey}`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; KialdevaroComicBot/1.0)" },
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) return [];
    const json = await res.json();
    if (!json || !Array.isArray(json.items)) return [];

    return json.items
      .filter((v) => v && v.id && v.volumeInfo && v.volumeInfo.title)
      .map((v) => {
        const info = v.volumeInfo;
        const imgs = info.imageLinks || {};
        const item = {
          id: `gb_${v.id}`,
          ia_identifier: "",
          embed_url: "",
          title: cleanText(info.title),
          creators: Array.isArray(info.authors) && info.authors.length > 0
            ? info.authors.map((a) => cleanText(a)).filter(Boolean)
            : ["Kreator / Penulis Tidak Tercatat"],
          publisher: cleanText(info.publisher || "Penerbit Resmi"),
          published_date: cleanText(info.publishedDate || ""),
          language: cleanText(info.language || ""),
          category: qItem.category,
          category_label: qItem.categoryLabel,
          topic_query: qItem.query,
          thumbnail: toHttpsUrl(imgs.thumbnail || imgs.smallThumbnail || imgs.medium || ""),
          description: cleanText(info.description || ""),
          info_url: toHttpsUrl(info.infoLink || info.canonicalVolumeLink || info.previewLink || "")
        };
        item.description = buildRichComicDescription(item);
        return item;
      });
  } catch {
    return [];
  }
}

async function fetchFromOpenLibraryComics(qItem, pageNum) {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(qItem.query)}&page=${pageNum}&limit=25`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; KialdevaroComicBot/1.0)" },
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) return [];
    const json = await res.json();
    if (!json || !Array.isArray(json.docs)) return [];

    return json.docs
      .filter((d) => d && d.key && d.title)
      .map((d) => {
        const cleanKey = String(d.key).replace(/[^a-zA-Z0-9_-]/g, "_");
        const coverId = d.cover_i;
        const item = {
          id: `ol_${cleanKey}`,
          ia_identifier: "",
          embed_url: "",
          title: cleanText(d.title),
          creators: Array.isArray(d.author_name) && d.author_name.length > 0
            ? d.author_name.slice(0, 4).map((a) => cleanText(a))
            : ["Kreator / Penulis Tidak Tercatat"],
          publisher: Array.isArray(d.publisher) && d.publisher.length > 0 ? cleanText(d.publisher[0]) : "Penerbit Resmi",
          published_date: d.first_publish_year ? String(d.first_publish_year) : "",
          language: Array.isArray(d.language) && d.language.length > 0 ? cleanText(d.language[0]) : "",
          category: qItem.category,
          category_label: qItem.categoryLabel,
          topic_query: qItem.query,
          thumbnail: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : "",
          description: "",
          info_url: `https://openlibrary.org${d.key}`
        };
        item.description = buildRichComicDescription(item);
        return item;
      });
  } catch {
    return [];
  }
}

async function run() {
  const queue = buildQueryQueue();
  const existing = loadExistingComics();
  const mapById = new Map();

  existing.forEach((c, index) => {
    if (c && c.id && !mapById.has(String(c.id))) {
      const fallbackMs = Date.now() - ((existing.length - index) * 1000);
      const fallbackIso = new Date(fallbackMs).toISOString();
      mapById.set(String(c.id), {
        added_at: c.added_at || fallbackIso,
        updated_at: c.updated_at || c.added_at || fallbackIso,
        ...c
      });
    }
  });

  const state = readJsonSafe(STATE_PATH, { queryCursor: 0, offsets: {} });
  let queryCursor = typeof state.queryCursor === "number" ? state.queryCursor : 0;
  const offsets = state.offsets && typeof state.offsets === "object" ? state.offsets : {};

  let addedCount = 0;
  let updatedCount = 0;

  for (let step = 0; step < QUERIES_PER_RUN; step++) {
    const qItem = queue[queryCursor % queue.length];
    const slotKey = `${qItem.category}::${qItem.query}`;
    const currentOffset = Number(offsets[slotKey] || 0);
    const pageNum = Math.floor(currentOffset / 25) + 1;

    const iaItems = await fetchFromInternetArchiveComics(qItem, pageNum);
    const gbItems = await fetchFromGoogleBooksComics(qItem, currentOffset);
    let items = [...iaItems, ...gbItems];

    if (items.length === 0) {
      items = await fetchFromOpenLibraryComics(qItem, pageNum);
    }

    if (items.length > 0) {
      for (const comic of items) {
        const key = String(comic.id);
        const nowIso = new Date().toISOString();
        if (!mapById.has(key)) {
          mapById.set(key, {
            ...comic,
            added_at: nowIso,
            updated_at: nowIso
          });
          addedCount++;
        } else {
          const prev = mapById.get(key);
          const merged = {
            ...prev,
            ia_identifier: comic.ia_identifier || prev.ia_identifier || "",
            embed_url: comic.embed_url || prev.embed_url || "",
            thumbnail: comic.thumbnail || prev.thumbnail,
            info_url: comic.info_url || prev.info_url,
            added_at: prev.added_at || nowIso,
            updated_at: nowIso
          };
          merged.description = buildRichComicDescription({
            ...merged,
            description: (comic.description && comic.description.length > (prev.description || "").length)
              ? comic.description
              : prev.description
          });
          mapById.set(key, merged);
          updatedCount++;
        }
      }

      const nextOffset = currentOffset + MAX_RESULTS_PER_CALL;
      offsets[slotKey] = nextOffset >= 500 ? 0 : nextOffset;
    } else {
      offsets[slotKey] = 0;
    }

    queryCursor = (queryCursor + 1) % queue.length;
    await new Promise((r) => setTimeout(r, 700));
  }

  if (mapById.size === 0) {
    for (const seed of SEED_COMICS) {
      const nowIso = new Date().toISOString();
      const withDesc = {
        ...seed,
        description: buildRichComicDescription(seed),
        added_at: nowIso,
        updated_at: nowIso
      };
      mapById.set(withDesc.id, withDesc);
      addedCount++;
    }
  }

  const allComics = sortComicsNewestFirst(Array.from(mapById.values()));
  fs.writeFileSync(STATE_PATH, JSON.stringify({ queryCursor, offsets, last_run: new Date().toISOString() }, null, 2) + "\n", "utf8");
  const shardNames = writeShards(allComics);

  console.log(`Selesai. Total: ${allComics.length} komik, Baru: ${addedCount}, Diperbarui: ${updatedCount}, Shards: ${shardNames.join(", ")}`);
}

run().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
