import React, { useState, useMemo, useEffect, useRef, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag, Menu, CheckCircle, X, Lock, Search as SearchIcon, MapPin, Truck, Building2, ChevronDown, MessageCircle, LogIn } from 'lucide-react';
import { Product, CartItem, CheckoutDetails, ViewState, DiscountRule, FacebookConfig, CategoryConfig, Order, ZRExpressConfig, TelegramConfig, ThemeConfig, AdminUser } from './types';
import { ProductCard } from './components/ProductCard';
import { ProductSkeleton } from './components/ProductSkeleton';
import { ProductDetailView } from './components/ProductDetailView';
import { Header } from './components/Header';
import { CartDrawer } from './components/CartDrawer';
// import { CategoryHero } from './components/CategoryHero'; // Removed
import { PWAInstallPrompt } from './components/PWAInstallPrompt';

// Lazy loaded components for performance
const AdminPanel = lazy(() => import('./components/AdminPanel').then(m => ({ default: m.AdminPanel })));
const OrderTracking = lazy(() => import('./components/OrderTracking').then(m => ({ default: m.OrderTracking })));
const SearchOverlay = lazy(() => import('./components/SearchOverlay').then(m => ({ default: m.SearchOverlay })));
const SearchModal = lazy(() => import('./components/SearchModal').then(m => ({ default: m.SearchModal })));

import { initFacebookPixel, trackFacebookEvent } from './services/facebookService';
import { saveOrder, updateOrder } from './services/orderService';
import { LoyaltySuccess } from './components/LoyaltySuccess';
import { PromotionalBanner } from './components/PromotionalBanner';
import { FloatingContactButton } from './components/FloatingContactButton';
import { supabase } from './lib/supabaseClient';
import { getGeminiRecommendations } from './services/geminiService';
import { fetchCatalog, fetchStoreSettings, updateCustomerStats, fetchCustomerByPhone } from './services/dbService';
import { SearchableSelect } from './components/ui/SearchableSelect';
import { calculateDiscount } from './utils/discountUtils';
import {
  getWilayasList,
  getCommunesByWilaya,
  calculateShippingFee,
  fetchStopDesks,
  shipOrderToZR,
  getRateForWilaya,
  getActiveWilayasList
} from './services/zrExpressService';
import { useToast } from './src/context/ToastContext';

// --- Components for Checkout ---

// --- Components for Checkout ---

const DiscountProgressBar = ({ currentCount, rules }: { currentCount: number, rules: DiscountRule[] }) => {
  if (!rules || rules.length === 0) return null;

  const sortedRules = [...rules].sort((a, b) => a.minItems - b.minItems);
  const nextRule = sortedRules.find(r => r.minItems > currentCount);
  const currentRule = [...sortedRules].reverse().find(r => r.minItems <= currentCount);
  const maxRule = sortedRules[sortedRules.length - 1];

  // If we have reached the max rule
  if (!nextRule && currentCount >= maxRule.minItems) {
    return (
      <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 mb-6 shadow-sm animate-pop-in">
        <div className="flex items-center justify-center gap-2 text-emerald-800 font-bold mb-2">
          <CheckCircle size={20} className="text-emerald-500" />
          <span>Bravo ! Vous avez atteint la remise maximale !</span>
        </div>
        <div className="h-2 bg-emerald-100 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: "100%" }}
            className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full"
          />
        </div>
      </div>
    );
  }

  // Calculate progress to next rule
  const target = nextRule ? nextRule.minItems : maxRule.minItems;
  const prevTarget = currentRule ? currentRule.minItems : 0;
  // Simple progress: count / target. 
  // Or relative to previous tier? Let's do absolute for simplicity 0 -> target.
  const progress = Math.min(100, (currentCount / target) * 100);
  const needed = target - currentCount;

  return (
    <div className="bg-white border-2 border-accent-200 rounded-2xl p-4 mb-6 shadow-sm sticky top-[4.5rem] z-40 mx-6 md:mx-0 animate-slide-in">
      <div className="text-center mb-3">
        <span className="text-flora-900 text-lg">Plus que <span className="font-bold text-accent-600 text-xl">{needed}</span> parfum{needed > 1 ? 's' : ''} pour obtenir</span>
        <div className="inline-block bg-emerald-100 px-3 py-1 rounded-full ml-2 transform -rotate-1">
          <span className="text-emerald-800 font-bold text-sm">-{nextRule?.discountAmount.toLocaleString()} DA de remise !</span>
        </div>
      </div>
      <div className="h-3 bg-flora-50 rounded-full overflow-hidden border border-flora-100 relative">
        {/* Confetti or shine effect could go here */}
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ type: "spring", stiffness: 50, damping: 15 }}
          className="h-full bg-gradient-to-r from-accent-300 via-accent-400 to-accent-500 rounded-full shadow-[0_0_10px_rgba(212,175,55,0.5)]"
        />
      </div>
    </div>
  );
};

const FloatingCheckoutButton = ({ count, total, onClick, rules, primaryColor, buttonStyle }: { count: number, total: number, onClick: () => void, rules: DiscountRule[], primaryColor?: string, buttonStyle?: string }) => {
  if (count === 0) return null;

  const sortedRules = [...rules].sort((a, b) => a.minItems - b.minItems);
  const nextRule = sortedRules.find(r => r.minItems > count);
  const needed = nextRule ? nextRule.minItems - count : 0;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[60] md:hidden pointer-events-none flex flex-col items-center">

      {/* Discount Pill */}
      {needed > 0 && (
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full shadow-sm border border-emerald-200 pointer-events-auto backdrop-blur-sm mb-2 animate-bounce-subtle"
        >
          Plus que {needed} parfum{needed > 1 ? 's' : ''} pour {nextRule?.discountAmount} DA de remise !
        </motion.div>
      )}

      <div className="w-full pointer-events-auto bg-white p-4 border-t border-flora-100 shadow-[0_-10px_20px_rgba(0,0,0,0.05)]">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex flex-col min-w-[80px]">
            <span className="text-xs text-gray-500 font-medium">Total ({count} {count > 1 ? 'articles' : 'article'})</span>
            <span className="font-bold text-accent-600 text-lg leading-none">{total.toLocaleString()} DA</span>
          </div>
          <button
            onClick={onClick}
            className="flex-1 bg-emerald-600 text-white py-3.5 px-4 rounded-xl font-bold uppercase tracking-wide hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-lg active:scale-95"
          >
            <ShoppingBag size={18} /> Voir le panier
          </button>
        </div>
      </div>
    </div>
  );
};

