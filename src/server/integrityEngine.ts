import crypto from "crypto";
import type { Client } from "@libsql/client";
import type {
  BusinessActivityPoint,
  BusinessIntegritySummary,
  BusinessLocationSpreadItem,
  BusinessReviewerLocationSpread,
  CoReviewerClusterStatus,
  CoReviewerMatrixBusiness,
  CoReviewerMatrixCell,
  CoReviewerMatrixRow,
  CoReviewerNetworkMatrix,
  CoReviewerNetworkOverlapMatch,
  CoReviewerNetworkOverlapReport,
  CoReviewerNetworkOverlapReviewer,
  EntityType,
  HandleHistoryRecord,
  ImpossibleTravelProof,
  IntegrityAppeal,
  IntegrityFlagType,
  IntegrityProofPayload,
  IntegritySeverity,
  IntegrityStatus,
  LiveIntegrityNotice,
  LiveNoticeEvidenceBusiness,
  LiveNoticeEvidenceReviewer,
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
  const uniqueIds = Array.from(new Set(placeIds.map((p) => String(p || "").trim()).filter(Boolean)));
  const map = new Map<string, PlaceMetaRow>();
  if (uniqueIds.length === 0) return map;

  const placeholders = uniqueIds.map(() => "LOWER(?)").join(",");
  const rs = await db.execute({
    sql: `SELECT id, name, category, city, country, latitude, longitude, entity_type, brandDomain, data
          FROM places WHERE LOWER(id) IN (${placeholders})`,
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
    const entry: PlaceMetaRow = {
      id: String(row.id),
      name: String(row.name || parsedData?.name || "Business"),
      entityType,
      latitude: lat,
      longitude: lng,
      city: row.city || parsedData?.city || null,
      country: row.country || parsedData?.country || null,
      category: row.category || parsedData?.category || null,
      brandDomain,
    };
    map.set(entry.id, entry);
    map.set(entry.id.toLowerCase(), entry);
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

  // Rule C: Impossible physical travel speed strictly requires > 500 km at > 900 km/h
  // (ignores online and Location unverified reviews; never falsely flags realistic flights).
  const isExclude = distanceKm > 500 && impliedSpeedKmh > 900;

  const isWarning =
    !isExclude &&
    distanceKm > 500 &&
    elapsedMinutes < 120 &&
    impliedSpeedKmh > 650;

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

interface UserAuditMeta {
  userId: string;
  handle: string;
  homeCity: string | null;
  homeCountry: string | null;
  passkeyVerified: boolean;
  createdAtMs: number | null;
  totalReviewsCount: number;
}

function normalizeCountryAlias(raw?: string | null): string {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return "";
  if (s === "us" || s === "usa" || s === "u.s." || s === "u.s.a." || s === "united states of america") {
    return "united states";
  }
  if (s === "uk" || s === "u.k." || s === "great britain" || s === "england") {
    return "united kingdom";
  }
  if (s === "uae" || s === "u.a.e.") return "united arab emirates";
  return s;
}

function formatHomeLocation(city?: string | null, country?: string | null): string | null {
  const parts = [String(city || "").trim(), String(country || "").trim()].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}

function classifyRegionMatch(
  userHomeCity?: string | null,
  userHomeCountry?: string | null,
  venueCity?: string | null,
  venueCountry?: string | null
): "local" | "out_of_region" | "unknown" {
  const uCity = String(userHomeCity || "").trim().toLowerCase();
  const uCountry = normalizeCountryAlias(userHomeCountry);
  const vCity = String(venueCity || "").trim().toLowerCase();
  const vCountry = normalizeCountryAlias(venueCountry);

  if ((!uCity && !uCountry) || (!vCity && !vCountry)) {
    return "unknown";
  }
  if (uCountry && vCountry && uCountry !== vCountry) {
    return "out_of_region";
  }
  if (uCity && vCity) {
    if (uCity === vCity || uCity.includes(vCity) || vCity.includes(uCity)) {
      return "local";
    }
    return "out_of_region";
  }
  if (uCountry && vCountry && uCountry === vCountry) {
    return "local";
  }
  return "unknown";
}

/**
 * Live parameterized BunnyDB lookup of user home location, Passkey verification status,
 * account age, and total prior review count. Never exposes email addresses.
 */
async function fetchUserAuditMetaMap(
  db: Client,
  userIds: string[]
): Promise<Map<string, UserAuditMeta>> {
  const uniqueIds = Array.from(new Set(userIds.map((u) => String(u || "").trim()).filter(Boolean))).slice(0, 120);
  const map = new Map<string, UserAuditMeta>();
  if (uniqueIds.length === 0) return map;

  const placeholders = uniqueIds.map(() => "?").join(",");
  const lowerPlaceholders = uniqueIds.map(() => "LOWER(?)").join(",");

  try {
    const [usersRs, countsRs] = await Promise.all([
      db.execute({
        sql: `SELECT id, name, home_city, home_country, createdAt, data
              FROM users
              WHERE id IN (${placeholders}) OR LOWER(name) IN (${lowerPlaceholders})`,
        args: [...uniqueIds, ...uniqueIds],
      }),
      db.execute({
        sql: `SELECT userId, COUNT(*) AS cnt
              FROM videoReviews
              WHERE userId IN (${placeholders})
              GROUP BY userId`,
        args: uniqueIds,
      }),
    ]);

    const reviewCountMap = new Map<string, number>();
    for (const cRow of countsRs.rows as any[]) {
      reviewCountMap.set(String(cRow.userId || "").trim().toLowerCase(), Number(cRow.cnt || 0));
    }

    for (const row of usersRs.rows as any[]) {
      const uid = String(row.id || "").trim();
      const parsed = safeParseJson<any>(row.data);
      const homeCity =
        String(row.home_city || parsed?.homeCity || parsed?.home_city || parsed?.city || "").trim() || null;
      const homeCountry =
        String(row.home_country || parsed?.homeCountry || parsed?.home_country || parsed?.country || "").trim() || null;
      const passkeyVerified = Boolean(
        parsed?.passkeyProtected ||
          parsed?.isVerified ||
          parsed?.status === "verified"
      );
      const createdRaw = row.createdAt || parsed?.createdAt || null;
      const createdAtMs = createdRaw ? parseTimestampMs(String(createdRaw), null) : null;
      const handle = sanitizePublicHandle(row.name || parsed?.name || parsed?.handle, uid);
      const totalReviewsCount = reviewCountMap.get(uid.toLowerCase()) || 0;

      const meta: UserAuditMeta = {
        userId: uid,
        handle,
        homeCity,
        homeCountry,
        passkeyVerified,
        createdAtMs,
        totalReviewsCount,
      };
      map.set(uid, meta);
      map.set(uid.toLowerCase(), meta);
      if (row.name) {
        map.set(String(row.name).trim().toLowerCase(), meta);
      }
    }

    // Ensure every queried userId at least carries its live review count
    for (const uid of uniqueIds) {
      if (!map.has(uid) && !map.has(uid.toLowerCase())) {
        const meta: UserAuditMeta = {
          userId: uid,
          handle: sanitizePublicHandle(null, uid),
          homeCity: null,
          homeCountry: null,
          passkeyVerified: false,
          createdAtMs: null,
          totalReviewsCount: reviewCountMap.get(uid.toLowerCase()) || 0,
        };
        map.set(uid, meta);
        map.set(uid.toLowerCase(), meta);
      }
    }
  } catch {}

  return map;
}

interface ParsedBusinessReviewRow {
  id: string;
  userId: string;
  handle: string;
  businessId: string;
  businessName: string;
  rating: number;
  ms: number;
  integrityStatus: IntegrityStatus;
}

/**
 * RULE A — Same-Day Synchronized Business Activity (Live BunnyDB check):
 * Triggers a `Synchronized Activity Notice` when >= 3 distinct accounts post the
 * exact same star rating (especially 5★ boosts or 1★ bombs) for the SAME business
 * within a 24-hour window, highlighting mismatched home cities/countries or low prior activity.
 */
function evaluateRuleASynchronizedActivity(
  businessId: string,
  businessName: string,
  venueCity: string | null,
  venueCountry: string | null,
  venueCategory: string | null,
  reviews: ParsedBusinessReviewRow[],
  userMetaMap: Map<string, UserAuditMeta>
): LiveIntegrityNotice | null {
  if (reviews.length < 3) return null;

  const dayMs = 24 * 60 * 60 * 1000;
  // Prioritize extreme ratings (5★, 1★) then 4★/2★/3★
  const ratingOrder = [5, 1, 4, 2, 3];
  let bestWindow: {
    rating: number;
    entries: ParsedBusinessReviewRow[];
    outOfRegionCount: number;
    lowActivityCount: number;
  } | null = null;

  for (const star of ratingOrder) {
    const byStar = reviews
      .filter((r) => r.rating === star && r.userId)
      .sort((a, b) => a.ms - b.ms);
    if (byStar.length < 3) continue;

    for (let i = 0; i < byStar.length; i++) {
      const seenUsers = new Map<string, ParsedBusinessReviewRow>();
      for (let j = i; j < byStar.length; j++) {
        if (byStar[j].ms - byStar[i].ms > dayMs) break;
        const uKey = byStar[j].userId.toLowerCase();
        if (!seenUsers.has(uKey)) seenUsers.set(uKey, byStar[j]);
      }

      if (seenUsers.size >= 3) {
        const entries = Array.from(seenUsers.values());
        let outOfRegionCount = 0;
        let lowActivityCount = 0;
        for (const e of entries) {
          const meta = userMetaMap.get(e.userId) || userMetaMap.get(e.userId.toLowerCase());
          if (meta) {
            if (classifyRegionMatch(meta.homeCity, meta.homeCountry, venueCity, venueCountry) === "out_of_region") {
              outOfRegionCount++;
            }
            if (meta.totalReviewsCount <= 2) {
              lowActivityCount++;
            }
          }
        }
        if (
          !bestWindow ||
          entries.length > bestWindow.entries.length ||
          (entries.length === bestWindow.entries.length &&
            outOfRegionCount + lowActivityCount > bestWindow.outOfRegionCount + bestWindow.lowActivityCount)
        ) {
          bestWindow = { rating: star, entries, outOfRegionCount, lowActivityCount };
        }
      }
    }
  }

  if (!bestWindow) return null;

  const isExtreme = bestWindow.rating === 5 || bestWindow.rating === 1;
  const qualifiers: string[] = [];
  if (bestWindow.outOfRegionCount > 0) {
    qualifiers.push(`${bestWindow.outOfRegionCount} out-of-region`);
  }
  if (bestWindow.lowActivityCount > 0) {
    qualifiers.push(`${bestWindow.lowActivityCount} low-activity`);
  }
  const qualifierSuffix = qualifiers.length > 0 ? ` (${qualifiers.join(", ")})` : "";

  const severity: "warning" | "alert" =
    isExtreme && (bestWindow.entries.length >= 4 || bestWindow.outOfRegionCount >= 2 || bestWindow.lowActivityCount >= 2)
      ? "alert"
      : "warning";

  return {
    id: `live_rule_a_${businessId}_${bestWindow.rating}`,
    ruleCode: "rule_a_synchronized_activity",
    severity,
    title: "Sudden Burst of Reviews",
    summary: `${bestWindow.entries.length} accounts posted the same ${bestWindow.rating}★ rating for ${businessName} within 24 hours${qualifierSuffix}.`,
    windowLabel: "Within 24h",
    evidenceBusinesses: [
      {
        businessId,
        businessName,
        city: venueCity,
        country: venueCountry,
        category: venueCategory,
        sharedCount: bestWindow.entries.length,
      },
    ],
    evidenceReviewers: bestWindow.entries.slice(0, 12).map((e) => {
      const meta = userMetaMap.get(e.userId) || userMetaMap.get(e.userId.toLowerCase());
      return {
        userId: e.userId,
        handle: meta?.handle || e.handle,
        rating: e.rating,
        homeLocation: formatHomeLocation(meta?.homeCity, meta?.homeCountry),
        reviewCount: meta?.totalReviewsCount,
        passkeyVerified: meta?.passkeyVerified,
      };
    }),
    evidenceReviewIds: bestWindow.entries.map((e) => e.id),
  };
}

/**
 * RULE D1 — Possible Review-Bomb Spike (Live BunnyDB check):
 * Triggers when a business receives >= 3 distinct 1-star reviews within 24 hours
 * from newly created/low-activity accounts (<= 14 days old or <= 2 total reviews)
 * or out-of-region accounts.
 */
function evaluateRuleD1ReviewBomb(
  businessId: string,
  businessName: string,
  venueCity: string | null,
  venueCountry: string | null,
  venueCategory: string | null,
  reviews: ParsedBusinessReviewRow[],
  userMetaMap: Map<string, UserAuditMeta>
): LiveIntegrityNotice | null {
  const oneStar = reviews.filter((r) => r.rating === 1 && r.userId).sort((a, b) => a.ms - b.ms);
  if (oneStar.length < 3) return null;

  const dayMs = 24 * 60 * 60 * 1000;
  const fourteenDaysMs = 14 * dayMs;
  let bestBomb: {
    entries: ParsedBusinessReviewRow[];
    newOrLowCount: number;
    outOfRegionCount: number;
  } | null = null;

  for (let i = 0; i < oneStar.length; i++) {
    const seenUsers = new Map<string, ParsedBusinessReviewRow>();
    for (let j = i; j < oneStar.length; j++) {
      if (oneStar[j].ms - oneStar[i].ms > dayMs) break;
      const uKey = oneStar[j].userId.toLowerCase();
      if (!seenUsers.has(uKey)) seenUsers.set(uKey, oneStar[j]);
    }
    if (seenUsers.size < 3) continue;

    const entries = Array.from(seenUsers.values());
    let newOrLowCount = 0;
    let outOfRegionCount = 0;
    for (const e of entries) {
      const meta = userMetaMap.get(e.userId) || userMetaMap.get(e.userId.toLowerCase());
      const isNewAccount =
        meta?.createdAtMs != null && Math.abs(e.ms - meta.createdAtMs) <= fourteenDaysMs;
      const isLowHistory = !meta || meta.totalReviewsCount <= 2;
      if (isNewAccount || isLowHistory) newOrLowCount++;
      if (meta && classifyRegionMatch(meta.homeCity, meta.homeCountry, venueCity, venueCountry) === "out_of_region") {
        outOfRegionCount++;
      }
    }

    if (newOrLowCount >= 2 || outOfRegionCount >= 2) {
      if (!bestBomb || entries.length > bestBomb.entries.length) {
        bestBomb = { entries, newOrLowCount, outOfRegionCount };
      }
    }
  }

  if (!bestBomb) return null;

  const traits: string[] = [];
  if (bestBomb.newOrLowCount > 0) traits.push(`${bestBomb.newOrLowCount} newly created/low-activity`);
  if (bestBomb.outOfRegionCount > 0) traits.push(`${bestBomb.outOfRegionCount} out-of-region`);

  return {
    id: `live_rule_d1_bomb_${businessId}`,
    ruleCode: "rule_d_review_bomb",
    severity: "alert",
    title: "Sudden 1★ Attack",
    summary: `${bestBomb.entries.length} accounts left 1★ ratings for ${businessName} within 24 hours (${traits.join(", ")}).`,
    windowLabel: "Within 24h",
    evidenceBusinesses: [
      {
        businessId,
        businessName,
        city: venueCity,
        country: venueCountry,
        category: venueCategory,
        sharedCount: bestBomb.entries.length,
      },
    ],
    evidenceReviewers: bestBomb.entries.slice(0, 12).map((e) => {
      const meta = userMetaMap.get(e.userId) || userMetaMap.get(e.userId.toLowerCase());
      return {
        userId: e.userId,
        handle: meta?.handle || e.handle,
        rating: 1,
        homeLocation: formatHomeLocation(meta?.homeCity, meta?.homeCountry),
        reviewCount: meta?.totalReviewsCount,
        passkeyVerified: meta?.passkeyVerified,
      };
    }),
    evidenceReviewIds: bestBomb.entries.map((e) => e.id),
  };
}

/**
 * RULE D2 — Reciprocal Claimed-Business 5★ Review Trading (Live BunnyDB check):
 * Resolves claimed business owners strictly server-side (never exposing personal emails)
 * and flags when Owner A (Claimed Business A) leaves a 5★ review on Claimed Business B
 * AND Owner B (Claimed Business B) leaves a 5★ review on Claimed Business A.
 */
async function detectLiveRuleD2ReciprocalTrading(
  db: Client,
  scope: { businessId?: string; userId?: string }
): Promise<LiveIntegrityNotice[]> {
  const notices: LiveIntegrityNotice[] = [];
  try {
    const [claimsRs, claimedPlacesRs, usersRs, fiveStarRs] = await Promise.all([
      db.execute({
        sql: `SELECT placeId, placeName, userEmail, status, data
              FROM businessClaims
              WHERE LOWER(COALESCE(status, '')) IN ('approved', 'verified', 'active', 'claimed')
              LIMIT 500`,
        args: [],
      }),
      db.execute({
        sql: `SELECT id, name, city, country, category, data
              FROM places
              WHERE data LIKE '%"isClaimed":true%' OR data LIKE '%"claimedBy"%' OR data LIKE '%"ownerId"%'
              LIMIT 500`,
        args: [],
      }),
      db.execute({
        sql: `SELECT id, email, name, home_city, home_country, data FROM users LIMIT 2000`,
        args: [],
      }),
      db.execute({
        sql: `SELECT id, placeId, placeName, userId, authorName, rating, createdAt, created_at_ms
              FROM videoReviews
              WHERE rating >= 5
              LIMIT 2000`,
        args: [],
      }),
    ]);

    const emailToUser = new Map<string, { userId: string; handle: string; homeLocation: string | null }>();
    const userIdToInfo = new Map<string, { userId: string; handle: string; homeLocation: string | null }>();
    for (const u of usersRs.rows as any[]) {
      const uid = String(u.id || "").trim();
      if (!uid) continue;
      const parsed = safeParseJson<any>(u.data);
      const handle = sanitizePublicHandle(u.name || parsed?.name, uid);
      const homeLocation = formatHomeLocation(
        u.home_city || parsed?.homeCity || parsed?.city,
        u.home_country || parsed?.homeCountry || parsed?.country
      );
      const info = { userId: uid, handle, homeLocation };
      userIdToInfo.set(uid.toLowerCase(), info);
      const em = String(u.email || parsed?.email || "").trim().toLowerCase();
      if (em) emailToUser.set(em, info);
    }

    // Map businessId -> Set<ownerUserId> and ownerUserId -> Set<businessId>
    const bizToOwners = new Map<string, Set<string>>();
    const ownerToBizs = new Map<string, Set<string>>();
    const bizInfo = new Map<string, { businessId: string; businessName: string; city: string | null; country: string | null; category: string | null }>();

    const registerClaim = (
      rawBizId: string,
      rawBizName: string,
      ownerUid: string,
      city: string | null = null,
      country: string | null = null,
      category: string | null = null
    ) => {
      const bid = rawBizId.trim();
      const uid = ownerUid.trim();
      if (!bid || !uid) return;
      const bidKey = bid.toLowerCase();
      const uidKey = uid.toLowerCase();
      if (!bizToOwners.has(bidKey)) bizToOwners.set(bidKey, new Set());
      bizToOwners.get(bidKey)!.add(uidKey);
      if (!ownerToBizs.has(uidKey)) ownerToBizs.set(uidKey, new Set());
      ownerToBizs.get(uidKey)!.add(bidKey);
      if (!bizInfo.has(bidKey)) {
        bizInfo.set(bidKey, {
          businessId: bid,
          businessName: rawBizName || bid,
          city,
          country,
          category,
        });
      }
    };

    for (const c of claimsRs.rows as any[]) {
      const pid = String(c.placeId || "").trim();
      const parsed = safeParseJson<any>(c.data);
      const em = String(c.userEmail || parsed?.userEmail || parsed?.email || "").trim().toLowerCase();
      const explicitUid = String(parsed?.userId || parsed?.ownerId || "").trim();
      const resolvedUid = explicitUid || (em ? emailToUser.get(em)?.userId || "" : "");
      if (pid && resolvedUid) {
        registerClaim(pid, String(c.placeName || parsed?.placeName || pid), resolvedUid);
      }
    }

    for (const p of claimedPlacesRs.rows as any[]) {
      const pid = String(p.id || "").trim();
      const parsed = safeParseJson<any>(p.data);
      if (!pid || !parsed) continue;
      const em = String(parsed.ownerEmail || parsed.claimedByEmail || parsed.claimedBy || "").trim().toLowerCase();
      const explicitUid = String(parsed.ownerId || parsed.ownerUserId || parsed.claimedByUserId || "").trim();
      const resolvedUid = explicitUid || (em.includes("@") ? emailToUser.get(em)?.userId || "" : "");
      if (resolvedUid) {
        registerClaim(
          pid,
          String(p.name || parsed.name || pid),
          resolvedUid,
          p.city || parsed.city || null,
          p.country || parsed.country || null,
          p.category || parsed.category || null
        );
      }
    }

    if (bizToOwners.size < 2) return [];

    // Index 5-star reviews by ownerKey -> Set<targetBizKey>
    const fiveStarMap = new Map<string, Map<string, { reviewId: string; businessName: string }>>();
    for (const r of fiveStarRs.rows as any[]) {
      const uid = String(r.userId || "").trim().toLowerCase();
      const pid = String(r.placeId || "").trim().toLowerCase();
      if (!uid || !pid || !ownerToBizs.has(uid) || !bizToOwners.has(pid)) continue;
      // Ignore self-review of own claimed business for reciprocal check
      if (ownerToBizs.get(uid)!.has(pid)) continue;
      if (!fiveStarMap.has(uid)) fiveStarMap.set(uid, new Map());
      fiveStarMap.get(uid)!.set(pid, {
        reviewId: String(r.id),
        businessName: String(r.placeName || pid),
      });
    }

    const emittedPairs = new Set<string>();
    const targetBizKey = scope.businessId ? scope.businessId.trim().toLowerCase() : null;
    const targetUserKey = scope.userId ? scope.userId.trim().toLowerCase() : null;

    for (const [ownerA, reviewedBizMapA] of fiveStarMap.entries()) {
      const ownedByA = ownerToBizs.get(ownerA);
      if (!ownedByA) continue;
      for (const [bizB, revAtoB] of reviewedBizMapA.entries()) {
        const ownersOfB = bizToOwners.get(bizB);
        if (!ownersOfB) continue;
        for (const ownerB of ownersOfB) {
          if (ownerB === ownerA) continue;
          const reviewedBizMapB = fiveStarMap.get(ownerB);
          if (!reviewedBizMapB) continue;
          for (const bizA of ownedByA) {
            const revBtoA = reviewedBizMapB.get(bizA);
            if (!revBtoA) continue;

            if (targetBizKey && bizA !== targetBizKey && bizB !== targetBizKey) continue;
            if (targetUserKey && ownerA !== targetUserKey && ownerB !== targetUserKey) continue;

            const pairKey = [bizA, bizB].sort().join("::");
            if (emittedPairs.has(pairKey)) continue;
            emittedPairs.add(pairKey);

            const infoA = bizInfo.get(bizA);
            const infoB = bizInfo.get(bizB);
            const userA = userIdToInfo.get(ownerA) || {
              userId: ownerA,
              handle: sanitizePublicHandle(null, ownerA),
              homeLocation: null,
            };
            const userB = userIdToInfo.get(ownerB) || {
              userId: ownerB,
              handle: sanitizePublicHandle(null, ownerB),
              homeLocation: null,
            };

            const nameA = infoA?.businessName || revBtoA.businessName || bizA;
            const nameB = infoB?.businessName || revAtoB.businessName || bizB;

            notices.push({
              id: `live_rule_d2_recip_${pairKey}`,
              ruleCode: "rule_d_reciprocal_trading",
              severity: "warning",
              title: "Businesses Trading 5★ Reviews",
              summary: `Accounts connected to ${nameA} and ${nameB} left 5★ reviews for each other.`,
              windowLabel: "Owner cross-check",
              evidenceBusinesses: [
                {
                  businessId: infoA?.businessId || bizA,
                  businessName: nameA,
                  city: infoA?.city || null,
                  country: infoA?.country || null,
                  category: infoA?.category || null,
                },
                {
                  businessId: infoB?.businessId || bizB,
                  businessName: nameB,
                  city: infoB?.city || null,
                  country: infoB?.country || null,
                  category: infoB?.category || null,
                },
              ],
              evidenceReviewers: [
                {
                  userId: userA.userId,
                  handle: userA.handle,
                  rating: 5,
                  homeLocation: userA.homeLocation,
                },
                {
                  userId: userB.userId,
                  handle: userB.handle,
                  rating: 5,
                  homeLocation: userB.homeLocation,
                },
              ],
              evidenceReviewIds: [revAtoB.reviewId, revBtoA.reviewId],
            });
          }
        }
      }
    }
  } catch {}

  return notices;
}

/**
 * RULE B — Cross-Location Co-Reviewer Ring Overlap (Live BunnyDB check):
 * Fake Review Watch Signature Pattern:
 * Triggers a `Shared Reviewer Cluster` flag when >= 3 distinct accounts have reviewed
 * >= 2 of the exact same businesses within a 30-day window (or 72-hour tight burst),
 * highlighting cross-city, cross-country, or multi-industry overlap.
 */
async function detectLiveRuleBCoReviewerCluster(
  db: Client,
  params: { targetUserIds?: string[]; targetBusinessId?: string }
): Promise<{
  clusterStatus: CoReviewerClusterStatus;
  notice: LiveIntegrityNotice | null;
}> {
  const cleanCluster: CoReviewerClusterStatus = {
    detected: false,
    overlappingAccountCount: 0,
    sharedBusinessCount: 0,
    windowHours: 72,
    sharedBusinesses: [],
    overlappingReviewers: [],
    summaryText: "No coordinated cluster detected",
  };

  try {
    let candidateReviews: Array<{
      id: string;
      userId: string;
      handle: string;
      placeId: string;
      placeName: string;
      rating: number;
      ms: number;
    }> = [];

    if (params.targetBusinessId) {
      const bizId = params.targetBusinessId.trim();
      const bizRevRs = await db.execute({
        sql: `SELECT userId FROM videoReviews WHERE LOWER(placeId) = LOWER(?) LIMIT 200`,
        args: [bizId],
      });
      const reviewerIds = Array.from(
        new Set((bizRevRs.rows as any[]).map((r) => String(r.userId || "").trim()).filter(Boolean))
      ).slice(0, 80);
      if (reviewerIds.length < 3) return { clusterStatus: cleanCluster, notice: null };

      const ph = reviewerIds.map(() => "?").join(",");
      const allByReviewersRs = await db.execute({
        sql: `SELECT id, userId, authorName, placeId, placeName, rating, createdAt, created_at_ms
              FROM videoReviews
              WHERE userId IN (${ph})
              LIMIT 1000`,
        args: reviewerIds,
      });
      candidateReviews = (allByReviewersRs.rows as any[])
        .map((r) => ({
          id: String(r.id || ""),
          userId: String(r.userId || "").trim(),
          handle: sanitizePublicHandle(r.authorName, r.userId),
          placeId: String(r.placeId || "").trim(),
          placeName: String(r.placeName || r.placeId || "Business"),
          rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
          ms: parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null),
        }))
        .filter((r) => Boolean(r.userId && r.placeId));
    } else if (params.targetUserIds && params.targetUserIds.length > 0) {
      const cleanUids = Array.from(new Set(params.targetUserIds.map((u) => u.trim()).filter(Boolean)));
      const whereParts = cleanUids.map(() => "LOWER(userId) = LOWER(?) OR LOWER(authorName) = LOWER(?)").join(" OR ");
      const userRevsRs = await db.execute({
        sql: `SELECT placeId FROM videoReviews WHERE ${whereParts} LIMIT 120`,
        args: cleanUids.flatMap((u) => [u, u]),
      });
      const userPlaceIds = Array.from(
        new Set((userRevsRs.rows as any[]).map((r) => String(r.placeId || "").trim()).filter(Boolean))
      );
      if (userPlaceIds.length < 2) return { clusterStatus: cleanCluster, notice: null };

      const ph = userPlaceIds.map(() => "LOWER(?)").join(",");
      const peerRs = await db.execute({
        sql: `SELECT id, userId, authorName, placeId, placeName, rating, createdAt, created_at_ms
              FROM videoReviews
              WHERE LOWER(placeId) IN (${ph})
              LIMIT 1200`,
        args: userPlaceIds,
      });
      candidateReviews = (peerRs.rows as any[])
        .map((r) => ({
          id: String(r.id || ""),
          userId: String(r.userId || "").trim(),
          handle: sanitizePublicHandle(r.authorName, r.userId),
          placeId: String(r.placeId || "").trim(),
          placeName: String(r.placeName || r.placeId || "Business"),
          rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
          ms: parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null),
        }))
        .filter((r) => Boolean(r.userId && r.placeId));
    }

    if (candidateReviews.length < 6) return { clusterStatus: cleanCluster, notice: null };

    const allPlaceIds = Array.from(new Set(candidateReviews.map((r) => r.placeId)));
    const placeMap = await fetchPlaceMetaMap(db, allPlaceIds);

    // Filter out global retail/tech brand domains (Nike, Amazon, etc.) unless they are explicit physical venues
    const eligibleReviews = candidateReviews.filter((r) => {
      const pm = placeMap.get(r.placeId);
      if (isGlobalBrandDomain(r.placeId, pm?.brandDomain)) return false;
      return true;
    });

    // Build business -> user -> earliest/latest timestamps & handles
    const bizToUsers = new Map<string, Map<string, { ms: number; id: string; rating: number }>>();
    const userHandles = new Map<string, string>();
    const bizNames = new Map<string, string>();

    for (const r of eligibleReviews) {
      const pid = r.placeId;
      const uid = r.userId;
      userHandles.set(uid, r.handle);
      bizNames.set(pid, placeMap.get(pid)?.name || r.placeName);
      if (!bizToUsers.has(pid)) bizToUsers.set(pid, new Map());
      if (!bizToUsers.get(pid)!.has(uid)) {
        bizToUsers.get(pid)!.set(uid, { ms: r.ms, id: r.id, rating: r.rating });
      }
    }

    // Evaluate tight 72h burst first, then 30-day window:
    // Require >= 3 distinct accounts sharing >= 2 identical businesses within the window.
    const evalWindow = (windowMs: number, windowLabel: string, windowHours: number) => {
      // Find candidate businesses that have >= 3 distinct reviewers within windowMs of each other
      const qualifiedBizUserSets = new Map<string, Set<string>>();
      const bizMaxSpanMs = new Map<string, number>();

      for (const [pid, userMap] of bizToUsers.entries()) {
        if (userMap.size < 3) continue;
        const entries = Array.from(userMap.entries()).sort((a, b) => a[1].ms - b[1].ms);
        let bestUsers: Set<string> | null = null;
        let bestSpan = windowMs;
        for (let i = 0; i < entries.length; i++) {
          const group = new Set<string>();
          let maxMs = entries[i][1].ms;
          for (let j = i; j < entries.length; j++) {
            if (entries[j][1].ms - entries[i][1].ms > windowMs) break;
            group.add(entries[j][0]);
            maxMs = entries[j][1].ms;
          }
          if (group.size >= 3 && (!bestUsers || group.size > bestUsers.size)) {
            bestUsers = group;
            bestSpan = Math.max(0, maxMs - entries[i][1].ms);
          }
        }
        if (bestUsers) {
          qualifiedBizUserSets.set(pid, bestUsers);
          bizMaxSpanMs.set(pid, bestSpan);
        }
      }

      if (qualifiedBizUserSets.size < 2) return null;

      // Iteratively prune to the core overlapping cluster:
      // every business in the cluster has >= 3 cluster users AND every user in the cluster reviewed >= 2 cluster businesses
      let activeBiz = new Set(qualifiedBizUserSets.keys());
      let activeUsers = new Set<string>();
      for (const uSet of qualifiedBizUserSets.values()) {
        for (const u of uSet) activeUsers.add(u);
      }

      for (let iter = 0; iter < 5; iter++) {
        const nextUsers = new Set<string>();
        for (const u of activeUsers) {
          let cnt = 0;
          for (const b of activeBiz) {
            if (qualifiedBizUserSets.get(b)?.has(u)) cnt++;
          }
          if (cnt >= 2) nextUsers.add(u);
        }
        const nextBiz = new Set<string>();
        for (const b of activeBiz) {
          let cnt = 0;
          for (const u of nextUsers) {
            if (qualifiedBizUserSets.get(b)?.has(u)) cnt++;
          }
          if (cnt >= 3) nextBiz.add(b);
        }
        if (nextUsers.size === activeUsers.size && nextBiz.size === activeBiz.size) break;
        activeUsers = nextUsers;
        activeBiz = nextBiz;
      }

      if (activeUsers.size < 3 || activeBiz.size < 2) return null;

      // If scoped to a target business, verify target business is inside the cluster
      if (params.targetBusinessId) {
        const matchTarget = Array.from(activeBiz).some(
          (b) => b.toLowerCase() === params.targetBusinessId!.trim().toLowerCase()
        );
        if (!matchTarget) return null;
      }

      // If scoped to a target user, verify target user is inside the cluster
      if (params.targetUserIds && params.targetUserIds.length > 0) {
        const targetSet = new Set(params.targetUserIds.map((u) => u.trim().toLowerCase()));
        const matchUser = Array.from(activeUsers).some(
          (u) => targetSet.has(u.toLowerCase()) || targetSet.has((userHandles.get(u) || "").toLowerCase())
        );
        if (!matchUser) return null;
      }

      const maxSpanObserved = Math.max(
        0,
        ...Array.from(activeBiz).map((b) => bizMaxSpanMs.get(b) || 0)
      );
      const effectiveLabel =
        maxSpanObserved <= 24 * 60 * 60 * 1000
          ? "24h"
          : windowLabel;
      const effectiveHours =
        maxSpanObserved <= 24 * 60 * 60 * 1000 ? 24 : windowHours;

      return {
        activeBiz: Array.from(activeBiz),
        activeUsers: Array.from(activeUsers),
        qualifiedBizUserSets,
        effectiveLabel,
        effectiveHours,
      };
    };

    const hit =
      evalWindow(72 * 60 * 60 * 1000, "72h", 72) ||
      evalWindow(30 * 24 * 60 * 60 * 1000, "30d", 30 * 24);

    if (!hit) return { clusterStatus: cleanCluster, notice: null };

    const userMetaMap = await fetchUserAuditMetaMap(db, hit.activeUsers);
    const distinctCities = new Set<string>();
    const distinctCountries = new Set<string>();
    const distinctCategories = new Set<string>();

    const sharedBusinesses: LiveNoticeEvidenceBusiness[] = hit.activeBiz.slice(0, 12).map((pid) => {
      const pm = placeMap.get(pid);
      if (pm?.city) distinctCities.add(pm.city.toLowerCase());
      if (pm?.country) distinctCountries.add(pm.country.toLowerCase());
      if (pm?.category) distinctCategories.add(pm.category.toLowerCase());
      const sharedCount = hit.activeUsers.filter((u) => hit.qualifiedBizUserSets.get(pid)?.has(u)).length;
      return {
        businessId: pid,
        businessName: bizNames.get(pid) || pid,
        city: pm?.city || null,
        country: pm?.country || null,
        category: pm?.category || null,
        sharedCount,
      };
    });

    const overlappingReviewers: LiveNoticeEvidenceReviewer[] = hit.activeUsers.slice(0, 15).map((uid) => {
      const meta = userMetaMap.get(uid) || userMetaMap.get(uid.toLowerCase());
      const count = hit.activeBiz.filter((b) => hit.qualifiedBizUserSets.get(b)?.has(uid)).length;
      return {
        userId: uid,
        handle: meta?.handle || userHandles.get(uid) || sanitizePublicHandle(null, uid),
        homeLocation: formatHomeLocation(meta?.homeCity, meta?.homeCountry),
        reviewCount: count,
        passkeyVerified: meta?.passkeyVerified,
      };
    });

    const spreadParts: string[] = [];
    if (distinctCountries.size >= 2) spreadParts.push(`${distinctCountries.size} countries`);
    else if (distinctCities.size >= 2) spreadParts.push(`${distinctCities.size} cities`);
    if (distinctCategories.size >= 2) spreadParts.push(`${distinctCategories.size} industries`);
    const spreadSuffix = spreadParts.length > 0 ? ` across ${spreadParts.join(" & ")}` : "";

    const summaryText = `Shared cluster: ${hit.activeUsers.length} accounts reviewed ${hit.activeBiz.length} identical businesses${spreadSuffix} within ${hit.effectiveLabel}.`;

    const evidenceReviewIds: string[] = [];
    for (const pid of hit.activeBiz) {
      for (const uid of hit.activeUsers) {
        const rev = bizToUsers.get(pid)?.get(uid);
        if (rev?.id) evidenceReviewIds.push(rev.id);
      }
    }

    const clusterStatus: CoReviewerClusterStatus = {
      detected: true,
      overlappingAccountCount: hit.activeUsers.length,
      sharedBusinessCount: hit.activeBiz.length,
      windowHours: hit.effectiveHours,
      sharedBusinesses: sharedBusinesses.map((b) => ({
        businessId: b.businessId,
        businessName: b.businessName,
        city: b.city,
        country: b.country,
        sharedReviewerCount: b.sharedCount || hit.activeUsers.length,
      })),
      overlappingReviewers: overlappingReviewers.map((u) => ({
        userId: u.userId,
        handle: u.handle,
        reviewCountInCluster: u.reviewCount || hit.activeBiz.length,
      })),
      summaryText,
    };

    const notice: LiveIntegrityNotice = {
      id: `live_rule_b_${hit.activeBiz.slice(0, 3).sort().join("_")}`,
      ruleCode: "rule_b_co_reviewer_ring",
      severity: hit.effectiveHours <= 72 ? "alert" : "warning",
      title: "Same Group Reviewed Multiple Places",
      summary: summaryText,
      windowLabel: `Within ${hit.effectiveLabel}`,
      evidenceBusinesses: sharedBusinesses,
      evidenceReviewers: overlappingReviewers,
      evidenceReviewIds,
    };

    return { clusterStatus, notice };
  } catch {
    return { clusterStatus: cleanCluster, notice: null };
  }
}

/**
 * Checks BunnyDB live for synchronized Co-Reviewer Overlap Clusters (Rule B).
 */
export async function detectCoReviewerClusterForUser(
  db: Client,
  userId: string,
  aliasIds?: string[]
): Promise<CoReviewerClusterStatus> {
  const { clusterStatus } = await detectLiveRuleBCoReviewerCluster(db, {
    targetUserIds: [userId, ...(aliasIds || [])],
  });
  return clusterStatus;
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
 * Fetches LIVE business integrity summary directly from BunnyDB:
 * - Live review counts & isolated star rating
 * - Live 12-week velocity chart & 24h/7d/30d stats
 * - Live Passkey-verified reviewer percentage
 * - Live reviewer home location spread vs. verified venue location
 * - Live Rules A (Same-Day Synchronized Activity), B (Co-Reviewer Ring), and D (Review-Bomb / Reciprocal Trading)
 */
export async function getBusinessIntegrityDetails(
  db: Client,
  businessId: string
): Promise<BusinessIntegritySummary> {
  const cleanBizId = String(businessId || "").trim();
  const checkedAt = new Date().toISOString();

  const [placeMap, reviewsRs, flagsRs] = await Promise.all([
    fetchPlaceMetaMap(db, [cleanBizId]),
    db.execute({
      sql: `SELECT id, placeId, placeName, userId, authorName, rating, createdAt, created_at_ms, integrity_status, venue_mode, data
            FROM videoReviews
            WHERE LOWER(placeId) = LOWER(?)
            ORDER BY COALESCE(created_at_ms, 0) DESC, createdAt DESC
            LIMIT 400`,
      args: [cleanBizId],
    }),
    db.execute({
      sql: `SELECT flag_type, severity, proof_json, created_at
            FROM review_integrity_flags
            WHERE LOWER(business_id) = LOWER(?)
            ORDER BY created_at DESC`,
      args: [cleanBizId],
    }),
  ]);

  const placeMeta = placeMap.get(cleanBizId) || Array.from(placeMap.values())[0] || null;
  const businessName =
    placeMeta?.name ||
    String((reviewsRs.rows[0] as any)?.placeName || cleanBizId);

  const venueHasVerifiedCoords = !isFakeDefaultCoordinate(
    placeMeta?.latitude,
    placeMeta?.longitude,
    placeMeta?.city
  );
  const isGlobal = isGlobalBrandDomain(cleanBizId, placeMeta?.brandDomain);
  const venueMode: VenueMode =
    placeMeta?.entityType === "website" || placeMeta?.entityType === "product" || isGlobal
      ? "online"
      : "physical";
  const venueCity = venueMode === "physical" && venueHasVerifiedCoords ? placeMeta?.city || null : null;
  const venueCountry = venueMode === "physical" && venueHasVerifiedCoords ? placeMeta?.country || null : null;

  let countedCount = 0;
  let excludedCount = 0;
  let flaggedSoftCount = 0;
  let countedRatingSum = 0;
  let allRatingSum = 0;

  const parsedReviews: ParsedBusinessReviewRow[] = (reviewsRs.rows as any[]).map((r) => {
    const rating = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
    const status = (String(r.integrity_status || "standard") as IntegrityStatus);
    allRatingSum += rating;
    if (status === "excluded_from_score") {
      excludedCount++;
    } else {
      countedCount++;
      countedRatingSum += rating;
      if (status === "flagged_soft") flaggedSoftCount++;
    }
    return {
      id: String(r.id),
      userId: String(r.userId || "").trim(),
      handle: sanitizePublicHandle(r.authorName, r.userId),
      businessId: String(r.placeId || cleanBizId),
      businessName: String(r.placeName || businessName),
      rating,
      ms: parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null),
      integrityStatus: status,
    };
  });

  const totalReviewCount = parsedReviews.length;
  const isolatedAvgRating =
    countedCount > 0 ? Math.round((countedRatingSum / countedCount) * 10) / 10 : 0;
  const avgRatingAll =
    totalReviewCount > 0 ? Math.round((allRatingSum / totalReviewCount) * 10) / 10 : 0;

  // Live user metadata (Passkey verification % + Reviewer home location spread)
  const reviewerIds = Array.from(new Set(parsedReviews.map((r) => r.userId).filter(Boolean)));
  const userMetaMap = await fetchUserAuditMetaMap(db, reviewerIds);

  let passkeyVerifiedCount = 0;
  let localCount = 0;
  let outOfRegionCount = 0;
  let unverifiedHomeCount = 0;
  const homeLocCounter = new Map<string, { label: string; count: number; isLocal: boolean }>();

  const reviewAuthorPasskeyMap = new Map<string, boolean>();
  for (const row of reviewsRs.rows as any[]) {
    const parsed = safeParseJson<any>(row.data);
    const uid = String(row.userId || "").trim().toLowerCase();
    if (uid && (parsed?.author?.passkeyProtected || parsed?.author?.isVerified)) {
      reviewAuthorPasskeyMap.set(uid, true);
    }
  }

  for (const r of parsedReviews) {
    const meta = userMetaMap.get(r.userId) || userMetaMap.get(r.userId.toLowerCase());
    if (meta?.passkeyVerified || reviewAuthorPasskeyMap.get(r.userId.toLowerCase())) {
      passkeyVerifiedCount++;
    }
    const region = classifyRegionMatch(meta?.homeCity, meta?.homeCountry, venueCity, venueCountry);
    if (region === "local") localCount++;
    else if (region === "out_of_region") outOfRegionCount++;
    else unverifiedHomeCount++;

    const homeLabel = formatHomeLocation(meta?.homeCity, meta?.homeCountry);
    if (homeLabel) {
      const key = homeLabel.toLowerCase();
      const existing = homeLocCounter.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        homeLocCounter.set(key, {
          label: homeLabel,
          count: 1,
          isLocal: region === "local",
        });
      }
    }
  }

  const passkeyVerifiedPct =
    totalReviewCount > 0 ? Math.round((passkeyVerifiedCount / totalReviewCount) * 100) : 0;

  const reviewerLocationSpread: BusinessReviewerLocationSpread = {
    localCount,
    outOfRegionCount,
    unverifiedHomeCount,
    topHomeLocations: Array.from(homeLocCounter.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6) as BusinessLocationSpreadItem[],
  };

  // Run LIVE BunnyDB detection for Rules A, B, D1, D2, E + Co-Reviewer Network Overlap in parallel
  const [ruleBResult, ruleD2Notices, coReviewerNetworkOverlap, ruleENotices] = await Promise.all([
    detectLiveRuleBCoReviewerCluster(db, { targetBusinessId: cleanBizId }),
    detectLiveRuleD2ReciprocalTrading(db, { businessId: cleanBizId }),
    queryLiveBusinessCoReviewerNetworkOverlap(db, cleanBizId, {
      businessName,
      venueCity,
      venueCountry,
    }),
    detectLiveRuleEDuplicateCaptions(db, { businessId: cleanBizId }),
  ]);

  const ruleANotice = evaluateRuleASynchronizedActivity(
    cleanBizId,
    businessName,
    venueCity,
    venueCountry,
    placeMeta?.category || null,
    parsedReviews,
    userMetaMap
  );
  const ruleD1Notice = evaluateRuleD1ReviewBomb(
    cleanBizId,
    businessName,
    venueCity,
    venueCountry,
    placeMeta?.category || null,
    parsedReviews,
    userMetaMap
  );

  const liveNotices: LiveIntegrityNotice[] = [];
  if (ruleD1Notice) liveNotices.push(ruleD1Notice);
  if (ruleBResult.notice) liveNotices.push(ruleBResult.notice);
  if (ruleANotice) liveNotices.push(ruleANotice);
  for (const n of ruleD2Notices) liveNotices.push(n);
  for (const n of ruleENotices) liveNotices.push(n);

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

  if (ruleD1Notice || ruleANotice || burstSummary) activeAlertType = "velocity_burst";
  else if (ruleBResult.clusterStatus.detected || overlapSummary) activeAlertType = "reviewer_ring_overlap";

  // Live velocity stats & 12-week SVG activity chart
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const weekMs = 7 * dayMs;
  const last24h = parsedReviews.filter((r) => now - r.ms <= dayMs).length;
  const last7d = parsedReviews.filter((r) => now - r.ms <= weekMs).length;
  const last30d = parsedReviews.filter((r) => now - r.ms <= 30 * dayMs).length;

  const points: BusinessActivityPoint[] = [];
  for (let w = 11; w >= 0; w--) {
    const endMs = now - w * weekMs;
    const startMs = endMs - weekMs;
    const inWeek = parsedReviews.filter((r) => r.ms > startMs && r.ms <= endMs);
    const flaggedCount = inWeek.filter((r) => r.integrityStatus !== "standard").length;
    const countedInWeek = inWeek.filter((r) => r.integrityStatus !== "excluded_from_score").length;
    const dt = new Date(startMs);
    points.push({
      weekStart: dt.toISOString().slice(0, 10),
      label: dt.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      totalCount: inWeek.length,
      countedCount: countedInWeek,
      flaggedCount,
      isBurstSpike:
        flaggedCount >= 3 ||
        (w === 0 && (Boolean(ruleANotice) || Boolean(ruleD1Notice))) ||
        (activeAlertType === "velocity_burst" && w === 0 && inWeek.length >= 3),
    });
  }

  return {
    businessId: cleanBizId,
    businessName,
    venueCity,
    venueCountry,
    venueMode,
    activeAlertType,
    countedReviewCount: countedCount,
    excludedReviewCount: excludedCount,
    flaggedSoftCount,
    isolatedAvgRating,
    totalReviewCount,
    passkeyVerifiedCount,
    passkeyVerifiedPct,
    velocityStats: {
      last24h,
      last7d,
      last30d,
      avgRatingAll,
    },
    reviewerLocationSpread,
    burstSummary,
    overlapSummary,
    clusterStatus: ruleBResult.clusterStatus,
    coReviewerNetworkOverlap,
    liveNotices,
    hasSixtyMinuteSpike: Boolean(burstSummary && burstSummary.burstWindowHours <= 1),
    activitySeries: points,
    checkedAt,
    updatedAt: checkedAt,
  };
}

