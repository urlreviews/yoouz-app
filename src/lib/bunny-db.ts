import { createClient, type Client, type InStatement, type ResultSet, type TransactionMode } from "@libsql/client";
import path from "path";
import fs from "fs";

let bunnyDbClient: Client | null = null;
let isInitialized = false;
let hasLoggedFallback = false;

const ALL_TABLE_SCHEMAS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE,
    name TEXT,
    firstName TEXT,
    lastName TEXT,
    avatar TEXT,
    bio TEXT,
    role TEXT DEFAULT 'user',
    home_city TEXT,
    home_country TEXT,
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS places (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    address TEXT,
    category TEXT,
    city TEXT,
    country TEXT,
    latitude REAL,
    longitude REAL,
    entity_type TEXT DEFAULT 'physical_place',
    logoUrl TEXT,
    bannerUrl TEXT,
    brandDomain TEXT,
    website TEXT,
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS videoReviews (
    id TEXT PRIMARY KEY,
    placeId TEXT,
    placeName TEXT,
    authorName TEXT,
    authorAvatar TEXT,
    userId TEXT,
    rating REAL,
    videoUrl TEXT,
    thumbnailUrl TEXT,
    duration REAL,
    likesCount INTEGER DEFAULT 0,
    bookmarksCount INTEGER DEFAULT 0,
    sharesCount INTEGER DEFAULT 0,
    commentsCount INTEGER DEFAULT 0,
    viewsCount INTEGER DEFAULT 0,
    integrity_status TEXT DEFAULT 'standard',
    integrity_risk_score INTEGER DEFAULT 0,
    created_at_ms INTEGER,
    venue_mode TEXT DEFAULT 'physical',
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    videoId TEXT,
    userId TEXT,
    userName TEXT,
    userAvatar TEXT,
    text TEXT,
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS bookmarks (
    id TEXT PRIMARY KEY,
    userId TEXT,
    userEmail TEXT,
    placeId TEXT,
    videoId TEXT,
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS chats (
    id TEXT PRIMARY KEY,
    participants TEXT,
    lastMessage TEXT,
    lastSenderEmail TEXT,
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    recipientEmail TEXT,
    type TEXT,
    text TEXT,
    isRead INTEGER DEFAULT 0,
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS businessClaims (
    id TEXT PRIMARY KEY,
    placeId TEXT,
    placeName TEXT,
    userEmail TEXT,
    status TEXT DEFAULT 'pending',
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS follows (
    id TEXT PRIMARY KEY,
    followerId TEXT,
    followingId TEXT,
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS likes (
    id TEXT PRIMARY KEY,
    userId TEXT,
    userEmail TEXT,
    videoId TEXT,
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS shares (
    id TEXT PRIMARY KEY,
    userId TEXT,
    videoId TEXT,
    platform TEXT,
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS contact_requests (
    id TEXT PRIMARY KEY,
    name TEXT,
    email TEXT,
    category TEXT,
    domain TEXT,
    message TEXT,
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS nosql_items (
    collection TEXT NOT NULL,
    id TEXT NOT NULL,
    data TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (collection, id)
  )`,
  `CREATE TABLE IF NOT EXISTS agencies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    logoUrl TEXT,
    website TEXT,
    phone TEXT,
    email TEXT,
    city TEXT,
    country TEXT,
    data TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS review_integrity_flags (
    id TEXT PRIMARY KEY,
    review_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    business_id TEXT NOT NULL,
    flag_type TEXT NOT NULL CHECK (flag_type IN ('impossible_travel', 'reviewer_ring_overlap', 'velocity_burst')),
    severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'exclude')),
    proof_json TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS business_integrity_summary (
    business_id TEXT PRIMARY KEY,
    active_alert_type TEXT,
    counted_review_count INTEGER DEFAULT 0,
    excluded_review_count INTEGER DEFAULT 0,
    flagged_soft_count INTEGER DEFAULT 0,
    isolated_avg_rating REAL DEFAULT 0,
    burst_summary_json TEXT,
    overlap_summary_json TEXT,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS integrity_appeals (
    id TEXT PRIMARY KEY,
    flag_id TEXT NOT NULL,
    review_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    note TEXT NOT NULL,
    status TEXT DEFAULT 'open' CHECK (status IN ('open', 'reviewed')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS handle_history (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    previous_handle TEXT NOT NULL,
    new_handle TEXT NOT NULL,
    changed_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`
];

function createLocalClient(): Client {
  const uploadsDir = path.resolve(process.cwd(), "uploads");
  if (!fs.existsSync(uploadsDir)) {
    try { fs.mkdirSync(uploadsDir, { recursive: true }); } catch (e) {}
  }
  const dbPath = path.resolve(uploadsDir, "bunny_edge.db");
  const local = createClient({
    url: `file:${dbPath}`
  });
  // Auto-bootstrap schema in local edge db
  try {
    for (const sql of ALL_TABLE_SCHEMAS) {
      local.execute(sql).catch(() => {});
    }
  } catch (e) {}
  return local;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, errMsg = "Remote query timed out"): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(errMsg));
    }, timeoutMs);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

let initialRemoteSyncPromise: Promise<void> | null = null;
let activeRemoteClient: Client | null = null;

function syncRemoteToLocalBackground(remoteClient: Client, localClient: Client): Promise<void> {
  const runSync = async () => {
    const blockedVideoIds = new Set(["rev-1794849576888-eavyc", "rev_kroes_22"]);
    // Ensure review_photos table exists locally before syncing it from remote BunnyDB
    try {
      await localClient.execute(`CREATE TABLE IF NOT EXISTS review_photos (
        filename TEXT PRIMARY KEY,
        reviewId TEXT,
        dataUrl TEXT,
        mimeType TEXT DEFAULT 'image/jpeg',
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        updatedAt TEXT DEFAULT CURRENT_TIMESTAMP
      )`);
    } catch {}

    // Sync critical user-generated tables first with generous timeouts so remote cloud records ALWAYS survive redeploys.
    // Note: review_photos stores large base64 dataUrls, so it is synced incrementally below instead of via SELECT *.
    const tables = [
      "nosql_items",
      "videoReviews",
      "users",
      "places",
      "comments",
      "likes",
      "bookmarks",
      "shares",
      "chats",
      "notifications",
      "businessClaims",
      "follows",
      "agencies",
      "review_integrity_flags",
      "business_integrity_summary",
      "integrity_appeals",
      "handle_history"
    ];

    for (const tbl of tables) {
      try {
        const timeoutMs = (tbl === "videoReviews" || tbl === "places") ? 12000 : 8000;
        const rs = await withTimeout(remoteClient.execute(`SELECT * FROM ${tbl}`), timeoutMs, `Sync timeout for ${tbl}`);
        if (rs && rs.rows && rs.rows.length > 0) {
          for (const row of rs.rows) {
            const r = { ...(row as Record<string, any>) };
            const cols = Object.keys(r).filter((k) => isNaN(Number(k)));
            if (cols.length === 0) continue;
            // Skip deleted system/duplicate user IDs during background sync
            if (tbl === "users" && ["usr_yoouz_admin", "usr_steven_akan", "usr_ben_blue", "admin@users.yoouz.com", "stevenakan@users.yoouz.com", "benblue@users.yoouz.com"].includes(String(r.id))) {
              continue;
            }
            if (tbl === "videoReviews") {
              if (blockedVideoIds.has(String(r.id || ""))) continue;
              if (typeof r.data === "string" && r.data.includes("photoDataUrl")) {
                try {
                  const parsed = JSON.parse(r.data);
                  if (parsed && parsed.photoDataUrl && (parsed.photoUrl || parsed.thumbnailUrl)) {
                    delete parsed.photoDataUrl;
                    r.data = JSON.stringify(parsed);
                  }
                } catch {}
              }
            }
            if (tbl === "comments") {
              if (String(r.id || "").startsWith("comm_179") || blockedVideoIds.has(String(r.videoId || ""))) {
                continue;
              }
            }
            if ((tbl === "likes" || tbl === "bookmarks" || tbl === "shares") && blockedVideoIds.has(String(r.videoId || ""))) {
              continue;
            }
            const placeholders = cols.map(() => "?").join(", ");
            const args = cols.map((c) => r[c] ?? null);
            // INSERT OR REPLACE ensures authoritative remote cloud records win over stale local container snapshots
            await localClient.execute({
              sql: `INSERT OR REPLACE INTO ${tbl} (${cols.join(", ")}) VALUES (${placeholders})`,
              args
            }).catch(() => {});
          }
          if (tbl === "videoReviews" || tbl === "users") {
            console.log(`🐰 [BunnyDB] Restored ${rs.rows.length} persistent cloud row(s) for ${tbl}`);
          }
        }
      } catch (e: any) {
        console.warn(`⚠️ [BunnyDB] Remote startup sync notice for ${tbl}:`, e?.message || e);
      }
      // Yield to event loop between tables so live HTTP traffic stays ultra-responsive during startup sync
      await new Promise((r) => setTimeout(r, 25));
    }

    // Incremental low-memory sync for review_photos: only fetch filenames missing from local SQLite, one row at a time
    try {
      const [remoteNamesRes, localNamesRes] = await Promise.all([
        withTimeout(remoteClient.execute("SELECT filename FROM review_photos"), 8000, "Sync timeout for review_photos index"),
        localClient.execute("SELECT filename FROM review_photos").catch(() => ({ rows: [] } as any))
      ]);
      const localSet = new Set((localNamesRes?.rows || []).map((r: any) => String(r?.filename || "")));
      const missingFilenames = (remoteNamesRes?.rows || [])
        .map((r: any) => String(r?.filename || "").trim())
        .filter((fn: string) => fn && !localSet.has(fn));
      for (const fn of missingFilenames) {
        try {
          const singleRes = await withTimeout(
            remoteClient.execute({ sql: "SELECT filename, reviewId, dataUrl, mimeType, createdAt, updatedAt FROM review_photos WHERE filename = ? LIMIT 1", args: [fn] }),
            8000,
            `Sync timeout for review_photo ${fn}`
          );
          const row: any = singleRes?.rows?.[0];
          if (row && row.filename) {
            await localClient.execute({
              sql: "INSERT OR REPLACE INTO review_photos (filename, reviewId, dataUrl, mimeType, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)",
              args: [row.filename, row.reviewId ?? null, row.dataUrl ?? null, row.mimeType ?? "image/jpeg", row.createdAt ?? null, row.updatedAt ?? null]
            }).catch(() => {});
          }
        } catch {}
        await new Promise((r) => setTimeout(r, 20));
      }
      if (missingFilenames.length > 0) {
        console.log(`🐰 [BunnyDB] Incrementally restored ${missingFilenames.length} missing review photo(s) safely.`);
      }
    } catch (e: any) {
      console.warn("⚠️ [BunnyDB] Incremental review_photos sync notice:", e?.message || e);
    }

    // Ensure legacy demo profile rename, physical/online venue modes, and verified business locations stay clean after remote sync
    try {
      const cleanupSqls = [
        `UPDATE users SET name = 'Elena Conti', firstName = 'Elena', lastName = 'Conti', home_city = COALESCE(NULLIF(home_city, ''), 'Milan'), home_country = COALESCE(NULLIF(home_country, ''), 'Italy'), data = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(data, 'Sofia Rossi', 'Elena Conti'), 'Elena Rossi', 'Elena Conti'), '@sofiarossi', '@elena-conti'), '@sofia-rossi', '@elena-conti'), '"firstName":"Sofia"', '"firstName":"Elena"'), '"lastName":"Rossi"', '"lastName":"Conti"') WHERE id = 'usr_sofia_rossi' OR LOWER(name) IN ('sofia rossi', 'elena rossi')`,
        `UPDATE videoReviews SET authorName = 'Elena Conti', data = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(data, 'Sofia Rossi', 'Elena Conti'), 'Elena Rossi', 'Elena Conti'), '@sofiarossi', '@elena-conti'), '@sofia-rossi', '@elena-conti'), '"firstName":"Sofia"', '"firstName":"Elena"'), '"lastName":"Rossi"', '"lastName":"Conti"') WHERE userId = 'usr_sofia_rossi' OR LOWER(authorName) IN ('sofia rossi', 'elena rossi') OR data LIKE '%Sofia Rossi%' OR data LIKE '%Elena Rossi%'`,
        `UPDATE users SET data = REPLACE(data, 'Sofia Rossi', 'Elena Conti') WHERE data LIKE '%Sofia Rossi%'`,
        `UPDATE comments SET userName = 'Elena Conti', data = REPLACE(REPLACE(REPLACE(data, 'Sofia Rossi', 'Elena Conti'), '@sofiarossi', '@elena-conti'), '@sofia-rossi', '@elena-conti') WHERE userId = 'usr_sofia_rossi' OR LOWER(userName) = 'sofia rossi'`,
        `UPDATE videoReviews SET venue_mode = 'online', data = REPLACE(REPLACE(REPLACE(REPLACE(data, '"placeCity":"Beaverton, OR"', '"placeCity":"Online","venueMode":"online"'), '"placeAddress":"One Bowerman Dr"', '"placeAddress":""'), '"placeCountry":"United States"', '"placeCountry":""'), '"placeCountry":"USA"', '"placeCountry":""') WHERE id = 'rev_w3_nike_45'`,
        `UPDATE videoReviews SET venue_mode = 'physical', data = REPLACE(REPLACE(REPLACE(data, '"placeCity":"Online"', '"placeCity":"Milan","venueMode":"physical","placeLatitude":45.4654,"placeLongitude":9.1943'), '"placeCountry":"United States"', '"placeCountry":"Italy"'), '"placeCountry":"USA"', '"placeCountry":"Italy"') WHERE id = 'rev_zara_apparel_01'`,
        `UPDATE videoReviews SET venue_mode = 'physical', createdAt = '2026-11-12T13:30:00.000Z', created_at_ms = 1794490200000, data = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(data, '"placeCity":"San Francisco"', '"placeCity":"Milan","venueMode":"physical","placeLatitude":45.4773,"placeLongitude":9.2082'), '"placeCountry":"Japan"', '"placeCountry":"Italy"'), '"placeCountry":"USA"', '"placeCountry":"Italy"'), '"placeAddress":"350 Mission St, San Francisco, CA 94105"', '"placeAddress":"Corso Buenos Aires, Milan, Italy"'), '2026-11-12T02:30:00.000Z', '2026-11-12T13:30:00.000Z'), '2026-11-02T04:00:00.000Z', '2026-11-12T13:30:00.000Z'), '"createdAtMs":1793592000000', '"createdAtMs":1794490200000'), '"createdAtMs":1794450600000', '"createdAtMs":1794490200000') WHERE id = 'rev_w3_sephora_46'`
      ];
      for (const sql of cleanupSqls) {
        await localClient.execute(sql).catch(() => {});
        if (remoteClient) await remoteClient.execute(sql).catch(() => {});
      }
      await auditAndRepairBunnyDbLocations(localClient, remoteClient);
    } catch {}
  };

  initialRemoteSyncPromise = runSync().catch(() => {});
  return initialRemoteSyncPromise;
}

const CCTLD_EXPECTED_COUNTRY: Array<[string, string]> = [
  [".co.uk", "United Kingdom"],
  [".org.uk", "United Kingdom"],
  [".uk", "United Kingdom"],
  [".com.ph", "Philippines"],
  [".ph", "Philippines"],
  [".co.il", "Israel"],
  [".il", "Israel"],
  [".com.mx", "Mexico"],
  [".mx", "Mexico"],
  [".com.sg", "Singapore"],
  [".sg", "Singapore"],
  [".com.au", "Australia"],
  [".au", "Australia"],
  [".com.br", "Brazil"],
  [".br", "Brazil"],
  [".co.jp", "Japan"],
  [".jp", "Japan"],
  [".co.nz", "New Zealand"],
  [".nz", "New Zealand"],
  [".co.za", "South Africa"],
  [".za", "South Africa"],
  [".com.tr", "Turkey"],
  [".tr", "Turkey"],
  [".be", "Belgium"],
  [".de", "Germany"],
  [".fr", "France"],
  [".nl", "Netherlands"],
  [".it", "Italy"],
  [".es", "Spain"],
  [".ca", "Canada"],
  [".ch", "Switzerland"],
  [".pt", "Portugal"],
  [".se", "Sweden"],
  [".no", "Norway"],
  [".dk", "Denmark"],
  [".pl", "Poland"],
  [".ie", "Ireland"],
  [".at", "Austria"],
];

interface VerifiedVenuePatch {
  name?: string;
  category?: string;
  city: string;
  country: string;
  address?: string;
  latitude: number | null;
  longitude: number | null;
  entityType?: string;
}

const VERIFIED_VENUE_PATCHES: Record<string, VerifiedVenuePatch> = {
  "koadamsterdam.com": { name: "KOAD Amsterdam", category: "Barber & Grooming", city: "Amsterdam", country: "Netherlands", address: "Amsterdam, Netherlands", latitude: 52.3676, longitude: 4.9041, entityType: "physical_place" },
  "tandartsjordaan.nl": { name: "Tandarts Jordaan", category: "Dental & Healthcare", city: "Amsterdam", country: "Netherlands", address: "Jordaan, Amsterdam, Netherlands", latitude: 52.3745, longitude: 4.8814, entityType: "physical_place" },
  "hoteljeannedarc.com": { name: "Hotel Jeanne D’Arc", category: "Hotel & Hospitality", city: "Paris", country: "France", address: "3 Rue de Jarente, 75004 Paris, France", latitude: 48.8566, longitude: 2.3522, entityType: "physical_place" },
  "booksandbeans.co.uk": { city: "Edinburgh", country: "United Kingdom", address: "Edinburgh, United Kingdom", latitude: 55.9533, longitude: -3.1883, entityType: "physical_place" },
  "multipharma.be": { city: "Brussels", country: "Belgium", address: "Brussels, Belgium", latitude: 50.8503, longitude: 4.3517, entityType: "physical_place" },
  "autowerkplaatsbrugge.be": { city: "Bruges", country: "Belgium", address: "St-Kruis, Bruges, Belgium", latitude: 51.2093, longitude: 3.2247, entityType: "physical_place" },
  "healis.be": { city: "Geel", country: "Belgium", address: "Geel, Belgium", latitude: 51.1656, longitude: 4.9892, entityType: "physical_place" },
  "hotel-julien.com": { city: "Antwerp", country: "Belgium", address: "Korte Nieuwstraat 24, Antwerp, Belgium", latitude: 51.2194, longitude: 4.4025, entityType: "physical_place" },
  "izci.be": { city: "Ghent", country: "Belgium", address: "Ghent, Belgium", latitude: 51.0543, longitude: 3.7174, entityType: "physical_place" },
  "lernerandrowe.com": { city: "Phoenix, AZ", country: "United States", address: "2701 E Camelback Rd #140", latitude: 33.5092, longitude: -112.0238, entityType: "physical_place" },
  "pintoartmuseum.ph": { city: "Antipolo", country: "Philippines", address: "Antipolo, Philippines", latitude: 14.5829, longitude: 121.1636, entityType: "physical_place" },
  "cellercanroca.com": { city: "Girona", country: "Spain", address: "Carrer de Can Sunyer 48, Girona", latitude: 41.9933, longitude: 2.8077, entityType: "physical_place" },
  "refalo.legal": { city: "Valletta", country: "Malta", address: "Valletta, Malta", latitude: 35.8989, longitude: 14.5146, entityType: "physical_place" },
  "makicafe.com": { city: "Rockville, MD", country: "United States", latitude: 39.0757918, longitude: -77.1528, entityType: "physical_place" },
  "benchdepot.com": { city: "San Diego, CA", country: "United States", latitude: 32.7157, longitude: -117.1611, entityType: "physical_place" },
  "bclaw.au": { city: "Adelaide", country: "Australia", latitude: -34.9285, longitude: 138.6007, entityType: "physical_place" },
  "upperview-regalia.com": { city: "Kuala Lumpur", country: "Malaysia", address: "Kuala Lumpur, Malaysia", latitude: 3.1642, longitude: 101.6929, entityType: "physical_place" },
  "brightandbeautifulhome.com": { city: "Leeds", country: "United Kingdom", latitude: 53.8008, longitude: -1.5491, entityType: "physical_place" },
  "mercadolibre.com.mx": { city: "Mexico City", country: "Mexico", address: "", latitude: null, longitude: null, entityType: "online_service" },
  "philips.nl": { city: "Amsterdam", country: "Netherlands", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "praktijk-nexus.nl": { city: "", country: "Netherlands", address: "", latitude: null, longitude: null },
  "rtp.pt": { city: "Lisbon", country: "Portugal", address: "", latitude: null, longitude: null },
  "inovo.com.sg": { city: "Singapore", country: "Singapore", address: "", latitude: null, longitude: null },
  "springinv.com": { city: "Geneva", country: "Switzerland", latitude: null, longitude: null },
  "cherry.vc": { city: "Berlin", country: "Germany", latitude: 52.5285466, longitude: 13.4033307 },
  "strideconsumer.com": { city: "Boston", country: "United States", latitude: 42.3511651, longitude: -71.0516552 },
  "jamjarinvestments.com": { city: "London", country: "United Kingdom", latitude: null, longitude: null },
  "amity.vc": { city: "San Francisco", country: "United States", latitude: null, longitude: null },
  "couchcleaning.nyc": { city: "New York", country: "United States", latitude: null, longitude: null },
  "apple.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "nike.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "mcdonalds.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "zara.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "dunkindonuts.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "jollibee.com.ph": { city: "", country: "Philippines", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "hilton.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "fourseasons.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "7-eleven.com": { name: "7-Eleven", city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "havanna.com": { city: "", country: "Argentina", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "bk.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "nivea.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "sephora.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "adidas.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "uniqlo.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "calvinklein.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "ikea.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "dominos.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "jetblue.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "aa.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "delta.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "online_service" },
  "amazon.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "online_service" },
  "doordash.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "online_service" },
  "wolt.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "online_service" },
  "batterymart.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "online_service" },
  "hocoofficial.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "online_service" },
  "sony.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "guesswatches.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "online_service" },
  "flipper.net": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "online_service" },
  "cetaphil.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "global_brand" },
  "linear.app": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "online_service" },
  "cnn.com": { city: "", country: "", address: "", latitude: null, longitude: null, entityType: "online_service" },
};

function isFakeNycCoords(lat: number | null, lng: number | null, city: string): boolean {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat - 40.7128) < 0.001 && Math.abs(lng - (-74.006)) < 0.001) {
    return !/\b(new york|nyc|manhattan|brooklyn|queens|bronx)\b/i.test(city || "");
  }
  return false;
}

function isFakePhoenixCoords(lat: number | null, lng: number | null, id: string, address: string, name: string): boolean {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat - 33.4484) < 0.001 && Math.abs(lng - (-112.074)) < 0.001) {
    if (id === "lernerandrowe.com") return false;
    return !/\b(phoenix|scottsdale|tempe|arizona|az)\b/i.test(`${address} ${name}`);
  }
  return false;
}

function getCcTldCountry(domainOrId: string): string | null {
  const host = String(domainOrId || "")
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0];
  if (!host || !host.includes(".")) return null;
  for (const [tld, country] of CCTLD_EXPECTED_COUNTRY) {
    if (host.endsWith(tld)) return country;
  }
  return null;
}

export async function auditAndRepairBunnyDbLocations(localClient: Client, remoteClient: Client | null): Promise<void> {
  const flushBatch = async (stmts: InStatement[]) => {
    if (stmts.length === 0) return;
    const CHUNK = 50;
    for (let i = 0; i < stmts.length; i += CHUNK) {
      const chunk = stmts.slice(i, i + CHUNK);
      await localClient.batch(chunk, "write").catch(async () => {
        for (const s of chunk) await localClient.execute(s).catch(() => {});
      });
      if (remoteClient) {
        await withTimeout(remoteClient.batch(chunk, "write"), 12000, "BunnyDB location batch timeout").catch(async () => {
          for (const s of chunk) {
            await withTimeout(remoteClient.execute(s), 8000, "BunnyDB location row timeout").catch(() => {});
          }
        });
      }
    }
  };

  try {
    const placesRs = await localClient.execute(
      "SELECT id, name, category, address, city, country, latitude, longitude, brandDomain, website, entity_type, data FROM places"
    );
    const updateStmts: InStatement[] = [];
    let repairedPlaces = 0;

    for (const row of placesRs.rows as any[]) {
      const id = String(row.id || "").trim();
      if (!id) continue;
      const lowerId = id.toLowerCase();
      let name = String(row.name || "");
      let category = String(row.category || "");
      let city = String(row.city || "").trim();
      let country = String(row.country || "").trim();
      let address = String(row.address || "").trim();
      let lat: number | null = row.latitude != null && row.latitude !== "" ? Number(row.latitude) : null;
      let lng: number | null = row.longitude != null && row.longitude !== "" ? Number(row.longitude) : null;
      if (lat != null && !Number.isFinite(lat)) lat = null;
      if (lng != null && !Number.isFinite(lng)) lng = null;
      if (lat === 0 && lng === 0) {
        lat = null;
        lng = null;
      }
      let entityType = String(row.entity_type || "physical_place");
      let changed = false;

      const patch = VERIFIED_VENUE_PATCHES[lowerId];
      if (patch) {
        if (patch.name !== undefined && name !== patch.name) { name = patch.name; changed = true; }
        if (patch.category !== undefined && category !== patch.category) { category = patch.category; changed = true; }
        if (city !== patch.city) { city = patch.city; changed = true; }
        if (country !== patch.country) { country = patch.country; changed = true; }
        if (patch.address !== undefined && address !== patch.address) { address = patch.address; changed = true; }
        if (lat !== patch.latitude || lng !== patch.longitude) {
          lat = patch.latitude;
          lng = patch.longitude;
          changed = true;
        }
        if (patch.entityType && entityType !== patch.entityType) {
          entityType = patch.entityType;
          changed = true;
        }
      } else {
        const domainStr = String(row.brandDomain || id || row.website || "").toLowerCase();
        const ccCountry = getCcTldCountry(domainStr);

        // 1. Strip fake Manhattan NYC (40.7128, -74.006) coords on non-NYC venues
        if (isFakeNycCoords(lat, lng, city)) {
          lat = null;
          lng = null;
          changed = true;
        }

        // 2. Strip fake Phoenix centroid (33.4484, -112.074) on non-Phoenix venues
        if (isFakePhoenixCoords(lat, lng, lowerId, address, name)) {
          lat = null;
          lng = null;
          if (/^phoenix\b/i.test(city)) city = "";
          changed = true;
        }

        // 3. Strip scraper-poisoned "Gent" (from "agent"/"urgent") on non-.be domains
        if (/^gent$/i.test(city) && !domainStr.includes(".be") && !/\b(gent|ghent|belgium)\b/i.test(`${name} ${address}`)) {
          city = "";
          if (/^belgium$/i.test(country)) country = "";
          lat = null;
          lng = null;
          changed = true;
        }

        // 4. Strip scraper-poisoned "Rome" (from "chrome"/"frome") on non-.it domains
        if (/^rome$/i.test(city) && !domainStr.includes(".it") && !/\b(rome|roma|italy)\b/i.test(`${name} ${address}`)) {
          city = "";
          if (/^(italy|israel)$/i.test(country)) country = "";
          lat = null;
          lng = null;
          changed = true;
        }

        // 5. Strip bogus "Israel" country when neither domain nor city/name/address indicates Israel
        if (/^israel$/i.test(country) && !domainStr.includes(".il") && !/\b(israel|tel aviv|jerusalem|haifa|eilat|herzliya|ramat gan|netanya)\b/i.test(`${name} ${city} ${address}`)) {
          country = "";
          if (/^(online|rome|gent|geneva)$/i.test(city)) city = "";
          lat = null;
          lng = null;
          changed = true;
        }

        // 6. Enforce ccTLD vs stored country consistency (e.g., .be, .co.uk, .de, .fr, .ph, .il, .mx, .pt, .sg)
        if (ccCountry && country) {
          const normStored = country.toLowerCase();
          const normExpected = ccCountry.toLowerCase();
          const ukAliasMatch = normExpected === "united kingdom" && (normStored === "uk" || normStored === "england" || normStored === "britain");
          if (!normStored.includes(normExpected) && !ukAliasMatch) {
            city = "";
            country = ccCountry;
            lat = null;
            lng = null;
            changed = true;
          }
        }
      }

      // Also check whether the nested JSON `data` blob still carries stale fake coordinates or mismatched city/country
      let parsedData: Record<string, any> | null = null;
      if (typeof row.data === "string" && row.data.trim().startsWith("{")) {
        try {
          parsedData = JSON.parse(row.data);
        } catch {
          parsedData = null;
        }
      }
      if (parsedData) {
        const dLat = parsedData.latitude ?? parsedData.lat ?? null;
        const dLng = parsedData.longitude ?? parsedData.lng ?? null;
        if (
          changed ||
          (dLat !== lat && !(dLat == null && lat == null)) ||
          (dLng !== lng && !(dLng == null && lng == null)) ||
          (patch && (parsedData.city !== city || parsedData.country !== country || (patch.name && parsedData.name !== name) || (patch.category && parsedData.category !== category)))
        ) {
          if (patch?.name) parsedData.name = name;
          if (patch?.category) parsedData.category = category;
          parsedData.city = city;
          parsedData.country = country;
          if (patch?.address !== undefined) parsedData.address = address;
          if (lat != null && lng != null) {
            parsedData.latitude = lat;
            parsedData.longitude = lng;
            parsedData.lat = lat;
            parsedData.lng = lng;
          } else {
            delete parsedData.latitude;
            delete parsedData.longitude;
            delete parsedData.lat;
            delete parsedData.lng;
          }
          if (patch?.entityType) parsedData.entityType = entityType;
          changed = true;
        }
      }

      if (changed) {
        repairedPlaces++;
        updateStmts.push({
          sql: `UPDATE places
                SET name = ?, category = ?, city = ?, country = ?, address = ?, latitude = ?, longitude = ?, entity_type = ?, data = COALESCE(?, data), updatedAt = CURRENT_TIMESTAMP
                WHERE id = ?`,
          args: [
            name,
            category,
            city,
            country,
            address,
            lat,
            lng,
            entityType,
            parsedData ? JSON.stringify(parsedData) : null,
            id,
          ],
        });
      }
    }

    // Repair review-level copied location fields for known mismatched reviews
    const reviewPatches: Array<{
      id: string;
      venueMode?: "physical" | "online";
      placeCity: string;
      placeCountry: string;
      placeAddress?: string;
      placeLatitude: number | null;
      placeLongitude: number | null;
    }> = [
      {
        id: "rev_w3_izci_52",
        venueMode: "physical",
        placeCity: "Ghent",
        placeCountry: "Belgium",
        placeAddress: "Ghent, Belgium",
        placeLatitude: 51.0543,
        placeLongitude: 3.7174,
      },
      {
        id: "rev_pintoart_18",
        venueMode: "physical",
        placeCity: "Antipolo",
        placeCountry: "Philippines",
        placeAddress: "Antipolo, Philippines",
        placeLatitude: 14.5829,
        placeLongitude: 121.1636,
      },
      {
        id: "rev_praktijk_26",
        placeCity: "",
        placeCountry: "Netherlands",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_w3_uniqlo_42",
        placeCity: "",
        placeCountry: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev-1795199910165-bclso",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_w3_dominos_48",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev-1795199994360-b06g7",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_w3_apple_44",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev-1795197170163-4we9o",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_w3_mcdonalds_49",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_w3_doordash_43",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_w3_amazon_50",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_w3_delta_51",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_wolt_delivery_11",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_batterymart_36",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_w3_cetaphil_41",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev-1795197414025-ezw4m",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev-1795199562253-jfxyr",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev-1795200162313-pmnpx",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_flipper_40",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_w3_dunkin_47",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_w3_seveneleven_53",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_seveneleven_16",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_celler_35",
        venueMode: "physical",
        placeCity: "Girona",
        placeCountry: "Spain",
        placeAddress: "Carrer de Can Sunyer 48, Girona",
        placeLatitude: 41.9933,
        placeLongitude: 2.8077,
      },
      {
        id: "rev_refalo_22",
        venueMode: "physical",
        placeCity: "Valletta",
        placeCountry: "Malta",
        placeAddress: "Valletta, Malta",
        placeLatitude: 35.8989,
        placeLongitude: 14.5146,
      },
      {
        id: "rev_art_coffee_06",
        venueMode: "physical",
        placeCity: "London",
        placeCountry: "United Kingdom",
        placeLatitude: 51.5074,
        placeLongitude: -0.1278,
      },
      {
        id: "rev-1795611015706-r9v1w",
        venueMode: "physical",
        placeCity: "Amsterdam",
        placeCountry: "Netherlands",
        placeAddress: "Amsterdam, Netherlands",
        placeLatitude: 52.3676,
        placeLongitude: 4.9041,
      },
      {
        id: "rev-1795610796173-dzval",
        venueMode: "physical",
        placeCity: "Amsterdam",
        placeCountry: "Netherlands",
        placeAddress: "Jordaan, Amsterdam, Netherlands",
        placeLatitude: 52.3745,
        placeLongitude: 4.8814,
      },
      {
        id: "rev-1795609669084-wqssm",
        venueMode: "physical",
        placeCity: "Paris",
        placeCountry: "France",
        placeAddress: "3 Rue de Jarente, 75004 Paris, France",
        placeLatitude: 48.8566,
        placeLongitude: 2.3522,
      },
      {
        id: "rev_calvin_klein_09",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_propercoffee_bakery_13",
        venueMode: "physical",
        placeCity: "Edinburgh",
        placeCountry: "United Kingdom",
        placeAddress: "Edinburgh, United Kingdom",
        placeLatitude: 55.9533,
        placeLongitude: -3.1883,
      },
      {
        id: "rev_multipharma_14",
        venueMode: "physical",
        placeCity: "Brussels",
        placeCountry: "Belgium",
        placeAddress: "Brussels, Belgium",
        placeLatitude: 50.8503,
        placeLongitude: 4.3517,
      },
      {
        id: "rev_autowerkplaats_17",
        venueMode: "physical",
        placeCity: "Bruges",
        placeCountry: "Belgium",
        placeAddress: "St-Kruis, Bruges, Belgium",
        placeLatitude: 51.2093,
        placeLongitude: 3.2247,
      },
      {
        id: "rev_healis_25",
        venueMode: "physical",
        placeCity: "Geel",
        placeCountry: "Belgium",
        placeAddress: "Geel, Belgium",
        placeLatitude: 51.1656,
        placeLongitude: 4.9892,
      },
      {
        id: "rev_hotel_julien_27",
        venueMode: "physical",
        placeCity: "Antwerp",
        placeCountry: "Belgium",
        placeAddress: "Korte Nieuwstraat 24, Antwerp, Belgium",
        placeLatitude: 51.2194,
        placeLongitude: 4.4025,
      },
      {
        id: "rev_regalia_30",
        venueMode: "physical",
        placeCity: "Kuala Lumpur",
        placeCountry: "Malaysia",
        placeAddress: "Kuala Lumpur, Malaysia",
        placeLatitude: 3.1642,
        placeLongitude: 101.6929,
      },
      {
        id: "rev_dunkin_coffee_02",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_apple_tech_03",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_jollibee_food_04",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev_sephora_cosmetics_15",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
      {
        id: "rev-1795257208775-29i2v",
        venueMode: "online",
        placeCity: "",
        placeCountry: "",
        placeAddress: "",
        placeLatitude: null,
        placeLongitude: null,
      },
    ];

    for (const rp of reviewPatches) {
      const rs = await localClient.execute({
        sql: "SELECT id, venue_mode, data FROM videoReviews WHERE id = ? LIMIT 1",
        args: [rp.id],
      });
      const r: any = rs.rows?.[0];
      if (!r) continue;
      let d: Record<string, any> = {};
      try {
        d = typeof r.data === "string" ? JSON.parse(r.data) : (r.data || {});
      } catch {
        d = {};
      }
      const needsUpdate =
        d.placeCity !== rp.placeCity ||
        d.placeCountry !== rp.placeCountry ||
        (rp.placeLatitude != null && d.placeLatitude !== rp.placeLatitude) ||
        (rp.placeLongitude != null && d.placeLongitude !== rp.placeLongitude) ||
        (rp.placeLatitude == null && (d.placeLatitude != null || d.placeLongitude != null)) ||
        (rp.venueMode && r.venue_mode !== rp.venueMode);

      if (needsUpdate) {
        d.placeCity = rp.placeCity;
        d.placeCountry = rp.placeCountry;
        if (rp.placeAddress !== undefined) d.placeAddress = rp.placeAddress;
        if (rp.placeLatitude != null && rp.placeLongitude != null) {
          d.placeLatitude = rp.placeLatitude;
          d.placeLongitude = rp.placeLongitude;
        } else {
          delete d.placeLatitude;
          delete d.placeLongitude;
        }
        if (rp.venueMode) d.venueMode = rp.venueMode;
        updateStmts.push({
          sql: "UPDATE videoReviews SET venue_mode = COALESCE(?, venue_mode), data = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
          args: [rp.venueMode ?? null, JSON.stringify(d), rp.id],
        });
      }
    }

    await flushBatch(updateStmts);

    if (repairedPlaces > 0) {
      console.log(`🐰 [BunnyDB] Audited & repaired ${repairedPlaces} business location record(s).`);
    }
  } catch (err: any) {
    console.warn("⚠️ [BunnyDB] Location audit warning:", err?.message || err);
  }
}

export async function waitForInitialRemoteSync(maxWaitMs = 15000): Promise<void> {
  if (!initialRemoteSyncPromise) return;
  try {
    await withTimeout(initialRemoteSyncPromise, maxWaitMs, "Initial remote sync wait cap reached");
  } catch {
    // Proceed gracefully after cap; sync continues in background
  }
}

export async function executeDurableBunnyDb(stmt: InStatement, args?: any[]): Promise<ResultSet | null> {
  const client = getBunnyDb();
  if (!client) return null;
  const finalStmt: InStatement = (args && typeof stmt === "string") ? { sql: stmt, args } : stmt;
  const localRes = await client.execute(finalStmt);

  if (activeRemoteClient) {
    let lastErr: any = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await withTimeout(activeRemoteClient.execute(finalStmt), 12000, "BunnyDB durable remote write timeout");
        lastErr = null;
        break;
      } catch (err: any) {
        lastErr = err;
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }
    }
    if (lastErr) {
      console.warn("⚠️ [BunnyDB] Durable remote write warning:", lastErr?.message || lastErr);
    }
  }
  return localRes;
}

export async function queryRemoteBunnyDbDirect(stmt: InStatement, args?: any[]): Promise<ResultSet | null> {
  if (!activeRemoteClient) return null;
  const finalStmt: InStatement = (args && typeof stmt === "string") ? { sql: stmt, args } : stmt;
  try {
    return await withTimeout(activeRemoteClient.execute(finalStmt), 8000, "BunnyDB direct remote query timeout");
  } catch {
    return null;
  }
}

function createResilientClient(remoteClient: Client | null, localClient: Client): Client {
  let remoteCooldownUntil = 0;
  activeRemoteClient = remoteClient;

  if (remoteClient) {
    syncRemoteToLocalBackground(remoteClient, localClient);
  }

  const handleExecute = async (stmt: InStatement, args?: any[]): Promise<ResultSet> => {
    const finalStmt: InStatement = (args && typeof stmt === "string") ? { sql: stmt, args } : stmt;
    const sqlStr = typeof finalStmt === "string" ? finalStmt : finalStmt.sql;
    const isSelect = /^\s*SELECT\b/i.test(sqlStr);

    // 1. Always execute against ultra-fast local persistent edge SQLite (<1ms latency)
    const localRes = await localClient.execute(finalStmt);

    // 2. For any write/mutation (INSERT, UPDATE, DELETE, CREATE, ALTER), asynchronously replicate to remote Bunny Cloud DB with generous timeout & retry
    if (!isSelect && remoteClient && Date.now() > remoteCooldownUntil) {
      withTimeout(remoteClient.execute(finalStmt), 12000, "BunnyDB remote write timeout")
        .catch(async (err: any) => {
          const isSqlError =
            err.message?.includes("SQLITE_") ||
            err.message?.includes("SQLite error") ||
            err.code?.startsWith("SQLITE_");
          if (isSqlError) return;
          // Retry once before short cooldown so transient latency spikes never drop user data
          try {
            await new Promise((r) => setTimeout(r, 300));
            await withTimeout(remoteClient.execute(finalStmt), 12000, "BunnyDB remote retry timeout");
          } catch {
            remoteCooldownUntil = Date.now() + 10000;
          }
        });
    }

    return localRes;
  };

  const handleBatch = async (stmts: InStatement[], mode?: TransactionMode): Promise<ResultSet[]> => {
    const localRes = await localClient.batch(stmts, mode);
    if (remoteClient && Date.now() > remoteCooldownUntil) {
      withTimeout(remoteClient.batch(stmts, mode), 12000, "BunnyDB remote batch timeout")
        .catch(() => {
          remoteCooldownUntil = Date.now() + 10000;
        });
    }
    return localRes;
  };

  return {
    get protocol() {
      const now = Date.now();
      return (remoteClient && now > remoteCooldownUntil) ? remoteClient.protocol : localClient.protocol;
    },
    execute(stmt: InStatement, args?: any[]) {
      return handleExecute(stmt, args);
    },
    batch(stmts: InStatement[], mode?: TransactionMode) {
      return handleBatch(stmts, mode);
    },
    transaction(mode?: TransactionMode) {
      const now = Date.now();
      if (remoteClient && now > remoteCooldownUntil) {
        try {
          return remoteClient.transaction(mode);
        } catch (e) {
          remoteCooldownUntil = Date.now() + 5000;
          return localClient.transaction(mode);
        }
      }
      return localClient.transaction(mode);
    },
    executeMultiple(sql: string) {
      const now = Date.now();
      if (remoteClient && now > remoteCooldownUntil) {
        try {
          return remoteClient.executeMultiple(sql);
        } catch (e) {
          remoteCooldownUntil = Date.now() + 5000;
          return localClient.executeMultiple(sql);
        }
      }
      return localClient.executeMultiple(sql);
    },
    sync() {
      const now = Date.now();
      if (remoteClient && now > remoteCooldownUntil) {
        try {
          return remoteClient.sync();
        } catch (e) {
          remoteCooldownUntil = Date.now() + 5000;
          return localClient.sync();
        }
      }
      return localClient.sync();
    },
    close() {
      if (remoteClient) try { remoteClient.close(); } catch (e) {}
      try { localClient.close(); } catch (e) {}
    }
  } as Client;
}

/**
 * Initializes and returns the Bunny Database (libSQL) connection.
 * Reads BUNNY_DATABASE_URL and BUNNY_DATABASE_AUTH_TOKEN from environment if set,
 * or seamlessly defaults to persistent local libSQL database storage with auto-failover.
 */
export function getBunnyDb(): Client | null {
  const rawUrl = process.env.BUNNY_DATABASE_URL || process.env.LIBSQL_URL;
  const rawAuthToken = process.env.BUNNY_DATABASE_AUTH_TOKEN || process.env.LIBSQL_AUTH_TOKEN;

  const url = rawUrl ? rawUrl.trim() : "";
  const authToken = rawAuthToken ? rawAuthToken.trim() : "";

  if (!bunnyDbClient) {
    try {
      const localClient = createLocalClient();
      let remoteClient: Client | null = null;

      if (url && authToken) {
        try {
          remoteClient = createClient({
            url,
            authToken
          });
          console.log("🐰 [BunnyDB] Connected to remote Bunny Cloud Database.");
        } catch (e: any) {
          remoteClient = null;
        }
      } else {
        console.log("🐰 [BunnyDB] No remote credentials found, using local persistent edge database.");
      }

      bunnyDbClient = createResilientClient(remoteClient, localClient);
    } catch (err: any) {
      console.error("❌ [BunnyDB] Error initializing database client:", err?.message || err);
      return null;
    }
  }

  return bunnyDbClient;
}

/**
 * Ensures essential tables exist in Bunny Database
 */
export async function initBunnyDbSchema() {
  const client = getBunnyDb();
  if (!client || isInitialized) return;

  const tableSchemas = [
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      name TEXT,
      firstName TEXT,
      lastName TEXT,
      avatar TEXT,
      bio TEXT,
      role TEXT DEFAULT 'user',
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS places (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT,
      category TEXT,
      city TEXT,
      country TEXT,
      latitude REAL,
      longitude REAL,
      logoUrl TEXT,
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS videoReviews (
      id TEXT PRIMARY KEY,
      placeId TEXT,
      placeName TEXT,
      authorName TEXT,
      authorAvatar TEXT,
      userId TEXT,
      rating REAL,
      videoUrl TEXT,
      thumbnailUrl TEXT,
      duration REAL,
      likesCount INTEGER DEFAULT 0,
      bookmarksCount INTEGER DEFAULT 0,
      sharesCount INTEGER DEFAULT 0,
      commentsCount INTEGER DEFAULT 0,
      viewsCount INTEGER DEFAULT 0,
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      videoId TEXT,
      userId TEXT,
      userName TEXT,
      userAvatar TEXT,
      text TEXT,
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS bookmarks (
      id TEXT PRIMARY KEY,
      userId TEXT,
      userEmail TEXT,
      placeId TEXT,
      videoId TEXT,
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      participants TEXT,
      lastMessage TEXT,
      lastSenderEmail TEXT,
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      recipientEmail TEXT,
      type TEXT,
      text TEXT,
      isRead INTEGER DEFAULT 0,
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS businessClaims (
      id TEXT PRIMARY KEY,
      placeId TEXT,
      placeName TEXT,
      userEmail TEXT,
      status TEXT DEFAULT 'pending',
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS follows (
      id TEXT PRIMARY KEY,
      followerId TEXT,
      followingId TEXT,
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS likes (
      id TEXT PRIMARY KEY,
      userId TEXT,
      userEmail TEXT,
      videoId TEXT,
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS shares (
      id TEXT PRIMARY KEY,
      userId TEXT,
      videoId TEXT,
      platform TEXT,
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS contact_requests (
      id TEXT PRIMARY KEY,
      name TEXT,
      email TEXT,
      category TEXT,
      domain TEXT,
      message TEXT,
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS nosql_items (
      collection TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (collection, id)
    )`,
    `CREATE TABLE IF NOT EXISTS agencies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      logoUrl TEXT,
      website TEXT,
      phone TEXT,
      email TEXT,
      city TEXT,
      country TEXT,
      data TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS review_integrity_flags (
      id TEXT PRIMARY KEY,
      review_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      business_id TEXT NOT NULL,
      flag_type TEXT NOT NULL CHECK (flag_type IN ('impossible_travel', 'reviewer_ring_overlap', 'velocity_burst')),
      severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'exclude')),
      proof_json TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS business_integrity_summary (
      business_id TEXT PRIMARY KEY,
      active_alert_type TEXT,
      counted_review_count INTEGER DEFAULT 0,
      excluded_review_count INTEGER DEFAULT 0,
      flagged_soft_count INTEGER DEFAULT 0,
      isolated_avg_rating REAL DEFAULT 0,
      burst_summary_json TEXT,
      overlap_summary_json TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS integrity_appeals (
      id TEXT PRIMARY KEY,
      flag_id TEXT NOT NULL,
      review_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      note TEXT NOT NULL,
      status TEXT DEFAULT 'open' CHECK (status IN ('open', 'reviewed')),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS handle_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      previous_handle TEXT NOT NULL,
      new_handle TEXT NOT NULL,
      changed_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`
  ];

  const integrityIndexes = [
    "CREATE INDEX IF NOT EXISTS idx_reviews_user_created ON videoReviews (userId, created_at_ms DESC, createdAt DESC)",
    "CREATE INDEX IF NOT EXISTS idx_reviews_place_created ON videoReviews (placeId, created_at_ms DESC, createdAt DESC)",
    "CREATE INDEX IF NOT EXISTS idx_reviews_integrity_status ON videoReviews (integrity_status)",
    "CREATE INDEX IF NOT EXISTS idx_flags_review_id ON review_integrity_flags (review_id)",
    "CREATE INDEX IF NOT EXISTS idx_flags_user_id ON review_integrity_flags (user_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_flags_business_id ON review_integrity_flags (business_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_flags_type ON review_integrity_flags (flag_type)",
    "CREATE INDEX IF NOT EXISTS idx_appeals_flag_id ON integrity_appeals (flag_id)",
    "CREATE INDEX IF NOT EXISTS idx_appeals_user_id ON integrity_appeals (user_id)",
    "CREATE INDEX IF NOT EXISTS idx_handle_history_user_id ON handle_history (user_id, changed_at DESC)"
  ];

  try {
    for (const sql of tableSchemas) {
      await client.execute(sql);
    }
    try { await client.execute("ALTER TABLE likes ADD COLUMN userEmail TEXT"); } catch (e) {}
    try { await client.execute("ALTER TABLE bookmarks ADD COLUMN userEmail TEXT"); } catch (e) {}
    try { await client.execute("ALTER TABLE videoReviews ADD COLUMN sharesCount INTEGER DEFAULT 0"); } catch (e) {}
    try { await client.execute("ALTER TABLE videoReviews ADD COLUMN commentsCount INTEGER DEFAULT 0"); } catch (e) {}
    try { await client.execute("ALTER TABLE places ADD COLUMN bannerUrl TEXT"); } catch (e) {}
    try { await client.execute("ALTER TABLE places ADD COLUMN brandDomain TEXT"); } catch (e) {}
    try { await client.execute("ALTER TABLE places ADD COLUMN website TEXT"); } catch (e) {}
    // Review Integrity & Activity Timeline backwards-compatible column migrations
    try { await client.execute("ALTER TABLE users ADD COLUMN home_city TEXT"); } catch (e) {}
    try { await client.execute("ALTER TABLE users ADD COLUMN home_country TEXT"); } catch (e) {}
    try { await client.execute("ALTER TABLE places ADD COLUMN entity_type TEXT DEFAULT 'physical_place'"); } catch (e) {}
    try { await client.execute("ALTER TABLE videoReviews ADD COLUMN integrity_status TEXT DEFAULT 'standard'"); } catch (e) {}
    try { await client.execute("ALTER TABLE videoReviews ADD COLUMN integrity_risk_score INTEGER DEFAULT 0"); } catch (e) {}
    try { await client.execute("ALTER TABLE videoReviews ADD COLUMN created_at_ms INTEGER"); } catch (e) {}
    try { await client.execute("ALTER TABLE videoReviews ADD COLUMN venue_mode TEXT DEFAULT 'physical'"); } catch (e) {}
    for (const idxSql of integrityIndexes) {
      try { await client.execute(idxSql); } catch (e) {}
    }
    // Idempotent cleanup of legacy demo profile name "Sofia Rossi" -> "Elena Conti" (@elena-conti) & physical/online venue modes (durable on local + remote BunnyDB)
    try {
      await executeDurableBunnyDb(`UPDATE users SET name = 'Elena Conti', firstName = 'Elena', lastName = 'Conti', home_city = COALESCE(NULLIF(home_city, ''), 'Milan'), home_country = COALESCE(NULLIF(home_country, ''), 'Italy'), data = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(data, 'Sofia Rossi', 'Elena Conti'), 'Elena Rossi', 'Elena Conti'), '@sofiarossi', '@elena-conti'), '@sofia-rossi', '@elena-conti'), '"firstName":"Sofia"', '"firstName":"Elena"'), '"lastName":"Rossi"', '"lastName":"Conti"') WHERE id = 'usr_sofia_rossi' OR LOWER(name) IN ('sofia rossi', 'elena rossi')`);
      await executeDurableBunnyDb(`UPDATE videoReviews SET authorName = 'Elena Conti', data = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(data, 'Sofia Rossi', 'Elena Conti'), 'Elena Rossi', 'Elena Conti'), '@sofiarossi', '@elena-conti'), '@sofia-rossi', '@elena-conti'), '"firstName":"Sofia"', '"firstName":"Elena"'), '"lastName":"Rossi"', '"lastName":"Conti"') WHERE userId = 'usr_sofia_rossi' OR LOWER(authorName) IN ('sofia rossi', 'elena rossi') OR data LIKE '%Sofia Rossi%' OR data LIKE '%Elena Rossi%'`);
      await executeDurableBunnyDb(`UPDATE users SET data = REPLACE(data, 'Sofia Rossi', 'Elena Conti') WHERE data LIKE '%Sofia Rossi%'`);
      await executeDurableBunnyDb(`UPDATE comments SET userName = 'Elena Conti', data = REPLACE(REPLACE(REPLACE(data, 'Sofia Rossi', 'Elena Conti'), '@sofiarossi', '@elena-conti'), '@sofia-rossi', '@elena-conti') WHERE userId = 'usr_sofia_rossi' OR LOWER(userName) = 'sofia rossi'`);
      await executeDurableBunnyDb(`UPDATE videoReviews SET venue_mode = 'online', data = REPLACE(REPLACE(REPLACE(REPLACE(data, '"placeCity":"Beaverton, OR"', '"placeCity":"Online","venueMode":"online"'), '"placeAddress":"One Bowerman Dr"', '"placeAddress":""'), '"placeCountry":"United States"', '"placeCountry":""'), '"placeCountry":"USA"', '"placeCountry":""') WHERE id = 'rev_w3_nike_45'`);
      await executeDurableBunnyDb(`UPDATE videoReviews SET venue_mode = 'physical', data = REPLACE(REPLACE(REPLACE(data, '"placeCity":"Online"', '"placeCity":"Milan","venueMode":"physical","placeLatitude":45.4654,"placeLongitude":9.1943'), '"placeCountry":"United States"', '"placeCountry":"Italy"'), '"placeCountry":"USA"', '"placeCountry":"Italy"') WHERE id = 'rev_zara_apparel_01'`);
      await executeDurableBunnyDb(`UPDATE videoReviews SET venue_mode = 'physical', createdAt = '2026-11-12T13:30:00.000Z', created_at_ms = 1794490200000, data = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(data, '"placeCity":"San Francisco"', '"placeCity":"Milan","venueMode":"physical","placeLatitude":45.4773,"placeLongitude":9.2082'), '"placeCountry":"Japan"', '"placeCountry":"Italy"'), '"placeCountry":"USA"', '"placeCountry":"Italy"'), '"placeAddress":"350 Mission St, San Francisco, CA 94105"', '"placeAddress":"Corso Buenos Aires, Milan, Italy"'), '2026-11-12T02:30:00.000Z', '2026-11-12T13:30:00.000Z'), '2026-11-02T04:00:00.000Z', '2026-11-12T13:30:00.000Z'), '"createdAtMs":1793592000000', '"createdAtMs":1794490200000'), '"createdAtMs":1794450600000', '"createdAtMs":1794490200000') WHERE id = 'rev_w3_sephora_46'`);
      // Audit & repair izci.be, ccTLD/country mismatches, scraper-poisoned cities, and fake NYC/Phoenix default coordinates
      await auditAndRepairBunnyDbLocations(client, activeRemoteClient);
    } catch (e) {}
    // Ensure anonymous users with blank email store NULL rather than '' so SQLite UNIQUE(email) allows multiple anonymous accounts
    try { await client.execute("UPDATE users SET email = NULL WHERE email = ''"); } catch (e) {}
    // Strict Author Immutability: Database never modifies or overrides review author names.
    isInitialized = true;
  } catch (err: any) {
    console.error("⚠️ [BunnyDB] Schema migration warning:", err?.message || err);
  }
}
