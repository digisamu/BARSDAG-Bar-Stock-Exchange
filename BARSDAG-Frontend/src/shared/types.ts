export type Role = 'STAFF' | 'ADMIN';

export interface User {
  id: number;
  username: string;
  role: Role;
  enabled: boolean;
  createdAt: string;
}

export interface Settings {
  barName: string;
  currency: string;
}

export interface Drink {
  id: number;
  name: string;
  description: string | null;
  basePrice: number;
  currentPrice: number;
  closingPrice: number | null;
  minPrice: number;
  maxPrice: number;
  changePercent: number;
  active: boolean;
}

export interface MarketDrink {
  id: number;
  name: string;
  description: string | null;
  basePrice: number;
  currentPrice: number;
  openPrice: number;
  dayLow: number;
  dayHigh: number;
  minPrice: number;
  maxPrice: number;
  changePercent: number;
  unitsToday: number;
}

export interface Tick {
  id: number;
  drinkId: number;
  at: number;
  price: number;
}

export interface Market {
  barName: string;
  currency: string;
  businessDay: string;
  sessionStart: number;
  serverTime: number;
  drinks: MarketDrink[];
  ticks: Tick[];
  lastTickId: number;
}

export interface OrderItem {
  drinkId: number;
  drinkName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  number: string;
  createdAt: string;
  createdBy: string;
  note: string | null;
  total: number;
  voided: boolean;
  voidedAt: string | null;
  voidedBy: string | null;
  items: OrderItem[];
}

export interface DrinkSales {
  drinkId: number;
  name: string;
  unitsSold: number;
  revenue: number;
}

export interface HourSales {
  hour: string;
  orders: number;
  revenue: number;
}

export interface SalesSummary {
  day: string;
  from: string;
  to: string;
  orders: number;
  unitsSold: number;
  revenue: number;
  voidedOrders: number;
  voidedTotal: number;
  drinks: DrinkSales[];
  hours: HourSales[];
}

export interface BackupFile {
  name: string;
  sizeBytes: number;
  createdAt: string;
}

export interface LoginResult {
  token: string;
  tokenType: string;
  expiresAt: string;
  user: User;
}