function formatOverlapWindowLabel(spanMs: number): string {
  const hours = Math.max(1, Math.ceil(spanMs / (60 * 60 * 1000)));
  if (hours <= 24) return "within 24h";
  if (hours <= 48) return "within 48h";
  if (hours <= 72) return "within 72h";
  const days = Math.max(1, Math.ceil(hours / 24));
  return `within ${days}d`;
}

function formatVenueLocationLabel(city?: string | null, country?: string | null): string | null {
  const c = String(city || "").trim();
  const co = String(country || "").trim();
  const cleanCity = c && c.toLowerCase() !== "online" ? c : "";
  const cleanCountry = co && co.toLowerCase() !== "online" ? co : "";
  if (cleanCity && cleanCountry) return `${cleanCity}, ${cleanCountry}`;
  return cleanCity || cleanCountry || null;
}

function areDifferentLocations(
  cityA?: string | null,
  countryA?: string | null,
  cityB?: string | null,
  countryB?: string | null
): boolean {
  const cA = String(cityA || "").trim().toLowerCase();
  const cB = String(cityB || "").trim().toLowerCase();
  const coA = String(countryA || "").trim().toLowerCase();
  const coB = String(countryB || "").trim().toLowerCase();
  if (coA && coB && coA !== coB) return true;
  if (cA && cB && cA !== "online" && cB !== "online" && cA !== cB) return true;
  return false;
}

