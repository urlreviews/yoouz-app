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

export type VenueMode = 'physical' | 'online';

export interface HandleHistoryRecord {
  id: string;
  userId: string;
  previousHandle: string;
  newHandle: string;
  changedAt: string;
}

export type IntegrityRuleCode =
  | 'rule_a_synchronized_activity'
  | 'rule_b_co_reviewer_ring'
  | 'rule_c_impossible_travel'
  | 'rule_d_review_bomb'
  | 'rule_d_reciprocal_trading'
  | 'rule_e_duplicate_caption';

export interface LiveNoticeEvidenceBusiness {
  businessId: string;
  businessName: string;
  city?: string | null;
  country?: string | null;
  category?: string | null;
  sharedCount?: number;
}

export interface LiveNoticeEvidenceReviewer {
  userId: string;
  handle: string;
  rating?: number;
  homeLocation?: string | null;
  reviewCount?: number;
  passkeyVerified?: boolean;
}

export interface LiveIntegrityNotice {
  id: string;
  ruleCode: IntegrityRuleCode;
  severity: 'warning' | 'alert';
  title: string;
  summary: string;
  windowLabel: string;
  evidenceBusinesses: LiveNoticeEvidenceBusiness[];
  evidenceReviewers: LiveNoticeEvidenceReviewer[];
  evidenceReviewIds?: string[];
}

export interface BusinessLocationSpreadItem {
  label: string;
  count: number;
  isLocal: boolean;
}

export interface BusinessReviewerLocationSpread {
  localCount: number;
  outOfRegionCount: number;
  unverifiedHomeCount: number;
  topHomeLocations: BusinessLocationSpreadItem[];
}

export interface BusinessVelocityStats {
  last24h: number;
  last7d: number;
  last30d: number;
  avgRatingAll: number;
}

export interface CoReviewerNetworkOverlapReviewer {
  userId: string;
  handle: string;
  sourceRating?: number;
  otherRating?: number;
  sourceReviewedAt?: string;
  otherReviewedAt?: string;
}

export interface CoReviewerNetworkOverlapMatch {
  sourceBusinessId: string;
  sourceBusinessName: string;
  sourceLocation?: string | null;
  otherBusinessId: string;
  otherBusinessName: string;
  otherLocation?: string | null;
  sharedReviewerCount: number;
  isCrossLocation: boolean;
  windowLabel: string;
  earliestTimestamp: string;
  latestTimestamp: string;
  summarySentence: string;
  reviewers: CoReviewerNetworkOverlapReviewer[];
}

export interface CoReviewerMatrixBusiness {
  businessId: string;
  businessName: string;
  location: string | null;
  category: string | null;
  sharedReviewerCount: number;
  isPrimary?: boolean;
}

export interface CoReviewerMatrixCell {
  businessId: string;
  rating: number;
  reviewedAt: string;
}

export interface CoReviewerMatrixRow {
  userId: string;
  handle: string;
  businessesHitCount: number;
  extremeRatingPct: number;
  cells: Record<string, CoReviewerMatrixCell>;
}

export interface CoReviewerNetworkMatrix {
  businesses: CoReviewerMatrixBusiness[];
  reviewers: CoReviewerMatrixRow[];
  distinctCitiesCount: number;
  distinctCountriesCount: number;
  distinctCategoriesCount: number;
  windowLabel: string;
  earliestTimestamp: string;
  latestTimestamp: string;
  isMultiLocation: boolean;
  isMultiIndustry: boolean;
}

export interface CoReviewerNetworkOverlapReport {
  checkedReviewsCount: number;
  totalOverlappingBusinesses: number;
  overlaps: CoReviewerNetworkOverlapMatch[];
  networkMatrix?: CoReviewerNetworkMatrix | null;
  checkedAt: string;
}

export interface CoReviewerClusterStatus {
  detected: boolean;
  overlappingAccountCount: number;
  sharedBusinessCount: number;
  windowHours: number;
  sharedBusinesses: ReviewerRingOverlapBusiness[];
  overlappingReviewers: ReviewerRingOverlapMember[];
  summaryText: string;
}

export interface BusinessIntegritySummary {
  businessId: string;
  businessName?: string | null;
  venueCity?: string | null;
  venueCountry?: string | null;
  venueMode?: VenueMode;
  activeAlertType: IntegrityFlagType | null;
  countedReviewCount: number;
  excludedReviewCount: number;
  flaggedSoftCount: number;
  isolatedAvgRating: number;
  totalReviewCount: number;
  passkeyVerifiedCount?: number;
  passkeyVerifiedPct?: number;
  velocityStats?: BusinessVelocityStats;
  reviewerLocationSpread?: BusinessReviewerLocationSpread;
  burstSummary: VelocityBurstProof | null;
  overlapSummary: ReviewerRingProof | null;
  clusterStatus?: CoReviewerClusterStatus;
  coReviewerNetworkOverlap?: CoReviewerNetworkOverlapReport;
  liveNotices?: LiveIntegrityNotice[];
  hasSixtyMinuteSpike?: boolean;
  activitySeries?: BusinessActivityPoint[];
  checkedAt?: string;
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
  mode: VenueMode;
  fromBusinessName: string;
  toBusinessName: string;
  fromCity?: string | null;
  toCity?: string | null;
  distanceKm: number | null;
  distanceMiles: number | null;
  elapsedMinutes: number;
  impliedSpeedKmh: number | null;
  isRapidGap: boolean;
  isExcludedGap: boolean;
  isImpossibleTravel: boolean;
  tooltipText?: string;
}

export interface UserTimelineEntry {
  reviewId: string;
  businessId: string;
  businessName: string;
  category?: string | null;
  entityType: EntityType;
  venueMode: VenueMode;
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
  clusterStatus: CoReviewerClusterStatus;
  coReviewerNetworkOverlap?: CoReviewerNetworkOverlapReport;
  liveNotices: LiveIntegrityNotice[];
  handleHistory: HandleHistoryRecord[];
  originalHandle: string | null;
  checkedAt?: string;
}
