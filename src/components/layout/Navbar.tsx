"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Menu,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { useCart } from "@/src/context/CartContext";
import { announcementConfig } from "@/src/config/announcement";
import { formatPrice, type StoreCategory } from "@/src/config/store";
import type { NavPreviewProduct } from "@/app/api/products/nav-preview/route";
import {
  dispatchCatalogSelection,
  setPendingCatalogSelection,
  type CatalogNavigationPayload,
} from "@/src/lib/catalogNavigation";

type NavMenuKey = "new" | "men" | "women" | "sale";

interface SubCategoryItem {
  id: string;
  label: string;
  href: string;
  viewAllLabel: string;
  tagline: string;
  catalogPayload?: CatalogNavigationPayload;
  filter: (product: NavPreviewProduct) => boolean;
  preferSaleSort?: boolean;
}

interface FeaturedEditorialSpec {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  href: string;
  filter: (product: NavPreviewProduct) => boolean;
}

interface TopNavItem {
  id: NavMenuKey;
  label: string;
  href: string;
  isAccent?: boolean;
  shopAllLabel: string;
  shopAllHref: string;
  subCategories: readonly SubCategoryItem[];
  featuredSpecs: readonly [FeaturedEditorialSpec, FeaturedEditorialSpec];
}

const SLOT_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const HOVER_CLOSE_DELAY_MS = 120;

interface LiveSearchHit {
  id: string;
  name: string;
  slug: string;
  brand: string;
  categoryName: string;
  price: number;
  originalPrice: number | null;
  image: string | null;
}

const LOGO_DOMINO_SLICES = [
  {
    animClass: "animate-dreevv-domino-0",
    clipPath: "inset(-40% 83.64% -40% -5%)",
    transformOrigin: "14.04% 96%",
  },
  {
    animClass: "animate-dreevv-domino-1",
    clipPath: "inset(-40% 64.85% -40% 16.36%)",
    transformOrigin: "32.71% 96%",
  },
  {
    animClass: "animate-dreevv-domino-2",
    clipPath: "inset(-40% 48.49% -40% 35.15%)",
    transformOrigin: "49.07% 96%",
  },
  {
    animClass: "animate-dreevv-domino-3",
    clipPath: "inset(-40% 32.83% -40% 51.51%)",
    transformOrigin: "65.55% 96%",
  },
  {
    animClass: "animate-dreevv-domino-4",
    clipPath: "inset(-40% 15.78% -40% 67.17%)",
    transformOrigin: "75.87% 96%",
  },
  {
    animClass: "animate-dreevv-domino-5",
    clipPath: "inset(-40% -5% -40% 84.22%)",
    transformOrigin: "92.69% 96%",
  },
] as const;

const LOGO_DOMINO_SLICES_END = true;
void LOGO_DOMINO_SLICES_END;

function getDiscountSavings(product: NavPreviewProduct): number {
  if (!product.originalPrice || product.originalPrice <= product.price) {
    return 0;
  }
  return product.originalPrice - product.price;
}

function isNewArrivalProduct(product: NavPreviewProduct): boolean {
  return Boolean(product.badge?.toLowerCase().includes("new"));
}

function isSaleProduct(product: NavPreviewProduct): boolean {
  return Boolean(
    (product.originalPrice && product.originalPrice > product.price) ||
      product.discountLabel
  );
}

function queryLiveProducts(
  pool: readonly NavPreviewProduct[],
  predicate: (product: NavPreviewProduct) => boolean,
  count: number,
  preferSaleSort = false
): NavPreviewProduct[] {
  const inStockPool = pool.filter((p) => p.stock > 0);
  const sortPool = (list: NavPreviewProduct[]) => {
    if (!preferSaleSort) return list;
    return [...list].sort(
      (a, b) => getDiscountSavings(b) - getDiscountSavings(a)
    );
  };

  return sortPool(inStockPool.filter(predicate)).slice(0, count);
}

// Client-side 45s cache so hovering across NEW / MEN / WOMEN / SALE makes only 1 lightweight DB fetch
let cachedNavProducts: NavPreviewProduct[] | null = null;
let cachedNavFetchedAt = 0;
const NAV_CACHE_TTL_MS = 45_000;