/**
 * Multi-hop Fake Review Watch matrix builder:
 * Expands from all shared reviewers into every business reviewed by >= 2 of those accounts
 * (e.g., Business A in Paris -> Business B in Tokyo -> Business C in Austin -> Business D in Toronto)
 * so consumers can visually verify the full connected network footprint in one grid.
 */
async function buildConnectedCoReviewerNetworkMatrix(
  db: Client,
  seedUserIds: string[],
  primaryBusinessId?: string | null
): Promise<CoReviewerNetworkMatrix | null> {
  const cleanUserIds = Array.from(
    new Set(seedUserIds.map((u) => String(u || "").trim()).filter(Boolean))
  ).slice(0, 40);
  if (cleanUserIds.length < 2) return null;

  try {
    const userPh = cleanUserIds.map(() => "?").join(",");
    const rs = await db.execute({
      sql: `SELECT
              LOWER(r.placeId) AS business_id,
              COALESCE(p.name, r.placeName, r.placeId) AS business_name,
              p.city AS city,
              p.country AS country,
              p.category AS category,
              r.userId AS user_id,
              COALESCE(u.name, r.authorName) AS raw_name,
              r.rating AS rating,
              r.createdAt AS created_at,
              r.created_at_ms AS created_at_ms
            FROM videoReviews r
            LEFT JOIN places p ON LOWER(p.id) = LOWER(r.placeId)
            LEFT JOIN users u ON u.id = r.userId
            WHERE r.userId IN (${userPh})
              AND r.placeId IS NOT NULL AND TRIM(r.placeId) != ''
            ORDER BY COALESCE(r.created_at_ms, 0) DESC
            LIMIT 600`,
      args: cleanUserIds,
    });

    const bizReviewers = new Map<
      string,
      {
        businessId: string;
        businessName: string;
        city: string | null;
        country: string | null;
        category: string | null;
        userIds: Set<string>;
      }
    >();

    const userAllRatings = new Map<string, number[]>();
    const userHandleMap = new Map<string, string>();
    const cellLookup = new Map<string, CoReviewerMatrixCell & { ms: number }>();

    for (const row of rs.rows as any[]) {
      const bid = String(row.business_id || "").trim().toLowerCase();
      const uid = String(row.user_id || "").trim();
      if (!bid || !uid) continue;

      const rating = Math.min(5, Math.max(1, Math.round(Number(row.rating) || 5)));
      const ms = parseTimestampMs(row.created_at, Number(row.created_at_ms) || null);
      if (!userHandleMap.has(uid)) {
        userHandleMap.set(uid, sanitizePublicHandle(row.raw_name, uid));
      }
      if (!userAllRatings.has(uid)) userAllRatings.set(uid, []);
      userAllRatings.get(uid)!.push(rating);

      if (!bizReviewers.has(bid)) {
        bizReviewers.set(bid, {
          businessId: bid,
          businessName: String(row.business_name || bid).trim(),
          city: row.city ? String(row.city).trim() : null,
          country: row.country ? String(row.country).trim() : null,
          category: row.category ? String(row.category).trim() : null,
          userIds: new Set(),
        });
      }
      bizReviewers.get(bid)!.userIds.add(uid);

      const cellKey = `${uid}|${bid}`;
      if (!cellLookup.has(cellKey)) {
        cellLookup.set(cellKey, {
          businessId: bid,
          rating,
          reviewedAt: new Date(ms).toISOString(),
          ms,
        });
      }
    }

    const primaryLower = primaryBusinessId ? primaryBusinessId.trim().toLowerCase() : null;
    // Keep only businesses hit by >= 2 accounts from the shared reviewer pool
    const connectedBusinesses = Array.from(bizReviewers.values())
      .filter((b) => b.userIds.size >= 2)
      .sort((a, b) => {
        if (primaryLower && a.businessId === primaryLower) return -1;
        if (primaryLower && b.businessId === primaryLower) return 1;
        return b.userIds.size - a.userIds.size;
      })
      .slice(0, 8);

    if (connectedBusinesses.length < 2) return null;

    const selectedBizIds = new Set(connectedBusinesses.map((b) => b.businessId));
    const matrixBusinesses: CoReviewerMatrixBusiness[] = connectedBusinesses.map((b) => ({
      businessId: b.businessId,
      businessName: b.businessName,
      location: formatVenueLocationLabel(b.city, b.country),
      category: b.category,
      sharedReviewerCount: b.userIds.size,
      isPrimary: Boolean(primaryLower && b.businessId === primaryLower),
    }));

    const reviewerRows: CoReviewerMatrixRow[] = [];
    const matrixTimestamps: number[] = [];

    for (const uid of cleanUserIds) {
      const cells: Record<string, CoReviewerMatrixCell> = {};
      let hitCount = 0;
      for (const bid of selectedBizIds) {
        const c = cellLookup.get(`${uid}|${bid}`);
        if (c) {
          cells[bid] = {
            businessId: c.businessId,
            rating: c.rating,
            reviewedAt: c.reviewedAt,
          };
          hitCount++;
          if (Number.isFinite(c.ms) && c.ms > 0) matrixTimestamps.push(c.ms);
        }
      }
      if (hitCount < 2) continue;

      const ratings = userAllRatings.get(uid) || [];
      const extremeCount = ratings.filter((r) => r === 1 || r === 5).length;
      const extremeRatingPct =
        ratings.length > 0 ? Math.round((extremeCount / ratings.length) * 100) : 0;

      reviewerRows.push({
        userId: uid,
        handle: userHandleMap.get(uid) || sanitizePublicHandle(null, uid),
        businessesHitCount: hitCount,
        extremeRatingPct,
        cells,
      });
    }

    if (reviewerRows.length < 2) return null;
    reviewerRows.sort((a, b) => b.businessesHitCount - a.businessesHitCount);

    const citySet = new Set<string>();
    const countrySet = new Set<string>();
    const categorySet = new Set<string>();
    for (const b of connectedBusinesses) {
      if (b.city && b.city.toLowerCase() !== "online") citySet.add(b.city.toLowerCase());
      if (b.country && b.country.toLowerCase() !== "online") countrySet.add(b.country.toLowerCase());
      if (b.category) categorySet.add(b.category.toLowerCase());
    }

    const earliestMs = matrixTimestamps.length > 0 ? Math.min(...matrixTimestamps) : Date.now();
    const latestMs = matrixTimestamps.length > 0 ? Math.max(...matrixTimestamps) : earliestMs;

    return {
      businesses: matrixBusinesses,
      reviewers: reviewerRows.slice(0, 15),
      distinctCitiesCount: citySet.size,
      distinctCountriesCount: countrySet.size,
      distinctCategoriesCount: categorySet.size,
      windowLabel: formatOverlapWindowLabel(Math.max(0, latestMs - earliestMs)),
      earliestTimestamp: new Date(earliestMs).toISOString(),
      latestTimestamp: new Date(latestMs).toISOString(),
      isMultiLocation: citySet.size >= 2 || countrySet.size >= 2,
      isMultiIndustry: categorySet.size >= 2,
    };
  } catch (err: any) {
    console.warn("[Integrity] Co-Reviewer Network Matrix warning:", err?.message || err);
    return null;
  }
}

