import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Bell, BookOpen, Check, ChevronLeft, Coins, CupSoda, Fish, Flower2, House, Layers3, PackageCheck, Pause, Play, RotateCw, Settings, ShoppingBasket, Sparkles, Timer, TriangleAlert, Volume2, VolumeX, Wheat, X } from 'lucide-react';
import { ClerkProvider, SignIn, SignUp, useClerk, useUser } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { Route, Router as WouterRouter, Switch, useLocation } from 'wouter';
import { SUPPLY_CATALOG, supplyId, type SupplySection } from './supplyCatalog';
import { getNextProgression, getProgressAfterUnlock } from './gameProgression';
import {
  getAnalyticsPreference,
  isAnalyticsEnabled,
  OPTIONAL_ANALYTICS_EVENTS,
  setAnalyticsEnabled,
  setAnalyticsPreferenceSyncPending,
  trackEvent,
  trackVerifiedUnlockOnce,
} from './analytics';
import { requestCheckoutSession } from './checkout';

type Category = 'starch' | 'fried' | 'drink' | 'dessert' | 'sauce' | 'alacarte';
type Food = { id: string; es: string; en: string; category: Category; icon: 'rice' | 'plantain' | 'meat' | 'juice' | 'coconut' | 'cake' | 'bowl' | 'soup'; supply: string };
type Slot = { category: Category; foodId: string };
type Supply = { id: string; es: string; en: string; icon: string; qty: number; max: number; cost: number; pack: number; section?: SupplySection };
type Save = { score: number; highScore: number; coins: number; orders: number; stage: number; stageOrders: number; level: number; inventory: Supply[]; sound: boolean; music: boolean };
type RegisteredDevice = { id: string; userId: string; label: string; createdAt: string; lastSeenAt: string };
type GameAccess = { unlocked: boolean; trialCompleted: boolean; accessRevokedReason?: 'full_refund' | 'dispute_lost' | null; registeredDevices: RegisteredDevice[]; currentDeviceId?: string; maxDevices: number; deviceLimit?: boolean };
type SaveEnvelope = { save: Save | null; revision: number; updatedAt: string | null };
type SettingsAccount = {
  signedIn: boolean;
  analyticsEnabled: boolean;
  email: string;
  access: GameAccess | null;
  accessLoading: boolean;
  accessError: string;
  checkoutMessage: string;
  saveSyncStatus: 'idle' | 'syncing' | 'saved' | 'error';
  saveSyncError: string;
  devicesOpen: boolean;
  onSignIn: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
  onRetryAccess: () => void;
  onRetrySync: () => void;
  onToggleDevices: () => void;
  onRemoveDevice: (deviceId: string) => Promise<void>;
  onUnlock: () => void;
  onToggleAnalytics: () => void;
};
const SAVE_KEY = 'kiosco-boricua-save-v1';
const LEGACY_SAVE_KEY = 'kiosco-boricua-pre-unlock-save-v1';
const SAVE_OWNER_KEY = 'kiosco-boricua-save-owner-v1';
const PENDING_SAVE_KEY = 'kiosco-boricua-pending-account-save-v1';
const PLAY_AFTER_AUTH_KEY = 'soul-food-play-after-auth-v1';
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const clerkPublishableKey = publishableKeyFromHost(window.location.hostname, import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const clerkAppearance = {
  theme: 'simple' as const,
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#287c55',
    colorForeground: '#174f43',
    colorMutedForeground: '#648277',
    colorDanger: '#b34438',
    colorBackground: '#fff7e5',
    colorInput: '#fffdf4',
    colorInputForeground: '#174f43',
    colorNeutral: '#174f43',
    fontFamily: "'DM Sans', sans-serif",
    borderRadius: '14px',
  },
  elements: {
    cardBox: { backgroundColor: '#fff7e5', border: '2px solid #cda661', borderRadius: '20px', boxShadow: '0 12px 32px #174f4330', width: 'min(440px, 100%)' },
    card: { boxShadow: 'none', border: '0', background: 'transparent' },
    headerTitle: { color: '#174f43', fontFamily: "'Baloo 2', sans-serif", fontWeight: '800' },
    headerSubtitle: { color: '#648277' },
    socialButtonsBlockButtonText: { color: '#174f43', fontWeight: '700' },
    formFieldLabel: { color: '#28584a', fontWeight: '700' },
    footerActionLink: { color: '#287c55', fontWeight: '700' },
    footerActionText: { color: '#648277' },
    dividerText: { color: '#648277' },
    formButtonPrimary: { backgroundColor: '#287c55', color: '#fff', fontWeight: '800' },
    formFieldInput: { borderColor: '#cfb67d', color: '#174f43', backgroundColor: '#fffdf4' },
  },
};

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || '/' : path;
}

function SignInPage() {
  return <div className="auth-screen"><SignIn
    routing="path"
    path={`${basePath}/sign-in`}
    signUpUrl={`${basePath}/sign-up`}
    forceRedirectUrl={`${basePath}/?signin=success`}
  /></div>;
}

function SignUpPage() {
  return <div className="auth-screen"><SignUp
    routing="path"
    path={`${basePath}/sign-up`}
    signInUrl={`${basePath}/sign-in`}
    forceRedirectUrl={`${basePath}/?signup=success`}
  /></div>;
}

function ClerkRoutes() {
  const [, setLocation] = useLocation();
  if (!clerkPublishableKey) throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY.');
  return <ClerkProvider
    publishableKey={clerkPublishableKey}
    proxyUrl={clerkProxyUrl}
    appearance={clerkAppearance}
    signInUrl={`${basePath}/sign-in`}
    signUpUrl={`${basePath}/sign-up`}
    localization={{
      signIn: { start: { title: 'Welcome back', subtitle: 'Sign in to return to your Soul Food diner.' } },
      signUp: { start: { title: 'Join the Soul Food family', subtitle: 'Create an account to save your game and unlock it on up to three devices.' } },
    }}
    routerPush={(to) => setLocation(stripBase(to))}
    routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
  >
    <Switch>
      <Route path="/sign-in/*?" component={SignInPage} />
      <Route path="/sign-up/*?" component={SignUpPage} />
      <Route path="/" component={GameApplication} />
    </Switch>
  </ClerkProvider>;
}

const ART = '/game-art/';
const character = `${ART}soul-food-hosts.png`;
type SideDish = { id: string; en: string; supply: string; extras: string[] };
const SIDE_DISHES: SideDish[] = [
  { id: 'baked-macaroni-cheese', en: 'Baked Macaroni & Cheese', supply: 'pasta', extras: ['dairy', 'flour', 'salt'] },
  { id: 'collard-greens', en: 'Collard Greens', supply: 'vegetables', extras: ['pork-meat', 'onions', 'garlic'] },
  { id: 'mustard-greens', en: 'Mustard Greens', supply: 'vegetables', extras: ['pork-meat', 'onions', 'garlic'] },
  { id: 'turnip-greens', en: 'Turnip Greens', supply: 'vegetables', extras: ['pork-meat', 'onions'] },
  { id: 'candied-yams', en: 'Candied Yams', supply: 'sweet-potatoes', extras: ['sugar', 'dairy', 'seasoning'] },
  { id: 'black-eyed-peas', en: 'Black-Eyed Peas', supply: 'black-eyed-peas', extras: ['pork-meat', 'onions', 'seasoning'] },
  { id: 'butter-beans', en: 'Butter Beans', supply: 'beans', extras: ['pork-meat', 'onions', 'seasoning'] },
  { id: 'lima-beans', en: 'Lima Beans', supply: 'beans', extras: ['pork-meat', 'onions', 'seasoning'] },
  { id: 'pinto-beans', en: 'Pinto Beans', supply: 'beans', extras: ['pork-meat', 'onions', 'seasoning'] },
  { id: 'red-beans-rice', en: 'Red Beans & Rice', supply: 'rice', extras: ['red-kidney-beans', 'onions', 'garlic'] },
  { id: 'white-rice', en: 'White Rice', supply: 'rice', extras: ['salt'] },
  { id: 'rice-brown-gravy', en: 'Rice with Brown Gravy', supply: 'rice', extras: ['beef', 'flour', 'onions'] },
  { id: 'southern-cornbread', en: 'Southern Cornbread', supply: 'corn', extras: ['flour', 'dairy', 'salt'] },
  { id: 'hot-water-cornbread', en: 'Hot Water Cornbread', supply: 'corn', extras: ['flour', 'oil', 'salt'] },
  { id: 'buttermilk-biscuits', en: 'Buttermilk Biscuits', supply: 'flour', extras: ['dairy', 'salt'] },
  { id: 'hush-puppies', en: 'Hush Puppies', supply: 'corn', extras: ['flour', 'onions', 'oil'] },
  { id: 'fried-okra', en: 'Fried Okra', supply: 'vegetables', extras: ['flour', 'oil', 'seasoning'] },
  { id: 'fried-green-tomatoes', en: 'Fried Green Tomatoes', supply: 'vegetables', extras: ['flour', 'oil', 'seasoning'] },
  { id: 'southern-cabbage', en: 'Southern Cabbage', supply: 'vegetables', extras: ['pork-meat', 'onions', 'seasoning'] },
  { id: 'fried-cabbage-bacon', en: 'Fried Cabbage with Bacon', supply: 'vegetables', extras: ['pork-meat', 'oil', 'onions'] },
  { id: 'green-beans-smoked-turkey', en: 'Green Beans with Smoked Turkey', supply: 'vegetables', extras: ['turkey', 'onions', 'seasoning'] },
  { id: 'southern-potato-salad', en: 'Southern Potato Salad', supply: 'potatoes', extras: ['dairy', 'onions', 'seasoning'] },
  { id: 'creamy-coleslaw', en: 'Creamy Coleslaw', supply: 'vegetables', extras: ['dairy', 'sugar', 'seasoning'] },
  { id: 'deviled-eggs', en: 'Deviled Eggs', supply: 'eggs', extras: ['dairy', 'seasoning', 'salt'] },
  { id: 'mashed-potatoes', en: 'Mashed Potatoes', supply: 'potatoes', extras: ['dairy', 'salt'] },
  { id: 'french-fries', en: 'French Fries', supply: 'potatoes', extras: ['oil', 'salt'] },
  { id: 'sweet-potato-fries', en: 'Sweet Potato Fries', supply: 'sweet-potatoes', extras: ['oil', 'sugar'] },
  { id: 'southern-corn-pudding', en: 'Southern Corn Pudding', supply: 'corn', extras: ['dairy', 'flour', 'sugar'] },
  { id: 'buttered-corn-cob', en: 'Buttered Corn on the Cob', supply: 'corn', extras: ['dairy', 'salt'] },
  { id: 'creamed-corn', en: 'Creamed Corn', supply: 'corn', extras: ['dairy', 'sugar', 'salt'] },
  { id: 'southern-grits', en: 'Southern Grits', supply: 'corn', extras: ['dairy', 'salt'] },
  { id: 'cheese-grits', en: 'Cheese Grits', supply: 'corn', extras: ['dairy', 'salt'] },
  { id: 'sweet-potato-casserole', en: 'Sweet Potato Casserole', supply: 'sweet-potatoes', extras: ['dairy', 'sugar', 'seasoning'] },
  { id: 'cornbread-dressing', en: 'Cornbread Dressing', supply: 'corn', extras: ['flour', 'onions', 'seasoning'] },
  { id: 'southern-baked-beans', en: 'Southern Baked Beans', supply: 'beans', extras: ['pork-meat', 'sugar', 'onions'] },
  { id: 'succotash', en: 'Succotash', supply: 'beans', extras: ['corn', 'vegetables', 'seasoning'] },
  { id: 'squash-casserole', en: 'Squash Casserole', supply: 'vegetables', extras: ['dairy', 'flour', 'seasoning'] },
  { id: 'rice-field-peas', en: 'Rice and Field Peas', supply: 'rice', extras: ['field-peas', 'onions', 'seasoning'] },
  { id: 'southern-hoe-cakes', en: 'Southern Hoe Cakes', supply: 'corn', extras: ['flour', 'oil', 'salt'] },
  { id: 'chicken-dumplings', en: 'Chicken and Dumplings', supply: 'chicken', extras: ['flour', 'dairy', 'vegetables'] },
];
const buildSideFoods = (): Food[] =>
  SIDE_DISHES.map((dish) => ({
    id: `level1-sides-${dish.id}`,
    es: dish.en,
    en: dish.en,
    category: 'fried',
    icon: 'bowl',
    supply: dish.supply,
  }));