const App = () => {
  const [view, setView] = useState<ViewState>('home');
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('est_admin_connecté') === 'true';
  });
  // Delivery method availability
  const [isHomeDeliveryAvailable, setIsHomeDeliveryAvailable] = useState(true);
  const [isDeskDeliveryAvailable, setIsDeskDeliveryAvailable] = useState(true);
  const [activeWilayaMap, setActiveWilayaMap] = useState<Map<number, { isHome: boolean, isDesk: boolean }>>(new Map());
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem('flora_cart');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Sync cart to localStorage so product page and homepage share state
  useEffect(() => {
    localStorage.setItem('flora_cart', JSON.stringify(cartItems));
  }, [cartItems]);

  // Data State
  const [products, setProducts] = useState<Product[]>([]);
  const [discountRules, setDiscountRules] = useState<DiscountRule[]>([]);
  const [categories, setCategories] = useState<CategoryConfig[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Geo Data State for Checkout
  const [shippingFee, setShippingFee] = useState(0);
  const [wilayaOptions, setWilayaOptions] = useState<string[]>([]);
  const [communeOptions, setCommuneOptions] = useState<string[]>([]);
  const [stopDesks, setStopDesks] = useState<Array<{ id: string; name: string }>>([]);

  // Search and Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [modalInitialQuery, setModalInitialQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Tout');
  const [visibleProductCount, setVisibleProductCount] = useState(30);

  const [fbConfig, setFbConfig] = useState<FacebookConfig>({
    pixelId: '',
    accessToken: '',
    enabled: false
  });

  const [zrConfig, setZrConfig] = useState<ZRExpressConfig>({
    apiKey: '',
    tenantId: '',
    enabled: true
  });

  const toast = useToast();

  const [telegramConfig, setTelegramConfig] = useState<TelegramConfig>({
    botToken: '',
    chatIds: [],
    enabled: true
  });

  const [themeConfig, setThemeConfig] = useState<ThemeConfig>({
    heroImage: '',
    promotionalText: 'Bienvenue chez Flora Parfum !',
    isPromotionalTextEnabled: true,
    promotionalTextBackgroundColor: '#1a4133',
    promotionalTextColor: '#ffffff',
    primaryColor: '#1a4133',
    logoUrl: ''
  });

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);


  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [contactConfig, setContactConfig] = useState<import('./types').ContactConfig | undefined>(undefined);
  const [checkoutToggles, setCheckoutToggles] = useState({ commanderEnabled: true, whatsappEnabled: true, quickCheckoutEnabled: true });
  const [passwordInput, setPasswordInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [loginError, setLoginError] = useState('');

  // Scroll Restoration State
  const [savedScrollPosition, setSavedScrollPosition] = useState(0);
  const gridHasAnimated = useRef(false);

  // Checkout State
  const [checkoutDetails, setCheckoutDetails] = useState<CheckoutDetails & {
    deliveryType: 'home' | 'desk',
    stopDeskName?: string,
    address?: string
  }>({
    name: '',
    phone: '',
    state: '', // This will map to Wilaya
    city: '',  // This will map to Commune
    deliveryType: 'home',
    stopDeskName: '',
    address: ''
  });

  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [checkoutOrderId, setCheckoutOrderId] = useState<string | null>(null);
  const [checkoutOrder, setCheckoutOrder] = useState<Order | null>(null); // For handling manual override
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null); // To display on success page

  // Loyalty State
  const [loyaltyDiscount, setLoyaltyDiscount] = useState(0);
  const [usedReward, setUsedReward] = useState<any>(null); // Store the reward object if applied

  // Scroll to top on view change, or to hash target if present
  useEffect(() => {
    if (window.location.hash) {
      const el = document.getElementById(window.location.hash.slice(1));
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 150);
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [view]);

  // Handle browser back/forward button — prevent full page reload
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      const state = e.state;
      if (state && state.view) {
         setView(state.view);
         if (state.view === 'product-detail' && state.productId) {
             const prod = products.find(p => p.id === state.productId);
             if (prod) setSelectedProduct(prod);
         } else {
             setSelectedProduct(null);
         }
         
         if (state.isSearchOpen !== undefined) setIsSearchOpen(state.isSearchOpen);
         if (state.modalInitialQuery !== undefined) setModalInitialQuery(state.modalInitialQuery);
         if (state.searchQuery !== undefined) setSearchQuery(state.searchQuery);
         if (state.activeCategory !== undefined) setActiveCategory(state.activeCategory);
         
         if (state.scrollY !== undefined) {
             requestAnimationFrame(() => {
                window.scrollTo({ top: state.scrollY, behavior: 'instant' });
             });
         }
      } else {
        // Fallback for initial load or manual navigation
        if (!window.location.pathname.includes('product.html')) {
          setView('home');
          setSelectedProduct(null);
          setIsSearchOpen(false);
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [products]);

  // Inject theme CSS custom properties
  useEffect(() => {
    const root = document.documentElement;
    if (themeConfig.primaryColor) root.style.setProperty('--color-primary', themeConfig.primaryColor);
    if (themeConfig.secondaryColor) root.style.setProperty('--color-secondary', themeConfig.secondaryColor);
    if (themeConfig.contactButtonColor) root.style.setProperty('--color-contact-btn', themeConfig.contactButtonColor);
    const radiusMap = { rounded: '0.75rem', pill: '9999px', sharp: '0.25rem' };
    root.style.setProperty('--btn-radius', radiusMap[themeConfig.buttonStyle || 'pill']);
  }, [themeConfig]);

  // 1. Load Data from DB (Incremental)
  useEffect(() => {
    const initData = async () => {
      setIsLoading(true);
      try {
        // Phase 1: Quick load of first 6 products AND store settings (for hero image)
        const [catalogData, settings] = await Promise.all([
          fetchCatalog(6),
          fetchStoreSettings()
        ]);
        
        const { products: initialProducts, categories, discountRules } = catalogData;
        
        // Apply settings immediately
        if (settings.zrConfig) setZrConfig(prev => ({ ...prev, ...settings.zrConfig }));
        if (settings.fbConfig) setFbConfig(prev => ({ ...prev, ...settings.fbConfig }));
        if (settings.telegramConfig) setTelegramConfig(prev => ({ ...prev, ...settings.telegramConfig }));
        if (settings.themeConfig) setThemeConfig(prev => ({ ...prev, ...settings.themeConfig }));
        if (settings.contactConfig) setContactConfig(prev => ({ ...prev, ...settings.contactConfig }));
        if (settings.checkout_toggles) setCheckoutToggles(prev => ({ ...prev, ...settings.checkout_toggles }));

        setCategories(categories);
        setDiscountRules(discountRules);
        
        const activeInitial = initialProducts.filter(p => p.isActive !== false);
        setProducts(activeInitial);
        
        // Mark loading as false as soon as we have the essential layout data
        setIsLoading(false);

        // Phase 2: Load the complete catalog in the background to ensure data integrity
        // Fetching all products guarantees stable ordering and no duplicates
        fetchCatalog().then(({ products: allProducts }) => {
          const activeAll = allProducts.filter(p => p.isActive !== false);
          if (activeAll.length > 0) {
            setProducts(activeAll);
          }
        }).catch(err => {
          console.error("Background fetch failed:", err);
        });
      } catch (err) {
        console.error("Failed to load catalog:", err);
        setIsLoading(false);
      }
    };

    initData();
  }, []);

  // Auto-subscribe storefront visitors for promotional push notifications (no user_id)
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;

    const autoSubscribe = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');

        // If permission not decided yet, request it
        let permission = Notification.permission;
        if (permission === 'default') {
          permission = await Notification.requestPermission();
        }
        if (permission !== 'granted') return;

        let subscription = await registration.pushManager.getSubscription();
        if (!subscription) {
          const VAPID_KEY = 'BMwS76hUIoV1_gSg0-M-tn-VH_20Gitd1qGgZ5XijPFaSXHi_0ZEmfS5ST2s1NAWl1zSb4BJn8FzhruH0kd4DO4';
          const padding = '='.repeat((4 - VAPID_KEY.length % 4) % 4);
          const base64 = (VAPID_KEY + padding).replace(/\-/g, '+').replace(/_/g, '/');
          const rawData = window.atob(base64);
          const key = new Uint8Array(rawData.length);
          for (let i = 0; i < rawData.length; ++i) key[i] = rawData.charCodeAt(i);

          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: key
          });
        }

        // Save without user_id (storefront visitor)
        await supabase.from('push_subscriptions').upsert(
          { subscription, user_agent: navigator.userAgent },
          { onConflict: 'subscription' }
        );
      } catch (e) {
        // Silent fail — this is optional for visitors
      }
    };

    autoSubscribe();
  }, []);

  // Update recommendations whenever cart or products change
  useEffect(() => {
    if (products.length === 0) return;

    // Seed product for recommendations: Last item in cart, or first product if cart is empty
    const seedProduct = cartItems.length > 0
      ? cartItems[cartItems.length - 1]
      : (products.find(p => p.categories.includes('Best-Seller')) || products[0]);

    const currentIds = cartItems.map(i => i.id);

    // Call service to get recommendations
    getGeminiRecommendations(currentIds, seedProduct, products).then(recs => {
      setRecommendations(recs);
    });
  }, [cartItems, products]);

  // Initial load of Wilayas
  useEffect(() => {
    const loadWilayas = async () => {
      // Use getActiveWilayasList to filter active ones only
      const wilayas = await getActiveWilayasList();
      setWilayaOptions(wilayas.map(w => w.display));

      const configMap = new Map<number, { isHome: boolean, isDesk: boolean }>();
      wilayas.forEach(w => {
        configMap.set(w.code, { isHome: w.isHomeActive, isDesk: w.isDeskActive });
      });
      setActiveWilayaMap(configMap);
    };
    loadWilayas();
  }, []);

  // --- Persistent Admin Session ---
  useEffect(() => {
    const checkSession = async () => {
      console.log("[Auth] Checking session...");
      const { data: { session } } = await supabase.auth.getSession();

      if (session) {
        console.log("[Auth] Session found for:", session.user.email);
        const adminUser: AdminUser = {
          id: session.user.id,
          username: session.user.email || '',
          role: session.user.user_metadata?.role || 'staff',
          name: session.user.user_metadata?.full_name || session.user.email || 'Admin',
        };
        setIsAuthenticated(true);
        setCurrentUser(adminUser);

        // Don't auto-redirect to admin view on every refresh
        // The user should land on the home page by default
        const wasAdmin = localStorage.getItem('est_admin_connecté') === 'true';
        if (wasAdmin) {
          console.log("[Auth] Admin session detected.");
        }
      } else {
        console.log("[Auth] No active session found.");
      }
    };

    checkSession();

    // Écouter les changements d'état d'authentification
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log("[Auth] Event:", event);
      if (session) {
        const adminUser: AdminUser = {
          id: session.user.id,
          username: session.user.email || '',
          role: session.user.user_metadata?.role || 'staff',
          name: session.user.user_metadata?.full_name || session.user.email || 'Admin',
        };
        setIsAuthenticated(true);
        setCurrentUser(adminUser);
        localStorage.setItem('est_admin_connecté', 'true');
      } else if (event === 'SIGNED_OUT') {
        setIsAuthenticated(false);
        setCurrentUser(null);
        localStorage.removeItem('est_admin_connecté');
        setView('home');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Rediriger automatiquement du login vers l'admin si authentifié
  useEffect(() => {
    if (view === 'login' && isAuthenticated) {
      console.log("[Auth] User is already authenticated, skipping login screen.");
      setView('admin');
    }
  }, [view, isAuthenticated]);

  // Fetch Stop Desks when Wilaya changes
  useEffect(() => {
    const loadStopDesks = async () => {
      if (checkoutDetails.state) {
        let code = 0;
        if (checkoutDetails.state.includes('-')) {
          code = parseInt(checkoutDetails.state.split('-')[0].trim());
        }

        // If we found a code, fetch desks
        if (code > 0) {
          const desks = await fetchStopDesks(code);
          setStopDesks(desks);
        } else {
          setStopDesks([]);
        }
      } else {
        setStopDesks([]);
      }
    };
    loadStopDesks();
  }, [checkoutDetails.state]);

  // Update Communes and Rate when Wilaya changes
  useEffect(() => {
    const updateLocationData = async () => {
      if (checkoutDetails.state) {
        // 1. Fetch Communes
        const wilayaName = checkoutDetails.state.includes('-')
          ? checkoutDetails.state.split('-')[1].trim()
          : checkoutDetails.state;

        const communes = await getCommunesByWilaya(wilayaName);
        setCommuneOptions(communes.map(c => c.name));

        // Reset commune if wilaya changes
        if (!communes.find(c => c.name === checkoutDetails.city)) {
          setCheckoutDetails(prev => ({ ...prev, city: '' }));
        }

        // 2. Fetch Rate & Update Fee
        const wilayaCode = checkoutDetails.state.includes('-')
          ? parseInt(checkoutDetails.state.split('-')[0].trim())
          : 0;

        if (wilayaCode > 0) {
          // Check method availability
          const config = activeWilayaMap.get(wilayaCode);
          if (config) {
            setIsHomeDeliveryAvailable(config.isHome);
            setIsDeskDeliveryAvailable(config.isDesk);

            // Auto-switch if current method is unavailable
            setCheckoutDetails(prev => {
              if (prev.deliveryType === 'home' && !config.isHome && config.isDesk) {
                return { ...prev, deliveryType: 'desk' };
              }
              if (prev.deliveryType === 'desk' && !config.isDesk && config.isHome) {
                return { ...prev, deliveryType: 'home' };
              }
              return prev;
            });
          }

          const rate = await getRateForWilaya(wilayaCode);
          if (rate) {
            // Re-calculate based on potentially new delivery type (effect dependency might need care, 
            // but effectively we want the fee for the CURRENT type)
            // Note: If we just switched type above, setCheckoutDetails is async, so 'checkoutDetails.deliveryType' 
            // might be stale here. But the next render will trigger this effect again? 
            // No, deliveryType is not a dependency of this effect.
            // So we need to be careful.

            // However, we can use the determined type:
            let type = checkoutDetails.deliveryType;
            if (config) {
              if (type === 'home' && !config.isHome && config.isDesk) type = 'desk';
              else if (type === 'desk' && !config.isDesk && config.isHome) type = 'home';
            }

            const newFee = type === 'home' ? rate.home : rate.desk;
            setShippingFee(newFee);
          }
        }
      } else {
        setCommuneOptions([]);
        setShippingFee(0);
      }
    };
    updateLocationData();
  }, [checkoutDetails.state, checkoutDetails.deliveryType]);

  const totalCartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  // Calculate Totals using Utility
  const subtotal = cartItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const discount = calculateDiscount(cartItems, discountRules);
  const total = subtotal - discount;

  // Fetch Customer Loyalty on Phone Change
  useEffect(() => {
    const checkLoyalty = async () => {
      // Basic validation for phone length (e.g. 10 digits for Algeria)
      const phone = checkoutDetails.phone.replace(/\D/g, '');
      if (phone.length >= 10) {
        const customer = await fetchCustomerByPhone(phone);
        if (customer && customer.nextReward) {
          // Apply Reward
          const reward = customer.nextReward;
          if (reward.type === 'fixed') {
            setLoyaltyDiscount(reward.value);
            setUsedReward(reward);
            toast.success(`Félicitations ! Vous avez une remise de fidélité de ${reward.value} DA !`);
          } else if (reward.type === 'percentage') {
            // Calculate percentage logic if needed, relative to subtotal?
            // For now assume fixed as per plan/defaults.
            // If percentage: (subtotal * reward.value / 100)
            const val = Math.floor((subtotal * reward.value) / 100);
            setLoyaltyDiscount(val);
            setUsedReward(reward);
            toast.success(`Félicitations ! Vous avez une remise de fidélité de ${reward.value}% !`);
          }
        } else {
          setLoyaltyDiscount(0);
          setUsedReward(null);
        }
      } else {
        setLoyaltyDiscount(0);
        setUsedReward(null);
      }
    };

    // Debounce slightly
    const timer = setTimeout(checkLoyalty, 500);
    return () => clearTimeout(timer);
  }, [checkoutDetails.phone, subtotal]);

  // Fetch orders from Supabase when entering Admin View
  useEffect(() => {
    if (view === 'admin' && isAuthenticated) {
      const fetchOrders = async () => {
        const { data, error } = await supabase
          .from('orders')
          .select('*')
          .is('deleted_at', null)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error fetching orders:', error);
        } else if (data) {
          // Map snake_case from DB to CamelCase for App
          const mappedOrders: Order[] = data.map(o => ({
            id: o.id,
            customerName: o.customer_name,
            customerPhone: o.customer_phone,
            customerCity: o.customer_city,
            customerState: o.customer_state,
            items: o.items, // JSONB structure in DB matches CartItem[]
            total: o.total,
            status: o.status,
            date: o.date,
            trackingNumber: o.tracking_number,
            zrParcelId: o.zr_parcel_id
          }));
          setOrders(mappedOrders);
        }
      };
      fetchOrders();
    }
  }, [view, isAuthenticated]);

  // --- Notification Logic for Logged-in Users ---
  useEffect(() => {
    if (!isAuthenticated) return;

    // 1. Request Permission
    if ('Notification' in window) {
      if (Notification.permission !== 'granted' && Notification.permission !== 'denied') {
        Notification.requestPermission();
      }
    }

    // 2. Setup Realtime Listener
    const channel = supabase
      .channel('public:orders')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders' },
        (payload) => {
          console.log('New Order Received!', payload);
          // Cast to any because payload.new is the raw DB row (snake_case)
          const newOrderDB = payload.new as any;

          // Play Sound
          const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
          audio.play().catch(e => console.error("Audio play failed", e));

          // Show Notification
          if ('Notification' in window && Notification.permission === 'granted') {
            const notification = new Notification('Nouvelle Commande ! 🛍️', {
              body: `Commande de ${newOrderDB.total} DA par ${newOrderDB.customer_name || 'Client'}`,
              icon: '/pwa-192x192.png',
              tag: 'new-order'
            });
            notification.onclick = () => {
              window.location.href = '/?view=login';
            };
          }

          // Refresh orders list if in admin view
          if (view === 'admin') {
            toast.success(`Nouvelle commande de ${newOrderDB.customer_name}!`);

            const mappedOrder: Order = {
              id: newOrderDB.id,
              customerName: newOrderDB.customer_name,
              customerPhone: newOrderDB.customer_phone,
              customerCity: newOrderDB.customer_city,
              customerState: newOrderDB.customer_state,
              items: newOrderDB.items,
              total: newOrderDB.total,
              status: newOrderDB.status,
              date: newOrderDB.date,
              trackingNumber: newOrderDB.tracking_number,
              zrParcelId: newOrderDB.zr_parcel_id
            };
            setOrders(prev => [mappedOrder, ...prev]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isAuthenticated, view, toast]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (fbConfig.enabled && fbConfig.pixelId) {
      // Retarder le chargement du Pixel de 3 secondes pour ne pas bloquer l'affichage
      timer = setTimeout(() => {
        initFacebookPixel(fbConfig.pixelId);
      }, 3000);
    }
    return () => clearTimeout(timer);
  }, [fbConfig.pixelId, fbConfig.enabled]);

  useEffect(() => {
    // Si on est déjà authentifié, on ne touche pas à la vue login via URL
    if (isAuthenticated) return;

    const params = new URLSearchParams(window.location.search);
    // Hidden Route Check
    if (window.location.pathname === '/loginflora') {
      setView('login');
    }
    // Legacy support or if you want to keep the param
    if (params.get('admin') === 'true' || params.get('view') === 'login') {
      setView('login');
      window.history.replaceState({}, '', '/');
    }
    if (params.get('view') === 'tracking') {
      setView('tracking');
      window.history.replaceState({}, '', '/');
    }

    // Handle Search View
    const searchQueryParam = params.get('q');
    const isSearch = params.get('search') === 'true';
    if (searchQueryParam || isSearch) {
      setIsSearchOpen(true);
      // Remove params to clean URL? Optional.
    }

    // Handle checkout redirect from product page
    if (params.get('checkout') === 'true') {
      setView('checkout');
      // Clean URL
      const newUrl = window.location.pathname;
      window.history.replaceState({}, '', newUrl);
    }
    const orderId = params.get('checkoutOrderId')?.trim();
    if (orderId) {
      setCheckoutOrderId(orderId);
      // Fetch order details
      const loadOrder = async () => {
        const { data, error } = await supabase
          .from('orders')
          .select('*')
          .eq('id', orderId)
          .single();

        if (data && !error) {
          // 1. One-time link check
          // 1. One-time link check
          const s = data.status?.toLowerCase() || '';
          if (s !== 'pending' && s !== 'ajouté') {
            alert('Ce lien de paiement n\'est plus valide (commande déjà traitée).');
            setCheckoutOrderId(null);
            // removing query param
            const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
            window.history.pushState({ path: newUrl }, '', newUrl);
            return;
          }

          // Map snake_case to CamelCase (manually since we know the shape)
          const loadedOrder: Order = {
            id: data.id,
            customerName: data.customer_name,
            customerPhone: data.customer_phone,
            customerCity: data.customer_city,
            customerState: data.customer_state,
            items: data.items,
            total: data.total,
            status: data.status,
            date: data.date,
            trackingNumber: data.tracking_number,
            zrParcelId: data.zr_parcel_id
          };

          setCheckoutOrder(loadedOrder);

          // Populate Cart
          const items = loadedOrder.items || [];
          setCartItems(items);

          // Infer Delivery Details
          let deliveryType: 'home' | 'desk' = 'home';
          let stopDeskName = '';
          let city = '';

          // Simple heuristic or just use stored values
          if (loadedOrder.customerCity && (loadedOrder.customerCity.toLowerCase().includes('bureau') || loadedOrder.customerCity.toLowerCase().includes('hub'))) {
            deliveryType = 'desk';
            stopDeskName = loadedOrder.customerCity;
          } else {
            deliveryType = 'home';
            city = loadedOrder.customerCity;
          }

          // Populate Checkout Details
          setCheckoutDetails(prev => ({
            ...prev,
            name: loadedOrder.customerName || '',
            phone: loadedOrder.customerPhone || '',
            state: loadedOrder.customerState || '',
            deliveryType: deliveryType,
            stopDeskName: stopDeskName,
            city: city,
          }));

          setView('checkout');
        } else {
          console.error("Order load error:", error);
          alert("Commande introuvable ou erreur de chargement. Vérifiez le lien.");
        }
      };
      loadOrder();
    }
  }, [isAuthenticated]);




  // Manual Order Override Logic for Master Checkout
  // If checkoutOrderId is present, we use the order's total directly
  // Otherwise, we calculate based on cart
  const grandTotal = checkoutOrder ? checkoutOrder.total : Math.max(0, total + shippingFee - loyaltyDiscount);
  const totalQty = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  // Handlers
  const handleProductClick = (product: Product) => {
    // Save current scroll position before navigating
    setSavedScrollPosition(window.scrollY);
    
    // Save current state to history BEFORE navigating
    window.history.replaceState({
      view: view,
      isSearchOpen: isSearchOpen,
      modalInitialQuery: modalInitialQuery,
      searchQuery: searchQuery,
      activeCategory: activeCategory,
      scrollY: window.scrollY
    }, '', window.location.pathname + window.location.search);

    setSelectedProduct(product);
    setView('product-detail');
    // Push a new history entry so the browser back button returns to home without a full reload
    window.history.pushState({ view: 'product-detail', productId: product.id }, '', `/product.html?id=${encodeURIComponent(product.id)}`);
    // Scroll to top for the detail view instantly, overriding smooth scroll
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleQuickCheckout = async (items: CartItem[], total: number, loyaltyDiscount: number = 0, usedReward: any = null) => {
    // Basic validation
    if (!checkoutDetails.name || !checkoutDetails.phone || !checkoutDetails.state) {
      toast.error("Veuillez remplir les informations de livraison.");
      return;
    }
    if (!isValidPhone(checkoutDetails.phone)) {
      toast.error("Numéro invalide. Le téléphone doit commencer par 05, 06 ou 07 et contenir 10 chiffres.");
      return;
    }

    const newOrder: Order = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: checkoutDetails.name,
      customerPhone: checkoutDetails.phone,
      customerCity: checkoutDetails.deliveryType === 'home' ? checkoutDetails.city : checkoutDetails.stopDeskName || '',
      customerState: checkoutDetails.state,
      customerAddress: checkoutDetails.address,
      deliveryType: checkoutDetails.deliveryType,
      stopDeskName: checkoutDetails.stopDeskName,
      items: items,
      total: total,
      date: new Date().toISOString(),
      status: 'Pending',
      usedReward: usedReward,
      loyaltyDiscount: loyaltyDiscount,
      hubId: checkoutDetails.hubId
    };

    setOrders(prev => [newOrder, ...prev]);

    // For desk delivery logic
    let stopDeskId = '';
    // Stop desk ID lookup removed as we don't have static list.
    // Stop desk ID lookup removed as we don't have static list.
    // We will rely on name passing.

    const zrDeliveryType = checkoutDetails.deliveryType === 'home' ? 'home' : 'pickup-point';
    saveOrder(newOrder, zrDeliveryType, stopDeskId);

    // Update customer stats for loyalty
    updateCustomerStats({ name: checkoutDetails.name, phone: checkoutDetails.phone, total: total });

    trackFacebookEvent('Purchase', {
      content_ids: items.map(i => i.id),
      content_type: 'product',
      value: total,
      currency: 'DZD',
      num_items: items.reduce((acc, i) => acc + i.quantity, 0)
    }, fbConfig, {
      firstName: checkoutDetails.name.split(' ')[0],
      phone: checkoutDetails.phone,
      city: checkoutDetails.city,
      state: checkoutDetails.state
    });

    setView('success');
    setConfirmedOrder(newOrder);
    setCheckoutDetails({ ...checkoutDetails, name: '', phone: '' }); // Reset partial
  };

  const handleQuickWhatsAppCheckout = (items: CartItem[], total: number, loyaltyDiscount: number = 0, usedReward: any = null) => {
    if (!checkoutDetails.name || !checkoutDetails.phone || !checkoutDetails.state) {
      toast.error("Veuillez remplir les informations de livraison.");
      return;
    }
    if (!isValidPhone(checkoutDetails.phone)) {
      toast.error("Numéro invalide. Le téléphone doit commencer par 05, 06 ou 07 et contenir 10 chiffres.");
      return;
    }

    const newOrder: Order = {
      id: `ORD-WA-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: checkoutDetails.name,
      customerPhone: checkoutDetails.phone,
      customerCity: checkoutDetails.deliveryType === 'home' ? checkoutDetails.city : checkoutDetails.stopDeskName || '',
      customerState: checkoutDetails.state,
      customerAddress: checkoutDetails.address,
      deliveryType: checkoutDetails.deliveryType,
      stopDeskName: checkoutDetails.stopDeskName,
      items: items,
      total: total,
      date: new Date().toISOString(),
      status: 'Pending',
      usedReward: usedReward,
      loyaltyDiscount: loyaltyDiscount,
      hubId: checkoutDetails.hubId
    };

    setOrders(prev => [newOrder, ...prev]);
    const zrDeliveryType = checkoutDetails.deliveryType === 'home' ? 'home' : 'pickup-point';
    saveOrder(newOrder, zrDeliveryType);
    updateCustomerStats({ name: checkoutDetails.name, phone: checkoutDetails.phone, total: total });

    trackFacebookEvent('Purchase', {
      content_ids: items.map(i => i.id),
      content_type: 'product',
      value: total,
      currency: 'DZD',
      num_items: items.reduce((acc, i) => acc + i.quantity, 0)
    }, fbConfig, {
      firstName: checkoutDetails.name.split(' ')[0],
      phone: checkoutDetails.phone,
      city: checkoutDetails.city,
      state: checkoutDetails.state
    });

    // Build WhatsApp message
    const itemsList = items.map(i => `- ${i.quantity}x ${i.name} (${i.price.toLocaleString()} DA)`).join('\n');
    const subtotal = items.reduce((acc, i) => acc + (i.price * i.quantity), 0);
    const discount = calculateDiscount(items, discountRules);
    const shipping = total - (subtotal - discount - loyaltyDiscount);

    let msg = `Bonjour, Je veux commander,\n\n`;
    msg += `👤 *Informations Client*\n`;
    msg += `Nom: ${checkoutDetails.name}\n`;
    msg += `Tél: ${checkoutDetails.phone}\n`;
    msg += `Wilaya: ${checkoutDetails.state}\n`;

    if (checkoutDetails.deliveryType === 'home') {
      msg += `Type: À Domicile 🏠\n`;
      msg += `Commune: ${checkoutDetails.city}\n`;
      if (checkoutDetails.address) msg += `Adresse: ${checkoutDetails.address}\n`;
    } else {
      msg += `Type: Bureau ZR Express 🏢\n`;
      msg += `Bureau: ${checkoutDetails.stopDeskName}\n`;
    }

    msg += `\n🛒 *Commande*\n${itemsList}\n`;
    msg += `\n💰 *Total*\n`;
    msg += `Sous-total: ${subtotal.toLocaleString()} DA\n`;
    if (discount > 0) msg += `Remise: -${discount.toLocaleString()} DA\n`;
    if (loyaltyDiscount > 0) msg += `Fidélité: -${loyaltyDiscount.toLocaleString()} DA\n`;
    msg += `Livraison: ${shipping > 0 ? shipping + ' DA' : 'Gratuite'}\n`;
    msg += `*Total: ${total.toLocaleString()} DA*`;

    const url = `https://wa.me/213795553347?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');

    setView('success');
    setConfirmedOrder(newOrder);
    setCartItems([]);
  };
  const handleAddToCart = async (product: Product, openCart = false) => {
    let newCart: CartItem[] = [];
    setCartItems(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        newCart = prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      } else {
        newCart = [...prev, { ...product, quantity: 1 }];
      }
      return newCart;
    });

    if (openCart) setIsCartOpen(true);

    trackFacebookEvent('AddToCart', {
      content_name: product.name,
      content_ids: [product.id],
      content_type: 'product',
      value: product.price,
      currency: 'DZD'
    }, fbConfig);
  };

  const handleUpdateQuantity = (id: string, delta: number) => {
    setCartItems(prev => {
      const next = prev.map(item => {
        if (item.id === id) {
          return { ...item, quantity: Math.max(1, item.quantity + delta) };
        }
        return item;
      });
      return next;
    });
  };

  const handleRemoveFromCart = (id: string) => {
    setCartItems(prev => prev.filter(item => item.id !== id));
  };

  const handleBuyNow = (product: Product) => {
    handleAddToCart(product, true);
  };

  const isValidPhone = (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    return digits.length === 10 && /^0[567]/.test(digits);
  };

  const validateCheckout = () => {
    if (!checkoutDetails.name || !checkoutDetails.phone || !checkoutDetails.state) return false;
    if (!isValidPhone(checkoutDetails.phone)) return false;
    if (checkoutDetails.deliveryType === 'home' && !checkoutDetails.city) return false;
    if (checkoutDetails.deliveryType === 'desk' && !checkoutDetails.stopDeskName) return false;
    return true;
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPhone(checkoutDetails.phone)) {
      toast.error("Numéro invalide. Le téléphone doit commencer par 05, 06 ou 07 et contenir 10 chiffres.");
      return;
    }
    if (!validateCheckout()) {
      toast.error("Veuillez remplir tous les champs obligatoires.");
      return;
    }

    if (checkoutOrderId) {
      // Update existing order
      try {
        await updateOrder(checkoutOrderId, {
          customerName: checkoutDetails.name,
          customerPhone: checkoutDetails.phone,
          customerCity: checkoutDetails.deliveryType === 'home' ? checkoutDetails.city : checkoutDetails.stopDeskName || '',
          customerState: checkoutDetails.state,
          items: cartItems,
          total: grandTotal
        });

        // Fire Pixel
        trackFacebookEvent('Purchase', {
          content_ids: cartItems.map(i => i.id),
          content_type: 'product',
          value: grandTotal,
          currency: 'DZD',
          num_items: totalQty
        }, fbConfig, {
          firstName: checkoutDetails.name.split(' ')[0],
          phone: checkoutDetails.phone,
          city: checkoutDetails.city,
          state: checkoutDetails.state
        });

        const updatedOrder: Order = {
          id: checkoutOrderId,
          customerName: checkoutDetails.name,
          customerPhone: checkoutDetails.phone,
          customerCity: checkoutDetails.deliveryType === 'home' ? checkoutDetails.city : checkoutDetails.stopDeskName || '',
          customerState: checkoutDetails.state,
          customerAddress: checkoutDetails.address,
          deliveryType: checkoutDetails.deliveryType,
          stopDeskName: checkoutDetails.stopDeskName,
          items: cartItems,
          total: grandTotal,
          date: new Date().toISOString(),
          status: 'Pending'
        };
        setConfirmedOrder(updatedOrder);

        setView('success');
        setIsCartOpen(false);
        setCartItems([]);
        setCheckoutOrderId(null); // Clear ID
      } catch (err) {
        console.error("Failed to update order:", err);
        toast.error("Une erreur est survenue lors de la mise à jour de la commande.");
      }
      return;
    }

    const newOrder: Order = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: checkoutDetails.name,
      customerPhone: checkoutDetails.phone,
      customerCity: checkoutDetails.deliveryType === 'home' ? checkoutDetails.city : checkoutDetails.stopDeskName || '',
      customerState: checkoutDetails.state,
      customerAddress: checkoutDetails.address,
      deliveryType: checkoutDetails.deliveryType,
      stopDeskName: checkoutDetails.stopDeskName,
      items: [...cartItems],
      total: grandTotal,
      date: new Date().toISOString(),
      status: 'Pending',
      usedReward: usedReward,
      loyaltyDiscount: loyaltyDiscount,
      hubId: checkoutDetails.hubId
    };

    // Update local state for immediate feedback, but real source of truth for admin is Supabase
    setOrders(prev => [newOrder, ...prev]);

    // For desk delivery, find the ID of the selected bureau
    let stopDeskId = '';
    // Stop desk lookup removed
    // if (checkoutDetails.deliveryType === 'desk' && checkoutDetails.stopDeskName) {
    //   if (currentRate && currentRate.stopDeskObjects) { ... }
    // }

    const zrDeliveryType = checkoutDetails.deliveryType === 'home' ? 'home' : 'pickup-point';
    saveOrder(newOrder, zrDeliveryType, stopDeskId);

    trackFacebookEvent('Purchase', {
      content_ids: cartItems.map(i => i.id),
      content_type: 'product',
      value: grandTotal,
      currency: 'DZD',
      num_items: totalQty
    }, fbConfig, {
      firstName: checkoutDetails.name.split(' ')[0],
      phone: checkoutDetails.phone,
      city: checkoutDetails.city,
      state: checkoutDetails.state
    });

    setConfirmedOrder(newOrder);
    setView('success');
    setIsCartOpen(false);
    setCartItems([]);
  };

  const handleWhatsAppCheckout = () => {
    if (!validateCheckout()) {
      toast.error("Veuillez remplir tous les champs obligatoires avant de continuer sur WhatsApp.");
      return;
    }

    // Register Order in System (Local + Supabase + Google Sheets)
    const newOrder: Order = {
      id: `ORD-WA-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: checkoutDetails.name,
      customerPhone: checkoutDetails.phone,
      customerCity: checkoutDetails.deliveryType === 'home' ? checkoutDetails.city : checkoutDetails.stopDeskName || '',
      customerState: checkoutDetails.state,
      customerAddress: checkoutDetails.address,
      deliveryType: checkoutDetails.deliveryType,
      stopDeskName: checkoutDetails.stopDeskName,
      items: [...cartItems],
      total: grandTotal,
      date: new Date().toISOString(),
      status: 'Pending',
      usedReward: usedReward,
      loyaltyDiscount: loyaltyDiscount,
      hubId: checkoutDetails.hubId
    };

    setOrders(prev => [newOrder, ...prev]);
    const zrDeliveryType = checkoutDetails.deliveryType === 'home' ? 'home' : 'pickup-point';
    saveOrder(newOrder, zrDeliveryType);

    // Update customer stats for loyalty
    updateCustomerStats({ name: checkoutDetails.name, phone: checkoutDetails.phone, total: grandTotal });

    // Track Pixel Event
    trackFacebookEvent('Purchase', {
      content_ids: cartItems.map(i => i.id),
      content_type: 'product',
      value: grandTotal,
      currency: 'DZD',
      num_items: totalQty
    }, fbConfig, {
      firstName: checkoutDetails.name.split(' ')[0],
      phone: checkoutDetails.phone,
      city: checkoutDetails.city,
      state: checkoutDetails.state
    });

    // Prepare WhatsApp Message
    const itemsList = cartItems.map(i => `- ${i.quantity}x ${i.name} (${i.price.toLocaleString()} DA)`).join('\n');

    let msg = `Bonjour, Je veux commander,\n\n`;
    msg += `👤 *Informations Client*\n`;
    msg += `Nom: ${checkoutDetails.name}\n`;
    msg += `Tél: ${checkoutDetails.phone}\n`;
    msg += `Wilaya: ${checkoutDetails.state}\n`;

    if (checkoutDetails.deliveryType === 'home') {
      msg += `Type: À Domicile 🏠\n`;
      msg += `Commune: ${checkoutDetails.city}\n`;
      if (checkoutDetails.address) msg += `Adresse: ${checkoutDetails.address}\n`;
    } else {
      msg += `Type: Bureau ZR Express 🏢\n`;
      msg += `Bureau: ${checkoutDetails.stopDeskName}\n`;
    }

    msg += `\n🛒 *Commande*\n${itemsList}\n`;
    msg += `\n💰 *Total*\n`;
    msg += `Sous-total: ${subtotal.toLocaleString()} DA\n`;
    if (discount > 0) msg += `Remise: -${discount.toLocaleString()} DA\n`;
    msg += `Livraison: ${shippingFee > 0 ? shippingFee + ' DA' : 'Gratuite'}\n`;
    msg += `*Total: ${grandTotal.toLocaleString()} DA*`;

    // Open WhatsApp
    const url = `https://wa.me/213795553347?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');

    // Clear Cart and Show Success
    setView('success');
    setIsCartOpen(false);
    setCartItems([]);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: usernameInput.trim(),
        password: passwordInput.trim(),
      });
      if (error || !data.session) {
        setLoginError('Identifiants incorrects');
        return;
      }
      const adminUser: AdminUser = {
        username: data.session.user.email || '',
        role: 'admin',
        name: data.session.user.user_metadata?.full_name || data.session.user.email || 'Admin',
      };
      setIsAuthenticated(true);
      setCurrentUser(adminUser);
      setView('admin');
      setLoginError('');
      // Enregistrer la note pour la session persistante
      localStorage.setItem('est_admin_connecté', 'true');
    } catch (err) {
      console.error(err);
      setLoginError('Erreur de connexion');
    }
  };

  const orderedCategoryNames = useMemo(() =>
    ['Tout', ...[...categories].sort((a, b) => a.order - b.order).map(c => c.name)],
    [categories]
  );

  const filteredProducts = useMemo(() => products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.categories.some(c => c.toLowerCase().includes(searchQuery.toLowerCase())) ||
      p.notes.some(n => n.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = activeCategory === 'Tout' || p.categories.includes(activeCategory);
    return matchesSearch && matchesCategory;
  }), [products, searchQuery, activeCategory]);

  return (
    <>
      <div className="min-h-screen bg-flora-50 flex flex-col w-full">

        {view !== 'success' && (
          <Header
            cartCount={totalCartCount}
            isMobileMenuOpen={isMobileMenuOpen}
            setIsMobileMenuOpen={setIsMobileMenuOpen}
            themeConfig={themeConfig}
            onCartClick={() => setIsCartOpen(true)}
            onSearchClick={() => {
              setModalInitialQuery('');
              setIsSearchOpen(true);
            }}
            isAdminView={view === 'admin'}
            isLoginView={view === 'login'}
          />
        )}

        <main className="flex-1 w-full max-w-7xl mx-auto">
          {view === 'home' && (
            <div className="pb-48 animate-fade-in space-y-4">

              <div className="px-6 mt-4">

                {/* Promotional Banner Removed from here, moved to Header */}


                {/* Hero Image / Skeleton */}
                <div className="w-full h-48 md:h-64 rounded-3xl overflow-hidden mb-6 shadow-lg bg-gray-100 relative">
                  {themeConfig.heroImage ? (
                    <motion.img 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      src={themeConfig.heroImage} 
                      alt="Hero" 
                      className="w-full h-full object-cover" 
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-200 animate-pulse flex items-center justify-center">
                       <span className="text-gray-400 text-xs uppercase tracking-widest font-bold">Flora Parfum</span>
                    </div>
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-sans font-bold text-flora-900 mb-2">Découvrez nos catégories de produits !</h2>
                </div>
              </div>



              <div className="px-6">
                <div id="main-search-container" className="relative z-50">
                  <Suspense fallback={<div className="h-12 bg-white/50 animate-pulse rounded-xl" />}>
                    <SearchOverlay
                      products={products.filter(p => p.isActive !== false)}
                      onProductClick={handleProductClick}
                      onShowAllResults={(query) => {
                        setModalInitialQuery(query || '');
                        setIsSearchOpen(true);
                      }}
                    />
                  </Suspense>
                </div>
              </div>

              <div className="px-6">
                <div className="grid grid-cols-3 gap-2 pb-6 pt-2">
                  {orderedCategoryNames.map(category => (
                    <button
                      key={category}
                      onClick={() => {
                        setActiveCategory(category);
                        setVisibleProductCount(30);
                      }}
                      style={activeCategory === category ? { backgroundColor: themeConfig.primaryColor || undefined } : undefined}
                      className={`py-2.5 rounded-xl text-[12px] font-bold transition-all text-center flex items-center justify-center min-h-[44px] ${activeCategory === category
                        ? 'bg-flora-900 text-white shadow-lg shadow-flora-900/20'
                        : 'bg-white text-flora-600 border border-flora-100 hover:border-flora-300'
                        }`}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>

              <div id="products-section" className="px-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-2xl font-sans text-flora-900">
                    {activeCategory === 'Tout' ? 'Notre Collection' : activeCategory}
                  </h2>
                  <span className="text-xs text-flora-500 font-bold uppercase tracking-wider">{isLoading ? '...' : filteredProducts.length} items</span>
                </div>

                {isLoading ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-6">
                    {Array.from({ length: 10 }).map((_, index) => (
                      <ProductSkeleton key={`skeleton-${index}`} />
                    ))}
                  </div>
                ) : filteredProducts.length > 0 ? (
                  <>
                    <motion.div 
                      variants={{
                        hidden: { opacity: 0 },
                        show: {
                          opacity: 1,
                          transition: {
                            staggerChildren: 0.05
                          }
                        }
                      }}
                      initial={gridHasAnimated.current ? "show" : "hidden"}
                      animate="show"
                      onAnimationComplete={() => { gridHasAnimated.current = true; }}
                      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-6"
                    >
                      {filteredProducts.slice(0, visibleProductCount).map((product, idx) => (
                        <motion.div
                          key={product.id}
                          variants={{
                            hidden: { opacity: 0, y: 20 },
                            show: { opacity: 1, y: 0 }
                          }}
                        >
                          <ProductCard
                            product={product}
                            onAddToCart={(p) => handleAddToCart(p, false)}
                            onRemoveFromCart={handleRemoveFromCart}
                            onBuyNow={(p) => handleBuyNow(p)}
                            onClick={handleProductClick}
                            isInCart={cartItems.some(item => item.id === product.id)}
                          />
                        </motion.div>
                      ))}
                    </motion.div>
                    {filteredProducts.length > visibleProductCount && (
                      <div className="flex justify-center mt-8 mb-4">
                        <button
                          onClick={() => setVisibleProductCount(prev => prev + 30)}
                          className="px-8 py-3 bg-flora-900 text-white rounded-full font-bold text-sm hover:bg-flora-800 transition-all shadow-lg shadow-flora-900/20 active:scale-95"
                        >
                          Voir Plus ({filteredProducts.length - visibleProductCount} restants)
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-12 text-flora-500">
                    <p>Aucun parfum trouvé.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          <Suspense fallback={null}>
            <SearchModal
              isOpen={isSearchOpen}
              onClose={() => setIsSearchOpen(false)}
              products={products}
              onProductClick={handleProductClick}
              onAddToCart={(p) => handleAddToCart(p, false)}
              onRemoveFromCart={handleRemoveFromCart}
              onBuyNow={(p) => {
                handleAddToCart(p, true);
                setIsSearchOpen(false);
                setView('checkout');
              }}
              cartItems={cartItems}
              initialQuery={modalInitialQuery}
            />
          </Suspense>

          {view === 'product-detail' && selectedProduct && (
            <div className="pb-24 animate-fade-in">
              <ProductDetailView
                product={selectedProduct}
                onBack={() => {
                  if (window.history.state && window.history.state.view) {
                      window.history.back();
                  } else {
                      setView('home');
                      window.history.pushState({ view: 'home' }, '', '/');
                  }
                }}
                onAddToCart={(p) => handleAddToCart(p, true)}
                onBuyNow={(p) => handleBuyNow(p)}
                checkoutDetails={checkoutDetails}
                setCheckoutDetails={setCheckoutDetails}
                onQuickCheckout={handleQuickCheckout}
                enableQuickCheckout={checkoutToggles.quickCheckoutEnabled}
                onQuickWhatsAppCheckout={checkoutToggles.whatsappEnabled ? handleQuickWhatsAppCheckout : undefined}
                shippingFee={shippingFee}
                discountRules={discountRules}
                cartItems={cartItems}
              />
            </div>
          )}

          {view === 'login' && (
            <div className="px-6 py-24 animate-fade-in text-center">
              <div className="w-20 h-20 bg-flora-900 rounded-full flex items-center justify-center mx-auto mb-6 shadow-md text-accent-500">
                <Lock size={32} />
              </div>
              <h2 className="text-3xl font-sans text-flora-900 mb-2">Admin Login</h2>
              <p className="text-flora-500 mb-8">Espace réservé au personnel.</p>
              <form onSubmit={handleLoginSubmit} className="space-y-4 max-w-sm mx-auto">
                <input
                  type="text"
                  placeholder="Nom d'utilisateur"
                  className="w-full px-6 py-4 rounded-xl bg-white border border-flora-200 focus:border-flora-900 outline-none shadow-sm"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                />
                <input
                  type="password"
                  placeholder="Mot de passe"
                  className="w-full px-6 py-4 rounded-xl bg-white border border-flora-200 focus:border-flora-900 outline-none shadow-sm"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                />
                {loginError && <p className="text-red-500 text-sm">{loginError}</p>}
                <button type="submit" style={{ backgroundColor: themeConfig.primaryColor || undefined, borderRadius: 'var(--btn-radius)' }} className="w-full py-4 bg-flora-900 text-white rounded-xl font-bold uppercase tracking-wide shadow-lg hover:brightness-90 transition-all">
                  Accéder
                </button>
                <button type="button" onClick={() => setView('home')} className="text-sm text-flora-500 underline">Retour</button>
              </form>
            </div>
          )}

          {view === 'admin' && isAuthenticated && (
            <Suspense fallback={<div className="flex items-center justify-center py-24"><div className="w-12 h-12 border-4 border-flora-200 border-t-flora-900 rounded-full animate-spin"></div></div>}>
              <AdminPanel
                products={products}
                setProducts={setProducts}
                discountRules={discountRules}
                setDiscountRules={setDiscountRules}
                categories={categories}
                setCategories={setCategories}
                orders={orders}
                setOrders={setOrders}
                fbConfig={fbConfig}
                setFbConfig={setFbConfig}
                zrConfig={zrConfig}
                setZrConfig={setZrConfig}
                telegramConfig={telegramConfig}
                setTelegramConfig={setTelegramConfig}
                themeConfig={themeConfig}
                setThemeConfig={setThemeConfig}
                currentUser={currentUser}
                onLogout={async () => {
                  await supabase.auth.signOut();
                  setIsAuthenticated(false);
                  setCurrentUser(null);
                  setView('home');
                  localStorage.removeItem('est_admin_connecté');
                }}
              />
            </Suspense>
          )}

          {view === 'tracking' && (
            <Suspense fallback={<div className="flex items-center justify-center py-24"><div className="w-12 h-12 border-4 border-flora-200 border-t-flora-900 rounded-full animate-spin"></div></div>}>
              <OrderTracking onBack={() => setView('home')} />
            </Suspense>
          )}

          {view === 'checkout' && (
            <div className="px-6 py-8 animate-fade-in max-w-2xl mx-auto">
              <h2 className="text-3xl font-sans text-flora-900 mb-8">Caisse</h2>

              {/* Custom checkout top message */}
              {themeConfig.checkoutTopMessage && themeConfig.checkoutTopMessage.replace(/<[^>]*>/g, '').trim() && (
                <div
                  className="mb-6 p-5 bg-flora-50 border border-flora-100 rounded-2xl text-sm text-flora-800 leading-relaxed
                    [&>h1]:text-2xl [&>h1]:font-bold [&>h1]:mb-3
                    [&>h2]:text-xl [&>h2]:font-semibold [&>h2]:mb-2
                    [&>h3]:text-lg [&>h3]:font-semibold [&>h3]:mb-2
                    [&>p]:mb-3 [&>p:last-child]:mb-0
                    [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:mb-3
                    [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:mb-3
                    [&>strong]:font-bold [&_em]:italic [&_u]:underline"
                  dangerouslySetInnerHTML={{ __html: themeConfig.checkoutTopMessage }}
                />
              )}

              <div className="bg-white p-6 rounded-3xl shadow-lg border border-flora-100">
                <form onSubmit={handleCheckoutSubmit} className="space-y-6">
                  <div className="space-y-4">
                    {/* Standard Fields */}
                    <input required placeholder="Nom complet" className="w-full p-4 bg-flora-50 rounded-xl outline-none focus:ring-2 focus:ring-flora-200" value={checkoutDetails.name} onChange={e => setCheckoutDetails({ ...checkoutDetails, name: e.target.value })} />
                    <div>
                      <input
                        required
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="Téléphone (ex: 06XXXXXXXX)"
                        className={`w-full p-4 bg-flora-50 rounded-xl outline-none focus:ring-2 transition-colors ${checkoutDetails.phone && !isValidPhone(checkoutDetails.phone)
                          ? 'focus:ring-red-300 border border-red-300'
                          : 'focus:ring-flora-200'
                          }`}
                        value={checkoutDetails.phone}
                        onChange={e => {
                          const val = e.target.value.replace(/[^0-9]/g, '');
                          setCheckoutDetails({ ...checkoutDetails, phone: val });
                        }}
                      />
                      {checkoutDetails.phone && !isValidPhone(checkoutDetails.phone) && (
                        <p className="text-red-500 text-xs mt-1 ml-1">Le numéro doit commencer par 05, 06 ou 07 et contenir 10 chiffres</p>
                      )}
                    </div>

                    {/* Delivery Type Toggle */}
                    <div className="flex gap-4">
                      <label className={`flex-1 relative border rounded-xl p-4 cursor-pointer transition-all ${checkoutDetails.deliveryType === 'home'
                        ? 'border-flora-900 bg-flora-50/50'
                        : isHomeDeliveryAvailable ? 'border-gray-200 hover:border-gray-300' : 'border-gray-100 bg-gray-50 opacity-50 cursor-not-allowed'
                        }`}>
                        <input
                          type="radio"
                          name="deliveryType"
                          value="home"
                          checked={checkoutDetails.deliveryType === 'home'}
                          disabled={!isHomeDeliveryAvailable}
                          onChange={() => setCheckoutDetails({ ...checkoutDetails, deliveryType: 'home' })}
                          className="hidden"
                        />
                        <div className="flex flex-col items-center gap-2">
                          <Truck size={24} className={checkoutDetails.deliveryType === 'home' ? 'text-flora-900' : 'text-gray-400'} />
                          <span className={`font-bold text-sm ${checkoutDetails.deliveryType === 'home' ? 'text-flora-900' : 'text-gray-500'}`}>A Domicile</span>
                          {!isHomeDeliveryAvailable && <span className="text-[10px] text-red-500 font-bold">Indisponible</span>}
                        </div>
                      </label>
                      <label className={`flex-1 relative border rounded-xl p-4 cursor-pointer transition-all ${checkoutDetails.deliveryType === 'desk'
                        ? 'border-flora-900 bg-flora-50/50'
                        : isDeskDeliveryAvailable ? 'border-gray-200 hover:border-gray-300' : 'border-gray-100 bg-gray-50 opacity-50 cursor-not-allowed'
                        }`}>
                        <input
                          type="radio"
                          name="deliveryType"
                          value="desk"
                          checked={checkoutDetails.deliveryType === 'desk'}
                          disabled={!isDeskDeliveryAvailable}
                          onChange={() => setCheckoutDetails({ ...checkoutDetails, deliveryType: 'desk' })}
                          className="hidden"
                        />
                        <div className="flex flex-col items-center gap-2">
                          <Building2 size={24} className={checkoutDetails.deliveryType === 'desk' ? 'text-flora-900' : 'text-gray-400'} />
                          <span className={`font-bold text-sm ${checkoutDetails.deliveryType === 'desk' ? 'text-flora-900' : 'text-gray-500'}`}>Stop Desk</span>
                          {!isDeskDeliveryAvailable && <span className="text-[10px] text-red-500 font-bold">Indisponible</span>}
                        </div>
                      </label>
                    </div>

                    {/* Wilaya - Searchable & Autocomplete */}
                    <SearchableSelect
                      options={wilayaOptions}
                      value={checkoutDetails.state}
                      onChange={(val) => {
                        setCheckoutDetails({
                          ...checkoutDetails,
                          state: val,
                          stopDeskName: '', // Reset bureau if wilaya changes
                          city: ''          // Reset city if wilaya changes
                        });
                      }}
                      placeholder="Wilaya"
                      icon={<MapPin size={16} />}
                      strictSelect
                    />

                    {/* Conditional Fields based on Delivery Type */}
                    {checkoutDetails.deliveryType === 'home' && (
                      <SearchableSelect
                        // Use fetched communes for the city dropdown
                        options={communeOptions}
                        value={checkoutDetails.city}
                        onChange={(val) => setCheckoutDetails({ ...checkoutDetails, city: val })}
                        placeholder="Commune / Ville"
                        icon={<Building2 size={16} />}
                        disabled={!checkoutDetails.state}
                        strictSelect
                      />
                    )}

                    {/* Address for home delivery */}
                    {checkoutDetails.deliveryType === 'home' && (
                      <input
                        placeholder="Adresse détaillée (facultatif)"
                        className="w-full p-4 bg-flora-50 rounded-xl outline-none focus:ring-2 focus:ring-flora-200"
                        value={checkoutDetails.address || ''}
                        onChange={e => setCheckoutDetails({ ...checkoutDetails, address: e.target.value })}
                      />
                    )}

                    {checkoutDetails.deliveryType === 'desk' && (
                      <SearchableSelect
                        options={stopDesks.map(desk => desk.name)}
                        value={checkoutDetails.stopDeskName || ''}
                        onChange={(val) => {
                          const selectedDesk = stopDesks.find(d => d.name === val);
                          setCheckoutDetails({
                            ...checkoutDetails,
                            stopDeskName: val,
                            hubId: selectedDesk?.id
                          });
                        }}
                        placeholder="Sélectionner le bureau"
                        icon={<Building2 size={16} />}
                        disabled={!checkoutDetails.state || stopDesks.length === 0}
                        strictSelect
                      />
                    )}

                    {checkoutDetails.deliveryType === 'desk' && checkoutDetails.state && stopDesks.length === 0 && (
                      <div className="p-3 bg-red-50 text-red-500 text-xs rounded-xl flex items-center gap-2">
                        <X size={14} /> Aucun bureau disponible pour cette wilaya.
                      </div>
                    )}

                  </div>

                  {/* Order Summary */}
                  <div className="bg-flora-50 p-5 rounded-xl space-y-3 mb-6 border border-flora-100">
                    <p className="font-semibold text-flora-900 mb-2">Résumé de la commande</p>

                    {/* Detailed Items List */}
                    <div className="space-y-3 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                      {(checkoutOrder ? checkoutOrder.items : cartItems).map((item, idx) => (
                        <div key={`${item.id}-${idx}`} className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-white p-1 border border-flora-100 flex-shrink-0">
                            <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded-md" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-flora-900 font-medium truncate text-xs">{item.name}</p>
                            <p className="text-gray-400 text-[10px]">Qté: {item.quantity}</p>
                          </div>
                          <span className="font-bold text-flora-900 text-xs">{(item.price * item.quantity).toLocaleString()} DA</span>
                        </div>
                      ))}
                    </div>

                    <div className="h-px bg-flora-200 my-2" />

                    <div className="flex justify-between text-flora-600">
                      <span>Sous-total</span>
                      <span>{subtotal.toLocaleString()} DA</span>
                    </div>
                    {discount > 0 && (
                      <div className="flex justify-between text-green-600">
                        <span>Remise</span>
                        <span>-{discount.toLocaleString()} DA</span>
                      </div>
                    )}
                    {loyaltyDiscount > 0 && (
                      <div className="flex justify-between text-emerald-600 font-bold">
                        <div className="flex items-center gap-1">
                          <span>Remise Fidélité</span>
                          <CheckCircle size={12} />
                        </div>
                        <span>-{loyaltyDiscount.toLocaleString()} DA</span>
                      </div>
                    )}
                    <div className="flex justify-between text-flora-600">
                      <span>Livraison ({checkoutDetails.deliveryType === 'home' ? 'Domicile' : 'Bureau'})</span>
                      <span>{shippingFee > 0 ? `${shippingFee.toLocaleString()} DA` : (checkoutDetails.state ? 'Gratuit' : 'Choisissez une Wilaya')}</span>
                    </div>
                    <div className="pt-3 border-t border-flora-200 flex justify-between items-center">
                      <span className="font-sans font-bold text-flora-900 text-lg">Total</span>
                      <span className="font-sans font-bold text-accent-600 text-xl">{grandTotal.toLocaleString()} DA</span>
                    </div>
                  </div>

                  <div className="pt-2 space-y-3">
                    {checkoutToggles.commanderEnabled && (
                      <button type="submit" style={{ backgroundColor: themeConfig.primaryColor || undefined, borderRadius: 'var(--btn-radius)' }} className="w-full py-4 bg-flora-900 text-white rounded-xl font-bold uppercase tracking-wide shadow-lg flex items-center justify-center gap-2 hover:brightness-90 transition-all">
                        Confirmer <CheckCircle size={18} />
                      </button>
                    )}

                    {checkoutToggles.whatsappEnabled && (
                      <button
                        type="button"
                        onClick={handleWhatsAppCheckout}
                        style={{ backgroundColor: '#25D366', color: 'white' }}
                        className="w-full py-4 rounded-xl font-bold uppercase tracking-wide shadow-lg flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                      >
                        Commander via WhatsApp <MessageCircle size={20} fill="currentColor" />
                      </button>
                    )}

                    <button type="button" onClick={() => setView('home')} className="w-full py-2 text-flora-500 font-medium text-sm">Annuler</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {view === 'success' && (
            <div className="px-6 py-12 flex flex-col items-center justify-center min-h-[60vh] text-center animate-fade-in max-w-lg mx-auto">
              <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mb-6 text-green-700 shadow-sm">
                <CheckCircle size={48} />
              </div>
              <h2 className="text-3xl font-sans text-flora-900 mb-4 font-bold">Merci !</h2>

              {/* Custom thank-you message or default text */}
              {themeConfig.thankYouMessage && themeConfig.thankYouMessage.replace(/<[^>]*>/g, '').trim() ? (
                <div
                  className="mb-8 text-left w-full text-base text-flora-700 leading-relaxed
                    [&>h1]:text-2xl [&>h1]:font-bold [&>h1]:mb-3 [&>h1]:text-center
                    [&>h2]:text-xl [&>h2]:font-semibold [&>h2]:mb-2
                    [&>h3]:text-lg [&>h3]:font-semibold [&>h3]:mb-2
                    [&>p]:mb-3 [&>p:last-child]:mb-0
                    [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:mb-3
                    [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:mb-3
                    [&>strong]:font-bold [&_em]:italic [&_u]:underline"
                  dangerouslySetInnerHTML={{ __html: themeConfig.thankYouMessage }}
                />
              ) : (
                <p className="text-flora-600 mb-8 text-lg">Votre commande a été reçue. Nous vous contacterons bientôt.</p>
              )}

              {confirmedOrder && (
                <button
                  onClick={() => {
                    const order = confirmedOrder;
                    const itemsList = order.items.map(i => `- ${i.quantity}x ${i.name} (${i.price.toLocaleString()} DA)`).join('\n');

                    let msg = `je confirme ma commande,\n\n`;
                    msg += `👤 *Informations Client*\n`;
                    msg += `Nom: ${order.customerName}\n`;
                    msg += `Tél: ${order.customerPhone}\n`;
                    msg += `Wilaya: ${order.customerState}\n`;

                    if (order.deliveryType === 'home') {
                      msg += `Type: À Domicile 🏠\n`;
                      msg += `Commune: ${order.customerCity}\n`;
                      if (order.customerAddress) msg += `Adresse: ${order.customerAddress}\n`;
                    } else {
                      msg += `Type: Bureau ZR Express 🏢\n`;
                      msg += `Bureau: ${order.stopDeskName}\n`;
                    }

                    msg += `\n🛒 *Commande*\n${itemsList}\n`;
                    msg += `\n💰 *Total: ${order.total.toLocaleString()} DA*\n`;

                    // Use the WhatsApp number from previous logic or central config if available
                    const url = `https://wa.me/213795553347?text=${encodeURIComponent(msg)}`;
                    window.open(url, '_blank');
                  }}
                  style={{ backgroundColor: '#25D366', color: 'white' }}
                  className="w-full py-4 rounded-xl font-bold uppercase tracking-wide shadow-lg flex items-center justify-center gap-2 mb-4 hover:opacity-90 transition-opacity"
                >
                  Confirmer la commande via WhatsApp <MessageCircle size={20} fill="currentColor" />
                </button>
              )}

              {confirmedOrder && <LoyaltySuccess phone={confirmedOrder.customerPhone} />}

              <button onClick={() => { setCheckoutDetails({ name: '', phone: '', state: '', city: '', deliveryType: 'home' }); setView('home'); }} style={{ backgroundColor: themeConfig.primaryColor || undefined, borderRadius: 'var(--btn-radius)' }} className="px-8 py-3 bg-flora-900 text-white rounded-full font-bold shadow-lg hover:brightness-90 transition-all">
                Retour à l'accueil
              </button>
            </div>
          )}
        </main>

        <CartDrawer
          isOpen={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          onContinueShopping={() => {
            setIsCartOpen(false);
            if (view === 'product-detail') {
              setView('home');
              window.history.pushState({}, '', '/');
              requestAnimationFrame(() => {
                window.scrollTo({ top: savedScrollPosition, behavior: 'instant' });
              });
            }
          }}
          items={cartItems}
          onRemove={handleRemoveFromCart}
          onCheckout={() => { setIsCartOpen(false); setView('checkout'); }}
          recommendations={recommendations}
          allProducts={products}
          onAddToCart={handleAddToCart}
          onUpdateQuantity={handleUpdateQuantity}
          discountRules={discountRules}
        />

        <AnimatePresence>
          {isMobileMenuOpen && (
            <div className="fixed inset-0" style={{ zIndex: 9999 }}>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileMenuOpen(false)}
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              />

              {/* Drawer */}
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 200 }}
                className="absolute left-0 top-0 bottom-0 w-[85%] max-w-sm bg-flora-900 p-8 text-white shadow-2xl flex flex-col"
                style={{ backgroundColor: themeConfig.primaryColor || undefined }}
              >
                <div className="flex justify-between items-center mb-12">
                  <img src="/logo.jpg" alt="Flora Parfum" className="h-16 w-auto rounded-full object-contain mb-4 border-2 border-white/20" />
                  <button
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full transition-all text-white"
                  >
                    <X size={24} />
                  </button>
                </div>

                <nav className="space-y-6 text-xl">
                  <button
                    onClick={() => { setView('home'); setIsMobileMenuOpen(false) }}
                    className="flex items-center gap-4 w-full text-left py-2 hover:text-accent-400 transition-colors group"
                  >
                    <span className="w-1 h-1 rounded-full bg-accent-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                    Accueil
                  </button>
                  <button
                    onClick={() => { setView('tracking'); setIsMobileMenuOpen(false) }}
                    className="flex items-center gap-4 w-full text-left py-2 hover:text-accent-400 transition-colors group"
                  >
                    <span className="w-1 h-1 rounded-full bg-accent-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                    Suivie
                  </button>

                  <div className="mt-auto pt-8 border-t border-white/10">
                    <button
                      onClick={() => { setView(isAuthenticated ? 'admin' : 'login'); setIsMobileMenuOpen(false); }}
                      className="flex items-center gap-4 w-full text-left py-2 text-white/70 hover:text-white transition-colors"
                    >
                      <LogIn size={20} />
                      <span>Se Connecter</span>
                    </button>
                  </div>
                </nav>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {!isCartOpen && view === 'home' && <FloatingCheckoutButton count={totalCartCount} total={grandTotal} onClick={() => setIsCartOpen(true)} rules={discountRules} primaryColor={themeConfig.primaryColor} buttonStyle={themeConfig.buttonStyle} />}
        {contactConfig && <FloatingContactButton config={contactConfig} contactButtonColor={themeConfig.contactButtonColor} />}
        <PWAInstallPrompt enabled={themeConfig.pwaPromptEnabled !== false} />
      </div>
    </>
  );
};

export default App;