function normalizeCaptionForDuplicateCheck(raw?: string | null): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * RULE E — Duplicate / Copy-Paste Caption Detection (Fake Review Watch Template Check):
 * Flags when >= 2 distinct accounts submit identical normalized caption text (>= 25 chars)
 * on the same business or across businesses.
 */
async function detectLiveRuleEDuplicateCaptions(
  _db: Client,
  _scope: { businessId?: string; userId?: string }
): Promise<LiveIntegrityNotice[]> {
  // Yoouz uses live photo & video reviews (no written text reviews), so text-duplication checks do not apply.
  return [];
}

async function _legacyDetectLiveRuleEDuplicateCaptions(
  db: Client,
  scope: { businessId?: string; userId?: string }
): Promise<LiveIntegrityNotice[]> {
  try {
    let candidateRs;
    if (scope.businessId) {
      candidateRs = await db.execute({
        sql: `SELECT id, placeId, placeName, userId, authorName, rating, createdAt, created_at_ms, data
              FROM videoReviews
              WHERE LOWER(placeId) = LOWER(?)
                AND userId IS NOT NULL AND TRIM(userId) != ''
              LIMIT 300`,
        args: [scope.businessId],
      });
    } else if (scope.userId) {
      // Pull this reviewer's captions first, then compare against all reviews
      const ownRs = await db.execute({
        sql: `SELECT id, placeId, placeName, userId, authorName, rating, createdAt, created_at_ms, data
              FROM videoReviews
              WHERE LOWER(userId) = LOWER(?)
              LIMIT 100`,
        args: [scope.userId],
      });
      const ownNormSet = new Set<string>();
      for (const r of ownRs.rows as any[]) {
        const parsed = safeParseJson<any>(r.data);
        const norm = normalizeCaptionForDuplicateCheck(parsed?.caption || parsed?.description || parsed?.text);
        if (norm.length >= 25) ownNormSet.add(norm);
      }
      if (ownNormSet.size === 0) return [];

      candidateRs = await db.execute({
        sql: `SELECT id, placeId, placeName, userId, authorName, rating, createdAt, created_at_ms, data
              FROM videoReviews
              WHERE userId IS NOT NULL AND TRIM(userId) != ''
              ORDER BY COALESCE(created_at_ms, 0) DESC
              LIMIT 600`,
        args: [],
      });

      const groups = new Map<string, any[]>();
      for (const r of candidateRs.rows as any[]) {
        const parsed = safeParseJson<any>(r.data);
        const norm = normalizeCaptionForDuplicateCheck(parsed?.caption || parsed?.description || parsed?.text);
        if (norm.length >= 25 && ownNormSet.has(norm)) {
          if (!groups.has(norm)) groups.set(norm, []);
          groups.get(norm)!.push(r);
        }
      }
      return buildDuplicateCaptionNotices(groups);
    } else {
      return [];
    }

    const groups = new Map<string, any[]>();
    for (const r of candidateRs.rows as any[]) {
      const parsed = safeParseJson<any>(r.data);
      const norm = normalizeCaptionForDuplicateCheck(parsed?.caption || parsed?.description || parsed?.text);
      if (norm.length < 25) continue;
      if (!groups.has(norm)) groups.set(norm, []);
      groups.get(norm)!.push(r);
    }
    return buildDuplicateCaptionNotices(groups);
  } catch {
    return [];
  }
}