const sideFoodExtraSupplies: Record<string, string[]> = Object.fromEntries(
  SIDE_DISHES.map((dish) => [`level1-sides-${dish.id}`, dish.extras]),
);
type SauceDish = { id: string; en: string; supply: string; extras: string[] };
const SAUCE_DISHES: SauceDish[] = [
  { id: 'southern-brown-gravy', en: 'Southern Brown Gravy', supply: 'beef', extras: ['flour', 'onions', 'seasoning'] },
  { id: 'country-white-gravy', en: 'Country White Gravy', supply: 'dairy', extras: ['flour', 'pepper', 'salt'] },
  { id: 'sausage-gravy', en: 'Sausage Gravy', supply: 'pork-meat', extras: ['dairy', 'flour', 'pepper'] },
  { id: 'onion-gravy', en: 'Onion Gravy', supply: 'vegetables', extras: ['beef', 'flour', 'seasoning'] },
  { id: 'giblet-gravy', en: 'Giblet Gravy', supply: 'chicken', extras: ['flour', 'onions', 'seasoning'] },
  { id: 'southern-hot-sauce', en: 'Southern Hot Sauce', supply: 'red-peppers', extras: ['vinegar', 'garlic', 'salt'] },
  { id: 'pepper-vinegar-sauce', en: 'Pepper Vinegar Sauce', supply: 'vegetables', extras: ['vinegar', 'pepper', 'salt'] },
  { id: 'sweet-bbq-sauce', en: 'Sweet BBQ Sauce', supply: 'vegetables', extras: ['sugar', 'vinegar', 'seasoning'] },
  { id: 'smoky-bbq-sauce', en: 'Smoky BBQ Sauce', supply: 'vegetables', extras: ['sugar', 'vinegar', 'seasoning'] },
  { id: 'spicy-bbq-sauce', en: 'Spicy BBQ Sauce', supply: 'red-peppers', extras: ['vinegar', 'sugar', 'pepper'] },
  { id: 'carolina-vinegar-bbq-sauce', en: 'Carolina Vinegar BBQ Sauce', supply: 'vinegar', extras: ['sugar', 'pepper', 'seasoning'] },
  { id: 'carolina-mustard-bbq-sauce', en: 'Carolina Mustard BBQ Sauce', supply: 'mustard', extras: ['vinegar', 'sugar', 'pepper'] },
  { id: 'honey-mustard-sauce', en: 'Honey Mustard Sauce', supply: 'mustard', extras: ['honey', 'dairy', 'pepper'] },
  { id: 'southern-comeback-sauce', en: 'Southern Comeback Sauce', supply: 'dairy', extras: ['mustard', 'vinegar', 'red-peppers'] },
  { id: 'louisiana-remoulade', en: 'Louisiana Remoulade', supply: 'dairy', extras: ['mustard', 'red-peppers', 'seasoning'] },
  { id: 'tartar-sauce', en: 'Tartar Sauce', supply: 'dairy', extras: ['vinegar', 'onions', 'seasoning'] },
  { id: 'seafood-cocktail-sauce', en: 'Seafood Cocktail Sauce', supply: 'red-peppers', extras: ['sugar', 'vinegar', 'seasoning'] },
  { id: 'hot-honey-sauce', en: 'Hot Honey Sauce', supply: 'honey', extras: ['red-peppers', 'seasoning'] },
  { id: 'chow-chow-relish', en: 'Chow-Chow Relish', supply: 'vegetables', extras: ['vinegar', 'sugar', 'red-peppers'] },
  { id: 'pickled-pepper-relish', en: 'Pickled Pepper Relish', supply: 'red-peppers', extras: ['vinegar', 'sugar', 'onions'] },
];
const buildSauceFoods = (): Food[] => SAUCE_DISHES.map((dish) => ({
  id: dish.id, es: dish.en, en: dish.en, category: 'sauce', icon: 'soup', supply: dish.supply,
}));
const sauceFoodExtraSupplies: Record<string, string[]> = Object.fromEntries(
  SAUCE_DISHES.map((dish) => [dish.id, dish.extras]),
);
type DrinkDish = { id: string; en: string; supply: string; extras: string[] };
const DRINK_DISHES: DrinkDish[] = [
  { id: 'southern-sweet-tea', en: 'Southern Sweet Tea', supply: 'tea', extras: ['sugar'] },
  { id: 'fresh-lemonade', en: 'Fresh Lemonade', supply: 'fruit', extras: ['sugar'] },
  { id: 'strawberry-lemonade', en: 'Strawberry Lemonade', supply: 'fruit', extras: ['sugar'] },
  { id: 'peach-sweet-tea', en: 'Peach Sweet Tea', supply: 'tea', extras: ['fruit', 'sugar'] },
  { id: 'half-tea-half-lemonade', en: 'Half Tea / Half Lemonade', supply: 'tea', extras: ['fruit', 'sugar'] },
  { id: 'southern-fruit-punch', en: 'Southern Fruit Punch', supply: 'fruit', extras: ['sugar'] },
  { id: 'traditional-red-drink', en: 'Traditional Red Drink', supply: 'tea', extras: ['sugar'] },
  { id: 'cherry-kool-aid', en: 'Cherry Kool-Aid', supply: 'drink-mix', extras: ['sugar'] },
  { id: 'grape-kool-aid', en: 'Grape Kool-Aid', supply: 'drink-mix', extras: ['sugar'] },
  { id: 'orange-soda', en: 'Orange Soda', supply: 'soda', extras: [] },
  { id: 'grape-soda', en: 'Grape Soda', supply: 'soda', extras: [] },
  { id: 'strawberry-soda', en: 'Strawberry Soda', supply: 'soda', extras: [] },
  { id: 'root-beer', en: 'Root Beer', supply: 'soda', extras: [] },
  { id: 'cream-soda', en: 'Cream Soda', supply: 'soda', extras: ['dairy'] },
  { id: 'ginger-ale', en: 'Ginger Ale', supply: 'soda', extras: [] },
  { id: 'southern-sun-tea', en: 'Southern Sun Tea', supply: 'tea', extras: ['sugar'] },
  { id: 'watermelon-lemonade', en: 'Watermelon Lemonade', supply: 'fruit', extras: ['sugar'] },
  { id: 'iced-hibiscus-tea', en: 'Iced Hibiscus Tea', supply: 'tea', extras: ['sugar'] },
  { id: 'southern-buttermilk', en: 'Southern Buttermilk', supply: 'dairy', extras: [] },
  { id: 'hot-coffee', en: 'Hot Coffee', supply: 'coffee', extras: ['sugar', 'dairy'] },
];
const buildDrinkFoods = (): Food[] => DRINK_DISHES.map((dish) => ({
  id: dish.id, es: dish.en, en: dish.en, category: 'drink', icon: 'juice', supply: dish.supply,
}));
const drinkFoodExtraSupplies: Record<string, string[]> = Object.fromEntries(
  DRINK_DISHES.map((dish) => [dish.id, dish.extras]),
);
type DessertDish = { id: string; en: string; supply: string; extras: string[] };
const DESSERT_DISHES: DessertDish[] = [
  { id: 'sweet-potato-pie', en: 'Sweet Potato Pie', supply: 'sweet-potatoes', extras: ['flour', 'dairy', 'sugar'] },
  { id: 'peach-cobbler', en: 'Peach Cobbler', supply: 'fruit', extras: ['flour', 'dairy', 'sugar'] },
  { id: 'banana-pudding', en: 'Banana Pudding', supply: 'fruit', extras: ['condensed-milk', 'vanilla-extract', 'sugar'] },
  { id: 'red-velvet-cake', en: 'Red Velvet Cake', supply: 'dairy', extras: ['flour', 'sugar', 'vanilla-extract'] },
  { id: 'southern-pound-cake', en: 'Southern Pound Cake', supply: 'dairy', extras: ['flour', 'sugar', 'vanilla-extract'] },
  { id: '7-up-pound-cake', en: '7-Up Pound Cake', supply: 'dairy', extras: ['flour', 'sugar', 'vanilla-extract'] },
  { id: 'pecan-pie', en: 'Pecan Pie', supply: 'pecans', extras: ['flour', 'sugar', 'dairy'] },
  { id: 'chess-pie', en: 'Chess Pie', supply: 'dairy', extras: ['flour', 'sugar', 'vanilla-extract'] },
  { id: 'buttermilk-pie', en: 'Buttermilk Pie', supply: 'dairy', extras: ['flour', 'sugar'] },
  { id: 'blackberry-cobbler', en: 'Blackberry Cobbler', supply: 'fruit', extras: ['flour', 'dairy', 'sugar'] },
  { id: 'apple-cobbler', en: 'Apple Cobbler', supply: 'fruit', extras: ['flour', 'dairy', 'sugar'] },
  { id: 'southern-bread-pudding', en: 'Southern Bread Pudding', supply: 'dairy', extras: ['flour', 'vanilla-extract', 'sugar'] },
  { id: 'coconut-layer-cake', en: 'Coconut Layer Cake', supply: 'dairy', extras: ['flour', 'sugar', 'condensed-milk'] },
  { id: 'pineapple-upside-down-cake', en: 'Pineapple Upside-Down Cake', supply: 'fruit', extras: ['flour', 'sugar', 'dairy'] },
  { id: 'sock-it-to-me-cake', en: 'Sock-It-To-Me Cake', supply: 'dairy', extras: ['flour', 'sugar', 'vanilla-extract'] },
  { id: 'caramel-layer-cake', en: 'Caramel Layer Cake', supply: 'dairy', extras: ['flour', 'sugar', 'condensed-milk'] },
  { id: 'southern-tea-cakes', en: 'Southern Tea Cakes', supply: 'flour', extras: ['dairy', 'sugar', 'vanilla-extract'] },
  { id: 'lemon-pound-cake', en: 'Lemon Pound Cake', supply: 'dairy', extras: ['flour', 'sugar', 'fruit'] },
  { id: 'chocolate-fudge-cake', en: 'Chocolate Fudge Cake', supply: 'dairy', extras: ['flour', 'sugar', 'vanilla-extract'] },
  { id: 'strawberry-shortcake', en: 'Strawberry Shortcake', supply: 'fruit', extras: ['flour', 'dairy', 'sugar'] },
];
const buildDessertFoods = (): Food[] => DESSERT_DISHES.map((dish) => ({
  id: dish.id, es: dish.en, en: dish.en, category: 'dessert', icon: 'cake', supply: dish.supply,
}));
const dessertFoodExtraSupplies: Record<string, string[]> = Object.fromEntries(
  DESSERT_DISHES.map((dish) => [dish.id, dish.extras]),
);
const FOOD: Food[] = [
  { id: 'southern-fried-chicken', es: 'Southern Fried Chicken', en: 'Southern Fried Chicken', category: 'starch', icon: 'meat', supply: 'chicken' },
  { id: 'smothered-chicken', es: 'Smothered Chicken', en: 'Smothered Chicken', category: 'starch', icon: 'meat', supply: 'chicken' },
  { id: 'bbq-chicken', es: 'BBQ Chicken', en: 'BBQ Chicken', category: 'starch', icon: 'meat', supply: 'chicken' },
  { id: 'baked-chicken', es: 'Baked Chicken', en: 'Baked Chicken', category: 'starch', icon: 'meat', supply: 'chicken' },
  { id: 'fried-chicken-wings', es: 'Fried Chicken Wings', en: 'Fried Chicken Wings', category: 'starch', icon: 'meat', supply: 'chicken' },
  { id: 'smothered-turkey-wings', es: 'Smothered Turkey Wings', en: 'Smothered Turkey Wings', category: 'starch', icon: 'meat', supply: 'turkey' },
  { id: 'smoked-turkey-legs', es: 'Smoked Turkey Legs', en: 'Smoked Turkey Legs', category: 'starch', icon: 'meat', supply: 'turkey' },
  { id: 'fried-pork-chops', es: 'Fried Pork Chops', en: 'Fried Pork Chops', category: 'starch', icon: 'meat', supply: 'pork-meat' },
  { id: 'smothered-pork-chops', es: 'Smothered Pork Chops', en: 'Smothered Pork Chops', category: 'starch', icon: 'meat', supply: 'pork-meat' },
  { id: 'bbq-pork-ribs', es: 'BBQ Pork Ribs', en: 'BBQ Pork Ribs', category: 'starch', icon: 'meat', supply: 'pork-meat' },
  { id: 'bbq-beef-ribs', es: 'BBQ Beef Ribs', en: 'BBQ Beef Ribs', category: 'starch', icon: 'meat', supply: 'beef' },
  { id: 'pulled-pork', es: 'Pulled Pork', en: 'Pulled Pork', category: 'starch', icon: 'meat', supply: 'pork-meat' },
  { id: 'southern-baked-ham', es: 'Southern Baked Ham', en: 'Southern Baked Ham', category: 'starch', icon: 'meat', supply: 'pork-meat' },
  { id: 'braised-oxtails', es: 'Braised Oxtails', en: 'Braised Oxtails', category: 'starch', icon: 'meat', supply: 'beef' },
  { id: 'beef-pot-roast', es: 'Beef Pot Roast', en: 'Beef Pot Roast', category: 'starch', icon: 'meat', supply: 'beef' },
  { id: 'southern-meatloaf', es: 'Southern Meatloaf', en: 'Southern Meatloaf', category: 'starch', icon: 'meat', supply: 'beef' },
  { id: 'smothered-hamburger-steak', es: 'Smothered Hamburger Steak', en: 'Smothered Hamburger Steak', category: 'starch', icon: 'meat', supply: 'beef' },
  { id: 'country-fried-steak', es: 'Country Fried Steak', en: 'Country Fried Steak', category: 'starch', icon: 'meat', supply: 'beef' },
  { id: 'chicken-fried-steak', es: 'Chicken Fried Steak', en: 'Chicken Fried Steak', category: 'starch', icon: 'meat', supply: 'beef' },
  { id: 'liver-and-onions', es: 'Liver and Onions', en: 'Liver and Onions', category: 'starch', icon: 'meat', supply: 'beef' },
  { id: 'fried-chicken-livers', es: 'Fried Chicken Livers', en: 'Fried Chicken Livers', category: 'starch', icon: 'meat', supply: 'chicken' },
  { id: 'southern-neck-bones', es: 'Southern Neck Bones', en: 'Southern Neck Bones', category: 'starch', icon: 'meat', supply: 'pork-meat' },
  { id: 'smoked-ham-hocks', es: 'Smoked Ham Hocks', en: 'Smoked Ham Hocks', category: 'starch', icon: 'meat', supply: 'pork-meat' },
  { id: 'slow-cooked-pig-feet', es: 'Slow-Cooked Pig Feet', en: 'Slow-Cooked Pig Feet', category: 'starch', icon: 'meat', supply: 'pork-meat' },
  { id: 'chitterlings', es: 'Chitterlings (Chitlins)', en: 'Chitterlings (Chitlins)', category: 'starch', icon: 'meat', supply: 'pork-meat' },
  { id: 'fried-catfish', es: 'Fried Catfish', en: 'Fried Catfish', category: 'starch', icon: 'meat', supply: 'seafood' },
  { id: 'fried-whiting', es: 'Fried Whiting', en: 'Fried Whiting', category: 'starch', icon: 'meat', supply: 'seafood' },
  { id: 'fried-croaker', es: 'Fried Croaker', en: 'Fried Croaker', category: 'starch', icon: 'meat', supply: 'seafood' },
  { id: 'fried-tilapia', es: 'Fried Tilapia', en: 'Fried Tilapia', category: 'starch', icon: 'meat', supply: 'seafood' },
  { id: 'salmon-croquettes', es: 'Salmon Croquettes', en: 'Salmon Croquettes', category: 'starch', icon: 'meat', supply: 'seafood' },
  { id: 'fried-shrimp', es: 'Fried Shrimp', en: 'Fried Shrimp', category: 'starch', icon: 'meat', supply: 'seafood' },
  { id: 'grilled-shrimp', es: 'Grilled Shrimp', en: 'Grilled Shrimp', category: 'starch', icon: 'meat', supply: 'seafood' },
  { id: 'shrimp-creole', es: 'Shrimp Creole', en: 'Shrimp Creole', category: 'starch', icon: 'meat', supply: 'seafood' },
  { id: 'smothered-catfish', es: 'Smothered Catfish', en: 'Smothered Catfish', category: 'starch', icon: 'meat', supply: 'seafood' },
  { id: 'southern-fried-chicken-tenders', es: 'Southern Fried Chicken Tenders', en: 'Southern Fried Chicken Tenders', category: 'starch', icon: 'meat', supply: 'chicken' },
  ...buildSideFoods(),
  ...buildDrinkFoods(),
  ...buildDessertFoods(),
  ...buildSauceFoods(),
  { id: 'arrozamarillo', es: 'Arroz Amarillo', en: 'Yellow Rice', category: 'alacarte', icon: 'rice', supply: 'rice' },
  { id: 'arrozblancoalacarte', es: 'Arroz Blanco', en: 'White Rice', category: 'alacarte', icon: 'rice', supply: 'rice' },
  { id: 'cebollas', es: 'Cebollas', en: 'Onions', category: 'alacarte', icon: 'bowl', supply: 'fruit' },
  { id: 'gandulesalacarte', es: 'Gandules', en: 'Pigeon Peas', category: 'alacarte', icon: 'soup', supply: 'rice' },
  { id: 'garbanzosalacarte', es: 'Garbanzos', en: 'Chickpeas', category: 'alacarte', icon: 'soup', supply: 'rice' },
  { id: 'habichuelasblancas', es: 'Habichuelas Blancas', en: 'White Beans', category: 'alacarte', icon: 'soup', supply: 'rice' },
  { id: 'habichuelascoloradas', es: 'Habichuelas Coloradas', en: 'Red Beans', category: 'alacarte', icon: 'soup', supply: 'rice' },
  { id: 'habichuelasnegras', es: 'Habichuelas Negras', en: 'Black Beans', category: 'alacarte', icon: 'soup', supply: 'rice' },
  { id: 'habichuelasrosadas', es: 'Habichuelas Rosadas', en: 'Pink Beans', category: 'alacarte', icon: 'soup', supply: 'rice' },
  { id: 'huevoduro', es: 'Huevo Duro', en: 'Hard-Boiled Egg', category: 'alacarte', icon: 'bowl', supply: 'dairy' },
  { id: 'jamonillaalacarte', es: 'Jamonilla', en: 'Luncheon Meat', category: 'alacarte', icon: 'meat', supply: 'pork' },
  { id: 'maiz', es: 'Maíz', en: 'Corn', category: 'alacarte', icon: 'plantain', supply: 'fruit' },
  { id: 'papalhorno', es: 'Papa al Horno', en: 'Baked Potato', category: 'alacarte', icon: 'bowl', supply: 'plantain' },
  { id: 'papafrita', es: 'Papa Frita', en: 'French Fries', category: 'alacarte', icon: 'plantain', supply: 'plantain' },
  { id: 'salchichas', es: 'Salchichas', en: 'Sausages', category: 'alacarte', icon: 'meat', supply: 'pork' },
  { id: 'tomatelechuga', es: 'Tomate y Lechuga', en: 'Tomato and Lettuce', category: 'alacarte', icon: 'bowl', supply: 'fruit' },
];
const FOOD_EXTRA_SUPPLIES: Record<string, string[]> = {
  ...sideFoodExtraSupplies,
  ...sauceFoodExtraSupplies,
  ...drinkFoodExtraSupplies,
  ...dessertFoodExtraSupplies,
  'southern-fried-chicken': ['oil', 'flour', 'seasoning'],
  'smothered-chicken': ['onions', 'garlic', 'flour'],
  'bbq-chicken': ['sugar', 'red-peppers'],
  'baked-chicken': ['garlic', 'salt', 'pepper'],
  'fried-chicken-wings': ['oil', 'flour', 'seasoning'],
  'smothered-turkey-wings': ['onions', 'garlic', 'flour'],
  'smoked-turkey-legs': ['seasoning', 'salt'],
  'fried-pork-chops': ['oil', 'flour', 'seasoning'],
  'smothered-pork-chops': ['onions', 'garlic', 'flour'],
  'bbq-pork-ribs': ['sugar', 'red-peppers', 'onions'],
  'bbq-beef-ribs': ['sugar', 'red-peppers', 'onions'],
  'pulled-pork': ['onions', 'red-peppers'],
  'southern-baked-ham': ['sugar', 'fruit'],
  'braised-oxtails': ['onions', 'garlic', 'bell-peppers'],
  'beef-pot-roast': ['potatoes', 'onions', 'garlic'],
  'southern-meatloaf': ['flour', 'onions', 'bell-peppers'],
  'smothered-hamburger-steak': ['onions', 'flour'],
  'country-fried-steak': ['oil', 'flour'],
  'chicken-fried-steak': ['oil', 'flour'],
  'liver-and-onions': ['onions'],
  'fried-chicken-livers': ['oil', 'flour'],
  'southern-neck-bones': ['onions', 'garlic'],
  'smoked-ham-hocks': ['onions', 'garlic'],
  'slow-cooked-pig-feet': ['onions', 'garlic'],
  chitterlings: ['onions', 'garlic', 'seasoning'],
  'fried-catfish': ['oil', 'flour', 'seasoning'],
  'fried-whiting': ['oil', 'flour', 'seasoning'],
  'fried-croaker': ['oil', 'flour', 'seasoning'],
  'fried-tilapia': ['oil', 'flour', 'seasoning'],
  'salmon-croquettes': ['oil', 'flour', 'onions'],
  'fried-shrimp': ['oil', 'flour', 'seasoning'],
  'grilled-shrimp': ['garlic', 'pepper'],
  'shrimp-creole': ['onions', 'bell-peppers', 'garlic'],
  'smothered-catfish': ['onions', 'bell-peppers', 'flour'],
  'southern-fried-chicken-tenders': ['oil', 'flour', 'seasoning'],
  arroz: ['pigeon-peas', 'lard', 'culantro', 'cilantro', 'salt'],
  mofongo: ['garlic', 'salt'],
  tostones: ['oil', 'salt'],
  maduros: ['oil'],
  arrozblanco: ['red-kidney-beans', 'lard'],
  piononos: ['oil', 'flour'],
  rallados: ['yuca', 'oil', 'flour'],
  rellenos: ['potatoes', 'oil', 'flour'],
  alcapurriasyuca: ['yuca', 'oil'],
  alcapurriasmasa: ['oil', 'flour'],
  aranitas: ['oil'],
  arrozmaiz: ['corn', 'green-peas', 'bell-peppers', 'lard'],
  arroznegras: ['black-beans', 'bell-peppers', 'lard'],
  arroztocino: ['lard', 'onions'],
  arrozjunto: ['green-peas', 'bell-peppers', 'onions'],
  bacalaitos: ['oil', 'flour'],
  empanadas: ['oil', 'flour'],
  sorullos: ['corn', 'oil', 'flour'],
  yucaalcaparrado: ['yuca', 'garlic', 'onions'],
  canoas: ['oil'],
  pastelesmasa: ['lard'],
  pastelesyuca: ['yuca'],
  pastelillo: ['oil', 'flour'],
  bistec: ['beef', 'oil', 'garlic', 'onions', 'pepper'],
  albondigas: ['beef', 'oil', 'flour', 'garlic'],
  alitas: ['chicken', 'oil', 'flour'],
  carne: ['pork-meat', 'oil', 'garlic'],
  chuletas: ['pork-meat', 'oil', 'garlic'],
  costillas: ['pork-meat', 'oil', 'garlic'],
  jamonilla: ['pork-meat', 'oil'],
  croquetasjamon: ['pork-meat', 'oil', 'flour'],
  longaniza: ['pork-meat', 'oil', 'garlic'],
  morcilla: ['pork-meat', 'oil'],
  orejas: ['pork-meat', 'oil'],
  patitas: ['pork-meat', 'oil'],
  pechuga: ['chicken', 'oil', 'flour'],
  pinchoscerdo: ['pork-meat', 'onions', 'bell-peppers'],
  pinchosres: ['beef', 'onions', 'bell-peppers'],
  pinchospollo: ['chicken', 'onions', 'bell-peppers'],
  pollo: ['chicken', 'oil', 'flour'],
  chicharronespollo: ['chicken', 'oil'],
  quipes: ['beef', 'oil', 'flour'],
  salchichon: ['pork-meat', 'oil'],
  chicharron: ['pork-meat', 'oil'],
  trocitospollo: ['chicken', 'oil', 'flour'],
  habichuelas: ['red-kidney-beans', 'onions', 'garlic', 'culantro', 'cilantro'],
  ensaladaaguacate: ['onions'],
  ensaladapapa: ['potatoes', 'onions'],
  gandules: ['pigeon-peas', 'onions', 'garlic', 'culantro', 'cilantro'],
  arrozamarillo: ['green-peas', 'red-peppers', 'bell-peppers', 'lard'],
  cebollas: ['onions'],
  gandulesalacarte: ['pigeon-peas'],
  habichuelasblancas: ['white-beans', 'onions', 'garlic'],
  habichuelascoloradas: ['red-kidney-beans', 'onions', 'garlic'],
  habichuelasnegras: ['black-beans', 'onions', 'garlic'],
  habichuelasrosadas: ['pink-beans', 'onions', 'garlic'],
  maiz: ['corn'],
  papalhorno: ['potatoes', 'salt'],
  papafrita: ['potatoes', 'oil', 'salt'],
  salchichas: ['pork-meat', 'oil'],
};
const CATEGORY: Record<Category, { es: string; en: string; color: string }> = {
  starch: { es: 'Proteins', en: 'PROTEINS', color: 'yellow' }, fried: { es: 'Sides', en: 'SIDES', color: 'orange' },
  drink: { es: 'Bebida', en: 'Drink', color: 'blue' }, dessert: { es: 'Postre', en: 'DESSERTS', color: 'pink' },
  sauce: { es: 'Salsas', en: 'SAUCES', color: 'green' },
  alacarte: { es: 'A la carta', en: 'A la carte', color: 'black' },
};
const SUPPLY_IDS = new Set(SUPPLY_CATALOG.map((item) => item.id));
const SUPPLY_REFERENCE_ALIASES: Record<string, string> = {
  rice: 'long-grain-white-rice', plantain: 'sweet-potatoes-yams', pork: 'salt-pork',
  fruit: 'fresh-peaches', dairy: 'whole-milk', seasoning: 'seasoned-salt',
  oil: 'vegetable-cooking-oil', lard: 'bacon-drippings',
  'black-beans': 'black-eyed-peas', 'white-beans': 'lima-beans',
  'pink-beans': 'pinto-beans', 'pigeon-peas': 'black-eyed-peas', 'field-peas': 'pinto-beans',
  'green-peas': 'lima-beans', pasta: 'elbow-macaroni', 'sweet-potatoes': 'sweet-potatoes-yams',
  'red-peppers': 'red-bell-peppers', 'bell-peppers': 'green-bell-peppers',
  beef: 'beef-chuck-roast', chicken: 'whole-chicken', turkey: 'turkey-wings',
  seafood: 'catfish-fillets', vegetables: 'fresh-collard-greens', beans: 'black-eyed-peas',
  vinegar: 'apple-cider-vinegar', mustard: 'yellow-mustard', tea: 'black-tea-bags',
  'drink-mix': 'cherry-drink-mix', soda: 'orange-soda', coffee: 'ground-coffee',
  'pork-meat': 'pork-chops', yuca: 'white-potatoes', potatoes: 'white-potatoes',
  flour: 'all-purpose-flour', 'condensed-milk': 'sweetened-condensed-milk',
  onions: 'white-onions', garlic: 'fresh-garlic', corn: 'fresh-corn',
  culantro: 'celery', cilantro: 'celery', sugar: 'granulated-sugar',
  salt: 'kosher-salt', pepper: 'black-pepper',
};
const FOOD_PRIMARY_SUPPLIES: Record<string, string> = {
  'southern-fried-chicken': 'whole-chicken', 'smothered-chicken': 'chicken-breasts',
  'bbq-chicken': 'whole-chicken', 'baked-chicken': 'chicken-breasts',
  'fried-chicken-wings': 'chicken-wings', 'smothered-turkey-wings': 'turkey-wings',
  'smoked-turkey-legs': 'turkey-legs', 'fried-pork-chops': 'pork-chops',
  'smothered-pork-chops': 'pork-chops', 'bbq-pork-ribs': 'pork-spare-ribs',
  'bbq-beef-ribs': 'beef-ribs', 'pulled-pork': 'salt-pork', 'southern-baked-ham': 'smoked-ham',
  'braised-oxtails': 'beef-oxtails', 'beef-pot-roast': 'beef-chuck-roast',
  'southern-meatloaf': 'ground-beef', 'smothered-hamburger-steak': 'ground-beef',
  'country-fried-steak': 'beef-cube-steak', 'chicken-fried-steak': 'beef-cube-steak',
  'liver-and-onions': 'beef-liver', 'fried-chicken-livers': 'whole-chicken',
  'southern-neck-bones': 'salt-pork', 'smoked-ham-hocks': 'smoked-ham-hocks',
  'slow-cooked-pig-feet': 'pig-feet', chitterlings: 'chitterlings',
  'fried-catfish': 'catfish-fillets', 'smothered-catfish': 'catfish-fillets',
  'fried-whiting': 'whiting-fish', 'fried-croaker': 'croaker-fish',
  'fried-tilapia': 'tilapia-fillets', 'salmon-croquettes': 'canned-salmon',
  'fried-shrimp': 'raw-shrimp', 'grilled-shrimp': 'raw-shrimp', 'shrimp-creole': 'raw-shrimp',
  'level1-sides-baked-macaroni-cheese': 'elbow-macaroni',
  'level1-sides-collard-greens': 'fresh-collard-greens',
  'level1-sides-mustard-greens': 'mustard-greens',
  'level1-sides-turnip-greens': 'turnip-greens',
  'level1-sides-candied-yams': 'sweet-potatoes-yams',
  'level1-sides-butter-beans': 'lima-beans', 'level1-sides-lima-beans': 'lima-beans',
  'level1-sides-pinto-beans': 'pinto-beans', 'level1-sides-red-beans-rice': 'long-grain-white-rice',
  'level1-sides-white-rice': 'long-grain-white-rice',
  'level1-sides-rice-brown-gravy': 'long-grain-white-rice',
  'level1-sides-southern-cornbread': 'yellow-cornmeal',
  'level1-sides-hot-water-cornbread': 'yellow-cornmeal',
  'level1-sides-buttermilk-biscuits': 'biscuit-flour-baking-mix',
  'level1-sides-hush-puppies': 'yellow-cornmeal',
  'level1-sides-fried-okra': 'fresh-okra',
  'level1-sides-fried-green-tomatoes': 'green-tomatoes',
  'level1-sides-southern-cabbage': 'green-cabbage',
  'level1-sides-fried-cabbage-bacon': 'green-cabbage',
  'level1-sides-green-beans-smoked-turkey': 'fresh-green-beans',
  'level1-sides-southern-potato-salad': 'white-potatoes',
  'level1-sides-creamy-coleslaw': 'green-cabbage',
  'level1-sides-deviled-eggs': 'eggs', 'level1-sides-mashed-potatoes': 'white-potatoes',
  'level1-sides-french-fries': 'white-potatoes',
  'level1-sides-sweet-potato-fries': 'sweet-potatoes-yams',
  'level1-sides-southern-corn-pudding': 'fresh-corn',
  'level1-sides-buttered-corn-cob': 'fresh-corn',
  'level1-sides-creamed-corn': 'fresh-corn',
  'level1-sides-southern-grits': 'stone-ground-grits',
  'level1-sides-cheese-grits': 'stone-ground-grits',
  'level1-sides-sweet-potato-casserole': 'sweet-potatoes-yams',
  'level1-sides-cornbread-dressing': 'cornbread-mix',
  'level1-sides-southern-baked-beans': 'red-kidney-beans',
  'level1-sides-succotash': 'lima-beans',
  'level1-sides-squash-casserole': 'yellow-squash',
  'level1-sides-rice-field-peas': 'long-grain-white-rice',
  'level1-sides-southern-hoe-cakes': 'yellow-cornmeal',
  'level1-sides-chicken-dumplings': 'whole-chicken',
  'southern-brown-gravy': 'beef-broth', 'country-white-gravy': 'white-gravy-mix',
  'sausage-gravy': 'smoked-sausage', 'onion-gravy': 'white-onions',
  'giblet-gravy': 'chicken-stock', 'southern-hot-sauce': 'hot-sauce',
  'pepper-vinegar-sauce': 'pickled-peppers', 'sweet-bbq-sauce': 'bbq-sauce-base',
  'smoky-bbq-sauce': 'bbq-sauce-base', 'spicy-bbq-sauce': 'cayenne-pepper',
  'carolina-vinegar-bbq-sauce': 'apple-cider-vinegar',
  'carolina-mustard-bbq-sauce': 'yellow-mustard', 'honey-mustard-sauce': 'yellow-mustard',
  'southern-comeback-sauce': 'mayonnaise', 'louisiana-remoulade': 'mayonnaise',
  'tartar-sauce': 'mayonnaise', 'seafood-cocktail-sauce': 'tomato-ketchup',
  'hot-honey-sauce': 'honey', 'chow-chow-relish': 'pickle-relish',
  'pickled-pepper-relish': 'pickled-peppers',
  'southern-sweet-tea': 'black-tea-bags', 'fresh-lemonade': 'fresh-lemons',
  'strawberry-lemonade': 'fresh-lemons', 'peach-sweet-tea': 'black-tea-bags',
  'half-tea-half-lemonade': 'black-tea-bags', 'southern-fruit-punch': 'fruit-punch-concentrate',
  'traditional-red-drink': 'hibiscus-tea', 'cherry-kool-aid': 'cherry-drink-mix',
  'grape-kool-aid': 'grape-drink-mix', 'orange-soda': 'orange-soda',
  'grape-soda': 'grape-soda', 'strawberry-soda': 'strawberry-soda',
  'root-beer': 'root-beer', 'cream-soda': 'cream-soda', 'ginger-ale': 'ginger-ale',
  'southern-sun-tea': 'black-tea-bags', 'watermelon-lemonade': 'watermelon-syrup',
  'iced-hibiscus-tea': 'hibiscus-tea', 'southern-buttermilk': 'buttermilk',
  'hot-coffee': 'ground-coffee',
  'sweet-potato-pie': 'sweet-potatoes', 'peach-cobbler': 'fresh-peaches',
  'banana-pudding': 'fresh-bananas', 'red-velvet-cake': 'cream-cheese',
  'southern-pound-cake': 'butter', '7-up-pound-cake': 'butter', 'pecan-pie': 'pecans',
  'chess-pie': 'eggs', 'buttermilk-pie': 'buttermilk', 'blackberry-cobbler': 'blackberries',
  'apple-cobbler': 'fresh-apples', 'southern-bread-pudding': 'whole-milk',
  'coconut-layer-cake': 'shredded-coconut',
  'pineapple-upside-down-cake': 'canned-pineapple', 'sock-it-to-me-cake': 'butter',
  'caramel-layer-cake': 'brown-sugar', 'southern-tea-cakes': 'all-purpose-flour',
  'lemon-pound-cake': 'fresh-lemons', 'chocolate-fudge-cake': 'cocoa-powder',
  'strawberry-shortcake': 'strawberries',
  arrozamarillo: 'long-grain-white-rice', arrozblancoalacarte: 'long-grain-white-rice',
};
const FOOD_REFERENCE_OVERRIDES: Record<string, Record<string, string>> = {
  'strawberry-lemonade': { fruit: 'strawberries' },
  'peach-sweet-tea': { fruit: 'fresh-peaches' },
  'half-tea-half-lemonade': { fruit: 'fresh-lemons' },
  'watermelon-lemonade': { fruit: 'watermelon-syrup' },
  'traditional-red-drink': { tea: 'hibiscus-tea' },
  'iced-hibiscus-tea': { tea: 'hibiscus-tea' },
  'cherry-kool-aid': { 'drink-mix': 'cherry-drink-mix' },
  'grape-kool-aid': { 'drink-mix': 'grape-drink-mix' },
  'orange-soda': { soda: 'orange-soda' }, 'grape-soda': { soda: 'grape-soda' },
  'strawberry-soda': { soda: 'strawberry-soda' }, 'root-beer': { soda: 'root-beer' },
  'cream-soda': { soda: 'cream-soda' }, 'ginger-ale': { soda: 'ginger-ale' },
  'southern-buttermilk': { dairy: 'buttermilk' },
  'level1-sides-butter-beans': { beans: 'lima-beans' },
  'level1-sides-lima-beans': { beans: 'lima-beans' },
  'level1-sides-pinto-beans': { beans: 'pinto-beans' },
  'level1-sides-succotash': { beans: 'lima-beans', vegetables: 'fresh-green-beans' },
  'level1-sides-cheese-grits': { dairy: 'cheddar-cheese' },
  'level1-sides-baked-macaroni-cheese': { dairy: 'cheddar-cheese' },
  'level1-sides-green-beans-smoked-turkey': { turkey: 'turkey-wings' },
  'level1-sides-southern-potato-salad': { dairy: 'mayonnaise' },
  'level1-sides-creamy-coleslaw': { dairy: 'mayonnaise' },
  'level1-sides-mashed-potatoes': { dairy: 'butter' },
  'level1-sides-buttered-corn-cob': { dairy: 'butter' },
  'level1-sides-southern-grits': { dairy: 'butter' },
  'level1-sides-southern-corn-pudding': { dairy: 'whole-milk' },
  'level1-sides-creamed-corn': { dairy: 'whole-milk' },
  'level1-sides-squash-casserole': { vegetables: 'yellow-squash' },
  'level1-sides-fried-cabbage-bacon': { 'pork-meat': 'bacon' },
  'level1-sides-collard-greens': { 'pork-meat': 'smoked-ham-hocks' },
  'level1-sides-mustard-greens': { 'pork-meat': 'smoked-ham-hocks' },
  'level1-sides-turnip-greens': { 'pork-meat': 'smoked-ham-hocks' },
};
function resolveSupplyReference(reference: string, foodId?: string): string | undefined {
  const special = foodId ? FOOD_REFERENCE_OVERRIDES[foodId]?.[reference] : undefined;
  if (special && SUPPLY_IDS.has(special)) return special;
  const normalized = supplyId(reference);
  if (SUPPLY_IDS.has(normalized)) return normalized;
  const alias = SUPPLY_REFERENCE_ALIASES[reference];
  return alias && SUPPLY_IDS.has(alias) ? alias : undefined;
}
function recipeSupplyIds(food: Food): string[] {
  const primary = FOOD_PRIMARY_SUPPLIES[food.id] ?? resolveSupplyReference(food.supply, food.id);
  const extras = FOOD_EXTRA_SUPPLIES[food.id] ?? [];
  return [...new Set([
    primary,
    ...extras.map((item) => resolveSupplyReference(item, food.id)),
  ].filter((id): id is string => Boolean(id && SUPPLY_IDS.has(id))))];
}
const SUPPLY_DEFAULTS: Record<SupplySection, { qty: number; max: number; cost: number; pack: number; icon: string }> = {
  proteins: { qty: 16, max: 24, cost: 13, pack: 8, icon: '✦' },
  produce: { qty: 18, max: 30, cost: 6, pack: 10, icon: '✿' },
  sauces: { qty: 14, max: 24, cost: 5, pack: 8, icon: '◌' },
  baking: { qty: 16, max: 24, cost: 6, pack: 8, icon: '◉' },
  drinks: { qty: 16, max: 30, cost: 6, pack: 10, icon: '◌' },
  cooking: { qty: 18, max: 30, cost: 5, pack: 10, icon: '✧' },
};
const INITIAL_SUPPLIES: Supply[] = SUPPLY_CATALOG.map((item) => ({
  ...item,
  es: item.en,
  ...SUPPLY_DEFAULTS[item.section],
}));
const LEGACY_SUPPLY_IDS = [
  'rice', 'plantain', 'pork', 'fruit', 'dairy', 'seasoning', 'oil', 'lard',
  'banana-leaf', 'black-beans', 'white-beans', 'red-kidney-beans', 'pink-beans',
  'pigeon-peas', 'black-eyed-peas', 'field-peas', 'pasta', 'eggs', 'sweet-potatoes',
  'pecans', 'green-peas', 'red-peppers', 'bell-peppers', 'beef', 'chicken', 'turkey',
  'seafood', 'vegetables', 'beans', 'vinegar', 'mustard', 'honey', 'tea', 'drink-mix',
  'soda', 'coffee', 'pork-meat', 'yuca', 'potatoes', 'flour', 'condensed-milk',
  'onions', 'garlic', 'corn', 'culantro', 'cilantro', 'aluminum-foil', 'plates',
  'cups', 'utensils', 'napkins', 'vanilla-extract', 'sugar', 'salt', 'pepper',
];
const RETIRED_SUPPLY_IDS = new Set([
  ...LEGACY_SUPPLY_IDS.filter((id) => !SUPPLY_IDS.has(id)),
  'malta', 'kola-champagne', 'recao', 'parchment-paper',
]);
function seededHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
function shuffledCatalog(seed: string) {
  return [...SUPPLY_CATALOG].sort((a, b) =>
    seededHash(`${seed}:${a.id}`) - seededHash(`${seed}:${b.id}`) || a.id.localeCompare(b.id),
  );
}
const STAGE_SUPPLY_ROTATION = shuffledCatalog('soul-food-stage-catalog');
function visibleSuppliesForStage(inventory: Supply[], order: Slot[], level: number, stage: number): Supply[] {
  const stageIndex = Math.max(0, Math.min(4, stage - 1));
  const start = Math.floor((stageIndex * STAGE_SUPPLY_ROTATION.length) / 5);
  const end = Math.floor(((stageIndex + 1) * STAGE_SUPPLY_ROTATION.length) / 5);
  const stagePool = STAGE_SUPPLY_ROTATION.slice(start, end).map((item) => item.id);
  const required = order.flatMap((slot) => {
    const food = FOOD.find((candidate) => candidate.id === slot.foodId);
    return food ? recipeSupplyIds(food) : [];
  });
  const candidateIds = [...new Set([
    ...required,
    ...stagePool,
    ...shuffledCatalog(`soul-food-level-${level}-stage-${stage}`).map((item) => item.id),
  ])].slice(0, 55);
  const supplyById = new Map(inventory.map((item) => [item.id, item]));
  return candidateIds.map((id) => supplyById.get(id)).filter((item): item is Supply => Boolean(item));
}
const CONFIG = { stageOrders: [10, 15, 25, 35, 50], stagesPerLevel: 5, basePoints: 100, maxSpeedBonus: 100, coinsPerOrder: 18, lowStock: 5, alertSeconds: 55 };
const DEFAULT: Save = { score: 0, highScore: 0, coins: 120, orders: 0, stage: 1, stageOrders: 0, level: 1, inventory: INITIAL_SUPPLIES, sound: true, music: true };
function normalizeSave(value: unknown): Save {
  if (!value || typeof value !== 'object') return { ...DEFAULT, inventory: INITIAL_SUPPLIES.map((item) => ({ ...item })) };
  const parsed = value as Partial<Save> & { language?: string };
  delete parsed.language;
  const savedInventory = Array.isArray(parsed.inventory) ? parsed.inventory : [];
  const savedById = new Map(savedInventory.map((item) => [item.id, item]));
  const migratedById = new Map<string, Supply>();
  for (const item of savedInventory) {
    if (SUPPLY_IDS.has(item.id)) continue;
    const targetId = resolveSupplyReference(item.id);
    if (!targetId || RETIRED_SUPPLY_IDS.has(item.id) && !SUPPLY_REFERENCE_ALIASES[item.id]) continue;
    const existing = migratedById.get(targetId);
    if (!existing || (Number(item.qty) || 0) > (Number(existing.qty) || 0)) migratedById.set(targetId, item);
  }
  const inventory = INITIAL_SUPPLIES.map((item) => {
    const saved = savedById.get(item.id) ?? migratedById.get(item.id);
    if (!saved) return { ...item };
    const savedQty = Number(saved.qty);
    return {
      ...item,
      qty: Number.isFinite(savedQty) ? Math.min(item.max, Math.max(0, savedQty)) : item.qty,
    };
  });
  return { ...DEFAULT, ...parsed, stageOrders: parsed.stageOrders ?? 0, inventory };
}