const TOP_NAV_ITEMS: readonly TopNavItem[] = [
  {
    id: "new",
    label: "New",
    href: "/shop?collection=new",
    shopAllLabel: "Shop All New",
    shopAllHref: "/shop?collection=new",
    subCategories: [
      {
        id: "new-arrivals",
        label: "New Arrivals",
        href: "/shop?collection=new",
        viewAllLabel: "View all New Arrivals",
        tagline: "Freshly landed Drop 01 sneakers, garments & matchday kits.",
        filter: (p) => isNewArrivalProduct(p),
      },
      {
        id: "new-drop-01",
        label: "Drop 01",
        href: "/shop?collection=new&sort=newest",
        viewAllLabel: "View all Drop 01",
        tagline: "Signature Drop 01 silhouettes from the DREEVV studio vault.",
        filter: (p) => isNewArrivalProduct(p) || p.category === "Sneakers",
      },
      {
        id: "new-best-sellers",
        label: "Best Sellers",
        href: "/shop?sort=featured",
        viewAllLabel: "View all Best Sellers",
        tagline: "Most-requested studio staples cleared by 3-point QC.",
        filter: () => true,
      },
      {
        id: "new-unisex",
        label: "Unisex Essentials",
        href: "/shop?gender=unisex",
        viewAllLabel: "View all Unisex Essentials",
        tagline: "Heavyweight boxy fleece, drop-shoulder tees & everyday icons.",
        filter: (p) => p.gender === "unisex",
      },
      {
        id: "new-shop-fit",
        label: "Shop The Fit",
        href: "/#shop-the-fit",
        viewAllLabel: "Explore Shop The Fit",
        tagline: "Complete head-to-toe studio looks curated on one floor.",
        filter: (p) =>
          p.category === "Garments" || p.category === "Sneakers",
      },
    ],
    featuredSpecs: [
      {
        id: "feat-new-1",
        eyebrow: "DROP 01 · 2026",
        title: "Latest Studio Landings",
        subtitle: "Hand-inspected limited releases ready for immediate dispatch.",
        href: "/shop?collection=new",
        filter: (p) => isNewArrivalProduct(p),
      },
      {
        id: "feat-new-2",
        eyebrow: "UNISEX ROTATION",
        title: "480GSM Heavyweight Essentials",
        subtitle: "Engineered boxy drape built for modern daily rotation.",
        href: "/shop?gender=unisex",
        filter: (p) => p.gender === "unisex" && p.category === "Garments",
      },
    ],
  },
  {
    id: "men",
    label: "Men",
    href: "/shop?gender=men",
    shopAllLabel: "Shop All Men",
    shopAllHref: "/shop?gender=men",
    subCategories: [
      {
        id: "men-all",
        label: "All Men",
        href: "/shop?gender=men",
        viewAllLabel: "View all Men",
        tagline: "Complete men's & unisex rotation across apparel, kits & sneakers.",
        filter: (p) => p.gender === "men" || p.gender === "unisex",
      },
      {
        id: "men-garments",
        label: "Garments & Tees",
        href: "/shop?gender=men&category=garments",
        viewAllLabel: "View all Garments & Tees",
        tagline: "280GSM drop-shoulder tees & structured studio garments.",
        filter: (p) =>
          (p.gender === "men" || p.gender === "unisex") &&
          p.category === "Garments",
      },
      {
        id: "men-hoodies",
        label: "Hoodies & Layers",
        href: "/shop?gender=men&category=garments&sub=Hoodies",
        viewAllLabel: "View all Hoodies & Layers",
        tagline: "480GSM boxy hoodies & technical matte nylon outerwear.",
        filter: (p) =>
          (p.gender === "men" || p.gender === "unisex") &&
          p.category === "Garments" &&
          (p.subCategory === "Hoodies" || p.subCategory === "Jackets"),
      },
      {
        id: "men-jerseys",
        label: "Jerseys",
        href: "/shop?gender=men&category=jerseys",
        viewAllLabel: "View all Jerseys",
        tagline: "Player-issue club kits & archival terrace football jerseys.",
        filter: (p) =>
          (p.gender === "men" || p.gender === "unisex") &&
          p.category === "Jerseys",
      },
      {
        id: "men-caps-acc",
        label: "Caps & Accessories",
        href: "/shop?gender=men&category=caps",
        viewAllLabel: "View all Caps & Accessories",
        tagline: "Structured 6-panel caps, fitteds, webbing belts & crew socks.",
        filter: (p) =>
          (p.gender === "men" || p.gender === "unisex") &&
          (p.category === "Caps" || p.category === "Accessories"),
      },
      {
        id: "men-sneakers",
        label: "Men's Sneakers",
        href: "/shop?gender=men&category=sneakers",
        viewAllLabel: "View all Men's Sneakers",
        tagline: "Master-grade monochrome dunks, terrace suede & crisp leather.",
        filter: (p) =>
          (p.gender === "men" || p.gender === "unisex") &&
          p.category === "Sneakers",
      },
      {
        id: "men-unisex",
        label: "Unisex",
        href: "/shop?gender=unisex",
        viewAllLabel: "View all Unisex",
        tagline: "Core unisex streetwear staples built for any rotation.",
        filter: (p) => p.gender === "unisex",
      },
    ],
    featuredSpecs: [
      {
        id: "feat-men-1",
        eyebrow: "MEN'S ROTATION",
        title: "Technical Outerwear & Kits",
        subtitle: "Matte nylon silhouettes & player-issue European club jerseys.",
        href: "/shop?gender=men&category=jerseys",
        filter: (p) =>
          (p.gender === "men" || p.gender === "unisex") &&
          p.category === "Jerseys",
      },
      {
        id: "feat-men-2",
        eyebrow: "FOOTWEAR VAULT",
        title: "Men's Master-Grade Sneakers",
        subtitle: "3-point QC inspected court icons & gum-sole terrace classics.",
        href: "/shop?gender=men&category=sneakers",
        filter: (p) =>
          (p.gender === "men" || p.gender === "unisex") &&
          p.category === "Sneakers",
      },
    ],
  },
  {
    id: "women",
    label: "Women",
    href: "/shop?gender=women",
    shopAllLabel: "Shop All Women",
    shopAllHref: "/shop?gender=women",
    subCategories: [
      {
        id: "women-all",
        label: "All Women",
        href: "/shop?gender=women",
        viewAllLabel: "View all Women",
        tagline: "Curated women's & unisex streetwear, sculpted runners & bags.",
        filter: (p) => p.gender === "women" || p.gender === "unisex",
      },
      {
        id: "women-tops",
        label: "Tops & Tees",
        href: "/shop?gender=women&category=garments",
        viewAllLabel: "View all Tops & Tees",
        tagline: "Drop-shoulder heavyweight tees & terrace club jerseys.",
        filter: (p) =>
          (p.gender === "women" || p.gender === "unisex") &&
          (p.category === "Garments" || p.category === "Jerseys"),
      },
      {
        id: "women-hoodies",
        label: "Hoodies & Layers",
        href: "/shop?gender=women&category=garments&sub=Hoodies",
        viewAllLabel: "View all Hoodies & Layers",
        tagline: "480GSM boxy fleece built for effortless oversized layering.",
        filter: (p) =>
          (p.gender === "women" || p.gender === "unisex") &&
          p.category === "Garments" &&
          p.subCategory === "Hoodies",
      },
      {
        id: "women-bottoms",
        label: "Bottoms",
        href: "/shop?gender=women&category=garments&sub=Track%20Pants",
        viewAllLabel: "View all Bottoms",
        tagline: "Wide-leg architectural track pants & relaxed studio drape.",
        filter: (p) =>
          (p.gender === "women" || p.gender === "unisex") &&
          p.subCategory === "Track Pants",
      },
      {
        id: "women-bags",
        label: "Bags & Accessories",
        href: "/shop?gender=women&category=accessories",
        viewAllLabel: "View all Bags & Accessories",
        tagline: "Cordura crossbody bags, ribbed beanies & everyday hardware.",
        filter: (p) =>
          (p.gender === "women" || p.gender === "unisex") &&
          (p.category === "Accessories" || p.category === "Caps"),
      },
      {
        id: "women-sneakers",
        label: "Women's Sneakers",
        href: "/shop?gender=women&category=sneakers",
        viewAllLabel: "View all Women's Sneakers",
        tagline: "Sculpted 9060 runners, Grey Fog dunks & suede classics.",
        filter: (p) =>
          (p.gender === "women" || p.gender === "unisex") &&
          p.category === "Sneakers",
      },
      {
        id: "women-unisex",
        label: "Unisex",
        href: "/shop?gender=unisex",
        viewAllLabel: "View all Unisex",
        tagline: "Core unisex streetwear staples built for any rotation.",
        filter: (p) => p.gender === "unisex",
      },
    ],
    featuredSpecs: [
      {
        id: "feat-women-1",
        eyebrow: "SCULPTED RUNNERS",
        title: "Women's Footwear Edit",
        subtitle: "Layered tonal mesh & suede silhouettes for daily comfort.",
        href: "/shop?gender=women&category=sneakers",
        filter: (p) =>
          (p.gender === "women" || p.gender === "unisex") &&
          p.category === "Sneakers",
      },
      {
        id: "feat-women-2",
        eyebrow: "STUDIO DRAPE",
        title: "Wide-Leg & Carry Hardware",
        subtitle: "Architectural track pants paired with Cordura crossbody bags.",
        href: "/shop?gender=women&category=accessories",
        filter: (p) =>
          p.gender === "women" &&
          (p.category === "Accessories" || p.category === "Garments"),
      },
    ],
  },
  {
    id: "sale",
    label: "Sale",
    href: "/shop?sale=true",
    isAccent: true,
    shopAllLabel: "Shop All Sale",
    shopAllHref: "/shop?sale=true",
    subCategories: [
      {
        id: "sale-all",
        label: "All Sale",
        href: "/shop?sale=true",
        viewAllLabel: "View all Sale",
        tagline: "Up to 33% off archive sneakers, heavyweight fleece & kits.",
        filter: (p) => isSaleProduct(p),
        preferSaleSort: true,
      },
      {
        id: "sale-men",
        label: "Men's Sale",
        href: "/shop?sale=true&gender=men",
        viewAllLabel: "View all Men's Sale",
        tagline: "Limited-time markdowns across men's & unisex rotation.",
        filter: (p) =>
          isSaleProduct(p) && (p.gender === "men" || p.gender === "unisex"),
        preferSaleSort: true,
      },
      {
        id: "sale-women",
        label: "Women's Sale",
        href: "/shop?sale=true&gender=women",
        viewAllLabel: "View all Women's Sale",
        tagline: "Special studio pricing on women's & unisex pieces.",
        filter: (p) =>
          isSaleProduct(p) && (p.gender === "women" || p.gender === "unisex"),
        preferSaleSort: true,
      },
      {
        id: "sale-sneakers",
        label: "Sneakers Sale",
        href: "/shop?sale=true&category=sneakers",
        viewAllLabel: "View all Sneakers Sale",
        tagline: "Up to 33% off master-grade sneakers while studio sizes last.",
        filter: (p) => isSaleProduct(p) && p.category === "Sneakers",
        preferSaleSort: true,
      },
    ],
    featuredSpecs: [
      {
        id: "feat-sale-1",
        eyebrow: "UP TO 33% OFF",
        title: "Archive Footwear Markdowns",
        subtitle: "Selected core sneakers at limited-time studio archive pricing.",
        href: "/shop?sale=true&category=sneakers",
        filter: (p) => p.category === "Sneakers" && isSaleProduct(p),
      },
      {
        id: "feat-sale-2",
        eyebrow: "ROTATION VALUE",
        title: "Heavyweight Fits on Offer",
        subtitle: "Save on 480GSM fleece & matchday jerseys before restock reset.",
        href: "/shop?sale=true",
        filter: (p) => p.category === "Garments" && isSaleProduct(p),
      },
    ],
  },
];

function isNavItemRouteActive(item: TopNavItem, pathname: string): boolean {
  if (item.id === "new") {
    return pathname === "/shop/new-collection";
  }
  if (item.id === "men") {
    return pathname === "/shop/men";
  }
  if (item.id === "women") {
    return pathname === "/shop/women";
  }
  if (item.id === "sale") {
    return pathname === "/shop/sale";
  }
  return false;
}

