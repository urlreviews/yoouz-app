export type EntityType = 'physical_place' | 'global_brand' | 'product' | 'website';

export type IntegrityStatus = 'standard' | 'flagged_soft' | 'excluded_from_score';

export type IntegrityFlagType =
  | 'impossible_travel'
  | 'reviewer_ring_overlap'
  | 'velocity_burst';

export type IntegritySeverity = 'info' | 'warning' | 'exclude';

export interface ImpossibleTravelProof {
  kind: 'impossible_travel';
  previousReviewId: string;
  previousBusinessId: string;
  previousBusinessName: string;
  previousCity?: string | null;
  previousCountry?: string | null;
  previousLatitude: number;
  previousLongitude: number;
  previousCreatedAt: string;
  currentReviewId: string;
  currentBusinessId: string;
  currentBusinessName: string;
  currentCity?: string | null;
  currentCountry?: string | null;
  currentLatitude: number;
  currentLongitude: number;
  currentCreatedAt: string;
  distanceKm: number;
  distanceMiles: number;
  elapsedMinutes: number;
  impliedSpeedKmh: number;
  summaryText: string;
}

export interface ReviewerRingOverlapMember {
  userId: string;
  handle: string;
  reviewCountInCluster: number;
}

export interface ReviewerRingOverlapBusiness {
  businessId: string;
  businessName: string;
  city?: string | null;
  country?: string | null;
  sharedReviewerCount: number;
}

export interface ReviewerRingProof {
  kind: 'reviewer_ring_overlap';
  sharedBusinessCount: number;
  overlappingReviewerCount: number;
  windowDays: number;
  sharedBusinesses: ReviewerRingOverlapBusiness[];
  overlappingReviewers: ReviewerRingOverlapMember[];
  summaryText: string;
}

export interface VelocityBurstBucket {
  label: string;
  dateKey: string;
  count: number;
  isBurstWindow: boolean;
}

export interface VelocityBurstProof {
  kind: 'velocity_burst';
  businessId: string;
  businessName: string;
  burstWindowHours: number;
  burstReviewCount: number;
  baselineDailyAvg: number;
  multiplier: number;
  extremeRatingCount: number;
  extremeRatingRatio: number;
  starBreakdown: Record<string, number>;
  buckets: VelocityBurstBucket[];
  summaryText: string;
}

export type IntegrityProofPayload =
  | ImpossibleTravelProof
  | ReviewerRingProof
  | VelocityBurstProof;

export interface ReviewIntegrityFlag {
  id: string;
  review_id: string;
  user_id: string;
  business_id: string;
  flag_type: IntegrityFlagType;
  severity: IntegritySeverity;
  proof: IntegrityProofPayload;
  created_at: string;
}

export interface BusinessActivityPoint {
  weekStart: string;
  label: string;
  totalCount: number;
  countedCount: number;
  flaggedCount: number;
  isBurstSpike: boolean;
}

export interface BusinessIntegritySummary {
  businessId: string;
  activeAlertType: IntegrityFlagType | null;
  countedReviewCount: number;
  excludedReviewCount: number;
  flaggedSoftCount: number;
  isolatedAvgRating: number;
  totalReviewCount: number;
  burstSummary: VelocityBurstProof | null;
  overlapSummary: ReviewerRingProof | null;
  activitySeries?: BusinessActivityPoint[];
  updatedAt: string;
}

export interface IntegrityAppeal {
  id: string;
  flag_id: string;
  review_id: string;
  user_id: string;
  note: string;
  status: 'open' | 'reviewed';
  created_at: string;
}

export interface TimelineDistanceConnector {
  fromBusinessName: string;
  toBusinessName: string;
  fromCity?: string | null;
  toCity?: string | null;
  distanceKm: number;
  distanceMiles: number;
  elapsedMinutes: number;
  impliedSpeedKmh: number;
  isRapidGap: boolean;
  isExcludedGap: boolean;
}

export interface UserTimelineEntry {
  reviewId: string;
  businessId: string;
  businessName: string;
  entityType: EntityType;
  city?: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  rating: number;
  thumbnailUrl?: string;
  createdAt: string;
  createdAtMs: number;
  integrityStatus: IntegrityStatus;
  integrityRiskScore: number;
  flags: ReviewIntegrityFlag[];
  connectorToPrevious?: TimelineDistanceConnector | null;
}

export interface UserTimelineLocationCount {
  label: string;
  city?: string | null;
  country?: string | null;
  count: number;
}

export interface UserIntegrityTimelineResponse {
  userId: string;
  handle: string;
  homeCity: string | null;
  homeCountry: string | null;
  passkeyVerified: boolean;
  totalReviews: number;
  uniqueCitiesCount: number;
  uniqueCountriesCount: number;
  activeFlagCount: number;
  excludedReviewCount: number;
  topLocations: UserTimelineLocationCount[];
  entries: UserTimelineEntry[];
}