function isProgressFurther(
  candidate: Pick<Save, 'level' | 'stage' | 'stageOrders'>,
  comparison: Pick<Save, 'level' | 'stage' | 'stageOrders'>,
): boolean {
  const candidateProgress = [candidate.level, candidate.stage, candidate.stageOrders];
  const comparisonProgress = [comparison.level, comparison.stage, comparison.stageOrders];
  return candidateProgress.some((value, index) =>
    value !== comparisonProgress[index] && value > comparisonProgress[index] &&
    candidateProgress.slice(0, index).every((prior, priorIndex) => prior === comparisonProgress[priorIndex]),
  );
}

function mergeSaves(remote: Save, local: Save): Save {
  const localIsFurther = isProgressFurther(local, remote);
  const progression = localIsFurther ? local : remote;
  const localInventory = new Map(local.inventory.map((item) => [item.id, item]));
  return {
    ...progression,
    score: Math.max(remote.score, local.score),
    highScore: Math.max(remote.highScore, local.highScore),
    coins: Math.max(remote.coins, local.coins),
    orders: Math.max(remote.orders, local.orders),
    inventory: INITIAL_SUPPLIES.map((item) => ({
      ...item,
      qty: Math.max(
        remote.inventory.find((supply) => supply.id === item.id)?.qty ?? item.qty,
        localInventory.get(item.id)?.qty ?? item.qty,
      ),
    })),
    sound: local.sound,
    music: local.music,
  };
}

