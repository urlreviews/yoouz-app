import type { Client } from "@libsql/client";
import type {
  BusinessActivityPoint,
  BusinessIntegritySummary,
  EntityType,
  ImpossibleTravelProof,
  IntegrityAppeal,
  IntegrityFlagType,
  IntegrityProofPayload,
  IntegritySeverity,
  IntegrityStatus,
  ReviewIntegrityFlag,
  ReviewerRingProof,
  TimelineDistanceConnector,
  UserIntegrityTimelineResponse,
  UserTimelineEntry,
  UserTimelineLocationCount,
  VelocityBurstBucket,
  VelocityBurstProof,
} from "../types/integrity";

export interface ReviewWriteInput {
  id: string;
  userId: string;
  authorName?: string;
  businessId: string;
  businessName: string;
  rating: number;
  createdAt?: string;
  createdAtMs?: number;
  entityType?: EntityType | string | null;
  category?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  city?: string | null;
  country?: string | null;
}

export interface IntegrityEvaluationResult {
  reviewId: string;
  integrityStatus: IntegrityStatus;
  integrityRiskScore: number;
  flags: ReviewIntegrityFlag[];
  updatedReviewStatuses: Array<{
    reviewId: string;
    integrityStatus: IntegrityStatus;
    integrityRiskScore: number;
  }>;
  updatedBusinessSummaries: BusinessIntegritySummary[];
}

const EARTH_RADIUS_KM = 6371;
const KM_TO_MILES = 0.621371;

const NON_PHYSICAL_CATEGORIES = new Set([
  "products",
  "product",
  "tech",
  "software",
  "saas",
  "app",
  "apps",
  "website",
  "websites",
  "online",
  "ecommerce",
  "e-commerce",
  "brand",
  "global_brand",
  "digital",
  "electronics",
  "gadgets",
]);

/**
 * Computes great-circle distance between two lat/lng coordinates in kilometers.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Safely checks whether coordinates are valid, finite, non-zero real-world points.
 */
export function hasValidCoordinates(
  lat?: number | null,
  lng?: number | null
): boolean {
  if (typeof lat !== "number" || typeof lng !== "number") return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  return true;
}

/**
 * Classifies an entity safely so global brands, products, websites, and legacy records
 * without coordinates never trigger false Impossible Travel alerts.
 */
export function classifyEntityType(input: {
  entityType?: string | null;
  category?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  brandDomain?: string | null;
}): EntityType {
  const explicit = String(input.entityType || "").trim().toLowerCase();
  if (
    explicit === "physical_place" ||
    explicit === "global_brand" ||
    explicit === "product" ||
    explicit === "website"
  ) {
    return explicit;
  }

  const cat = String(input.category || "").trim().toLowerCase();
  if (cat === "website" || cat === "websites" || cat === "online") {
    return "website";
  }
  if (cat === "product" || cat === "products" || cat === "electronics" || cat === "gadgets") {
    return "product";
  }
  if (NON_PHYSICAL_CATEGORIES.has(cat)) {
    return "global_brand";
  }

  if (!hasValidCoordinates(input.latitude, input.longitude) && input.brandDomain) {
    return "global_brand";
  }

  return "physical_place";
}

/**
 * Strictly ensures personal emails are NEVER exposed in any public integrity proof,
 * overlapping reviewer list, or activity timeline.
 */
export function sanitizePublicHandle(
  rawName?: string | null,
  rawUserId?: string | null
): string {
  const cleanName = String(rawName || "").trim();
  if (cleanName && !cleanName.includes("@")) {
    return cleanName.slice(0, 48);
  }

  const rawId = String(rawUserId || "").trim();
  if (rawId && /^U\/[A-Z0-9]{4,12}$/i.test(rawId)) {
    return rawId.toUpperCase();
  }

  // Deterministic anonymous handle fallback (never exposes raw email)
  const seed = rawId || cleanName || "yoouz";
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = Math.abs(hash).toString(36).toUpperCase().padStart(6, "0").slice(0, 6);
  return `U/${code}`;
}

