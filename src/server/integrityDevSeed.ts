import type { Client } from "@libsql/client";
import {
  evaluateReviewIntegrityOnWrite,
  type IntegrityEvaluationResult,
} from "./integrityEngine";

export const DEV_SEED_PREFIX = "dev_seed_integrity_";

export interface DevSeedSyncCallbacks {
  onSeededReview?: (review: Record<string, any>) => void;
  onPurgedPrefix?: (prefix: string) => void;
  onSyncIntegrityUpdates?: (result: IntegrityEvaluationResult) => void;
}

export interface DevSeedReport {
  seeded: boolean;
  scenarios: {
    impossibleTravel: {
      reviewIds: string[];
      detectedStatus: string;
      flagsCreated: number;
    };
    reviewerRingOverlap: {
      businessIds: string[];
      reviewerHandles: string[];
      flaggedReviewCount: number;
    };
    velocityBurst: {
      businessId: string;
      burstReviewCount: number;
      excludedCount: number;
      isolatedAvgRating: number;
    };
    cleanGlobalBrand: {
      reviewIds: string[];
      statuses: string[];
      falseFlagsCount: number;
    };
  };
}

/**
 * Cleanly purges ALL dev-seeded integrity test fixtures without touching real user data.
 */
export async function purgeIntegrityDevSeed(
  db: Client,
  callbacks?: DevSeedSyncCallbacks
): Promise<{ purged: boolean }> {
  const pattern = `${DEV_SEED_PREFIX}%`;
  await db.execute({ sql: `DELETE FROM integrity_appeals WHERE id LIKE ? OR review_id LIKE ?`, args: [pattern, pattern] });
  await db.execute({ sql: `DELETE FROM review_integrity_flags WHERE review_id LIKE ? OR business_id LIKE ? OR user_id LIKE ?`, args: [pattern, pattern, pattern] });
  await db.execute({ sql: `DELETE FROM business_integrity_summary WHERE business_id LIKE ?`, args: [pattern] });
  await db.execute({ sql: `DELETE FROM videoReviews WHERE id LIKE ? OR placeId LIKE ? OR userId LIKE ?`, args: [pattern, pattern, pattern] });
  await db.execute({ sql: `DELETE FROM places WHERE id LIKE ?`, args: [pattern] });
  await db.execute({ sql: `DELETE FROM users WHERE id LIKE ?`, args: [pattern] });

  callbacks?.onPurgedPrefix?.(DEV_SEED_PREFIX);
  return { purged: true };
}

/**
 * Seeds all 4 verification scenarios through the real `evaluateReviewIntegrityOnWrite()` engine:
 * 1. Impossible Travel (Tokyo -> London in 45 min)
 * 2. Overlapping Reviewer Ring (3 accounts x 3 local physical businesses)
 * 3. Inorganic Velocity Burst (quiet cafe hit with 7 five-star reviews in 3h)
 * 4. Clean Global Brand / Product Review (zero false flags)
 */