function mergeUnsavedSave(remote: Save, local: Save, baseline: Save): Save {
  const changedLocally = <K extends keyof Save>(key: K) =>
    JSON.stringify(local[key]) !== JSON.stringify(baseline[key]);
  const localProgressChanged =
    local.level !== baseline.level ||
    local.stage !== baseline.stage ||
    local.stageOrders !== baseline.stageOrders;
  const progression = localProgressChanged && isProgressFurther(local, remote) ? local : remote;
  const localInventory = new Map(local.inventory.map((item) => [item.id, item]));
  const baselineInventory = new Map(baseline.inventory.map((item) => [item.id, item]));
  return {
    ...remote,
    ...(localProgressChanged
      ? { level: progression.level, stage: progression.stage, stageOrders: progression.stageOrders }
      : {}),
    score: changedLocally('score') ? local.score : remote.score,
    highScore: changedLocally('highScore') ? local.highScore : remote.highScore,
    coins: changedLocally('coins') ? local.coins : remote.coins,
    orders: changedLocally('orders') ? local.orders : remote.orders,
    sound: changedLocally('sound') ? local.sound : remote.sound,
    music: changedLocally('music') ? local.music : remote.music,
    inventory: INITIAL_SUPPLIES.map((item) => {
      const remoteSupply = remote.inventory.find((supply) => supply.id === item.id);
      const localSupply = localInventory.get(item.id);
      const baselineSupply = baselineInventory.get(item.id);
      return {
        ...item,
        qty: localSupply && baselineSupply && localSupply.qty !== baselineSupply.qty
          ? localSupply.qty
          : remoteSupply?.qty ?? item.qty,
      };
    }),
  };
}

async function readSaveEnvelope(response: Response, allowConflict = false): Promise<SaveEnvelope> {
  const body = await response.json() as Partial<SaveEnvelope> & { error?: string };
  if ((!response.ok && !(allowConflict && response.status === 409)) || typeof body.revision !== 'number' || !('save' in body)) {
    throw new Error(body.error || 'Your saved game could not be loaded.');
  }
  return {
    save: body.save ? normalizeSave(body.save) : null,
    revision: body.revision,
    updatedAt: typeof body.updatedAt === 'string' ? body.updatedAt : null,
  };
}

async function writeSaveEnvelope(save: Save, revision: number): Promise<{ conflict: boolean; envelope: SaveEnvelope }> {
  const response = await fetch('/api/game/save', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ save, revision }),
  });
  if (!response.ok && response.status !== 409) {
    const body = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(body.error || 'Your game could not be saved to your account.');
  }
  return { conflict: response.status === 409, envelope: await readSaveEnvelope(response, true) };
}

function readPendingSave(userId: string): { save: Save; revision: number } | null {
  try {
    const pending = JSON.parse(localStorage.getItem(PENDING_SAVE_KEY) || 'null') as {
      userId?: unknown;
      save?: unknown;
      revision?: unknown;
    } | null;
    if (pending?.userId !== userId || !pending.save || typeof pending.save !== 'object') return null;
    return {
      save: normalizeSave(pending.save as Partial<Save>),
      revision: typeof pending.revision === 'number' ? pending.revision : 0,
    };
  } catch {
    return null;
  }
}

function queuePendingSave(userId: string, save: Save, revision: number): void {
  localStorage.setItem(PENDING_SAVE_KEY, JSON.stringify({ userId, save, revision }));
}

function discardPendingSaveForOtherUser(userId: string): void {
  try {
    const pending = JSON.parse(localStorage.getItem(PENDING_SAVE_KEY) || 'null') as { userId?: unknown } | null;
    if (pending && pending.userId !== userId) localStorage.removeItem(PENDING_SAVE_KEY);
  } catch {
    localStorage.removeItem(PENDING_SAVE_KEY);
  }
}