export function parseTimestampMs(rawIso?: string | null, rawMs?: number | null): number {
  if (typeof rawMs === "number" && Number.isFinite(rawMs) && rawMs > 0) {
    return rawMs;
  }
  if (rawIso) {
    const parsed = Date.parse(String(rawIso));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return Date.now();
}

export function formatDurationShort(minutes: number): string {
  const rounded = Math.max(1, Math.round(minutes));
  if (rounded < 60) return `${rounded}m`;
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function safeParseJson<T>(raw: unknown): T | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

interface PlaceMetaRow {
  id: string;
  name: string;
  entityType: EntityType;
  latitude: number | null;
  longitude: number | null;
  city: string | null;
  country: string | null;
  category: string | null;
}

async function fetchPlaceMetaMap(
  db: Client,
  placeIds: string[]
): Promise<Map<string, PlaceMetaRow>> {
  const uniqueIds = Array.from(new Set(placeIds.filter(Boolean)));
  const map = new Map<string, PlaceMetaRow>();
  if (uniqueIds.length === 0) return map;

  const placeholders = uniqueIds.map(() => "?").join(",");
  const rs = await db.execute({
    sql: `SELECT id, name, category, city, country, latitude, longitude, entity_type, brandDomain, data
          FROM places WHERE id IN (${placeholders})`,
    args: uniqueIds,
  });

  for (const row of rs.rows as any[]) {
    const parsedData = safeParseJson<any>(row.data);
    const lat =
      typeof row.latitude === "number"
        ? row.latitude
        : typeof parsedData?.lat === "number"
        ? parsedData.lat
        : null;
    const lng =
      typeof row.longitude === "number"
        ? row.longitude
        : typeof parsedData?.lng === "number"
        ? parsedData.lng
        : null;
    const entityType = classifyEntityType({
      entityType: row.entity_type || parsedData?.entityType || parsedData?.entity_type,
      category: row.category || parsedData?.categoryType || parsedData?.category,
      latitude: lat,
      longitude: lng,
      brandDomain: row.brandDomain || parsedData?.brandDomain,
    });
    map.set(String(row.id), {
      id: String(row.id),
      name: String(row.name || parsedData?.name || "Business"),
      entityType,
      latitude: lat,
      longitude: lng,
      city: row.city || parsedData?.city || null,
      country: row.country || parsedData?.country || null,
      category: row.category || parsedData?.category || null,
    });
  }
  return map;
}

function extractReviewCoordsAndMeta(
  row: any,
  placeMap: Map<string, PlaceMetaRow>
): {
  entityType: EntityType;
  latitude: number | null;
  longitude: number | null;
  city: string | null;
  country: string | null;
  businessName: string;
} {
  const parsed = safeParseJson<any>(row.data);
  const placeMeta = placeMap.get(String(row.placeId || ""));

  const lat =
    placeMeta?.latitude ??
    (typeof parsed?.placeLatitude === "number"
      ? parsed.placeLatitude
      : typeof parsed?.lat === "number"
      ? parsed.lat
      : null);
  const lng =
    placeMeta?.longitude ??
    (typeof parsed?.placeLongitude === "number"
      ? parsed.placeLongitude
      : typeof parsed?.lng === "number"
      ? parsed.lng
      : null);

  const entityType = classifyEntityType({
    entityType:
      parsed?.entityType ||
      parsed?.entity_type ||
      placeMeta?.entityType,
    category: parsed?.placeCategory || parsed?.categoryType || placeMeta?.category,
    latitude: lat,
    longitude: lng,
    brandDomain: parsed?.brandDomain,
  });

  return {
    entityType,
    latitude: lat,
    longitude: lng,
    city: placeMeta?.city || parsed?.placeCity || null,
    country: placeMeta?.country || parsed?.placeCountry || null,
    businessName: String(row.placeName || placeMeta?.name || parsed?.placeName || "Business"),
  };
}

/**
 * Pure Rule A evaluator: evaluates distance/time gap between two physical-place reviews.
 */
export function evaluateImpossibleTravelPair(params: {
  previousReviewId: string;
  previousBusinessId: string;
  previousBusinessName: string;
  previousCity?: string | null;
  previousCountry?: string | null;
  previousLat: number;
  previousLng: number;
  previousMs: number;
  currentReviewId: string;
  currentBusinessId: string;
  currentBusinessName: string;
  currentCity?: string | null;
  currentCountry?: string | null;
  currentLat: number;
  currentLng: number;
  currentMs: number;
}): { severity: IntegritySeverity; proof: ImpossibleTravelProof } | null {
  if (params.previousBusinessId === params.currentBusinessId) return null;
  if (
    !hasValidCoordinates(params.previousLat, params.previousLng) ||
    !hasValidCoordinates(params.currentLat, params.currentLng)
  ) {
    return null;
  }

  const elapsedMs = Math.abs(params.currentMs - params.previousMs);
  const elapsedMinutes = Math.max(1, elapsedMs / 60000);
  if (elapsedMinutes > 24 * 60) return null;

  const distanceKm = haversineDistanceKm(
    params.previousLat,
    params.previousLng,
    params.currentLat,
    params.currentLng
  );
  const distanceMiles = distanceKm * KM_TO_MILES;
  const impliedSpeedKmh = distanceKm / (elapsedMinutes / 60);

  const isExclude =
    (distanceKm > 300 && elapsedMinutes < 120) ||
    (distanceKm > 1000 && elapsedMinutes < 360) ||
    (distanceKm > 100 && impliedSpeedKmh > 900);

  const isWarning =
    !isExclude &&
    ((distanceKm > 150 && elapsedMinutes < 60) ||
      (distanceKm > 80 && impliedSpeedKmh > 250));

  if (!isExclude && !isWarning) return null;

  const fromLabel = params.previousCity || params.previousBusinessName;
  const toLabel = params.currentCity || params.currentBusinessName;
  const roundedKm = Math.round(distanceKm);
  const roundedMiles = Math.round(distanceMiles);
  const roundedSpeed = Math.round(impliedSpeedKmh);

  const proof: ImpossibleTravelProof = {
    kind: "impossible_travel",
    previousReviewId: params.previousReviewId,
    previousBusinessId: params.previousBusinessId,
    previousBusinessName: params.previousBusinessName,
    previousCity: params.previousCity || null,
    previousCountry: params.previousCountry || null,
    previousLatitude: params.previousLat,
    previousLongitude: params.previousLng,
    previousCreatedAt: new Date(params.previousMs).toISOString(),
    currentReviewId: params.currentReviewId,
    currentBusinessId: params.currentBusinessId,
    currentBusinessName: params.currentBusinessName,
    currentCity: params.currentCity || null,
    currentCountry: params.currentCountry || null,
    currentLatitude: params.currentLat,
    currentLongitude: params.currentLng,
    currentCreatedAt: new Date(params.currentMs).toISOString(),
    distanceKm: roundedKm,
    distanceMiles: roundedMiles,
    elapsedMinutes: Math.round(elapsedMinutes),
    impliedSpeedKmh: roundedSpeed,
    summaryText: `Two physical venues ${roundedKm.toLocaleString()} km (${roundedMiles.toLocaleString()} mi) apart (${fromLabel} to ${toLabel}) were reviewed ${formatDurationShort(elapsedMinutes)} apart (~${roundedSpeed.toLocaleString()} km/h implied pace).`,
  };

  return {
    severity: isExclude ? "exclude" : "warning",
    proof,
  };
}

async function upsertIntegrityFlag(
  db: Client,
  flag: {
    id: string;
    reviewId: string;
    userId: string;
    businessId: string;
    flagType: IntegrityFlagType;
    severity: IntegritySeverity;
    proof: IntegrityProofPayload;
  }
): Promise<ReviewIntegrityFlag> {
  const nowIso = new Date().toISOString();
  const proofJson = JSON.stringify(flag.proof);
  await db.execute({
    sql: `INSERT INTO review_integrity_flags (id, review_id, user_id, business_id, flag_type, severity, proof_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            severity = excluded.severity,
            proof_json = excluded.proof_json,
            created_at = excluded.created_at`,
    args: [
      flag.id,
      flag.reviewId,
      flag.userId,
      flag.businessId,
      flag.flagType,
      flag.severity,
      proofJson,
      nowIso,
    ],
  });

  return {
    id: flag.id,
    review_id: flag.reviewId,
    user_id: flag.userId,
    business_id: flag.businessId,
    flag_type: flag.flagType,
    severity: flag.severity,
    proof: flag.proof,
    created_at: nowIso,
  };
}

async function recalculateReviewIntegrityStatus(
  db: Client,
  reviewId: string
): Promise<{ reviewId: string; integrityStatus: IntegrityStatus; integrityRiskScore: number }> {
  const rs = await db.execute({
    sql: `SELECT flag_type, severity FROM review_integrity_flags WHERE review_id = ?`,
    args: [reviewId],
  });

  let hasExclude = false;
  let hasWarning = false;
  let riskScore = 0;

  for (const row of rs.rows as any[]) {
    const sev = String(row.severity || "info");
    if (sev === "exclude") {
      hasExclude = true;
      riskScore += 85;
    } else if (sev === "warning") {
      hasWarning = true;
      riskScore += 50;
    } else {
      riskScore += 20;
    }
  }

  riskScore = Math.min(100, riskScore);
  const integrityStatus: IntegrityStatus = hasExclude
    ? "excluded_from_score"
    : hasWarning
    ? "flagged_soft"
    : "standard";

  // Also sync status inside JSON `data` blob so existing readers see it seamlessly
  const revRow = await db.execute({
    sql: `SELECT data FROM videoReviews WHERE id = ?`,
    args: [reviewId],
  });
  let updatedDataStr: string | null = null;
  if (revRow.rows.length > 0 && typeof (revRow.rows[0] as any).data === "string") {
    const parsed = safeParseJson<Record<string, any>>((revRow.rows[0] as any).data);
    if (parsed) {
      parsed.integrityStatus = integrityStatus;
      parsed.integrityRiskScore = riskScore;
      parsed.integrity_status = integrityStatus;
      parsed.integrity_risk_score = riskScore;
      updatedDataStr = JSON.stringify(parsed);
    }
  }

  if (updatedDataStr) {
    await db.execute({
      sql: `UPDATE videoReviews SET integrity_status = ?, integrity_risk_score = ?, data = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?`,
      args: [integrityStatus, riskScore, updatedDataStr, reviewId],
    });
  } else {
    await db.execute({
      sql: `UPDATE videoReviews SET integrity_status = ?, integrity_risk_score = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?`,
      args: [integrityStatus, riskScore, reviewId],
    });
  }

  return { reviewId, integrityStatus, integrityRiskScore: riskScore };
}

/**
 * Recomputes cached Business Integrity Summary and isolated star score
 * (strictly excluding `integrity_status = 'excluded_from_score'`).
 */
export async function recomputeBusinessIntegritySummary(
  db: Client,
  businessId: string
): Promise<BusinessIntegritySummary> {
  const reviewsRs = await db.execute({
    sql: `SELECT id, rating, integrity_status FROM videoReviews WHERE placeId = ?`,
    args: [businessId],
  });

  let countedCount = 0;
  let excludedCount = 0;
  let flaggedSoftCount = 0;
  let ratingSum = 0;

  for (const row of reviewsRs.rows as any[]) {
    const status = String(row.integrity_status || "standard");
    const rating = Math.min(5, Math.max(1, Math.round(Number(row.rating) || 5)));
    if (status === "excluded_from_score") {
      excludedCount++;
    } else {
      countedCount++;
      ratingSum += rating;
      if (status === "flagged_soft") {
        flaggedSoftCount++;
      }
    }
  }

  const isolatedAvgRating =
    countedCount > 0 ? Math.round((ratingSum / countedCount) * 10) / 10 : 0;

  const flagsRs = await db.execute({
    sql: `SELECT flag_type, severity, proof_json, created_at
          FROM review_integrity_flags
          WHERE business_id = ?
          ORDER BY created_at DESC`,
    args: [businessId],
  });

  let burstSummary: VelocityBurstProof | null = null;
  let overlapSummary: ReviewerRingProof | null = null;
  let activeAlertType: IntegrityFlagType | null = null;

  for (const row of flagsRs.rows as any[]) {
    const fType = String(row.flag_type) as IntegrityFlagType;
    if (!activeAlertType) activeAlertType = fType;
    if (fType === "velocity_burst" && !burstSummary) {
      burstSummary = safeParseJson<VelocityBurstProof>(row.proof_json);
    } else if (fType === "reviewer_ring_overlap" && !overlapSummary) {
      overlapSummary = safeParseJson<ReviewerRingProof>(row.proof_json);
    }
  }

  // Prioritize velocity_burst / reviewer_ring_overlap for business-level alert notice
  if (burstSummary) activeAlertType = "velocity_burst";
  else if (overlapSummary) activeAlertType = "reviewer_ring_overlap";

  const nowIso = new Date().toISOString();
  await db.execute({
    sql: `INSERT INTO business_integrity_summary (
            business_id, active_alert_type, counted_review_count, excluded_review_count,
            flagged_soft_count, isolated_avg_rating, burst_summary_json, overlap_summary_json, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(business_id) DO UPDATE SET
            active_alert_type = excluded.active_alert_type,
            counted_review_count = excluded.counted_review_count,
            excluded_review_count = excluded.excluded_review_count,
            flagged_soft_count = excluded.flagged_soft_count,
            isolated_avg_rating = excluded.isolated_avg_rating,
            burst_summary_json = excluded.burst_summary_json,
            overlap_summary_json = excluded.overlap_summary_json,
            updated_at = excluded.updated_at`,
    args: [
      businessId,
      activeAlertType,
      countedCount,
      excludedCount,
      flaggedSoftCount,
      isolatedAvgRating,
      burstSummary ? JSON.stringify(burstSummary) : null,
      overlapSummary ? JSON.stringify(overlapSummary) : null,
      nowIso,
    ],
  });

  return {
    businessId,
    activeAlertType,
    countedReviewCount: countedCount,
    excludedReviewCount: excludedCount,
    flaggedSoftCount,
    isolatedAvgRating,
    totalReviewCount: countedCount + excludedCount,
    burstSummary,
    overlapSummary,
    updatedAt: nowIso,
  };
}

/**
 * Main write-time pattern detection entry point.
 * Runs Rules A (Impossible Travel), B (Reviewer Ring Overlap), and C (Velocity Burst),
 * applies retroactive batch updates where applicable, and returns updated review statuses
 * and business summaries for instant cache synchronization.
 */
export async function evaluateReviewIntegrityOnWrite(
  db: Client,
  input: ReviewWriteInput
): Promise<IntegrityEvaluationResult> {
  const reviewCreatedMs = parseTimestampMs(input.createdAt, input.createdAtMs);
  const affectedReviewIds = new Set<string>([input.id]);
  const affectedBusinessIds = new Set<string>([input.businessId]);
  const createdFlags: ReviewIntegrityFlag[] = [];

  // Ensure created_at_ms is populated on this review row for fast indexed window queries
  try {
    await db.execute({
      sql: `UPDATE videoReviews SET created_at_ms = COALESCE(created_at_ms, ?) WHERE id = ?`,
      args: [reviewCreatedMs, input.id],
    });
  } catch {}

  const placeMap = await fetchPlaceMetaMap(db, [input.businessId]);
  const targetPlace = placeMap.get(input.businessId);
  const targetLat = input.latitude ?? targetPlace?.latitude ?? null;
  const targetLng = input.longitude ?? targetPlace?.longitude ?? null;
  const targetCity = input.city ?? targetPlace?.city ?? null;
  const targetCountry = input.country ?? targetPlace?.country ?? null;
  const targetEntityType = classifyEntityType({
    entityType: input.entityType ?? targetPlace?.entityType,
    category: input.category ?? targetPlace?.category,
    latitude: targetLat,
    longitude: targetLng,
  });

  // =========================================================================
  // RULE A: Impossible Travel (strictly physical_place with valid coordinates)
  // =========================================================================
  if (
    targetEntityType === "physical_place" &&
    hasValidCoordinates(targetLat, targetLng) &&
    input.userId
  ) {
    const windowMs = 24 * 60 * 60 * 1000;
    const minMs = reviewCreatedMs - windowMs;
    const maxMs = reviewCreatedMs + windowMs;

    const userReviewsRs = await db.execute({
      sql: `SELECT id, placeId, placeName, createdAt, created_at_ms, data
            FROM videoReviews
            WHERE userId = ? AND id != ?
            ORDER BY COALESCE(created_at_ms, 0) DESC, createdAt DESC
            LIMIT 25`,
      args: [input.userId, input.id],
    });

    const peerPlaceIds = (userReviewsRs.rows as any[])
      .map((r) => String(r.placeId || ""))
      .filter(Boolean);
    const peerPlaceMap = await fetchPlaceMetaMap(db, peerPlaceIds);

    let bestMatch: { severity: IntegritySeverity; proof: ImpossibleTravelProof } | null = null;

    for (const peer of userReviewsRs.rows as any[]) {
      const peerMs = parseTimestampMs(peer.createdAt, Number(peer.created_at_ms) || null);
      if (peerMs < minMs || peerMs > maxMs) continue;

      const peerMeta = extractReviewCoordsAndMeta(peer, peerPlaceMap);
      if (peerMeta.entityType !== "physical_place") continue;
      if (!hasValidCoordinates(peerMeta.latitude, peerMeta.longitude)) continue;

      const isPeerEarlier = peerMs <= reviewCreatedMs;
      const evaluation = evaluateImpossibleTravelPair({
        previousReviewId: isPeerEarlier ? String(peer.id) : input.id,
        previousBusinessId: isPeerEarlier ? String(peer.placeId) : input.businessId,
        previousBusinessName: isPeerEarlier ? peerMeta.businessName : input.businessName,
        previousCity: isPeerEarlier ? peerMeta.city : targetCity,
        previousCountry: isPeerEarlier ? peerMeta.country : targetCountry,
        previousLat: isPeerEarlier ? peerMeta.latitude! : targetLat!,
        previousLng: isPeerEarlier ? peerMeta.longitude! : targetLng!,
        previousMs: isPeerEarlier ? peerMs : reviewCreatedMs,
        currentReviewId: isPeerEarlier ? input.id : String(peer.id),
        currentBusinessId: isPeerEarlier ? input.businessId : String(peer.placeId),
        currentBusinessName: isPeerEarlier ? input.businessName : peerMeta.businessName,
        currentCity: isPeerEarlier ? targetCity : peerMeta.city,
        currentCountry: isPeerEarlier ? targetCountry : peerMeta.country,
        currentLat: isPeerEarlier ? targetLat! : peerMeta.latitude!,
        currentLng: isPeerEarlier ? targetLng! : peerMeta.longitude!,
        currentMs: isPeerEarlier ? reviewCreatedMs : peerMs,
      });

      if (evaluation) {
        if (
          !bestMatch ||
          (evaluation.severity === "exclude" && bestMatch.severity !== "exclude") ||
          evaluation.proof.impliedSpeedKmh > bestMatch.proof.impliedSpeedKmh
        ) {
          bestMatch = evaluation;
        }
      }
    }

    if (bestMatch) {
      const flag = await upsertIntegrityFlag(db, {
        id: `flag_travel_${input.id}`,
        reviewId: input.id,
        userId: input.userId,
        businessId: input.businessId,
        flagType: "impossible_travel",
        severity: bestMatch.severity,
        proof: bestMatch.proof,
      });
      createdFlags.push(flag);
    }
  }

  // =========================================================================
  // RULE B: Overlapping Reviewer Rings (Co-review Cluster + Retroactive Batch)
  // =========================================================================
  if (targetEntityType === "physical_place" && input.businessId) {
    const windowDays = 90;
    const cutoffMs = reviewCreatedMs - windowDays * 24 * 60 * 60 * 1000;

    // 1. Find all distinct users who reviewed this business within the rolling 90-day window
    const bizReviewsRs = await db.execute({
      sql: `SELECT id, userId, authorName, placeId, placeName, createdAt, created_at_ms
            FROM videoReviews
            WHERE placeId = ?`,
      args: [input.businessId],
    });

    const businessReviewers = new Map<string, string>();
    for (const r of bizReviewsRs.rows as any[]) {
      const ms = parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null);
      if (ms < cutoffMs) continue;
      const uid = String(r.userId || "").trim();
      if (!uid) continue;
      if (!businessReviewers.has(uid)) {
        businessReviewers.set(uid, sanitizePublicHandle(r.authorName, uid));
      }
    }

    // Require at least 3 distinct reviewers on this business before checking co-review rings
    if (businessReviewers.size >= 3) {
      const reviewerIds = Array.from(businessReviewers.keys()).slice(0, 60);
      const userPlaceholders = reviewerIds.map(() => "?").join(",");

      // 2. Fetch all businesses reviewed by those users in the 90-day window
      const clusterRs = await db.execute({
        sql: `SELECT id, userId, authorName, placeId, placeName, createdAt, created_at_ms, data
              FROM videoReviews
              WHERE userId IN (${userPlaceholders})`,
        args: reviewerIds,
      });

      const candidatePlaceIds = Array.from(
        new Set((clusterRs.rows as any[]).map((r) => String(r.placeId || "")).filter(Boolean))
      );
      const clusterPlaceMap = await fetchPlaceMetaMap(db, candidatePlaceIds);

      // Map: businessId -> Set of overlapping userIds (physical places only)
      const bizToUsers = new Map<string, Set<string>>();
      const bizNameMap = new Map<string, { name: string; city?: string | null; country?: string | null }>();
      const reviewsByUserAndBiz: Array<{
        id: string;
        userId: string;
        businessId: string;
      }> = [];

      for (const r of clusterRs.rows as any[]) {
        const ms = parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null);
        if (ms < cutoffMs) continue;
        const pid = String(r.placeId || "");
        const uid = String(r.userId || "");
        if (!pid || !uid) continue;

        const pMeta = extractReviewCoordsAndMeta(r, clusterPlaceMap);
        if (pMeta.entityType !== "physical_place") continue;

        if (!bizToUsers.has(pid)) bizToUsers.set(pid, new Set());
        bizToUsers.get(pid)!.add(uid);
        bizNameMap.set(pid, {
          name: pMeta.businessName,
          city: pMeta.city,
          country: pMeta.country,
        });
        reviewsByUserAndBiz.push({ id: String(r.id), userId: uid, businessId: pid });
      }

      // 3. Identify businesses reviewed by >= 3 users from this exact cohort
      const sharedBusinessIds: string[] = [];
      for (const [pid, usersSet] of bizToUsers.entries()) {
        if (usersSet.size >= 3) {
          sharedBusinessIds.push(pid);
        }
      }

      if (sharedBusinessIds.length >= 3) {
        // Count how many of the shared businesses each reviewer participated in
        const userSharedCount = new Map<string, number>();
        for (const pid of sharedBusinessIds) {
          for (const uid of bizToUsers.get(pid)!) {
            userSharedCount.set(uid, (userSharedCount.get(uid) || 0) + 1);
          }
        }

        const coreRingUsers = Array.from(userSharedCount.entries())
          .filter(([, count]) => count >= 3)
          .sort((a, b) => b[1] - a[1]);

        if (coreRingUsers.length >= 3) {
          const coreUserSet = new Set(coreRingUsers.map(([uid]) => uid));
          const sharedBizSet = new Set(sharedBusinessIds);

          const proof: ReviewerRingProof = {
            kind: "reviewer_ring_overlap",
            sharedBusinessCount: sharedBusinessIds.length,
            overlappingReviewerCount: coreRingUsers.length,
            windowDays,
            sharedBusinesses: sharedBusinessIds.slice(0, 10).map((pid) => {
              const meta = bizNameMap.get(pid);
              const sharedCount = Array.from(bizToUsers.get(pid) || []).filter((u) =>
                coreUserSet.has(u)
              ).length;
              return {
                businessId: pid,
                businessName: meta?.name || "Business",
                city: meta?.city || null,
                country: meta?.country || null,
                sharedReviewerCount: sharedCount,
              };
            }),
            overlappingReviewers: coreRingUsers.slice(0, 12).map(([uid, count]) => ({
              userId: uid,
              handle: businessReviewers.get(uid) || sanitizePublicHandle(null, uid),
              reviewCountInCluster: count,
            })),
            summaryText: `${coreRingUsers.length} accounts reviewed the exact same ${sharedBusinessIds.length} physical businesses within ${windowDays} days.`,
          };

          // Retroactively batch-flag every review in the overlapping cluster
          for (const item of reviewsByUserAndBiz) {
            if (coreUserSet.has(item.userId) && sharedBizSet.has(item.businessId)) {
              const flag = await upsertIntegrityFlag(db, {
                id: `flag_ring_${item.id}`,
                reviewId: item.id,
                userId: item.userId,
                businessId: item.businessId,
                flagType: "reviewer_ring_overlap",
                severity: "exclude",
                proof,
              });
              if (item.id === input.id) createdFlags.push(flag);
              affectedReviewIds.add(item.id);
              affectedBusinessIds.add(item.businessId);
            }
          }
        }
      }
    }
  }

  // =========================================================================
  // RULE C: Inorganic Velocity Bursts (24h/72h Spike vs 30-day Baseline)
  // =========================================================================
  if (input.businessId) {
    const bizAllRs = await db.execute({
      sql: `SELECT id, userId, rating, createdAt, created_at_ms
            FROM videoReviews
            WHERE placeId = ?`,
      args: [input.businessId],
    });

    const reviews = (bizAllRs.rows as any[]).map((r) => ({
      id: String(r.id),
      userId: String(r.userId || ""),
      rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
      ms: parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null),
    }));

    const dayMs = 24 * 60 * 60 * 1000;
    const cutoff24h = reviewCreatedMs - dayMs;
    const cutoff72h = reviewCreatedMs - 3 * dayMs;
    const cutoff30d = reviewCreatedMs - 30 * dayMs;

    const in24h = reviews.filter((r) => r.ms >= cutoff24h && r.ms <= reviewCreatedMs + 60000);
    const in72h = reviews.filter((r) => r.ms >= cutoff72h && r.ms <= reviewCreatedMs + 60000);
    const priorBaseline = reviews.filter((r) => r.ms >= cutoff30d && r.ms < cutoff72h);

    // Conservative floor of 0.25 reviews/day prevents false flags on quiet businesses with 1–2 reviews
    const baselineDailyAvg = Math.max(0.25, priorBaseline.length / 27);
    const rate24h = in24h.length;
    const rate72hPerDay = in72h.length / 3;

    const mult24h = rate24h / baselineDailyAvg;
    const mult72h = rate72hPerDay / baselineDailyAvg;

    const trigger24h = in24h.length >= 5 && mult24h >= 5;
    const trigger72h = !trigger24h && in72h.length >= 7 && mult72h >= 5;

    if (trigger24h || trigger72h) {
      const burstReviews = trigger24h ? in24h : in72h;
      const burstWindowHours = trigger24h ? 24 : 72;
      const multiplier = Math.round((trigger24h ? mult24h : mult72h) * 10) / 10;

      const starBreakdown: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
      let extremeCount = 0;
      for (const r of burstReviews) {
        starBreakdown[String(r.rating)] = (starBreakdown[String(r.rating)] || 0) + 1;
        if (r.rating === 1 || r.rating === 5) extremeCount++;
      }
      const extremeRatio = burstReviews.length > 0 ? extremeCount / burstReviews.length : 0;

      // Build 10 daily buckets ending on the burst day for pure-SVG mini spike chart
      const buckets: VelocityBurstBucket[] = [];
      for (let offset = 9; offset >= 0; offset--) {
        const bucketEnd = reviewCreatedMs - offset * dayMs;
        const bucketStart = bucketEnd - dayMs;
        const count = reviews.filter((r) => r.ms > bucketStart && r.ms <= bucketEnd).length;
        const dt = new Date(bucketEnd);
        const dateKey = dt.toISOString().slice(0, 10);
        const label = dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const isBurstWindow = trigger24h ? offset === 0 : offset <= 2;
        buckets.push({ label, dateKey, count, isBurstWindow });
      }

      const severity: IntegritySeverity =
        (extremeRatio >= 0.8 && burstReviews.length >= 5) ||
        (burstReviews.length >= 6 && multiplier >= 8)
          ? "exclude"
          : "warning";

      const proof: VelocityBurstProof = {
        kind: "velocity_burst",
        businessId: input.businessId,
        businessName: input.businessName,
        burstWindowHours,
        burstReviewCount: burstReviews.length,
        baselineDailyAvg: Math.round(baselineDailyAvg * 100) / 100,
        multiplier,
        extremeRatingCount: extremeCount,
        extremeRatingRatio: Math.round(extremeRatio * 100),
        starBreakdown,
        buckets,
        summaryText: `${burstReviews.length} reviews arrived within ${burstWindowHours}h (${multiplier}x the 30-day baseline of ${Math.round(baselineDailyAvg * 10) / 10}/day, with ${Math.round(extremeRatio * 100)}% 1★/5★ ratings).`,
      };

      // Retroactively batch-flag all reviews in the detected burst window
      for (const br of burstReviews) {
        const flag = await upsertIntegrityFlag(db, {
          id: `flag_burst_${br.id}`,
          reviewId: br.id,
          userId: br.userId,
          businessId: input.businessId,
          flagType: "velocity_burst",
          severity,
          proof,
        });
        if (br.id === input.id) createdFlags.push(flag);
        affectedReviewIds.add(br.id);
      }
      affectedBusinessIds.add(input.businessId);
    }
  }

  // =========================================================================
  // Consolidate statuses for all affected reviews + recompute business summaries
  // =========================================================================
  const updatedReviewStatuses: Array<{
    reviewId: string;
    integrityStatus: IntegrityStatus;
    integrityRiskScore: number;
  }> = [];

  for (const rid of affectedReviewIds) {
    const statusRes = await recalculateReviewIntegrityStatus(db, rid);
    updatedReviewStatuses.push(statusRes);
  }

  const updatedBusinessSummaries: BusinessIntegritySummary[] = [];
  for (const bid of affectedBusinessIds) {
    const summary = await recomputeBusinessIntegritySummary(db, bid);
    updatedBusinessSummaries.push(summary);
  }

  const primary = updatedReviewStatuses.find((r) => r.reviewId === input.id) || {
    reviewId: input.id,
    integrityStatus: "standard" as IntegrityStatus,
    integrityRiskScore: 0,
  };

  return {
    reviewId: input.id,
    integrityStatus: primary.integrityStatus,
    integrityRiskScore: primary.integrityRiskScore,
    flags: createdFlags,
    updatedReviewStatuses,
    updatedBusinessSummaries,
  };
}

