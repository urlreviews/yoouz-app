import type {
  EntityType,
  IntegrityStatus,
  ReviewIntegrityFlag,
  BusinessIntegritySummary,
} from "./types/integrity";
export * from "./types/integrity";

export type MapFilterCategory =
  | "all"
  | "restaurants"
  | "food"
  | "hotels"
  | "things_to_do"
  | "transit"
  | "parking"
  | "pharmacies"
  | "atms"
  | "supermarket"
  | "cafe"
  | "bakery"
  | "civic"
  | "travel"
  | "museums"
  | "products"
  | "services"
  | "beauty"
  | "shopping"
  | "auto"
  | "tech";

export type NavSection =
  | "home"
  | "discover"
  | "following"
  | "search"
  | "map"
  | "messages"
  | "notifications"
  | "bookmarks"
  | "record_review"
  | "create"
  | "profile"
  | "more"
  | "admin"
  | "pricing"
  | "business"
  | "testembed"
  | "searchtest";

export type FeedSubTab = "discover" | "following";

export interface ReviewComment {
  id: string;
  videoId?: string;
  userId?: string;
  authorId?: string;
  userEmail?: string;
  uid?: string;
  userName?: string;
  userHandle?: string;
  userAvatar?: string;
  authorEmail?: string;
  authorName: string;
  authorHandle?: string;
  authorAvatar: string;
  author?: any;
  text: string;
  createdAt: string;
  createdAtMs?: number;
  likesCount?: number;
  isLiked?: boolean;
  isCreator?: boolean;
  isOwner?: boolean;
  isVerified?: boolean;
  likedByCreator?: boolean;
  replyToId?: string;
  parentId?: string;
  isReply?: boolean;
  replyToHandle?: string;
  attachments?: string[];
  
  replies?: ReviewComment[];
}

export interface NotificationPreferences {
  enabled: boolean;
  likes: boolean;
  comments: boolean;
  messages: boolean;
  follows: boolean;
  bookmarks: boolean;
  shares?: boolean;
  reviews?: boolean;
  emailNotifications: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: true,
  likes: true,
  comments: true,
  messages: true,
  follows: true,
  bookmarks: true,
  shares: true,
  reviews: true,
  emailNotifications: false,
};

export interface UserProfile {
  name: string;
  email: string;
  avatar: string;
  
  id?: string;
  uid?: string;
  userId?: string;
  firstName?: string;
  lastName?: string;
  city?: string;
  state?: string;
  country?: string;
  homeCity?: string | null;
  homeCountry?: string | null;
  home_city?: string | null;
  home_country?: string | null;
  handle?: string;
  role?: string;
  isNewUser?: boolean;
  initial?: string;
  bio?: string;
  banner?: string;
  location?: string;
  isVerified?: boolean;
  videoReviewCount?: number;
  memberSince?: string;
  followersCount?: number;
  followingCount?: number;
  followers?: string[];
  followedAuthors?: string[];
  followedPlaces?: string[];
  savedVideoIds?: string[];
  savedPlaceIds?: string[];
  savedCreators?: string[];
  notificationSettings?: NotificationPreferences;
  isDeactivated?: boolean;
  deactivatedAt?: string;
  isAdmin?: boolean;
  username?: string;
  isAnonymous?: boolean;
  passkeyProtected?: boolean;
  linkedProviders?: string[];
  authProvider?: string;
  yoouzPhotoUser?: boolean;
}