function clearPendingSave(userId: string, saved: Save): void {
  const pending = readPendingSave(userId);
  if (pending && JSON.stringify(pending.save) === JSON.stringify(saved)) {
    localStorage.removeItem(PENDING_SAVE_KEY);
  }
}
const TEXT = {
  en: { front: 'FRONT END', frontSub: 'TAKE CUSTOMER ORDERS', back: 'BACK END', backSub: 'BUY SUPPLIES', play: 'PLAY', take: 'One order, coming right up!', ticket: 'HOUSE SPECIAL', complete: 'READY TO SERVE!', next: 'Next customer', pause: 'Paused', resume: 'Keep playing', settings: 'Settings', sound: 'Sound effects', music: 'Music', return: 'RETURN TO FRONT END', buy: 'PURCHASE', total: 'Purchase total', after: 'Coins after', insufficient: 'Not enough coins for this purchase', stock: 'In stock', status: 'STATUS', purchase: 'BUY', coins: 'COINS', itemUnit: 'items', outOfStock: 'OUT OF STOCK', enough: 'ENOUGH', lowStatus: 'LOW', criticalStatus: 'CRITICAL', outStatus: 'OUT', stage: 'STAGE', level: 'LEVEL', orders: 'orders', low: 'Heads up! Running low', restock: 'Visit the stockroom', restockBonus: 'SUPPLY BONUS!', bonusWindow: 'Purchase before time runs out for +12 coins and +60 points', continue: 'Continue', stageComplete: 'STAGE COMPLETE!', levelComplete: 'LEVEL COMPLETE!', newStage: 'Next stage', reset: 'Reset saved game', resetConfirm: 'Clear all game progress?', restartStage: 'Restart stage', restartConfirm: 'Restart this stage? Current stage progress will be cleared.', returnHome: 'Return home', rotate: 'LANDSCAPE MODE', rotateSub: 'Soul Food is designed for landscape play on every device. Rotate your screen to continue.', served: 'ORDERS SERVED', customers: 'In line', choose: 'Tap each dish to fill the order', ready: 'Serve order', pauseTitle: 'Take a little break', lost: 'That customer had to leave!', bonus: 'Nice work!', closed: 'Close this window to return to the game' },
};
const GUIDE_TEXT = {
  title: 'How to Play',
  intro: 'Run the counter, keep the stockroom ready, and serve every order.',
  sections: [
    { title: 'Fill each order', body: 'Tap a food, then tap its matching spot on the serving plate. On phones, swipe the food pictures to scroll and tap to select; no dragging is needed. With a mouse, drag anywhere on a food card. Match both the category and the exact dish; the order serves automatically when every spot is filled.' },
    { title: 'Levels and stages', body: 'There are unlimited levels. Each level has 5 stages: serve 10 orders, then 15, 25, 35, and 50. That is 135 orders per level. Goals repeat on later levels, while the timer gets shorter as levels rise (down to 25 seconds).' },
    { title: 'New menu categories', body: 'Level 1 starts with Proteins, Sides, and Drinks. Sauces unlock as the fourth column at Level 2, Desserts unlock as the fifth column at Level 3, and A la carte unlocks at Level 4.' },
    { title: 'The Back End stockroom', body: 'Every served dish uses its matching ingredient from inventory. Visit the Back End to buy supply packs with coins; the customer timer pauses while you shop, and you return to the same order. Restock when the low-stock warning appears. Buying during its 55-second supply bonus earns 12 extra coins and 60 points.' },
    { title: 'Earn and improve', body: 'Each completed order earns 18 coins and points, with a speed bonus for serving quickly. Spend coins on supplies so the Front End can keep serving. Your progress and inventory are saved in this browser.' },
  ],
  close: 'GOT IT',
  stageLabel: 'Orders per stage',
  levelLabel: 'Levels',
  unlimited: 'Unlimited',
};
const icons = { rice: Wheat, plantain: Flower2, meat: Sparkles, juice: CupSoda, coconut: CupSoda, cake: Flower2, bowl: ShoppingBasket, soup: ShoppingBasket };
const supplyIconsBySection: Record<SupplySection, typeof Wheat> = {
  proteins: Fish, produce: Flower2, sauces: ShoppingBasket, baking: Wheat, drinks: CupSoda, cooking: Sparkles,
};
const SPRITE_FOODS = new Set(['arroz', 'mofongo', 'tostones', 'maduros']);
let gameAudio: AudioContext | null = null;
const FOOD_IMAGES: Partial<Record<string, string>> = {
  'southern-fried-chicken': `${ART}proteins/southern-fried-chicken.webp`,
  'smothered-chicken': `${ART}proteins/smothered-chicken.webp`,
  'bbq-chicken': `${ART}proteins/bbq-chicken.webp`,
  'baked-chicken': `${ART}proteins/baked-chicken.webp`,
  'fried-chicken-wings': `${ART}proteins/fried-chicken-wings.webp`,
  'smothered-turkey-wings': `${ART}proteins/smothered-turkey-wings.webp`,
  'smoked-turkey-legs': `${ART}proteins/smoked-turkey-legs.webp`,
  'fried-pork-chops': `${ART}proteins/fried-pork-chops.webp`,
  'smothered-pork-chops': `${ART}proteins/smothered-pork-chops.webp`,
  'bbq-pork-ribs': `${ART}proteins/bbq-pork-ribs.webp`,
  'bbq-beef-ribs': `${ART}proteins/bbq-beef-ribs.webp`,
  'pulled-pork': `${ART}proteins/pulled-pork.webp`,
  'southern-baked-ham': `${ART}proteins/southern-baked-ham.webp`,
  'braised-oxtails': `${ART}proteins/braised-oxtails.webp`,
  'beef-pot-roast': `${ART}proteins/beef-pot-roast.webp`,
  'southern-meatloaf': `${ART}proteins/southern-meatloaf.webp`,
  'smothered-hamburger-steak': `${ART}proteins/smothered-hamburger-steak.webp`,
  'country-fried-steak': `${ART}proteins/country-fried-steak.webp`,
  'chicken-fried-steak': `${ART}proteins/chicken-fried-steak.webp`,
  'liver-and-onions': `${ART}proteins/liver-and-onions.webp`,
  'fried-chicken-livers': `${ART}proteins/fried-chicken-livers.webp`,
  'southern-neck-bones': `${ART}proteins/southern-neck-bones.webp`,
  'smoked-ham-hocks': `${ART}proteins/smoked-ham-hocks.webp`,
  'slow-cooked-pig-feet': `${ART}proteins/slow-cooked-pig-feet.webp`,
  chitterlings: `${ART}proteins/chitterlings.webp`,
  'fried-catfish': `${ART}proteins/fried-catfish.webp`,
  'fried-whiting': `${ART}proteins/fried-whiting.webp`,
  'fried-croaker': `${ART}proteins/fried-croaker.webp`,
  'fried-tilapia': `${ART}proteins/fried-tilapia.webp`,
  'salmon-croquettes': `${ART}proteins/salmon-croquettes.webp`,
  'fried-shrimp': `${ART}proteins/fried-shrimp.webp`,
  'grilled-shrimp': `${ART}proteins/grilled-shrimp.webp`,
  'shrimp-creole': `${ART}proteins/shrimp-creole.webp`,
  'smothered-catfish': `${ART}proteins/smothered-catfish.webp`,
  'southern-fried-chicken-tenders': `${ART}proteins/southern-fried-chicken-tenders.webp`,
  ...Object.fromEntries(SIDE_DISHES.flatMap((dish) => [
    [`level1-sides-${dish.id}`, `${ART}sides/${dish.id}.webp`],
  ])),
  ...Object.fromEntries(SAUCE_DISHES.map((dish) => [dish.id, `${ART}sauces/${dish.id}.webp`])),
  ...Object.fromEntries(DRINK_DISHES.map((dish) => [dish.id, `${ART}drinks/${dish.id}.webp`])),
  ...Object.fromEntries(DESSERT_DISHES.map((dish) => [dish.id, `${ART}desserts/${dish.id}.webp`])),
  arroz: `${ART}foods/arroz-con-gandules.png`,
  mofongo: `${ART}foods/mofongo.png`,
  tostones: `${ART}foods/tostones.png`,
  maduros: `${ART}foods/maduros.png`,
  arrozblanco: `${ART}foods/arroz-blanco-habichuelas-coloradas.png`,
  piononos: `${ART}foods/piononos.png`,
  rallados: `${ART}foods/rallados-de-yuca.png`,
  rellenos: `${ART}foods/rellenos-de-papa.png`,
  alcapurriasyuca: `${ART}foods/alcapurriasyuca.webp`,
  alcapurriasmasa: `${ART}foods/alcapurriasmasa.webp`,
  aranitas: `${ART}foods/aranitas.webp`,
  arrozmaiz: `${ART}foods/arrozmaiz.webp`,
  arroznegras: `${ART}foods/arroznegras.webp`,
  arroztocino: `${ART}foods/arroztocino.webp`,
  arrozjunto: `${ART}foods/arrozjunto.webp`,
  bacalaitos: `${ART}foods/bacalaitos.webp`,
  empanadas: `${ART}foods/empanadas.webp`,
  sorullos: `${ART}foods/sorullos.webp`,
  yucaalcaparrado: `${ART}foods/yucaalcaparrado.webp`,
  malangachips: `${ART}foods/malangachips.webp`,
  canoas: `${ART}foods/canoas.webp`,
  pastelesmasa: `${ART}foods/pastelesmasa.webp`,
  pastelesyuca: `${ART}foods/pastelesyuca.webp`,
  pastelillo: `${ART}foods/pastelillo.webp`,
  bistec: `${ART}foods/bistec-frito.png`,
  albondigas: `${ART}foods/albondigas-fritas.png`,
  alitas: `${ART}foods/alitas-fritas.png`,
  carne: `${ART}foods/carne-frita.png`,
  chuletas: `${ART}foods/chuletas-fritas.png`,
  costillas: `${ART}foods/costillas-fritas.png`,
  jamonilla: `${ART}foods/jamonilla-frita.png`,
  croquetasjamon: `${ART}foods/croquetas-de-jamon.png`,
  longaniza: `${ART}foods/longaniza.png`,
  morcilla: `${ART}foods/morcilla.png`,
  orejas: `${ART}foods/orejas-de-cerdo.png`,
  patitas: `${ART}foods/patitas-de-cerdo.png`,
  pechuga: `${ART}foods/pechuga-frita.png`,
  pinchoscerdo: `${ART}foods/pinchos-de-cerdo.png`,
  pinchosres: `${ART}foods/pinchos-de-res.png`,
  pinchospollo: `${ART}foods/pinchos-de-pollo.png`,
  pollo: `${ART}foods/pollo-frito.png`,
  chicharronespollo: `${ART}foods/chicharrones-de-pollo.png`,
  quipes: `${ART}foods/quipes.png`,
  salchichon: `${ART}foods/salchichon-frito.png`,
  chicharron: `${ART}foods/chicharron.png`,
  trocitospollo: `${ART}foods/trocitos-de-pollo.png`,
  aguacate: `${ART}foods/aguacate.png`,
  ensaladaaguacate: `${ART}foods/ensalada-de-aguacate.png`,
  ensalada: `${ART}foods/ensalada-de-coditos.png`,
  ensaladapapa: `${ART}foods/ensalada-de-papa.png`,
  ensaladapulpo: `${ART}foods/ensalada-de-pulpo.png`,
  gandules: `${ART}foods/gandules-guisados.png`,
  garbanzos: `${ART}foods/garbanzos-guisados.png`,
  habichuelas: `${ART}foods/habichuelas-guisadas.png`,
  arrozamarillo: `${ART}foods/arroz-amarillo.png`,
  arrozblancoalacarte: `${ART}foods/arroz-blanco-alacarte.png`,
  cebollas: `${ART}foods/cebollas.png`,
  gandulesalacarte: `${ART}foods/gandules.png`,
  garbanzosalacarte: `${ART}foods/garbanzos.png`,
  habichuelasblancas: `${ART}foods/habichuelas-blancas.png`,
  habichuelascoloradas: `${ART}foods/habichuelas-coloradas.png`,
  habichuelasnegras: `${ART}foods/habichuelas-negras.png`,
  habichuelasrosadas: `${ART}foods/habichuelas-rosadas.png`,
  huevoduro: `${ART}foods/huevo-duro.png`,
  jamonillaalacarte: `${ART}foods/jamonilla-alacarte.png`,
  maiz: `${ART}foods/maiz.png`,
  papalhorno: `${ART}foods/papa-al-horno.png`,
  papafrita: `${ART}foods/papa-frita.png`,
  salchichas: `${ART}foods/salchichas.png`,
  tomatelechuga: `${ART}foods/tomate-y-lechuga.png`,
};
function playTone(enabled: boolean, frequency: number, duration = 0.12, volume = 0.055) {
  if (!enabled || typeof window === 'undefined' || !window.AudioContext) return;
  try {
    gameAudio ||= new window.AudioContext();
    if (gameAudio.state === 'suspended') void gameAudio.resume();
    const oscillator = gameAudio.createOscillator();
    const gain = gameAudio.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, gameAudio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, gameAudio.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(gameAudio.destination);
    oscillator.start();
    oscillator.stop(gameAudio.currentTime + duration);
  } catch { /* audio is an optional enhancement */ }
}
function newOrder(level: number): Slot[] {
  const cats: Category[] = ['starch', 'fried', 'drink', ...(level >= 2 ? ['sauce' as Category] : []), ...(level >= 3 ? ['dessert' as Category] : [])];
  if (level >= 4) cats.push('alacarte');
  return cats.map((category) => {
    const items = FOOD.filter((f) => f.category === category);
    return { category, foodId: items[Math.floor(Math.random() * items.length)].id };
  });
}
function orderTimeForLevel(level: number, stage: number) {
  if (level === 1) {
    if (stage === 1) return 60;
    if (stage === 2) return 55;
    return 50;
  }
  return Math.max(25, 36 - level);
}
function formatOrderTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}
function loadSave(): Save {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return normalizeSave(JSON.parse(raw));
  } catch { /* use fresh local game */ }
  return normalizeSave(DEFAULT);
}
type Session = { order?: Slot[]; placed?: Record<number, boolean>; timeLeft?: number; room?: 'front' | 'back'; alert?: boolean; supplyBonusPending?: boolean; alertTime?: number; lowStockCycleActive?: boolean; completionAwarded?: boolean };
function loadSession(): Session {
  try {
    const raw = localStorage.getItem('kiosco-boricua-session-v1');
    if (raw) {
      const session = JSON.parse(raw) as Session;
      const level = loadSave().level;
      const unlockedCategories: Category[] = [
        'starch', 'fried', 'drink',
        ...(level >= 2 ? ['sauce' as Category] : []),
        ...(level >= 3 ? ['dessert' as Category] : []),
        ...(level >= 4 ? ['alacarte' as Category] : []),
      ];
      const hasRemovedFood = session.order?.some((slot) =>
        !unlockedCategories.includes(slot.category) ||
        !FOOD.some((food) => food.id === slot.foodId && food.category === slot.category),
      );
      return hasRemovedFood ? { ...session, order: undefined, placed: {} } : session;
    }
  } catch { /* start a fresh customer order */ }
  return {};
}
function applyFreeTrialBoundary(current: Save, trialCompleted: boolean): Save {
  const existingRaw = localStorage.getItem(SAVE_KEY);
  if ((current.level > 1 || current.stage > 1) && !localStorage.getItem(LEGACY_SAVE_KEY)) {
    localStorage.setItem(LEGACY_SAVE_KEY, existingRaw ?? JSON.stringify(current));
  }
  if (trialCompleted || current.level > 1 || current.stage > 1) {
    return { ...current, level: 1, stage: 1, stageOrders: 0 };
  }
  return current;
}
function restoreUnlockedSave(current: Save, trialCompleted: boolean): Save {
  const raw = localStorage.getItem(LEGACY_SAVE_KEY);
  if (!raw) return { ...current, ...getProgressAfterUnlock(current, trialCompleted, false) };
  try {
    const previous = JSON.parse(raw) as Save;
    const inventoryById = new Map(current.inventory.map((item) => [item.id, item]));
    const inventory = previous.inventory.map((item) => {
      const now = inventoryById.get(item.id);
      return now ? { ...now, qty: Math.max(now.qty, item.qty) } : item;
    });
    localStorage.removeItem(LEGACY_SAVE_KEY);
    const restored = {
      ...current,
      ...previous,
      score: Math.max(current.score, previous.score),
      highScore: Math.max(current.highScore, previous.highScore),
      orders: Math.max(current.orders, previous.orders),
      coins: Math.max(current.coins, previous.coins),
      inventory,
    };
    return { ...restored, ...getProgressAfterUnlock(restored, trialCompleted, true) };
  } catch {
    // Keep the original backup if it cannot be safely parsed.
    return current;
  }
}
function FoodIcon({ food, size = 'large' }: { food: Food; size?: 'large' | 'small' }) {
  const Icon = icons[food.icon];
  const image = FOOD_IMAGES[food.id];
  return <span className={`food-art ${food.icon} ${size} ${image ? 'food-image' : SPRITE_FOODS.has(food.id) ? `sprite-${food.id}` : ''}`} aria-hidden="true">
    {image ? <img src={image} alt="" draggable={false} /> : <Icon size={size === 'large' ? 31 : 19} strokeWidth={1.8} />}
  </span>;
}
function GameApplication() {
  const { isLoaded, user } = useUser();
  const { signOut } = useClerk();
  const [, setLocation] = useLocation();
  const [session] = useState(loadSession);
  const [save, setSave] = useState<Save>(loadSave);
  const [saveSyncStatus, setSaveSyncStatus] = useState<'idle' | 'syncing' | 'saved' | 'error'>('idle');
  const [saveSyncError, setSaveSyncError] = useState('');
  const [saveSyncAttempt, setSaveSyncAttempt] = useState(0);
  const [remoteSaveReadWarning, setRemoteSaveReadWarning] = useState(false);
  const [remoteSaveNotice, setRemoteSaveNotice] = useState(false);
  const remoteSaveNoticeTimerRef = useRef<number | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const saveRevisionRef = useRef(0);
  const lastSyncedSaveRef = useRef<Save | null>(null);
  const saveSyncReadyRef = useRef(false);
  const saveSyncUserRef = useRef<string | null>(null);
  const saveSyncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const localSaveTouchedRef = useRef(Boolean(localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_SAVE_KEY)));
  const previousSavedStateRef = useRef(save);
  const [screen, setScreen] = useState<'home' | 'game'>('home');
  const [showAccountGate, setShowAccountGate] = useState(false);
  const [resumePlayAfterAuth, setResumePlayAfterAuth] = useState(false);
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const [analyticsEnabled, setAnalyticsPreference] = useState(isAnalyticsEnabled);
  const analyticsPreferenceChangeRef = useRef(0);
  const analyticsPreferenceSyncedRef = useRef(0);
  const analyticsSyncNowRef = useRef<() => void>(() => {});
  const [access, setAccess] = useState<GameAccess | null>(null);
  const [accessLoading, setAccessLoading] = useState(true);
  const [accessError, setAccessError] = useState('');
  const [showDevices, setShowDevices] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const [unlockOfferSource, setUnlockOfferSource] = useState<'trial_completion' | 'game_start' | 'settings_menu' | null>(null);
  const unlockOfferDismissalPendingRef = useRef(false);
  const [portraitMode, setPortraitMode] = useState(() => window.matchMedia('(orientation: portrait)').matches);
  const [room, setRoom] = useState<'front' | 'back'>(session.room || 'front');
  const [order, setOrder] = useState<Slot[]>(session.order || newOrder(loadSave().level));
  const [placed, setPlaced] = useState<Record<number, boolean>>(session.placed || {});
  const [timeLeft, setTimeLeft] = useState(() => session.timeLeft ?? orderTimeForLevel(save.level, save.stage));
  const [paused, setPaused] = useState(false);
  const [modal, setModal] = useState<'settings' | 'instructions' | 'pause' | 'stage' | 'level' | 'unlock' | null>(null);
  const [alert, setAlert] = useState(session.alert || false);
  const [supplyBonusPending, setSupplyBonusPending] = useState(session.supplyBonusPending || false);
  const [alertTime, setAlertTime] = useState(session.alertTime ?? CONFIG.alertSeconds);
  const [lowStockCycleActive, setLowStockCycleActive] = useState(session.lowStockCycleActive || false);
  const [completionAwarded, setCompletionAwarded] = useState(session.completionAwarded || false);
  const [purchase, setPurchase] = useState<Record<string, number>>({});
  const [toast, setToast] = useState('');
  const [errorSlot, setErrorSlot] = useState<number | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [dragItem, setDragItem] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category>('starch');
  const dragItemRef = useRef<string | null>(null);
  const dragPointerRef = useRef<number | null>(null);
  const dragPointRef = useRef({ x: 0, y: 0 });
  const dragGhostRef = useRef<HTMLDivElement | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  const dragFinishedAt = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const alertRef = useRef<number | undefined>(undefined);
  const musicAudio = useRef<HTMLAudioElement | null>(null);
  const backMusicAudio = useRef<HTMLAudioElement | null>(null);
  const correctSelectionAudio = useRef<HTMLAudioElement | null>(null);
  const incorrectSelectionAudio = useRef<HTMLAudioElement | null>(null);
  const orderSuccessAudio = useRef<HTMLAudioElement | null>(null);
  const orderMissedAudio = useRef<HTMLAudioElement | null>(null);
  const missedOrderSoundedRef = useRef(false);
  const supplyAlertAudio = useRef<HTMLAudioElement | null>(null);
  const supplyPurchaseSuccessAudio = useRef<HTMLAudioElement | null>(null);
  const alertSoundedRef = useRef(false);
  const t = TEXT.en;
  useEffect(() => {
    const orientation = window.matchMedia('(orientation: portrait)');
    const updateOrientation = () => setPortraitMode(orientation.matches);
    updateOrientation();
    orientation.addEventListener('change', updateOrientation);
    window.addEventListener('resize', updateOrientation);
    return () => {
      orientation.removeEventListener('change', updateOrientation);
      window.removeEventListener('resize', updateOrientation);
    };
  }, []);
  useEffect(() => {
    // Mobile browser controls change the visible height without changing orientation.
    const viewport = window.visualViewport;
    const resize = () => document.documentElement.style.setProperty('--game-height', `${viewport?.height ?? window.innerHeight}px`);
    resize();
    viewport?.addEventListener('resize', resize);
    window.addEventListener('resize', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      window.removeEventListener('resize', resize);
      document.documentElement.style.removeProperty('--game-height');
    };
  }, []);

  useEffect(() => {
    const audio = new Audio('/game-audio/kiosco-background.mp3');
    audio.loop = true;
    audio.volume = 0.07;
    audio.preload = 'auto';
    musicAudio.current = audio;
    return () => {
      audio.pause();
      musicAudio.current = null;
    };
  }, []);

  useEffect(() => {
    const audio = new Audio('/game-audio/back-end-background.mp3');
    audio.loop = true;
    audio.volume = 0.063;
    audio.preload = 'auto';
    backMusicAudio.current = audio;
    return () => {
      audio.pause();
      backMusicAudio.current = null;
    };
  }, []);

  useEffect(() => {
    const audio = new Audio('/game-audio/correct-selection.mp3');
    audio.volume = 0.45;
    audio.preload = 'auto';
    correctSelectionAudio.current = audio;
    return () => {
      audio.pause();
      correctSelectionAudio.current = null;
    };
  }, []);

  useEffect(() => {
    const audio = new Audio('/game-audio/incorrect-selection.mp3');
    audio.volume = 0.45;
    audio.preload = 'auto';
    incorrectSelectionAudio.current = audio;
    return () => {
      audio.pause();
      incorrectSelectionAudio.current = null;
    };
  }, []);

  useEffect(() => {
    const audio = new Audio('/game-audio/order-success.mp3?v=2');
    audio.volume = 0.45;
    audio.preload = 'auto';
    orderSuccessAudio.current = audio;
    return () => {
      audio.pause();
      orderSuccessAudio.current = null;
    };
  }, []);

  useEffect(() => {
    const audio = new Audio('/game-audio/order-missed.mp3');
    audio.volume = 0.45;
    audio.preload = 'auto';
    orderMissedAudio.current = audio;
    return () => {
      audio.pause();
      orderMissedAudio.current = null;
    };
  }, []);

  useEffect(() => {
    const audio = new Audio('/game-audio/supply-alert.mp3');
    audio.volume = 0.4;
    audio.preload = 'auto';
    supplyAlertAudio.current = audio;
    return () => {
      audio.pause();
      supplyAlertAudio.current = null;
    };
  }, []);

  useEffect(() => {
    const audio = new Audio('/game-audio/supply-purchase-success.mp3?v=2');
    audio.volume = 0.4;
    audio.preload = 'auto';
    supplyPurchaseSuccessAudio.current = audio;
    return () => {
      audio.pause();
      supplyPurchaseSuccessAudio.current = null;
    };
  }, []);

  const patchSave = useCallback((patch: Partial<Save>) => setSave((prev) => ({ ...prev, ...patch })), []);
  const applyAccess = useCallback((next: GameAccess) => {
    setAccess(next);
    setAccessLoading(false);
    setAccessError('');
    setSave((current) => next.unlocked ? restoreUnlockedSave(current, next.trialCompleted) : applyFreeTrialBoundary(current, next.trialCompleted));
  }, []);
  const refreshAccess = useCallback(async (): Promise<GameAccess | null> => {
    setAccessLoading(true);
    try {
      const response = await fetch('/api/game/access', { credentials: 'include' });
      const body = await response.json() as GameAccess & { error?: string; message?: string };
      if (!response.ok && body.error !== 'device_limit') {
        throw new Error(body.message || 'Access could not be verified.');
      }
      const next = { ...body, deviceLimit: body.error === 'device_limit' };
      applyAccess(next);
      if (next.deviceLimit) setAccessError(body.message || 'This account has reached its three-device limit.');
      return next;
    } catch (error) {
      setAccessLoading(false);
      setAccessError(error instanceof Error ? error.message : 'Access could not be verified. Please try again.');
      return null;
    }
  }, [applyAccess]);
  useEffect(() => {
    if (!isLoaded) return;
    if (!user) {
      setAccess(null);
      setAccessLoading(false);
      setScreen('home');
      setModal(null);
      setPaused(false);
      return;
    }
    const saveOwner = localStorage.getItem(SAVE_OWNER_KEY);
    if (saveOwner && saveOwner !== user.id) {
      const cleanSave = normalizeSave(DEFAULT);
      saveRef.current = cleanSave;
      setSave(cleanSave);
      localSaveTouchedRef.current = false;
      localStorage.removeItem(LEGACY_SAVE_KEY);
      discardPendingSaveForOtherUser(user.id);
      localStorage.removeItem('kiosco-boricua-session-v1');
    }
    void refreshAccess();
  }, [isLoaded, user?.id, refreshAccess]);
  useEffect(() => {
    if (!isLoaded) return;
    const userId = user?.id;
    if (!userId) {
      analyticsSyncNowRef.current = () => {};
      setAnalyticsPreferenceSyncPending(false);
      setAnalyticsPreference(getAnalyticsPreference());
      return;
    }

    let active = true;
    let syncing = false;
    setAnalyticsPreferenceSyncPending(true);

    const syncPreference = async () => {
      if (!active || syncing) return;
      syncing = true;
      let retryImmediately = false;
      try {
        const versionAtStart = analyticsPreferenceChangeRef.current;
        const writeLocalPreference = async () => {
          const versionToWrite = analyticsPreferenceChangeRef.current;
          const enabled = getAnalyticsPreference();
          const response = await fetch('/api/game/analytics-preference', {
            method: 'PUT',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled }),
          });
          if (!response.ok) throw new Error('The analytics preference could not be saved.');
          const body = await response.json() as { enabled?: unknown };
          if (body.enabled !== enabled) throw new Error('The analytics preference response was invalid.');
          analyticsPreferenceSyncedRef.current = versionToWrite;
          if (versionToWrite !== analyticsPreferenceChangeRef.current) retryImmediately = true;
        };

        if (analyticsPreferenceChangeRef.current !== analyticsPreferenceSyncedRef.current) {
          await writeLocalPreference();
        } else {
          const response = await fetch('/api/game/analytics-preference', {
            credentials: 'include',
            cache: 'no-store',
          });
          if (!response.ok) throw new Error('The account analytics preference could not be loaded.');
          const body = await response.json() as { enabled?: unknown };
          if (body.enabled !== null && typeof body.enabled !== 'boolean') {
            throw new Error('The account analytics preference response was invalid.');
          }

          if (analyticsPreferenceChangeRef.current !== versionAtStart || body.enabled === null) {
            await writeLocalPreference();
          } else {
            setAnalyticsEnabled(body.enabled);
            setAnalyticsPreference(body.enabled);
            analyticsPreferenceSyncedRef.current = versionAtStart;
          }
        }

        if (active && analyticsPreferenceChangeRef.current === analyticsPreferenceSyncedRef.current) {
          setAnalyticsPreferenceSyncPending(false);
        }
      } catch {
        // Keep optional tracking disabled until the account preference can be confirmed.
      } finally {
        syncing = false;
        if (active && retryImmediately) void syncPreference();
      }
    };

    analyticsSyncNowRef.current = () => { void syncPreference(); };
    void syncPreference();
    const interval = window.setInterval(() => void syncPreference(), 3000);
    const refreshWhenVisible = () => {
      if (!document.hidden) void syncPreference();
    };
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      analyticsSyncNowRef.current = () => {};
    };
  }, [isLoaded, user?.id]);
  useEffect(() => {
    if (!user?.id) return;
    const retryPendingSave = () => {
      if (saveSyncStatus !== 'error' && !readPendingSave(user.id)) return;
      setSaveSyncError('');
      setSaveSyncStatus('syncing');
      setSaveSyncAttempt((attempt) => attempt + 1);
    };
    window.addEventListener('online', retryPendingSave);
    return () => window.removeEventListener('online', retryPendingSave);
  }, [user?.id, saveSyncStatus]);
  useEffect(() => {
    const userId = user?.id;
    if (!isLoaded || !userId || !access?.currentDeviceId || access.deviceLimit) {
      saveSyncReadyRef.current = false;
      saveSyncUserRef.current = null;
      saveRevisionRef.current = 0;
      lastSyncedSaveRef.current = null;
      setSaveSyncStatus('idle');
      setSaveSyncError('');
      setRemoteSaveReadWarning(false);
      return;
    }
    if (saveSyncUserRef.current === userId && saveSyncReadyRef.current) return;

    let active = true;
    saveSyncUserRef.current = userId;
    saveSyncReadyRef.current = false;
    lastSyncedSaveRef.current = null;
    setSaveSyncStatus('syncing');
    setSaveSyncError('');

    void (async () => {
      try {
        const response = await fetch('/api/game/save', { credentials: 'include', cache: 'no-store' });
        let envelope = await readSaveEnvelope(response);
        if (!active || saveSyncUserRef.current !== userId) return;

        const owner = localStorage.getItem(SAVE_OWNER_KEY);
        const mayImportLocal = owner === null || owner === userId;
        const localSave = mayImportLocal && localSaveTouchedRef.current
          ? saveRef.current
          : normalizeSave(DEFAULT);
        const pendingSave = readPendingSave(userId);
        const localCandidate = pendingSave ? mergeSaves(pendingSave.save, localSave) : localSave;
        let candidate = envelope.save
          ? mayImportLocal && (localSaveTouchedRef.current || Boolean(pendingSave))
            ? mergeSaves(envelope.save, localCandidate)
            : envelope.save
          : localCandidate;
        if (!access.unlocked && (candidate.level > 1 || candidate.stage > 1)) {
          if (!localStorage.getItem(LEGACY_SAVE_KEY)) localStorage.setItem(LEGACY_SAVE_KEY, JSON.stringify(candidate));
          candidate = applyFreeTrialBoundary(candidate, access.trialCompleted);
        }
        const shouldWrite = !envelope.save || JSON.stringify(candidate) !== JSON.stringify(envelope.save);

        if (shouldWrite) {
          let completed = false;
          for (let attempt = 0; attempt < 6; attempt += 1) {
            queuePendingSave(userId, candidate, envelope.revision);
            const result = await writeSaveEnvelope(candidate, envelope.revision);
            if (!active || saveSyncUserRef.current !== userId) return;
            envelope = result.envelope;
            if (result.conflict) {
              candidate = envelope.save ? mergeSaves(envelope.save, candidate) : candidate;
              if (JSON.stringify(candidate) === JSON.stringify(envelope.save)) {
                queuePendingSave(userId, candidate, envelope.revision);
                clearPendingSave(userId, candidate);
                completed = true;
                break;
              }
              continue;
            }
            if (envelope.save) candidate = envelope.save;
            queuePendingSave(userId, candidate, envelope.revision);
            clearPendingSave(userId, candidate);
            completed = true;
            break;
          }
          if (!completed) throw new Error('Your game changed on another device. Retry syncing to finish saving it.');
        } else if (pendingSave) {
          clearPendingSave(userId, candidate);
        }

        saveRevisionRef.current = envelope.revision;
        lastSyncedSaveRef.current = envelope.save ?? candidate;
        localStorage.setItem(SAVE_OWNER_KEY, userId);
        localSaveTouchedRef.current = true;
        if (JSON.stringify(candidate) !== JSON.stringify(saveRef.current)) setSave(candidate);
        saveSyncReadyRef.current = true;
        setSaveSyncStatus('saved');
      } catch (error) {
        if (!active || saveSyncUserRef.current !== userId) return;
        const detail = error instanceof Error ? error.message : 'Your game could not be synced.';
        setSaveSyncError(`Your game is saved on this device, but account sync still needs attention. ${detail}`);
        setSaveSyncStatus('error');
      }
    })();

    return () => { active = false; };
  }, [isLoaded, user?.id, access?.currentDeviceId, access?.deviceLimit, access?.unlocked, access?.trialCompleted, saveSyncAttempt]);
  useEffect(() => {
    const userId = user?.id;
    if (!userId || !isLoaded) {
      setRemoteSaveReadWarning(false);
      return;
    }
    let active = true;
    let checking = false;
    let consecutiveReadFailures = 0;
    const refreshSavedProgress = async () => {
      if (!active || checking || document.hidden || !saveSyncReadyRef.current ||
        saveSyncUserRef.current !== userId) return;
      checking = true;
      try {
        const response = await fetch('/api/game/save', { credentials: 'include', cache: 'no-store' });
        const envelope = await readSaveEnvelope(response);
        if (!active || saveSyncUserRef.current !== userId) return;
        consecutiveReadFailures = 0;
        setRemoteSaveReadWarning(false);
        if (envelope.revision <= saveRevisionRef.current || !envelope.save) return;

        const current = saveRef.current;
        const baseline = lastSyncedSaveRef.current ?? current;
        const next = mergeUnsavedSave(envelope.save, current, baseline);
        saveRevisionRef.current = envelope.revision;
        lastSyncedSaveRef.current = envelope.save;
        if (JSON.stringify(next) !== JSON.stringify(current)) {
          setSave(next);
          if (screenRef.current === 'game') {
            setRemoteSaveNotice(true);
            if (remoteSaveNoticeTimerRef.current !== null) {
              window.clearTimeout(remoteSaveNoticeTimerRef.current);
            }
            remoteSaveNoticeTimerRef.current = window.setTimeout(() => {
              setRemoteSaveNotice(false);
              remoteSaveNoticeTimerRef.current = null;
            }, 5000);
          }
        }
      } catch {
        if (!active || saveSyncUserRef.current !== userId) return;
        consecutiveReadFailures += 1;
        if (consecutiveReadFailures >= 3) setRemoteSaveReadWarning(true);
      } finally {
        checking = false;
      }
    };
    const interval = window.setInterval(() => void refreshSavedProgress(), 2000);
    const handleVisibilityChange = () => {
      if (!document.hidden) void refreshSavedProgress();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isLoaded, user?.id]);
  useEffect(() => () => {
    if (remoteSaveNoticeTimerRef.current !== null) {
      window.clearTimeout(remoteSaveNoticeTimerRef.current);
    }
  }, []);
  useEffect(() => {
    if (!isLoaded || !user) return;
    const search = new URLSearchParams(window.location.search);
    const signupResult = search.get('signup') === 'success';
    const signinResult = search.get('signin') === 'success';
    if (!signupResult && !signinResult) return;
    window.history.replaceState({}, '', window.location.pathname);
    if (signupResult) trackEvent('account_signup', { method: 'clerk' });
    if (sessionStorage.getItem(PLAY_AFTER_AUTH_KEY) === '1') {
      sessionStorage.removeItem(PLAY_AFTER_AUTH_KEY);
      setResumePlayAfterAuth(true);
    }
  }, [isLoaded, user?.id]);
  useEffect(() => {
    if (!isLoaded || !user) return;
    const checkoutParams = new URLSearchParams(window.location.search);
    const checkoutResult = checkoutParams.get('checkout');
    const checkoutSessionId = checkoutParams.get('session_id');
    if (!checkoutResult) return;
    window.history.replaceState({}, '', window.location.pathname);
    if (checkoutResult === 'cancelled') {
      trackEvent('checkout_cancel', { product: 'full_game' });
      setCheckoutMessage('Checkout was cancelled. No payment was taken and the full game remains locked.');
      setModal('settings');
      return;
    }
    if (checkoutResult !== 'success') return;
    setCheckoutMessage('Payment received. Waiting for Stripe to confirm your full-game unlock…');
    setModal('settings');
    let checks = 0;
    let active = true;
    let timer: number | undefined;
    const poll = async () => {
      if (!active) return;
      checks += 1;
      try {
        if (checkoutSessionId) {
          const response = await fetch('/api/game/checkout/recover', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: checkoutSessionId }),
          });
          if (!response.ok && response.status !== 202) {
            const body = await response.json() as { error?: string };
            throw new Error(body.error || 'The payment could not be verified yet.');
          }
        }
        const next = await refreshAccess();
        if (next?.unlocked) {
          if (checkoutSessionId) {
            trackVerifiedUnlockOnce(checkoutSessionId);
          } else {
            trackEvent('game_unlock_verified', { product: 'full_game', verification: 'server_confirmed' });
          }
          setCheckoutMessage('Full game unlocked for this account.');
          setUnlockOfferSource(null);
          setModal('unlock');
          return;
        } else if (checks >= 8) {
          setCheckoutMessage('Stripe is still confirming the payment. Return to this page shortly to refresh access.');
        }
      } catch (error) {
        if (checks >= 8) {
          setCheckoutMessage(error instanceof Error ? error.message : 'Payment verification is temporarily unavailable.');
        }
      }
      if (active && checks < 8) timer = window.setTimeout(() => void poll(), 2000);
    };
    void poll();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [isLoaded, user?.id, refreshAccess]);
  const startCheckout = useCallback(async () => {
    if (!unlockOfferSource) {
      setCheckoutMessage('Open the full-game offer before starting checkout.');
      return;
    }
    setCheckoutBusy(true);
    setCheckoutMessage('');
    try {
      const result = await requestCheckoutSession(unlockOfferSource);
      if (result.kind === 'device_limit') {
        const body = result.body;
        setAccess((current) => current ? { ...current, deviceLimit: true, registeredDevices: body.registeredDevices ?? current.registeredDevices } : current);
        setShowDevices(true);
        setCheckoutMessage(body.message || 'Remove a registered device before continuing.');
        return;
      }
      window.location.assign(result.url);
    } catch (error) {
      setCheckoutMessage(error instanceof Error ? error.message : 'Checkout could not be started. Please try again.');
    } finally {
      setCheckoutBusy(false);
    }
  }, [unlockOfferSource]);
  const removeDevice = useCallback(async (deviceId: string) => {
    const response = await fetch(`/api/game/devices/${encodeURIComponent(deviceId)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const body = await response.json() as { devices?: RegisteredDevice[]; error?: string };
    if (!response.ok) throw new Error(body.error || 'This device could not be removed.');
    trackEvent('device_removed', { remaining_devices: body.devices?.length ?? 0 });
    setAccess((current) => current ? { ...current, registeredDevices: body.devices ?? [] } : current);
    await refreshAccess();
  }, [refreshAccess]);
  const playSupplyAlert = useCallback(() => {
    const audio = supplyAlertAudio.current;
    if (!save.sound || !audio) return;
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  }, [save.sound]);
  useEffect(() => {
    if (save !== previousSavedStateRef.current) localSaveTouchedRef.current = true;
    previousSavedStateRef.current = save;
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }, [save]);
  useEffect(() => {
    if (!user?.id || !saveSyncReadyRef.current || saveSyncUserRef.current !== user.id) return;
    const timeout = window.setTimeout(() => {
      saveSyncQueueRef.current = saveSyncQueueRef.current.catch(() => {}).then(async () => {
        if (!saveSyncReadyRef.current || saveSyncUserRef.current !== user.id) return;
        setSaveSyncStatus('syncing');
        setSaveSyncError('');
        try {
          let candidate = saveRef.current;
          let completed = false;
          for (let attempt = 0; attempt < 6; attempt += 1) {
            queuePendingSave(user.id, candidate, saveRevisionRef.current);
            const result = await writeSaveEnvelope(candidate, saveRevisionRef.current);
            if (saveSyncUserRef.current !== user.id) return;
            saveRevisionRef.current = result.envelope.revision;
            if (result.conflict) {
              lastSyncedSaveRef.current = result.envelope.save;
              candidate = result.envelope.save
                ? mergeSaves(result.envelope.save, saveRef.current)
                : saveRef.current;
              if (JSON.stringify(candidate) === JSON.stringify(result.envelope.save)) {
                queuePendingSave(user.id, candidate, saveRevisionRef.current);
                clearPendingSave(user.id, candidate);
                completed = true;
                break;
              }
              setSave(candidate);
              continue;
            }
            completed = true;
            localStorage.setItem(SAVE_OWNER_KEY, user.id);
            localSaveTouchedRef.current = true;
            lastSyncedSaveRef.current = result.envelope.save ?? candidate;
            queuePendingSave(user.id, candidate, saveRevisionRef.current);
            clearPendingSave(user.id, candidate);
            break;
          }
          if (!completed) throw new Error('Your game changed on another device. Retry syncing to finish saving it.');
          setSaveSyncStatus('saved');
        } catch (error) {
          const detail = error instanceof Error ? error.message : 'Your game could not be synced.';
          setSaveSyncError(`Your game is saved on this device, but account sync still needs attention. ${detail}`);
          setSaveSyncStatus('error');
        }
      });
    }, 650);
    return () => window.clearTimeout(timeout);
  }, [save, user?.id, saveSyncAttempt]);
  useEffect(() => { localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify({ order, placed, timeLeft, room, alert, supplyBonusPending, alertTime, lowStockCycleActive, completionAwarded })); }, [order, placed, timeLeft, room, alert, supplyBonusPending, alertTime, lowStockCycleActive, completionAwarded]);
  useEffect(() => {
    if (portraitMode || screen !== 'game' || paused || modal || room !== 'front' || celebrating) return;
    timer.current = window.setInterval(() => setTimeLeft((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(timer.current);
  }, [portraitMode, screen, paused, modal, room, celebrating]);
  useEffect(() => {
    if (timeLeft > 0) {
      missedOrderSoundedRef.current = false;
      return;
    }
    if (timeLeft !== 0 || portraitMode || room !== 'front' || screen !== 'game' || paused || modal || celebrating) return;
    if (!missedOrderSoundedRef.current) {
      missedOrderSoundedRef.current = true;
      const missedAudio = orderMissedAudio.current;
      if (save.sound && missedAudio) {
        missedAudio.currentTime = 0;
        void missedAudio.play().catch(() => {});
      }
    }
    setToast(t.lost);
    const retry = window.setTimeout(() => {
      setOrder(newOrder(save.level)); setPlaced({}); setTimeLeft(orderTimeForLevel(save.level, save.stage)); setToast('');
    }, 1250);
    return () => window.clearTimeout(retry);
  }, [timeLeft, portraitMode, room, screen, paused, modal, celebrating, save.level, t.lost, save.sound]);
  useEffect(() => {
    if (portraitMode || (!alert && !supplyBonusPending)) return;
    alertRef.current = window.setInterval(() => setAlertTime((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(alertRef.current);
  }, [portraitMode, alert, room, supplyBonusPending]);
  useEffect(() => {
    if ((!alert && !supplyBonusPending) || alertTime > 0) return;
    setAlert(false); setSupplyBonusPending(false); setAlertTime(CONFIG.alertSeconds);
  }, [alert, alertTime, supplyBonusPending]);
  useEffect(() => {
    if (portraitMode || room !== 'front' || screen !== 'game') return;
    const low = save.inventory.some((s) => s.qty <= s.max * 0.28);
    if (!low) {
      alertSoundedRef.current = false;
      setLowStockCycleActive(false);
      return;
    }
    if (!alertSoundedRef.current) {
      alertSoundedRef.current = true;
      playSupplyAlert();
    }
    if (!lowStockCycleActive) {
      setLowStockCycleActive(true);
      setAlert(true);
      setAlertTime(CONFIG.alertSeconds);
    } else if (supplyBonusPending && !alert) {
      setAlert(true);
    }
  }, [save.inventory, portraitMode, room, screen, alert, supplyBonusPending, lowStockCycleActive, playSupplyAlert]);
  useEffect(() => {
    const frontAudio = musicAudio.current;
    const backAudio = backMusicAudio.current;
    const shouldPlay = screen === 'game' && save.music && !paused && !portraitMode;
    const activeAudio = room === 'back' ? backAudio : frontAudio;
    if (shouldPlay && activeAudio) void activeAudio.play().catch(() => {});
    if (frontAudio !== activeAudio || !shouldPlay) frontAudio?.pause();
    if (backAudio !== activeAudio || !shouldPlay) backAudio?.pause();
  }, [screen, room, save.music, paused, portraitMode]);
  const categories: Category[] = useMemo(() => ['starch', 'fried', 'drink', ...(save.level >= 2 ? ['sauce' as Category] : []), ...(save.level >= 3 ? ['dessert' as Category] : []), ...(save.level >= 4 ? ['alacarte' as Category] : [])], [save.level]);
  const displaySupplies = useMemo(
    () => visibleSuppliesForStage(save.inventory, order, save.level, save.stage),
    [save.inventory, order, save.level, save.stage],
  );
  const stageGoal = CONFIG.stageOrders[Math.min(save.stage - 1, CONFIG.stageOrders.length - 1)];
  const progress = save.stageOrders;
  const orderComplete = order.length > 0 && order.every((_, i) => placed[i]);
  const stockStatus = (s: Supply) => s.qty === 0 ? 'OUT' : s.qty <= 3 ? 'CRITICAL' : s.qty <= 7 ? 'LOW' : 'ENOUGH';
  const showUnlockOffer = (source: 'trial_completion' | 'game_start' | 'settings_menu') => {
    unlockOfferDismissalPendingRef.current = true;
    setUnlockOfferSource(source);
    trackEvent('unlock_offer_viewed', { product: 'full_game', source });
    setModal('unlock');
  };
  const recordUnlockOfferDismissal = () => {
    if (!unlockOfferDismissalPendingRef.current) return;
    unlockOfferDismissalPendingRef.current = false;
    if (unlockOfferSource && !access?.unlocked) {
      trackEvent('unlock_offer_dismissed', { product: 'full_game', source: unlockOfferSource });
    }
    setUnlockOfferSource(null);
  };
  const placeFood = useCallback((foodId: string, slotIndex: number) => {
    if (placed[slotIndex] || paused || modal) return;
    const food = FOOD.find((f) => f.id === foodId);
    if (!food || food.category !== order[slotIndex]?.category || foodId !== order[slotIndex]?.foodId) {
      const errorAudio = incorrectSelectionAudio.current;
      if (save.sound && errorAudio) {
        errorAudio.currentTime = 0;
        void errorAudio.play().catch(() => {});
      }
      setErrorSlot(slotIndex); window.setTimeout(() => setErrorSlot(null), 600); setSelected(null); return;
    }
    const successAudio = correctSelectionAudio.current;
    if (save.sound && successAudio) {
      successAudio.currentTime = 0;
      void successAudio.play().catch(() => {});
    }
    setPlaced((prev) => ({ ...prev, [slotIndex]: true }));
    setSelected(null);
  }, [placed, paused, modal, order, save.sound]);
  const finishOrder = () => {
    if (!orderComplete || celebrating || completionAwarded) return;
    setCompletionAwarded(true);
    const successAudio = orderSuccessAudio.current;
    if (save.sound && successAudio) {
      successAudio.currentTime = 0;
      void successAudio.play().catch(() => {});
    }
  const speed = Math.round((timeLeft / (orderTimeForLevel(save.level, save.stage) + 1)) * CONFIG.maxSpeedBonus);
    const points = CONFIG.basePoints + speed;
    const useBySupply = new Map<string, number>();
    order.forEach((slot) => {
      const food = FOOD.find((f) => f.id === slot.foodId)!;
      recipeSupplyIds(food).forEach((supplyId) => {
        useBySupply.set(supplyId, (useBySupply.get(supplyId) || 0) + 1);
      });
    });
    const inventory = save.inventory.map((item) => ({ ...item, qty: Math.max(0, item.qty - (useBySupply.get(item.id) || 0)) }));
    const served = save.orders + 1;
    const progression = getNextProgression({
      level: save.level,
      stage: save.stage,
      stageOrders: save.stageOrders,
      stageGoal,
      stagesPerLevel: CONFIG.stagesPerLevel,
      unlocked: Boolean(access?.unlocked),
    });
    const { doneStage, doneLevel, trialFinished } = progression;
    if (trialFinished) {
      trackEvent('free_trial_completed', { product: 'full_game' });
    }
    patchSave({
      score: save.score + points,
      highScore: Math.max(save.highScore, save.score + points),
      coins: save.coins + CONFIG.coinsPerOrder,
      orders: served,
      stageOrders: progression.stageOrders,
      stage: progression.stage,
      level: progression.level,
      inventory,
    });
    if (trialFinished) {
      setAccess((current) => current ? { ...current, trialCompleted: true } : current);
      void fetch('/api/game/trial-complete', { method: 'POST', credentials: 'include' })
        .then((response) => {
          if (!response.ok) throw new Error('Trial completion could not be saved to the account.');
        })
        .catch(() => setAccessError('Your trial is complete. Account sync failed, but the full game remains locked until you unlock it.'));
    }
    setCelebrating(true);
    setToast(`+${points} pts  ·  +${CONFIG.coinsPerOrder} coins`);
    window.setTimeout(() => {
      setToast('');
      if (trialFinished) showUnlockOffer('trial_completion');
      else if (doneLevel) setModal('level');
      else if (doneStage) setModal('stage');
      else { setOrder(newOrder(save.level)); setPlaced({}); setTimeLeft(orderTimeForLevel(save.level, save.stage)); setCompletionAwarded(false); }
      setCelebrating(false);
    }, 1050);
  };
  useEffect(() => { if (orderComplete) finishOrder(); }, [orderComplete]);
  const startGame = () => {
    if (!user) {
      setShowAccountGate(true);
      return;
    }
    if (accessLoading || !access) {
      setAccessError('Please wait while Soul Food verifies this account and device.');
      return;
    }
    if (access.deviceLimit) {
      setShowDevices(true);
      setAccessError('This account is registered on three devices. Remove one below to make room.');
      setModal('settings');
      return;
    }
    if (!access.unlocked && access.trialCompleted) {
      showUnlockOffer('game_start');
      setPaused(true);
      return;
    }
    // Android Chrome supports fullscreen; iOS still fits within its visible viewport.
    if (!portraitMode && window.matchMedia('(pointer: coarse)').matches && document.fullscreenEnabled && !document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => { /* browser may disallow fullscreen in an embedded preview */ });
    }
    playTone(save.sound, 523, .16, .05);
    if (save.music && !portraitMode) {
      const audio = room === 'back' ? backMusicAudio.current : musicAudio.current;
      void audio?.play().catch(() => {});
    }
    if (completionAwarded || timeLeft <= 0) {
      missedOrderSoundedRef.current = false;
      setOrder(newOrder(save.level));
      setPlaced({});
      setTimeLeft(orderTimeForLevel(save.level, save.stage));
      setCompletionAwarded(false);
    }
    setScreen('game'); setModal(null); setPaused(false);
  };
  useEffect(() => {
    if (!resumePlayAfterAuth || !user || accessLoading || !access) return;
    setResumePlayAfterAuth(false);
    startGame();
  }, [resumePlayAfterAuth, user?.id, accessLoading, access, startGame]);
  const openBack = () => { if (alert && lowStockCycleActive) setSupplyBonusPending(true); setRoom('back'); setAlert(false); setPurchase({}); setToast(''); };
  const totalPurchase = displaySupplies.reduce((sum, s) => sum + (purchase[s.id] || 0) * s.cost, 0);
  const completePurchase = () => {
    if (totalPurchase <= 0 || totalPurchase > save.coins) return;
    const inventory = save.inventory.map((s) => ({ ...s, qty: Math.min(s.max, s.qty + (purchase[s.id] || 0) * s.pack) }));
    const earnedBonus = supplyBonusPending && alertTime > 0;
    const successAudio = supplyPurchaseSuccessAudio.current;
    if (save.sound && successAudio) {
      successAudio.currentTime = 0;
      void successAudio.play().catch(() => {});
    }
    patchSave({ inventory, coins: save.coins - totalPurchase + (earnedBonus ? 12 : 0), score: save.score + (earnedBonus ? 60 : 0) });
    setPurchase({});
    setToast(earnedBonus ? t.restockBonus : t.bonus);
    setAlert(false); setSupplyBonusPending(false); setAlertTime(CONFIG.alertSeconds);
    window.setTimeout(() => setToast(''), 2000);
  };
  const togglePause = () => { setPaused(true); setModal('pause'); };
  const resume = () => { setPaused(false); setModal(null); };
  const restartStage = () => {
    if (!window.confirm(t.restartConfirm)) return;
    patchSave({ stageOrders: 0 });
    setOrder(newOrder(save.level));
    setPlaced({});
    setTimeLeft(orderTimeForLevel(save.level, save.stage));
    setCompletionAwarded(false);
    setRoom('front');
    setToast('');
    setPaused(false);
    setModal(null);
  };
  const returnHome = () => { setPaused(false); setModal(null); setScreen('home'); };
  const bindDragStart = (foodId: string) => (event: React.PointerEvent<HTMLElement>) => {
    // Touch uses native scrolling plus tap-to-place, without intercepting swipes.
    if (event.pointerType !== 'mouse') return;
    if ((event.pointerType === 'mouse' && event.button !== 0) || dragPointerRef.current !== null) return;
    event.stopPropagation();
    event.preventDefault();
    dragItemRef.current = foodId;
    dragPointerRef.current = event.pointerId;
    dragPointRef.current = { x: event.clientX, y: event.clientY };
    setDragItem(foodId);
    setSelected(foodId);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  useEffect(() => {
    const cancelFrame = () => {
      if (dragFrameRef.current !== null) window.cancelAnimationFrame(dragFrameRef.current);
      dragFrameRef.current = null;
    };
    const clearDrag = () => {
      if (dragPointerRef.current === null) return;
      dragPointerRef.current = null;
      dragItemRef.current = null;
      cancelFrame();
      setDragItem(null);
    };
    const moveDrag = (event: PointerEvent) => {
      if (dragPointerRef.current !== event.pointerId) return;
      // Recover if a release outside the preview never delivered pointerup.
      if (event.pointerType === 'mouse' && event.buttons === 0) {
        clearDrag();
        return;
      }
      dragPointRef.current = { x: event.clientX, y: event.clientY };
      if (dragFrameRef.current !== null) return;
      dragFrameRef.current = window.requestAnimationFrame(() => {
        dragFrameRef.current = null;
        const ghost = dragGhostRef.current;
        if (!ghost) return;
        const { x, y } = dragPointRef.current;
        ghost.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -65%) scale(1.15)`;
      });
    };
    const finishDrag = (event: PointerEvent) => {
      if (dragPointerRef.current !== event.pointerId) return;
      const foodId = dragItemRef.current;
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-slot]');
      dragPointerRef.current = null;
      dragItemRef.current = null;
      cancelFrame();
      setDragItem(null);
      dragFinishedAt.current = Date.now();
      if (foodId && target) placeFood(foodId, Number(target.dataset.slot));
    };
    const handleLostCapture = (event: Event) => {
      const pointerEvent = event as PointerEvent;
      if (dragPointerRef.current === pointerEvent.pointerId) clearDrag();
    };
    const handleVisibilityChange = () => {
      if (document.hidden) clearDrag();
    };
    window.addEventListener('pointermove', moveDrag, { passive: true });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', clearDrag);
    window.addEventListener('lostpointercapture', handleLostCapture);
    window.addEventListener('blur', clearDrag);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pointermove', moveDrag);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', clearDrag);
      window.removeEventListener('lostpointercapture', handleLostCapture);
      window.removeEventListener('blur', clearDrag);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      cancelFrame();
    };
  }, [placeFood]);
  const addQty = (supplyId: string, direction: number) => setPurchase((prev) => {
    const supply = save.inventory.find((s) => s.id === supplyId)!;
    const current = prev[supplyId] || 0;
    const cap = Math.ceil((supply.max - supply.qty) / supply.pack);
    const next = Math.min(cap, Math.max(0, current + direction));
    if (totalPurchase - current * supply.cost + next * supply.cost > save.coins) return prev;
    return { ...prev, [supplyId]: next };
  });
  const openSettings = () => setModal('settings');
  const retryGameSync = () => {
    saveSyncReadyRef.current = false;
    saveSyncUserRef.current = null;
    setSaveSyncAttempt((attempt) => attempt + 1);
  };
  const settingsAccount: SettingsAccount = {
    signedIn: Boolean(user),
    analyticsEnabled,
    email: user?.primaryEmailAddress?.emailAddress ?? '',
    access,
    accessLoading,
    accessError,
    checkoutMessage,
    saveSyncStatus,
    saveSyncError,
    devicesOpen: showDevices,
    onSignIn: () => setLocation('/sign-in'),
    onSignUp: () => setLocation('/sign-up'),
    onSignOut: () => { void signOut({ redirectUrl: basePath || '/' }); },
    onRetryAccess: () => { void refreshAccess(); },
    onRetrySync: retryGameSync,
    onToggleDevices: () => setShowDevices((open) => !open),
    onRemoveDevice: removeDevice,
    onUnlock: () => {
      setCheckoutMessage('');
      showUnlockOffer('settings_menu');
      if (screen === 'game') setPaused(true);
    },
    onToggleAnalytics: () => {
      const nextPreference = !analyticsEnabled;
      analyticsPreferenceChangeRef.current += 1;
      setAnalyticsEnabled(nextPreference);
      setAnalyticsPreference(nextPreference);
      if (user?.id) {
        setAnalyticsPreferenceSyncPending(true);
        analyticsSyncNowRef.current();
      }
    },
  };

  if (!isLoaded) return <main className="auth-loading" aria-live="polite">Loading your Soul Food account…</main>;

  if (screen === 'home') return <main className="home-screen" data-testid="home-screen">
    <div className="home-art-frame">
      <img
        className="home-artwork"
        src="/soul-food-home.png"
        alt="Illustrated soul food diner with two cooks and a smiling server."
        draggable={false}
      />
      <button
        className="home-play-button"
        onClick={startGame}
        disabled={Boolean(user && (accessLoading || !access))}
        data-testid="play-button"
        aria-label={t.play}
      ><span className="home-play-label"><Play size={20} fill="currentColor" /><span>{t.play}</span></span></button>
    </div>
    <button className="settings-pill" onClick={openSettings} aria-label={t.settings} data-testid="settings-button"><Settings size={18} /></button>
    {modal === 'settings' && <SettingsModal
      save={save}
      t={t}
      account={settingsAccount}
      onPatch={patchSave}
      onClose={() => { setModal(null); setShowDevices(false); }}
      onReset={() => {
        if (window.confirm(t.resetConfirm)) {
          localStorage.removeItem(SAVE_KEY);
          localStorage.removeItem(LEGACY_SAVE_KEY);
          localStorage.removeItem(PENDING_SAVE_KEY);
          localStorage.removeItem('kiosco-boricua-session-v1');
          setSave({ ...DEFAULT, inventory: INITIAL_SUPPLIES.map((s) => ({ ...s })) });
          setModal(null);
          setShowDevices(false);
        }
      }}
    />}
    {showAccountGate && !user && <AccountGateModal
      onClose={() => setShowAccountGate(false)}
      onSignUp={() => {
        sessionStorage.setItem(PLAY_AFTER_AUTH_KEY, '1');
        setShowAccountGate(false);
        setLocation('/sign-up');
      }}
      onSignIn={() => {
        sessionStorage.setItem(PLAY_AFTER_AUTH_KEY, '1');
        setShowAccountGate(false);
        setLocation('/sign-in');
      }}
    />}
    {modal === 'unlock' && <UnlockModal
      onClose={() => { recordUnlockOfferDismissal(); setModal(null); setPaused(false); }}
      onUnlock={startCheckout}
      onManageDevices={() => { unlockOfferDismissalPendingRef.current = false; setUnlockOfferSource(null); setModal('settings'); setShowDevices(true); }}
      checkoutPending={checkoutBusy}
      checkoutMessage={checkoutMessage}
      unlocked={Boolean(access?.unlocked)}
      accessRevokedReason={access?.accessRevokedReason ?? null}
    />}
  </main>;

  return <main className={`game-screen ${room === 'back' ? 'room-back' : 'room-front'}`} data-testid="game-screen">
    <div className="scene-sky" />
    <header className="game-hud">
      <button className="hud-back" onClick={() => setModal('pause')} data-testid="home-menu-button"><ChevronLeft size={18} /><span>SOUL<br />FOOD</span></button>
      <div className="room-heading"><span className="room-title" data-testid="room-title">{room === 'front' ? t.front : t.back}</span><span>{room === 'front' ? t.frontSub : t.backSub}</span></div>
      <div className="hud-metrics">
        {room === 'front' && <div className={`timer-chip ${timeLeft < 10 ? 'urgent' : ''}`} data-testid="order-timer"><span className="timer-clock">◷</span><strong>{formatOrderTime(timeLeft)}</strong></div>}
        <div className="currency-metrics">
          <div className="metric-chip score-chip"><span>★</span><small>PTS</small><strong data-testid="score-value">{save.score.toLocaleString()}</strong></div>
          <div className="metric-chip coin-chip"><Coins size={18} /><small>{t.coins}</small><strong data-testid="coin-value">{save.coins}</strong></div>
        </div>
        {room === 'front' && <div className="level-chip"><span>LV</span><strong data-testid="level-value">{save.level}</strong></div>}
        <button className="pause-button" onClick={togglePause} aria-label={t.pause} data-testid="pause-button"><Pause size={20} fill="currentColor" /></button>
      </div>
      {room === 'front' && <button className={`room-switch ${alert ? 'urgent-switch' : ''}`} onClick={openBack} data-testid="back-end-button"><ShoppingBasket size={19} /><span>{t.back}</span>{alert && <b className="alert-dot"><Bell size={12} /></b>}</button>}
    </header>
    {room === 'front' ? <section className="front-scene" aria-label="Front counter">
      <img className="front-background" src={`${ART}soul-food-welcome-counter.png?v=2`} alt="Illustrated diner counter with two cooks on the left and a server on the right." data-testid="front-background" draggable={false} />
      <div className="customer-stage">
        <div className={`order-ticket ${celebrating ? 'ticket-happy' : ''}`}>
          <div className="ticket-top"><span className="ticket-pin">✦</span><div><small>{t.ticket}</small><strong>{t.take}</strong></div><span className="ticket-number">№ 0{(save.orders % 9) + 1}</span></div>
          <div className="ticket-slots" data-testid="order-slots">
            {order.map((slot, index) => {
              const food = FOOD.find((f) => f.id === slot.foodId)!;
              const category = CATEGORY[slot.category];
              return <button key={`${slot.foodId}-${index}`} className={`order-slot ${placed[index] ? 'filled' : ''} ${errorSlot === index ? 'wrong' : ''} ${selected && FOOD.find((f) => f.id === selected)?.category === slot.category ? 'slot-target' : ''}`} data-slot={index} onPointerUp={(event) => { if (event.pointerType !== 'mouse' && selected) placeFood(selected, index); }} onClick={() => selected && placeFood(selected, index)} data-testid={`order-slot-${index}`} aria-label={`${category.en}: ${food.en}`}>
                <span className={`slot-category ${category.color}`}>{category.en}</span>
                <FoodIcon food={food} size="small" />
                <span className="slot-food-name">{food.en}</span>
                <span className="slot-check">{placed[index] ? <Check size={14} /> : <span>+</span>}</span>
              </button>;
            })}
          </div>
          <div className="ticket-bottom"><span>{t.choose}</span><span className="ticket-progress">{Object.values(placed).filter(Boolean).length}/{order.length}</span></div>
        </div>
      </div>
      <div className="front-menu" data-column-count={categories.length} data-testid="food-menu">
        <nav className="mobile-category-tabs" aria-label="Food categories" role="tablist">
          {categories.map((category) => <button key={category} type="button" role="tab" aria-selected={selectedCategory === category} className={`mobile-category-tab ${CATEGORY[category].color} ${selectedCategory === category ? 'active' : ''}`} onPointerUp={(event) => { if (event.pointerType !== 'mouse') setSelectedCategory(category); }} onClick={() => setSelectedCategory(category)} data-testid={`category-tab-${category}`}>{CATEGORY[category].en}</button>)}
        </nav>
         {categories.map((category) => <section key={category} className={`food-column ${CATEGORY[category].color} ${selectedCategory === category ? 'active-category' : ''}`} data-testid={`category-${category}`}>
           <h3><span>{CATEGORY[category].en}</span><i>{FOOD.filter((f) => f.category === category).length} {t.itemUnit}</i></h3>
          <div className="food-scroll">
            {FOOD.filter((f) => f.category === category).map((food) => {
              const requiredSupplies = recipeSupplyIds(food);
              const unavailable = requiredSupplies.some((supplyId) => {
                const supply = save.inventory.find((item) => item.id === supplyId);
                return !supply || supply.qty <= 0;
              });
              return <button key={food.id} className={`food-card ${selected === food.id ? 'selected' : ''} ${unavailable ? 'unavailable' : ''}`} data-food={food.id} data-testid={`food-${food.id}`} onPointerDown={unavailable ? undefined : bindDragStart(food.id)} onPointerUp={(event) => { if (!unavailable && event.pointerType !== 'mouse' && dragPointerRef.current === null) setSelected(food.id); }} onClick={() => { if (unavailable) { playSupplyAlert(); return; } if (!dragItem && Date.now() - dragFinishedAt.current > 400) setSelected(food.id); }} aria-label={`${food.en}${unavailable ? `, ${t.outOfStock}` : ''}`} aria-pressed={selected === food.id} aria-disabled={unavailable}>
                 <FoodIcon food={food} /><span>{food.en}</span><small>{unavailable ? t.outOfStock : ''}</small>
              </button>;
            })}
          </div>
        </section>)}
      </div>
      <div className="counter-front-name"><span>MADE WITH FLAVOR</span><span>PUERTO RICO · PR</span></div>
      <div className={`progress-tab ${alert ? 'progress-alert' : ''}`}>
        <div className="progress-top"><span><b>{t.level} {save.level}</b><i>{t.stage} {save.stage} / {CONFIG.stagesPerLevel}</i></span><span>{progress} / {stageGoal} {t.orders}</span></div>
        <div className="progress-track"><i style={{ width: `${(progress / stageGoal) * 100}%` }} /></div>
      </div>
      {alert && <aside className="supply-alert-panel" role="alert" aria-live="polite" data-testid="supply-alert-panel">
        <img src={`${ART}Alert_1793160666359.png`} alt="Supply alert: supplies are running low. Visit the back end before time runs out." />
        <button className="supply-alert-action" onClick={openBack} data-testid="supply-alert" aria-label="Go to the back end">
          <ShoppingBasket size={18} /><span>BACK END</span><small>{alertTime}s</small>
        </button>
      </aside>}
      <button className="mini-settings" onClick={openSettings} aria-label={t.settings} data-testid="settings-button"><Settings size={17} /></button>
    </section> : <section className="back-scene" aria-label="Stockroom">
       <img className="stockroom-background" src={`${ART}soul-food-supply-room.png?v=1`} alt="Illustrated supply room with two cooks and a server surrounded by stocked shelves." data-testid="stockroom-background" />
       <div className="stock-panel">
          <div className="stock-panel-heading"><div className="stock-title-wrap"><span className="stock-eyebrow">{t.backSub}</span><h2><TriangleAlert size={24} />SUPPLIES NEEDED!</h2></div>
            {supplyBonusPending && <div className="supply-bonus-countdown" role="status" aria-live="polite" data-testid="supply-bonus-timer"><strong>{t.restockBonus} {alertTime}s</strong><small>{t.bonusWindow}</small></div>}
          </div>
        <div className="supply-list" data-testid="supply-list">
          {displaySupplies.map((s) => {
            const status = stockStatus(s);
            const count = purchase[s.id] || 0;
             const SupplyIcon = s.section ? supplyIconsBySection[s.section] : ShoppingBasket;
             const statusLabel = status === 'ENOUGH' ? t.enough : status === 'LOW' ? t.lowStatus : status === 'CRITICAL' ? t.criticalStatus : t.outStatus;
             return <div key={s.id} className={`supply-row status-${status.toLowerCase()}`} data-testid={`supply-${s.id}`}>
                <div className="supply-icon"><SupplyIcon size={22} strokeWidth={2.4} /></div><div className="supply-name"><strong>{s.en}</strong><div className="stock-bar"><i style={{ width: `${(s.qty / s.max) * 100}%` }} /></div></div>
                <div className="supply-amount" aria-label={`${s.qty} of ${s.max} in stock`} data-testid={`stock-quantity-${s.id}`}><b>{s.qty}</b><small>/{s.max}</small></div>
                <span className={`stock-status ${status.toLowerCase()}`} aria-label={`Stock status: ${statusLabel}`}><i aria-hidden="true" />{statusLabel}</span>
              <div className="purchase-control"><button onClick={() => addQty(s.id, -1)} aria-label={`Remove ${s.en}`} data-testid={`supply-minus-${s.id}`}>−</button><b data-testid={`purchase-quantity-${s.id}`}>{count}</b><button onClick={() => addQty(s.id, 1)} aria-label={`Add ${s.en}`} data-testid={`supply-plus-${s.id}`}>+</button></div>
              <span className="unit-price">{s.cost} <Coins size={11} /></span>
            </div>;
          })}
        </div>
        <div className="purchase-summary"><div><small>{t.total}</small><strong data-testid="purchase-total"><Coins size={16} />{totalPurchase}</strong></div><div><small>{t.after}</small><strong data-testid="coins-after-purchase"><Coins size={16} />{save.coins - totalPurchase}</strong></div><button onClick={completePurchase} disabled={!totalPurchase || totalPurchase > save.coins} data-testid="purchase-button"><ShoppingBasket size={17} />{t.buy}</button></div>
        {totalPurchase > save.coins && <p className="fund-warning" data-testid="insufficient-funds">{t.insufficient}</p>}
      </div>
      <button className="return-button" onClick={() => { setRoom('front'); setPurchase({}); }} data-testid="return-front-button"><ChevronLeft size={19} />{t.return}</button>
      <button className="mini-settings" onClick={openSettings} aria-label={t.settings} data-testid="settings-button"><Settings size={17} /></button>
    </section>}
    {dragItem && <div ref={dragGhostRef} className="drag-ghost" style={{ left: 0, top: 0, transform: `translate3d(${dragPointRef.current.x}px, ${dragPointRef.current.y}px, 0) translate(-50%, -65%) scale(1.15)` }}><FoodIcon food={FOOD.find((f) => f.id === dragItem)!} /></div>}
    {user && (remoteSaveReadWarning || ((remoteSaveNotice || saveSyncAttempt > 0 || saveSyncStatus === 'error') && saveSyncStatus !== 'idle')) && <div
      className={`game-save-notice ${remoteSaveReadWarning || saveSyncStatus === 'error' ? 'needs-attention' : saveSyncStatus === 'saved' ? 'is-saved' : ''}`}
      data-testid="game-save-notice"
      role={remoteSaveReadWarning || saveSyncStatus === 'error' ? 'alert' : 'status'}
      aria-live={remoteSaveReadWarning || saveSyncStatus === 'error' ? 'assertive' : 'polite'}
    >
      {remoteSaveReadWarning
        ? 'Shared progress could not refresh. You can keep playing; this device will keep trying.'
        : saveSyncStatus === 'error'
        ? saveSyncError
        : remoteSaveNotice
          ? 'Your game was updated from another device.'
          : saveSyncStatus === 'syncing'
            ? 'Retrying your saved progress…'
            : 'Your game progress is synced to your account.'}
    </div>}
    {toast && <div className="game-toast" data-testid="game-toast"><Sparkles size={19} />{toast}</div>}
    {modal && <GameModal
      modal={modal}
      save={save}
      t={t}
      account={settingsAccount}
      onClose={() => {
        if (modal === 'unlock') {
          recordUnlockOfferDismissal();
          setModal(null);
          setPaused(false);
          setScreen('home');
        } else resume();
      }}
      onPatch={patchSave}
      onSettings={openSettings}
      onGuide={() => setModal('instructions')}
      onRestart={restartStage}
      onHome={returnHome}
      onReset={() => {
        if (window.confirm(t.resetConfirm)) {
          localStorage.removeItem(SAVE_KEY);
          localStorage.removeItem(LEGACY_SAVE_KEY);
          localStorage.removeItem(PENDING_SAVE_KEY);
          localStorage.removeItem('kiosco-boricua-session-v1');
          setSave({ ...DEFAULT, inventory: INITIAL_SUPPLIES.map((s) => ({ ...s })) });
          setModal(null);
          setScreen('home');
        }
      }}
      onContinue={() => { setModal(null); setOrder(newOrder(save.level)); setPlaced({}); setTimeLeft(orderTimeForLevel(save.level, save.stage)); setCompletionAwarded(false); }}
      onUnlock={startCheckout}
      checkoutPending={checkoutBusy}
      checkoutMessage={checkoutMessage}
      onManageDevices={() => { unlockOfferDismissalPendingRef.current = false; setUnlockOfferSource(null); setModal('settings'); setShowDevices(true); setPaused(true); }}
      unlocked={Boolean(access?.unlocked)}
      accessRevokedReason={access?.accessRevokedReason ?? null}
    />}
    {portraitMode && <div className="rotate-overlay" data-testid="rotate-overlay" role="alertdialog" aria-modal="true" aria-live="assertive">
      <div className="rotate-notice">
        <span className="rotate-device-icon"><RotateCw size={30} /></span>
        <h2>{t.rotate}</h2>
        <p>{t.rotateSub}</p>
      </div>
    </div>}
  </main>;
}