/**
 * Fetches cached integrity flags and appeals for a single review (instant Proof Drawer read).
 */
export async function getReviewIntegrityDetails(
  db: Client,
  reviewId: string
): Promise<{
  reviewId: string;
  businessId: string | null;
  businessName: string | null;
  userId: string | null;
  authorHandle: string | null;
  rating: number | null;
  createdAt: string | null;
  integrityStatus: IntegrityStatus;
  integrityRiskScore: number;
  flags: ReviewIntegrityFlag[];
  appeals: IntegrityAppeal[];
}> {
  const revRs = await db.execute({
    sql: `SELECT id, placeId, placeName, userId, authorName, rating, createdAt, integrity_status, integrity_risk_score
          FROM videoReviews WHERE id = ?`,
    args: [reviewId],
  });
  const rev = revRs.rows[0] as any;

  const flagsRs = await db.execute({
    sql: `SELECT id, review_id, user_id, business_id, flag_type, severity, proof_json, created_at
          FROM review_integrity_flags
          WHERE review_id = ?
          ORDER BY created_at DESC`,
    args: [reviewId],
  });

  const flags: ReviewIntegrityFlag[] = [];
  for (const row of flagsRs.rows as any[]) {
    const proof = safeParseJson<IntegrityProofPayload>(row.proof_json);
    if (!proof) continue;
    flags.push({
      id: String(row.id),
      review_id: String(row.review_id),
      user_id: String(row.user_id),
      business_id: String(row.business_id),
      flag_type: String(row.flag_type) as IntegrityFlagType,
      severity: String(row.severity) as IntegritySeverity,
      proof,
      created_at: String(row.created_at || ""),
    });
  }

  const appealsRs = await db.execute({
    sql: `SELECT id, flag_id, review_id, user_id, note, status, created_at
          FROM integrity_appeals
          WHERE review_id = ?
          ORDER BY created_at DESC`,
    args: [reviewId],
  });

  const appeals: IntegrityAppeal[] = (appealsRs.rows as any[]).map((r) => ({
    id: String(r.id),
    flag_id: String(r.flag_id),
    review_id: String(r.review_id),
    user_id: String(r.user_id),
    note: String(r.note),
    status: (r.status === "reviewed" ? "reviewed" : "open") as "open" | "reviewed",
    created_at: String(r.created_at || ""),
  }));

  return {
    reviewId,
    businessId: rev?.placeId ? String(rev.placeId) : flags[0]?.business_id || null,
    businessName: rev?.placeName ? String(rev.placeName) : null,
    userId: rev?.userId ? String(rev.userId) : flags[0]?.user_id || null,
    authorHandle: rev ? sanitizePublicHandle(rev.authorName, rev.userId) : null,
    rating: rev?.rating != null ? Math.min(5, Math.max(1, Math.round(Number(rev.rating)))) : null,
    createdAt: rev?.createdAt ? String(rev.createdAt) : null,
    integrityStatus: (rev?.integrity_status as IntegrityStatus) || "standard",
    integrityRiskScore: Number(rev?.integrity_risk_score || 0),
    flags,
    appeals,
  };
}

