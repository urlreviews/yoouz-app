import crypto from "crypto";
import type { Client } from "@libsql/client";
import type {
  BusinessActivityPoint,
  BusinessIntegritySummary,
  CoReviewerClusterStatus,
  EntityType,
  HandleHistoryRecord,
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
  VenueMode,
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
  venueMode?: VenueMode | string | null;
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
 * Multi-region / global retail & tech brand domains whose `places` table row often carries
 * corporate headquarters coordinates (e.g., Nike -> Beaverton, OR; Apple -> Cupertino, CA).
 * Customer reviews of these brands MUST NEVER inherit corporate HQ city/coordinates unless
 * the review itself carries explicit branch/store coordinates.
 */
const GLOBAL_CHAIN_OR_BRAND_DOMAINS = new Set([
  "nike.com",
  "adidas.com",
  "zara.com",
  "sephora.com",
  "apple.com",
  "amazon.com",
  "uniqlo.com",
  "hm.com",
  "target.com",
  "walmart.com",
  "ebay.com",
  "etsy.com",
  "shein.com",
  "sony.com",
  "samsung.com",
  "ikea.com",
  "lululemon.com",
  "starbucks.com",
  "dunkindonuts.com",
  "mcdonalds.com",
  "booking.com",
  "airbnb.com",
  "uber.com",
  "spotify.com",
  "netflix.com",
  "louisvuitton.com",
  "gucci.com",
  "dior.com",
  "hilton.com",
  "marriott.com",
  "fourseasons.com",
]);

const IN_STORE_KEYWORDS_RE =
  /\b(in[\s-]?store|mall\s+branch|branch|boutique|flagship|showroom|lobby|dining\s+room|patio|table|barista|cashier|fitting\s+room|tester\s+shelves|waiter|concierge|check[\s-]?in|walked\s+in|stopped\s+by|counter)\b/i;

const ONLINE_ORDER_KEYWORDS_RE =
  /\b(online\s+order|ordered\s+online|straight\s+out\s+of\s+the\s+box|delivered|delivery|shipping|unboxed|unboxing|arrived\s+in|website|app\s+order|checkout|e-?commerce|parcel|package)\b/i;

function normalizeDomainKey(raw?: string | null): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0];
}

export function isGlobalBrandDomain(placeId?: string | null, brandDomain?: string | null): boolean {
  const d1 = normalizeDomainKey(placeId);
  const d2 = normalizeDomainKey(brandDomain);
  return GLOBAL_CHAIN_OR_BRAND_DOMAINS.has(d1) || GLOBAL_CHAIN_OR_BRAND_DOMAINS.has(d2);
}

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
 * overlapping reviewer list, handle history, or activity timeline.
 */
export function sanitizePublicHandle(
  rawName?: string | null,
  rawUserId?: string | null
): string {
  const cleanName = String(rawName || "").trim();
  if (cleanName && !cleanName.includes("@")) {
    return cleanName.slice(0, 48);
  }
  if (cleanName && cleanName.startsWith("@") && !cleanName.slice(1).includes("@")) {
    return cleanName.slice(0, 48);
  }

  const rawId = String(rawUserId || "").trim();
  if (rawId && /^U\/[A-Z0-9]{4,12}$/i.test(rawId)) {
    return rawId.toUpperCase();
  }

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
    const normalized = String(rawIso).includes("T")
      ? String(rawIso)
      : String(rawIso).replace(" ", "T") + "Z";
    const parsed = Date.parse(normalized);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
    const rawParsed = Date.parse(String(rawIso));
    if (Number.isFinite(rawParsed) && rawParsed > 0) return rawParsed;
  }
  return Date.now();
}