interface TopNavTriggerProps {
  item: TopNavItem;
  isRouteActive: boolean;
  isMenuOpen: boolean;
  prefersReducedMotion: boolean | null;
  onEnter: () => void;
  onClickNavigate: () => void;
}

function TopNavTrigger({
  item,
  isRouteActive,
  isMenuOpen,
  prefersReducedMotion,
  onEnter,
  onClickNavigate,
}: TopNavTriggerProps) {
  const [isHovered, setIsHovered] = useState(false);

  // Always high-contrast light-on-dark (transparent hero top OR dark frosted-glass scrolled bar)
  const baseColorClass = item.isAccent
    ? "text-white"
    : isRouteActive || isMenuOpen
      ? "text-[#FF4D5E]"
      : "text-white";

  const hoverDuplicateColorClass = item.isAccent
    ? "text-white"
    : "text-[#FF4D5E]";

  return (
    <motion.div
      whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
      transition={{ type: "spring", stiffness: 520, damping: 24 }}
      onMouseEnter={() => {
        setIsHovered(true);
        onEnter();
      }}
      onMouseLeave={() => setIsHovered(false)}
      className="relative flex h-full items-center"
    >
      <Link
        href={item.href}
        onFocus={onEnter}
        onClick={onClickNavigate}
        aria-expanded={isMenuOpen}
        aria-haspopup="true"
        className={`group relative inline-flex items-center gap-1.5 py-1 font-display text-base font-extrabold tracking-[0.04em] uppercase focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
          item.isAccent
            ? "rounded-full bg-[#E11D2E] px-[11px] py-[3px] text-white"
            : ""
        }`}
      >
        <span className="relative block overflow-hidden leading-[1.15]">
          <motion.span
            animate={
              prefersReducedMotion
                ? undefined
                : { y: isHovered || isMenuOpen ? "-100%" : "0%" }
            }
            transition={{ duration: 0.28, ease: SLOT_EASE }}
            className={`block transition-colors duration-150 ${baseColorClass}`}
          >
            {item.label}
          </motion.span>
          {!prefersReducedMotion && (
            <motion.span
              aria-hidden="true"
              initial={{ y: "100%" }}
              animate={{ y: isHovered || isMenuOpen ? "0%" : "100%" }}
              transition={{ duration: 0.28, ease: SLOT_EASE }}
              className={`absolute inset-0 block ${hoverDuplicateColorClass}`}
            >
              {item.label}
            </motion.span>
          )}
        </span>

        {/* Crimson underline sliding in from left */}
        {!item.isAccent && (
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={{
              scaleX: isRouteActive || isMenuOpen || isHovered ? 1 : 0,
            }}
            transition={{ duration: 0.28, ease: SLOT_EASE }}
            style={{ originX: 0 }}
            className="pointer-events-none absolute inset-x-0 bottom-0.5 h-[2px] bg-[#E11D2E]"
          />
        )}
      </Link>
    </motion.div>
  );
}

const MOBILE_DRILL_MENUS: Record<
  NavMenuKey,
  {
    title: string;
    links: readonly { label: string; href: string }[];
  }
> = {
  new: {
    title: "New",
    links: [
      { label: "New Arrivals", href: "/shop?collection=new" },
      { label: "Best Sellers", href: "/shop?sort=featured" },
      { label: "Shoes / Sneakers", href: "/shop?collection=new&category=sneakers" },
      { label: "Clothing", href: "/shop?collection=new&category=clothing" },
      { label: "Accessories", href: "/shop?collection=new&category=accessories" },
    ],
  },
  men: {
    title: "Men",
    links: [
      { label: "New Arrivals", href: "/shop?gender=men&collection=new" },
      { label: "Shoes", href: "/shop?gender=men&category=sneakers" },
      { label: "Clothing", href: "/shop?gender=men&category=clothing" },
      { label: "Accessories", href: "/shop?gender=men&category=accessories" },
      { label: "Shop All Men", href: "/shop?gender=men" },
    ],
  },
  women: {
    title: "Women",
    links: [
      { label: "New Arrivals", href: "/shop?gender=women&collection=new" },
      { label: "Shoes", href: "/shop?gender=women&category=sneakers" },
      { label: "Clothing", href: "/shop?gender=women&category=clothing" },
      { label: "Accessories", href: "/shop?gender=women&category=accessories" },
      { label: "Shop All Women", href: "/shop?gender=women" },
    ],
  },
  sale: {
    title: "Sale",
    links: [
      { label: "All Sale", href: "/shop?sale=true" },
      { label: "Shoes on Sale", href: "/shop?sale=true&category=sneakers" },
      { label: "Clothing on Sale", href: "/shop?sale=true&category=clothing" },
    ],
  },
};

export interface NavbarProps {
  liveAnnouncement?: {
    enabled: boolean;
    items: string[];
    href?: string;
  };
}