function buildDuplicateCaptionNotices(groups: Map<string, any[]>): LiveIntegrityNotice[] {
  const notices: LiveIntegrityNotice[] = [];
  for (const [normText, rows] of groups.entries()) {
    const distinctUsers = new Map<string, any>();
    const distinctBiz = new Map<string, { businessId: string; businessName: string }>();
    const times: number[] = [];

    for (const r of rows) {
      const uid = String(r.userId || "").trim();
      if (!uid) continue;
      if (!distinctUsers.has(uid.toLowerCase())) distinctUsers.set(uid.toLowerCase(), r);
      const pid = String(r.placeId || "").trim();
      if (pid && !distinctBiz.has(pid.toLowerCase())) {
        distinctBiz.set(pid.toLowerCase(), {
          businessId: pid,
          businessName: String(r.placeName || pid).trim(),
        });
      }
      const ms = parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null);
      if (ms > 0) times.push(ms);
    }

    if (distinctUsers.size < 2) continue;

    const spanMs = times.length >= 2 ? Math.max(...times) - Math.min(...times) : 0;
    const snippet = normText.length > 72 ? `${normText.slice(0, 72)}…` : normText;

    notices.push({
      id: `live_rule_e_dup_${crypto.createHash("sha1").update(normText).digest("hex").slice(0, 10)}`,
      ruleCode: "rule_e_duplicate_caption",
      severity: distinctUsers.size >= 3 ? "alert" : "warning",
      title: "Duplicate Caption Notice",
      summary: `${distinctUsers.size} separate accounts posted identical review text ("${snippet}") across ${distinctBiz.size} ${distinctBiz.size === 1 ? "business" : "businesses"}.`,
      windowLabel: spanMs > 0 ? formatOverlapWindowLabel(spanMs) : "Exact match",
      evidenceBusinesses: Array.from(distinctBiz.values()).slice(0, 6),
      evidenceReviewers: Array.from(distinctUsers.values())
        .slice(0, 8)
        .map((r) => ({
          userId: String(r.userId),
          handle: sanitizePublicHandle(r.authorName, String(r.userId)),
          rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
        })),
      evidenceReviewIds: rows.map((r) => String(r.id)).slice(0, 12),
    });

    if (notices.length >= 2) break;
  }
  return notices;
}

