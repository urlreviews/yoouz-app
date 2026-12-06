import { useCriticalImagesLoaded } from "../hooks/useCriticalImagesLoaded";
import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { classifyBusinessCategory, isGenericCategory } from "../utils/categoryUtils";
import { formatCompactRecency } from "../utils/dateUtils";
import { QRCodeCanvas } from "qrcode.react";
import {
  X,
  MapPin,
  Star, Lock, Zap,
  Phone,
  Globe,
  Clock,
  Eye,
  Share2,
  Navigation,
  Bookmark,
  BookmarkCheck,
  Compass,
  Smartphone,
  ShieldCheck,
  History,
  Tag,
  Edit3,
  ChevronDown,
  ChevronUp,
  Info,
  Sparkles,
  Camera,
  CheckCircle,
  CheckCircle2,
  Image as ImageIcon,
  SlidersHorizontal,
  Sliders,
  QrCode,
  Printer,
  Download,
  Filter,
  Mail,
  UserPlus,
  UserCheck,
  UserMinus,
  MessageSquare,
  MessageSquareOff,
  ShieldAlert,
  Building2,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  Heart,
  Copy,
  Check,
  Flag,
  ChevronRight
} from "lucide-react";
import { Place, VideoReview, UserProfile } from "../types";
import { getPlaceLogoUrl, getCleanLogoUrl, getProxiedImageUrl, getPlaceBannerUrl, getLiveWebsiteBannerUrl, KNOWN_LOADED_BANNERS, prewarmBannerImage, isFaviconUrl, getDomainBrandGradient, isValidImageUrl, isGenericOrPlaceholderLogo, isBadBanner, getCategoryThematicBanner, isWhiteOrInvertedLogo, isCrossBrandPortfolioLogo, checkImageNeedsDarkContrast } from "../utils/logoUtils";
import { isPlaceReviewMatch, formatBusinessName, getDisplayUrlAsDomain, getPlaceSlug, getDisplayViews, formatViewCount, extractCleanDomain, isValidDomainUrl, KNOWN_OFFICIAL_NAMES, KNOWN_LOCATIONS, getGoogleMapsDirectionsUrl, getGoogleMapsEmbedUrl, getEffectivePlaceDescription, formatPhoneNumber, isGenericPlaceName, toTitleCase, getReviewTime, isDomainStemName, isDomainDerivedGuess, isFalseSplitOfDomain, isFalseSplitAgainstText, extractBrandFromDescription, extractCamelCaseBrandFromText, extractOfficialBrandSpellingFromText, isWafOrBlockTitle, isWafOrBlockDescription, isLoginOrPortalUrl } from "../utils/placeUtils";
import { resolveVideoPosterUrl } from "../utils/videoUtils";
import { CopoVideoThumbnail } from "./CopoVideoThumbnail";
import { CopoBrandLogo } from "./CopoBrandLogo";
import { KNOWN_BRAND_BANNERS, KNOWN_BRAND_LOGOS } from "../utils/logoUtils";
import { CopoShareModal } from "./CopoShareModal";
import { SEOTags } from "./SEOTags";
import { triggerHaptic } from "../utils/haptics";
import { BusinessIntegrityHeader, type IntegrityFilterMode } from "./integrity/BusinessIntegrityHeader";
import { IntegrityBadgePill } from "./integrity/IntegrityBadgePill";
import { openIntegrityProofDrawer } from "../utils/integrityEvents";
import { toSafeHttpUrl } from "../utils/urlSafety";
import { copyTextToClipboard } from "../utils/clipboard";
import { useSwipeDownToDismiss } from "../hooks/useSwipeDownToDismiss";
import { CopoStarRating, getRoundedRating } from "./CopoStarRating";
import { useLanguage } from "../i18n/LanguageContext";

interface CopoPlaceDrawerProps {
  place: Place | null;
  allVideos: VideoReview[];
  onClose: () => void;
  onSelectVideo: (videoId: string) => void;
  onRecordForPlace: (place: Place) => void;
  onToggleGrabPlace?: (place: Place) => void;
  onUpdatePlace?: (place: Place) => void;
  onToggleFollowPlace?: (placeId: string) => void;
  onOpenReport?: (target: { type: "place"; placeName: string; placeId: string }) => void;
  isSaved?: boolean;
  reviewSort?: "latest" | "oldest" | "highest" | "lowest" | "popular";
  onSortChange?: (sort: "latest" | "oldest" | "highest" | "lowest" | "popular") => void;
  starFilter?: number | "all";
  onStarFilterChange?: (stars: number | "all") => void;
  currentUser?: UserProfile | null;
  onStartChat?: (senderId: string, senderName: string, senderAvatar: string) => void;
  onClaimBusiness?: (place: Place) => void;
  onOpenPlace?: (placeId: string) => void;
  onOpenCreator?: (author: { id?: string; userId?: string; name: string; handle?: string; avatar?: string }) => void;
}