export interface VideoReview {
  id: string;
  userId?: string;
  userEmail?: string;
  createdAt?: string;
  createdAtMs?: number;
  placeId: string;
  placeName: string;
  placeCategory?: string;
  placeAddress?: string;
  placeCity?: string;
  placeCountry?: string;
  placePhone?: string;
  placeEmail?: string;
  placeRating?: number;
  placeWebsite?: string;
  placeLogoUrl?: string;
  placeAvatarUrl?: string;
  brandDomain?: string;
  logoUrl?: string;
  placeBannerUrl?: string;
  placeDescription?: string;
  placeOpeningHours?: any;
  author?: {
    name: string;
    firstName?: string;
    lastName?: string;
    handle?: string;
    email?: string;
    userId?: string;
    id?: string;
    avatar: string;
    bio?: string;
    banner?: string;
    location?: string;
    city?: string;
    state?: string;
    country?: string;
    isLocalGuide?: boolean;
    localGuideLevel?: number;
    videoReviewCount?: number;
    photosCount?: number;
    isVerified?: boolean;
    passkeyProtected?: boolean;
    isFollowed?: boolean;
    followersCount?: number;
  };
  rating: number; // Strict whole integer 1-5 stars
  mediaType?: 'photo' | 'video';
  photoUrl?: string;
  photoDataUrl?: string;
  photoBase64?: string;
  durationSeconds?: number;
  videoUrl?: string;
  hlsUrl?: string;
  bunnyVideoId?: string;
  bunnyGuid?: string;
  localVideoUrl?: string;
  localBlobUrl?: string;
  blobUrl?: string;
  isCurrentSessionBlob?: boolean;
  fallbackVideoUrls?: string[];
  videoData?: string;
  thumbnailUrl: string;
  caption?: string;
  description?: string;
  bunnyDescription?: string;
  title?: string;
  aiTitle?: string;
  hasBunnySmartCaptions?: boolean;
  hasOfficialBunnyTitle?: boolean;
  hasHardwareSilenceSync?: boolean;
  isProcessing?: boolean;
  isReady?: boolean;
  bunnyTitle?: string;
  videoTitle?: string;
  dishOrItem?: string;
  likes?: number;
  likesCount?: number;
  shares?: number;
  isLiked?: boolean;
  commentsCount?: number;
  comments?: ReviewComment[];
  bookmarksCount?: number;
  bookmarks?: number;
  isBookmarked?: boolean;
  repostsCount?: number;
  isReposted?: boolean;
  views?: number;
  viewsCount?: number;
  sharesCount?: number;
  reviewsCount?: number;
  totalReviews?: number;
  reviewCount?: number;
  recordedAt?: string; // e.g. "a week ago", "3 days ago"
  feedCategory?: "discover" | "following";
  transcript?: string;
  transcriptText?: string;
  vttUrl?: string;
  segments?: any[];
  tags?: string[];
  ownerResponse?: {
    text: string;
    respondedAt: string;
    respondedAtMs?: number;
  };
  isPinned?: boolean;
  isHiddenFromWidget?: boolean;
  isLocalUpload?: boolean;
  bannerUrl?: string;
  lastViewedAt?: any;
  updatedAt?: any;
  authorName?: string;
  authorAvatar?: string;
  duration?: number;
  ogImage?: string;
  businessName?: string;
  isLandscape?: boolean;
  aspectRatio?: 'portrait' | 'landscape' | number;
  categoryType?: string;
  entityType?: EntityType;
  venueMode?: 'physical' | 'online';
  venue_mode?: 'physical' | 'online';
  placeLatitude?: number | null;
  placeLongitude?: number | null;
  integrityStatus?: IntegrityStatus;
  integrityRiskScore?: number;
  integrity_status?: IntegrityStatus;
  integrity_risk_score?: number;
  integrityFlags?: ReviewIntegrityFlag[];
}

export type VideoAuthor = VideoReview["author"];

export interface PlaceRatingDistribution {
  stars5: number;
  stars4: number;
  stars3: number;
  stars2: number;
  stars1: number;
}

export interface HotelPricingOption {
  provider: string; // "Booking.com", "Hotels.com", "Agoda", "Official Site"
  logo?: string;
  price: string; // "€294", "$200", "₪1,150"
  cancellationText?: string; // "Free cancellation until 23 Oct"
  amenitiesIncluded?: string[]; // ["Free breakfast", "Free Wi-Fi", "Pay at hotel"]
  badge?: string; // "Sponsored", "Featured", "Best Price"
  rooms?: { name: string; price: string }[];
  bookingUrl?: string;
}

export interface HotelInfo {
  starRating: number; // 4 or 5
  hotelClass: string; // "5-star hotel", "4-star hotel", "Luxury resort"
  pricePerNight: string; // "€294"
  dateRange: string; // "Oct 31 – Nov 1"
  checkInTime?: string; // "15:00"
  checkOutTime?: string; // "11:00"
  pricingOptions: HotelPricingOption[];
  isFreeCancellationAvailable?: boolean;
}