/**
 * Fetches business integrity summary + 12-week activity series for the pure-SVG Business Activity Chart.
 */
export async function getBusinessIntegrityDetails(
  db: Client,
  businessId: string
): Promise<BusinessIntegritySummary> {
  let summaryRs = await db.execute({
    sql: `SELECT * FROM business_integrity_summary WHERE business_id = ?`,
    args: [businessId],
  });

  let summary: BusinessIntegritySummary;
  if (summaryRs.rows.length === 0) {
    summary = await recomputeBusinessIntegritySummary(db, businessId);
  } else {
    const r = summaryRs.rows[0] as any;
    summary = {
      businessId,
      activeAlertType: (r.active_alert_type as IntegrityFlagType) || null,
      countedReviewCount: Number(r.counted_review_count || 0),
      excludedReviewCount: Number(r.excluded_review_count || 0),
      flaggedSoftCount: Number(r.flagged_soft_count || 0),
      isolatedAvgRating: Number(r.isolated_avg_rating || 0),
      totalReviewCount: Number(r.counted_review_count || 0) + Number(r.excluded_review_count || 0),
      burstSummary: safeParseJson<VelocityBurstProof>(r.burst_summary_json),
      overlapSummary: safeParseJson<ReviewerRingProof>(r.overlap_summary_json),
      updatedAt: String(r.updated_at || new Date().toISOString()),
    };
  }

  // Build 12-week activity histogram from indexed place reviews
  const reviewsRs = await db.execute({
    sql: `SELECT id, createdAt, created_at_ms, integrity_status
          FROM videoReviews WHERE placeId = ?`,
    args: [businessId],
  });

  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const now = Date.now();
  const points: BusinessActivityPoint[] = [];

  const parsedReviews = (reviewsRs.rows as any[]).map((r) => ({
    ms: parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null),
    status: String(r.integrity_status || "standard"),
  }));

  for (let w = 11; w >= 0; w--) {
    const endMs = now - w * weekMs;
    const startMs = endMs - weekMs;
    const inWeek = parsedReviews.filter((r) => r.ms > startMs && r.ms <= endMs);
    const flaggedCount = inWeek.filter((r) => r.status !== "standard").length;
    const countedCount = inWeek.filter((r) => r.status !== "excluded_from_score").length;
    const dt = new Date(startMs);
    points.push({
      weekStart: dt.toISOString().slice(0, 10),
      label: dt.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      totalCount: inWeek.length,
      countedCount,
      flaggedCount,
      isBurstSpike: flaggedCount >= 3 || (summary.activeAlertType === "velocity_burst" && w === 0 && inWeek.length >= 5),
    });
  }

  summary.activitySeries = points;
  return summary;
}