function SettingsModal({ save, t, account, onPatch, onClose, onReset }: {
  save: Save;
  t: typeof TEXT.en;
  account: SettingsAccount;
  onPatch: (patch: Partial<Save>) => void;
  onClose: () => void;
  onReset: () => void;
}) {
  return <div className="modal-scrim" data-testid="settings-modal"><section className="game-modal settings-modal"><button className="modal-close" onClick={onClose} data-testid="close-settings"><X /></button><div className="modal-sticker"><Settings size={24} /></div><p className="modal-eyebrow">SOUL FOOD</p><h2>{t.settings}</h2>
    <button className="setting-row" onClick={() => onPatch({ sound: !save.sound })} data-testid="sound-toggle"><span>{save.sound ? <Volume2 /> : <VolumeX />}{t.sound}</span><b className={save.sound ? 'switch-on' : ''}>{save.sound ? 'ON' : 'OFF'}</b></button>
    <button className="setting-row" onClick={() => onPatch({ music: !save.music })} data-testid="music-toggle"><span>{save.music ? <Volume2 /> : <VolumeX />}{t.music}</span><b className={save.music ? 'switch-on' : ''}>{save.music ? 'ON' : 'OFF'}</b></button>
    <div className="settings-analytics-section">
      <p>Optional gameplay and purchase-flow events help improve the game. These events do not include account, email, or payment IDs. The published site also records automatic page views through Replit Project Analytics; this switch controls only the optional game events, not those page views.</p>
      <button className="setting-row" onClick={account.onToggleAnalytics} aria-pressed={account.analyticsEnabled} data-testid="analytics-toggle">
        <span><Sparkles />Optional game events</span><b className={account.analyticsEnabled ? 'switch-on' : ''}>{account.analyticsEnabled ? 'ON' : 'OFF'}</b>
      </button>
      <details className="settings-analytics-notice" data-testid="analytics-privacy-notice">
        <summary>What analytics does Soul Food collect?</summary>
        <div className="settings-analytics-notice-content">
          <p>When enabled, Soul Food sends these event categories to Umami to understand how the game and its purchase flow are used:</p>
          <ul>
            {OPTIONAL_ANALYTICS_EVENTS.map((event) => <li key={event.name}><strong>{event.name.replaceAll('_', ' ')}:</strong> {event.purpose}</li>)}
          </ul>
          <p>The published site also uses Replit Project Analytics, which injects <code>https://i.replit.com/script.js</code> into the live page. Its default setup automatically records page views. Along with each view, the tracker can collect the page URL and query parameters, title, referrer, browser language, and screen dimensions. The full-game checkout return URL temporarily includes a Stripe Checkout session ID; Soul Food removes it while loading, but the tracker may record it first. Replit's dashboard also reports approximate visitor trends and breakdowns by referrer, country, browser, and device. Replit says the default visitor metrics use IP traffic data, and visitor counts are approximate. This Settings switch stops future optional game events only; it does not disable Replit's automatic page views. Replit's publishing analytics setting controls whether its injected tracker runs.</p>
          <p>Turning optional game events off stops future events from being sent. It does not delete events already collected. When you are signed in, your choice is saved to your account; when signed out, it is saved in this browser on this device.</p>
          <p>The published Soul Food site uses Replit Project Analytics, which injects its tracker into the deployed app; it is not configured with a Soul Food Umami Cloud plan or a self-hosted Umami server. Replit's documentation describes reports covering up to 30 days, but does not say how long analytics are stored. A 30-day reporting window is not a retention period, and the public documentation does not specify a separate backup-retention period. We therefore cannot confirm an exact storage-retention period for this site's active analytics. <a href="https://docs.replit.com/features/publishing/project-analytics" target="_blank" rel="noreferrer">Replit Project Analytics details</a>.</p>
          <p>For comparison only, Umami Cloud's published retention for active analytics is 6 months on Hobby, 2 years on Pro, 5 years on Business, and a custom period on Enterprise; these terms do not apply to Soul Food. Self-hosted Umami data is kept until manually deleted. Backup retention is separate: Umami says deleted data may remain in backups under its ordinary retention and backup cycles, without publishing a specific duration here. <a href="https://docs.umami.is/docs/cloud/faq#how-long-is-my-analytics-data-retained" target="_blank" rel="noreferrer">Umami Cloud retention details</a> · <a href="https://docs.umami.is/docs/faq#8-how-long-is-data-retained" target="_blank" rel="noreferrer">self-hosted retention details</a> · <a href="https://umami.is/dpa" target="_blank" rel="noreferrer">Umami backup terms</a>.</p>
        </div>
      </details>
    </div>
    <section className="settings-account-section" aria-labelledby="settings-account-title" data-testid="settings-account-section">
      <h3 id="settings-account-title">Account &amp; game access</h3>
      {!account.signedIn ? <>
        <p className="settings-account-copy">Sign in or create an account to manage your game access.</p>
        <div className="account-actions">
          <button className="account-primary-button" onClick={account.onSignUp} data-testid="settings-create-account">Create account</button>
          <button className="account-secondary-button" onClick={account.onSignIn} data-testid="settings-sign-in">Sign in</button>
        </div>
      </> : <>
        {account.email && <p className="account-email">{account.email}</p>}
        {account.accessLoading && <p className="account-status" role="status">Checking your game access…</p>}
        {account.accessError && <p className="account-error" role="alert">{account.accessError}</p>}
        {account.checkoutMessage && <p className="account-message" role="status">{account.checkoutMessage}</p>}
        {account.saveSyncStatus === 'syncing' && <p className="account-status" role="status">Syncing your game progress…</p>}
        {account.saveSyncStatus === 'saved' && <p className="account-status" data-testid="game-save-sync-status" role="status">Game progress is synced to your account.</p>}
        {account.saveSyncStatus === 'error' && <p className="account-error" role="alert">{account.saveSyncError}</p>}
        {account.access && !account.access.deviceLimit && <p className="account-status" data-testid="access-status">
          {account.access.unlocked
            ? 'Full game unlocked'
            : account.access.accessRevokedReason === 'full_refund'
              ? 'Full-game access removed after a full refund'
              : account.access.accessRevokedReason === 'dispute_lost'
                ? 'Full-game access removed after a lost payment dispute'
                : account.access.trialCompleted ? 'Free trial complete' : 'Free trial: Level 1 · Stage 1'}
          {' · '}{account.access.registeredDevices.length}/{account.access.maxDevices} devices
        </p>}
        <div className="account-actions">
          {account.accessError && <button className="account-secondary-button" onClick={account.onRetryAccess}>Retry access check</button>}
          {account.saveSyncStatus === 'error' && <button className="account-secondary-button" onClick={account.onRetrySync}>Retry game sync</button>}
          {account.access && <button className="account-secondary-button" onClick={account.onToggleDevices} data-testid="manage-devices-button">Manage devices</button>}
          {account.access && !account.access.unlocked && <button className="account-primary-button" onClick={account.onUnlock} data-testid="settings-unlock-button">Unlock the full game</button>}
          <button className="account-text-button" onClick={account.onSignOut}>Sign out</button>
        </div>
        {account.devicesOpen && account.access && <DeviceManager
          devices={account.access.registeredDevices}
          currentDeviceId={account.access.currentDeviceId}
          maxDevices={account.access.maxDevices}
          onRemove={account.onRemoveDevice}
          onClose={account.onToggleDevices}
        />}
      </>}
    </section>
    <button className="reset-button" onClick={onReset} data-testid="reset-game">{t.reset}</button>
  </section></div>;
}
function AccountGateModal({ onClose, onSignUp, onSignIn }: {
  onClose: () => void;
  onSignUp: () => void;
  onSignIn: () => void;
}) {
  return <div className="modal-scrim account-gate-scrim" data-testid="account-gate" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="game-modal account-gate-modal" role="dialog" aria-modal="true" aria-labelledby="account-gate-title">
      <button className="modal-close" onClick={onClose} aria-label="Close account options" data-testid="account-gate-close"><X /></button>
      <div className="modal-sticker"><House size={24} /></div>
      <p className="modal-eyebrow">SOUL FOOD</p>
      <h2 id="account-gate-title">Ready to play?</h2>
      <p>Create an account or sign in to continue.</p>
      <div className="account-gate-actions">
        <button className="primary-game-button" onClick={onSignUp} data-testid="account-gate-sign-up">Create account</button>
        <button className="secondary-game-button" onClick={onSignIn} data-testid="account-gate-sign-in">Sign in</button>
      </div>
    </section>
  </div>;
}
function GameGuide({ onClose }: { onClose: () => void }) {
  const copy = GUIDE_TEXT;
  const icons = [ShoppingBasket, Layers3, PackageCheck, ArrowLeftRight, Coins];
  return <div className="modal-scrim guide-scrim" data-testid="instructions-modal" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="game-modal guide-modal" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <button className="modal-close" onClick={onClose} aria-label="Close instructions" data-testid="close-instructions"><X /></button>
      <div className="modal-sticker"><BookOpen size={24} /></div>
      <p className="modal-eyebrow">SOUL FOOD</p>
      <h2 id="guide-title">{copy.title}</h2>
      <p className="guide-intro">{copy.intro}</p>
      <div className="guide-facts">
        <span><Layers3 size={17} /><b>{CONFIG.stagesPerLevel}</b><small>STAGES PER LEVEL</small></span>
        <span><Timer size={17} /><b>{copy.unlimited}</b><small>{copy.levelLabel.toUpperCase()}</small></span>
      </div>
      <div className="guide-sections">
        {copy.sections.map((section, index) => {
          const Icon = icons[index];
          return <article className={`guide-section guide-section-${index + 1}`} key={section.title}>
            <span className="guide-section-icon"><Icon size={19} /></span>
            <div><h3>{section.title}</h3><p>{section.body}</p></div>
          </article>;
        })}
      </div>
      <button className="primary-game-button guide-close-button" onClick={onClose} data-testid="instructions-done"><Check size={18} />{copy.close}</button>
    </section>
  </div>;
}