const CopoPlaceDrawerComponent: React.FC<CopoPlaceDrawerProps> = ({
  place,
  allVideos,
  onClose,
  onSelectVideo,
  onRecordForPlace,
  onToggleGrabPlace,
  onUpdatePlace,
  onToggleFollowPlace,
  onOpenReport,
  isSaved = false,
  reviewSort: controlledSort,
  onSortChange,
  starFilter: controlledStarFilter,
  onStarFilterChange,
  currentUser = null,
  onStartChat,
  onClaimBusiness,
  onOpenPlace,
  onOpenCreator,
}) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"reviews" | "about">("reviews");
  const [showHoursDropdown, setShowHoursDropdown] = useState(false);
  const [copiedNotification, setCopiedNotification] = useState("");
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [showQrPrintModal, setShowQrPrintModal] = useState(false);
  const [qrCustomHeading, setQrCustomHeading] = useState("SNAP A LIVE PHOTO REVIEW");
  const [qrTableLabel, setQrTableLabel] = useState("");
  const [showQrCustomize, setShowQrCustomize] = useState(false);
  const [qrLinkCopied, setQrLinkCopied] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const [showUnclaimedChatModal, setShowUnclaimedChatModal] = useState(false);
  const [claimAsOwner, setClaimAsOwner] = useState(false);
  const [bannerError, setBannerError] = useState(false);
  const [fallbackBannerLoaded, setFallbackBannerLoaded] = useState(false);
  const [fallbackBannerError, setFallbackBannerError] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [activeBannerState, setActiveBannerState] = useState<{ placeId: string; url: string } | null>(null);
  const [bannerLoaded, setBannerLoaded] = useState(false);
  const [logoLoaded, setLogoLoaded] = useState(false);
  
  const [logoError, setLogoError] = useState(false);
  const [showDetailedInfo, setShowDetailedInfo] = useState(true);
  const [fetchedBannerState, setFetchedBannerState] = useState<{ placeId: string; url: string } | null>(null);
  const [fetchedLogoState, setFetchedLogoState] = useState<{ placeId: string; url: string } | null>(null);
  const [fetchedNameState, setFetchedNameState] = useState<{ placeId: string; name: string } | null>(null);
  const setActiveBanner = (url: string | null) => setActiveBannerState(url && place?.id ? { placeId: place.id, url } : null);
  const setFetchedBannerUrl = (url: string | null) => setFetchedBannerState(url && place?.id ? { placeId: place.id, url } : null);
  const setFetchedLogoUrl = (url: string | null) => setFetchedLogoState(url && place?.id ? { placeId: place.id, url } : null);
  const setFetchedPlaceName = (name: string | null) => setFetchedNameState(name && place?.id ? { placeId: place.id, name } : null);
  const activeBanner = activeBannerState && activeBannerState.placeId === place?.id ? activeBannerState.url : null;
  const fetchedBannerUrl = fetchedBannerState && fetchedBannerState.placeId === place?.id ? fetchedBannerState.url : null;
  const fetchedLogoUrl = fetchedLogoState && fetchedLogoState.placeId === place?.id ? fetchedLogoState.url : null;
  const fetchedPlaceName = fetchedNameState && fetchedNameState.placeId === place?.id ? fetchedNameState.name : null;
  const [isHoveredUnfollow, setIsHoveredUnfollow] = useState(false);
  const [isEnriching, setIsEnriching] = useState(false);
  const [forcedHeaderReady, setForcedHeaderReady] = useState(false);

  const contentRef = React.useRef<HTMLDivElement>(null);
  const bannerImgRef = React.useRef<HTMLImageElement>(null);
  const fetchedTargetUrlsRef = React.useRef<Set<string>>(new Set());

  // Reset image errors, photo index, logo errors, active tab, and fetched media state synchronously when place identity changes
  useEffect(() => {
    setActiveTab("reviews");
    setBannerError(false);
    setFallbackBannerLoaded(false);
    setFallbackBannerError(false);
    setPhotoIndex(0);
    setActiveBanner(null);
    setBannerLoaded(false);
    setLogoLoaded(false);
    setLogoError(false);
    setFetchedBannerUrl(null);
    setFetchedLogoUrl(null);
    setFetchedPlaceName(null);
    setIsHoveredUnfollow(false);
    setIsEnriching(false);
    setForcedHeaderReady(false);
    const t = setTimeout(() => setForcedHeaderReady(true), 300);
    if (fetchedTargetUrlsRef.current) {
      fetchedTargetUrlsRef.current.clear();
    }
    return () => clearTimeout(t);
  }, [place?.id, place?.brandDomain, place?.website]);

  // Synchronously reset banner error state when fresh banner arrives from background enrichment or place updates
  useEffect(() => {
    if (fetchedBannerUrl && !isBadBanner(fetchedBannerUrl)) {
      setBannerError(false);
      setPhotoIndex(0);
    }
  }, [fetchedBannerUrl]);

  // Synchronously reset logo state when fresh logo arrives from background enrichment
  useEffect(() => {
    if (fetchedLogoUrl) {
      setLogoError(false);
      setLogoLoaded(false);
    }
  }, [fetchedLogoUrl]);

  useEffect(() => {
    if (place?.bannerUrl && !isBadBanner(place.bannerUrl)) {
      setBannerError(false);
    }
  }, [place?.bannerUrl]);

  // Tab switching with scroll to top
  const handleTabClick = (tab: "reviews" | "about") => {
    setActiveTab(tab);
    if (contentRef.current) {
      contentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Edit state fields
  const [editPhone, setEditPhone] = useState("");
  const [editWebsite, setEditWebsite] = useState("");
  const [editHours, setEditHours] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editLogoUrl, setEditLogoUrl] = useState("");
  const [editBannerUrl, setEditBannerUrl] = useState("");
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [modalStep, setModalStep] = useState<1 | 2>(1);
  const [showHoursHelper, setShowHoursHelper] = useState(false);
  const [copiedTag, setCopiedTag] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsUploadingLogo(true);
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const base64 = ev.target?.result as string;
          const targetId = place?.id || place?.brandDomain || 'yoouz.com';
          const uploadRes = await fetch("/api/business/upload-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              imageBase64: base64,
              imageType: "logo",
              placeId: targetId,
              mimeType: file.type || "image/png",
              previousUrl: editLogoUrl || place?.logoUrl || undefined
            })
          });
          if (uploadRes.ok) {
            const data = await uploadRes.json();
            setEditLogoUrl(data.imageUrl || base64);
          } else {
            setEditLogoUrl(base64);
          }
        } catch (err) {
          console.error("Logo upload failed", err);
        } finally {
          setIsUploadingLogo(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsUploadingBanner(true);
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const base64 = ev.target?.result as string;
          const targetId = place?.id || place?.brandDomain || 'yoouz.com';
          const uploadRes = await fetch("/api/business/upload-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              imageBase64: base64,
              imageType: "banner",
              placeId: targetId,
              mimeType: file.type || "image/jpeg",
              previousUrl: editBannerUrl || place?.bannerUrl || undefined
            })
          });
          if (uploadRes.ok) {
            const data = await uploadRes.json();
            setEditBannerUrl(data.imageUrl || base64);
          } else {
            setEditBannerUrl(base64);
          }
        } catch (err) {
          console.error("Banner upload failed", err);
        } finally {
          setIsUploadingBanner(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Review Sort & Filter State (Controlled or Uncontrolled)
  const [localReviewSort, setLocalReviewSort] = useState<"latest" | "oldest" | "highest" | "lowest" | "popular">("latest");
  const [localStarFilter, setLocalStarFilter] = useState<number | "all">("all");

  const reviewSort = controlledSort ?? localReviewSort;
  const starFilter = controlledStarFilter ?? localStarFilter;

  const setReviewSort = (s: "latest" | "oldest" | "highest" | "lowest" | "popular") => {
    if (onSortChange) onSortChange(s);
    else setLocalReviewSort(s);
  };

  const setStarFilter = (sf: number | "all") => {
    if (onStarFilterChange) onStarFilterChange(sf);
    else setLocalStarFilter(sf);
  };

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    
return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!place) return null;

  const isAddressUrl = Boolean(
    place.address && 
    (place.address.startsWith("http://") || 
     place.address.startsWith("https://") || 
     place.address.includes("www.") || 
     place.address.includes(".com") ||
     place.address.includes(".fr") ||
     place.address.includes(".co.il") ||
     place.address.includes(".net") ||
     place.address.toLowerCase().startsWith("official domain:") ||
     place.address.toLowerCase().includes("online") ||
     place.address.toLowerCase().includes("global headquarters"))
  );
  const rawPlaceVideos = React.useMemo(() => {
    return allVideos
      .filter((v) => isPlaceReviewMatch(v, place))
      .sort((a, b) => getReviewTime(b) - getReviewTime(a));
  }, [allVideos, place]);

  const displayAddress = React.useMemo(() => {
    const cleanPlaceDomain = (place.brandDomain || place.id || place.name || place.website || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0].trim();
    const known = KNOWN_LOCATIONS[cleanPlaceDomain] 
      || KNOWN_LOCATIONS[cleanPlaceDomain.replace(/\.(com|co\.il|il|ae|co\.uk|org\.il|net\.il|be|nl|fr|de|es|it|org|net|io|me)$/i, '')]
      || KNOWN_LOCATIONS[cleanPlaceDomain.replace(/[\-_]/g, '')];

    const reviewWithAddr = rawPlaceVideos.find(v => v.placeAddress && v.placeAddress.trim() !== "" && v.placeAddress !== "Verified Location" && !v.placeAddress.startsWith("http"));
    let rawAddr = (!isAddressUrl && place.address && place.address.trim() !== "" && place.address.trim() !== "Verified Location") 
      ? place.address.trim() 
      : (reviewWithAddr?.placeAddress?.trim() || known?.address || "");

    if (!rawAddr) {
      const reviewCity = rawPlaceVideos.find(v => v.placeCity && v.placeCity.trim() !== "" && !["online", "global", "worldwide", "n/a"].includes(v.placeCity.toLowerCase().trim()))?.placeCity;
      const effectiveCity = place.city || reviewCity || known?.city;
      if (effectiveCity && !["online", "global", "worldwide", "global headquarters", "n/a"].includes(effectiveCity.toLowerCase().trim())) {
        return [effectiveCity, (place as any).state || known?.state, place.country || reviewWithAddr?.placeCountry || known?.country].filter(Boolean).join(", ");
      }
      if (place.country && !["global", "worldwide", "n/a"].includes(place.country.toLowerCase().trim())) {
        return place.country;
      }
      return null;
    }

    let addr = rawAddr;
    const c = place.city ? place.city.trim() : (reviewWithAddr?.placeCity ? reviewWithAddr.placeCity.trim() : (known?.city || ""));
    const st = (place as any).state ? (place as any).state.trim() : (known?.state || "");
    const zip = (place as any).postalCode || (place as any).zipCode || (place as any).zip || (known as any)?.postalCode || "";
    const country = place.country ? place.country.trim() : (reviewWithAddr?.placeCountry ? reviewWithAddr.placeCountry.trim() : (known?.country || ""));

    // Check if zip and city are already included
    const hasCity = c && addr.toLowerCase().includes(c.toLowerCase());
    const hasZip = zip && addr.includes(zip);
    const hasCountry = country && addr.toLowerCase().includes(country.toLowerCase());

    if (!hasCity && c && !["online", "global", "worldwide", "global headquarters", "n/a"].includes(c.toLowerCase())) {
      if (zip && !hasZip) {
        addr += `, ${zip} ${c}`;
      } else {
        addr += `, ${c}`;
      }
    } else if (!hasZip && zip) {
      addr += ` ${zip}`;
    }

    if (st && !addr.toLowerCase().includes(st.toLowerCase())) {
      addr += `, ${st}`;
    }
    if (country && !hasCountry && !["worldwide", "global"].includes(country.toLowerCase())) {
      addr += `, ${country}`;
    }
    return addr;
  }, [place, isAddressUrl, rawPlaceVideos]);

  const [selectedLocationIndex, setSelectedLocationIndex] = useState<number>(0);

  // Reset selected branch index when drawer opens a new place
  useEffect(() => {
    setSelectedLocationIndex(0);
  }, [place?.id]);

  const availableLocations = React.useMemo(() => {
    const placeKey = (place.brandDomain || place.id || place.name || "").toLowerCase().replace(/^www\./, "").trim();
    const known = KNOWN_LOCATIONS[placeKey] || KNOWN_LOCATIONS[placeKey.replace(/\.(com|be|nl|fr|de|es|it|org|net|com\.au|au)$/i, '')];
    
    if (place.locations && place.locations.length > 0) {
      return place.locations;
    }
    if (known?.locations && known.locations.length > 0) {
      return known.locations;
    }
    return [];
  }, [place]);

  const activeBranch = availableLocations.length > 0 ? (availableLocations[selectedLocationIndex] || availableLocations[0]) : null;

  const currentDisplayAddress = React.useMemo(() => {
    if (activeBranch && activeBranch.address) {
      let bAddr = activeBranch.address.trim();
      const bZip = activeBranch.postalCode;
      const bCity = activeBranch.city;
      const bCountry = activeBranch.country || place.country;
      
      const hasCity = bCity && bAddr.toLowerCase().includes(bCity.toLowerCase());
      const hasZip = bZip && bAddr.includes(bZip);
      const hasCountry = bCountry && bAddr.toLowerCase().includes(bCountry.toLowerCase());

      if (!hasCity && bCity) {
        if (bZip && !hasZip) {
          bAddr += `, ${bZip} ${bCity}`;
        } else {
          bAddr += `, ${bCity}`;
        }
      } else if (bZip && !hasZip) {
        bAddr += ` ${bZip}`;
      }

      if (bCountry && !hasCountry && !["worldwide", "global"].includes(bCountry.toLowerCase())) {
        bAddr += `, ${bCountry}`;
      }
      return bAddr;
    }
    return displayAddress;
  }, [activeBranch, displayAddress, place.country]);

  const isYoouz = place.id === 'yoouz.com' || (place.name && place.name.toLowerCase() === 'yoouz') || place.brandDomain === 'yoouz.com' || (place.website && place.website.includes('yoouz.com'));

  const rawResolvedAddress = (currentDisplayAddress || displayAddress || "").trim();
  const isPlaceholderAddress =
    !rawResolvedAddress ||
    /^(online|global|worldwide|verified location|n\/a|unknown)$/i.test(rawResolvedAddress) ||
    /^https?:\/\//i.test(rawResolvedAddress) ||
    rawResolvedAddress.toLowerCase() === (place.brandDomain || "").toLowerCase();

  // Only treat as a physical storefront when verified street/branch/coordinate data actually exists (never for online-only websites)
  const hasPhysicalLocation = !isYoouz && Boolean(
    availableLocations.length > 0 ||
    (!isPlaceholderAddress && (rawResolvedAddress.includes(",") || /\d/.test(rawResolvedAddress))) ||
    (Boolean(place.lat && place.lng) && Math.abs(Number(place.lat)) > 0.01 && Math.abs(Number(place.lng)) > 0.01)
  );

  const [integrityFilterMode, setIntegrityFilterMode] = useState<IntegrityFilterMode>("all");

  // Score Isolation: exclude high-confidence flagged reviews (`excluded_from_score`) from star average & counts
  // while keeping all live photos publicly visible for transparency.
  const countedPlaceVideos = React.useMemo(
    () =>
      rawPlaceVideos.filter(
        (v) => (v.integrityStatus || v.integrity_status || "standard") !== "excluded_from_score"
      ),
    [rawPlaceVideos]
  );
  const excludedPlaceVideosCount = rawPlaceVideos.length - countedPlaceVideos.length;
  const flaggedSoftPlaceVideosCount = React.useMemo(
    () =>
      rawPlaceVideos.filter(
        (v) => (v.integrityStatus || v.integrity_status || "standard") === "flagged_soft"
      ).length,
    [rawPlaceVideos]
  );

  // Compute dynamic stats based strictly on counted (non-excluded) live photo reviews
  const dynamicReviewCount = countedPlaceVideos.length;
  const dynamicAvgRating = dynamicReviewCount > 0 
    ? countedPlaceVideos.reduce((acc, v) => acc + (v.rating || 5), 0) / dynamicReviewCount 
    : 0.0;

  const starCounts = React.useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    countedPlaceVideos.forEach((v) => {
      const rounded = Math.min(5, Math.max(1, Math.round(v.rating || 5)));
      if (rounded in counts) {
        counts[rounded as keyof typeof counts]++;
      }
    });
    return counts;
  }, [countedPlaceVideos]);

  const placeVideos = React.useMemo(() => {
    let list = [...rawPlaceVideos];

    // Filter by integrity view mode (All Photos | Counted in Score | Pattern Notices)
    if (integrityFilterMode === "counted") {
      list = list.filter(
        (v) => (v.integrityStatus || v.integrity_status || "standard") !== "excluded_from_score"
      );
    } else if (integrityFilterMode === "flagged") {
      list = list.filter(
        (v) => (v.integrityStatus || v.integrity_status || "standard") !== "standard"
      );
    }

    // Filter by star rating
    if (starFilter !== "all") {
      list = list.filter((v) => Math.round(v.rating) === starFilter);
    }

    // Sort order
    list.sort((a, b) => {
      const timeA = getReviewTime(a);
      const timeB = getReviewTime(b);

      if (reviewSort === "latest") {
        return timeB - timeA;
      }
      if (reviewSort === "oldest") {
        return timeA - timeB;
      }
      if (reviewSort === "highest") {
        return (b.rating || 5) - (a.rating || 5) || (timeB - timeA);
      }
      if (reviewSort === "lowest") {
        return (a.rating || 5) - (b.rating || 5) || (timeB - timeA);
      }
      if (reviewSort === "popular") {
        return (b.likes || 0) - (a.likes || 0) || (timeB - timeA);
      }
      return timeB - timeA;
    });

    return list;
  }, [rawPlaceVideos, starFilter, reviewSort, integrityFilterMode]);

  const drawerDomain = React.useMemo(() => {
    if (place.brandDomain) {
      const d = extractCleanDomain(place.brandDomain);
      if (d && isValidDomainUrl(d)) return d;
    }
    if (place.website) {
      const d = extractCleanDomain(place.website);
      if (d && isValidDomainUrl(d)) return d;
    }
    const cleanFromId = extractCleanDomain(place.id);
    if (cleanFromId && isValidDomainUrl(cleanFromId)) return cleanFromId;
    const cleanFromName = extractCleanDomain(place.name);
    if (cleanFromName && isValidDomainUrl(cleanFromName)) return cleanFromName;
    return null;
  }, [place]);

  useEffect(() => {
    setBannerError(false);
    setBannerLoaded(false);
    setPhotoIndex(0);
    if (place) {
      if (place.bannerUrl) prewarmBannerImage(place.bannerUrl);
      if (place.ogImage) prewarmBannerImage(place.ogImage);
      if (drawerDomain) {
        if (KNOWN_BRAND_BANNERS[drawerDomain]) prewarmBannerImage(KNOWN_BRAND_BANNERS[drawerDomain]);
        if (KNOWN_BRAND_BANNERS[`www.${drawerDomain}`]) prewarmBannerImage(KNOWN_BRAND_BANNERS[`www.${drawerDomain}`]);
      }
    }
  }, [place?.id, place?.bannerUrl, place?.ogImage, drawerDomain]);

  // Clean, official human-readable business name for the Place Page and Drawer
  const displayedPlaceName = React.useMemo(() => {
    const unescapeStr = (str: string) => {
      if (!str) return "";
      return str
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/&apos;/gi, "'")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&ndash;/gi, "-")
        .replace(/&mdash;/gi, "-")
        .replace(/&rsquo;/gi, "'")
        .replace(/&ldquo;/gi, '"')
        .replace(/&rdquo;/gi, '"');
    };

    const getRawName = () => {
      // 0. Selected / Clicked / Searched name from suggestion list or place record
      const targetDom = drawerDomain || place?.brandDomain || place?.id;
      const officialBrand = extractOfficialBrandSpellingFromText(place?.description, targetDom);
      const descBrand = extractBrandFromDescription(place?.description, targetDom);
      const camelBrand = extractCamelCaseBrandFromText(place?.description, targetDom);

      // 1. Verified KNOWN_OFFICIAL_NAMES dictionary (Highest priority canonical dictionary)
      if (drawerDomain && KNOWN_OFFICIAL_NAMES[drawerDomain]) {
        return KNOWN_OFFICIAL_NAMES[drawerDomain];
      }
      const cleanId = extractCleanDomain(place?.id || "");
      if (cleanId && KNOWN_OFFICIAL_NAMES[cleanId]) {
        return KNOWN_OFFICIAL_NAMES[cleanId];
      }
      if (place?.brandDomain && KNOWN_OFFICIAL_NAMES[place.brandDomain]) {
        return KNOWN_OFFICIAL_NAMES[place.brandDomain];
      }

      if (fetchedPlaceName && !isGenericPlaceName(fetchedPlaceName) && !isDomainStemName(fetchedPlaceName, drawerDomain) && !isFalseSplitOfDomain(fetchedPlaceName, drawerDomain) && !isFalseSplitAgainstText(fetchedPlaceName, place?.description, drawerDomain)) {
        const cleanedFetched = formatBusinessName(fetchedPlaceName, drawerDomain, undefined, { fromWebsite: true, fallbackText: place?.description }) || fetchedPlaceName;
        return unescapeStr(cleanedFetched);
      }

      if ((place as any)?.selectedName && !isGenericPlaceName((place as any).selectedName) && !isDomainDerivedGuess((place as any).selectedName, drawerDomain) && !isFalseSplitOfDomain((place as any).selectedName, drawerDomain) && !isFalseSplitAgainstText((place as any).selectedName, place?.description, drawerDomain)) {
        const cleanedSelected = formatBusinessName((place as any).selectedName, drawerDomain, undefined, { fromWebsite: true, fallbackText: place?.description }) || (place as any).selectedName;
        return unescapeStr(cleanedSelected);
      }
      if ((place as any)?.officialName && !isGenericPlaceName((place as any).officialName) && !isDomainDerivedGuess((place as any).officialName, drawerDomain) && !isFalseSplitOfDomain((place as any).officialName, drawerDomain) && !isFalseSplitAgainstText((place as any).officialName, place?.description, drawerDomain)) {
        const cleanedOfficial = formatBusinessName((place as any).officialName, drawerDomain, undefined, { fromWebsite: true, fallbackText: place?.description }) || (place as any).officialName;
        return unescapeStr(cleanedOfficial);
      }

      // If place.name is already a verified multi-word official name (not a stem or false split), prefer it over any 1-word cached stem or domain-derived guess
      const isPlaceNameFalseSplit = Boolean(place?.name && (isFalseSplitOfDomain(place.name, drawerDomain) || isFalseSplitAgainstText(place.name, place?.description, drawerDomain)));
      const hasMultiWordPlaceName = Boolean(place?.name && place.name.trim().includes(" ") && !isGenericPlaceName(place.name) && !isDomainStemName(place.name, drawerDomain) && !isPlaceNameFalseSplit);
      const hasNonDomainGuessPlaceName = Boolean(hasMultiWordPlaceName && !isDomainDerivedGuess(place?.name, drawerDomain));

      // Check session and local storage (ignore and purge domain stems, domain-derived guesses, and false syllable splits)
      try {
        const keysToCheck = [
          place?.id,
          drawerDomain,
          place?.brandDomain,
          place?.website ? extractCleanDomain(place.website) : null
        ].filter(Boolean);
        
        for (const k of keysToCheck) {
          const keyStr = String(k).toLowerCase().trim();
          const cachedSession = sessionStorage.getItem(`yoouz_clicked_name_${keyStr}`);
          if (cachedSession) {
            const isStaleStem = isDomainStemName(cachedSession, drawerDomain) || 
              (hasNonDomainGuessPlaceName && isDomainDerivedGuess(cachedSession, drawerDomain)) ||
              isFalseSplitOfDomain(cachedSession, drawerDomain) || 
              isFalseSplitAgainstText(cachedSession, place?.description, drawerDomain) ||
              (hasMultiWordPlaceName && !cachedSession.trim().includes(" ")) ||
              (officialBrand && cachedSession.trim().toLowerCase() !== officialBrand.trim().toLowerCase() && cachedSession.trim().replace(/\s+/g, "").toLowerCase() === officialBrand.trim().replace(/\s+/g, "").toLowerCase()) ||
              (descBrand && /[\p{Ll}][\p{Lu}]/u.test(descBrand) && !/[\p{Ll}][\p{Lu}]/u.test(cachedSession)) ||
              (camelBrand && !/[\p{Ll}][\p{Lu}]/u.test(cachedSession));

            if (isStaleStem) {
              sessionStorage.removeItem(`yoouz_clicked_name_${keyStr}`);
            } else if (cachedSession.trim().length > 1 && !cachedSession.toLowerCase().includes(".com")) {
              const cleanedSession = formatBusinessName(cachedSession.trim(), drawerDomain, undefined, { fromWebsite: true, fallbackText: place?.description }) || cachedSession.trim();
              return unescapeStr(cleanedSession);
            }
          }
          const cachedLocal = localStorage.getItem(`yoouz_clicked_name_${keyStr}`);
          if (cachedLocal) {
            const isStaleLocalStem = isDomainStemName(cachedLocal, drawerDomain) || 
              (hasNonDomainGuessPlaceName && isDomainDerivedGuess(cachedLocal, drawerDomain)) ||
              isFalseSplitOfDomain(cachedLocal, drawerDomain) || 
              isFalseSplitAgainstText(cachedLocal, place?.description, drawerDomain) ||
              (hasMultiWordPlaceName && !cachedLocal.trim().includes(" ")) ||
              (officialBrand && cachedLocal.trim().toLowerCase() !== officialBrand.trim().toLowerCase() && cachedLocal.trim().replace(/\s+/g, "").toLowerCase() === officialBrand.trim().replace(/\s+/g, "").toLowerCase()) ||
              (descBrand && /[\p{Ll}][\p{Lu}]/u.test(descBrand) && !/[\p{Ll}][\p{Lu}]/u.test(cachedLocal)) ||
              (camelBrand && !/[\p{Ll}][\p{Lu}]/u.test(cachedLocal));

            if (isStaleLocalStem) {
              localStorage.removeItem(`yoouz_clicked_name_${keyStr}`);
            } else if (cachedLocal.trim().length > 1 && !cachedLocal.toLowerCase().includes(".com")) {
              const cleanedLocal = formatBusinessName(cachedLocal.trim(), drawerDomain, undefined, { fromWebsite: true, fallbackText: place?.description }) || cachedLocal.trim();
              return unescapeStr(cleanedLocal);
            }
          }
        }
      } catch (e) {}

      if (officialBrand && (!place?.name || isDomainStemName(place.name, drawerDomain) || isPlaceNameFalseSplit || !/[\p{Ll}][\p{Lu}]/u.test(place.name))) {
        return unescapeStr(officialBrand);
      }

      // If place.name is merely a 1-word domain stem or false split and description reveals the real brand name, use it!
      if (descBrand && (isDomainStemName(place?.name, drawerDomain) || isPlaceNameFalseSplit || (/[\p{Ll}][\p{Lu}]/u.test(descBrand) && !/[\p{Ll}][\p{Lu}]/u.test(place?.name || "")))) {
        return unescapeStr(descBrand);
      }
      if (camelBrand && (isDomainStemName(place?.name, drawerDomain) || isPlaceNameFalseSplit || !/[\p{Ll}][\p{Lu}]/u.test(place?.name || ""))) {
        return unescapeStr(camelBrand);
      }

      // 2. Exact non-generic place name (always passed through formatBusinessName to strip any title slogans)
      if (place?.name && !isGenericPlaceName(place.name) && !place.name.includes(".com") && !isDomainStemName(place.name, drawerDomain) && !isPlaceNameFalseSplit) {
        const pLower = place.name.toLowerCase().trim();
        if (KNOWN_OFFICIAL_NAMES[pLower]) return KNOWN_OFFICIAL_NAMES[pLower];
        const cleanedPlaceName = formatBusinessName(place.name.trim(), drawerDomain, undefined, { fromWebsite: true, fallbackText: place?.description }) || place.name.trim();
        return unescapeStr(cleanedPlaceName);
      }

      if (officialBrand) {
        return unescapeStr(officialBrand);
      }
      if (descBrand) {
        return unescapeStr(descBrand);
      }
      if (camelBrand) {
        return unescapeStr(camelBrand);
      }

      // 3. Official scraped place name on the Place record
      if (place?.name && !isGenericPlaceName(place.name)) {
        const formatted = formatBusinessName(place.name, drawerDomain, undefined, { fromWebsite: true, fallbackText: place?.description });
        if (formatted && !formatted.includes(".com") && formatted.trim() !== "") {
          return unescapeStr(formatted);
        }
      }

      return unescapeStr(formatBusinessName(place?.id, drawerDomain, undefined, { fallbackText: place?.description }) || place?.name || "");
    };

    const raw = getRawName();
    const cleanRawLower = raw.toLowerCase().trim();
    if (KNOWN_OFFICIAL_NAMES[cleanRawLower]) return KNOWN_OFFICIAL_NAMES[cleanRawLower];
    if (drawerDomain && KNOWN_OFFICIAL_NAMES[drawerDomain]) return KNOWN_OFFICIAL_NAMES[drawerDomain];
    return formatBusinessName(raw, drawerDomain, undefined, { fromWebsite: Boolean(raw && !raw.includes(".")), fallbackText: place?.description }) || raw;
  }, [rawPlaceVideos, place?.name, place?.id, place?.brandDomain, place?.description, drawerDomain, fetchedPlaceName]);

  const effectiveWebsite = React.useMemo(() => {
    if (place.website && isValidDomainUrl(place.website) && !place.website.includes("maps.google.com") && !place.website.toLowerCase().includes("wikipedia.org") && (!place.website.includes("g.com") || place.id === "g.com")) {
      const w = place.website.trim();
      return w.startsWith("http://") || w.startsWith("https://") ? w : `https://${w}`;
    }
    if (drawerDomain && isValidDomainUrl(drawerDomain) && !drawerDomain.toLowerCase().includes("wikipedia.org") && (drawerDomain !== "g.com" || place.id === "g.com")) {
      return `https://${drawerDomain}`;
    }
    if (place.brandDomain && isValidDomainUrl(place.brandDomain) && !place.brandDomain.toLowerCase().includes("wikipedia.org") && (place.brandDomain !== "g.com" || place.id === "g.com")) {
      const d = extractCleanDomain(place.brandDomain);
      if (d && isValidDomainUrl(d) && !d.toLowerCase().includes("wikipedia.org")) return `https://${d}`;
    }
    const cleanFromId = extractCleanDomain(place.id);
    if (cleanFromId && isValidDomainUrl(cleanFromId) && !cleanFromId.toLowerCase().includes("wikipedia.org") && (cleanFromId !== "g.com" || place.id === "g.com")) {
      return `https://${cleanFromId}`;
    }
    return null;
  }, [place, drawerDomain]);

  const displayWebsiteClean = React.useMemo(() => {
    const raw = effectiveWebsite || drawerDomain || place.brandDomain || place.website || place.id;
    if (!raw) return null;
    const clean = extractCleanDomain(raw);
    return clean && isValidDomainUrl(clean) ? clean : null;
  }, [effectiveWebsite, drawerDomain, place.brandDomain, place.website, place.id]);

  // Check if any video review for this place has a high quality banner or logo
  const reviewBannerUrl = React.useMemo(() => {
    if (place.bannerUrl && !place.bannerUrl.startsWith("blob:") && place.bannerUrl.trim() !== "" && !isBadBanner(place.bannerUrl)) return place.bannerUrl;
    if (place.ogImage && !place.ogImage.startsWith("blob:") && place.ogImage.trim() !== "" && !isBadBanner(place.ogImage)) return place.ogImage;
    for (const v of rawPlaceVideos) {
      const b = (v as any).placeBannerUrl || (v as any).bannerUrl || (v as any).ogImage;
      if (b && typeof b === "string" && !b.startsWith("blob:") && (b.startsWith("http://") || b.startsWith("https://") || b.startsWith("/api/") || b.startsWith("data:image/"))) {
        if (!isBadBanner(b)) return b;
      }
    }
    for (const v of (allVideos || [])) {
      if (isPlaceReviewMatch(v, place)) {
        const b = (v as any).placeBannerUrl || (v as any).bannerUrl || (v as any).ogImage;
        if (b && typeof b === "string" && !b.startsWith("blob:") && (b.startsWith("http://") || b.startsWith("https://") || b.startsWith("/api/") || b.startsWith("data:image/"))) {
          if (!isBadBanner(b)) return b;
        }
      }
    }
    return null;
  }, [place, rawPlaceVideos, allVideos]);

  const isYoouzWebsite = (url?: string | null): boolean => {
    if (!url) return false;
    const l = url.toLowerCase();
    return l.includes("yoouz.com") || l === "yoouz" || l === "https://yoouz.com";
  };

  // Background auto-enrichment: Fetch and sync rich metadata & business business description from URL or Business Name
  const enrichmentRetryCountRef = useRef(0);
  const discoveryAttemptsRef = useRef(0);
  useEffect(() => {
    const rawTargetUrl = (place.website && !isLoginOrPortalUrl(place.website))
      ? place.website
      : (drawerDomain ? `https://${drawerDomain}` : null);
    const cleanTargetUrl = (rawTargetUrl && isValidDomainUrl(rawTargetUrl)) ? rawTargetUrl : null;
    const targetUrl = isYoouzWebsite(cleanTargetUrl) ? "" : cleanTargetUrl;
    const targetKey = targetUrl || (place.name && place.name !== "Yoouz" ? `name:${place.name}` : "");
    
    if (!targetKey) return;
    
    // If we already successfully fetched data for this key, don't re-run unless it was a partial failure or WAF-poisoned
    const isGenericName = !place.name ||
      isWafOrBlockTitle(place.name, drawerDomain) ||
      place.name === place.brandDomain ||
      place.name === drawerDomain ||
      isDomainStemName(place.name, drawerDomain) ||
      isDomainDerivedGuess(place.name, drawerDomain) ||
      isFalseSplitOfDomain(place.name, drawerDomain) ||
      isFalseSplitAgainstText(place.name, place.description, drawerDomain) ||
      place.name.toLowerCase().includes("hostinger") ||
      place.name.toLowerCase().includes("untitled") ||
      place.name.toLowerCase() === "website";

    const hasCoreData = Boolean(
      !isGenericName &&
      !isLoginOrPortalUrl(place.website) &&
      !isWafOrBlockDescription(place.description) &&
      place.logoUrl && !place.logoUrl.includes('tap/0.png') && !isFaviconUrl(place.logoUrl) &&
      place.bannerUrl && !isBadBanner(place.bannerUrl) && !bannerError &&
      place.address && place.address !== "Verified Location"
    );
    
    if (fetchedTargetUrlsRef.current.has(targetKey) && hasCoreData) {
      return;
    }

    const isGenericDesc = !place.description ||
      isWafOrBlockDescription(place.description) ||
      place.description.includes("Verified photo review destination") ||
      place.description.includes("Verified video review destination") ||
      place.description.includes("Verified Yoouz business listing") ||
      place.description.includes("Verified Google Maps") ||
      place.description.includes("is a verified business and service provider") ||
      place.description.includes("is a premier provider") ||
      place.description.includes("committed to delivering high quality") ||
      place.description.includes("committed to delivering high-quality") ||
      place.description.includes("exceptional client satisfaction") ||
      place.description === "No description available.";

    const isSlugDomain = !drawerDomain || !isValidDomainUrl(drawerDomain);

    const cleanDomKey = (drawerDomain || place.brandDomain || place.id || "").toLowerCase().replace(/^www\./, "").trim();
    const verifiedBrandBanner = (cleanDomKey && (KNOWN_BRAND_BANNERS[cleanDomKey] || KNOWN_BRAND_BANNERS[`www.${cleanDomKey}`])) || getPlaceBannerUrl(place) || "";

    const needsBanner = !verifiedBrandBanner && (!reviewBannerUrl || isBadBanner(reviewBannerUrl)) && (!place.bannerUrl || isBadBanner(place.bannerUrl)) && (!place.ogImage || isBadBanner(place.ogImage)) || (bannerError && !verifiedBrandBanner);
    const isBrokenSvgDataUri = (u?: string | null) => Boolean(u && (u.includes("lg%3Ahidden") || u.includes("lg:hidden") || isWhiteOrInvertedLogo(u) || isCrossBrandPortfolioLogo(u, drawerDomain)));
    const isLogoSameAsPlaceBanner = Boolean(
      place.logoUrl &&
      (
        (place.bannerUrl && (place.logoUrl === place.bannerUrl || getProxiedImageUrl(place.logoUrl) === getProxiedImageUrl(place.bannerUrl))) ||
        (place.ogImage && (place.logoUrl === place.ogImage || getProxiedImageUrl(place.logoUrl) === getProxiedImageUrl(place.ogImage))) ||
        (reviewBannerUrl && (place.logoUrl === reviewBannerUrl || getProxiedImageUrl(place.logoUrl) === getProxiedImageUrl(reviewBannerUrl)))
      )
    );
    const hasValidLogo = Boolean(
      place.logoUrl &&
      place.logoUrl.trim() !== "" &&
      !isLogoSameAsPlaceBanner &&
      !place.logoUrl.includes("/api/favicon") &&
      !isFaviconUrl(place.logoUrl) &&
      !isBrokenSvgDataUri(place.logoUrl) &&
      !place.logoUrl.startsWith("data:;") &&
      !place.logoUrl.includes("760X310") &&
      !place.logoUrl.includes("fallback")
    );
    const needsLogo = !hasValidLogo;
    const needsLocation = !place.address || place.address.trim() === "" || place.address === "Verified Location" || isAddressUrl;
    const needsPhone = !hasGenuinePhone;
    const needsHours = !place.openingHours || place.openingHours.trim() === "";

    // If core media (distinct standalone logo & valid banner) already exists and name is non-generic and domain is valid, do NOT re-enrich on refresh
    const hasValidBanner = Boolean(verifiedBrandBanner || (place.bannerUrl && !isBadBanner(place.bannerUrl)) || (reviewBannerUrl && !isBadBanner(reviewBannerUrl)));
    const hasCoreMedia = Boolean(hasValidLogo && hasValidBanner && !bannerError && !isSlugDomain);
    if (hasCoreMedia && !isGenericName && !isGenericDesc) {
      return;
    }

    if (isGenericDesc || isGenericName || needsBanner || needsLogo || isSlugDomain) {
      const runEnrichment = () => {
        fetchedTargetUrlsRef.current.add(targetKey);
        let isMounted = true;
        
        // Only trigger loading skeletons if we actually need to discover a banner or logo.
        // If we already have them, we want them to show instantly without any blocking skeleton.
        if (needsBanner || needsLogo) {
          setIsEnriching(true);
        }

        const refreshParam = (bannerError || needsBanner || isWafOrBlockTitle(place.name, drawerDomain) || isLoginOrPortalUrl(place.website))
          ? `&refresh=true${(bannerError || needsBanner) ? "&forceBanner=true" : ""}`
          : "";
        const hintCandidate = ((place as any).selectedName && !isWafOrBlockTitle((place as any).selectedName, drawerDomain))
          ? String((place as any).selectedName).trim()
          : (place.name && !isGenericName && !isWafOrBlockTitle(place.name, drawerDomain) && !isValidDomainUrl(place.name) ? place.name.trim() : "");
        const hintParam = hintCandidate ? `&hintName=${encodeURIComponent(hintCandidate)}` : "";
        const endpoint = targetUrl
          ? `/api/url-metadata?url=${encodeURIComponent(targetUrl)}${hintParam}${refreshParam}`
          : `/api/url-metadata?q=${encodeURIComponent(place.name || place.id)}${hintParam}${refreshParam}`;

        fetch(endpoint)
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (isMounted) {
              setIsEnriching(false); // Synchronously clear loading skeletons instantly when server responds
              
              if (data) {
                const isRealPhoto = (url?: string | null) => Boolean(url && typeof url === "string" && !isBadBanner(url) && !url.includes("/api/brand-banner"));
                const existingValidPhotoBanner = (place.bannerUrl && isRealPhoto(place.bannerUrl))
                  ? place.bannerUrl
                  : (place.ogImage && isRealPhoto(place.ogImage) ? place.ogImage : "");
                const resolvedBanner = verifiedBrandBanner || existingValidPhotoBanner || (isRealPhoto(data.image) ? data.image : "");
                const isDataLogoValid = Boolean(
                  data.logo &&
                  !isGenericOrPlaceholderLogo(data.logo) &&
                  !isBrokenSvgDataUri(data.logo) &&
                  !data.logo.includes("/api/favicon")
                );
                const resolvedDomainForLogo = (data.domain && isValidDomainUrl(data.domain))
                  ? extractCleanDomain(data.domain)
                  : (drawerDomain && isValidDomainUrl(drawerDomain) ? drawerDomain : "");
                const resolvedLogo = (hasValidLogo && place.logoUrl && !isBrokenSvgDataUri(place.logoUrl))
                  ? place.logoUrl
                  : (isDataLogoValid
                    ? data.logo
                    : (resolvedDomainForLogo ? `/api/favicon/${encodeURIComponent(resolvedDomainForLogo)}` : (place.logoUrl || "")));

                if (isRealPhoto(resolvedBanner)) {
                  setFetchedBannerUrl(resolvedBanner);
                }
                if (resolvedLogo && !isGenericOrPlaceholderLogo(resolvedLogo) && !isBrokenSvgDataUri(resolvedLogo)) {
                  setFetchedLogoUrl(resolvedLogo);
                }
                const resolvedDomainClean = (data.domain && isValidDomainUrl(data.domain))
                  ? extractCleanDomain(data.domain)
                  : (drawerDomain && isValidDomainUrl(drawerDomain) ? drawerDomain : (place.brandDomain && isValidDomainUrl(place.brandDomain) ? extractCleanDomain(place.brandDomain) : undefined));
                const isSearchPhraseName = Boolean(
                  place.name && (
                    /\s+in\s+/i.test(place.name) ||
                    place.name.toLowerCase() === (place.id || "").toLowerCase() ||
                    isDomainStemName(place.name, resolvedDomainClean) ||
                    isFalseSplitOfDomain(place.name, resolvedDomainClean) ||
                    isFalseSplitAgainstText(place.name, data.description || place.description, resolvedDomainClean)
                  )
                );
                const mergedDescText = (!isWafOrBlockDescription(data.description) ? data.description : "") || (!isWafOrBlockDescription(place.description) ? place.description : "");
                const safeDataSiteName = data.siteName && !isWafOrBlockTitle(data.siteName, resolvedDomainClean) ? data.siteName : "";
                const safeDataTitle = data.title && !isWafOrBlockTitle(data.title, resolvedDomainClean) ? data.title : "";
                const officialMetaSpelling = extractOfficialBrandSpellingFromText(
                  [safeDataSiteName, safeDataTitle, mergedDescText].filter(Boolean).join(" | "),
                  resolvedDomainClean
                );
                const rawMetaName = (safeDataSiteName && !isDomainDerivedGuess(safeDataSiteName, resolvedDomainClean) && !isFalseSplitOfDomain(safeDataSiteName, resolvedDomainClean))
                  ? safeDataSiteName
                  : ((safeDataTitle && !isDomainDerivedGuess(safeDataTitle, resolvedDomainClean) && !isFalseSplitOfDomain(safeDataTitle, resolvedDomainClean))
                    ? safeDataTitle
                    : (safeDataTitle && !isDomainStemName(safeDataTitle, resolvedDomainClean) ? safeDataTitle : (safeDataSiteName || safeDataTitle)));
                const descExtractedBrand = extractBrandFromDescription(mergedDescText, resolvedDomainClean);
                const camelExtractedBrand = extractCamelCaseBrandFromText(mergedDescText, resolvedDomainClean);
                const resolvedTitle = officialMetaSpelling
                  || ((descExtractedBrand && isDomainStemName(rawMetaName, resolvedDomainClean))
                    ? descExtractedBrand
                    : (camelExtractedBrand && isDomainStemName(rawMetaName, resolvedDomainClean))
                    ? camelExtractedBrand
                    : (rawMetaName ? formatBusinessName(rawMetaName, resolvedDomainClean, (place as any).selectedName, { fromWebsite: true, fallbackText: mergedDescText }) : (descExtractedBrand || camelExtractedBrand || "")));
                const validSelectedName = ((place as any).selectedName && !isWafOrBlockTitle((place as any).selectedName, resolvedDomainClean) && !isDomainDerivedGuess((place as any).selectedName, resolvedDomainClean) && !isFalseSplitOfDomain((place as any).selectedName, resolvedDomainClean) && !isFalseSplitAgainstText((place as any).selectedName, mergedDescText, resolvedDomainClean))
                  ? (formatBusinessName((place as any).selectedName, resolvedDomainClean, undefined, { fromWebsite: true, fallbackText: mergedDescText }) || (place as any).selectedName)
                  : "";
                const cleanedCurrentPlaceName = (!isGenericName && !isSearchPhraseName && place.name && !isWafOrBlockTitle(place.name, resolvedDomainClean) && !isDomainDerivedGuess(place.name, resolvedDomainClean))
                  ? (formatBusinessName(place.name, resolvedDomainClean, undefined, { fromWebsite: true, fallbackText: mergedDescText }) || place.name)
                  : "";
                const bestPlaceName = (resolvedDomainClean && KNOWN_OFFICIAL_NAMES[resolvedDomainClean])
                  || officialMetaSpelling
                  || (resolvedTitle && !isWafOrBlockTitle(resolvedTitle, resolvedDomainClean) && !isDomainStemName(resolvedTitle, resolvedDomainClean) && !isFalseSplitOfDomain(resolvedTitle, resolvedDomainClean) ? resolvedTitle : null)
                  || (descExtractedBrand && /[\p{Ll}][\p{Lu}]/u.test(descExtractedBrand) ? descExtractedBrand : null)
                  || (camelExtractedBrand ? camelExtractedBrand : null)
                  || resolvedTitle
                  || descExtractedBrand
                  || validSelectedName
                  || cleanedCurrentPlaceName
                  || formatBusinessName(data.title || data.siteName || place.name, resolvedDomainClean, undefined, { fromWebsite: true, fallbackText: mergedDescText })
                  || place.name;

                if (bestPlaceName) {
                  setFetchedPlaceName(bestPlaceName);
                }

                try {
                  if (resolvedDomainClean && bestPlaceName && !isDomainStemName(bestPlaceName, resolvedDomainClean) && !isFalseSplitOfDomain(bestPlaceName, resolvedDomainClean) && !isFalseSplitAgainstText(bestPlaceName, mergedDescText, resolvedDomainClean)) {
                    sessionStorage.setItem(`yoouz_clicked_name_${resolvedDomainClean.toLowerCase()}`, bestPlaceName);
                    localStorage.setItem(`yoouz_clicked_name_${resolvedDomainClean.toLowerCase()}`, bestPlaceName);
                  }
                } catch (e) {}

                const updatedPlaceObj = {
                  ...place,
                  id: resolvedDomainClean || place.id,
                  name: bestPlaceName,
                  description: (data.description && isGenericDesc) ? data.description : (place.description || data.description || ""),
                  address: (data.address && (needsLocation || /\b\d+\s*reviews?\b/i.test(place.address || ""))) ? data.address : (place.address || data.address || ""),
                  city: (data.city && (!place.city || place.city === "Online")) ? data.city : (place.city || data.city || ""),
                  country: (data.country && (!place.country || place.country === "Worldwide")) ? data.country : (place.country || data.country || ""),
                  phone: (data.phone && !place.phone) ? data.phone : (place.phone || data.phone || ""),
                  email: (data.email && !place.email) ? data.email : (place.email || data.email || ""),
                  ...(() => {
                    const mergedDescForCat = (data.description && isGenericDesc) ? data.description : (place.description || data.description || "");
                    const cat = classifyBusinessCategory({
                      rawCategory: (data.category && !isGenericCategory(data.category))
                        ? data.category
                        : (!isGenericCategory(place.category) ? place.category : ""),
                      name: bestPlaceName,
                      domain: resolvedDomainClean || place.brandDomain || place.website || place.id,
                      description: mergedDescForCat,
                      schemaTypes: Array.isArray(data.schemaTypes) ? data.schemaTypes : undefined
                    });
                    return {
                      category: cat.isFallback ? "" : cat.specificCategory,
                      categoryType: cat.canonicalId
                    };
                  })(),
                  openingHours: data.openingHours || place.openingHours || "",
                  locations: (data.locations && data.locations.length > 0) ? data.locations : (place.locations || []),
                  lat: data.lat || place.lat || 0,
                  lng: data.lng || place.lng || 0,
                  bannerUrl: resolvedBanner || (isRealPhoto(place.bannerUrl) ? place.bannerUrl : ""),
                  ogImage: resolvedBanner || (isRealPhoto(place.ogImage) ? place.ogImage : ""),
                  logoUrl: resolvedLogo || place.logoUrl || "",
                  avatarUrl: resolvedLogo || place.avatarUrl || "",
                  brandDomain: resolvedDomainClean || undefined,
                  website: (place.website && isValidDomainUrl(place.website)) ? place.website : (data.url || (resolvedDomainClean ? `https://${resolvedDomainClean}` : "")),
                  photos: resolvedBanner ? Array.from(new Set([...(place.photos || []).filter(isRealPhoto), resolvedBanner])) : (place.photos || []).filter(isRealPhoto)
                };
                if (onUpdatePlace) {
                  onUpdatePlace(updatedPlaceObj);
                }
                // Persist directly to database ONLY if we have a valid canonical domain ID
                try {
                  const saveTargetId = (resolvedDomainClean || "").toLowerCase().trim();
                  if (saveTargetId && isValidDomainUrl(saveTargetId)) {
                    fetch(`/api/nosql/places/${encodeURIComponent(saveTargetId)}`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(updatedPlaceObj)
                    }).catch(() => {});
                  }
                } catch(pErr) {}
              }
            }
          })
          .catch(() => {
            if (isMounted) {
              setIsEnriching(false); // Ensure loader is cleared even if connection fails
            }
            fetchedTargetUrlsRef.current.delete(targetKey);
          });

        return () => { isMounted = false; };
      };

      return runEnrichment();
    }
  }, [place.id, place.name, place.website, drawerDomain, reviewBannerUrl, bannerError, onUpdatePlace]);

  const isYoouzPlace = drawerDomain === "yoouz.com" || drawerDomain === "yoouz" || (place?.name && place.name.toLowerCase() === "yoouz");
  const YOOUZ_CDN_BANNER = "https://rev1.b-cdn.net/banners/yoouz_brand_banner.jpg";

  const cleanBannerUrl = !isBadBanner(place.bannerUrl) ? place.bannerUrl : (isYoouzPlace ? YOOUZ_CDN_BANNER : "");
  const cleanOgImage = !isBadBanner(place.ogImage) ? place.ogImage : (isYoouzPlace ? YOOUZ_CDN_BANNER : "");
  const cleanReviewBanner = !isBadBanner(reviewBannerUrl) ? reviewBannerUrl : "";
  const cleanFetchedBanner = !isBadBanner(fetchedBannerUrl) ? fetchedBannerUrl : "";

  const knownDomainBanner =
    (drawerDomain && KNOWN_BRAND_BANNERS[drawerDomain]) ||
    (drawerDomain && KNOWN_BRAND_BANNERS[`www.${drawerDomain}`]) ||
    getPlaceBannerUrl(place);

  const isLocalInstantBanner = (u?: string | null) => Boolean(u && (u.startsWith("/uploads/brand-assets/") || u.startsWith("/uploads/")));
  const localPriorityBanner =
    (isLocalInstantBanner(cleanBannerUrl) ? cleanBannerUrl : "") ||
    (isLocalInstantBanner(cleanReviewBanner) ? cleanReviewBanner : "");

  const effectiveBanner =
    localPriorityBanner ||
    knownDomainBanner ||
    cleanBannerUrl ||
    cleanOgImage ||
    cleanFetchedBanner ||
    activeBanner ||
    cleanReviewBanner ||
    (isYoouzPlace ? YOOUZ_CDN_BANNER : "");

  // Check if photos are authentic place photos
  const allPhotos = React.useMemo(() => {
    const isAuthentic = (url?: string | null): boolean => {
      if (!url || typeof url !== "string") return false;
      const clean = url.trim();
      if (!clean || clean.startsWith("blob:") || clean === "data:;" || clean.startsWith("data:;")) return false;
      if (clean.includes("/api/brand-banner") || clean.includes("/og-banner.png") || clean.includes("1789810172562")) return false;
      if (isBadBanner(clean)) return false;
      const lower = clean.toLowerCase();
      if (lower.includes("favicon") || lower.endsWith(".ico") || lower.includes("placeholder") || lower.includes("mock")) return false;
      if (lower.includes("shareimg.jpg") || lower.includes("hero desktop.jpg") || lower.includes("injury-lawyer.jpg")) return false;
      if (!lower.startsWith("http://") && !lower.startsWith("https://") && !lower.startsWith("/") && !lower.startsWith("data:")) return false;
      const isDedicatedSmallLogoFile =
        (clean === place.logoUrl || clean === place.avatarUrl) &&
        (/logo|icon|favicon|apple-touch|emblem|avatar/i.test(lower) || lower.endsWith(".svg"));
      if (
        isDedicatedSmallLogoFile ||
        isFaviconUrl(clean) ||
        clean.includes("/api/favicon") ||
        clean.includes("/api/brand-banner")
      ) return false;
      return true;
    };

    const cleanDomainKey = (drawerDomain || place.brandDomain || place.id || "").toLowerCase().replace(/^www\./, "").trim();
    const domainDirectBanner = cleanDomainKey ? (KNOWN_BRAND_BANNERS[cleanDomainKey] || KNOWN_BRAND_BANNERS[`www.${cleanDomainKey}`] || "") : "";
    const authenticPlaceBanner = isAuthentic(place.bannerUrl) ? place.bannerUrl : "";
    const localBannerFirst = isLocalInstantBanner(authenticPlaceBanner)
      ? authenticPlaceBanner
      : (isLocalInstantBanner(cleanReviewBanner) ? cleanReviewBanner : "");

    const photoCandidates = [
      localBannerFirst,
      domainDirectBanner,
      authenticPlaceBanner,
      knownDomainBanner,
      cleanBannerUrl,
      cleanOgImage,
      cleanFetchedBanner,
      activeBanner,
      cleanReviewBanner,
      ...(place.photos || []).filter(isAuthentic),
      (isYoouzPlace ? YOOUZ_CDN_BANNER : "")
    ].filter(isAuthentic);

    return Array.from(new Set(photoCandidates));
  }, [cleanFetchedBanner, cleanBannerUrl, cleanOgImage, activeBanner, knownDomainBanner, cleanReviewBanner, place.photos, isYoouzPlace, drawerDomain, place.brandDomain, place.id, place.logoUrl, place.avatarUrl, place.bannerUrl]);

  const fallbackBrandBannerUrl = React.useMemo(() => {
    const key = (drawerDomain || place.brandDomain || place.id || displayedPlaceName || "").trim();
    if (!key) return "";
    return `/api/brand-banner/${encodeURIComponent(key)}`;
  }, [drawerDomain, place.brandDomain, place.id, displayedPlaceName]);

  const hasAuthenticPhoto = allPhotos.length > 0;
  const currentBannerCandidate = React.useMemo(
    () => (hasAuthenticPhoto && !bannerError && (allPhotos[photoIndex] || allPhotos[0]))
      ? getProxiedImageUrl(allPhotos[photoIndex] || allPhotos[0])
      : "",
    [hasAuthenticPhoto, bannerError, allPhotos, photoIndex]
  );

  useEffect(() => {
    const img = bannerImgRef.current;
    if (!currentBannerCandidate) {
      setBannerLoaded(false);
      return;
    }
    if (img && img.complete) {
      if (img.naturalWidth >= 160 && img.naturalHeight >= 70 && img.naturalWidth * img.naturalHeight >= 15000) {
        setBannerLoaded(true);
        setBannerError(false);
      } else if (img.naturalWidth > 0) {
        setBannerLoaded(false);
        if (photoIndex + 1 < allPhotos.length) {
          setPhotoIndex(prev => prev + 1);
        } else {
          setBannerError(true);
        }
      } else {
        setBannerLoaded(false);
      }
    } else {
      setBannerLoaded(false);
    }
  }, [currentBannerCandidate, photoIndex, allPhotos.length]);

  // Eagerly prewarm and GPU-decode all authentic photos for this place
  useEffect(() => {
    if (allPhotos.length > 0) {
      allPhotos.forEach((p) => {
        if (p) prewarmBannerImage(p);
      });
    }
  }, [allPhotos]);

  const primaryLogoUrl = React.useMemo(() => {
    if (drawerDomain === "yoouz.com" || drawerDomain === "yoouz" || (place.name && place.name.toLowerCase() === "yoouz")) return "/favicon.svg";
    const isOwnerUploadedLogo = Boolean(
      place.logoUrl &&
      ((place as any).customized || place.logoUrl.includes("b-cdn.net") || place.logoUrl.startsWith("/uploads/")) &&
      !isGenericOrPlaceholderLogo(place.logoUrl) &&
      !isFaviconUrl(place.logoUrl) &&
      !place.logoUrl.includes("/api/favicon") &&
      place.logoUrl !== place.bannerUrl
    );
    if (isOwnerUploadedLogo && place.logoUrl) return place.logoUrl;

    const cleanD = (drawerDomain || "").replace(/^www\./, "").toLowerCase().trim();
    if (cleanD && KNOWN_BRAND_LOGOS[cleanD] && !KNOWN_BRAND_LOGOS[cleanD].includes("/api/favicon")) return KNOWN_BRAND_LOGOS[cleanD];
    if (drawerDomain && KNOWN_BRAND_LOGOS[drawerDomain] && !KNOWN_BRAND_LOGOS[drawerDomain].includes("/api/favicon")) return KNOWN_BRAND_LOGOS[drawerDomain];

    const isBrokenSvg = (u?: string | null) => Boolean(u && (u.includes("lg%3Ahidden") || u.includes("lg:hidden") || isWhiteOrInvertedLogo(u) || isCrossBrandPortfolioLogo(u, drawerDomain)));
    const isFaviconOrProxy = (u?: string | null) => Boolean(u && (isFaviconUrl(u) || u.includes("/api/favicon")));
    const fallbackBannerLogo = allPhotos[0] || effectiveBanner || place.bannerUrl || place.ogImage || "";

    const isSameAsBannerUrl = (u?: string | null): boolean => {
      if (!u) return false;
      const proxiedU = getProxiedImageUrl(u);
      const bannerCandidates = [
        fallbackBannerLogo,
        effectiveBanner,
        place.bannerUrl,
        place.ogImage,
        fetchedBannerUrl,
        allPhotos[0]
      ].filter(Boolean) as string[];
      for (const b of bannerCandidates) {
        if (u === b || proxiedU === b || proxiedU === getProxiedImageUrl(b)) {
          return true;
        }
      }
      return false;
    };

    // Priority 0: Freshly resolved rich standalone logo from live website enrichment
    if (
      fetchedLogoUrl &&
      !isSameAsBannerUrl(fetchedLogoUrl) &&
      !isBrokenSvg(fetchedLogoUrl) &&
      !isFaviconOrProxy(fetchedLogoUrl)
    ) {
      return fetchedLogoUrl;
    }

    // Priority 1: Canonical place record standalone logo (excluding banner copies)
    const rawPlaceLogo = (!isSameAsBannerUrl(place.logoUrl) ? place.logoUrl : null) || (!isSameAsBannerUrl(place.avatarUrl) ? place.avatarUrl : null);
    if (
      rawPlaceLogo && 
      !isBrokenSvg(rawPlaceLogo) &&
      !isFaviconOrProxy(rawPlaceLogo) &&
      !rawPlaceLogo.startsWith("data:;") && 
      rawPlaceLogo.trim() !== "" && 
      !rawPlaceLogo.includes("LogoHeader") && 
      !rawPlaceLogo.includes("1024x170") &&
      !rawPlaceLogo.includes("tap/0.png") &&
      !rawPlaceLogo.includes("icons/tap")
    ) {
      return getCleanLogoUrl(rawPlaceLogo, drawerDomain, fallbackBannerLogo) || rawPlaceLogo;
    }

    // Priority 2: Video review standalone logo
    const matchingVidWithLogo = rawPlaceVideos.find((v) => Boolean(
      v.placeLogoUrl && 
      !isSameAsBannerUrl(v.placeLogoUrl) &&
      !isBrokenSvg(v.placeLogoUrl) &&
      !isFaviconOrProxy(v.placeLogoUrl) &&
      !v.placeLogoUrl.startsWith("data:;") && 
      v.placeLogoUrl.trim() !== "" && 
      !v.placeLogoUrl.includes("LogoHeader") && 
      !v.placeLogoUrl.includes("1024x170") &&
      !v.placeLogoUrl.includes("tap/0.png") &&
      !v.placeLogoUrl.includes("icons/tap")
    ));
    if (matchingVidWithLogo?.placeLogoUrl) {
      return getCleanLogoUrl(matchingVidWithLogo.placeLogoUrl, drawerDomain, fallbackBannerLogo) || matchingVidWithLogo.placeLogoUrl;
    }

    // Priority 3: Live website official logo & favicon extractor (/api/favicon scrapes the official website logo first, and falls back to the website's favicon — NEVER the banner)
    if (drawerDomain && drawerDomain.includes(".")) {
      return `/api/favicon/${encodeURIComponent(drawerDomain)}`;
    }

    if (fetchedLogoUrl && !isSameAsBannerUrl(fetchedLogoUrl) && !isBrokenSvg(fetchedLogoUrl)) return fetchedLogoUrl;

    return null;
  }, [place, drawerDomain, rawPlaceVideos, fetchedLogoUrl, fetchedBannerUrl, effectiveBanner, allPhotos]);



  const activeBannerUrl = allPhotos[photoIndex] || allPhotos[0] || effectiveBanner;
  const brandGrad = React.useMemo(
    () => getDomainBrandGradient(drawerDomain || place.brandDomain || place.name),
    [drawerDomain, place.brandDomain, place.name]
  );
  const criticalImagesLoaded = useCriticalImagesLoaded([activeBannerUrl, primaryLogoUrl], 600);

  // Synchronous Co-Landing Gate: Both Banner and Logo transition to screen TOGETHER in 1 exact millisecond
  const isHeaderReady = React.useMemo(() => {
    if (forcedHeaderReady) return true;
    if (!hasAuthenticPhoto) return true;
    const proxiedBanner = getProxiedImageUrl(activeBannerUrl);
    // Strict bypass for high-end CDNs that are always fast
    if (proxiedBanner && (proxiedBanner.includes("wikimedia.org") || proxiedBanner.includes("fbcdn.net"))) return true;
    if (proxiedBanner && KNOWN_LOADED_BANNERS.has(proxiedBanner)) return true;
    if (bannerLoaded && (logoLoaded || !primaryLogoUrl)) return true;
    return criticalImagesLoaded;
  }, [forcedHeaderReady, hasAuthenticPhoto, activeBannerUrl, bannerLoaded, logoLoaded, primaryLogoUrl, criticalImagesLoaded, place.id]);

  // Genuine check filters
  const placeKeyForKnown = (place.brandDomain || place.id || place.name || "").toLowerCase().replace(/^www\./, "").trim();
  const knownLoc = KNOWN_LOCATIONS[placeKeyForKnown] || KNOWN_LOCATIONS[placeKeyForKnown.replace(/\.(com|be|nl|fr|de|es|it|org|net)$/i, '')];

  const effectivePhone = activeBranch?.phone || place.phone || knownLoc?.phone || rawPlaceVideos.find(v => v.placePhone && v.placePhone.trim() !== "")?.placePhone || "";
  const effectiveHours = activeBranch?.openingHours || place.openingHours || knownLoc?.openingHours || "";
  const effectiveEmail = React.useMemo(() => {
    const raw = activeBranch?.email || place.email || knownLoc?.email || rawPlaceVideos.find(v => v.placeEmail && v.placeEmail.trim() !== "")?.placeEmail || "";
    if (!raw || !raw.trim()) return "";
    const lower = raw.trim().toLowerCase();
    // Never expose personal webmail or internal system addresses on public business profiles
    if (/@(gmail\.com|googlemail\.com|yahoo\.com|hotmail\.com|outlook\.com|icloud\.com|live\.com|users\.yoouz\.com)$/i.test(lower)) {
      return "";
    }
    return raw.trim();
  }, [activeBranch, place.email, knownLoc, rawPlaceVideos]);

  const effectivePlaceForMaps = React.useMemo(() => {
    if (activeBranch && activeBranch.address) {
      return {
        ...place,
        address: activeBranch.address,
        postalCode: activeBranch.postalCode,
        city: activeBranch.city || place.city,
        country: activeBranch.country || place.country,
        lat: activeBranch.lat || place.lat,
        lng: activeBranch.lng || place.lng
      };
    }
    return place;
  }, [place, activeBranch]);

  const hasGenuinePhone = Boolean(
    effectivePhone &&
    effectivePhone.trim() !== ""
  );

  const hasGenuineWebsite = Boolean(
    effectiveWebsite &&
    effectiveWebsite.trim() !== "" &&
    !effectiveWebsite.includes("maps.google.com")
  );

  const isOnlineOnlyPlatform = Boolean(
    place.category === "Technology & Online" ||
    place.category === "Online Service" ||
    place.brandDomain === "yoouz.com" ||
    place.id === "yoouz.com" ||
    place.id === "google.com" ||
    place.id === "apple.com"
  );

  const hasGenuineHours = Boolean(
    effectiveHours &&
    effectiveHours.trim() !== "" &&
    !effectiveHours.toLowerCase().includes("not provided") &&
    !effectiveHours.toLowerCase().includes("available 24/7")
  );

  const hasGenuinePlusCode = Boolean(
    place.plusCode &&
    place.plusCode.trim() !== "" &&
    !place.plusCode.includes("849VC9FW")
  );
  const isClaimedLocally = (() => {
    try {
      if (typeof window === "undefined") return false;
      const claimedList = JSON.parse(localStorage.getItem("copo_claimed_places") || "[]");
      if (Array.isArray(claimedList)) {
        if (claimedList.includes(place.id) || (place.brandDomain && claimedList.includes(place.brandDomain))) {
          return true;
        }
      }
      const rawSession = localStorage.getItem("copo_business_verified_session");
      if (rawSession) {
        const sess = JSON.parse(rawSession);
        if (
          sess &&
          (sess.placeId === place.id ||
            sess.placeId === place.brandDomain ||
            (sess.domain &&
              (place.id.includes(sess.domain) ||
                (place.website && place.website.includes(sess.domain)))))
        ) {
          return true;
        }
      }
    } catch (e) {}
    return false;
  })();

  const isYoouzBusiness =
    place.id === "yoouz.com" ||
    place.id === "yoouz-com" ||
    (place.name && place.name.toLowerCase() === "yoouz") ||
    (place.brandDomain && place.brandDomain.toLowerCase() === "yoouz.com");

  const isClaimed = Boolean(
    isYoouzBusiness ||
    isClaimedLocally ||
    (place.isClaimed && (isYoouzBusiness || !place.claimedByEmail || place.claimedByEmail !== "info@yoouz.com"))
  );

  const isUserOwner = Boolean(
    (() => {
      // 1. Official Yoouz platform listing:
      // Only official team accounts (info@yoouz.com or @yoouz.com) are considered owners.
      // All other users (consumers, mobile users, community reviewers) are customers/visitors who can chat.
      if (isYoouzBusiness) {
        const uEmail = (currentUser?.email || "").toLowerCase().trim();
        return uEmail === "info@yoouz.com" || uEmail.endsWith("@yoouz.com");
      }

      // 2. If logged in as an authenticated user:
      // Ownership is strictly tied to verified user identity, never stale device storage.
      if (currentUser && currentUser.email) {
        const uEmail = currentUser.email.toLowerCase().trim();
        const claimedEmail = (place.claimedByEmail || "").toLowerCase().trim();
        if (claimedEmail && uEmail === claimedEmail) return true;
        if (place.ownerId && currentUser.id === place.ownerId) return true;
        if (place.staffEmails && Array.isArray(place.staffEmails) && place.staffEmails.some(e => (e || "").toLowerCase().trim() === uEmail)) return true;
        return false;
      }

      // 3. Fallback for unauthenticated local business portal session:
      // Only treat as owner if explicitly logged into the business portal with a verified session for THIS specific business
      try {
        if (typeof window === "undefined") return false;
        const rawSession = localStorage.getItem("copo_business_verified_session");
        if (rawSession) {
          const sess = JSON.parse(rawSession);
          if (
            sess &&
            sess.businessEmail &&
            (sess.placeId === place.id ||
              sess.placeId === place.brandDomain ||
              (sess.domain &&
                (place.id.includes(sess.domain) ||
                  (place.website && place.website.includes(sess.domain)))))
          ) {
            if (isYoouzBusiness) {
              const sessEmail = (sess.businessEmail || "").toLowerCase().trim();
              return sessEmail === "info@yoouz.com" || sessEmail.endsWith("@yoouz.com");
            }
            return true;
          }
        }
      } catch (e) {}
      return false;
    })()
  );

  const hasUpgraded = Boolean(isClaimed || (place.subscriptionPlan && place.subscriptionPlan !== "free"));

  const openEditModal = () => {
    setEditPhone(hasGenuinePhone ? (place.phone || "") : "");
    setEditWebsite(effectiveWebsite || place.website || "");
    setEditHours(hasGenuineHours ? (place.openingHours || "") : "");
    
    // Clear URL-based fallback addresses so they can enter a real clean address
    const isAddressUrl = place.address && (place.address.startsWith("http") || place.address.includes("www."));
    setEditAddress(isAddressUrl ? "" : (place.address || ""));
    
    // Default description should be clean unless it came from real URL metadata description.
    // (If it is the default filler description, clear it so it starts empty!)
    const isDefaultDescription = place.description && (
      place.description.includes("Verified Yoouz business listing") || 
      place.description.includes("Verified Google Maps business listing") || 
      place.description === "No description available."
    );
    setEditDescription(isDefaultDescription ? "" : (place.description || ""));
    
    setEditEmail(place.email || "");
    setEditLogoUrl(place.logoUrl || "");
    setEditBannerUrl(place.bannerUrl || "");
    setClaimAsOwner(false);
    setModalStep(1);
    setShowHoursHelper(false);
    setIsEditModalOpen(true);
  };

  const handleSaveBusinessInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (onUpdatePlace) {
      const cleanWebsite = editWebsite.trim();
      const didBannerChange = Boolean(editBannerUrl && editBannerUrl !== place.bannerUrl);
      const didLogoChange = Boolean(editLogoUrl && editLogoUrl !== place.logoUrl);
      const updated: Place = {
        ...place,
        phone: editPhone.trim(),
        website: cleanWebsite,
        brandDomain: cleanWebsite ? extractCleanDomain(cleanWebsite) : place.brandDomain,
        openingHours: editHours.trim(),
        address: editAddress.trim(),
        description: editDescription.trim(),
        email: editEmail.trim(),
        logoUrl: editLogoUrl,
        bannerUrl: editBannerUrl,
        ogImage: didBannerChange ? editBannerUrl : place.ogImage,
        ...(didBannerChange ? { customized: true, explicitBannerUpdate: true } as any : {}),
        ...(didLogoChange ? { customized: true, explicitLogoUpdate: true } as any : {}),
        isClaimed: place.isClaimed || (claimAsOwner && !!currentUser),
        claimedByEmail: place.claimedByEmail || (claimAsOwner && currentUser ? currentUser.email : undefined),
        isSavedToProfile: true
      };
      onUpdatePlace(updated);
    }
    setIsEditModalOpen(false);
    setCopiedNotification(
      claimAsOwner && currentUser 
        ? "Business claimed and updated successfully!" 
        : "Business information updated successfully!"
    );
    setTimeout(() => setCopiedNotification(""), 3000);
  };

  const handleClaimOrEditClick = () => {
    if (place.isClaimed) {
      if (currentUser && currentUser.email === place.claimedByEmail) {
        openEditModal();
      } else {
        setCopiedNotification("This business is claimed. Only the verified owner can edit details.");
        setTimeout(() => setCopiedNotification(""), 4000);
      }
    } else {
      // Direct simplify: Redirect to Business Login / Claim flow immediately
      if (onClaimBusiness) {
        onClaimBusiness(place);
      } else {
        openEditModal();
      }
    }
  };

  const handleShare = () => {
    setIsShareModalOpen(true);
  };

  const handleOpenDirections = () => {
    const url = getGoogleMapsDirectionsUrl(effectivePlaceForMaps, displayedPlaceName);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const { dragOffsetY, swipeProps } = useSwipeDownToDismiss({
    onDismiss: onClose,
    threshold: 60
  });

  return (
    <>
      {/* Mobile Backdrop (Bottom Sheet) */}
      <div 
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden animate-in fade-in duration-200 ${isEditModalOpen ? "hidden" : "block"}`} 
        onClick={() => {
          triggerHaptic("light");
          onClose();
        }} 
      />

      <aside
        id="google-maps-business-panel"
        tabIndex={0}
        style={dragOffsetY > 0 ? { transform: `translateY(${dragOffsetY}px)`, transition: 'none' } : undefined}
        className={`fixed inset-x-0 bottom-0 md:bottom-auto md:inset-auto md:relative w-full max-w-full md:w-[360px] lg:w-[420px] h-[100dvh] md:h-full max-h-[100dvh] bg-[#050506] rounded-none text-white flex flex-col shadow-none md:shadow-2xl border-r border-white/[0.08] shrink-0 overflow-hidden overscroll-none outline-none animate-in slide-in-from-bottom md:slide-in-from-left duration-200 transition-transform ${isEditModalOpen ? "z-[90] md:z-[90]" : "z-[70] md:z-20"}`}
        onWheel={(e) => {
          e.stopPropagation();
          if (contentRef.current && !contentRef.current.contains(e.target as Node)) {
            contentRef.current.scrollTop += e.deltaY;
          }
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (contentRef.current) {
            if (e.key === 'ArrowDown') {
              contentRef.current.scrollTop += 60;
            } else if (e.key === 'ArrowUp') {
              contentRef.current.scrollTop -= 60;
            } else if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
              contentRef.current.scrollTop += 300;
            } else if (e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
              contentRef.current.scrollTop -= 300;
            }
          }
        }}
      >
        <div className="flex flex-col h-full w-full min-h-0 overflow-hidden">
        {/* Top Header Banner */}
        <div 
          {...swipeProps}
          className="relative h-44 sm:h-48 w-full shrink-0 flex items-center justify-center bg-[#050506] touch-pan-y"
        >
          {/* Mobile Pull Handle Indicator Overlay */}
          <div 
            className="absolute top-2 left-0 right-0 h-6 flex items-center justify-center z-40 md:hidden pointer-events-none"
          >
            <div className="w-12 h-1.5 bg-white/70 rounded-full shadow-lg backdrop-blur-md" />
          </div>
        {/* Top-Left Back / Close Button (Both Desktop & Mobile) */}
        <button
          id="btn-close-place-drawer"
          onClick={() => {
            triggerHaptic("light");
            onClose();
          }}
          className="absolute top-[calc(0.75rem+env(safe-area-inset-top,0px))] left-3 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-xl shadow-xl flex items-center justify-center text-white active:scale-95 transition-all cursor-pointer border border-white/15 z-30"
          title={t("common.back", "Back to previous page")}
          aria-label={t("common.back", "Back to previous page")}
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        {/* Top-Right Header Actions: QR Code & Report / Flag (Share lives in the main action bar below) */}
        <div className="absolute top-[calc(0.75rem+env(safe-area-inset-top,0px))] right-3 flex items-center gap-2 z-30">
          <button
            id="btn-qr-business-header"
            onClick={() => {
              triggerHaptic("light");
              setIsQrModalOpen(true);
            }}
            className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-xl shadow-xl flex items-center justify-center text-white active:scale-95 transition-all cursor-pointer border border-white/15"
            title={t("place.qrCode", "Business QR Code")}
            aria-label={t("place.qrCode", "Business QR Code")}
          >
            <QrCode className="w-4 h-4 text-white" />
          </button>
          {onOpenReport && (
            <button
              id="btn-report-business-header"
              onClick={() => {
                triggerHaptic("medium");
                onOpenReport({
                  type: "place",
                  placeName: displayedPlaceName,
                  placeId: place.id
                });
              }}
              className="w-10 h-10 rounded-full bg-black/60 hover:bg-red-500/80 backdrop-blur-xl shadow-xl flex items-center justify-center text-white active:scale-95 transition-all cursor-pointer border border-white/15"
              title={t("place.reportBusiness", "Report or Flag Business")}
              aria-label={t("place.reportBusiness", "Report or Flag Business")}
            >
              <Flag className="w-4 h-4 text-white" />
            </button>
          )}
        </div>

        {copiedNotification && (
          <div className="absolute top-14 right-3 bg-zinc-900 text-white text-xs px-3 py-1.5 rounded-md shadow-lg z-40 animate-in fade-in">
            {copiedNotification}
          </div>
        )}

        {/* Full-Frame Banner Canvas — Apple/Google obsidian smooth fade, zero giant letter flash */}
        {(() => {
          const resolvedBannerSrc = currentBannerCandidate || (hasAuthenticPhoto && !bannerError ? getProxiedImageUrl(allPhotos[photoIndex] || allPhotos[0]) : "");
          const isAuthenticPreloaded = Boolean(resolvedBannerSrc && KNOWN_LOADED_BANNERS.has(resolvedBannerSrc));
          const isAuthenticVisible = Boolean(resolvedBannerSrc && (bannerLoaded || isAuthenticPreloaded));
          const showFallbackBrandBanner = Boolean(!isEnriching && (!hasAuthenticPhoto || bannerError) && fallbackBrandBannerUrl && !fallbackBannerError);
          const isBannerStillLoading = Boolean(
            isEnriching ||
            (resolvedBannerSrc && !isAuthenticVisible) ||
            (showFallbackBrandBanner && !fallbackBannerLoaded)
          );

          return (
            <div className="absolute inset-0 w-full h-full overflow-hidden bg-[#0a0a0d] z-10">
              {/* Subtle ambient brand-tinted atmospheric backdrop (never a clunky giant letter) */}
              <div className={`absolute inset-0 w-full h-full bg-gradient-to-br ${brandGrad} opacity-50 pointer-events-none`} />

              {/* Silent dark shimmer while banner metadata or photo is decoding */}
              {isBannerStillLoading && (
                <div
                  className="absolute inset-0 w-full h-full bg-gradient-to-r from-white/[0.015] via-white/[0.06] to-white/[0.015] animate-pulse pointer-events-none"
                  aria-hidden="true"
                />
              )}

              {/* Fallback thematic brand banner ONLY after enrichment confirms no authentic website photo */}
              {showFallbackBrandBanner && (
                <img
                  src={fallbackBrandBannerUrl}
                  alt={displayedPlaceName}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  referrerPolicy={/^https?:\/\//i.test(fallbackBrandBannerUrl) ? "no-referrer" : undefined}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth >= 100 && img.naturalHeight >= 50) {
                      setFallbackBannerLoaded(true);
                    } else {
                      setFallbackBannerError(true);
                    }
                  }}
                  onError={() => {
                    setFallbackBannerError(true);
                  }}
                  className={`absolute inset-0 w-full h-full object-cover select-none pointer-events-none transition-opacity duration-300 ease-out ${
                    fallbackBannerLoaded ? "opacity-100" : "opacity-0"
                  }`}
                />
              )}

              {/* Primary Full Widescreen Edge-to-Edge Authentic Banner Image */}
              {resolvedBannerSrc ? (
                <img
                  ref={bannerImgRef}
                  src={resolvedBannerSrc}
                  alt={displayedPlaceName}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  className={`absolute inset-0 w-full h-full object-cover p-0 select-none transition-opacity duration-300 ease-out ${
                    isAuthenticVisible ? "opacity-100" : "opacity-0"
                  }`}
                  referrerPolicy={/^https?:\/\//i.test(resolvedBannerSrc) ? "no-referrer" : undefined}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth < 160 || img.naturalHeight < 70 || img.naturalWidth * img.naturalHeight < 15000) {
                      setBannerLoaded(false);
                      if (photoIndex + 1 < allPhotos.length) {
                        setPhotoIndex(prev => prev + 1);
                      } else {
                        setBannerError(true);
                      }
                      return;
                    }
                    setBannerLoaded(true);
                    setBannerError(false);
                    const currentSrc = getProxiedImageUrl(allPhotos[photoIndex] || allPhotos[0] || effectiveBanner);
                    if (currentSrc) {
                      KNOWN_LOADED_BANNERS.add(currentSrc);
                      const rawSrc = allPhotos[photoIndex] || allPhotos[0] || effectiveBanner;
                      if (rawSrc) setActiveBanner(rawSrc);
                    }
                  }}
                  onError={() => {
                    setBannerLoaded(false);
                    if (photoIndex + 1 < allPhotos.length) {
                      setPhotoIndex(prev => prev + 1);
                    } else {
                      setBannerError(true);
                    }
                  }}
                />
              ) : null}

              {/* Seamless Obsidian edge melt + top contrast vignette for back/QR/report controls */}
              <div className="absolute inset-0 bg-[linear-gradient(to_top,#050506_0%,rgba(5,5,6,0.68)_18%,rgba(5,5,6,0.16)_38%,rgba(5,5,6,0)_58%,rgba(0,0,0,0.42)_100%)] z-20 pointer-events-none" />
            </div>
          );
        })()}

        {/* Overlapping Business Logo - Refined Apple-proportioned Brand Tile */}
        <div className="absolute -bottom-9 left-5 w-[76px] h-[76px] sm:w-[84px] sm:h-[84px] rounded-[20px] sm:rounded-[22px] border-[3px] border-[#050506] bg-white flex items-center justify-center z-20 p-0 ring-1 ring-white/20 overflow-hidden group transition-all duration-300 shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
          <CopoBrandLogo
            key={`logo-${drawerDomain || place.id}`}
            domain={drawerDomain || undefined}
            name={displayedPlaceName}
            website={effectiveWebsite}
            logoUrl={primaryLogoUrl || place.logoUrl}
            bannerUrl={effectiveBanner || place.bannerUrl || place.ogImage}
            className="w-full h-full flex items-center justify-center overflow-hidden bg-transparent"
            imageClassName="w-full h-full object-contain p-1.5 rounded-[16px]"
            fallbackTextClassName="font-bold text-2xl sm:text-3xl text-zinc-950"
            onLoad={() => {
              setLogoLoaded(true);
              setLogoError(false);
            }}
          />
        </div>
      </div>

      {/* Business Title & Structured Sub-Header Metadata */}
      <div className="px-5 pb-2 bg-[#050506] pt-11 sm:pt-12">
        {/* Title & Follow Action Bar */}
        <div className="flex items-start justify-between gap-3 w-full mb-2">
          <div className="min-w-0 flex-1">
            {(() => {
              const fullName = (displayedPlaceName || "").trim();
              const words = fullName.split(/\s+/);
              const lastWord = words.pop() || '';
              const firstPart = words.join(' ');
              return (
                <h1 className="text-xl sm:text-2xl md:text-[26px] font-semibold text-white tracking-[-0.03em] leading-snug break-normal font-['Google_Sans',sans-serif]" dir="auto">
                  <span className="text-white" dir="auto">
                    {firstPart ? firstPart + " " : ""}
                    <span className="whitespace-nowrap inline-block align-baseline">
                      {lastWord}
                      <CheckCircle className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] fill-white text-[#050506] shrink-0 inline-block align-middle ml-1.5" />
                    </span>
                  </span>
                </h1>
              );
            })()}

            {/* Official Website & Normalized Category Sub-Header (only show verified category, never flash a generic fallback while scraping) */}
            {(() => {
              const catInfo = classifyBusinessCategory({
                rawCategory: place.category,
                name: displayedPlaceName,
                domain: displayWebsiteClean || place.brandDomain || place.website || place.id,
                description: place.description
              });
              const displayCat = catInfo.isFallback ? "" : catInfo.specificCategory;
              return (
                <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-1 text-xs sm:text-[13px]">
                  {displayWebsiteClean && (
                    <a
                      href={toSafeHttpUrl(effectiveWebsite || `https://${displayWebsiteClean}`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-zinc-400 hover:text-white inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer group no-underline min-w-0"
                    >
                      <Globe className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white shrink-0 transition-colors" />
                      <span className="truncate">{displayWebsiteClean}</span>
                    </a>
                  )}
                  {displayWebsiteClean && displayCat && (
                    <span className="text-zinc-600 select-none" aria-hidden="true">·</span>
                  )}
                  {displayCat && (
                    <span className="text-zinc-400 font-medium truncate">
                      {displayCat}
                    </span>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Business Follow Button (Secondary Obsidian Glass Pill — Add Review stays sole pure-white Focal CTA) */}
          {onToggleFollowPlace && (
            <button
              onClick={() => onToggleFollowPlace(place.id)}
              onMouseEnter={() => setIsHoveredUnfollow(true)}
              onMouseLeave={() => setIsHoveredUnfollow(false)}
              className={`px-3.5 py-1.5 rounded-full font-medium text-xs flex items-center gap-1.5 transition-all cursor-pointer shrink-0 border whitespace-nowrap active:scale-95 mt-0.5 ${
                place.isFollowed
                  ? isHoveredUnfollow
                    ? "bg-red-500/15 text-red-400 border-red-500/30"
                    : "bg-white/[0.05] text-zinc-200 border-white/[0.1] hover:bg-white/[0.1]"
                  : "bg-white/[0.09] text-white hover:bg-white/[0.16] border-white/[0.16]"
              }`}
              title={place.isFollowed ? (isHoveredUnfollow ? t("business.unfollowTitle", "Unfollow this business") : t("business.followingTitle", "You are following this business")) : t("business.followTitle", "Follow this business")}
            >
              {place.isFollowed ? (
                isHoveredUnfollow ? (
                  <>
                    <UserMinus className="w-3.5 h-3.5" />
                    <span>{t("business.unfollow", "Unfollow")}</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-3.5 h-3.5 text-zinc-200" />
                    <span>{t("business.following", "Following")}</span>
                  </>
                )
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{t("business.follow", "Follow")}</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Rating & Action Hero Showcase Header Box (Flagship Obsidian Glass) */}
        <div className="mt-3 p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex flex-col items-center gap-3 backdrop-blur-xl">
          {/* Star Rating Row */}
          <div className="flex items-center justify-center gap-4 w-full">
            {dynamicReviewCount > 0 ? (
              <>
                <div className="flex items-center gap-2.5">
                  <span className="font-semibold text-white text-2xl leading-none tracking-[-0.03em] tabular-nums">
                    {dynamicAvgRating.toFixed(1)}
                  </span>
                  <CopoStarRating
                    rating={dynamicAvgRating}
                    starClassName="w-4.5 h-4.5"
                    filledColorClass="fill-[#F5B942] text-[#F5B942]"
                    emptyColorClass="fill-white/15 text-white/25"
                  />
                </div>
                <div className="h-4 w-px bg-white/[0.1]" />
                <span className="text-zinc-400 font-medium text-xs whitespace-nowrap tabular-nums">
                  {dynamicReviewCount} {dynamicReviewCount === 1 ? t("common.photoReview", "Photo Review") : t("common.photoReviews", "Photo Reviews")}
                </span>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5">
                  <span className="font-semibold text-zinc-500 text-2xl leading-none tracking-[-0.03em] tabular-nums">0.0</span>
                  <div className="flex items-center text-zinc-700 gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className="w-4.5 h-4.5 fill-none text-zinc-700 stroke-[2]"
                      />
                    ))}
                  </div>
                </div>
                <div className="h-4 w-px bg-white/[0.1]" />
                <span className="text-zinc-500 font-medium text-xs">
                  {t("place.noReviews", "No Reviews")}
                </span>
              </>
            )}
          </div>

          {/* Signature Pure-White Sentence-Case Add Review Pill (Sole Primary Focal CTA) */}
          <button
            id="btn-record-video-review-main"
            type="button"
            onClick={() => {
              triggerHaptic("medium");
              onRecordForPlace(place);
            }}
            className="w-full bg-white hover:bg-zinc-200 active:bg-zinc-300 text-zinc-950 font-semibold text-sm py-2.5 rounded-full shadow-[0_6px_24px_rgba(255,255,255,0.14)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer group"
          >
            <Camera className="w-4 h-4 text-zinc-950 shrink-0 stroke-[2.2]" />
            <span>{t("place.addReview", "Add Review")}</span>
          </button>
        </div>
      </div>

      {/* Apple / Google 2-Tab Segmented Control: Photo Reviews (Default Proof First) | About */}
      <div className="px-5 py-2.5 bg-[#050506] shrink-0">
        <div className="grid grid-cols-2 p-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => handleTabClick("reviews")}
            className={`py-1.5 rounded-full text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === "reviews"
                ? "bg-white text-zinc-950 font-semibold shadow-sm"
                : "text-zinc-400 hover:text-white font-medium"
            }`}
          >
            <span>{t("place.photoReviews", "Photo Reviews")}</span>
            <span
              className={`text-[11px] tabular-nums ${
                activeTab === "reviews" ? "text-zinc-600 font-semibold" : "text-zinc-500"
              }`}
            >
              {rawPlaceVideos.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleTabClick("about")}
            className={`py-1.5 rounded-full text-xs transition-all cursor-pointer text-center ${
              activeTab === "about"
                ? "bg-white text-zinc-950 font-semibold shadow-sm"
                : "text-zinc-400 hover:text-white font-medium"
            }`}
          >
            {t("place.about", "About")}
          </button>
        </div>
      </div>

        {/* Main Content Area */}
        <div 
          ref={contentRef} 
          tabIndex={0}
          className="flex-1 min-h-0 min-w-0 w-full max-w-full overflow-y-auto overflow-x-hidden overscroll-y-contain overscroll-x-none touch-pan-y bg-[#050506] space-y-4 px-4 pt-2 pb-4 focus:outline-none scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent" 
          style={{ paddingBottom: 'calc(2.25rem + env(safe-area-inset-bottom, 0px))' }}
        >
          {copiedNotification && (
            <div className="px-4 py-2 bg-zinc-800 text-white text-xs font-semibold text-center rounded-xl border border-zinc-700 animate-in fade-in">
              {copiedNotification}
            </div>
          )}

          {/* TAB 1 (DEFAULT): PHOTO REVIEWS + CONTEXTUAL QUICK ACTIONS */}
          {activeTab === "reviews" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Contextual Quick-Action Strip — Only Shows Real Applicable Actions */}
              <div className="flex items-center justify-around gap-1.5 py-0.5 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x no-scrollbar whitespace-nowrap">
                {hasGenuineWebsite && (
                  <a
                    id="btn-website-place"
                    href={toSafeHttpUrl(effectiveWebsite)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-all group shrink-0 min-w-[56px] cursor-pointer"
                    title={t("place.website", "Website")}
                  >
                    <div className="w-10 h-10 rounded-full bg-white/[0.05] text-zinc-100 border border-white/[0.09] flex items-center justify-center group-hover:bg-white/[0.11] group-hover:border-white/[0.18] transition-all">
                      <Globe className="w-[17px] h-[17px] stroke-[1.9]" />
                    </div>
                    <span className="font-medium text-[11px]">{t("place.website", "Website")}</span>
                  </a>
                )}

                {hasPhysicalLocation && !isOnlineOnlyPlatform && (
                  <button
                    id="btn-directions-place"
                    type="button"
                    onClick={handleOpenDirections}
                    className="flex flex-col items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-all group shrink-0 min-w-[56px] cursor-pointer"
                    title={t("place.directions", "Directions")}
                  >
                    <div className="w-10 h-10 rounded-full bg-white/[0.05] text-zinc-100 border border-white/[0.09] flex items-center justify-center group-hover:bg-white/[0.11] group-hover:border-white/[0.18] transition-all">
                      <Navigation className="w-[17px] h-[17px] stroke-[1.9]" />
                    </div>
                    <span className="font-medium text-[11px]">{t("place.directions", "Directions")}</span>
                  </button>
                )}

                {hasGenuinePhone && effectivePhone && (
                  <a
                    id="btn-call-place"
                    href={`tel:${effectivePhone}`}
                    className="flex flex-col items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-all group shrink-0 min-w-[56px] cursor-pointer"
                    title={t("place.call", "Call")}
                  >
                    <div className="w-10 h-10 rounded-full bg-white/[0.05] text-zinc-100 border border-white/[0.09] flex items-center justify-center group-hover:bg-white/[0.11] group-hover:border-white/[0.18] transition-all">
                      <Phone className="w-[17px] h-[17px] stroke-[1.9]" />
                    </div>
                    <span className="font-medium text-[11px]">{t("place.call", "Call")}</span>
                  </a>
                )}

                <button
                  id="btn-save-place"
                  type="button"
                  onClick={() => onToggleGrabPlace && onToggleGrabPlace(place)}
                  className="flex flex-col items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-all group shrink-0 min-w-[56px] cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border ${
                      isSaved
                        ? "bg-[#E8C78A]/15 border-[#E8C78A]/45 text-[#E8C78A]"
                        : "bg-white/[0.05] border-white/[0.09] text-zinc-100 group-hover:bg-white/[0.11] group-hover:border-white/[0.18]"
                    }`}
                  >
                    {isSaved ? (
                      <BookmarkCheck className="w-[17px] h-[17px] fill-current" />
                    ) : (
                      <Bookmark className="w-[17px] h-[17px] stroke-[1.9]" />
                    )}
                  </div>
                  <span className="font-medium text-[11px]">
                    {isSaved ? t("place.saved", "Saved") : t("place.save", "Save")}
                  </span>
                </button>

                <button
                  id="btn-share-place"
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    handleShare();
                  }}
                  className="flex flex-col items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-all group shrink-0 min-w-[56px] cursor-pointer"
                  title={t("place.shareBusiness", "Share Business")}
                >
                  <div className="w-10 h-10 rounded-full bg-white/[0.05] text-zinc-100 border border-white/[0.09] flex items-center justify-center group-hover:bg-white/[0.11] group-hover:border-white/[0.18] transition-all">
                    <Share2 className="w-[17px] h-[17px] stroke-[1.9]" />
                  </div>
                  <span className="font-medium text-[11px]">{t("common.share", "Share")}</span>
                </button>

                <button
                  id="btn-chat-business"
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    if (!isClaimed) {
                      setShowUnclaimedChatModal(true);
                      return;
                    }

                    if (isUserOwner) {
                      setCopiedNotification(t("place.ownerChatNotice", "This is your business listing. Customer messages appear in your Messages inbox."));
                      setTimeout(() => setCopiedNotification(""), 4000);
                      return;
                    }

                    if (onStartChat) {
                      onStartChat(place.id, place.name, getPlaceLogoUrl(place) || "");
                    }
                  }}
                  className="flex flex-col items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-all group shrink-0 min-w-[56px] cursor-pointer"
                  title={`${t("place.chatWith", "Chat with")} ${displayedPlaceName}`}
                >
                  <div className="w-10 h-10 rounded-full bg-white/[0.05] text-zinc-100 border border-white/[0.09] flex items-center justify-center group-hover:bg-white/[0.11] group-hover:border-white/[0.18] transition-all">
                    <MessageSquare className="w-[17px] h-[17px] stroke-[1.9]" />
                  </div>
                  <span className="font-medium text-[11px]">{t("place.chat", "Chat")}</span>
                </button>
              </div>

              {/* Sort & Star Filter (shown cleanly when 2+ reviews exist) */}
              {rawPlaceVideos.length > 1 && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-1 bg-white/[0.04] border border-white/[0.08] rounded-full p-1">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        setReviewSort("latest");
                      }}
                      className={`py-1.5 rounded-full text-xs transition-all text-center cursor-pointer ${
                        reviewSort === "latest"
                          ? "bg-white text-zinc-950 shadow-sm font-semibold"
                          : "text-zinc-400 hover:text-white font-medium"
                      }`}
                    >
                      {t("place.latest", "Latest")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        setReviewSort("highest");
                      }}
                      className={`py-1.5 rounded-full text-xs transition-all text-center cursor-pointer ${
                        reviewSort === "highest"
                          ? "bg-white text-zinc-950 shadow-sm font-semibold"
                          : "text-zinc-400 hover:text-white font-medium"
                      }`}
                    >
                      {t("place.highestRated", "Highest")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        setReviewSort("lowest");
                      }}
                      className={`py-1.5 rounded-full text-xs transition-all text-center cursor-pointer ${
                        reviewSort === "lowest"
                          ? "bg-white text-zinc-950 shadow-sm font-semibold"
                          : "text-zinc-400 hover:text-white font-medium"
                      }`}
                    >
                      {t("place.lowestRated", "Lowest")}
                    </button>
                  </div>

                  {Object.values(starCounts).filter(c => c > 0).length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x no-scrollbar py-0.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          setStarFilter("all");
                        }}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-all shrink-0 cursor-pointer border tabular-nums ${
                          starFilter === "all"
                            ? "bg-white text-zinc-950 border-white shadow-sm font-semibold"
                            : "bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:text-white hover:border-white/[0.16]"
                        }`}
                      >
                        {t("place.allStars", "All")} ({rawPlaceVideos.length})
                      </button>
                      {[5, 4, 3, 2, 1].filter(stars => (starCounts[stars as keyof typeof starCounts] || 0) > 0).map((stars) => {
                        const count = starCounts[stars as keyof typeof starCounts] || 0;
                        const isSelected = starFilter === stars;
                        return (
                          <button
                            key={stars}
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              setStarFilter(isSelected ? "all" : stars);
                            }}
                            className={`px-2.5 py-1.5 rounded-full text-[11px] font-medium flex items-center gap-1 transition-all shrink-0 cursor-pointer border tabular-nums ${
                              isSelected
                                ? "bg-[#E8C78A] text-zinc-950 border-[#E8C78A] font-semibold"
                                : "bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:text-white hover:border-white/[0.16]"
                            }`}
                          >
                            <Star className={`w-3 h-3 ${isSelected ? "fill-zinc-950 text-zinc-950" : "fill-[#E8C78A] text-[#E8C78A]"}`} />
                            <span>{stars}★</span>
                            <span className="text-[10px] opacity-75">({count})</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Live Business Public Audit Pill, Notice Bar, Filter Toggle & BusinessAuditDrawer */}
              <BusinessIntegrityHeader
                businessId={place.id}
                businessName={displayedPlaceName}
                totalLocalReviews={rawPlaceVideos.length}
                excludedLocalCount={excludedPlaceVideosCount}
                flaggedSoftLocalCount={flaggedSoftPlaceVideosCount}
                filterMode={integrityFilterMode}
                onFilterModeChange={setIntegrityFilterMode}
                onInspectFlaggedReview={() => {
                  const firstFlagged = rawPlaceVideos.find(
                    (v) => (v.integrityStatus || v.integrity_status || "standard") !== "standard"
                  );
                  if (firstFlagged?.id) openIntegrityProofDrawer(firstFlagged.id);
                }}
                onSelectBusiness={(bizId) => {
                  if (bizId && onOpenPlace) onOpenPlace(bizId);
                }}
                onSelectReviewer={(uid, handle) => {
                  if (onOpenCreator) {
                    onOpenCreator({
                      id: uid,
                      userId: uid,
                      name: handle,
                      handle,
                      avatar: "",
                    });
                  }
                }}
              />

              {/* Adaptive Photo Reviews Grid (Bold 2-col for 1–4 reviews, 3-col gallery for 5+) */}
              {rawPlaceVideos.length === 0 ? (
                <div className="flex flex-col items-center gap-4 py-12 px-6 bg-white/[0.02] rounded-2xl border border-dashed border-white/[0.1] text-center">
                  <div className="w-12 h-12 rounded-full bg-white/[0.05] border border-white/[0.08] flex items-center justify-center">
                    <Camera className="w-5 h-5 text-zinc-400" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-semibold text-white">
                      {t("place.noReviewsYetFor", `No photo reviews yet for ${displayedPlaceName}`)}
                    </h3>
                    <p className="text-xs text-zinc-400 max-w-[260px] mx-auto leading-relaxed">
                      {t("place.beTheFirstForBusiness", `Snap the first live camera photo review of ${displayedPlaceName}.`)}
                    </p>
                  </div>
                </div>
              ) : placeVideos.length === 0 ? (
                <div className="flex flex-col items-center gap-3.5 py-10 px-6 bg-white/[0.025] rounded-2xl border border-white/[0.08] text-center">
                  <div className="w-11 h-11 rounded-full bg-white/[0.05] border border-white/[0.08] flex items-center justify-center">
                    <Star className="w-5 h-5 text-zinc-500" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-semibold text-white">
                      No {starFilter}★ reviews found
                    </h4>
                    <p className="text-[11px] text-zinc-400">
                      Try another star rating or view all customer photos.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      setStarFilter("all");
                    }}
                    className="px-4 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white text-xs font-medium border border-white/[0.1] transition-colors cursor-pointer"
                  >
                    Show all ({rawPlaceVideos.length}) reviews
                  </button>
                </div>
              ) : (
                <div className={`grid gap-2.5 ${placeVideos.length <= 4 ? "grid-cols-2" : "grid-cols-3 gap-2"}`}>
                  {placeVideos.map((v) => {
                    const isCompact3Col = placeVideos.length > 4;
                    const wholeStars = getRoundedRating(v.rating || 5);
                    const recency = formatCompactRecency(v.recordedAt, v.createdAtMs);
                    const reviewerLabel = v.author?.name || v.authorName || "Customer";

                    return (
                      <div
                        key={v.id}
                        onClick={() => {
                          onSelectVideo(v.id);
                        }}
                        className="relative aspect-[3/4] rounded-[20px] overflow-hidden bg-[#0a0a0d] cursor-pointer group transition-all transform active:scale-95 shadow-lg border border-white/[0.09] hover:border-white/[0.24]"
                      >
                        <CopoVideoThumbnail
                          video={v}
                          alt={`${displayedPlaceName} photo review by ${reviewerLabel}`}
                          className="w-full h-full object-cover group-hover:scale-[1.035] transition-transform duration-500 ease-out pointer-events-none"
                        />

                        {/* Smooth Editorial Scrim */}
                        <div className="absolute inset-x-0 bottom-0 h-[56%] bg-[linear-gradient(to_top,rgba(0,0,0,0.94)_0%,rgba(0,0,0,0.72)_46%,rgba(0,0,0,0.22)_78%,transparent_100%)] pointer-events-none" />

                        {/* Top Row: Conditional Pattern Notice Pill Left + Clean Frosted Recency Badge Right */}
                        <div className="absolute top-2 inset-x-2 flex items-center justify-between gap-1 z-10 pointer-events-none">
                          <div className="pointer-events-auto">
                            <IntegrityBadgePill
                              status={v.integrityStatus || v.integrity_status}
                              compact
                              onClick={() => openIntegrityProofDrawer(v.id)}
                            />
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-black/52 backdrop-blur-md border border-white/[0.13] text-[10px] font-medium text-white/90 leading-none tabular-nums ml-auto">
                            {recency}
                          </span>
                        </div>

                        {/* Bottom Unmistakable Customer Review Attribution */}
                        <div className="absolute bottom-2.5 inset-x-2.5 flex flex-col justify-end gap-1 pointer-events-none z-10">
                          {isCompact3Col ? (
                            <div className="flex items-center gap-1" aria-label={`Rated ${wholeStars} out of 5 stars`}>
                              <Star className="w-3 h-3 fill-[#F5B942] text-[#F5B942] shrink-0" />
                              <span className="text-[11px] font-semibold text-white leading-none tabular-nums">
                                {wholeStars}/5
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5" aria-label={`Rated ${wholeStars} out of 5 stars`}>
                              <div className="flex items-center gap-0.5">
                                {[1, 2, 3, 4, 5].map((starIdx) => (
                                  <Star
                                    key={starIdx}
                                    className={`w-3 h-3 ${
                                      starIdx <= wholeStars
                                        ? "fill-[#F5B942] text-[#F5B942]"
                                        : "fill-white/15 text-white/25"
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="text-[11px] font-semibold text-white/95 leading-none tabular-nums">
                                {wholeStars}/5
                              </span>
                            </div>
                          )}

                          <span className="text-[10.5px] sm:text-[11px] text-white/85 font-medium drop-shadow-sm truncate leading-tight">
                            {isCompact3Col ? reviewerLabel : `${t("feed.reviewBy", "Review by")} ${reviewerLabel}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: ABOUT — Unified Apple Maps / Google Business Details Sheet */}
          {activeTab === "about" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* 1. Clean Editorial Brand Summary (Scraped Website Metadata) */}
              {(() => {
                const desc = getEffectivePlaceDescription(place);
                return desc ? (
                  <p className="text-[13.5px] text-zinc-300 leading-relaxed px-1 font-normal">
                    {desc}
                  </p>
                ) : null;
              })()}

              {/* 2. Single Unified Hairline-Divided Details Card (Zero Stacked Box Clutter) */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                {/* Category (only display when verified, never fake fallback) */}
                {(() => {
                  const aboutCatInfo = classifyBusinessCategory({
                    rawCategory: place.category,
                    name: displayedPlaceName,
                    domain: displayWebsiteClean || place.brandDomain || place.website || place.id,
                    description: place.description
                  });
                  const aboutCat = aboutCatInfo.isFallback ? "" : aboutCatInfo.specificCategory;
                  return aboutCat ? (
                    <div className="px-4 py-3 flex items-center gap-3">
                      <Tag className="w-4 h-4 text-zinc-400 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <span className="text-[11px] font-medium text-zinc-500 block leading-none mb-1">
                          {t("place.category", "Category")}
                        </span>
                        <span className="text-[13px] font-medium text-zinc-100 block truncate">
                          {aboutCat}
                        </span>
                      </div>
                    </div>
                  ) : null;
                })()}

                {/* Website */}
                {hasGenuineWebsite && (
                  <a
                    href={toSafeHttpUrl(effectiveWebsite)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-3 flex items-center gap-3 hover:bg-white/[0.04] transition-colors group"
                  >
                    <Globe className="w-4 h-4 text-zinc-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-medium text-zinc-500 block leading-none mb-1">
                        {t("place.website", "Website")}
                      </span>
                      <span className="text-[13px] font-medium text-white truncate block group-hover:underline">
                        {displayWebsiteClean}
                      </span>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-200 shrink-0 transition-colors" />
                  </a>
                )}

                {/* Phone (Only When Verified/Present) */}
                {hasGenuinePhone && (
                  <a
                    href={`tel:${effectivePhone}`}
                    className="px-4 py-3 flex items-center gap-3 hover:bg-white/[0.04] transition-colors group"
                  >
                    <Phone className="w-4 h-4 text-zinc-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-medium text-zinc-500 block leading-none mb-1">
                        {t("place.call", "Phone")}
                      </span>
                      <span className="text-[13px] font-medium text-white truncate block tabular-nums">
                        {formatPhoneNumber(effectivePhone)}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 shrink-0" />
                  </a>
                )}

                {/* Business Contact Email (Only Public Business Emails, Never Personal) */}
                {effectiveEmail && (
                  <a
                    href={`mailto:${effectiveEmail}`}
                    className="px-4 py-3 flex items-center gap-3 hover:bg-white/[0.04] transition-colors group"
                  >
                    <Mail className="w-4 h-4 text-zinc-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-medium text-zinc-500 block leading-none mb-1">
                        {t("place.email", "Email")}
                      </span>
                      <span className="text-[13px] font-medium text-white truncate block">
                        {effectiveEmail}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 shrink-0" />
                  </a>
                )}

                {/* Opening Hours (Only When Genuine Physical Hours Exist — Never Fake "Open Now" / "Closed") */}
                {hasGenuineHours && (
                  <div className="px-4 py-3 flex items-center gap-3">
                    <Clock className="w-4 h-4 text-zinc-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-medium text-zinc-500 block leading-none mb-1">
                        {t("place.hours", "Hours")}
                      </span>
                      <span className="text-[13px] font-medium text-zinc-100 block">
                        {effectiveHours}
                      </span>
                    </div>
                  </div>
                )}

                {/* Physical Address Row (Only When Verified Physical Location Exists) */}
                {hasPhysicalLocation && !isOnlineOnlyPlatform && rawResolvedAddress && !isPlaceholderAddress && (
                  <div className="px-4 py-3 flex items-center gap-3">
                    <MapPin className="w-4 h-4 text-zinc-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-medium text-zinc-500 block leading-none mb-1">
                        {t("place.locationExperience", "Address")}
                      </span>
                      <span className="text-[13px] font-medium text-zinc-100 block leading-snug">
                        {rawResolvedAddress}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenDirections}
                      className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.1] text-white font-medium text-[11px] transition-colors shrink-0 cursor-pointer"
                    >
                      {t("place.getDirections", "Directions")}
                    </button>
                  </div>
                )}
              </div>

              {/* 3. Embedded Map Preview — STRICTLY Only Shown for Verified Physical Locations (Never Online-Only Brands) */}
              {hasPhysicalLocation && !isOnlineOnlyPlatform && (
                <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] overflow-hidden">
                  <div className="h-36 w-full relative">
                    <iframe
                      width="100%"
                      height="100%"
                      frameBorder="0"
                      style={{ border: 0, pointerEvents: "none" }}
                      referrerPolicy="no-referrer-when-downgrade"
                      src={getGoogleMapsEmbedUrl(effectivePlaceForMaps, displayedPlaceName)}
                      title="Google Maps Location Preview"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050506]/80 via-transparent to-transparent pointer-events-none" />
                    <button
                      type="button"
                      onClick={handleOpenDirections}
                      className="absolute bottom-2.5 right-2.5 px-3 py-1.5 rounded-full bg-black/75 hover:bg-black/90 backdrop-blur-md border border-white/15 text-white font-medium text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>{t("place.getDirections", "Directions")}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* 4. Multi-Branch Directory (Only When Multiple Physical Locations Exist) */}
              {availableLocations.length > 1 && (
                <div className="space-y-2">
                  <h4 className="text-[11px] font-semibold text-zinc-500 px-1">
                    {t("place.globalNetwork", "Locations")} ({availableLocations.length})
                  </h4>
                  <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                    {availableLocations.map((loc: any, idx: number) => {
                      const isSelected = selectedLocationIndex === idx;
                      const branchLabel = loc.name || (loc.city ? `${loc.city} Branch` : `Branch ${idx + 1}`);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setSelectedLocationIndex(idx);
                            triggerHaptic();
                          }}
                          className={`w-full px-4 py-3 text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                            isSelected ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-white block truncate">{branchLabel}</span>
                            <span className="text-[11px] text-zinc-400 block truncate">{loc.address || loc.city}</span>
                          </div>
                          <MapPin className={`w-4 h-4 shrink-0 ${isSelected ? "text-white" : "text-zinc-500"}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 5. Google Maps–Style Quiet Ownership & Report Utility List (Keeps Add Review as Sole Pure-White Hero CTA) */}
              <div className="rounded-2xl bg-white/[0.025] border border-white/[0.07] divide-y divide-white/[0.06] overflow-hidden">
                {(!isClaimed || isUserOwner) ? (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("medium");
                      handleClaimOrEditClick();
                    }}
                    className="w-full px-4 py-3.5 flex items-center gap-3 hover:bg-white/[0.04] transition-colors text-left cursor-pointer group"
                  >
                    {isClaimed ? (
                      <ShieldCheck className="w-4 h-4 text-[#E8C78A] shrink-0" />
                    ) : (
                      <Building2 className="w-4 h-4 text-zinc-400 group-hover:text-white shrink-0 transition-colors" />
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="text-[13px] font-medium text-white block">
                        {isClaimed
                          ? t("place.manageBusinessProfile", "Manage Business Profile")
                          : t("place.ownThisBusiness", "Own this business?")}
                      </span>
                      <span className="text-[11px] text-zinc-500 block truncate">
                        {isClaimed
                          ? t("place.businessClaimedShort", "Business Claimed · Open business portal")
                          : t("place.claimBusinessShort", "Claim to verify details & reply to photo reviews")}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white shrink-0 transition-colors" />
                  </button>
                ) : (
                  <div className="px-4 py-3.5 flex items-center gap-3">
                    <ShieldCheck className="w-4 h-4 text-[#E8C78A] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="text-[13px] font-medium text-zinc-200 block">
                        {t("place.claimedStatus", "Business Claimed")}
                      </span>
                      <span className="text-[11px] text-zinc-500 block">
                        {t("place.businessClaimedAnonymous", "Verified & managed through Yoouz Business")}
                      </span>
                    </div>
                  </div>
                )}

                {onOpenReport && (
                  <button
                    id="btn-report-business-about"
                    type="button"
                    onClick={() => {
                      triggerHaptic("medium");
                      onOpenReport({
                        type: "place",
                        placeName: displayedPlaceName,
                        placeId: place.id
                      });
                    }}
                    className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/[0.04] transition-colors text-left cursor-pointer group"
                  >
                    <Flag className="w-4 h-4 text-zinc-500 group-hover:text-zinc-300 shrink-0 transition-colors" />
                    <span className="text-[12.5px] font-medium text-zinc-400 group-hover:text-zinc-200 flex-1 transition-colors">
                      {t("place.reportInaccurate", "Report inaccurate info")}
                    </span>
                    <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-400 shrink-0 transition-colors" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

      {/* EDIT / CLAIM BUSINESS MODAL */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs text-white">
          <div className="w-full max-w-md bg-zinc-900 rounded-3xl p-6 shadow-2xl border border-zinc-800 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh] text-white">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 shrink-0">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {isClaimed ? t("place.editBusinessDetails", "Edit Business Details") : t("place.suggestEdits", "Suggest Edits")}
                </h3>
                <p className="text-xs text-zinc-200 truncate max-w-[280px]">{displayedPlaceName}</p>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center text-zinc-200 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>



            <div className="overflow-y-auto py-2 flex-1 pr-1 -mr-1">
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    // Just Suggest Edits immediately, set claimAsOwner to false
                    setClaimAsOwner(false);
                    handleSaveBusinessInfo(e);
                  }} 
                  className="space-y-4 text-xs"
                >
                  {/* Business Logo Uploader (Matching User Edit Profile) */}
                  <div className="flex flex-col items-center gap-2 pt-1">
                    <div 
                      className="relative group cursor-pointer" 
                      onClick={() => logoInputRef.current?.click()}
                    >
                      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[24px] sm:rounded-[28px] border-[4px] border-zinc-950 md:border-zinc-800 bg-zinc-900 shadow-2xl flex items-center justify-center relative p-2 ring-1 ring-white/15 overflow-hidden group">
                        {(() => {
                          const activeLogo = editLogoUrl || place.logoUrl || primaryLogoUrl || getPlaceLogoUrl(place) || null;
                          return activeLogo ? (
                            <img
                              src={getProxiedImageUrl(activeLogo)}
                              alt="Business logo preview"
                              className="w-full h-full object-contain rounded-[16px] sm:rounded-[18px] group-hover:scale-105 transition-transform duration-200"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-full h-full rounded-[16px] sm:rounded-[18px] flex items-center justify-center shadow-inner select-none bg-gradient-to-br from-zinc-800 to-zinc-900">
                              <span className="font-black text-3xl sm:text-4xl text-white drop-shadow-md font-sans">
                                {(displayedPlaceName || "B").charAt(0).toUpperCase()}
                              </span>
                            </div>
                          );
                        })()}
                        <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white rounded-[24px] sm:rounded-[28px]">
                          <Camera className="w-6 h-6" />
                        </div>
                      </div>
                      <button 
                        type="button" 
                        onClick={(e) => {
                          e.stopPropagation();
                          logoInputRef.current?.click();
                        }}
                        className="absolute -bottom-1 -right-1 p-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-full shadow-lg transition-colors cursor-pointer border border-zinc-700 z-10"
                      >
                        <Camera className="w-3.5 h-3.5" />
                      </button>
                      <input 
                        type="file" 
                        ref={logoInputRef} 
                        className="hidden" 
                        accept="image/*" 
                        onChange={handleLogoUpload} 
                      />
                    </div>
                    <div className="text-center">
                      <span className="text-xs font-bold text-zinc-200 block">{t("place.logo", "Business Logo")}</span>
                      <p className="text-[10px] text-zinc-400 mt-0.5">{isUploadingLogo ? t("common.uploading", "Uploading...") : t("profile.uploadCustomPhoto", "Click to upload a custom JPG or PNG")}</p>
                    </div>
                  </div>

                  {/* Cover Banner Uploader (Matching User Edit Profile) */}
                  <div className="flex flex-col items-center gap-2">
                    <div 
                      className="relative group cursor-pointer w-full" 
                      onClick={() => bannerInputRef.current?.click()}
                    >
                      <div className="w-full h-32 rounded-2xl overflow-hidden border-2 border-zinc-700 shadow-md relative bg-zinc-950 flex items-center justify-center">
                        {(() => {
                          const activeBannerSrc = editBannerUrl || place.bannerUrl || activeBannerUrl || null;
                          return activeBannerSrc ? (
                            <img 
                              src={getProxiedImageUrl(activeBannerSrc)} 
                              alt="Cover banner preview" 
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" 
                              referrerPolicy="no-referrer" 
                            />
                          ) : (
                            <div className="w-full h-full bg-zinc-900 flex items-center justify-center">
                              <span className="text-xs text-zinc-500 font-medium">{t("place.noBanner", "No banner uploaded")}</span>
                            </div>
                          );
                        })()}
                        <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                          <Camera className="w-6 h-6" />
                        </div>
                      </div>
                      <button 
                        type="button" 
                        onClick={(e) => {
                          e.stopPropagation();
                          bannerInputRef.current?.click();
                        }}
                        className="absolute bottom-2 right-2 p-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-full shadow-lg transition-colors cursor-pointer border border-zinc-700"
                      >
                        <Camera className="w-3.5 h-3.5" />
                      </button>
                      <input 
                        type="file" 
                        ref={bannerInputRef} 
                        className="hidden" 
                        accept="image/*" 
                        onChange={handleBannerUpload} 
                      />
                    </div>
                    <div className="text-center">
                      <span className="text-xs font-bold text-zinc-200 block">{t("place.banner", "Cover Banner")}</span>
                      <p className="text-[10px] text-zinc-400 mt-0.5">{isUploadingBanner ? t("common.uploading", "Uploading...") : t("profile.uploadCustomBanner", "Click to upload a custom JPG or PNG")}</p>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-bold text-zinc-200">{t("place.address", "Address")}</label>
                      {editAddress && (
                        <button
                          type="button"
                          onClick={() => setEditAddress("")}
                          className="text-[10px] text-zinc-200 hover:text-white hover:underline font-semibold cursor-pointer"
                        >
                          {t("common.clear", "Clear")}
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      placeholder="e.g. 100 Main St, Suite 200"
                      className="w-full px-3 py-2.5 border border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-500 bg-zinc-950 text-white placeholder:text-zinc-400 transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-zinc-200 block mb-1">{t("place.phoneNumber", "Phone Number")}</label>
                      <input
                        type="text"
                        inputMode="tel"
                        name="biz_drawer_phone_no_autofill"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        data-lpignore="true"
                        data-form-type="other"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="e.g. +1 (415) 555-0100"
                        className="w-full px-3 py-2.5 border border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-500 bg-zinc-950 text-white placeholder:text-zinc-400 transition-all"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-zinc-200 block mb-1">{t("place.website", "Website")}</label>
                      <input
                        type="url"
                        value={editWebsite}
                        onChange={(e) => setEditWebsite(e.target.value)}
                        placeholder="https://example.com"
                        className="w-full px-3 py-2.5 border border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-500 bg-zinc-950 text-white placeholder:text-zinc-400 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-zinc-200 block mb-1">{t("place.emailAddressOptional", "Email Address (Optional)")}</label>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      placeholder="e.g. contact@business.com"
                      className="w-full px-3 py-2.5 border border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-500 bg-zinc-950 text-white placeholder:text-zinc-400 transition-all"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-bold text-zinc-200">{t("place.openingHours", "Opening Hours")}</label>
                      <button
                        type="button"
                        onClick={() => setShowHoursHelper(!showHoursHelper)}
                        className="text-[10px] text-zinc-200 hover:text-white hover:underline font-bold flex items-center gap-1 cursor-pointer"
                      >
                        🕒 {showHoursHelper ? t("place.hidePickerHelper", "Hide Picker Helper") : t("place.openPickerHelper", "Open Picker Helper")}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={editHours}
                      onChange={(e) => setEditHours(e.target.value)}
                      placeholder="e.g. Mon-Fri: 9:00 AM - 6:00 PM"
                      className="w-full px-3 py-2.5 border border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-500 bg-zinc-950 text-white placeholder:text-zinc-400 transition-all"
                    />
                    
                    {/* Visual helper is now collapsible */}
                    {showHoursHelper && (
                      <div className="mt-2 p-2.5 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-2 animate-in slide-in-from-top-1 duration-150">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] text-zinc-200 font-medium">{t("place.quickPresets", "Quick Presets:")}</span>
                          <button
                            type="button"
                            onClick={() => setEditHours("Available 24/7")}
                            className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-[10px] text-zinc-200 font-bold border border-zinc-700 rounded-lg transition-colors cursor-pointer"
                          >
                            {t("place.available247", "Available 24/7")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditHours("Mon-Fri: 9:00 AM - 6:00 PM")}
                            className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-[10px] text-zinc-200 font-bold border border-zinc-700 rounded-lg transition-colors cursor-pointer"
                          >
                            {t("place.monFriHours", "Mon-Fri 9AM-6PM")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditHours("Mon-Sat: 10:00 AM - 8:00 PM")}
                            className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-[10px] text-zinc-200 font-bold border border-zinc-700 rounded-lg transition-colors cursor-pointer"
                          >
                            {t("place.monSatHours", "Mon-Sat 10AM-8PM")}
                          </button>
                        </div>
                        
                        <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-zinc-800">
                          <div>
                            <span className="text-[9px] text-zinc-200 block mb-0.5 font-bold">{t("place.days", "Days")}</span>
                            <select
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val) setEditHours(`${val}: 9:00 AM - 6:00 PM`);
                              }}
                              className="w-full p-1 bg-zinc-900 border border-zinc-700 rounded-lg text-[10px] text-white focus:outline-none cursor-pointer"
                            >
                              <option value="">{t("place.select", "Select...")}</option>
                              <option value="Mon-Fri">Mon-Fri</option>
                              <option value="Mon-Sat">Mon-Sat</option>
                              <option value="Mon-Sun">Mon-Sun</option>
                              <option value="Daily">Daily</option>
                            </select>
                          </div>
                          <div>
                            <span className="text-[9px] text-zinc-200 block mb-0.5 font-bold">{t("place.openFrom", "Open From")}</span>
                            <select
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditHours((prev) => {
                                  const parts = prev.split(":");
                                  const days = parts[0]?.trim() || "Mon-Fri";
                                  const rest = parts.slice(1).join(":").trim();
                                  const close = rest.split("-")[1]?.trim() || "6:00 PM";
                                  return `${days}: ${val} - ${close}`;
                                });
                              }}
                              className="w-full p-1 bg-zinc-900 border border-zinc-700 rounded-lg text-[10px] text-white focus:outline-none cursor-pointer"
                            >
                              <option value="9:00 AM">9:00 AM</option>
                              <option value="8:00 AM">8:00 AM</option>
                              <option value="10:00 AM">10:00 AM</option>
                              <option value="11:00 AM">11:00 AM</option>
                              <option value="12:00 PM">12:00 PM</option>
                            </select>
                          </div>
                          <div>
                            <span className="text-[9px] text-zinc-200 block mb-0.5 font-bold">{t("place.closeAt", "Close At")}</span>
                            <select
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditHours((prev) => {
                                  const parts = prev.split(":");
                                  const days = parts[0]?.trim() || "Mon-Fri";
                                  const rest = parts.slice(1).join(":").trim();
                                  const open = rest.split("-")[0]?.trim() || "9:00 AM";
                                  return `${days}: ${open} - ${val}`;
                                });
                              }}
                              className="w-full p-1 bg-zinc-900 border border-zinc-700 rounded-lg text-[10px] text-white focus:outline-none cursor-pointer"
                            >
                              <option value="6:00 PM">6:00 PM</option>
                              <option value="5:00 PM">5:00 PM</option>
                              <option value="7:00 PM">7:00 PM</option>
                              <option value="8:00 PM">8:00 PM</option>
                              <option value="9:00 PM">9:00 PM</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-bold text-zinc-200">{t("place.description", "Description")}</label>
                      {editDescription && (
                        <button
                          type="button"
                          onClick={() => setEditDescription("")}
                          className="text-[10px] text-zinc-200 hover:text-white hover:underline font-semibold cursor-pointer"
                        >
                          {t("common.clear", "Clear")}
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={3}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Brief description of the business..."
                      className="w-full px-3 py-2.5 border border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-500 bg-zinc-950 text-white placeholder:text-zinc-400 transition-all"
                    />
                  </div>

                  {/* Step 1 Footer buttons */}
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-800 mt-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsEditModalOpen(false)}
                      className="px-3.5 py-2 rounded-xl text-zinc-200 font-bold hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      {t("common.cancel", "Cancel")}
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-xl bg-zinc-800 text-zinc-200 hover:bg-zinc-700 font-bold transition-colors cursor-pointer border border-zinc-700"
                      >
                        {t("place.saveEdits", "Save Edits")}
                      </button>
                    </div>
                  </div>
                </form>
            </div>
          </div>
        </div>
      )}
      </div>
    </aside>

      {/* Google-style Share Modal Popup */}
      <CopoShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        shareUrl={`${window.location.origin}/reviews/${getPlaceSlug(place)}`}
        title={displayedPlaceName}
        subtitle={place.address && place.address !== "Verified Location" ? place.address : (place.city ? `${place.city}${place.country ? ', ' + place.country : ''}` : t("place.businessLocation", "Business Location"))}
        logoUrl={primaryLogoUrl || place.logoUrl || undefined}
        domain={drawerDomain || extractCleanDomain(place.website || place.id) || undefined}
        website={place.website || undefined}
        bannerUrl={effectiveBanner || place.bannerUrl || place.ogImage || undefined}
        isBusinessProfile={true}
        rating={dynamicReviewCount > 0 ? dynamicAvgRating : 0.0}
        reviewsCount={dynamicReviewCount}
        reviewCount={dynamicReviewCount}
        placeId={place.id}
        onOpenReport={onOpenReport ? () => onOpenReport({ type: "place", placeName: displayedPlaceName, placeId: place.id }) : undefined}
      />

      {/* Instant Business QR Code & Standee Modal */}
      {isQrModalOpen && typeof document !== "undefined" && createPortal(
        (() => {
          const placeSlug = getPlaceSlug(place);
          const originUrl = typeof window !== "undefined" && window.location.origin ? window.location.origin : "https://www.yoouz.com";
          const qrDirectReviewUrl = `${originUrl}/reviews/${placeSlug}`;
          const displayQrUrl = `www.yoouz.com/reviews/${placeSlug}`;
          const avgRatingStr = dynamicAvgRating.toFixed(1);

          const handleDownloadPlaceQr = () => {
            const qrCanvas =
              (document.getElementById("yoouz-place-qr-code-mobile") as HTMLCanvasElement) ||
              (document.getElementById("yoouz-place-qr-code") as HTMLCanvasElement);
            if (qrCanvas) {
              const exportCanvas = document.createElement("canvas");
              exportCanvas.width = 1200;
              exportCanvas.height = 1500;
              const ctx = exportCanvas.getContext("2d");
              if (ctx) {
                const renderStandee = (logoImg?: HTMLImageElement | null) => {
                  ctx.fillStyle = "#09090b";
                  ctx.fillRect(0, 0, 1200, 1500);

                  ctx.strokeStyle = "#27272a";
                  ctx.lineWidth = 8;
                  ctx.strokeRect(40, 40, 1120, 1420);

                  ctx.fillStyle = "#52525b";
                  ctx.beginPath();
                  ctx.roundRect(500, 70, 200, 16, 8);
                  ctx.fill();

                  if (qrTableLabel) {
                    ctx.fillStyle = "#27272a";
                    ctx.beginPath();
                    ctx.roundRect(850, 110, 240, 50, 25);
                    ctx.fill();
                    ctx.fillStyle = "#f4f4f5";
                    ctx.font = "bold 22px system-ui, sans-serif";
                    ctx.textAlign = "center";
                    ctx.fillText(qrTableLabel.toUpperCase(), 970, 143);
                  }

                  // Draw Business Brand Logo Box at top center (y = 120)
                  ctx.fillStyle = "#ffffff";
                  ctx.beginPath();
                  ctx.roundRect(530, 120, 140, 140, 28);
                  ctx.fill();
                  ctx.strokeStyle = "#e4e4e7";
                  ctx.lineWidth = 4;
                  ctx.stroke();

                  if (logoImg) {
                    ctx.save();
                    ctx.beginPath();
                    ctx.roundRect(540, 130, 120, 120, 20);
                    ctx.clip();
                    ctx.drawImage(logoImg, 540, 130, 120, 120);
                    ctx.restore();
                  } else {
                    const brandInitial = (displayedPlaceName || "B").charAt(0).toUpperCase();
                    ctx.fillStyle = "#09090b";
                    ctx.font = "900 64px system-ui, sans-serif";
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText(brandInitial, 600, 192);
                    ctx.textBaseline = "alphabetic";
                  }

                  // Title / Venue Name
                  ctx.fillStyle = "#ffffff";
                  ctx.font = "900 60px system-ui, sans-serif";
                  ctx.textAlign = "center";
                  ctx.fillText(displayedPlaceName || "Business", 600, 330);

                  // URL subtitle
                  ctx.fillStyle = "#a1a1aa";
                  ctx.font = "bold 26px system-ui, sans-serif";
                  ctx.fillText(`yoouz.com/reviews/${placeSlug}`, 600, 380);

                  // Rating & Review count
                  ctx.fillStyle = "#fbbf24";
                  ctx.font = "900 30px system-ui, sans-serif";
                  ctx.fillText(`${avgRatingStr} ★ (${dynamicReviewCount} Photo Reviews)`, 600, 435);

                  // Callout Heading Badge
                  ctx.fillStyle = "#18181b";
                  ctx.beginPath();
                  ctx.roundRect(250, 485, 700, 70, 35);
                  ctx.fill();
                  ctx.strokeStyle = "#3f3f46";
                  ctx.lineWidth = 3;
                  ctx.stroke();

                  ctx.fillStyle = "#ffffff";
                  ctx.font = "900 28px system-ui, sans-serif";
                  ctx.fillText((qrCustomHeading || "SNAP A LIVE PHOTO REVIEW").toUpperCase(), 600, 530);

                  // QR Code background box
                  ctx.fillStyle = "#ffffff";
                  ctx.beginPath();
                  ctx.roundRect(260, 585, 680, 680, 36);
                  ctx.fill();
                  ctx.strokeStyle = "#e4e4e7";
                  ctx.lineWidth = 4;
                  ctx.stroke();

                  // Draw QR code onto export canvas
                  ctx.drawImage(qrCanvas, 320, 645, 560, 560);

                  // Center star overlay on QR
                  ctx.fillStyle = "#09090b";
                  ctx.beginPath();
                  ctx.arc(600, 925, 55, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.strokeStyle = "#ffffff";
                  ctx.lineWidth = 6;
                  ctx.stroke();

                  ctx.fillStyle = "#ffffff";
                  ctx.font = "900 48px system-ui, sans-serif";
                  ctx.textAlign = "center";
                  ctx.textBaseline = "middle";
                  ctx.fillText("★", 600, 927);

                  // Footer instructions
                  ctx.textBaseline = "alphabetic";
                  ctx.fillStyle = "#d4d4d8";
                  ctx.font = "bold 30px system-ui, sans-serif";
                  ctx.fillText("Scan with your phone camera app to review", 600, 1365);

                  ctx.fillStyle = "#71717a";
                  ctx.font = "bold 22px system-ui, sans-serif";
                  ctx.fillText("Powered by Yoouz Live Photo Reviews", 600, 1420);

                  const pngUrl = exportCanvas.toDataURL("image/png");
                  const downloadLink = document.createElement("a");
                  downloadLink.href = pngUrl;
                  downloadLink.download = `${(displayedPlaceName || "business").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-yoouz-table-standee.png`;
                  document.body.appendChild(downloadLink);
                  downloadLink.click();
                  document.body.removeChild(downloadLink);
                };

                const targetLogoUrl = primaryLogoUrl || place.logoUrl;
                if (targetLogoUrl) {
                  const logoImg = new Image();
                  logoImg.crossOrigin = "anonymous";
                  logoImg.onload = () => renderStandee(logoImg);
                  logoImg.onerror = () => renderStandee(null);
                  logoImg.src = targetLogoUrl;
                } else {
                  renderStandee(null);
                }
              }
            }
          };

          return (
            <div
              className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
              onClick={() => setIsQrModalOpen(false)}
            >
              <div
                className="w-full max-w-md my-auto flex flex-col items-center relative animate-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setIsQrModalOpen(false)}
                  className="absolute -top-11 right-0 w-9 h-9 rounded-full bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 hover:text-white border border-zinc-700/80 flex items-center justify-center transition-colors cursor-pointer shadow-lg z-20"
                  title={t("common.close", "Close")}
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Standee Card */}
                <div className="w-full bg-[#0c0c0f]/96 border border-white/[0.1] rounded-[28px] p-6 sm:p-7 shadow-[0_24px_80px_rgba(0,0,0,0.85)] relative overflow-hidden text-center text-white backdrop-blur-2xl">
                  {/* Top Acrylic Lip & Bevel */}
                  <div className="w-16 sm:w-20 h-1 bg-white/20 rounded-full mx-auto mb-4 sm:mb-5" />

                  {qrTableLabel && (
                    <div className="absolute top-4 right-4 sm:top-5 sm:right-5 px-2.5 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 text-[9px] font-semibold uppercase border border-white/[0.1] tracking-wider">
                      {qrTableLabel}
                    </div>
                  )}

                  {/* Venue Logo Avatar */}
                  <CopoBrandLogo
                    domain={drawerDomain || place.website || place.id}
                    name={displayedPlaceName}
                    website={effectiveWebsite}
                    logoUrl={primaryLogoUrl || place.logoUrl}
                    bannerUrl={effectiveBanner || place.bannerUrl || place.ogImage}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white p-0 flex items-center justify-center mx-auto mb-3 shadow-lg border border-zinc-200 overflow-hidden"
                    imageClassName="w-full h-full object-contain p-1 rounded-xl"
                    fallbackTextClassName="font-black text-lg text-zinc-950"
                  />

                  {/* Venue Title & Verified Badge */}
                  <div className="flex items-center justify-center gap-1.5 mb-0.5 px-2">
                    <h3 className="font-semibold text-white text-base sm:text-xl tracking-[-0.02em] truncate max-w-[260px] sm:max-w-[300px]">
                      {displayedPlaceName}
                    </h3>
                    <CheckCircle className="w-4 h-4 fill-white text-black shrink-0" />
                  </div>

                  {/* Business Place Handle / URL */}
                  <div className="text-[11px] font-medium text-zinc-400 tracking-tight flex items-center justify-center gap-1 mb-2">
                    <span>yoouz.com/reviews/{placeSlug}</span>
                  </div>

                  {/* Star Rating & Reviews Count */}
                  <div className="flex items-center justify-center gap-1.5 text-xs font-semibold mb-3">
                    <span className="text-[#E8C78A] font-semibold">{avgRatingStr}</span>
                    <CopoStarRating
                      rating={dynamicReviewCount > 0 ? (Number(avgRatingStr) || 0) : 0}
                      starClassName="w-3.5 h-3.5"
                      filledColorClass="text-[#E8C78A] fill-[#E8C78A]"
                      emptyColorClass="text-white/20 fill-white/10"
                    />
                    <span className="text-zinc-400 text-[11px] font-normal">
                      ({dynamicReviewCount} {dynamicReviewCount === 1 ? "Photo Review" : "Photo Reviews"})
                    </span>
                  </div>

                  {/* Callout Prompt with Edit Trigger */}
                  <div className="mb-4 sm:mb-5 px-2 flex items-center justify-center gap-1.5">
                    <span className="inline-block px-3.5 py-1.5 rounded-full bg-zinc-950 text-zinc-100 font-black text-[10.5px] sm:text-xs uppercase tracking-wider border border-white/[0.12] shadow-inner max-w-[85%] truncate">
                      {qrCustomHeading || "SNAP A LIVE PHOTO REVIEW"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowQrCustomize(!showQrCustomize)}
                      title="Customize Text"
                      className="p-1.5 rounded-full bg-zinc-800/80 hover:bg-zinc-700 active:scale-95 text-zinc-400 hover:text-white transition-all cursor-pointer shrink-0 border border-zinc-700/60"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Collapsible Text Customization */}
                  {showQrCustomize && (
                    <div className="mb-4 p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-2.5 text-left animate-in fade-in slide-in-from-top-1 shadow-inner">
                      <div>
                        <label className="block text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider mb-1">
                          Callout Heading
                        </label>
                        <input
                          type="text"
                          value={qrCustomHeading}
                          onChange={(e) => setQrCustomHeading(e.target.value)}
                          placeholder="e.g. SNAP A LIVE PHOTO REVIEW"
                          className="w-full bg-zinc-900 border border-white/[0.12] rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-hidden focus:ring-1 focus:ring-zinc-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider mb-1">
                          Table / Zone Label (Optional)
                        </label>
                        <input
                          type="text"
                          value={qrTableLabel}
                          onChange={(e) => setQrTableLabel(e.target.value)}
                          placeholder="e.g. Counter, Table #4"
                          className="w-full bg-zinc-900 border border-white/[0.12] rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-hidden focus:ring-1 focus:ring-zinc-600"
                        />
                      </div>
                    </div>
                  )}

                  {/* QR Code Canvas Card */}
                  <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-2xl inline-block border border-zinc-300 relative group my-1 max-w-full">
                    <div className="hidden sm:block">
                      <QRCodeCanvas
                        id="yoouz-place-qr-code"
                        value={qrDirectReviewUrl}
                        size={220}
                        level="H"
                        includeMargin={true}
                      />
                    </div>
                    <div className="sm:hidden flex items-center justify-center">
                      <QRCodeCanvas
                        id="yoouz-place-qr-code-mobile"
                        value={qrDirectReviewUrl}
                        size={190}
                        level="H"
                        includeMargin={true}
                      />
                    </div>

                    {/* Center Yoouz Star Overlay */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-zinc-950 border-2 border-white text-white flex items-center justify-center font-black text-sm shadow-xl">
                        ★
                      </div>
                    </div>
                  </div>

                  {/* Camera Guidance Prompt */}
                  <div className="flex items-center justify-center gap-1.5 text-xs text-zinc-400 mt-4 font-medium px-2">
                    <Camera className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span>Scan with phone camera to snap live photo review</span>
                  </div>

                  {/* Footnote: Direct URL + Copy Link */}
                  <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2 px-1">
                    <span className="text-[11px] font-mono text-zinc-400 truncate max-w-[200px] sm:max-w-[240px]">
                      {displayQrUrl}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          void copyTextToClipboard(qrDirectReviewUrl);
                          setQrLinkCopied(true);
                          setTimeout(() => setQrLinkCopied(false), 2500);
                        }}
                        className="p-1.5 px-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer text-xs font-semibold flex items-center gap-1 border border-zinc-700/60"
                        title="Copy Direct Link"
                      >
                        {qrLinkCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-[10px] text-emerald-400 font-bold">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span className="text-[10px]">Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Primary Action Button: Download Print-Ready Table Standee */}
                <div className="w-full mt-4">
                  <button
                    type="button"
                    onClick={handleDownloadPlaceQr}
                    className="w-full py-3.5 px-6 bg-white hover:bg-zinc-200 active:scale-[0.98] text-zinc-950 rounded-full text-sm font-semibold shadow-xl transition-all flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-zinc-950 shrink-0 stroke-[2.25]" />
                    <span>Download Print-Ready Table Standee</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })(),
        document.body
      )}

      {/* Printable A6 Standee Layout Modal */}
      {showQrPrintModal && typeof document !== "undefined" && createPortal(
        (() => {
          const placeSlug = getPlaceSlug(place);
          const originUrl = typeof window !== "undefined" && window.location.origin ? window.location.origin : "https://www.yoouz.com";
          const qrDirectReviewUrl = `${originUrl}/reviews/${placeSlug}`;
          const avgRatingStr = dynamicAvgRating.toFixed(1);

          return (
            <div
              className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
              onClick={() => setShowQrPrintModal(false)}
            >
              <div
                className="bg-[#0c0c0f]/96 backdrop-blur-2xl rounded-[28px] border border-white/[0.1] text-white max-w-lg w-full p-6 shadow-2xl relative space-y-5 print:p-0 print:border-none print:shadow-none"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setShowQrPrintModal(false)}
                  className="absolute top-4 right-4 p-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 transition-colors cursor-pointer print:hidden"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2 print:hidden">
                  <Printer className="w-5 h-5 text-white" />
                  <h3 className="font-bold text-white text-base">A6 Table Standee Print Layout</h3>
                </div>

                {/* Printable Area */}
                <div className="bg-[#050506] border border-white/[0.1] rounded-3xl p-8 text-center space-y-5 shadow-2xl relative overflow-hidden text-white print:bg-white print:text-black print:border-2 print:border-zinc-900 print:shadow-none print:p-6 print:rounded-2xl">
                  {qrTableLabel && (
                    <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-white/[0.08] text-zinc-200 text-[10px] font-semibold border border-white/[0.12] print:bg-zinc-100 print:text-black print:border-zinc-300">
                      {qrTableLabel}
                    </div>
                  )}

                  <CopoBrandLogo
                    domain={drawerDomain || place.website || place.id}
                    name={displayedPlaceName}
                    website={effectiveWebsite}
                    logoUrl={primaryLogoUrl || place.logoUrl}
                    bannerUrl={effectiveBanner || place.bannerUrl || place.ogImage}
                    className="w-14 h-14 rounded-2xl bg-white p-0 flex items-center justify-center mx-auto shadow-md border border-zinc-200 print:bg-white print:border-zinc-300 [print-color-adjust:exact] [-webkit-print-color-adjust:exact] overflow-hidden shrink-0"
                    imageClassName="w-full h-full object-contain p-1 rounded-xl"
                    fallbackTextClassName="font-black text-xl text-zinc-950"
                  />

                  <div>
                    <h2 className="font-black text-white text-xl tracking-tight text-center [overflow-wrap:anywhere] print:text-black flex items-center justify-center gap-1.5">
                      <span>{displayedPlaceName}</span>
                      <CheckCircle className="w-5 h-5 fill-white text-black shrink-0 print:fill-black print:text-white" />
                    </h2>
                    <div className="text-xs font-medium text-zinc-400 print:text-zinc-700 tracking-tight flex items-center justify-center gap-1 mt-0.5">
                      <span>yoouz.com/reviews/{placeSlug}</span>
                    </div>
                    <div className="text-[#E8C78A] font-bold text-xs flex items-center justify-center gap-1.5 mt-1 print:text-amber-600">
                      <span className="text-[#E8C78A] font-bold print:text-amber-600">{avgRatingStr}</span>
                      <CopoStarRating
                        rating={dynamicReviewCount > 0 ? (Number(avgRatingStr) || 0) : 0}
                        starClassName="w-3.5 h-3.5"
                        filledColorClass="text-[#E8C78A] fill-[#E8C78A] print:text-amber-500 print:fill-amber-500 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
                        emptyColorClass="text-zinc-600 fill-zinc-800 print:text-zinc-400 print:fill-zinc-200 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
                      />
                      <span className="text-zinc-300 font-medium print:text-zinc-700">
                        ({dynamicReviewCount} {dynamicReviewCount === 1 ? "Photo Review" : "Photo Reviews"} on Yoouz)
                      </span>
                    </div>
                  </div>

                  <div className="bg-white p-4 rounded-2xl shadow-xl inline-block border border-zinc-200 print:shadow-none print:border-zinc-300 relative">
                    <QRCodeCanvas
                      value={qrDirectReviewUrl}
                      size={180}
                      level="H"
                      includeMargin={true}
                    />
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-8 h-8 rounded-full bg-zinc-950 border-2 border-white text-white flex items-center justify-center font-black text-xs shadow-xl">
                        ★
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="inline-block px-4 py-1.5 rounded-full bg-white/10 text-white font-black text-xs uppercase tracking-wider border border-white/20 print:bg-zinc-100 print:text-black print:border-zinc-300">
                      {qrCustomHeading || "SNAP A LIVE PHOTO REVIEW"}
                    </span>
                    <p className="text-xs text-zinc-300 font-medium print:text-zinc-600">
                      Scan with your phone camera app to share your photo review!
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-3 print:hidden">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex-1 py-3 bg-white hover:bg-zinc-200 text-black rounded-xl text-xs font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    Print Now / Save as PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQrPrintModal(false)}
                    className="px-4 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          );
        })(),
        document.body
      )}



      {/* Unclaimed Business Chat Notice Modal */}
      {showUnclaimedChatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-zinc-900 rounded-3xl border border-zinc-800 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-zinc-800 border border-zinc-700 text-zinc-200 mx-auto flex items-center justify-center shadow-inner">
                <MessageSquareOff className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-200 text-[10px] font-bold uppercase tracking-wider border border-zinc-700">
                  <ShieldAlert className="w-3 h-3" />
                  <span>{t("place.unclaimedBusiness", "Unclaimed Business")}</span>
                </div>
                <h3 className="text-xl font-black text-white tracking-tight">
                  {t("place.directMessagingUnavailable", "Direct Messaging Unavailable")}
                </h3>
                <p className="text-xs text-zinc-200 leading-relaxed font-medium">
                  <span className="font-bold text-white">{displayedPlaceName}</span> {t("place.unclaimedChatNotice", "has not claimed their official page on Yoouz yet, so they cannot receive or reply to customer messages.")}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-left space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Building2 className="w-4 h-4" />
                  <span>{t("place.areYouOwner", "Are you the owner or manager?")}</span>
                </div>
                <p className="text-[11px] text-zinc-200 leading-relaxed font-medium">
                  {t("place.claimListingPrompt", "Claim this listing with your official business email to activate 1-on-1 customer messaging, reply to photo reviews, and showcase your profile.")}
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  onClick={() => {
                    setShowUnclaimedChatModal(false);
                    if (onClaimBusiness) {
                      onClaimBusiness(place);
                    }
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{t("place.claimVerifyBusiness", "Claim & Verify Business")}</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </button>

                <button
                  onClick={() => setShowUnclaimedChatModal(false)}
                  className="w-full py-2.5 px-4 rounded-xl text-zinc-200 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  {t("common.dismiss", "Dismiss")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}; // End of CopoPlaceDrawerComponent

/**
 * Enhanced Profile Drawer with Identity Lock.
 * Using a unique 'key' based on the place ID forces React to perform a Hard Reset
 * of the entire component (images, state, errors) whenever a new business is opened.
 * This guarantees zero memory leakage from previous businesses.
 */
export const CopoPlaceDrawer: React.FC<CopoPlaceDrawerProps> = (props) => {
  const resetKey = props.place?.id || "empty";
  return <CopoPlaceDrawerComponent key={resetKey} {...props} />;
};

