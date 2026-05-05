import { Product, DiscountRule, CategoryConfig } from './types';

export const APP_NAME = "Flora Perfum";

// Google Sheets Web App URL (Script ID needs to be updated if you redeploy the script)
export const GOOGLE_SHEETS_WEBAPP_URL = "https://script.google.com/macros/s/AKfycbyOXQPuxPgso-Gf-a7iR7bxrRmDM2M8tJTqSw_S65D4ww7-CfbzspLvILqOcI0RY8Eq/exec";

// --- SEED DATA (Used only to initialize the Database) ---

export const SEED_PRODUCTS: Product[] = [
  {
    id: 'p1',
    name: 'Chanel No. 5',
    price: 4500,
    description: 'L\'essence de la féminité. Un bouquet floral aldéhydé, mythique et intemporel.',
    notes: ['Aldéhydes', 'Jasmin', 'Rose de Mai'],
    image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=800&q=80',
    categories: ['Femme', 'Floral', 'Luxe'],
    order: 1
  },
  {
    id: 'p2',
    name: 'Dior Sauvage',
    price: 4500,
    description: 'Une composition fraîche et racée, dictée par un nom qui sonne comme un manifeste.',
    notes: ['Bergamote', 'Poivre', 'Ambroxan'],
    image: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=800&q=80',
    categories: ['Homme', 'Fresh', 'Best-Seller'],
    order: 2
  },
  {
    id: 'p3',
    name: 'Yves Saint Laurent',
    price: 4500,
    description: 'Le parfum de l\'homme accompli. Un équilibre parfait entre fraîcheur et intensité.',
    notes: ['Gingembre', 'Bois de Cèdre', 'Vétiver'],
    image: 'https://images.unsplash.com/photo-1523293182086-7651a899d37f?auto=format&fit=crop&w=800&q=80',
    categories: ['Homme', 'Woody'],
    order: 3
  },
  {
    id: 'p4',
    name: 'Tom Ford Black Orchid',
    price: 4500,
    description: 'Luxueux et sensuel, un parfum riche et sombre d\'orchidées et d\'épices.',
    notes: ['Truffe Noire', 'Orchidée Noire', 'Patchouli'],
    image: 'https://images.unsplash.com/photo-1547887537-6158d64c35b3?auto=format&fit=crop&w=800&q=80',
    categories: ['Unisexe', 'Oriental', 'Luxe'],
    order: 4
  },
  {
    id: 'p5',
    name: 'Giorgio Armani',
    price: 4500,
    description: 'Une ode à la perfection de la nature. Frais, marin et boisé.',
    notes: ['Notes Marines', 'Bergamote', 'Bois de Cèdre'],
    image: 'https://images.unsplash.com/photo-1528821154947-1aa3d1b74941?auto=format&fit=crop&w=800&q=80',
    categories: ['Homme', 'Fresh'],
    order: 5
  },
  {
    id: 'p6',
    name: 'Versace Eros',
    price: 4500,
    description: 'Amour, passion, beauté et désir. Un parfum pour un homme fort et passionné.',
    notes: ['Menthe', 'Pomme Verte', 'Fève Tonka'],
    image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=800&q=80',
    categories: ['Homme', 'Fresh'],
    order: 6
  },
  {
    id: 'p7',
    name: 'Lancôme La Vie Est Belle',
    price: 4500,
    description: 'Une déclaration universelle à la beauté de la vie. Un iris gourmand.',
    notes: ['Iris', 'Praline', 'Vanille'],
    image: 'https://images.unsplash.com/photo-1563170351-be82bc888aa4?auto=format&fit=crop&w=800&q=80',
    categories: ['Femme', 'Floral', 'Gourmand'],
    order: 7
  },
  {
    id: 'p8',
    name: 'Prada Candy',
    price: 4500,
    description: 'Un parfum oriental gourmand, excessif et impulsif. Une explosion de rose et de sucre.',
    notes: ['Caramel', 'Musc', 'Benjoin'],
    image: 'https://images.unsplash.com/photo-1587017539504-67cfbddac569?auto=format&fit=crop&w=800&q=80',
    categories: ['Femme', 'Oriental', 'Gourmand'],
    order: 8
  }
];

export const SEED_CATEGORIES: CategoryConfig[] = [
  { id: 'c1', name: 'Homme', order: 1 },
  { id: 'c2', name: 'Femme', order: 2 },
  { id: 'c3', name: 'Unisexe', order: 3 },
  { id: 'c4', name: 'Fresh', order: 4 },
  { id: 'c5', name: 'Floral', order: 5 },
  { id: 'c6', name: 'Oriental', order: 6 },
  { id: 'c7', name: 'Woody', order: 7 },
  { id: 'c8', name: 'Luxe', order: 8 },
  { id: 'c9', name: 'Gourmand', order: 9 },
  { id: 'c10', name: 'Best-Seller', order: 10 },
];

export const SEED_DISCOUNT_RULES: DiscountRule[] = [
  { minItems: 2, discountAmount: 500, label: 'Offre Duo' },
  { minItems: 3, discountAmount: 1000, label: 'Offre Trio' }
];