function DeviceManager({ devices, currentDeviceId, maxDevices, onRemove, onClose }: {
  devices: RegisteredDevice[];
  currentDeviceId?: string;
  maxDevices: number;
  onRemove: (deviceId: string) => Promise<void>;
  onClose: () => void;
}) {
  const [removingId, setRemovingId] = useState('');
  const [error, setError] = useState('');
  const remove = async (deviceId: string) => {
    setRemovingId(deviceId);
    setError('');
    try {
      await onRemove(deviceId);
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'This device could not be removed.');
    } finally {
      setRemovingId('');
    }
  };
  return <div className="device-manager" data-testid="device-manager">
    <div className="device-manager-heading"><strong>Registered devices</strong><span>{devices.length}/{maxDevices}</span></div>
    {devices.length ? <ul>{devices.map((device) => <li key={device.id}>
      <span><b>{device.label}</b><small>Last used {new Date(device.lastSeenAt).toLocaleDateString()}</small></span>
      {device.id === currentDeviceId
        ? <small className="current-device-label">This device</small>
        : <button type="button" onClick={() => void remove(device.id)} disabled={Boolean(removingId)} aria-label={`Remove ${device.label}`} data-testid={`remove-device-${device.id}`}>
          {removingId === device.id ? 'Removing…' : 'Remove'}
        </button>}
    </li>)}</ul> : <p>No devices are registered yet.</p>}
    {error && <p className="account-error" role="alert">{error}</p>}
    <button className="account-text-button" type="button" onClick={onClose}>Done</button>
  </div>;
}