/**
 * Live SQL self-join against Bunny Database answering:
 * "Do any of the reviewers who reviewed Business A also appear together reviewing Business B?"
 * Triggers visibly whenever >= 2 distinct reviewers overlap across another business.
 */
export async function queryLiveBusinessCoReviewerNetworkOverlap(
  db: Client,
  businessId: string,
  sourceMeta: {
    businessName: string;
    venueCity?: string | null;
    venueCountry?: string | null;
  }
): Promise<CoReviewerNetworkOverlapReport> {
  const checkedAt = new Date().toISOString();
  const cleanBizId = String(businessId || "").trim();
  let checkedReviewsCount = 0;

  try {
    const countRs = await db.execute({
      sql: `SELECT COUNT(*) AS total FROM videoReviews`,
      args: [],
    });
    checkedReviewsCount = Number((countRs.rows[0] as any)?.total || 0);
  } catch {}

  if (!cleanBizId) {
    return { checkedReviewsCount, totalOverlappingBusinesses: 0, overlaps: [], checkedAt };
  }

  try {
    const overlapRs = await db.execute({
      sql: `SELECT
              LOWER(r2.placeId) AS other_business_id,
              COALESCE(p.name, MAX(r2.placeName), r2.placeId) AS other_business_name,
              p.city AS other_city,
              p.country AS other_country,
              COUNT(DISTINCT r2.userId) AS shared_reviewer_count,
              MIN(COALESCE(r2.created_at_ms, CAST(strftime('%s', r2.createdAt) AS INTEGER) * 1000)) AS earliest_ms,
              MAX(COALESCE(r2.created_at_ms, CAST(strftime('%s', r2.createdAt) AS INTEGER) * 1000)) AS latest_ms
            FROM videoReviews r1
            INNER JOIN videoReviews r2
              ON r1.userId = r2.userId
              AND LOWER(r1.placeId) != LOWER(r2.placeId)
            LEFT JOIN places p
              ON LOWER(p.id) = LOWER(r2.placeId)
            WHERE LOWER(r1.placeId) = LOWER(?)
              AND r1.userId IS NOT NULL AND TRIM(r1.userId) != ''
              AND r2.placeId IS NOT NULL AND TRIM(r2.placeId) != ''
            GROUP BY LOWER(r2.placeId)
            HAVING COUNT(DISTINCT r2.userId) >= 2
            ORDER BY shared_reviewer_count DESC, latest_ms DESC
            LIMIT 25`,
      args: [cleanBizId],
    });

    if (overlapRs.rows.length === 0) {
      return { checkedReviewsCount, totalOverlappingBusinesses: 0, overlaps: [], checkedAt };
    }

    const otherBizIds = overlapRs.rows
      .map((r: any) => String(r.other_business_id || "").trim())
      .filter(Boolean);
    const otherPh = otherBizIds.map(() => "LOWER(?)").join(",");

    const detailsRs = await db.execute({
      sql: `SELECT
              r1.userId AS user_id,
              COALESCE(u.name, r1.authorName, r2.authorName) AS raw_name,
              LOWER(r2.placeId) AS other_business_id,
              r1.rating AS source_rating,
              r2.rating AS other_rating,
              r1.createdAt AS source_created_at,
              r1.created_at_ms AS source_ms,
              r2.createdAt AS other_created_at,
              r2.created_at_ms AS other_ms
            FROM videoReviews r1
            INNER JOIN videoReviews r2
              ON r1.userId = r2.userId
              AND LOWER(r1.placeId) != LOWER(r2.placeId)
            LEFT JOIN users u
              ON u.id = r1.userId
            WHERE LOWER(r1.placeId) = LOWER(?)
              AND LOWER(r2.placeId) IN (${otherPh})
            ORDER BY COALESCE(r2.created_at_ms, 0) DESC
            LIMIT 250`,
      args: [cleanBizId, ...otherBizIds],
    });

    const reviewersByOtherBiz = new Map<string, Map<string, CoReviewerNetworkOverlapReviewer & { minMs: number; maxMs: number }>>();
    for (const row of detailsRs.rows as any[]) {
      const obid = String(row.other_business_id || "").trim().toLowerCase();
      const uid = String(row.user_id || "").trim();
      if (!obid || !uid) continue;

      const sMs = parseTimestampMs(row.source_created_at, Number(row.source_ms) || null);
      const oMs = parseTimestampMs(row.other_created_at, Number(row.other_ms) || null);
      const minMs = Math.min(sMs, oMs);
      const maxMs = Math.max(sMs, oMs);

      if (!reviewersByOtherBiz.has(obid)) reviewersByOtherBiz.set(obid, new Map());
      const map = reviewersByOtherBiz.get(obid)!;
      if (!map.has(uid)) {
        map.set(uid, {
          userId: uid,
          handle: sanitizePublicHandle(row.raw_name, uid),
          sourceRating: Math.min(5, Math.max(1, Math.round(Number(row.source_rating) || 5))),
          otherRating: Math.min(5, Math.max(1, Math.round(Number(row.other_rating) || 5))),
          sourceReviewedAt: new Date(sMs).toISOString(),
          otherReviewedAt: new Date(oMs).toISOString(),
          minMs,
          maxMs,
        });
      }
    }

    const sourceLocation = formatVenueLocationLabel(sourceMeta.venueCity, sourceMeta.venueCountry);
    const overlaps: CoReviewerNetworkOverlapMatch[] = [];

    for (const row of overlapRs.rows as any[]) {
      const otherBizId = String(row.other_business_id || "").trim();
      const otherBizName = String(row.other_business_name || otherBizId).trim();
      const otherCity = row.other_city ? String(row.other_city) : null;
      const otherCountry = row.other_country ? String(row.other_country) : null;
      const otherLocation = formatVenueLocationLabel(otherCity, otherCountry);

      const revEntries = Array.from(reviewersByOtherBiz.get(otherBizId.toLowerCase())?.values() || []);
      const sharedReviewerCount = Math.max(
        Number(row.shared_reviewer_count || 0),
        revEntries.length
      );
      if (sharedReviewerCount < 2) continue;

      const allTimes = revEntries.flatMap((r) => [r.minMs, r.maxMs]).filter((n) => Number.isFinite(n) && n > 0);
      const earliestMs = allTimes.length > 0 ? Math.min(...allTimes) : Number(row.earliest_ms || Date.now());
      const latestMs = allTimes.length > 0 ? Math.max(...allTimes) : Number(row.latest_ms || earliestMs);
      const spanMs = Math.max(0, latestMs - earliestMs);
      const windowLabel = formatOverlapWindowLabel(spanMs);
      const isCrossLocation = areDifferentLocations(
        sourceMeta.venueCity,
        sourceMeta.venueCountry,
        otherCity,
        otherCountry
      );

      const otherDisplay = otherLocation ? `${otherBizName} (${otherLocation})` : otherBizName;
      const summarySentence = `${sharedReviewerCount} reviewers of ${sourceMeta.businessName} also reviewed ${otherDisplay} ${windowLabel}`;

      overlaps.push({
        sourceBusinessId: cleanBizId,
        sourceBusinessName: sourceMeta.businessName,
        sourceLocation,
        otherBusinessId: otherBizId,
        otherBusinessName: otherBizName,
        otherLocation,
        sharedReviewerCount,
        isCrossLocation,
        windowLabel,
        earliestTimestamp: new Date(earliestMs).toISOString(),
        latestTimestamp: new Date(latestMs).toISOString(),
        summarySentence,
        reviewers: revEntries.slice(0, 12).map(({ minMs: _a, maxMs: _b, ...clean }) => clean),
      });
    }

    const seedUserIds = Array.from(
      new Set(overlaps.flatMap((m) => m.reviewers.map((r) => r.userId)))
    );
    const networkMatrix =
      seedUserIds.length >= 2
        ? await buildConnectedCoReviewerNetworkMatrix(db, seedUserIds, cleanBizId)
        : null;

    return {
      checkedReviewsCount,
      totalOverlappingBusinesses: overlaps.length,
      overlaps,
      networkMatrix,
      checkedAt,
    };
  } catch (err: any) {
    console.warn("[Integrity] Co-Reviewer Network Overlap business query warning:", err?.message || err);
    return { checkedReviewsCount, totalOverlappingBusinesses: 0, overlaps: [], networkMatrix: null, checkedAt };
  }
}