export interface Place {
  id: string;
  name: string;
  selectedName?: string;
  category: string;
  categoryType: MapFilterCategory;
  address: string;
  postalCode?: string;
  zipCode?: string;
  state?: string;
  city: string;
  country?: string;
  lat: number;
  lng: number;
  rating: number;
  totalReviews: number;
  videoReviewCount?: number;
  ratingDistribution: PlaceRatingDistribution;
  avatarUrl: string;
  bannerUrl: string;
  photos: string[];
  openingHours: string;
  hours?: string;
  hoursSubtext?: string;
  isOpen: boolean;
  phone: string;
  website: string;
  priceRange: string;
  plusCode: string;
  description: string;
  popularKeywords: { tag: string; count: number }[];
  amenities: string[];
  topDishes: string[];
  locatedIn?: string;
  locations?: Array<{
    name?: string;
    city: string;
    address: string;
    postalCode?: string;
    phone?: string;
    email?: string;
    openingHours?: string;
    lat?: number;
    lng?: number;
  }>;
  isSavedToProfile?: boolean;
  isFollowed?: boolean;
  source?: string;
  googleMapsUri?: string;
  hotelInfo?: HotelInfo;
  logoUrl?: string;
  ogImage?: string;
  brandDomain?: string;
  isSynthetic?: boolean;
  isSkeleton?: boolean;
  isClaimed?: boolean;
  isVerified?: boolean;
  ownerId?: string;
  claimedByEmail?: string;
  email?: string;
  staffEmails?: string[];
  subscriptionPlan?: "basic" | "pro" | "premium" | "free";
  subscriptionStatus?: "active" | "trialing" | "past_due" | "canceled" | "unpaid" | "free";
  subscriptionAmount?: number;
  subscriptionBillingCycle?: "monthly" | "yearly";
  subscriptionStartDate?: number | string;
  subscriptionPaidAt?: number | string;
  subscriptionPaymentMethod?: string;
  subscriptionTransactionId?: string;
  subscriptionMessagesSent?: number;
  reviews?: any[];
  entityType?: EntityType;
  entity_type?: EntityType;
  countedReviewCount?: number;
  excludedReviewCount?: number;
  integritySummary?: BusinessIntegritySummary | null;
}

export interface CopoNotification {
  id: string;
  type: "like" | "comment" | "follow" | "repost" | "message" | "bookmark" | "share" | "review";
  user: {
    name: string;
    avatar: string;
    email?: string;
  };
  text: string;
  timestamp: string;
  createdAtMs?: number;
  createdAt?: number | string;
  videoThumbnail?: string;
  videoId?: string;
  placeId?: string;
  placeName?: string;
  isRead: boolean;
}

export interface CopoMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderEmail?: string;
  lastSenderEmail?: string;
  recipientEmail?: string;
  recipientId?: string;
  recipientName?: string;
  recipientAvatar?: string;
  isBusiness?: boolean;
  placeId?: string;
  placeName?: string;
  participants?: string[];
  participantProfiles?: Record<string, any>;
  lastMessage: string;
  timestamp: string;
  createdAtMs?: number;
  createdAt?: number | string;
  updatedAt?: number | string;
  unreadCount: number;
  unreadCounts?: Record<string, number>;
  readReceipts?: Record<string, number>;
  videoPreviewUrl?: string;
  history?: {
    id: string;
    senderName: string;
    senderAvatar: string;
    senderEmail?: string;
    senderId?: string;
    text: string;
    timestamp: string;
    createdAtMs?: number;
    createdAt?: number | string;
    resolvedTime?: number;
    isMe: boolean;
    videoThumbnail?: string;
    videoId?: string;
    placeId?: string;
    placeName?: string;
    placeAddress?: string;
    placeCategory?: string;
    placeRating?: number;
    placeImage?: string;
  }[];
}

export interface BusinessSession {
  businessEmail: string;
  placeId: string;
  placeName: string;
  domain?: string;
  logoUrl?: string;
  bannerUrl?: string;
  website?: string;
  email?: string;
  phone?: string;
  address?: string;
  category?: string;
  verifiedAt: string;
  role: 'business_owner';
  verificationMethod: 'business_email_code' | 'resend_email_magic_link';
  token: string;
}