function UnlockModal({ onClose, onUnlock, onManageDevices, checkoutPending, checkoutMessage, unlocked, accessRevokedReason }: {
  onClose: () => void;
  onUnlock: () => void;
  onManageDevices: () => void;
  checkoutPending: boolean;
  checkoutMessage: string;
  unlocked: boolean;
  accessRevokedReason: 'full_refund' | 'dispute_lost' | null;
}) {
  return <div className="modal-scrim unlock-scrim" data-testid="unlock-modal">
    <section className="game-modal unlock-modal" aria-labelledby="unlock-title">
      <button className="modal-close" onClick={onClose} aria-label="Close unlock details" data-testid="unlock-close"><X /></button>
      <div className="modal-sticker"><Sparkles size={24} /></div>
      <p className="modal-eyebrow">{unlocked ? 'THANK YOU FOR PLAYING' : 'KEEP THE DINER GROWING'}</p>
      <h2 id="unlock-title">{unlocked ? 'Full game unlocked!' : 'Unlock the full game'}</h2>
      <p className="unlock-price">{unlocked ? 'Your account has full access.' : <><strong>$3.99</strong> one-time payment</>}</p>
      {!unlocked && accessRevokedReason === 'full_refund' && <p className="unlock-feedback" role="status">Full-game access was removed because the purchase was fully refunded.</p>}
      {!unlocked && accessRevokedReason === 'dispute_lost' && <p className="unlock-feedback" role="status">Full-game access was removed after the payment dispute was lost.</p>}
      <ul className="unlock-includes">
        <li>Every remaining stage and level</li>
        <li>Sauces, Desserts, A la carte, expanded menus, and future standard levels</li>
        <li>Restore this unlock after signing in on up to <strong>three registered devices</strong></li>
      </ul>
      <p className="unlock-disclosure"><strong>Device limit:</strong> one account can use the full game on three registered devices. Remove a device from your account to make room for another.</p>
      {checkoutMessage && <p className="unlock-feedback" role="status">{checkoutMessage}</p>}
      {!unlocked && <button className="primary-game-button unlock-buy-button" onClick={onUnlock} disabled={checkoutPending} data-testid="checkout-button">
        {checkoutPending ? 'Opening secure checkout…' : 'Continue to secure checkout · $3.99'}
      </button>}
      <button className="secondary-game-button unlock-devices-button" onClick={onManageDevices} data-testid="unlock-manage-devices">Manage registered devices</button>
      <p className="unlock-secure-note">Payment is verified by Stripe before access is granted. Closing checkout or a failed payment does not unlock the game.</p>
    </section>
  </div>;
}

function GameModal({ modal, save, t, account, onClose, onPatch, onSettings, onGuide, onRestart, onHome, onReset, onContinue, onUnlock, checkoutPending, checkoutMessage, onManageDevices, unlocked, accessRevokedReason }: {
  modal: 'settings' | 'instructions' | 'pause' | 'stage' | 'level' | 'unlock';
  save: Save;
  t: typeof TEXT.en;
  account: SettingsAccount;
  onClose: () => void;
  onPatch: (patch: Partial<Save>) => void;
  onSettings: () => void;
  onGuide: () => void;
  onRestart: () => void;
  onHome: () => void;
  onReset: () => void;
  onContinue: () => void;
  onUnlock: () => void;
  checkoutPending: boolean;
  checkoutMessage: string;
  onManageDevices: () => void;
  unlocked: boolean;
  accessRevokedReason: 'full_refund' | 'dispute_lost' | null;
}) {
  if (modal === 'settings') return <SettingsModal save={save} t={t} account={account} onPatch={onPatch} onClose={onClose} onReset={onReset} />;
  if (modal === 'instructions') return <GameGuide onClose={onClose} />;
  if (modal === 'unlock') return <UnlockModal onClose={onClose} onUnlock={onUnlock} onManageDevices={onManageDevices} checkoutPending={checkoutPending} checkoutMessage={checkoutMessage} unlocked={unlocked} accessRevokedReason={accessRevokedReason} />;
  const completed = modal === 'stage' || modal === 'level';
  return <div className="modal-scrim" data-testid={`${modal}-modal`}><section className={`game-modal ${completed ? 'celebration-modal' : ''} ${modal === 'level' ? 'level-celebration-modal' : ''} ${modal === 'pause' ? 'pause-modal' : ''}`}>
    {completed && <div className="confetti confetti-a">✦　✿　✦</div>}
    <button className="modal-close" onClick={onClose} aria-label="Close" data-testid="modal-close"><X /></button>
    {completed && <div className="modal-host"><img src={character} alt="Soul Food hosts" /></div>}
    {modal === 'pause' ?
      <div className="pause-host-badge" data-testid="pause-host">
        <span className="pause-host-avatar"><img src={character} alt="" /></span>
        <span>SOUL FOOD HOST</span>
      </div> :
      <p className="modal-eyebrow">A TASTY VICTORY!</p>}
    <h2>{modal === 'pause' ? t.pauseTitle : modal === 'level' ? t.levelComplete : t.stageComplete}</h2>
     {modal === 'level' && <div className="level-umbrella-stage" data-testid="level-umbrella-animation" aria-hidden="true">
       <span className="umbrella-trackline" />
       {[0, 1, 2, 3, 4].map((umbrella, index) => <svg
         className={`level-umbrella umbrella-${index + 1}`}
         key={umbrella}
         viewBox="0 0 100 100"
         role="presentation"
       >
         <path d="M50 50 L8 50 A42 42 0 0 1 20.3 20.3 Z" fill="#ef6a51" />
         <path d="M50 50 L20.3 20.3 A42 42 0 0 1 50 8 Z" fill="#f3c64f" />
         <path d="M50 50 L50 8 A42 42 0 0 1 79.7 20.3 Z" fill="#55a9bc" />
         <path d="M50 50 L79.7 20.3 A42 42 0 0 1 92 50 Z" fill="#70a95d" />
         <path d="M8 50 A42 42 0 0 1 92 50 Q82 59 71 50 Q60 59 50 50 Q39 59 29 50 Q18 59 8 50Z" fill="none" stroke="#3c4739" strokeWidth="3" strokeLinejoin="round" />
         <path d="M50 9V50 M8 50H92 M20 20L50 50 M80 20L50 50 M20 80L50 50 M80 80L50 50" fill="none" stroke="#fff6dc" strokeOpacity=".78" strokeWidth="2" />
         <path d="M50 49V82 C50 91 63 91 63 83" fill="none" stroke="#604934" strokeWidth="4" strokeLinecap="round" />
         <circle cx="50" cy="50" r="3.5" fill="#fff4ce" stroke="#604934" strokeWidth="1.5" />
       </svg>)}
       <span className="umbrella-sun" />
     </div>}
      {modal === 'stage' && <div className="category-progression" data-testid="stage-progression-art">
        <div><b>LEVEL 1</b><span>Proteins · Sides · Drinks</span></div>
        <div><b>LEVEL 2</b><span>+ Sauces</span></div>
        <div><b>LEVEL 3</b><span>+ Desserts</span></div>
        <div><b>LEVEL 4</b><span>+ A la carte</span></div>
      </div>}
    {modal === 'pause' ? <div className="pause-actions"><button className="primary-game-button" onClick={onClose} data-testid="resume-button"><Play size={18} fill="currentColor" />{t.resume}</button><button className="secondary-game-button" onClick={onGuide} data-testid="pause-instructions"><BookOpen size={17} />{GUIDE_TEXT.title}</button><button className="secondary-game-button" onClick={onSettings} data-testid="pause-settings"><Settings size={17} />{t.settings}</button><button className="secondary-game-button" onClick={onRestart} data-testid="restart-stage"><RotateCw size={17} />{t.restartStage}</button><button className="secondary-game-button" onClick={onHome} data-testid="return-home"><House size={17} />{t.returnHome}</button></div> :
      <><div className="celebration-stats"><span><b>{save.score.toLocaleString()}</b><small>PTS</small></span><span><b>{save.coins}</b><small>COINS</small></span><span><b>{save.orders}</b><small>{t.served}</small></span></div><p className="unlock-note"><Sparkles size={17} />{modal === 'level' ? `${save.level === 2 ? 'SAUCES' : save.level === 3 ? 'DESSERTS' : 'A LA CARTE'} unlocked!` : `${t.newStage} ${save.stage}`}</p><button className="primary-game-button" onClick={onContinue} data-testid="continue-button">{modal === 'level' ? 'START NEXT LEVEL' : t.continue}<Play size={18} fill="currentColor" /></button></>} 
    <button className="quiet-menu-link" onClick={onReset} data-testid="pause-reset">{t.reset}</button>
  </section></div>;
}

function App() {
  return <WouterRouter base={basePath}><ClerkRoutes /></WouterRouter>;
}

export default App;
