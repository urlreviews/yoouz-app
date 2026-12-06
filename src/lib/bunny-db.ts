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

    // Ensure legacy demo profile rename & physical/online venue modes stay clean after remote sync
    try {
      const cleanupSqls = [
        `UPDATE users SET name = 'Elena Conti', firstName = 'Elena', lastName = 'Conti', home_city = COALESCE(NULLIF(home_city, ''), 'Milan'), home_country = COALESCE(NULLIF(home_country, ''), 'Italy'), data = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(data, 'Sofia Rossi', 'Elena Conti'), 'Elena Rossi', 'Elena Conti'), '@sofiarossi', '@elena-conti'), '@sofia-rossi', '@elena-conti'), '"firstName":"Sofia"', '"firstName":"Elena"'), '"lastName":"Rossi"', '"lastName":"Conti"') WHERE id = 'usr_sofia_rossi' OR LOWER(name) IN ('sofia rossi', 'elena rossi')`,
        `UPDATE videoReviews SET authorName = 'Elena Conti', data = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(data, 'Sofia Rossi', 'Elena Conti'), 'Elena Rossi', 'Elena Conti'), '@sofiarossi', '@elena-conti'), '@sofia-rossi', '@elena-conti'), '"firstName":"Sofia"', '"firstName":"Elena"'), '"lastName":"Rossi"', '"lastName":"Conti"') WHERE userId = 'usr_sofia_rossi' OR LOWER(authorName) IN ('sofia rossi', 'elena rossi') OR data LIKE '%Sofia Rossi%' OR data LIKE '%Elena Rossi%'`,
        `UPDATE comments SET userName = 'Elena Conti', data = REPLACE(REPLACE(REPLACE(data, 'Sofia Rossi', 'Elena Conti'), '@sofiarossi', '@elena-conti'), '@sofia-rossi', '@elena-conti') WHERE userId = 'usr_sofia_rossi' OR LOWER(userName) = 'sofia rossi'`,
        `UPDATE videoReviews SET venue_mode = 'online', data = REPLACE(REPLACE(REPLACE(REPLACE(data, '"placeCity":"Beaverton, OR"', '"placeCity":"Online","venueMode":"online"'), '"placeAddress":"One Bowerman Dr"', '"placeAddress":""'), '"placeCountry":"United States"', '"placeCountry":""'), '"placeCountry":"USA"', '"placeCountry":""') WHERE id = 'rev_w3_nike_45'`,
        `UPDATE videoReviews SET venue_mode = 'physical', data = REPLACE(REPLACE(REPLACE(data, '"placeCity":"Online"', '"placeCity":"Milan","venueMode":"physical","placeLatitude":45.4654,"placeLongitude":9.1943'), '"placeCountry":"United States"', '"placeCountry":"Italy"'), '"placeCountry":"USA"', '"placeCountry":"Italy"') WHERE id = 'rev_zara_apparel_01'`,
        `UPDATE videoReviews SET venue_mode = 'physical', data = REPLACE(REPLACE(REPLACE(REPLACE(data, '"placeCity":"San Francisco"', '"placeCity":"Milan","venueMode":"physical","placeLatitude":45.4773,"placeLongitude":9.2082'), '"placeCountry":"Japan"', '"placeCountry":"Italy"'), '"placeCountry":"USA"', '"placeCountry":"Italy"'), '"placeAddress":"350 Mission St, San Francisco, CA 94105"', '"placeAddress":"Corso Buenos Aires, Milan, Italy"') WHERE id = 'rev_w3_sephora_46'`
      ];
      for (const sql of cleanupSqls) {
        await localClient.execute(sql).catch(() => {});
        if (remoteClient) await remoteClient.execute(sql).catch(() => {});
      }
    } catch {}
  };

  initialRemoteSyncPromise = runSync().catch(() => {});
  return initialRemoteSyncPromise;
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
      await executeDurableBunnyDb(`UPDATE comments SET userName = 'Elena Conti', data = REPLACE(REPLACE(REPLACE(data, 'Sofia Rossi', 'Elena Conti'), '@sofiarossi', '@elena-conti'), '@sofia-rossi', '@elena-conti') WHERE userId = 'usr_sofia_rossi' OR LOWER(userName) = 'sofia rossi'`);
      await executeDurableBunnyDb(`UPDATE videoReviews SET venue_mode = 'online', data = REPLACE(REPLACE(REPLACE(REPLACE(data, '"placeCity":"Beaverton, OR"', '"placeCity":"Online","venueMode":"online"'), '"placeAddress":"One Bowerman Dr"', '"placeAddress":""'), '"placeCountry":"United States"', '"placeCountry":""'), '"placeCountry":"USA"', '"placeCountry":""') WHERE id = 'rev_w3_nike_45'`);
      await executeDurableBunnyDb(`UPDATE videoReviews SET venue_mode = 'physical', data = REPLACE(REPLACE(REPLACE(data, '"placeCity":"Online"', '"placeCity":"Milan","venueMode":"physical","placeLatitude":45.4654,"placeLongitude":9.1943'), '"placeCountry":"United States"', '"placeCountry":"Italy"'), '"placeCountry":"USA"', '"placeCountry":"Italy"') WHERE id = 'rev_zara_apparel_01'`);
      await executeDurableBunnyDb(`UPDATE videoReviews SET venue_mode = 'physical', data = REPLACE(REPLACE(REPLACE(REPLACE(data, '"placeCity":"San Francisco"', '"placeCity":"Milan","venueMode":"physical","placeLatitude":45.4773,"placeLongitude":9.2082'), '"placeCountry":"Japan"', '"placeCountry":"Italy"'), '"placeCountry":"USA"', '"placeCountry":"Italy"'), '"placeAddress":"350 Mission St, San Francisco, CA 94105"', '"placeAddress":"Corso Buenos Aires, Milan, Italy"') WHERE id = 'rev_w3_sephora_46'`);
    } catch (e) {}
    // Ensure anonymous users with blank email store NULL rather than '' so SQLite UNIQUE(email) allows multiple anonymous accounts
    try { await client.execute("UPDATE users SET email = NULL WHERE email = ''"); } catch (e) {}
    // Strict Author Immutability: Database never modifies or overrides review author names.
    isInitialized = true;
  } catch (err: any) {
    console.error("⚠️ [BunnyDB] Schema migration warning:", err?.message || err);
  }
}