/**
 * Fetches chronological public Activity Timeline, footprint metrics, Top Cities/Countries breakdown,
 * and consecutive 24h distance/time connectors for a reviewer profile.
 */
export async function getUserIntegrityTimeline(
  db: Client,
  userIdentifier: string
): Promise<UserIntegrityTimelineResponse> {
  const cleanId = String(userIdentifier || "").trim();

  // Match user profile by id, name/handle, or email (never returning email!)
  const userRs = await db.execute({
    sql: `SELECT id, name, home_city, home_country, data
          FROM users
          WHERE id = ? OR LOWER(name) = LOWER(?) OR LOWER(email) = LOWER(?)
          LIMIT 1`,
    args: [cleanId, cleanId, cleanId],
  });
  const userRow = userRs.rows[0] as any;
  const userData = safeParseJson<any>(userRow?.data);

  const resolvedUserId = userRow?.id ? String(userRow.id) : cleanId;
  const homeCity = userRow?.home_city || userData?.homeCity || userData?.home_city || null;
  const homeCountry = userRow?.home_country || userData?.homeCountry || userData?.home_country || null;
  const passkeyVerified = Boolean(userData?.passkeyProtected || userData?.isVerified);

  // Match reviews by userId OR authorName handle (safe parameterized query)
  const reviewsRs = await db.execute({
    sql: `SELECT id, placeId, placeName, authorName, userId, rating, thumbnailUrl, createdAt, created_at_ms, integrity_status, integrity_risk_score, data
          FROM videoReviews
          WHERE userId = ? OR LOWER(authorName) = LOWER(?)
          ORDER BY COALESCE(created_at_ms, 0) DESC, createdAt DESC
          LIMIT 150`,
    args: [resolvedUserId, cleanId],
  });

  const rows = reviewsRs.rows as any[];
  const placeIds = rows.map((r) => String(r.placeId || "")).filter(Boolean);
  const placeMap = await fetchPlaceMetaMap(db, placeIds);

  // Load flags for all reviews in one batched query
  const reviewIds = rows.map((r) => String(r.id)).filter(Boolean);
  const flagsByReview = new Map<string, ReviewIntegrityFlag[]>();
  if (reviewIds.length > 0) {
    const placeholders = reviewIds.map(() => "?").join(",");
    const flagsRs = await db.execute({
      sql: `SELECT id, review_id, user_id, business_id, flag_type, severity, proof_json, created_at
            FROM review_integrity_flags
            WHERE review_id IN (${placeholders})`,
      args: reviewIds,
    });

    for (const f of flagsRs.rows as any[]) {
      const proof = safeParseJson<IntegrityProofPayload>(f.proof_json);
      if (!proof) continue;
      const rid = String(f.review_id);
      if (!flagsByReview.has(rid)) flagsByReview.set(rid, []);
      flagsByReview.get(rid)!.push({
        id: String(f.id),
        review_id: rid,
        user_id: String(f.user_id),
        business_id: String(f.business_id),
        flag_type: String(f.flag_type) as IntegrityFlagType,
        severity: String(f.severity) as IntegritySeverity,
        proof,
        created_at: String(f.created_at || ""),
      });
    }
  }

  // Sort strictly descending by numeric timestamp
  const enriched: UserTimelineEntry[] = rows
    .map((r) => {
      const meta = extractReviewCoordsAndMeta(r, placeMap);
      const ms = parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null);
      const parsed = safeParseJson<any>(r.data);
      return {
        reviewId: String(r.id),
        businessId: String(r.placeId || ""),
        businessName: meta.businessName,
        entityType: meta.entityType,
        city: meta.city,
        country: meta.country,
        latitude: meta.latitude,
        longitude: meta.longitude,
        rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
        thumbnailUrl: String(r.thumbnailUrl || parsed?.photoUrl || parsed?.thumbnailUrl || ""),
        createdAt: new Date(ms).toISOString(),
        createdAtMs: ms,
        integrityStatus: (r.integrity_status as IntegrityStatus) || "standard",
        integrityRiskScore: Number(r.integrity_risk_score || 0),
        flags: flagsByReview.get(String(r.id)) || [],
        connectorToPrevious: null as TimelineDistanceConnector | null,
      };
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);

  // Compute consecutive 24h distance/time connectors between physical-place reviews
  for (let i = 0; i < enriched.length - 1; i++) {
    const newer = enriched[i];
    const older = enriched[i + 1];
    if (
      newer.entityType !== "physical_place" ||
      older.entityType !== "physical_place" ||
      newer.businessId === older.businessId ||
      !hasValidCoordinates(newer.latitude, newer.longitude) ||
      !hasValidCoordinates(older.latitude, older.longitude)
    ) {
      continue;
    }

    const elapsedMinutes = Math.max(1, (newer.createdAtMs - older.createdAtMs) / 60000);
    if (elapsedMinutes > 24 * 60) continue;

    const distanceKm = haversineDistanceKm(
      older.latitude!,
      older.longitude!,
      newer.latitude!,
      newer.longitude!
    );
    const impliedSpeedKmh = distanceKm / (elapsedMinutes / 60);
    const isExcludedGap =
      (distanceKm > 300 && elapsedMinutes < 120) ||
      (distanceKm > 1000 && elapsedMinutes < 360) ||
      (distanceKm > 100 && impliedSpeedKmh > 900);
    const isRapidGap =
      isExcludedGap ||
      (distanceKm > 150 && elapsedMinutes < 60) ||
      (distanceKm > 80 && impliedSpeedKmh > 250);

    newer.connectorToPrevious = {
      fromBusinessName: older.businessName,
      toBusinessName: newer.businessName,
      fromCity: older.city,
      toCity: newer.city,
      distanceKm: Math.round(distanceKm),
      distanceMiles: Math.round(distanceKm * KM_TO_MILES),
      elapsedMinutes: Math.round(elapsedMinutes),
      impliedSpeedKmh: Math.round(impliedSpeedKmh),
      isRapidGap,
      isExcludedGap,
    };
  }

  // Compute footprint stats & Top Cities / Countries breakdown
  const citySet = new Set<string>();
  const countrySet = new Set<string>();
  const locationCounter = new Map<string, UserTimelineLocationCount>();
  let activeFlagCount = 0;
  let excludedReviewCount = 0;

  for (const e of enriched) {
    if (e.flags.length > 0) activeFlagCount += e.flags.length;
    if (e.integrityStatus === "excluded_from_score") excludedReviewCount++;

    if (e.city) citySet.add(e.city.toLowerCase());
    if (e.country) countrySet.add(e.country.toLowerCase());

    const locLabel =
      e.city && e.country
        ? `${e.city}, ${e.country}`
        : e.city || e.country || (e.entityType !== "physical_place" ? "Global / Online" : "");

    if (locLabel) {
      const existing = locationCounter.get(locLabel);
      if (existing) {
        existing.count += 1;
      } else {
        locationCounter.set(locLabel, {
          label: locLabel,
          city: e.city,
          country: e.country,
          count: 1,
        });
      }
    }
  }

  const topLocations = Array.from(locationCounter.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const publicHandle = sanitizePublicHandle(
    userRow?.name || rows[0]?.authorName,
    resolvedUserId
  );

  return {
    userId: resolvedUserId,
    handle: publicHandle,
    homeCity,
    homeCountry,
    passkeyVerified,
    totalReviews: enriched.length,
    uniqueCitiesCount: citySet.size,
    uniqueCountriesCount: countrySet.size,
    activeFlagCount,
    excludedReviewCount,
    topLocations,
    entries: enriched,
  };
}
