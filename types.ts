export interface FragranceAccord {
  name: string;
  percentage: number; // 0-100
  color?: string; // RGB color from Fragrantica, e.g. "rgb(183, 167, 215)"
}

export interface FragranceVoteItem {
  label: string;
  votes: number;
}

export interface FragranceData {
  main_accords: FragranceAccord[];
  rating: number;
  rating_count: number;
  seasons?: FragranceVoteItem[];
  time_of_day?: FragranceVoteItem[];
  sentiment?: FragranceVoteItem[];
  // Legacy fields (backward compat)
  when_to_wear?: {
    season: string[];
    time_of_day: string[];
    occasion: string[];
  };
  fragrantica_url: string;
  scraped_at: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  notes: string[]; // e.g. ["Rose", "Jasmine", "Oud"]
  image: string;
  categories: string[]; // Changed from single string to array
  order?: number;
  originalPrice?: number; // Optional original/strikethrough price
  instagramReel?: string; // Optional Instagram Reel URL
  capacity?: number; // Perfume capacity in ml
  isActive?: boolean; // Product visibility toggle
  fragranceData?: FragranceData; // Scraped from Fragrantica
  additionalImages?: string[]; // Array of extra product image URLs
}

export interface CategoryConfig {
  id: string;
  name: string;
  order: number;
}

export interface CartItem extends Product {
  quantity: number;
}

export interface DiscountRule {
  minItems: number;
  discountAmount: number;
  label: string;
  type?: 'global' | 'specific' | 'exclude';
  productIds?: string[];
}

export interface CheckoutDetails {
  name: string;
  phone: string;
  state: string;
  city: string;
  address?: string;
  deliveryType?: 'home' | 'desk' | 'pickup-point';
  stopDeskName?: string;
  hubId?: string;
}

export interface FacebookConfig {
  pixelId: string;
  accessToken: string;
  enabled: boolean;
}

export interface ZRExpressConfig {
  apiKey: string;
  tenantId: string;
  enabled: boolean;
}

export interface TelegramConfig {
  botToken: string;
  chatIds: string[];
  enabled: boolean;
}

export interface ZRTerritory {
  toTerritoryId: string;
  toTerritoryCode: number;
  toTerritoryName: string;
  toTerritoryLevel: string;
  deliveryPrices: { deliveryType: string; price: number }[];
}

export interface ZRStopDesk {
  id: string;
  name: string;
  address: string;
  wilayaId: string;
  communeId: string;
}

export type OrderStatus = string; // Was: 'Pending' | 'Processing' | ... now dynamic based on settings

export interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  customerCity: string;
  customerState: string;
  customerAddress?: string; // Added for delivery address
  deliveryType?: 'home' | 'desk' | 'pickup-point' | 'return'; // Expanded to match ZR
  stopDeskName?: string; // Added property
  hubId?: string; // Added for Hub API integration
  items: CartItem[];
  total: number;
  date: string; // Display date
  createdAt?: string; // DB timestamp
  status: OrderStatus;
  situation?: string; // Added current situation
  coordinates?: { lat: number; lng: number }; // Added for maps integration
  created_at?: string; // DB timestamp (snake_case)
  trackingNumber?: string;
  zrParcelId?: string;
  zrParcelState?: string;
  deletedAt?: string | null;
  usedReward?: any; // JSONB from DB
  loyaltyDiscount?: number;
}

export type ViewState = 'home' | 'product-detail' | 'checkout' | 'success' | 'admin' | 'login' | 'tracking' | 'search';

export interface Customer {
  phone: string;
  fullName: string;
  orderCount: number;
  totalSpent: number;
  lastOrderDate: string;
  loyaltyPoints?: number;
  nextReward?: any; // JSONB
}

export interface LoyaltySettings {
  enabled: boolean;
  threshold: number; // e.g. 5 orders
  rewardType: 'fixed' | 'percentage';
  rewardValue: number;
}

export interface ThemeConfig {
  heroImage?: string;
  promotionalText?: string;
  isPromotionalTextEnabled?: boolean;
  promotionalTextBackgroundColor?: string;
  promotionalTextColor?: string;
  primaryColor?: string; // Hex code
  secondaryColor?: string; // Accent/CTA color
  contactButtonColor?: string; // Floating contact button color
  buttonStyle?: 'rounded' | 'pill' | 'sharp'; // Button border-radius style
  pwaPromptEnabled?: boolean; // Show/hide PWA install prompt
  logoUrl?: string;
  checkoutTopMessage?: string; // Rich HTML message shown above checkout form
  thankYouMessage?: string; // Rich HTML message shown on the success/thank-you page
}

export type AdminRole = 'admin' | 'manager' | 'staff';

export interface AdminUser {
  id?: string; // Supabase User ID
  username: string; // Mapped to email
  email?: string; // Explicit email field
  password?: string; // Optional when retrieving for display, required for auth/creation
  role: AdminRole;
  name: string;
  createdAt?: string;
  lastSignInAt?: string;
}

export interface ContactConfig {
  whatsapp: { enabled: boolean; number: string; message: string };
  instagram: { enabled: boolean; username: string };
  facebook: { enabled: boolean; url: string };
  telegram: { enabled: boolean; username: string };
  phone: { enabled: boolean; number: string }; // Direct phone call
}