export function formatDurationShort(minutes: number): string {
  const rounded = Math.max(1, Math.round(minutes));
  if (rounded < 60) return `${rounded}m`;
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hrs >= 48) {
    const days = Math.floor(hrs / 24);
    const remHrs = hrs % 24;
    return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`;
  }
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function safeParseJson<T>(raw: unknown): T | null {
  if (!raw) return null;
  if (typeof raw === "object") return raw as T;
  if (typeof raw !== "string") return null;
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
  brandDomain: string | null;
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
    const brandDomain = row.brandDomain || parsedData?.brandDomain || null;
    const entityType = classifyEntityType({
      entityType: row.entity_type || parsedData?.entityType || parsedData?.entity_type,
      category: row.category || parsedData?.categoryType || parsedData?.category,
      latitude: lat,
      longitude: lng,
      brandDomain,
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
      brandDomain,
    });
  }
  return map;
}

/**
 * Guard against legacy fake NYC Manhattan default coordinates (40.7128, -74.0060)
 * that were stamped onto non-NYC venues without real coordinates.
 */
function isFakeDefaultCoordinate(
  lat: number | null | undefined,
  lng: number | null | undefined,
  city?: string | null
): boolean {
  if (!hasValidCoordinates(lat, lng)) return true;
  if (Math.abs(lat! - 40.7128) < 0.001 && Math.abs(lng! - -74.006) < 0.001) {
    const c = String(city || "").toLowerCase();
    if (!/new york|manhattan|brooklyn|queens|bronx|nyc/.test(c)) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves physical vs. online venue mode and true location for a review.
 * CRITICAL:
 * - Never copies a reviewer's profile city/country onto a business.
 * - Never inherits a global brand's corporate HQ (e.g., Beaverton, OR for Nike) onto a customer review.
 * - Rejects fake default NYC coordinates (40.7128, -74.0060) on non-NYC venues.
 * - Uses the business's verified venue record as the authoritative source for non-global-chain businesses.
 */
function extractReviewCoordsAndMeta(
  row: any,
  placeMap: Map<string, PlaceMetaRow>
): {
  entityType: EntityType;
  venueMode: VenueMode;
  latitude: number | null;
  longitude: number | null;
  city: string | null;
  country: string | null;
  businessName: string;
} {
  const parsed = safeParseJson<any>(row.data) || (typeof row === "object" ? row : {});
  const placeId = String(row.placeId || parsed?.placeId || "");
  const placeMeta = placeMap.get(placeId);
  const brandDomain = parsed?.brandDomain || placeMeta?.brandDomain || null;
  const globalChain = isGlobalBrandDomain(placeId, brandDomain);

  // Explicit review-level coordinates & city (captured at the actual venue, NOT brand HQ)
  const reviewLat =
    typeof parsed?.placeLatitude === "number"
      ? parsed.placeLatitude
      : typeof parsed?.lat === "number"
      ? parsed.lat
      : null;
  const reviewLng =
    typeof parsed?.placeLongitude === "number"
      ? parsed.placeLongitude
      : typeof parsed?.lng === "number"
      ? parsed.lng
      : null;
  const reviewCity = String(parsed?.placeCity || "").trim() || null;
  const reviewCountry = String(parsed?.placeCountry || "").trim() || null;

  const captionText = `${parsed?.caption || ""} ${parsed?.description || ""} ${parsed?.dishOrItem || ""}`;
  const explicitVenueModeRaw = String(
    row.venue_mode || parsed?.venueMode || parsed?.venue_mode || ""
  )
    .trim()
    .toLowerCase();

  let entityType = classifyEntityType({
    entityType: parsed?.entityType || parsed?.entity_type || placeMeta?.entityType,
    category: parsed?.placeCategory || parsed?.categoryType || placeMeta?.category,
    latitude: globalChain ? reviewLat : reviewLat ?? placeMeta?.latitude ?? null,
    longitude: globalChain ? reviewLng : reviewLng ?? placeMeta?.longitude ?? null,
    brandDomain,
  });

  // Determine `venueMode` ('physical' | 'online') accurately
  let venueMode: VenueMode;
  if (explicitVenueModeRaw === "online") {
    venueMode = "online";
  } else if (explicitVenueModeRaw === "physical") {
    venueMode = "physical";
  } else if (entityType === "website" || entityType === "product" || entityType === "global_brand") {
    venueMode = IN_STORE_KEYWORDS_RE.test(captionText) ? "physical" : "online";
  } else if (globalChain) {
    if (IN_STORE_KEYWORDS_RE.test(captionText) || Boolean(reviewCity) || hasValidCoordinates(reviewLat, reviewLng)) {
      venueMode = "physical";
    } else if (ONLINE_ORDER_KEYWORDS_RE.test(captionText)) {
      venueMode = "online";
    } else {
      venueMode = "online";
    }
  } else {
    venueMode = ONLINE_ORDER_KEYWORDS_RE.test(captionText) && !hasValidCoordinates(reviewLat ?? placeMeta?.latitude, reviewLng ?? placeMeta?.longitude)
      ? "online"
      : "physical";
  }

  if (venueMode === "online") {
    if (entityType === "physical_place") {
      entityType = globalChain ? "global_brand" : "website";
    }
    return {
      entityType,
      venueMode: "online",
      latitude: null,
      longitude: null,
      city: null,
      country: null,
      businessName: String(row.placeName || placeMeta?.name || parsed?.placeName || "Business"),
    };
  }

  // Physical review: NEVER inherit corporate HQ coordinates or HQ city from global brand rows,
  // and NEVER copy a reviewer's profile city onto a business!
  const placeHasVerifiedCoords = !isFakeDefaultCoordinate(
    placeMeta?.latitude,
    placeMeta?.longitude,
    placeMeta?.city
  );
  const reviewHasVerifiedCoords = !isFakeDefaultCoordinate(
    reviewLat,
    reviewLng,
    reviewCity
  );

  // For non-global-chain businesses (e.g. izci.be, lernerandrowe.com), prefer the business's verified venue record
  const lat = globalChain
    ? reviewHasVerifiedCoords
      ? reviewLat
      : null
    : placeHasVerifiedCoords
    ? placeMeta!.latitude
    : reviewHasVerifiedCoords
    ? reviewLat
    : null;

  const lng = globalChain
    ? reviewHasVerifiedCoords
      ? reviewLng
      : null
    : placeHasVerifiedCoords
    ? placeMeta!.longitude
    : reviewHasVerifiedCoords
    ? reviewLng
    : null;

  const cleanPlaceCity =
    placeMeta?.city && placeMeta.city.toLowerCase() !== "online" ? placeMeta.city : null;
  const cleanReviewCity =
    reviewCity && reviewCity.toLowerCase() !== "online" ? reviewCity : null;

  const city = globalChain
    ? cleanReviewCity
    : cleanPlaceCity || cleanReviewCity || null;

  const country = globalChain
    ? reviewCountry || null
    : placeMeta?.country || reviewCountry || null;

  return {
    entityType: "physical_place",
    venueMode: "physical",
    latitude: lat,
    longitude: lng,
    city,
    country,
    businessName: String(row.placeName || placeMeta?.name || parsed?.placeName || "Business"),
  };
}

/**
 * Pure Rule A evaluator: evaluates distance/time gap between two physical-place reviews.
 * Triggered ONLY when both reviews are physical and carry valid coordinates.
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
  if (distanceKm < 1) return null;

  const distanceMiles = distanceKm * KM_TO_MILES;
  const impliedSpeedKmh = distanceKm / (elapsedMinutes / 60);

  const isExclude =
    (distanceKm > 800 && elapsedMinutes < 120) ||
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

/**
 * Records a public handle change into BunnyDB `handle_history` whenever a user renames their handle.
 * Never logs email addresses.
 */
export async function recordHandleChange(
  db: Client,
  userId: string,
  previousHandle: string,
  newHandle: string
): Promise<HandleHistoryRecord | null> {
  const cleanUid = String(userId || "").trim();
  const prevClean = sanitizePublicHandle(previousHandle, cleanUid);
  const nextClean = sanitizePublicHandle(newHandle, cleanUid);

  if (!cleanUid || !prevClean || !nextClean) return null;
  if (prevClean.replace(/^@+/, "").toLowerCase() === nextClean.replace(/^@+/, "").toLowerCase()) {
    return null;
  }

  const id = `hh_${crypto.randomBytes(8).toString("hex")}`;
  const nowIso = new Date().toISOString();
  await db.execute({
    sql: `INSERT INTO handle_history (id, user_id, previous_handle, new_handle, changed_at)
          VALUES (?, ?, ?, ?, ?)`,
    args: [id, cleanUid, prevClean, nextClean, nowIso],
  });

  return {
    id,
    userId: cleanUid,
    previousHandle: prevClean,
    newHandle: nextClean,
    changedAt: nowIso,
  };
}

export async function getHandleHistoryForUser(
  db: Client,
  userId: string
): Promise<HandleHistoryRecord[]> {
  if (!userId) return [];
  try {
    const rs = await db.execute({
      sql: `SELECT id, user_id, previous_handle, new_handle, changed_at
            FROM handle_history
            WHERE user_id = ?
            ORDER BY changed_at ASC`,
      args: [userId],
    });
    return (rs.rows as any[]).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      previousHandle: sanitizePublicHandle(r.previous_handle, r.user_id),
      newHandle: sanitizePublicHandle(r.new_handle, r.user_id),
      changedAt: String(r.changed_at || ""),
    }));
  } catch {
    return [];
  }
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
 * Checks BunnyDB for synchronized Co-Reviewer Overlap Clusters ("Same People, Same Businesses, Same Time"):
 * - Condition 1 (Synchronized 72h Cluster): >= 3 distinct accounts reviewed >= 2 of the same businesses within 72 hours.
 * - Condition 2 (Multi-Business Overlap): >= 3 distinct accounts reviewed >= 3 of the same physical businesses within 90 days.
 */
export async function detectCoReviewerClusterForUser(
  db: Client,
  userId: string
): Promise<CoReviewerClusterStatus> {
  const cleanResult: CoReviewerClusterStatus = {
    detected: false,
    overlappingAccountCount: 0,
    sharedBusinessCount: 0,
    windowHours: 72,
    sharedBusinesses: [],
    overlappingReviewers: [],
    summaryText: "No coordinated cluster detected",
  };
  if (!userId) return cleanResult;

  try {
    // 1. Check cached reviewer_ring_overlap flags first for instant O(1) read
    const cachedRs = await db.execute({
      sql: `SELECT proof_json FROM review_integrity_flags
            WHERE user_id = ? AND flag_type = 'reviewer_ring_overlap'
            ORDER BY created_at DESC LIMIT 1`,
      args: [userId],
    });
    if (cachedRs.rows.length > 0) {
      const proof = safeParseJson<ReviewerRingProof>((cachedRs.rows[0] as any).proof_json);
      if (proof && proof.overlappingReviewerCount >= 3) {
        return {
          detected: true,
          overlappingAccountCount: proof.overlappingReviewerCount,
          sharedBusinessCount: proof.sharedBusinessCount,
          windowHours: proof.windowDays <= 3 ? 72 : proof.windowDays * 24,
          sharedBusinesses: proof.sharedBusinesses,
          overlappingReviewers: proof.overlappingReviewers,
          summaryText: proof.summaryText,
        };
      }
    }

    // 2. Live BunnyDB 72h / 90d synchronized overlap query
    const userRevsRs = await db.execute({
      sql: `SELECT placeId, placeName, createdAt, created_at_ms
            FROM videoReviews WHERE userId = ? LIMIT 80`,
      args: [userId],
    });
    if (userRevsRs.rows.length < 2) return cleanResult;

    const userPlaceIds = Array.from(
      new Set((userRevsRs.rows as any[]).map((r) => String(r.placeId || "")).filter(Boolean))
    );
    if (userPlaceIds.length < 2) return cleanResult;

    const placeholders = userPlaceIds.map(() => "?").join(",");
    const peerRs = await db.execute({
      sql: `SELECT id, userId, authorName, placeId, placeName, createdAt, created_at_ms
            FROM videoReviews WHERE placeId IN (${placeholders})`,
      args: userPlaceIds,
    });

    const userBizTime = new Map<string, number>();
    for (const r of userRevsRs.rows as any[]) {
      const pid = String(r.placeId || "");
      const ms = parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null);
      if (pid) userBizTime.set(pid, ms);
    }

    const window72hMs = 72 * 60 * 60 * 1000;
    const peerSyncBizMap = new Map<string, Set<string>>();
    const peerAnyBizMap = new Map<string, Set<string>>();
    const peerHandleMap = new Map<string, string>();
    const bizNameMap = new Map<string, string>();

    for (const r of peerRs.rows as any[]) {
      const uid = String(r.userId || "").trim();
      const pid = String(r.placeId || "").trim();
      if (!uid || !pid) continue;
      bizNameMap.set(pid, String(r.placeName || pid));
      if (!peerHandleMap.has(uid)) peerHandleMap.set(uid, sanitizePublicHandle(r.authorName, uid));

      if (!peerAnyBizMap.has(uid)) peerAnyBizMap.set(uid, new Set());
      peerAnyBizMap.get(uid)!.add(pid);

      const uMs = userBizTime.get(pid);
      const pMs = parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null);
      if (uMs && Math.abs(pMs - uMs) <= window72hMs) {
        if (!peerSyncBizMap.has(uid)) peerSyncBizMap.set(uid, new Set());
        peerSyncBizMap.get(uid)!.add(pid);
      }
    }

    // Condition 1: >= 3 accounts (including target) share >= 2 businesses within 72 hours
    const syncMembers = Array.from(peerSyncBizMap.entries()).filter(([, set]) => set.size >= 2);
    if (syncMembers.length >= 3) {
      const sharedBizCounts = new Map<string, number>();
      for (const [, bizSet] of syncMembers) {
        for (const pid of bizSet) {
          sharedBizCounts.set(pid, (sharedBizCounts.get(pid) || 0) + 1);
        }
      }
      const qualifiedBiz = Array.from(sharedBizCounts.entries()).filter(([, c]) => c >= 3);
      if (qualifiedBiz.length >= 2) {
        return {
          detected: true,
          overlappingAccountCount: syncMembers.length,
          sharedBusinessCount: qualifiedBiz.length,
          windowHours: 72,
          sharedBusinesses: qualifiedBiz.map(([pid, count]) => ({
            businessId: pid,
            businessName: bizNameMap.get(pid) || pid,
            sharedReviewerCount: count,
          })),
          overlappingReviewers: syncMembers.map(([uid, bizSet]) => ({
            userId: uid,
            handle: peerHandleMap.get(uid) || sanitizePublicHandle(null, uid),
            reviewCountInCluster: bizSet.size,
          })),
          summaryText: `${syncMembers.length} accounts reviewed ${qualifiedBiz.length} of the same businesses within a 72-hour window.`,
        };
      }
    }

    // Condition 2: >= 3 accounts share >= 3 businesses overall
    const broadMembers = Array.from(peerAnyBizMap.entries()).filter(([, set]) => set.size >= 3);
    if (broadMembers.length >= 3) {
      const sharedBizCounts = new Map<string, number>();
      for (const [, bizSet] of broadMembers) {
        for (const pid of bizSet) {
          sharedBizCounts.set(pid, (sharedBizCounts.get(pid) || 0) + 1);
        }
      }
      const qualifiedBiz = Array.from(sharedBizCounts.entries()).filter(([, c]) => c >= 3);
      if (qualifiedBiz.length >= 3) {
        return {
          detected: true,
          overlappingAccountCount: broadMembers.length,
          sharedBusinessCount: qualifiedBiz.length,
          windowHours: 90 * 24,
          sharedBusinesses: qualifiedBiz.map(([pid, count]) => ({
            businessId: pid,
            businessName: bizNameMap.get(pid) || pid,
            sharedReviewerCount: count,
          })),
          overlappingReviewers: broadMembers.map(([uid, bizSet]) => ({
            userId: uid,
            handle: peerHandleMap.get(uid) || sanitizePublicHandle(null, uid),
            reviewCountInCluster: bizSet.size,
          })),
          summaryText: `${broadMembers.length} accounts reviewed the exact same ${qualifiedBiz.length} businesses.`,
        };
      }
    }
  } catch {}

  return cleanResult;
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
    hasSixtyMinuteSpike: Boolean(burstSummary && burstSummary.burstWindowHours <= 1),
    clusterStatus: overlapSummary
      ? {
          detected: true,
          overlappingAccountCount: overlapSummary.overlappingReviewerCount,
          sharedBusinessCount: overlapSummary.sharedBusinessCount,
          windowHours: overlapSummary.windowDays <= 3 ? 72 : overlapSummary.windowDays * 24,
          sharedBusinesses: overlapSummary.sharedBusinesses,
          overlappingReviewers: overlapSummary.overlappingReviewers,
          summaryText: overlapSummary.summaryText,
        }
      : {
          detected: false,
          overlappingAccountCount: 0,
          sharedBusinessCount: 0,
          windowHours: 72,
          sharedBusinesses: [],
          overlappingReviewers: [],
          summaryText: "No coordinated cluster detected",
        },
    updatedAt: nowIso,
  };
}

/**
 * Main write-time pattern detection entry point.
 * Runs Rules A (Impossible Travel), B (Synchronized 72h & Multi-Business Co-Reviewer Overlap),
 * and C (60-minute & 24h/72h Velocity Bursts), applies retroactive batch updates,
 * and returns updated review statuses & isolated business summaries.
 */
export async function evaluateReviewIntegrityOnWrite(
  db: Client,
  input: ReviewWriteInput
): Promise<IntegrityEvaluationResult> {
  const reviewCreatedMs = parseTimestampMs(input.createdAt, input.createdAtMs);
  const affectedReviewIds = new Set<string>([input.id]);
  const affectedBusinessIds = new Set<string>([input.businessId]);
  const createdFlags: ReviewIntegrityFlag[] = [];

  const placeMap = await fetchPlaceMetaMap(db, [input.businessId]);
  const targetPlace = placeMap.get(input.businessId);
  const globalChain = isGlobalBrandDomain(input.businessId, targetPlace?.brandDomain);

  const targetLat = globalChain
    ? hasValidCoordinates(input.latitude, input.longitude)
      ? input.latitude!
      : null
    : input.latitude ?? targetPlace?.latitude ?? null;
  const targetLng = globalChain
    ? hasValidCoordinates(input.latitude, input.longitude)
      ? input.longitude!
      : null
    : input.longitude ?? targetPlace?.longitude ?? null;
  const targetCity = globalChain ? input.city ?? null : input.city ?? targetPlace?.city ?? null;
  const targetCountry = globalChain
    ? input.country ?? null
    : input.country ?? targetPlace?.country ?? null;

  const targetEntityType = classifyEntityType({
    entityType: input.entityType ?? targetPlace?.entityType,
    category: input.category ?? targetPlace?.category,
    latitude: targetLat,
    longitude: targetLng,
    brandDomain: targetPlace?.brandDomain,
  });

  const resolvedVenueMode: VenueMode =
    String(input.venueMode || "").toLowerCase() === "online"
      ? "online"
      : String(input.venueMode || "").toLowerCase() === "physical"
      ? "physical"
      : targetEntityType !== "physical_place" || (globalChain && !hasValidCoordinates(targetLat, targetLng) && !targetCity)
      ? "online"
      : "physical";

  try {
    await db.execute({
      sql: `UPDATE videoReviews SET created_at_ms = COALESCE(created_at_ms, ?), venue_mode = ? WHERE id = ?`,
      args: [reviewCreatedMs, resolvedVenueMode, input.id],
    });
  } catch {}

  // =========================================================================
  // RULE A: Impossible Travel (strictly physical reviews with valid coordinates)
  // =========================================================================
  if (
    resolvedVenueMode === "physical" &&
    targetEntityType === "physical_place" &&
    hasValidCoordinates(targetLat, targetLng) &&
    input.userId
  ) {
    const windowMs = 24 * 60 * 60 * 1000;
    const minMs = reviewCreatedMs - windowMs;
    const maxMs = reviewCreatedMs + windowMs;

    const userReviewsRs = await db.execute({
      sql: `SELECT id, placeId, placeName, createdAt, created_at_ms, venue_mode, data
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
      if (peerMeta.venueMode !== "physical" || peerMeta.entityType !== "physical_place") continue;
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
  // RULE B: Co-Reviewer Overlap Cluster ("Same People, Same Businesses, Same Time")
  // Triggered when:
  //   (1) >= 3 accounts review >= 2 of the same businesses within 72 hours, OR
  //   (2) >= 3 accounts review >= 3 of the same physical businesses within 90 days
  // =========================================================================
  if (input.businessId && !globalChain) {
    const window90dMs = 90 * 24 * 60 * 60 * 1000;
    const window72hMs = 72 * 60 * 60 * 1000;
    const cutoff90d = reviewCreatedMs - window90dMs;

    const bizReviewsRs = await db.execute({
      sql: `SELECT id, userId, authorName, placeId, placeName, createdAt, created_at_ms
            FROM videoReviews
            WHERE placeId = ?`,
      args: [input.businessId],
    });

    const businessReviewers = new Map<string, string>();
    const businessReviewerTime = new Map<string, number>();
    for (const r of bizReviewsRs.rows as any[]) {
      const ms = parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null);
      if (ms < cutoff90d) continue;
      const uid = String(r.userId || "").trim();
      if (!uid) continue;
      if (!businessReviewers.has(uid)) {
        businessReviewers.set(uid, sanitizePublicHandle(r.authorName, uid));
      }
      businessReviewerTime.set(uid, ms);
    }

    if (businessReviewers.size >= 3) {
      const reviewerIds = Array.from(businessReviewers.keys()).slice(0, 60);
      const userPlaceholders = reviewerIds.map(() => "?").join(",");

      const clusterRs = await db.execute({
        sql: `SELECT id, userId, authorName, placeId, placeName, createdAt, created_at_ms, venue_mode, data
              FROM videoReviews
              WHERE userId IN (${userPlaceholders})`,
        args: reviewerIds,
      });

      const candidatePlaceIds = Array.from(
        new Set((clusterRs.rows as any[]).map((r) => String(r.placeId || "")).filter(Boolean))
      );
      const clusterPlaceMap = await fetchPlaceMetaMap(db, candidatePlaceIds);

      const bizToUsers90d = new Map<string, Set<string>>();
      const bizToUsers72h = new Map<string, Set<string>>();
      const bizNameMap = new Map<string, { name: string; city?: string | null; country?: string | null }>();
      const reviewsByUserAndBiz: Array<{
        id: string;
        userId: string;
        businessId: string;
        ms: number;
      }> = [];

      for (const r of clusterRs.rows as any[]) {
        const ms = parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null);
        if (ms < cutoff90d) continue;
        const pid = String(r.placeId || "");
        const uid = String(r.userId || "");
        if (!pid || !uid) continue;

        const pMeta = extractReviewCoordsAndMeta(r, clusterPlaceMap);
        if (pMeta.entityType !== "physical_place" && isGlobalBrandDomain(pid, clusterPlaceMap.get(pid)?.brandDomain)) {
          continue;
        }

        if (!bizToUsers90d.has(pid)) bizToUsers90d.set(pid, new Set());
        bizToUsers90d.get(pid)!.add(uid);

        if (Math.abs(reviewCreatedMs - ms) <= window72hMs) {
          if (!bizToUsers72h.has(pid)) bizToUsers72h.set(pid, new Set());
          bizToUsers72h.get(pid)!.add(uid);
        }

        bizNameMap.set(pid, {
          name: pMeta.businessName,
          city: pMeta.city,
          country: pMeta.country,
        });
        reviewsByUserAndBiz.push({ id: String(r.id), userId: uid, businessId: pid, ms });
      }

      // Check 72h synchronized overlap (>= 3 accounts x >= 2 businesses) first, then 90d (>= 3 accounts x >= 3 businesses)
      const shared72hBiz = Array.from(bizToUsers72h.entries())
        .filter(([, uSet]) => uSet.size >= 3)
        .map(([pid]) => pid);
      const shared90dBiz = Array.from(bizToUsers90d.entries())
        .filter(([, uSet]) => uSet.size >= 3)
        .map(([pid]) => pid);

      const is72hSyncTrigger = shared72hBiz.length >= 2;
      const is90dTrigger = shared90dBiz.length >= 3;

      if (is72hSyncTrigger || is90dTrigger) {
        const activeBizIds = is90dTrigger ? shared90dBiz : shared72hBiz;
        const activeBizToUsers = is90dTrigger ? bizToUsers90d : bizToUsers72h;
        const minBizPerUser = is90dTrigger ? 3 : 2;
        const windowDays = is90dTrigger ? 90 : 3;

        const userSharedCount = new Map<string, number>();
        for (const pid of activeBizIds) {
          for (const uid of activeBizToUsers.get(pid) || []) {
            userSharedCount.set(uid, (userSharedCount.get(uid) || 0) + 1);
          }
        }

        const coreRingUsers = Array.from(userSharedCount.entries())
          .filter(([, count]) => count >= minBizPerUser)
          .sort((a, b) => b[1] - a[1]);

        if (coreRingUsers.length >= 3) {
          const coreUserSet = new Set(coreRingUsers.map(([uid]) => uid));
          const sharedBizSet = new Set(activeBizIds);

          const proof: ReviewerRingProof = {
            kind: "reviewer_ring_overlap",
            sharedBusinessCount: activeBizIds.length,
            overlappingReviewerCount: coreRingUsers.length,
            windowDays,
            sharedBusinesses: activeBizIds.slice(0, 10).map((pid) => {
              const meta = bizNameMap.get(pid);
              const sharedCount = Array.from(activeBizToUsers.get(pid) || []).filter((u) =>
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
            summaryText:
              windowDays <= 3
                ? `${coreRingUsers.length} accounts reviewed ${activeBizIds.length} of the same businesses within a 72-hour window.`
                : `${coreRingUsers.length} accounts reviewed the exact same ${activeBizIds.length} businesses within ${windowDays} days.`,
          };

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
  // RULE C: Review Velocity Burst (60-minute spike OR 24h/72h spike vs baseline)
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

    const hourMs = 60 * 60 * 1000;
    const dayMs = 24 * hourMs;
    const cutoff60m = reviewCreatedMs - hourMs;
    const cutoff24h = reviewCreatedMs - dayMs;
    const cutoff72h = reviewCreatedMs - 3 * dayMs;
    const cutoff30d = reviewCreatedMs - 30 * dayMs;

    const in60m = reviews.filter((r) => r.ms >= cutoff60m && r.ms <= reviewCreatedMs + 60000);
    const in24h = reviews.filter((r) => r.ms >= cutoff24h && r.ms <= reviewCreatedMs + 60000);
    const in72h = reviews.filter((r) => r.ms >= cutoff72h && r.ms <= reviewCreatedMs + 60000);
    const priorBaseline = reviews.filter((r) => r.ms >= cutoff30d && r.ms < cutoff72h);

    const baselineDailyAvg = Math.max(0.25, priorBaseline.length / 27);
    const mult24h = in24h.length / baselineDailyAvg;
    const mult72h = in72h.length / 3 / baselineDailyAvg;

    const trigger60m = in60m.length >= 5;
    const trigger24h = !trigger60m && in24h.length >= 5 && mult24h >= 5;
    const trigger72h = !trigger60m && !trigger24h && in72h.length >= 7 && mult72h >= 5;

    if (trigger60m || trigger24h || trigger72h) {
      const burstReviews = trigger60m ? in60m : trigger24h ? in24h : in72h;
      const burstWindowHours = trigger60m ? 1 : trigger24h ? 24 : 72;
      const multiplier = Math.round(
        (trigger60m
          ? (in60m.length * 24) / baselineDailyAvg
          : trigger24h
          ? mult24h
          : mult72h) * 10
      ) / 10;

      const starBreakdown: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
      let extremeCount = 0;
      for (const r of burstReviews) {
        starBreakdown[String(r.rating)] = (starBreakdown[String(r.rating)] || 0) + 1;
        if (r.rating === 1 || r.rating === 5) extremeCount++;
      }
      const extremeRatio = burstReviews.length > 0 ? extremeCount / burstReviews.length : 0;

      const buckets: VelocityBurstBucket[] = [];
      for (let offset = 9; offset >= 0; offset--) {
        const bucketEnd = reviewCreatedMs - offset * dayMs;
        const bucketStart = bucketEnd - dayMs;
        const count = reviews.filter((r) => r.ms > bucketStart && r.ms <= bucketEnd).length;
        const dt = new Date(bucketEnd);
        const dateKey = dt.toISOString().slice(0, 10);
        const label = dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const isBurstWindow = trigger60m || trigger24h ? offset === 0 : offset <= 2;
        buckets.push({ label, dateKey, count, isBurstWindow });
      }

      const severity: IntegritySeverity =
        trigger60m ||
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
        summaryText: trigger60m
          ? `${burstReviews.length} reviews arrived within 60 minutes (${Math.round(extremeRatio * 100)}% 1★/5★ ratings vs. ${Math.round(baselineDailyAvg * 10) / 10}/day baseline).`
          : `${burstReviews.length} reviews arrived within ${burstWindowHours}h (${multiplier}x the 30-day baseline of ${Math.round(baselineDailyAvg * 10) / 10}/day, with ${Math.round(extremeRatio * 100)}% 1★/5★ ratings).`,
      };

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
  const summaryRs = await db.execute({
    sql: `SELECT * FROM business_integrity_summary WHERE business_id = ?`,
    args: [businessId],
  });

  let summary: BusinessIntegritySummary;
  if (summaryRs.rows.length === 0) {
    summary = await recomputeBusinessIntegritySummary(db, businessId);
  } else {
    const r = summaryRs.rows[0] as any;
    const burstSummary = safeParseJson<VelocityBurstProof>(r.burst_summary_json);
    const overlapSummary = safeParseJson<ReviewerRingProof>(r.overlap_summary_json);
    summary = {
      businessId,
      activeAlertType: (r.active_alert_type as IntegrityFlagType) || null,
      countedReviewCount: Number(r.counted_review_count || 0),
      excludedReviewCount: Number(r.excluded_review_count || 0),
      flaggedSoftCount: Number(r.flagged_soft_count || 0),
      isolatedAvgRating: Number(r.isolated_avg_rating || 0),
      totalReviewCount: Number(r.counted_review_count || 0) + Number(r.excluded_review_count || 0),
      burstSummary,
      overlapSummary,
      hasSixtyMinuteSpike: Boolean(burstSummary && burstSummary.burstWindowHours <= 1),
      clusterStatus: overlapSummary
        ? {
            detected: true,
            overlappingAccountCount: overlapSummary.overlappingReviewerCount,
            sharedBusinessCount: overlapSummary.sharedBusinessCount,
            windowHours: overlapSummary.windowDays <= 3 ? 72 : overlapSummary.windowDays * 24,
            sharedBusinesses: overlapSummary.sharedBusinesses,
            overlappingReviewers: overlapSummary.overlappingReviewers,
            summaryText: overlapSummary.summaryText,
          }
        : {
            detected: false,
            overlappingAccountCount: 0,
            sharedBusinessCount: 0,
            windowHours: 72,
            sharedBusinesses: [],
            overlappingReviewers: [],
            summaryText: "No coordinated cluster detected",
          },
      updatedAt: String(r.updated_at || new Date().toISOString()),
    };
  }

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
      isBurstSpike:
        flaggedCount >= 3 ||
        (summary.activeAlertType === "velocity_burst" && w === 0 && inWeek.length >= 5),
    });
  }

  summary.activitySeries = points;
  return summary;
}

/**
 * Fetches chronological public Activity Timeline, synced review list, footprint metrics,
 * co-reviewer cluster status, public handle history, and physical vs. online gap connectors.
 */
export async function getUserIntegrityTimeline(
  db: Client,
  userIdentifier: string,
  options?: {
    fallbackReviews?: any[];
    isDeletedReview?: (id: string) => boolean;
  }
): Promise<UserIntegrityTimelineResponse> {
  const cleanId = String(userIdentifier || "").trim();
  const cleanNoAt = cleanId.replace(/^@+/, "");
  const cleanCompact = cleanNoAt.toLowerCase().replace(/[^a-z0-9]/g, "");

  const userRs = await db.execute({
    sql: `SELECT id, name, home_city, home_country, data
          FROM users
          WHERE id = ? OR LOWER(name) = LOWER(?) OR LOWER(name) = LOWER(?) OR LOWER(email) = LOWER(?)
          LIMIT 1`,
    args: [cleanId, cleanId, cleanNoAt, cleanId],
  });
  const userRow = userRs.rows[0] as any;
  const userData = safeParseJson<any>(userRow?.data);

  const resolvedUserId = userRow?.id ? String(userRow.id) : cleanId;
  const homeCity = userRow?.home_city || userData?.homeCity || userData?.home_city || userData?.city || null;
  const homeCountry = userRow?.home_country || userData?.homeCountry || userData?.home_country || userData?.country || null;
  const passkeyVerified = Boolean(userData?.passkeyProtected || userData?.isVerified);

  const resolvedUserName = String(userRow?.name || userData?.name || "").trim();
  const resolvedUserHandle = String(userData?.handle || "").replace(/^@+/, "").trim();

  // Pull from BunnyDB using all identity aliases so counts match 100% with frontend profile view
  const matchTerms = Array.from(
    new Set(
      [resolvedUserId, cleanId, cleanNoAt, resolvedUserName, resolvedUserHandle]
        .map((s) => String(s || "").trim())
        .filter(Boolean)
    )
  );

  const whereParts = matchTerms.map(() => "LOWER(userId) = LOWER(?) OR LOWER(authorName) = LOWER(?)").join(" OR ");
  const whereArgs = matchTerms.flatMap((t) => [t, t]);

  const reviewsRs = await db.execute({
    sql: `SELECT id, placeId, placeName, authorName, userId, rating, thumbnailUrl, createdAt, created_at_ms, integrity_status, integrity_risk_score, venue_mode, data
          FROM videoReviews
          WHERE ${whereParts || "userId = ?"}
          ORDER BY COALESCE(created_at_ms, 0) DESC, createdAt DESC
          LIMIT 150`,
    args: whereArgs.length > 0 ? whereArgs : [resolvedUserId],
  });

  // Merge BunnyDB rows + fallback local/feed reviews deduplicated by ID so header, Photos & Timeline ALWAYS match!
  const rowById = new Map<string, any>();
  for (const r of reviewsRs.rows as any[]) {
    const rid = String(r.id || "");
    if (!rid || options?.isDeletedReview?.(rid)) continue;
    rowById.set(rid, r);
  }

  if (Array.isArray(options?.fallbackReviews)) {
    const termSetLower = new Set(matchTerms.map((t) => t.toLowerCase()));
    const termSetCompact = new Set(
      matchTerms.map((t) => t.toLowerCase().replace(/[^a-z0-9]/g, "")).filter(Boolean)
    );
    if (cleanCompact) termSetCompact.add(cleanCompact);

    for (const v of options.fallbackReviews) {
      if (!v || !v.id || options?.isDeletedReview?.(String(v.id))) continue;
      const rid = String(v.id);
      if (rowById.has(rid)) continue;

      const vCandidates = [
        v.userId,
        v.author?.id,
        v.author?.userId,
        v.author?.name,
        v.authorName,
        String(v.author?.handle || "").replace(/^@+/, ""),
      ]
        .map((x) => String(x || "").trim())
        .filter(Boolean);

      const isMatch = vCandidates.some((cand) => {
        const low = cand.toLowerCase();
        const cmp = low.replace(/[^a-z0-9]/g, "");
        return termSetLower.has(low) || (cmp && termSetCompact.has(cmp));
      });

      if (isMatch) {
        rowById.set(rid, {
          id: rid,
          placeId: v.placeId || "",
          placeName: v.placeName || v.businessName || "",
          authorName: v.author?.name || v.authorName || "",
          userId: v.userId || v.author?.userId || v.author?.id || resolvedUserId,
          rating: v.rating || 5,
          thumbnailUrl: v.photoUrl || v.thumbnailUrl || "",
          createdAt: v.createdAt || (v.createdAtMs ? new Date(v.createdAtMs).toISOString() : new Date().toISOString()),
          created_at_ms: v.createdAtMs || parseTimestampMs(v.createdAt, null),
          integrity_status: v.integrityStatus || v.integrity_status || "standard",
          integrity_risk_score: v.integrityRiskScore ?? v.integrity_risk_score ?? 0,
          venue_mode: v.venueMode || v.venue_mode || null,
          data: v,
        });
      }
    }
  }

  const rows = Array.from(rowById.values());
  const placeIds = rows.map((r) => String(r.placeId || "")).filter(Boolean);
  const placeMap = await fetchPlaceMetaMap(db, placeIds);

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

  const enriched: UserTimelineEntry[] = rows
    .map((r) => {
      const meta = extractReviewCoordsAndMeta(r, placeMap);
      const ms = parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null);
      const parsed = safeParseJson<any>(r.data);
      const pm = placeMap.get(String(r.placeId || "").trim().toLowerCase());
      const category =
        String(pm?.category || parsed?.placeCategory || parsed?.category || "").trim() || null;
      return {
        reviewId: String(r.id),
        businessId: String(r.placeId || ""),
        businessName: meta.businessName,
        category,
        entityType: meta.entityType,
        venueMode: meta.venueMode,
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

  // Compute consecutive timeline connectors:
  // - If EITHER review is `online`, emit ONLY the time gap (NEVER `0 km`!)
  // - ONLY calculate Haversine km distance between two consecutive `physical` reviews that BOTH have valid coordinates
  // - Highlight in amber/red with `Impossible Travel Flag` tooltip if > 800 km in < 2h or > 900 km/h
  for (let i = 0; i < enriched.length - 1; i++) {
    const newer = enriched[i];
    const older = enriched[i + 1];
    const elapsedMinutes = Math.max(1, (newer.createdAtMs - older.createdAtMs) / 60000);

    if (newer.venueMode === "online" || older.venueMode === "online") {
      if (elapsedMinutes <= 7 * 24 * 60) {
        newer.connectorToPrevious = {
          mode: "online",
          fromBusinessName: older.businessName,
          toBusinessName: newer.businessName,
          fromCity: older.city,
          toCity: newer.city,
          distanceKm: null,
          distanceMiles: null,
          elapsedMinutes: Math.round(elapsedMinutes),
          impliedSpeedKmh: null,
          isRapidGap: false,
          isExcludedGap: false,
          isImpossibleTravel: false,
        };
      }
      continue;
    }

    // Both are physical reviews
    if (
      newer.businessId !== older.businessId &&
      hasValidCoordinates(newer.latitude, newer.longitude) &&
      hasValidCoordinates(older.latitude, older.longitude)
    ) {
      if (elapsedMinutes > 48 * 60) continue;

      const distanceKm = haversineDistanceKm(
        older.latitude!,
        older.longitude!,
        newer.latitude!,
        newer.longitude!
      );

      // Never display `0 km` for same-area/same-building visits
      if (distanceKm < 1) {
        newer.connectorToPrevious = {
          mode: "physical",
          fromBusinessName: older.businessName,
          toBusinessName: newer.businessName,
          fromCity: older.city,
          toCity: newer.city,
          distanceKm: null,
          distanceMiles: null,
          elapsedMinutes: Math.round(elapsedMinutes),
          impliedSpeedKmh: null,
          isRapidGap: false,
          isExcludedGap: false,
          isImpossibleTravel: false,
        };
        continue;
      }

      const impliedSpeedKmh = distanceKm / (elapsedMinutes / 60);
      const isImpossibleTravel =
        (distanceKm > 800 && elapsedMinutes < 120) ||
        (distanceKm > 100 && impliedSpeedKmh > 900);
      const isExcludedGap =
        isImpossibleTravel ||
        (distanceKm > 300 && elapsedMinutes < 120) ||
        (distanceKm > 1000 && elapsedMinutes < 360);
      // Realistic commercial flights (~800-900 km/h cruise; e.g. ~8,700 km over 33h = ~263 km/h) must NOT trigger a rapid-gap alert
      const isRapidGap =
        isExcludedGap ||
        (distanceKm > 150 && elapsedMinutes < 60) ||
        (distanceKm > 80 && distanceKm <= 1000 && impliedSpeedKmh > 250 && elapsedMinutes < 360) ||
        (distanceKm > 1000 && impliedSpeedKmh > 650);

      newer.connectorToPrevious = {
        mode: "physical",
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
        isImpossibleTravel,
        tooltipText: isImpossibleTravel
          ? `Impossible Travel Flag: ${Math.round(distanceKm).toLocaleString()} km in ${formatDurationShort(elapsedMinutes)} (~${Math.round(impliedSpeedKmh).toLocaleString()} km/h implied speed)`
          : undefined,
      };
    } else {
      // If either physical venue lacks verified coordinates, omit the distance pill entirely rather than guessing
      newer.connectorToPrevious = null;
    }
  }

  const citySet = new Set<string>();
  const countrySet = new Set<string>();
  const locationCounter = new Map<string, UserTimelineLocationCount>();
  let activeFlagCount = 0;
  let excludedReviewCount = 0;

  for (const e of enriched) {
    if (e.flags.length > 0) activeFlagCount += e.flags.length;
    if (e.integrityStatus === "excluded_from_score") excludedReviewCount++;

    const hasVerifiedCoords = hasValidCoordinates(e.latitude, e.longitude);
    if (e.venueMode === "physical" && hasVerifiedCoords) {
      if (e.city) citySet.add(e.city.toLowerCase());
      if (e.country) countrySet.add(e.country.toLowerCase());
    }

    const locLabel =
      e.venueMode === "online"
        ? "Online"
        : !hasVerifiedCoords
        ? "Location unverified"
        : e.city && e.country
        ? `${e.city}, ${e.country}`
        : e.city || e.country || "Location unverified";

    if (locLabel) {
      const existing = locationCounter.get(locLabel);
      if (existing) {
        existing.count += 1;
      } else {
        locationCounter.set(locLabel, {
          label: locLabel,
          city: e.venueMode === "physical" && hasVerifiedCoords ? e.city : null,
          country: e.venueMode === "physical" && hasVerifiedCoords ? e.country : null,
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

  const [clusterStatus, handleHistory] = await Promise.all([
    detectCoReviewerClusterForUser(db, resolvedUserId),
    getHandleHistoryForUser(db, resolvedUserId),
  ]);

  const originalHandle =
    handleHistory.length > 0 ? handleHistory[0].previousHandle : publicHandle;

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
    clusterStatus,
    handleHistory,
    originalHandle,
  };
}