export async function seedIntegrityDevScenarios(
  db: Client,
  callbacks?: DevSeedSyncCallbacks
): Promise<DevSeedReport> {
  // Ensure idempotent clean slate before re-seeding
  await purgeIntegrityDevSeed(db, callbacks);

  const now = Date.now();
  const minMs = 60 * 1000;
  const hourMs = 60 * minMs;
  const dayMs = 24 * hourMs;

  const insertUser = async (
    id: string,
    handle: string,
    homeCity: string | null,
    homeCountry: string | null,
    passkeyProtected = true
  ) => {
    const data = JSON.stringify({
      id,
      name: handle,
      handle,
      homeCity,
      homeCountry,
      passkeyProtected,
      isAnonymous: true,
    });
    await db.execute({
      sql: `INSERT OR REPLACE INTO users (id, email, name, home_city, home_country, role, data, createdAt, updatedAt)
            VALUES (?, NULL, ?, ?, ?, 'user', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      args: [id, handle, homeCity, homeCountry, data],
    });
  };

  const insertPlace = async (p: {
    id: string;
    name: string;
    category: string;
    entityType: "physical_place" | "global_brand" | "product" | "website";
    city: string | null;
    country: string | null;
    lat: number | null;
    lng: number | null;
    brandDomain?: string | null;
  }) => {
    const data = JSON.stringify({
      id: p.id,
      name: p.name,
      category: p.category,
      entityType: p.entityType,
      city: p.city || "",
      country: p.country || "",
      lat: p.lat ?? 0,
      lng: p.lng ?? 0,
      brandDomain: p.brandDomain || "",
    });
    await db.execute({
      sql: `INSERT OR REPLACE INTO places (id, name, address, category, city, country, latitude, longitude, entity_type, brandDomain, data, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      args: [
        p.id,
        p.name,
        p.city ? `${p.city}, ${p.country || ""}` : "Global",
        p.category,
        p.city,
        p.country,
        p.lat,
        p.lng,
        p.entityType,
        p.brandDomain || null,
        data,
      ],
    });
  };

  const insertAndEvaluateReview = async (r: {
    id: string;
    userId: string;
    handle: string;
    placeId: string;
    placeName: string;
    rating: number;
    createdAtMs: number;
    entityType: "physical_place" | "global_brand" | "product" | "website";
    city: string | null;
    country: string | null;
    lat: number | null;
    lng: number | null;
  }): Promise<IntegrityEvaluationResult> => {
    const createdAtIso = new Date(r.createdAtMs).toISOString();
    const thumb = "/icon-512.png";
    const reviewObj = {
      id: r.id,
      placeId: r.placeId,
      placeName: r.placeName,
      placeCity: r.city || "",
      placeCountry: r.country || "",
      placeLatitude: r.lat,
      placeLongitude: r.lng,
      entityType: r.entityType,
      userId: r.userId,
      authorName: r.handle,
      author: {
        id: r.userId,
        userId: r.userId,
        name: r.handle,
        handle: r.handle,
        avatar: "",
        passkeyProtected: true,
      },
      rating: r.rating,
      mediaType: "photo",
      photoUrl: thumb,
      thumbnailUrl: thumb,
      createdAt: createdAtIso,
      createdAtMs: r.createdAtMs,
      integrityStatus: "standard",
      integrityRiskScore: 0,
    };

    await db.execute({
      sql: `INSERT OR REPLACE INTO videoReviews (
              id, placeId, placeName, authorName, authorAvatar, userId, rating,
              videoUrl, thumbnailUrl, duration, integrity_status, integrity_risk_score,
              created_at_ms, data, createdAt, updatedAt
            )
            VALUES (?, ?, ?, ?, '', ?, ?, '', ?, 0, 'standard', 0, ?, ?, ?, CURRENT_TIMESTAMP)`,
      args: [
        r.id,
        r.placeId,
        r.placeName,
        r.handle,
        r.userId,
        r.rating,
        thumb,
        r.createdAtMs,
        JSON.stringify(reviewObj),
        createdAtIso,
      ],
    });

    callbacks?.onSeededReview?.(reviewObj);

    const evalResult = await evaluateReviewIntegrityOnWrite(db, {
      id: r.id,
      userId: r.userId,
      authorName: r.handle,
      businessId: r.placeId,
      businessName: r.placeName,
      rating: r.rating,
      createdAt: createdAtIso,
      createdAtMs: r.createdAtMs,
      entityType: r.entityType,
      latitude: r.lat,
      longitude: r.lng,
      city: r.city,
      country: r.country,
    });

    callbacks?.onSyncIntegrityUpdates?.(evalResult);
    return evalResult;
  };

  // =========================================================================
  // SCENARIO 1: Impossible Travel (Tokyo -> London in 45 minutes)
  // =========================================================================
  const trvUserId = `${DEV_SEED_PREFIX}u_travel`;
  await insertUser(trvUserId, "U/SEEDTRV", "Tokyo", "Japan");

  const tokyoPlaceId = `${DEV_SEED_PREFIX}p_tokyo_ramen`;
  const londonPlaceId = `${DEV_SEED_PREFIX}p_london_hotel`;
  await insertPlace({
    id: tokyoPlaceId,
    name: "Shibuya Craft Ramen (Seed)",
    category: "restaurants",
    entityType: "physical_place",
    city: "Tokyo",
    country: "Japan",
    lat: 35.6595,
    lng: 139.7004,
  });
  await insertPlace({
    id: londonPlaceId,
    name: "Kensington Grand Hotel (Seed)",
    category: "hotels",
    entityType: "physical_place",
    city: "London",
    country: "United Kingdom",
    lat: 51.4991,
    lng: -0.1938,
  });

  const trvRev1 = `${DEV_SEED_PREFIX}r_trv_tokyo`;
  const trvRev2 = `${DEV_SEED_PREFIX}r_trv_london`;
  await insertAndEvaluateReview({
    id: trvRev1,
    userId: trvUserId,
    handle: "U/SEEDTRV",
    placeId: tokyoPlaceId,
    placeName: "Shibuya Craft Ramen (Seed)",
    rating: 5,
    createdAtMs: now - 90 * minMs,
    entityType: "physical_place",
    city: "Tokyo",
    country: "Japan",
    lat: 35.6595,
    lng: 139.7004,
  });
  const travelEval = await insertAndEvaluateReview({
    id: trvRev2,
    userId: trvUserId,
    handle: "U/SEEDTRV",
    placeId: londonPlaceId,
    placeName: "Kensington Grand Hotel (Seed)",
    rating: 5,
    createdAtMs: now - 45 * minMs,
    entityType: "physical_place",
    city: "London",
    country: "United Kingdom",
    lat: 51.4991,
    lng: -0.1938,
  });

  // =========================================================================
  // SCENARIO 2: Overlapping Reviewer Ring (3 accounts x 3 local businesses)
  // =========================================================================
  const ringUsers = [
    { id: `${DEV_SEED_PREFIX}u_ring1`, handle: "U/SEEDR01" },
    { id: `${DEV_SEED_PREFIX}u_ring2`, handle: "U/SEEDR02" },
    { id: `${DEV_SEED_PREFIX}u_ring3`, handle: "U/SEEDR03" },
  ];
  for (const u of ringUsers) {
    await insertUser(u.id, u.handle, "Austin", "United States");
  }

  const ringPlaces = [
    {
      id: `${DEV_SEED_PREFIX}p_ring_bakery`,
      name: "South Congress Sourdough (Seed)",
      category: "bakery",
      city: "Austin",
      country: "United States",
      lat: 30.2494,
      lng: -97.7498,
    },
    {
      id: `${DEV_SEED_PREFIX}p_ring_barber`,
      name: "Oak Lawn Classic Cuts (Seed)",
      category: "services",
      city: "Dallas",
      country: "United States",
      lat: 32.8112,
      lng: -96.8103,
    },
    {
      id: `${DEV_SEED_PREFIX}p_ring_dental`,
      name: "Midtown Bright Dental (Seed)",
      category: "services",
      city: "Houston",
      country: "United States",
      lat: 29.7429,
      lng: -95.3772,
    },
  ];
  for (const p of ringPlaces) {
    await insertPlace({ ...p, entityType: "physical_place" });
  }

  let lastRingEval: IntegrityEvaluationResult | null = null;
  let ringOffset = 1;
  for (const p of ringPlaces) {
    for (const u of ringUsers) {
      lastRingEval = await insertAndEvaluateReview({
        id: `${DEV_SEED_PREFIX}r_ring_${p.id.slice(-6)}_${u.handle.slice(-3)}`,
        userId: u.id,
        handle: u.handle,
        placeId: p.id,
        placeName: p.name,
        rating: 5,
        createdAtMs: now - (14 - ringOffset) * dayMs,
        entityType: "physical_place",
        city: p.city,
        country: p.country,
        lat: p.lat,
        lng: p.lng,
      });
      ringOffset++;
    }
  }

  // =========================================================================
  // SCENARIO 3: Velocity Burst (Quiet cafe + 7 rapid 5-star reviews in 3h)
  // =========================================================================
  const burstPlaceId = `${DEV_SEED_PREFIX}p_burst_cafe`;
  await insertPlace({
    id: burstPlaceId,
    name: "Cornerstone Espresso Bar (Seed)",
    category: "cafe",
    entityType: "physical_place",
    city: "Chicago",
    country: "United States",
    lat: 41.8781,
    lng: -87.6298,
  });

  // 2 older organic baseline reviews (18 days ago & 11 days ago)
  const organicU1 = `${DEV_SEED_PREFIX}u_org1`;
  const organicU2 = `${DEV_SEED_PREFIX}u_org2`;
  await insertUser(organicU1, "U/SEEDOG1", "Chicago", "United States");
  await insertUser(organicU2, "U/SEEDOG2", "Chicago", "United States");
  await insertAndEvaluateReview({
    id: `${DEV_SEED_PREFIX}r_burst_base1`,
    userId: organicU1,
    handle: "U/SEEDOG1",
    placeId: burstPlaceId,
    placeName: "Cornerstone Espresso Bar (Seed)",
    rating: 3,
    createdAtMs: now - 18 * dayMs,
    entityType: "physical_place",
    city: "Chicago",
    country: "United States",
    lat: 41.8781,
    lng: -87.6298,
  });
  await insertAndEvaluateReview({
    id: `${DEV_SEED_PREFIX}r_burst_base2`,
    userId: organicU2,
    handle: "U/SEEDOG2",
    placeId: burstPlaceId,
    placeName: "Cornerstone Espresso Bar (Seed)",
    rating: 4,
    createdAtMs: now - 11 * dayMs,
    entityType: "physical_place",
    city: "Chicago",
    country: "United States",
    lat: 41.8781,
    lng: -87.6298,
  });

  // 7 sudden 5-star reviews within 3 hours
  let lastBurstEval: IntegrityEvaluationResult | null = null;
  for (let i = 1; i <= 7; i++) {
    const buId = `${DEV_SEED_PREFIX}u_burst${i}`;
    const bHandle = `U/SEEDB0${i}`;
    await insertUser(buId, bHandle, null, null, false);
    lastBurstEval = await insertAndEvaluateReview({
      id: `${DEV_SEED_PREFIX}r_burst_spike_${i}`,
      userId: buId,
      handle: bHandle,
      placeId: burstPlaceId,
      placeName: "Cornerstone Espresso Bar (Seed)",
      rating: 5,
      createdAtMs: now - (180 - i * 20) * minMs,
      entityType: "physical_place",
      city: "Chicago",
      country: "United States",
      lat: 41.8781,
      lng: -87.6298,
    });
  }

  // =========================================================================
  // SCENARIO 4: Clean Global Brand & Product Review (Zero False Flags)
  // =========================================================================
  const cleanUserId = `${DEV_SEED_PREFIX}u_clean`;
  await insertUser(cleanUserId, "U/SEEDCLN", "New York", "United States");

  const nyCafeId = `${DEV_SEED_PREFIX}p_clean_ny`;
  const globalBrandId = `${DEV_SEED_PREFIX}p_clean_brand`;
  const productId = `${DEV_SEED_PREFIX}p_clean_product`;

  await insertPlace({
    id: nyCafeId,
    name: "SoHo Morning Roasters (Seed)",
    category: "cafe",
    entityType: "physical_place",
    city: "New York",
    country: "United States",
    lat: 40.7233,
    lng: -74.003,
  });
  await insertPlace({
    id: globalBrandId,
    name: "Apple Store Online (Seed)",
    category: "tech",
    entityType: "global_brand",
    city: null,
    country: null,
    lat: null,
    lng: null,
    brandDomain: "apple.com",
  });
  await insertPlace({
    id: productId,
    name: "Sony WH-1000XM5 Headphones (Seed)",
    category: "products",
    entityType: "product",
    city: null,
    country: null,
    lat: null,
    lng: null,
    brandDomain: "sony.com",
  });

  const cleanEvals = [
    await insertAndEvaluateReview({
      id: `${DEV_SEED_PREFIX}r_clean_1`,
      userId: cleanUserId,
      handle: "U/SEEDCLN",
      placeId: nyCafeId,
      placeName: "SoHo Morning Roasters (Seed)",
      rating: 4,
      createdAtMs: now - 30 * minMs,
      entityType: "physical_place",
      city: "New York",
      country: "United States",
      lat: 40.7233,
      lng: -74.003,
    }),
    await insertAndEvaluateReview({
      id: `${DEV_SEED_PREFIX}r_clean_2`,
      userId: cleanUserId,
      handle: "U/SEEDCLN",
      placeId: globalBrandId,
      placeName: "Apple Store Online (Seed)",
      rating: 5,
      createdAtMs: now - 20 * minMs,
      entityType: "global_brand",
      city: null,
      country: null,
      lat: null,
      lng: null,
    }),
    await insertAndEvaluateReview({
      id: `${DEV_SEED_PREFIX}r_clean_3`,
      userId: cleanUserId,
      handle: "U/SEEDCLN",
      placeId: productId,
      placeName: "Sony WH-1000XM5 Headphones (Seed)",
      rating: 5,
      createdAtMs: now - 10 * minMs,
      entityType: "product",
      city: null,
      country: null,
      lat: null,
      lng: null,
    }),
  ];

  const burstSummary = lastBurstEval?.updatedBusinessSummaries.find(
    (s) => s.businessId === burstPlaceId
  );

  return {
    seeded: true,
    scenarios: {
      impossibleTravel: {
        reviewIds: [trvRev1, trvRev2],
        detectedStatus: travelEval.integrityStatus,
        flagsCreated: travelEval.flags.length,
      },
      reviewerRingOverlap: {
        businessIds: ringPlaces.map((p) => p.id),
        reviewerHandles: ringUsers.map((u) => u.handle),
        flaggedReviewCount:
          lastRingEval?.updatedReviewStatuses.filter(
            (s) => s.integrityStatus === "excluded_from_score"
          ).length || 0,
      },
      velocityBurst: {
        businessId: burstPlaceId,
        burstReviewCount: 7,
        excludedCount: burstSummary?.excludedReviewCount || 0,
        isolatedAvgRating: burstSummary?.isolatedAvgRating || 0,
      },
      cleanGlobalBrand: {
        reviewIds: cleanEvals.map((e) => e.reviewId),
        statuses: cleanEvals.map((e) => e.integrityStatus),
        falseFlagsCount: cleanEvals.reduce((sum, e) => sum + e.flags.length, 0),
      },
    },
  };
}