export function Navbar({ liveAnnouncement }: NavbarProps = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const isHomePage = pathname === "/";
  const isCheckoutPage = pathname?.startsWith("/checkout") ?? false;
  const prefersReducedMotion = useReducedMotion();

  const [isScrolled, setIsScrolled] = useState(false);
  const [isPastHero, setIsPastHero] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mobileDrillLevel, setMobileDrillLevel] = useState<NavMenuKey | null>(
    null
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<LiveSearchHit[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  // Desktop Mega-Menu Hover State + Live In-Stock DB Products
  const [activeMenuId, setActiveMenuId] = useState<NavMenuKey | null>(null);
  const [hoveredSubId, setHoveredSubId] = useState<string | null>(null);
  const [liveNavProducts, setLiveNavProducts] = useState<NavPreviewProduct[]>(
    () => cachedNavProducts ?? []
  );
  const [navProductsLoading, setNavProductsLoading] = useState(false);
  const closeMenuTimerRef = useRef<number | null>(null);

  // Expressive icon click animation counters
  const [searchPulseKey, setSearchPulseKey] = useState(0);
  const [cartWiggleKey, setCartWiggleKey] = useState(0);

  const { cartCount, openCart } = useCart();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const desktopSearchRef = useRef<HTMLDivElement>(null);

  const mobileDrawerX = useMotionValue(0);
  const mobileBackdropOpacity = useTransform(mobileDrawerX, [0, 320], [1, 0]);

  const cancelMegaMenuClose = useCallback(() => {
    if (closeMenuTimerRef.current !== null) {
      window.clearTimeout(closeMenuTimerRef.current);
      closeMenuTimerRef.current = null;
    }
  }, []);

  const closeMegaMenuImmediate = useCallback(() => {
    cancelMegaMenuClose();
    setActiveMenuId(null);
    setHoveredSubId(null);
  }, [cancelMegaMenuClose]);

  const scheduleMegaMenuClose = useCallback(() => {
    cancelMegaMenuClose();
    closeMenuTimerRef.current = window.setTimeout(() => {
      setActiveMenuId(null);
      setHoveredSubId(null);
    }, HOVER_CLOSE_DELAY_MS);
  }, [cancelMegaMenuClose]);

  const ensureLiveNavProducts = useCallback(async () => {
    const now = Date.now();
    if (cachedNavProducts && now - cachedNavFetchedAt < NAV_CACHE_TTL_MS) {
      setLiveNavProducts(cachedNavProducts);
      return;
    }
    setNavProductsLoading(true);
    try {
      const res = await fetch("/api/products/nav-preview", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { products?: NavPreviewProduct[] };
      const list = Array.isArray(data.products) ? data.products : [];
      cachedNavProducts = list;
      cachedNavFetchedAt = Date.now();
      setLiveNavProducts(list);
    } catch {
      // Keep existing list on transient error
    } finally {
      setNavProductsLoading(false);
    }
  }, []);

  const openMegaMenuFor = useCallback(
    (menuId: NavMenuKey) => {
      cancelMegaMenuClose();
      setIsSearchOpen(false);
      setSearchFocused(false);
      void ensureLiveNavProducts();
      setActiveMenuId((prev) => {
        if (prev !== menuId) {
          setHoveredSubId(null);
        }
        return menuId;
      });
    },
    [cancelMegaMenuClose, ensureLiveNavProducts]
  );

  const handleCatalogLinkActivation = useCallback(
    (payload?: CatalogNavigationPayload) => {
      if (payload) {
        setPendingCatalogSelection(payload);
        dispatchCatalogSelection(payload);
      }
      closeMegaMenuImmediate();
      setIsMobileMenuOpen(false);
    },
    [closeMegaMenuImmediate]
  );

  const handleMobileDrawerDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x > 90 || info.velocity.x > 450) {
      setIsMobileMenuOpen(false);
    } else {
      animate(mobileDrawerX, 0, {
        type: "spring",
        bounce: 0.15,
        duration: 0.35,
        velocity: info.velocity.x,
      });
    }
  };

  useEffect(() => {
    return () => {
      if (closeMenuTimerRef.current) {
        window.clearTimeout(closeMenuTimerRef.current);
      }
    };
  }, []);

  // Debounced live product search against PostgreSQL (/api/products/search)
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      const id = window.setTimeout(() => {
        setSearchResults([]);
        setSearchLoading(false);
      }, 0);
      return () => window.clearTimeout(id);
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await fetch(
          `/api/products/search?q=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setSearchResults(Array.isArray(data.products) ? data.products : []);
        }
      } catch {
        // Ignore aborted requests
      } finally {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
        }
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Close desktop search dropdown when clicking outside
  useEffect(() => {
    if (!searchFocused) return;
    const handleOutside = (e: globalThis.MouseEvent) => {
      if (
        desktopSearchRef.current &&
        !desktopSearchRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [searchFocused]);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 20);
      setIsPastHero(y > window.innerHeight - 90);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [pathname]);

  useEffect(() => {
    if (isSearchOpen) {
      searchInputRef.current?.focus();
    }
  }, [isSearchOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMegaMenuImmediate();
        setIsMobileMenuOpen(false);
        setIsSearchOpen(false);
        setSearchFocused(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeMegaMenuImmediate]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isMobileMenuOpen]);

  const handleSearchClick = () => {
    closeMegaMenuImmediate();
    setSearchPulseKey((prev) => prev + 1);
    setIsSearchOpen((prev) => !prev);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearchOpen(false);
    setSearchFocused(false);
    closeMegaMenuImmediate();
    router.push(`/shop?q=${encodeURIComponent(q)}`);
  };

  const handleCartClick = () => {
    closeMegaMenuImmediate();
    setCartWiggleKey((prev) => prev + 1);
    setIsSearchOpen(false);
    setSearchFocused(false);
    openCart();
  };

  const activeMenu = useMemo(
    () => TOP_NAV_ITEMS.find((item) => item.id === activeMenuId) ?? null,
    [activeMenuId]
  );

  const activeSubCategory = useMemo(() => {
    if (!activeMenu || !hoveredSubId) return null;
    return (
      activeMenu.subCategories.find((sub) => sub.id === hoveredSubId) ?? null
    );
  }, [activeMenu, hoveredSubId]);

  const featuredEditorialCards = useMemo(() => {
    if (!activeMenu) return [];
    const usedProductIds = new Set<string>();
    const preferSale = activeMenu.id === "sale";

    // Filter pool strictly to products matching this top-level tab (NEW / MEN / WOMEN / SALE)
    const tabMatches = (p: NavPreviewProduct) => {
      if (activeMenu.id === "men") {
        return p.gender === "men" || p.gender === "unisex";
      }
      if (activeMenu.id === "women") {
        return p.gender === "women" || p.gender === "unisex";
      }
      if (activeMenu.id === "sale") {
        return isSaleProduct(p);
      }
      return true; // "new": latest in-stock arrivals
    };

    const cards: {
      id: string;
      href: string;
      image: string;
      liveMeta: string;
      title: string;
      subtitle: string;
    }[] = [];

    for (const spec of activeMenu.featuredSpecs) {
      const exactMatch = queryLiveProducts(
        liveNavProducts,
        (p) => spec.filter(p) && !usedProductIds.has(p.id),
        1,
        preferSale
      )[0];

      const tabFallback =
        exactMatch ??
        queryLiveProducts(
          liveNavProducts,
          (p) => tabMatches(p) && !usedProductIds.has(p.id),
          1,
          preferSale
        )[0];

      if (!tabFallback) continue;
      usedProductIds.add(tabFallback.id);

      const liveMeta =
        activeMenu.id === "sale" && tabFallback.discountLabel
          ? `${tabFallback.discountLabel} · ${formatPrice(tabFallback.price)}`
          : `${tabFallback.dbCategoryName} · ${formatPrice(tabFallback.price)}`;

      cards.push({
        id: `${spec.id}-${tabFallback.id}`,
        href: `/product/${tabFallback.slug}`,
        image: tabFallback.image,
        liveMeta,
        title: tabFallback.name,
        subtitle:
          tabFallback.stock <= 5
            ? `Only ${tabFallback.stock} left in stock — tap to view`
            : `In stock (${tabFallback.stock} available) · ${tabFallback.subCategory}`,
      });
    }

    return cards;
  }, [activeMenu, liveNavProducts]);

  const subCategoryPreviewProducts = useMemo(() => {
    if (!activeSubCategory) return [];
    return queryLiveProducts(
      liveNavProducts,
      activeSubCategory.filter,
      3,
      Boolean(activeSubCategory.preferSaleSort)
    );
  }, [activeSubCategory, liveNavProducts]);

  const annEnabled = liveAnnouncement
    ? liveAnnouncement.enabled
    : announcementConfig.enabled;
  const annItems =
    liveAnnouncement && liveAnnouncement.items.length > 0
      ? liveAnnouncement.items
      : announcementConfig.items;
  const annHref = liveAnnouncement?.href || "/shop";

  const showAnnouncementBar =
    annEnabled && annItems.length > 0 && isHomePage && !isPastHero;

  // Crisp White & Crimson Red luxury bar everywhere except initial transparent Hero top
  const isWhiteSurface =
    !isHomePage ||
    isScrolled ||
    isPastHero ||
    Boolean(activeMenu) ||
    isSearchOpen ||
    searchFocused;

  const trackItems = [...annItems, ...annItems, ...annItems];

  const getProductLiveBadge = (
    product: NavPreviewProduct,
    isSaleContext: boolean
  ): { text: string; isCrimson: boolean } | null => {
    if (isSaleContext && product.discountLabel) {
      return { text: product.discountLabel, isCrimson: true };
    }
    if (product.badge?.toLowerCase().includes("new")) {
      return { text: "New", isCrimson: false };
    }
    if (product.discountLabel) {
      return { text: "Sale", isCrimson: true };
    }
    if (product.badge) {
      return { text: product.badge, isCrimson: false };
    }
    return null;
  };

  const formatCategoryLabel = (category: StoreCategory) =>
    category === "Jerseys" ? "Football Jerseys" : category;

  const iconButtonClass =
    "text-white hover:bg-white/15 focus-visible:outline-white";

  return (
    <>
      {/* Dimmed Page Backdrop When Desktop Mega-Menu Is Open */}
      <AnimatePresence>
        {activeMenu && (
          <motion.div
            key="megamenu-page-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: SLOT_EASE }}
            onClick={closeMegaMenuImmediate}
            onMouseEnter={scheduleMegaMenuClose}
            aria-hidden="true"
            className="fixed inset-0 z-30 hidden bg-[#0A0A0A]/35 backdrop-blur-[2px] lg:block"
          />
        )}
      </AnimatePresence>

      <div className="fixed inset-x-0 top-0 z-40 flex flex-col pt-[env(safe-area-inset-top,0px)]">
        {/* Hero-Only Solid DREEVV Crimson Red Announcement Marquee */}
        <div
          role="region"
          aria-label="Store announcements"
          aria-hidden={!showAnnouncementBar}
          className={`w-full overflow-hidden bg-[linear-gradient(90deg,#E6195C_0%,#F23847_50%,#FF6B3D_100%)] text-white transition-all duration-300 ease-out ${
            showAnnouncementBar
              ? "h-9 opacity-100"
              : "pointer-events-none h-0 opacity-0"
          }`}
        >
          <Link
            href={annHref}
            tabIndex={showAnnouncementBar ? 0 : -1}
            className="flex h-9 w-full items-center"
          >
            <div className="animate-dreevv-marquee flex items-center">
              {[0, 1].map((trackIdx) => (
                <div
                  key={trackIdx}
                  aria-hidden={trackIdx === 1 ? "true" : undefined}
                  className="flex shrink-0 items-center"
                >
                  {trackItems.map((item, idx) => (
                    <div
                      key={`${trackIdx}-${idx}`}
                      className="flex shrink-0 items-center"
                    >
                      <span className="px-5 font-sans text-[11px] font-bold tracking-[0.16em] text-white uppercase md:text-xs">
                        {item}
                      </span>
                      <span
                        aria-hidden="true"
                        className="text-[10px] font-bold text-white/75 select-none"
                      >
                        ✦
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </Link>
        </div>

        {/* Main Navbar: Transparent over Hero Video -> Full-Width Refractive Liquid-Glass on Scroll */}
        <header
          onMouseLeave={scheduleMegaMenuClose}
          className={`relative h-11 w-full rounded-none transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-out sm:h-12 ${
            isWhiteSurface
              ? "border-b border-white/15 bg-black/25 text-white shadow-[0_8px_32px_rgba(0,0,0,0.18)] backdrop-blur-2xl backdrop-saturate-[180%]"
              : "border-b border-transparent bg-transparent text-white"
          }`}
        >
          {/* Subtle Glossy Liquid-Glass Sheen Overlay */}
          {isWhiteSurface && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/15 via-white/5 to-transparent"
            />
          )}

          <div className="relative flex h-full w-full items-center justify-between px-4 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] sm:px-6 md:px-12">
            {/* Left: Official DREEVV Wordmark Logo with 6-Letter Domino Cascade (full reload to /) */}
            <Link
              href="/"
              onClick={(e) => {
                e.preventDefault();
                closeMegaMenuImmediate();
                if (pathname === "/") {
                  window.location.reload();
                } else {
                  window.location.assign(`${window.location.origin}/`);
                }
              }}
              aria-label="Dreevv Home"
              className="group inline-flex items-center transition-transform duration-200 active:scale-[0.97]"
            >
              <span
                className="relative inline-block h-[14px] overflow-visible select-none sm:h-[16px]"
                style={{ aspectRatio: "862 / 95" }}
              >
                {LOGO_DOMINO_SLICES.map((slice) => (
                  <span
                    key={slice.animClass}
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 block ${slice.animClass}`}
                    style={{
                      clipPath: slice.clipPath,
                      transformOrigin: slice.transformOrigin,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/dreevv-logo.png"
                      alt=""
                      className="block h-full w-full object-contain"
                    />
                  </span>
                ))}
              </span>
            </Link>

            {!isCheckoutPage && (
              <>
                {/* Dead Center (Desktop): Simplified 4-Item Condensed Display Navigation */}
                <nav
                  aria-label="Primary categories"
                  onMouseEnter={cancelMegaMenuClose}
                  className="hidden h-full items-center gap-8 lg:absolute lg:left-1/2 lg:flex lg:-translate-x-1/2 xl:gap-11"
                >
              {TOP_NAV_ITEMS.map((item) => (
                <TopNavTrigger
                  key={item.id}
                  item={item}
                  isRouteActive={isNavItemRouteActive(item, pathname)}
                  isMenuOpen={activeMenuId === item.id}
                  prefersReducedMotion={prefersReducedMotion}
                  onEnter={() => openMegaMenuFor(item.id)}
                  onClickNavigate={() => closeMegaMenuImmediate()}
                />
              ))}
            </nav>

            {/* Far Right: Frosted-Glass Live Search + Cart + Mobile Drawer Trigger */}
            <div className="flex items-center gap-1.5 sm:gap-2.5">
              {/* Desktop Inline Frosted-Glass Search Field */}
              <div ref={desktopSearchRef} className="relative hidden md:block">
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex h-8.5 w-44 items-center gap-2 rounded-full border border-white/25 bg-white/12 px-3 backdrop-blur-xl transition-all duration-200 focus-within:w-60 focus-within:border-[#E11D2E] focus-within:bg-black/50 xl:w-56 xl:focus-within:w-72"
                >
                  <Search
                    className="h-3.5 w-3.5 shrink-0 text-white/85"
                    strokeWidth={2}
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onFocus={() => {
                      closeMegaMenuImmediate();
                      setSearchFocused(true);
                    }}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder="Search products..."
                    aria-label="Search products"
                    className="w-full min-w-0 bg-transparent font-sans text-xs font-medium text-white placeholder:text-white/75 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSearchResults([]);
                      }}
                      aria-label="Clear search"
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/20 text-white hover:bg-[#E11D2E]"
                    >
                      <X className="h-2.5 w-2.5" strokeWidth={2.4} />
                    </button>
                  )}
                </form>

                {/* Desktop Live Search Results Dropdown */}
                <AnimatePresence>
                  {searchFocused && searchQuery.trim().length > 0 && (
                    <motion.div
                      initial={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, y: 6, scale: 0.98 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, y: 4, scale: 0.98 }
                      }
                      transition={{ duration: 0.16, ease: SLOT_EASE }}
                      className="absolute top-full right-0 z-50 mt-2.5 w-80 overflow-hidden rounded-2xl border border-white/25 bg-white/95 text-[#0A0A0A] shadow-[0_24px_64px_rgba(0,0,0,0.28)] backdrop-blur-2xl"
                    >
                      {searchLoading ? (
                        <p className="px-4 py-5 text-center font-sans text-xs text-neutral-500">
                          Searching catalog...
                        </p>
                      ) : searchResults.length === 0 ? (
                        <p className="px-4 py-5 text-center font-sans text-xs text-neutral-500">
                          No products found for &ldquo;{searchQuery.trim()}&rdquo;
                        </p>
                      ) : (
                        <>
                          <ul className="max-h-80 divide-y divide-neutral-100 overflow-y-auto">
                            {searchResults.map((hit) => (
                              <li key={hit.id}>
                                <Link
                                  href={`/product/${hit.slug}`}
                                  onClick={() => {
                                    setSearchFocused(false);
                                    setSearchQuery("");
                                  }}
                                  className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#FFF5F6]"
                                >
                                  <div className="h-11 w-10 shrink-0 overflow-hidden rounded-lg bg-[#F4F4F5]">
                                    {hit.image ? (
                                      /* eslint-disable-next-line @next/next/no-img-element */
                                      <img
                                        src={hit.image}
                                        alt={hit.name}
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <div className="flex h-full w-full items-center justify-center font-mono text-[9px] text-neutral-400">
                                        IMG
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate font-sans text-xs font-semibold text-[#111111]">
                                      {hit.name}
                                    </p>
                                    <p className="font-mono text-[10px] text-neutral-500 uppercase">
                                      {hit.categoryName}
                                    </p>
                                  </div>
                                  <div className="shrink-0 text-right font-mono tabular-nums">
                                    <p className="text-xs font-bold text-[#111111]">
                                      {formatPrice(hit.price)}
                                    </p>
                                    {hit.originalPrice && (
                                      <p className="text-[10px] text-neutral-400 line-through">
                                        {formatPrice(hit.originalPrice)}
                                      </p>
                                    )}
                                  </div>
                                </Link>
                              </li>
                            ))}
                          </ul>
                          <Link
                            href={`/shop?q=${encodeURIComponent(searchQuery.trim())}`}
                            onClick={() => {
                              setSearchFocused(false);
                            }}
                            className="flex items-center justify-between border-t border-neutral-100 bg-[#F6F7F9] px-4 py-2.5 font-sans text-xs font-semibold text-[#E11D2E] transition-colors hover:bg-[#E11D2E] hover:text-white"
                          >
                            <span className="truncate">
                              View all results for &ldquo;{searchQuery.trim()}&rdquo;
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                          </Link>
                        </>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Mobile Search Icon Button (< md) */}
              <motion.button
                type="button"
                whileHover={prefersReducedMotion ? undefined : { scale: 1.08 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                transition={{ type: "spring", stiffness: 480, damping: 22 }}
                onClick={handleSearchClick}
                aria-label="Toggle product search"
                aria-expanded={isSearchOpen}
                className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 md:hidden ${iconButtonClass}`}
              >
                <motion.span
                  key={searchPulseKey}
                  initial={false}
                  animate={
                    searchPulseKey > 0 && !prefersReducedMotion
                      ? { rotate: [-12, 4, 0], scale: [0.88, 1.14, 1] }
                      : { rotate: 0, scale: 1 }
                  }
                  transition={{ duration: 0.36, ease: SLOT_EASE }}
                  className="flex items-center justify-center"
                >
                  <Search className="h-5 w-5" strokeWidth={1.8} />
                </motion.span>
              </motion.button>

              {/* Cart Icon */}
              <motion.button
                type="button"
                whileHover={prefersReducedMotion ? undefined : { scale: 1.08 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.88 }}
                transition={{ type: "spring", stiffness: 480, damping: 22 }}
                onClick={handleCartClick}
                aria-label={`Open shopping bag with ${cartCount} items`}
                className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${iconButtonClass}`}
              >
                <motion.span
                  key={cartWiggleKey}
                  initial={false}
                  animate={
                    cartWiggleKey > 0 && !prefersReducedMotion
                      ? {
                          rotate: [0, -10, 10, -4, 0],
                          scale: [1, 1.15, 1],
                        }
                      : { rotate: 0, scale: 1 }
                  }
                  transition={{ duration: 0.42, ease: SLOT_EASE }}
                  className="flex items-center justify-center"
                >
                  <ShoppingBag className="h-5 w-5" strokeWidth={1.8} />
                </motion.span>
                {cartCount > 0 && (
                  <motion.span
                    key={`${cartCount}-${cartWiggleKey}`}
                    initial={prefersReducedMotion ? false : { scale: 0.5 }}
                    animate={{ scale: 1 }}
                    transition={{
                      type: "spring",
                      stiffness: 560,
                      damping: 17,
                    }}
                    className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E11D2E] px-1 font-mono text-[10px] leading-none font-bold text-white shadow-xs"
                  >
                    {cartCount}
                  </motion.span>
                )}
              </motion.button>

              {/* Mobile Menu Trigger */}
              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.88 }}
                onClick={() => {
                  closeMegaMenuImmediate();
                  setIsSearchOpen(false);
                  setSearchFocused(false);
                  mobileDrawerX.set(0);
                  setIsMobileMenuOpen(true);
                }}
                aria-label="Open navigation menu"
                aria-expanded={isMobileMenuOpen}
                className={`ml-1 flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 lg:hidden ${iconButtonClass}`}
              >
                <Menu className="h-5 w-5" strokeWidth={1.85} />
              </motion.button>
            </div>
              </>
            )}
          </div>

          {/* FULL-WIDTH ANIMATED DESKTOP MEGA-MENU (PURE WHITE & CRIMSON RED STUDIO THEME) */}
          <AnimatePresence>
            {activeMenu && (
              <motion.div
                key="desktop-mega-menu"
                role="region"
                aria-label={`${activeMenu.label} menu`}
                onMouseEnter={cancelMegaMenuClose}
                onMouseLeave={scheduleMegaMenuClose}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -12, clipPath: "inset(0% 0% 100% 0%)" }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, y: 0, clipPath: "inset(0% 0% 0% 0%)" }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -8, clipPath: "inset(0% 0% 100% 0%)" }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.14 }
                    : { duration: 0.32, ease: SLOT_EASE }
                }
                className="absolute inset-x-0 top-full hidden border-b-2 border-[#E11D2E] bg-[#FFFFFF] text-[#0A0A0A] shadow-[0_28px_72px_rgba(10,10,10,0.22)] lg:block"
              >
                {/* Seamless Hover Grace Bridge */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 -top-3 h-3 bg-transparent"
                />

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeMenu.id}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: 6 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: -4 }
                    }
                    transition={{ duration: 0.2, ease: SLOT_EASE }}
                    className="mx-auto grid w-full max-w-[1680px] grid-cols-12 gap-8 px-8 py-9 xl:px-12"
                  >
                  {/* LEFT COLUMN (4 Cols): Blush-White Editorial Directory + Large Condensed Subcategories */}
                  <div className="col-span-4 flex flex-col justify-between rounded-xl border border-[#E11D2E]/15 bg-[#FFF6F7] p-6">
                    <div>
                      <p className="inline-flex items-center font-mono text-[10px] font-bold tracking-[0.2em] text-[#E11D2E] uppercase">
                        <span>
                          {activeMenu.isAccent
                            ? "LIMITED ARCHIVE OFFERS"
                            : `${activeMenu.label} DIRECTORY`}
                        </span>
                      </p>

                      <ul className="mt-4 flex flex-col gap-1">
                        {activeMenu.subCategories.map((sub, subIdx) => {
                          const isSubHovered = hoveredSubId === sub.id;
                          const isDimmed =
                            hoveredSubId !== null && !isSubHovered;

                          return (
                            <motion.li
                              key={sub.id}
                              initial={
                                prefersReducedMotion
                                  ? false
                                  : { opacity: 0, y: 8 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.22,
                                delay: prefersReducedMotion
                                  ? 0
                                  : 0.04 + subIdx * 0.04,
                                ease: SLOT_EASE,
                              }}
                            >
                              <Link
                                href={sub.href}
                                onMouseEnter={() => setHoveredSubId(sub.id)}
                                onFocus={() => setHoveredSubId(sub.id)}
                                onClick={() =>
                                  handleCatalogLinkActivation(
                                    sub.catalogPayload
                                  )
                                }
                                className={`group flex items-center justify-between py-1.5 font-display text-3xl leading-[0.95] font-black tracking-[-0.01em] uppercase transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D2E] xl:text-4xl ${
                                  isDimmed ? "opacity-30" : "opacity-100"
                                }`}
                              >
                                <span
                                  className={`transition-all duration-200 ${
                                    isSubHovered
                                      ? "translate-x-1.5 text-[#E11D2E]"
                                      : "text-[#0A0A0A] group-hover:translate-x-1.5 group-hover:text-[#E11D2E]"
                                  }`}
                                >
                                  {sub.label}
                                </span>
                                <ArrowRight
                                  className={`h-5 w-5 shrink-0 transition-all duration-200 ${
                                    isSubHovered
                                      ? "translate-x-0 text-[#E11D2E] opacity-100"
                                      : "-translate-x-2 text-[#E11D2E] opacity-0 group-hover:translate-x-0 group-hover:opacity-100"
                                  }`}
                                  strokeWidth={2.2}
                                />
                                </Link>
                              </motion.li>
                            );
                          })}
                      </ul>
                    </div>

                    {/* Bottom Shop All Button */}
                    <div className="mt-6 border-t border-[#E11D2E]/15 pt-4">
                      <Link
                        href={activeMenu.shopAllHref}
                        onClick={() => closeMegaMenuImmediate()}
                        className="group inline-flex items-center gap-2 rounded-full bg-[#E11D2E] px-4 py-2 font-sans text-xs font-bold tracking-[0.12em] text-white uppercase transition-colors duration-200 hover:bg-[#0A0A0A]"
                      >
                        <span>{activeMenu.shopAllLabel}</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                          strokeWidth={2}
                        />
                      </Link>
                    </div>
                  </div>

                  {/* RIGHT PANEL (8 Cols): Dynamic Live Preview Stage */}
                  <div className="col-span-8 min-h-[305px]">
                    <AnimatePresence mode="wait" initial={false}>
                      {activeSubCategory ? (
                        /* STATE B: Subcategory Hover -> Live 3-Product Auto-Synced Grid */
                        <motion.div
                          key={`sub-preview-${activeSubCategory.id}`}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: 8 }
                          }
                          animate={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : { opacity: 1, y: 0 }
                          }
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: -6 }
                          }
                          transition={{ duration: 0.2, ease: SLOT_EASE }}
                          className="flex h-full flex-col justify-between"
                        >
                          <div className="mb-5 flex items-center justify-between gap-4 border-b border-neutral-200 pb-3.5">
                            <p className="truncate font-sans text-xs font-medium text-neutral-600 sm:text-sm">
                              {activeSubCategory.tagline}
                            </p>
                            <Link
                              href={activeSubCategory.href}
                              onClick={() =>
                                handleCatalogLinkActivation(
                                  activeSubCategory.catalogPayload
                                )
                              }
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E11D2E] bg-[#FFF5F6] px-4 py-1.5 font-sans text-xs font-bold tracking-[0.06em] text-[#E11D2E] uppercase transition-colors duration-200 hover:bg-[#E11D2E] hover:text-white"
                            >
                              <span>{activeSubCategory.viewAllLabel}</span>
                              <ArrowRight
                                className="h-3.5 w-3.5"
                                strokeWidth={2}
                              />
                            </Link>
                          </div>

                          {navProductsLoading && subCategoryPreviewProducts.length === 0 ? (
                            <div className="grid grid-cols-3 gap-4">
                              {[0, 1, 2].map((idx) => (
                                <div
                                  key={idx}
                                  className="aspect-[4/5] animate-pulse border border-neutral-100 bg-[#F4F4F5]"
                                />
                              ))}
                            </div>
                          ) : subCategoryPreviewProducts.length === 0 ? (
                            <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-[#FAFAFA] p-6 text-center">
                              <p className="font-sans text-sm font-semibold text-[#111111]">
                                No in-stock items in {activeSubCategory.label} yet
                              </p>
                              <p className="mt-1 font-sans text-xs text-neutral-500">
                                New stock added from Admin / POS appears here automatically.
                              </p>
                              <Link
                                href={activeMenu.shopAllHref}
                                onClick={() => closeMegaMenuImmediate()}
                                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-2 font-sans text-xs font-semibold text-white transition-colors hover:bg-[#E11D2E]"
                              >
                                <span>{activeMenu.shopAllLabel}</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                          ) : (
                          <div className="grid grid-cols-3 gap-4">
                            {subCategoryPreviewProducts.map((product) => {
                              const thumb = product.image;
                              const badge = getProductLiveBadge(
                                product,
                                activeMenu.id === "sale"
                              );

                              return (
                                <Link
                                  key={product.id}
                                  href={`/product/${product.slug}`}
                                  onClick={() => closeMegaMenuImmediate()}
                                  className="group flex min-w-0 flex-col border border-neutral-200 bg-[#FFFFFF] p-2.5 transition-colors duration-200 hover:border-[#E11D2E]"
                                >
                                  <div className="relative aspect-[4/4.3] w-full overflow-hidden bg-[#F6F6F6]">
                                    {badge && (
                                      <span
                                        className={`pointer-events-none absolute top-2.5 left-2.5 z-10 px-2 py-0.5 font-sans text-[10px] font-semibold tracking-[0.07em] uppercase ${
                                          badge.isCrimson
                                            ? "bg-[#E11D2E] text-white"
                                            : "bg-[#111111] text-white"
                                        }`}
                                      >
                                        {badge.text}
                                      </span>
                                    )}
                                    {thumb && (
                                      /* eslint-disable-next-line @next/next/no-img-element */
                                      <img
                                        src={thumb}
                                        alt={product.name}
                                        loading="lazy"
                                        decoding="async"
                                        className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                                      />
                                    )}
                                  </div>

                                  <div className="mt-3 flex flex-col gap-0.5 px-0.5">
                                    <span className="font-sans text-[10px] font-medium tracking-[0.08em] text-[#E11D2E] uppercase">
                                      {formatCategoryLabel(product.category)}
                                    </span>
                                    <h4 className="truncate font-sans text-[13px] font-medium text-[#111111] group-hover:text-[#E11D2E]">
                                      {product.name}
                                    </h4>
                                    <div className="mt-0.5 flex items-baseline gap-2 tabular-nums">
                                      <span className="font-sans text-[13px] font-semibold text-[#111111]">
                                        {formatPrice(product.price)}
                                      </span>
                                      {product.originalPrice && (
                                        <span className="font-sans text-[11px] font-normal text-neutral-400 line-through">
                                          {formatPrice(product.originalPrice)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                          )}
                        </motion.div>
                      ) : (
                        /* STATE A: Default Top-Nav Hover -> 2 Large Featured Editorial Photo Cards */
                        <motion.div
                          key={`featured-preview-${activeMenu.id}`}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: 8 }
                          }
                          animate={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : { opacity: 1, y: 0 }
                          }
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: -6 }
                          }
                          transition={{ duration: 0.2, ease: SLOT_EASE }}
                          className="grid h-full grid-cols-2 gap-5"
                        >
                          {navProductsLoading && featuredEditorialCards.length === 0 ? (
                            <>
                              <div className="min-h-[295px] animate-pulse rounded-xl bg-[#F4F4F5]" />
                              <div className="min-h-[295px] animate-pulse rounded-xl bg-[#F4F4F5]" />
                            </>
                          ) : featuredEditorialCards.length === 0 ? (
                            <div className="col-span-2 flex min-h-[295px] flex-col items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-[#FAFAFA] p-8 text-center">
                              <p className="font-sans text-base font-semibold text-[#111111]">
                                No in-stock {activeMenu.label} products yet
                              </p>
                              <p className="mt-1 font-sans text-xs text-neutral-500">
                                Active products with available stock in this section will show here automatically.
                              </p>
                              <Link
                                href={activeMenu.shopAllHref}
                                onClick={() => closeMegaMenuImmediate()}
                                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#E11D2E] px-5 py-2 font-sans text-xs font-bold tracking-[0.1em] text-white uppercase transition-colors hover:bg-[#111111]"
                              >
                                <span>{activeMenu.shopAllLabel}</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                          ) : (
                          featuredEditorialCards.map((card) => (
                            <Link
                              key={card.id}
                              href={card.href}
                              onClick={() => closeMegaMenuImmediate()}
                              className="group relative flex min-h-[295px] flex-col justify-end overflow-hidden rounded-xl border border-neutral-200 bg-[#F4F4F4] p-6 transition-colors hover:border-[#E11D2E]"
                            >
                              {card.image && (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={card.image}
                                  alt={card.title}
                                  loading="lazy"
                                  decoding="async"
                                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                                />
                              )}
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
                              />

                              <div className="relative z-10 flex items-end justify-between gap-4">
                                <div className="min-w-0">
                                  <span className="inline-block rounded-full bg-[#E11D2E] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] text-white uppercase">
                                    {card.liveMeta}
                                  </span>
                                  <h4 className="mt-2 truncate font-display text-3xl leading-none font-black tracking-[-0.01em] text-white uppercase">
                                    {card.title}
                                  </h4>
                                  <p className="mt-1 line-clamp-1 font-sans text-xs text-white/85">
                                    {card.subtitle}
                                  </p>
                                </div>

                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0A0A0A] transition-colors duration-200 group-hover:bg-[#E11D2E] group-hover:text-white">
                                  <ArrowUpRight
                                    className="h-4 w-4"
                                    strokeWidth={2.2}
                                  />
                                </span>
                              </div>
                            </Link>
                          ))
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Mobile Frosted-Glass Live Search Panel (< md) */}
          <AnimatePresence>
            {isSearchOpen && (
              <motion.div
                initial={
                  prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }
                }
                animate={
                  prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }
                }
                exit={
                  prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.16 }
                    : { type: "spring", bounce: 0, duration: 0.32 }
                }
                className="absolute inset-x-0 top-full border-b border-white/20 bg-black/75 text-white shadow-2xl backdrop-blur-2xl md:hidden"
              >
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex w-full items-center gap-2.5 px-4 py-3"
                >
                  <div className="flex h-10 flex-1 items-center gap-2.5 rounded-full border border-white/25 bg-white/12 px-3.5 backdrop-blur-xl focus-within:border-[#E11D2E] focus-within:bg-black/45">
                    <Search
                      className="h-4 w-4 shrink-0 text-[#E11D2E]"
                      strokeWidth={2}
                    />
                    <input
                      ref={searchInputRef}
                      type="search"
                      enterKeyHint="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search sneakers, hoodies, caps..."
                      aria-label="Search products"
                      className="w-full min-w-0 bg-transparent font-sans text-sm text-white placeholder:text-white/70 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setSearchResults([]);
                        }}
                        aria-label="Clear search"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-white"
                      >
                        <X className="h-3 w-3" strokeWidth={2.2} />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSearchOpen(false)}
                    aria-label="Close search"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white active:scale-90"
                  >
                    <X className="h-4 w-4" strokeWidth={2} />
                  </button>
                </form>

                {searchQuery.trim().length > 0 && (
                  <div className="border-t border-white/15 bg-white/95 text-[#0A0A0A] backdrop-blur-2xl">
                    {searchLoading ? (
                      <p className="px-4 py-4 text-center font-sans text-xs text-neutral-500">
                        Searching catalog...
                      </p>
                    ) : searchResults.length === 0 ? (
                      <p className="px-4 py-4 text-center font-sans text-xs text-neutral-500">
                        No products found for &ldquo;{searchQuery.trim()}&rdquo;
                      </p>
                    ) : (
                      <>
                        <ul className="max-h-72 divide-y divide-neutral-100 overflow-y-auto">
                          {searchResults.map((hit) => (
                            <li key={hit.id}>
                              <Link
                                href={`/product/${hit.slug}`}
                                onClick={() => {
                                  setIsSearchOpen(false);
                                  setSearchQuery("");
                                }}
                                className="flex items-center gap-3 px-4 py-2.5 active:bg-[#FFF5F6]"
                              >
                                <div className="h-11 w-10 shrink-0 overflow-hidden rounded-lg bg-[#F4F4F5]">
                                  {hit.image ? (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img
                                      src={hit.image}
                                      alt={hit.name}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center font-mono text-[9px] text-neutral-400">
                                      IMG
                                    </div>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-sans text-xs font-semibold text-[#111111]">
                                    {hit.name}
                                  </p>
                                  <p className="font-mono text-[10px] text-neutral-500 uppercase">
                                    {hit.categoryName}
                                  </p>
                                </div>
                                <span className="shrink-0 font-mono text-xs font-bold text-[#111111] tabular-nums">
                                  {formatPrice(hit.price)}
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                        <Link
                          href={`/shop?q=${encodeURIComponent(searchQuery.trim())}`}
                          onClick={() => setIsSearchOpen(false)}
                          className="flex items-center justify-between border-t border-neutral-100 bg-[#F6F7F9] px-4 py-3 font-sans text-xs font-semibold text-[#E11D2E]"
                        >
                          <span className="truncate">
                            View all results for &ldquo;{searchQuery.trim()}&rdquo;
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                        </Link>
                      </>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </header>
      </div>

      {/* Mobile Slide-Out 2-Level Nike-Style Drill-Down Drawer (< lg ONLY) */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              key="mobile-backdrop"
              style={{ opacity: mobileBackdropOpacity }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => {
                setIsMobileMenuOpen(false);
                setMobileDrillLevel(null);
              }}
              aria-hidden="true"
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs lg:hidden"
            />

            <motion.aside
              key="mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
              drag={prefersReducedMotion ? false : "x"}
              dragConstraints={{ left: 0 }}
              dragElastic={{ left: 0.06, right: 0.35 }}
              dragMomentum={false}
              onDragEnd={handleMobileDrawerDragEnd}
              style={{ x: mobileDrawerX, touchAction: "pan-y" }}
              initial={prefersReducedMotion ? { opacity: 0 } : { x: "100%" }}
              animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: "100%" }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.16 }
                  : { type: "spring", bounce: 0, duration: 0.34 }
              }
              className="fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-[86vw] max-w-[340px] flex-col overflow-hidden bg-white text-[#111111] shadow-2xl lg:hidden"
            >
              {/* Top Bar */}
              <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 px-5 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-3.5">
                <Link
                  href="/"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setMobileDrillLevel(null);
                  }}
                  aria-label="Dreevv Home"
                  className="inline-flex items-center"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/dreevv-logo-dark.png"
                    alt="DREEVV"
                    className="h-[14px] w-auto object-contain"
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setMobileDrillLevel(null);
                  }}
                  aria-label="Close navigation menu"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-neutral-100 active:scale-95"
                >
                  <X className="h-5 w-5" strokeWidth={2} />
                </button>
              </div>

              {/* Accordion Dropdown Menu List */}
              <div className="relative flex flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto overscroll-contain px-5 py-4">
                <nav
                  aria-label="Mobile categories"
                  className="divide-y divide-neutral-100"
                >
                  {(
                    [
                      { id: "new", label: "New", hot: false },
                      { id: "men", label: "Men", hot: false },
                      { id: "women", label: "Women", hot: false },
                      { id: "sale", label: "Sale", hot: true },
                    ] as const
                  ).map((row) => {
                    const isExpanded = mobileDrillLevel === row.id;
                    const subLinks = MOBILE_DRILL_MENUS[row.id].links;

                    return (
                      <div key={row.id} className="py-1">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setMobileDrillLevel((prev) =>
                              prev === row.id ? null : row.id
                            )
                          }
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-3 text-left font-sans text-[20px] font-medium tracking-[-0.015em] transition-colors active:bg-neutral-100 ${
                            isExpanded
                              ? "bg-[#FFF5F6] text-[#E11D2E]"
                              : "text-[#111111] hover:bg-neutral-50"
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <span>{row.label}</span>
                            {row.hot && (
                              <span className="rounded-full bg-[#E11D2E] px-2 py-0.5 font-sans text-[10px] font-bold tracking-[0.06em] text-white uppercase">
                                HOT
                              </span>
                            )}
                          </span>
                          <ChevronRight
                            className={`h-4.5 w-4.5 transition-transform duration-200 ${
                              isExpanded
                                ? "rotate-90 text-[#E11D2E]"
                                : "text-neutral-400"
                            }`}
                            strokeWidth={2}
                          />
                        </button>

                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              key={`mobile-accordion-${row.id}`}
                              initial={
                                prefersReducedMotion
                                  ? { opacity: 0 }
                                  : { height: 0, opacity: 0 }
                              }
                              animate={
                                prefersReducedMotion
                                  ? { opacity: 1 }
                                  : { height: "auto", opacity: 1 }
                              }
                              exit={
                                prefersReducedMotion
                                  ? { opacity: 0 }
                                  : { height: 0, opacity: 0 }
                              }
                              transition={{ duration: 0.22, ease: SLOT_EASE }}
                              className="overflow-hidden"
                            >
                              <ul className="mt-1 mb-2 rounded-xl border border-neutral-100 bg-[#FAFAFB] px-2 py-1">
                                {subLinks.map((subLink, subIdx) => (
                                  <li key={subLink.href + subLink.label}>
                                    <Link
                                      href={subLink.href}
                                      onClick={() => {
                                        setIsMobileMenuOpen(false);
                                        setMobileDrillLevel(null);
                                      }}
                                      className={`flex items-center justify-between rounded-lg px-3 py-2.5 font-sans text-[15px] transition-colors active:bg-white ${
                                        subIdx === 0
                                          ? "font-medium text-[#E11D2E]"
                                          : "font-normal text-[#262626] hover:text-[#111111]"
                                      }`}
                                    >
                                      <span>{subLink.label}</span>
                                      <ChevronRight
                                        className={`h-3.5 w-3.5 ${
                                          subIdx === 0
                                            ? "text-[#E11D2E]"
                                            : "text-neutral-400"
                                        }`}
                                        strokeWidth={2}
                                      />
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </nav>

                {/* Bottom Utility Links */}
                <div className="mt-6 space-y-2 border-t border-neutral-200 pt-5 pb-[env(safe-area-inset-bottom,0px)]">
                  <Link
                    href="/shop"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setMobileDrillLevel(null);
                    }}
                    className="flex h-11 w-full items-center justify-between rounded-full bg-[#111111] px-5 font-sans text-[13px] font-semibold text-white transition-colors hover:bg-[#E11D2E]"
                  >
                    <span>Shop Full Catalog</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={2} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setMobileDrillLevel(null);
                      openCart();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-2 py-2.5 font-sans text-[14px] font-medium text-[#111111] hover:bg-neutral-100"
                  >
                    <span className="flex items-center gap-2.5">
                      <ShoppingBag className="h-4 w-4" strokeWidth={1.8} />
                      <span>Shopping Bag</span>
                    </span>
                    <span className="font-mono text-xs text-neutral-500">
                      {cartCount}
                    </span>
                  </button>
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