/**
 * Live SQL self-join against Bunny Database for a Reviewer Profile (`/@username`):
 * Checks every business reviewed by this user to see if >= 2 reviewers of any of those
 * businesses also appear together reviewing another business (same city or cross-location).
 */
export async function queryLiveReviewerCoReviewerNetworkOverlap(
  db: Client,
  reviewedBusinessIds: string[]
): Promise<CoReviewerNetworkOverlapReport> {
  const checkedAt = new Date().toISOString();
  let checkedReviewsCount = 0;

  try {
    const countRs = await db.execute({
      sql: `SELECT COUNT(*) AS total FROM videoReviews`,
      args: [],
    });
    checkedReviewsCount = Number((countRs.rows[0] as any)?.total || 0);
  } catch {}

  const cleanIds = Array.from(
    new Set(reviewedBusinessIds.map((id) => String(id || "").trim().toLowerCase()).filter(Boolean))
  ).slice(0, 40);

  if (cleanIds.length === 0) {
    return { checkedReviewsCount, totalOverlappingBusinesses: 0, overlaps: [], checkedAt };
  }

  try {
    const ph = cleanIds.map(() => "LOWER(?)").join(",");
    const overlapRs = await db.execute({
      sql: `SELECT
              LOWER(r1.placeId) AS source_business_id,
              COALESCE(p1.name, MAX(r1.placeName), r1.placeId) AS source_business_name,
              p1.city AS source_city,
              p1.country AS source_country,
              LOWER(r2.placeId) AS other_business_id,
              COALESCE(p2.name, MAX(r2.placeName), r2.placeId) AS other_business_name,
              p2.city AS other_city,
              p2.country AS other_country,
              COUNT(DISTINCT r2.userId) AS shared_reviewer_count,
              MIN(COALESCE(r2.created_at_ms, CAST(strftime('%s', r2.createdAt) AS INTEGER) * 1000)) AS earliest_ms,
              MAX(COALESCE(r2.created_at_ms, CAST(strftime('%s', r2.createdAt) AS INTEGER) * 1000)) AS latest_ms
            FROM videoReviews r1
            INNER JOIN videoReviews r2
              ON r1.userId = r2.userId
              AND LOWER(r1.placeId) != LOWER(r2.placeId)
            LEFT JOIN places p1 ON LOWER(p1.id) = LOWER(r1.placeId)
            LEFT JOIN places p2 ON LOWER(p2.id) = LOWER(r2.placeId)
            WHERE LOWER(r1.placeId) IN (${ph})
              AND r1.userId IS NOT NULL AND TRIM(r1.userId) != ''
              AND r2.placeId IS NOT NULL AND TRIM(r2.placeId) != ''
            GROUP BY LOWER(r1.placeId), LOWER(r2.placeId)
            HAVING COUNT(DISTINCT r2.userId) >= 2
            ORDER BY shared_reviewer_count DESC, latest_ms DESC
            LIMIT 30`,
      args: cleanIds,
    });

    if (overlapRs.rows.length === 0) {
      return { checkedReviewsCount, totalOverlappingBusinesses: 0, overlaps: [], checkedAt };
    }

    // Deduplicate unordered pairs {A, B} / {B, A}
    const seenPairs = new Set<string>();
    const uniqueRows: any[] = [];
    for (const row of overlapRs.rows as any[]) {
      const a = String(row.source_business_id || "").toLowerCase();
      const b = String(row.other_business_id || "").toLowerCase();
      if (!a || !b || a === b) continue;
      const pairKey = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);
      uniqueRows.push(row);
    }

    const overlaps: CoReviewerNetworkOverlapMatch[] = [];
    const distinctOtherBizIds = new Set<string>();

    for (const row of uniqueRows.slice(0, 12)) {
      const sourceBizId = String(row.source_business_id || "").trim();
      const sourceBizName = String(row.source_business_name || sourceBizId).trim();
      const sourceCity = row.source_city ? String(row.source_city) : null;
      const sourceCountry = row.source_country ? String(row.source_country) : null;
      const sourceLocation = formatVenueLocationLabel(sourceCity, sourceCountry);

      const otherBizId = String(row.other_business_id || "").trim();
      const otherBizName = String(row.other_business_name || otherBizId).trim();
      const otherCity = row.other_city ? String(row.other_city) : null;
      const otherCountry = row.other_country ? String(row.other_country) : null;
      const otherLocation = formatVenueLocationLabel(otherCity, otherCountry);

      const detRs = await db.execute({
        sql: `SELECT
                r1.userId AS user_id,
                COALESCE(u.name, r1.authorName, r2.authorName) AS raw_name,
                r1.rating AS source_rating,
                r2.rating AS other_rating,
                r1.createdAt AS source_created_at,
                r1.created_at_ms AS source_ms,
                r2.createdAt AS other_created_at,
                r2.created_at_ms AS other_ms
              FROM videoReviews r1
              INNER JOIN videoReviews r2
                ON r1.userId = r2.userId
              LEFT JOIN users u
                ON u.id = r1.userId
              WHERE LOWER(r1.placeId) = LOWER(?)
                AND LOWER(r2.placeId) = LOWER(?)
                AND r1.userId IS NOT NULL AND TRIM(r1.userId) != ''
              LIMIT 40`,
        args: [sourceBizId, otherBizId],
      });

      const revMap = new Map<string, CoReviewerNetworkOverlapReviewer & { minMs: number; maxMs: number }>();
      for (const dr of detRs.rows as any[]) {
        const uid = String(dr.user_id || "").trim();
        if (!uid || revMap.has(uid)) continue;
        const sMs = parseTimestampMs(dr.source_created_at, Number(dr.source_ms) || null);
        const oMs = parseTimestampMs(dr.other_created_at, Number(dr.other_ms) || null);
        revMap.set(uid, {
          userId: uid,
          handle: sanitizePublicHandle(dr.raw_name, uid),
          sourceRating: Math.min(5, Math.max(1, Math.round(Number(dr.source_rating) || 5))),
          otherRating: Math.min(5, Math.max(1, Math.round(Number(dr.other_rating) || 5))),
          sourceReviewedAt: new Date(sMs).toISOString(),
          otherReviewedAt: new Date(oMs).toISOString(),
          minMs: Math.min(sMs, oMs),
          maxMs: Math.max(sMs, oMs),
        });
      }

      const revEntries = Array.from(revMap.values());
      const sharedReviewerCount = Math.max(Number(row.shared_reviewer_count || 0), revEntries.length);
      if (sharedReviewerCount < 2) continue;

      distinctOtherBizIds.add(otherBizId.toLowerCase());
      const allTimes = revEntries.flatMap((r) => [r.minMs, r.maxMs]).filter((n) => Number.isFinite(n) && n > 0);
      const earliestMs = allTimes.length > 0 ? Math.min(...allTimes) : Number(row.earliest_ms || Date.now());
      const latestMs = allTimes.length > 0 ? Math.max(...allTimes) : Number(row.latest_ms || earliestMs);
      const windowLabel = formatOverlapWindowLabel(Math.max(0, latestMs - earliestMs));
      const isCrossLocation = areDifferentLocations(sourceCity, sourceCountry, otherCity, otherCountry);
      const otherDisplay = otherLocation ? `${otherBizName} (${otherLocation})` : otherBizName;
      const summarySentence = `${sharedReviewerCount} reviewers of ${sourceBizName} also reviewed ${otherDisplay} ${windowLabel}`;

      overlaps.push({
        sourceBusinessId: sourceBizId,
        sourceBusinessName: sourceBizName,
        sourceLocation,
        otherBusinessId: otherBizId,
        otherBusinessName: otherBizName,
        otherLocation,
        sharedReviewerCount,
        isCrossLocation,
        windowLabel,
        earliestTimestamp: new Date(earliestMs).toISOString(),
        latestTimestamp: new Date(latestMs).toISOString(),
        summarySentence,
        reviewers: revEntries.slice(0, 12).map(({ minMs: _a, maxMs: _b, ...clean }) => clean),
      });
    }

    const seedUserIds = Array.from(
      new Set(overlaps.flatMap((m) => m.reviewers.map((r) => r.userId)))
    );
    const networkMatrix =
      seedUserIds.length >= 2
        ? await buildConnectedCoReviewerNetworkMatrix(db, seedUserIds, null)
        : null;

    return {
      checkedReviewsCount,
      totalOverlappingBusinesses: distinctOtherBizIds.size,
      overlaps,
      networkMatrix,
      checkedAt,
    };
  } catch (err: any) {
    console.warn("[Integrity] Co-Reviewer Network Overlap reviewer query warning:", err?.message || err);
    return { checkedReviewsCount, totalOverlappingBusinesses: 0, overlaps: [], networkMatrix: null, checkedAt };
  }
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
  let passkeyVerified = Boolean(
    userData?.passkeyProtected ||
      userData?.isVerified ||
      String(userData?.status || "").toLowerCase() === "verified" ||
      (Array.isArray(userData?.passkeyCredentials) && userData.passkeyCredentials.length > 0)
  );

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
  if (!passkeyVerified) {
    for (const r of rows) {
      const parsed = typeof r.data === "string" ? safeParseJson<any>(r.data) : r.data;
      if (parsed?.author?.passkeyProtected || parsed?.author?.isVerified || parsed?.passkeyProtected) {
        passkeyVerified = true;
        break;
      }
    }
  }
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

    const olderLoc = formatVenueLocationLabel(older.city, older.country);
    const newerLoc = formatVenueLocationLabel(newer.city, newer.country);

    if (newer.venueMode === "online" || older.venueMode === "online") {
      newer.connectorToPrevious = {
        mode: "online",
        fromBusinessName: older.businessName,
        toBusinessName: newer.businessName,
        fromCity: olderLoc,
        toCity: newerLoc,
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

    // Both are physical reviews: ALWAYS calculate Haversine distance & time gap when both have valid coordinates
    if (
      newer.businessId !== older.businessId &&
      hasValidCoordinates(newer.latitude, newer.longitude) &&
      hasValidCoordinates(older.latitude, older.longitude)
    ) {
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
          fromCity: olderLoc,
          toCity: newerLoc,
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
      // Rule C: Impossible physical travel speed (> 900 km/h over > 500 km).
      // Ignores online and Location unverified reviews; never falsely flags commercial flights.
      const isImpossibleTravel = distanceKm > 500 && impliedSpeedKmh > 900;
      const isExcludedGap = isImpossibleTravel;
      const isRapidGap =
        isImpossibleTravel ||
        (distanceKm > 500 && elapsedMinutes < 120 && impliedSpeedKmh > 650);

      newer.connectorToPrevious = {
        mode: "physical",
        fromBusinessName: older.businessName,
        toBusinessName: newer.businessName,
        fromCity: olderLoc,
        toCity: newerLoc,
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

  // Run LIVE BunnyDB detection across Rules A, B, C, D, E + Co-Reviewer Network Overlap for this reviewer profile
  const userReviewedBizIds = Array.from(new Set(enriched.map((e) => e.businessId).filter(Boolean)));
  const [ruleBResult, handleHistory, ruleD2Notices, coReviewerNetworkOverlap, ruleENotices] = await Promise.all([
    detectLiveRuleBCoReviewerCluster(db, { targetUserIds: matchTerms }),
    getHandleHistoryForUser(db, resolvedUserId),
    detectLiveRuleD2ReciprocalTrading(db, { userId: resolvedUserId }),
    queryLiveReviewerCoReviewerNetworkOverlap(db, userReviewedBizIds),
    detectLiveRuleEDuplicateCaptions(db, { userId: resolvedUserId }),
  ]);

  const liveNotices: LiveIntegrityNotice[] = [];
  for (const n of ruleENotices) {
    liveNotices.push(n);
  }

  // Rule C: Impossible Travel notices computed live from verified physical timeline pairs
  for (let i = 0; i < enriched.length - 1; i++) {
    const newer = enriched[i];
    const older = enriched[i + 1];
    const conn = newer.connectorToPrevious;
    if (conn?.isImpossibleTravel && conn.distanceKm != null && conn.impliedSpeedKmh != null) {
      liveNotices.push({
        id: `live_rule_c_${older.reviewId}_${newer.reviewId}`,
        ruleCode: "rule_c_impossible_travel",
        severity: "alert",
        title: "Impossible Travel Timing",
        summary: `${conn.distanceKm.toLocaleString()} km between ${older.businessName} and ${newer.businessName} in ${formatDurationShort(conn.elapsedMinutes)} (~${conn.impliedSpeedKmh.toLocaleString()} km/h).`,
        windowLabel: `${formatDurationShort(conn.elapsedMinutes)} apart`,
        evidenceBusinesses: [
          {
            businessId: older.businessId,
            businessName: older.businessName,
            city: older.city,
            country: older.country,
            category: older.category,
          },
          {
            businessId: newer.businessId,
            businessName: newer.businessName,
            city: newer.city,
            country: newer.country,
            category: newer.category,
          },
        ],
        evidenceReviewers: [
          {
            userId: resolvedUserId,
            handle: publicHandle,
            homeLocation: formatHomeLocation(homeCity, homeCountry),
            reviewCount: enriched.length,
            passkeyVerified,
          },
        ],
        evidenceReviewIds: [older.reviewId, newer.reviewId],
      });
    }
  }

  // Rule B: Co-Reviewer Cluster notice
  if (ruleBResult.notice) {
    liveNotices.push(ruleBResult.notice);
  }

  // Rule A & Rule D1: Check if this reviewer participated in a same-day synchronized burst or 1★ bomb on any reviewed business
  const userReviewedPlaceIds = Array.from(new Set(enriched.map((e) => e.businessId).filter(Boolean))).slice(0, 12);
  if (userReviewedPlaceIds.length > 0) {
    try {
      const ph = userReviewedPlaceIds.map(() => "LOWER(?)").join(",");
      const bizRevsRs = await db.execute({
        sql: `SELECT id, placeId, placeName, userId, authorName, rating, createdAt, created_at_ms, integrity_status
              FROM videoReviews
              WHERE LOWER(placeId) IN (${ph})
              LIMIT 500`,
        args: userReviewedPlaceIds,
      });

      const byBiz = new Map<string, ParsedBusinessReviewRow[]>();
      const peerUserIds = new Set<string>();
      for (const r of bizRevsRs.rows as any[]) {
        const pid = String(r.placeId || "").trim();
        const uid = String(r.userId || "").trim();
        if (!pid || !uid) continue;
        peerUserIds.add(uid);
        if (!byBiz.has(pid.toLowerCase())) byBiz.set(pid.toLowerCase(), []);
        byBiz.get(pid.toLowerCase())!.push({
          id: String(r.id),
          userId: uid,
          handle: sanitizePublicHandle(r.authorName, uid),
          businessId: pid,
          businessName: String(r.placeName || placeMap.get(pid)?.name || pid),
          rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
          ms: parseTimestampMs(r.createdAt, Number(r.created_at_ms) || null),
          integrityStatus: (String(r.integrity_status || "standard") as IntegrityStatus),
        });
      }

      const peerMetaMap = await fetchUserAuditMetaMap(db, Array.from(peerUserIds));
      const userIdMatchSet = new Set(matchTerms.map((t) => t.toLowerCase()));

      for (const pid of userReviewedPlaceIds) {
        const bizReviews = byBiz.get(pid.toLowerCase()) || [];
        if (bizReviews.length < 3) continue;
        const pm = placeMap.get(pid);
        const vCoords = !isFakeDefaultCoordinate(pm?.latitude, pm?.longitude, pm?.city);
        const vCity = vCoords ? pm?.city || null : null;
        const vCountry = vCoords ? pm?.country || null : null;
        const bName = pm?.name || bizReviews[0].businessName;

        const bomb = evaluateRuleD1ReviewBomb(pid, bName, vCity, vCountry, pm?.category || null, bizReviews, peerMetaMap);
        if (bomb && bomb.evidenceReviewers.some((u) => userIdMatchSet.has(u.userId.toLowerCase()) || userIdMatchSet.has(u.handle.toLowerCase()))) {
          liveNotices.push(bomb);
        }

        const sync = evaluateRuleASynchronizedActivity(pid, bName, vCity, vCountry, pm?.category || null, bizReviews, peerMetaMap);
        if (sync && sync.evidenceReviewers.some((u) => userIdMatchSet.has(u.userId.toLowerCase()) || userIdMatchSet.has(u.handle.toLowerCase()))) {
          liveNotices.push(sync);
        }
      }
    } catch {}
  }

  // Rule D2: Reciprocal 5★ Claimed-Business notices
  for (const n of ruleD2Notices) {
    liveNotices.push(n);
  }

  const originalHandle =
    handleHistory.length > 0 ? handleHistory[0].previousHandle : publicHandle;

  const totalEffectiveFlags = Math.max(activeFlagCount, liveNotices.length);

  return {
    userId: resolvedUserId,
    handle: publicHandle,
    homeCity,
    homeCountry,
    passkeyVerified,
    totalReviews: enriched.length,
    uniqueCitiesCount: citySet.size,
    uniqueCountriesCount: countrySet.size,
    activeFlagCount: totalEffectiveFlags,
    excludedReviewCount,
    topLocations,
    entries: enriched,
    clusterStatus: ruleBResult.clusterStatus,
    coReviewerNetworkOverlap,
    liveNotices,
    handleHistory,
    originalHandle,
    checkedAt: new Date().toISOString(),
  };
}
