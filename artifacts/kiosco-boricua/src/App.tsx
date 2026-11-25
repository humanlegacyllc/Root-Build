import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Bell, BookOpen, Check, ChevronLeft, Coins, CupSoda, Fish, Flower2, House, Layers3, PackageCheck, Pause, Play, RotateCw, Settings, ShoppingBasket, Sparkles, Timer, TriangleAlert, Volume2, VolumeX, Wheat, X } from 'lucide-react';

type Category = 'starch' | 'fried' | 'drink' | 'dessert' | 'sauce' | 'alacarte';
type Food = { id: string; es: string; en: string; category: Category; icon: 'rice' | 'plantain' | 'meat' | 'juice' | 'coconut' | 'cake' | 'bowl' | 'soup'; supply: string };
type Slot = { category: Category; foodId: string };
type Supply = { id: string; es: string; en: string; icon: string; qty: number; max: number; cost: number; pack: number };
type Save = { score: number; highScore: number; coins: number; orders: number; stage: number; stageOrders: number; level: number; inventory: Supply[]; sound: boolean; music: boolean };

const ART = '/game-art/';
const character = `${ART}Main_character_1793160666366.png`;
type SideDish = { id: string; en: string; supply: string; extras: string[] };
const SIDE_DISHES: SideDish[] = [
  { id: 'baked-macaroni-cheese', en: 'Baked Macaroni & Cheese', supply: 'dairy', extras: ['flour', 'salt'] },
  { id: 'collard-greens', en: 'Collard Greens', supply: 'vegetables', extras: ['pork-meat', 'onions', 'garlic'] },
  { id: 'mustard-greens', en: 'Mustard Greens', supply: 'vegetables', extras: ['pork-meat', 'onions', 'garlic'] },
  { id: 'turnip-greens', en: 'Turnip Greens', supply: 'vegetables', extras: ['pork-meat', 'onions'] },
  { id: 'candied-yams', en: 'Candied Yams', supply: 'potatoes', extras: ['sugar', 'dairy', 'seasoning'] },
  { id: 'black-eyed-peas', en: 'Black-Eyed Peas', supply: 'pigeon-peas', extras: ['pork-meat', 'onions', 'seasoning'] },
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
  { id: 'deviled-eggs', en: 'Deviled Eggs', supply: 'dairy', extras: ['seasoning', 'salt'] },
  { id: 'mashed-potatoes', en: 'Mashed Potatoes', supply: 'potatoes', extras: ['dairy', 'salt'] },
  { id: 'french-fries', en: 'French Fries', supply: 'potatoes', extras: ['oil', 'salt'] },
  { id: 'sweet-potato-fries', en: 'Sweet Potato Fries', supply: 'potatoes', extras: ['oil', 'sugar'] },
  { id: 'southern-corn-pudding', en: 'Southern Corn Pudding', supply: 'corn', extras: ['dairy', 'flour', 'sugar'] },
  { id: 'buttered-corn-cob', en: 'Buttered Corn on the Cob', supply: 'corn', extras: ['dairy', 'salt'] },
  { id: 'creamed-corn', en: 'Creamed Corn', supply: 'corn', extras: ['dairy', 'sugar', 'salt'] },
  { id: 'southern-grits', en: 'Southern Grits', supply: 'corn', extras: ['dairy', 'salt'] },
  { id: 'cheese-grits', en: 'Cheese Grits', supply: 'corn', extras: ['dairy', 'salt'] },
  { id: 'sweet-potato-casserole', en: 'Sweet Potato Casserole', supply: 'potatoes', extras: ['dairy', 'sugar', 'seasoning'] },
  { id: 'cornbread-dressing', en: 'Cornbread Dressing', supply: 'corn', extras: ['flour', 'onions', 'seasoning'] },
  { id: 'southern-baked-beans', en: 'Southern Baked Beans', supply: 'beans', extras: ['pork-meat', 'sugar', 'onions'] },
  { id: 'succotash', en: 'Succotash', supply: 'beans', extras: ['corn', 'vegetables', 'seasoning'] },
  { id: 'squash-casserole', en: 'Squash Casserole', supply: 'vegetables', extras: ['dairy', 'flour', 'seasoning'] },
  { id: 'rice-field-peas', en: 'Rice and Field Peas', supply: 'rice', extras: ['pigeon-peas', 'onions', 'seasoning'] },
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
  { id: 'parcha', es: 'Jugo de Parcha', en: 'Passion Fruit Juice', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'coco', es: 'Agua de Coco', en: 'Coconut Water', category: 'drink', icon: 'coconut', supply: 'fruit' },
  { id: 'pina', es: 'Jugo de Piña', en: 'Pineapple Juice', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'malta', es: 'Malta', en: 'Malta', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'avena', es: 'Avena', en: 'Oat Drink', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'mamey', es: 'Batido de Mamey', en: 'Mamey Smoothie', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'papaya', es: 'Batido de Papaya', en: 'Papaya Smoothie', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'platano', es: 'Batido de Plátano', en: 'Banana Smoothie', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'trigo', es: 'Batido de Trigo', en: 'Wheat Drink', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'cafeconleche', es: 'Café con Leche', en: 'Coffee with Milk', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'cafeexpreso', es: 'Café Expreso', en: 'Espresso', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'chocolatecaliente', es: 'Chocolate Caliente', en: 'Hot Chocolate', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'cocorico', es: 'Coco Rico', en: 'Coco Rico', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'coquito', es: 'Coquito', en: 'Coquito', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'acerola', es: 'Jugo de Acerola', en: 'Acerola Juice', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'china', es: 'Jugo de China', en: 'Orange Juice', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'guanabana', es: 'Jugo de Guanábana', en: 'Soursop Juice', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'guayaba', es: 'Jugo de Guayaba', en: 'Guava Juice', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'mango', es: 'Jugo de Mango', en: 'Mango Juice', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'tamarindo', es: 'Jugo de Tamarindo', en: 'Tamarind Juice', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'kolachampagne', es: 'Kola Champagne', en: 'Kola Champagne', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'limonadarosada', es: 'Limonada Rosada', en: 'Pink Lemonade', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'pinacolada', es: 'Piña Colada', en: 'Piña Colada', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'refresco', es: 'Refresco', en: 'Soda', category: 'drink', icon: 'juice', supply: 'fruit' },
  { id: 'flan', es: 'Flan de Leche', en: 'Milk Flan', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'flancoco', es: 'Flan de Coco', en: 'Coconut Flan', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'tembleque', es: 'Tembleque', en: 'Tembleque Coconut Pudding', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'arrozdulce', es: 'Arroz con Dulce', en: 'Puerto Rican Rice Pudding', category: 'dessert', icon: 'bowl', supply: 'dairy' },
  { id: 'arrozconleche', es: 'Arroz con Leche', en: 'Rice Pudding', category: 'dessert', icon: 'bowl', supply: 'dairy' },
  { id: 'barriguitas', es: 'Barriguitas de Vieja', en: 'Pumpkin Fritters', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'besitos', es: 'Besitos de Coco', en: 'Coconut Macaroons', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'brazogitano', es: 'Brazo Gitano', en: 'Swiss Roll', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'budinpan', es: 'Budín de Pan', en: 'Bread Pudding', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'casquitosguayaba', es: 'Casquitos de Guayaba', en: 'Guava Shells', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'conservacoco', es: 'Conserva de Coco', en: 'Coconut Preserve', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'dulcecoco', es: 'Dulce de Coco', en: 'Coconut Candy', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'dulceguayaba', es: 'Dulce de Guayaba', en: 'Guava Paste', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'dulcepapaya', es: 'Dulce de Papaya', en: 'Papaya Preserve', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'flancalabaza', es: 'Flan de Calabaza', en: 'Pumpkin Flan', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'flanqueso', es: 'Flan de Queso', en: 'Cheese Flan', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'lechecortada', es: 'Leche Cortada', en: 'Curdled Milk Dessert', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'majarete', es: 'Majarete', en: 'Majarete', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'natilla', es: 'Natilla', en: 'Custard', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'pastelillosguayaba', es: 'Pastelillos de Guayaba', en: 'Guava Turnovers', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'polvorones', es: 'Polvorones', en: 'Shortbread Cookies', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'quesitosguayaba', es: 'Quesitos con Guayaba', en: 'Guava Cheese Pastries', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'quesitos', es: 'Quesitos', en: 'Cream Cheese Pastries', category: 'dessert', icon: 'cake', supply: 'dairy' },
  { id: 'torrijas', es: 'Torrijas', en: 'French Toast', category: 'dessert', icon: 'cake', supply: 'dairy' },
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
  pastelesmasa: ['banana-leaf', 'aluminum-foil', 'lard'],
  pastelesyuca: ['yuca', 'banana-leaf', 'aluminum-foil'],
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
  malta: ['malta'],
  kolachampagne: ['kola-champagne'],
  cafeconleche: ['sugar'],
  chocolatecaliente: ['sugar', 'condensed-milk'],
  coquito: ['condensed-milk', 'vanilla-extract', 'sugar'],
  flan: ['condensed-milk', 'vanilla-extract', 'sugar'],
  flancoco: ['condensed-milk', 'vanilla-extract', 'sugar'],
  tembleque: ['condensed-milk', 'sugar'],
  arrozdulce: ['condensed-milk', 'sugar', 'vanilla-extract'],
  arrozconleche: ['condensed-milk', 'sugar', 'vanilla-extract'],
  barriguitas: ['flour', 'oil', 'sugar'],
  besitos: ['condensed-milk', 'sugar', 'vanilla-extract'],
  brazogitano: ['flour', 'vanilla-extract', 'sugar', 'parchment-paper'],
  budinpan: ['condensed-milk', 'vanilla-extract', 'sugar', 'parchment-paper'],
  casquitosguayaba: ['sugar'],
  conservacoco: ['sugar'],
  dulcecoco: ['sugar'],
  dulceguayaba: ['sugar'],
  dulcepapaya: ['sugar'],
  flancalabaza: ['condensed-milk', 'vanilla-extract', 'sugar'],
  flanqueso: ['condensed-milk', 'vanilla-extract', 'sugar'],
  lechecortada: ['sugar', 'vanilla-extract'],
  majarete: ['corn', 'condensed-milk', 'sugar'],
  natilla: ['condensed-milk', 'vanilla-extract', 'sugar'],
  pastelillosguayaba: ['flour', 'oil', 'parchment-paper'],
  polvorones: ['flour', 'lard', 'sugar', 'parchment-paper'],
  quesitosguayaba: ['flour', 'parchment-paper'],
  quesitos: ['flour', 'parchment-paper'],
  torrijas: ['flour', 'oil', 'sugar'],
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
  papalhorno: ['potatoes', 'aluminum-foil', 'salt'],
  papafrita: ['potatoes', 'oil', 'salt'],
  salchichas: ['pork-meat', 'oil'],
};
const PACKAGING_SUPPLIES = ['plates', 'cups', 'utensils', 'napkins'] as const;
const CATEGORY: Record<Category, { es: string; en: string; color: string }> = {
  starch: { es: 'Proteins', en: 'PROTEINS', color: 'yellow' }, fried: { es: 'Sides', en: 'SIDES', color: 'orange' },
  drink: { es: 'Bebida', en: 'Drink', color: 'blue' }, dessert: { es: 'Postre', en: 'DESSERTS', color: 'pink' },
  sauce: { es: 'Salsas', en: 'SAUCES', color: 'green' },
  alacarte: { es: 'A la carta', en: 'A la carte', color: 'black' },
};
const INITIAL_SUPPLIES: Supply[] = [
  { id: 'rice', es: 'Arroz de grano mediano', en: 'Medium grain rice', icon: '◉', qty: 18, max: 30, cost: 8, pack: 10 },
  { id: 'plantain', es: 'Plátanos verdes', en: 'Green plantains', icon: '⌁', qty: 14, max: 30, cost: 10, pack: 10 },
  { id: 'pork', es: 'Pernil de cerdo', en: 'Pork shoulder', icon: '✦', qty: 12, max: 24, cost: 13, pack: 8 },
  { id: 'fruit', es: 'Frutas frescas', en: 'Fresh fruit', icon: '✿', qty: 16, max: 30, cost: 7, pack: 10 },
  { id: 'dairy', es: 'Leche y coco', en: 'Milk & coconut', icon: '◌', qty: 13, max: 24, cost: 9, pack: 8 },
  { id: 'seasoning', es: 'Especias criollas', en: 'Island seasonings', icon: '✧', qty: 10, max: 20, cost: 6, pack: 8 },
  { id: 'oil', es: 'Aceite', en: 'Oil', icon: '◉', qty: 10, max: 30, cost: 6, pack: 10 },
  { id: 'lard', es: 'Manteca', en: 'Lard', icon: '◉', qty: 10, max: 30, cost: 6, pack: 10 },
  { id: 'banana-leaf', es: 'Hoja de plátano', en: 'Banana Leaf', icon: '⌁', qty: 8, max: 24, cost: 7, pack: 8 },
  { id: 'black-beans', es: 'Habichuelas negras', en: 'Black Beans', icon: '◉', qty: 10, max: 30, cost: 6, pack: 10 },
  { id: 'white-beans', es: 'Habichuelas blancas', en: 'White Beans', icon: '◉', qty: 10, max: 30, cost: 6, pack: 10 },
  { id: 'red-kidney-beans', es: 'Habichuelas coloradas', en: 'Red Kidney Beans', icon: '◉', qty: 10, max: 30, cost: 6, pack: 10 },
  { id: 'pink-beans', es: 'Habichuelas rosadas', en: 'Pink Beans', icon: '◉', qty: 10, max: 30, cost: 6, pack: 10 },
  { id: 'pigeon-peas', es: 'Gandules', en: 'Pigeon Peas', icon: '◉', qty: 10, max: 30, cost: 6, pack: 10 },
  { id: 'green-peas', es: 'Guisantes verdes', en: 'Green Peas', icon: '◉', qty: 10, max: 30, cost: 6, pack: 10 },
  { id: 'red-peppers', es: 'Pimientos rojos', en: 'Red Peppers', icon: '✿', qty: 10, max: 30, cost: 7, pack: 10 },
  { id: 'bell-peppers', es: 'Pimientos morrones', en: 'Bell Peppers', icon: '✿', qty: 10, max: 30, cost: 7, pack: 10 },
  { id: 'beef', es: 'Carne de res', en: 'Beef', icon: '✦', qty: 8, max: 24, cost: 12, pack: 8 },
  { id: 'chicken', es: 'Pollo', en: 'Chicken', icon: '✦', qty: 8, max: 24, cost: 10, pack: 8 },
  { id: 'turkey', es: 'Turkey', en: 'Turkey', icon: '✦', qty: 8, max: 24, cost: 11, pack: 8 },
  { id: 'seafood', es: 'Seafood', en: 'Seafood', icon: '✦', qty: 8, max: 24, cost: 12, pack: 8 },
  { id: 'vegetables', es: 'Vegetables', en: 'Fresh vegetables', icon: '✿', qty: 12, max: 30, cost: 7, pack: 10 },
  { id: 'beans', es: 'Dry beans', en: 'Dry beans', icon: '◉', qty: 12, max: 30, cost: 6, pack: 10 },
  { id: 'vinegar', es: 'Vinegar', en: 'Vinegar', icon: '◉', qty: 10, max: 30, cost: 5, pack: 10 },
  { id: 'mustard', es: 'Mustard', en: 'Mustard', icon: '◌', qty: 10, max: 30, cost: 5, pack: 10 },
  { id: 'honey', es: 'Honey', en: 'Honey', icon: '✿', qty: 8, max: 24, cost: 8, pack: 8 },
  { id: 'pork-meat', es: 'Cerdo', en: 'Pork', icon: '✦', qty: 8, max: 24, cost: 11, pack: 8 },
  { id: 'yuca', es: 'Yuca', en: 'Yuca', icon: '⌁', qty: 10, max: 30, cost: 8, pack: 10 },
  { id: 'potatoes', es: 'Papas', en: 'Potatoes', icon: '⌁', qty: 10, max: 30, cost: 7, pack: 10 },
  { id: 'flour', es: 'Harina', en: 'Flour', icon: '◉', qty: 10, max: 30, cost: 5, pack: 10 },
  { id: 'condensed-milk', es: 'Leche condensada', en: 'Condensed Milk', icon: '◌', qty: 8, max: 24, cost: 8, pack: 8 },
  { id: 'malta', es: 'Malta', en: 'Malta', icon: '◌', qty: 10, max: 30, cost: 6, pack: 10 },
  { id: 'kola-champagne', es: 'Kola Champagne', en: 'Kola Champagne', icon: '◌', qty: 10, max: 30, cost: 6, pack: 10 },
  { id: 'recao', es: 'Recao', en: 'Recao', icon: '✿', qty: 8, max: 24, cost: 6, pack: 8 },
  { id: 'onions', es: 'Cebollas', en: 'Onions', icon: '✿', qty: 10, max: 30, cost: 5, pack: 10 },
  { id: 'garlic', es: 'Ajo', en: 'Garlic', icon: '✿', qty: 10, max: 30, cost: 5, pack: 10 },
  { id: 'corn', es: 'Maíz', en: 'Corn', icon: '◉', qty: 10, max: 30, cost: 6, pack: 10 },
  { id: 'culantro', es: 'Culantro', en: 'Culantro', icon: '✿', qty: 8, max: 24, cost: 5, pack: 8 },
  { id: 'cilantro', es: 'Cilantro', en: 'Cilantro', icon: '✿', qty: 8, max: 24, cost: 5, pack: 8 },
  { id: 'parchment-paper', es: 'Papel para hornear', en: 'Parchment Paper', icon: '◌', qty: 10, max: 30, cost: 4, pack: 10 },
  { id: 'aluminum-foil', es: 'Papel de aluminio', en: 'Aluminum Foil', icon: '◌', qty: 10, max: 30, cost: 5, pack: 10 },
  { id: 'plates', es: 'Platos', en: 'Plates', icon: '◌', qty: 20, max: 60, cost: 5, pack: 20 },
  { id: 'cups', es: 'Vasos', en: 'Cups', icon: '◌', qty: 20, max: 60, cost: 4, pack: 20 },
  { id: 'utensils', es: 'Utensilios', en: 'Utensils', icon: '◌', qty: 20, max: 60, cost: 4, pack: 20 },
  { id: 'napkins', es: 'Servilletas', en: 'Napkins', icon: '◌', qty: 20, max: 60, cost: 3, pack: 20 },
  { id: 'vanilla-extract', es: 'Extracto de vainilla', en: 'Vanilla Extract', icon: '◌', qty: 8, max: 24, cost: 7, pack: 8 },
  { id: 'sugar', es: 'Azúcar', en: 'Sugar', icon: '◉', qty: 10, max: 30, cost: 5, pack: 10 },
  { id: 'salt', es: 'Sal', en: 'Salt', icon: '◉', qty: 10, max: 30, cost: 4, pack: 10 },
  { id: 'pepper', es: 'Pimienta', en: 'Pepper', icon: '✧', qty: 10, max: 30, cost: 5, pack: 10 },
];
const CONFIG = { stageOrders: [10, 15, 25, 35, 50], stagesPerLevel: 5, basePoints: 100, maxSpeedBonus: 100, coinsPerOrder: 18, lowStock: 5, alertSeconds: 55 };
const DEFAULT: Save = { score: 0, highScore: 0, coins: 120, orders: 0, stage: 1, stageOrders: 0, level: 1, inventory: INITIAL_SUPPLIES, sound: true, music: true };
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
const supplyIcons: Record<string, typeof Wheat> = { rice: Wheat, plantain: Flower2, pork: Sparkles, fruit: Flower2, dairy: CupSoda, seasoning: Sparkles, turkey: Sparkles, seafood: Fish, vegetables: Flower2, beans: Wheat, vinegar: Wheat, mustard: Flower2, honey: Flower2 };
const SPRITE_FOODS = new Set(['arroz', 'mofongo', 'tostones', 'maduros', 'parcha', 'coco', 'pina', 'malta', 'flan', 'flancoco', 'tembleque', 'arrozdulce']);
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
  coco: `${ART}foods/agua-de-coco.png`,
  avena: `${ART}foods/avena.png`,
  mamey: `${ART}foods/batido-de-mamey.png`,
  papaya: `${ART}foods/batido-de-papaya.png`,
  platano: `${ART}foods/batido-de-platano.png`,
  trigo: `${ART}foods/batido-de-trigo.png`,
  cafeconleche: `${ART}foods/cafe-con-leche.png`,
  cafeexpreso: `${ART}foods/cafe-expreso.png`,
  chocolatecaliente: `${ART}foods/chocolate-caliente.png`,
  cocorico: `${ART}foods/coco-rico.png`,
  coquito: `${ART}foods/coquito.png`,
  acerola: `${ART}foods/jugo-de-acerola.png`,
  china: `${ART}foods/jugo-de-china.png`,
  guanabana: `${ART}foods/jugo-de-guanabana.png`,
  guayaba: `${ART}foods/jugo-de-guayaba.png`,
  parcha: `${ART}foods/jugo-de-parcha.png`,
  pina: `${ART}foods/jugo-de-pina.png`,
  malta: `${ART}foods/malta.png`,
  mango: `${ART}foods/jugo-de-mango.png`,
  tamarindo: `${ART}foods/jugo-de-tamarindo.png`,
  kolachampagne: `${ART}foods/kola-champagne.png`,
  limonadarosada: `${ART}foods/limonada-rosada.png`,
  pinacolada: `${ART}foods/pina-colada.png`,
  refresco: `${ART}foods/refresco.png`,
  flan: `${ART}foods/flan-de-leche.png`,
  flancoco: `${ART}foods/flan-de-coco.png`,
  arrozdulce: `${ART}foods/arroz-con-dulce.png`,
  arrozconleche: `${ART}foods/arroz-con-leche.png`,
  barriguitas: `${ART}foods/barriguitas-de-vieja.png`,
  besitos: `${ART}foods/besitos-de-coco.png`,
  brazogitano: `${ART}foods/brazo-gitano.png`,
  budinpan: `${ART}foods/budin-de-pan.png`,
  casquitosguayaba: `${ART}foods/casquitos-de-guayaba.png`,
  conservacoco: `${ART}foods/conserva-de-coco.png`,
  dulcecoco: `${ART}foods/dulce-de-coco.png`,
  dulceguayaba: `${ART}foods/dulce-de-guayaba.png`,
  dulcepapaya: `${ART}foods/dulce-de-papaya.png`,
  flancalabaza: `${ART}foods/flan-de-calabaza.png`,
  flanqueso: `${ART}foods/flan-de-queso.png`,
  lechecortada: `${ART}foods/leche-cortada.png`,
  majarete: `${ART}foods/majarete.png`,
  natilla: `${ART}foods/natilla.png`,
  pastelillosguayaba: `${ART}foods/pastelillos-de-guayaba.png`,
  polvorones: `${ART}foods/polvorones.png`,
  quesitosguayaba: `${ART}foods/quesitos-con-guayaba.png`,
  quesitos: `${ART}foods/quesitos.png`,
  tembleque: `${ART}foods/tembleque.png`,
  torrijas: `${ART}foods/torrijas.png`,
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
    const raw = localStorage.getItem('kiosco-boricua-save-v1');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Save> & { language?: string };
      delete parsed.language;
      const savedInventory = parsed.inventory ?? [];
      const savedById = new Map(savedInventory.map((item) => [item.id, item]));
      const knownIds = new Set(INITIAL_SUPPLIES.map((item) => item.id));
      const inventory = [
        ...INITIAL_SUPPLIES.map((item) => savedById.get(item.id) ?? { ...item }),
        ...savedInventory.filter((item) => !knownIds.has(item.id)),
      ];
      return { ...DEFAULT, ...parsed, stageOrders: parsed.stageOrders ?? 0, inventory };
    }
  } catch { /* use fresh local game */ }
  return DEFAULT;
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
function FoodIcon({ food, size = 'large' }: { food: Food; size?: 'large' | 'small' }) {
  const Icon = icons[food.icon];
  const image = FOOD_IMAGES[food.id];
  return <span className={`food-art ${food.icon} ${size} ${image ? 'food-image' : SPRITE_FOODS.has(food.id) ? `sprite-${food.id}` : ''}`} aria-hidden="true">
    {image ? <img src={image} alt="" draggable={false} /> : <Icon size={size === 'large' ? 31 : 19} strokeWidth={1.8} />}
  </span>;
}
function App() {
  const [session] = useState(loadSession);
  const [save, setSave] = useState<Save>(loadSave);
  const [screen, setScreen] = useState<'home' | 'game'>('home');
  const [portraitMode, setPortraitMode] = useState(() => window.matchMedia('(orientation: portrait)').matches);
  const [room, setRoom] = useState<'front' | 'back'>(session.room || 'front');
  const [order, setOrder] = useState<Slot[]>(session.order || newOrder(loadSave().level));
  const [placed, setPlaced] = useState<Record<number, boolean>>(session.placed || {});
  const [timeLeft, setTimeLeft] = useState(() => session.timeLeft ?? orderTimeForLevel(save.level, save.stage));
  const [paused, setPaused] = useState(false);
  const [modal, setModal] = useState<'settings' | 'instructions' | 'pause' | 'stage' | 'level' | null>(null);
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
    const audio = new Audio('/game-audio/order-success.mp3');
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
    const audio = new Audio('/game-audio/supply-purchase-success.mp3');
    audio.volume = 0.4;
    audio.preload = 'auto';
    supplyPurchaseSuccessAudio.current = audio;
    return () => {
      audio.pause();
      supplyPurchaseSuccessAudio.current = null;
    };
  }, []);

  const patchSave = useCallback((patch: Partial<Save>) => setSave((prev) => ({ ...prev, ...patch })), []);
  const playSupplyAlert = useCallback(() => {
    const audio = supplyAlertAudio.current;
    if (!save.sound || !audio) return;
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  }, [save.sound]);
  useEffect(() => { localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save)); }, [save]);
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
  const stageGoal = CONFIG.stageOrders[Math.min(save.stage - 1, CONFIG.stageOrders.length - 1)];
  const progress = save.stageOrders;
  const orderComplete = order.length > 0 && order.every((_, i) => placed[i]);
  const stockStatus = (s: Supply) => s.qty === 0 ? 'OUT' : s.qty <= 3 ? 'CRITICAL' : s.qty <= 7 ? 'LOW' : 'ENOUGH';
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
      [food.supply, ...(FOOD_EXTRA_SUPPLIES[food.id] || [])].forEach((supplyId) => {
        useBySupply.set(supplyId, (useBySupply.get(supplyId) || 0) + 1);
      });
    });
    PACKAGING_SUPPLIES.forEach((supplyId) => useBySupply.set(supplyId, (useBySupply.get(supplyId) || 0) + 1));
    const inventory = save.inventory.map((item) => ({ ...item, qty: Math.max(0, item.qty - (useBySupply.get(item.id) || 0)) }));
    const served = save.orders + 1;
    const nextProgress = save.stageOrders + 1;
    const doneStage = nextProgress >= stageGoal;
    const doneLevel = doneStage && save.stage >= CONFIG.stagesPerLevel;
    patchSave({ score: save.score + points, highScore: Math.max(save.highScore, save.score + points), coins: save.coins + CONFIG.coinsPerOrder, orders: served, stageOrders: doneStage ? 0 : nextProgress, stage: doneStage ? (doneLevel ? 1 : save.stage + 1) : save.stage, level: doneLevel ? save.level + 1 : save.level, inventory });
    setCelebrating(true);
    setToast(`+${points} pts  ·  +${CONFIG.coinsPerOrder} coins`);
    window.setTimeout(() => {
      setToast('');
      if (doneLevel) setModal('level');
      else if (doneStage) setModal('stage');
      else { setOrder(newOrder(save.level)); setPlaced({}); setTimeLeft(orderTimeForLevel(save.level, save.stage)); setCompletionAwarded(false); }
      setCelebrating(false);
    }, 1050);
  };
  useEffect(() => { if (orderComplete) finishOrder(); }, [orderComplete]);
  const startGame = () => {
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
  const openBack = () => { if (alert && lowStockCycleActive) setSupplyBonusPending(true); setRoom('back'); setAlert(false); setPurchase({}); setToast(''); };
  const totalPurchase = save.inventory.reduce((sum, s) => sum + (purchase[s.id] || 0) * s.cost, 0);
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
        data-testid="play-button"
        aria-label={t.play}
      ><span className="home-play-label"><Play size={20} fill="currentColor" /><span>{t.play}</span></span></button>
    </div>
  </main>;

  return <main className={`game-screen ${room === 'back' ? 'room-back' : 'room-front'}`} data-testid="game-screen">
    <div className="scene-sky" />
    <header className="game-hud">
      <button className="hud-back" onClick={() => setModal('pause')} data-testid="home-menu-button"><ChevronLeft size={18} /><span>SOUL<br />FOOD</span></button>
      <div className="room-heading"><span className="room-title" data-testid="room-title">{room === 'front' ? t.front : t.back}</span><span>{room === 'front' ? t.frontSub : t.backSub}</span></div>
      <div className="hud-metrics">
        {room === 'front' && <div className={`timer-chip ${timeLeft < 10 ? 'urgent' : ''}`} data-testid="order-timer"><span className="timer-clock">◷</span><strong>{formatOrderTime(timeLeft)}</strong></div>}
        <div className="metric-chip score-chip"><span>★</span><small>PTS</small><strong data-testid="score-value">{save.score.toLocaleString()}</strong></div>
        <div className="metric-chip coin-chip"><Coins size={18} /><small>{t.coins}</small><strong data-testid="coin-value">{save.coins}</strong></div>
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
      <div className="front-menu" data-testid="food-menu">
        <nav className="mobile-category-tabs" aria-label="Food categories" role="tablist">
          {categories.map((category) => <button key={category} type="button" role="tab" aria-selected={selectedCategory === category} className={`mobile-category-tab ${CATEGORY[category].color} ${selectedCategory === category ? 'active' : ''}`} onPointerUp={(event) => { if (event.pointerType !== 'mouse') setSelectedCategory(category); }} onClick={() => setSelectedCategory(category)} data-testid={`category-tab-${category}`}>{CATEGORY[category].en}</button>)}
        </nav>
         {categories.map((category) => <section key={category} className={`food-column ${CATEGORY[category].color} ${selectedCategory === category ? 'active-category' : ''}`} data-testid={`category-${category}`}>
           <h3><span>{CATEGORY[category].en}</span><i>{FOOD.filter((f) => f.category === category).length} {t.itemUnit}</i></h3>
          <div className="food-scroll">
            {FOOD.filter((f) => f.category === category).map((food) => {
              const requiredSupplies = [food.supply, ...(FOOD_EXTRA_SUPPLIES[food.id] || []), ...PACKAGING_SUPPLIES];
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
          {save.inventory.map((s) => {
            const status = stockStatus(s);
            const count = purchase[s.id] || 0;
             const SupplyIcon = supplyIcons[s.id] || ShoppingBasket;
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
    {toast && <div className="game-toast" data-testid="game-toast"><Sparkles size={19} />{toast}</div>}
    {modal && <GameModal modal={modal} save={save} t={t} onClose={resume} onPatch={patchSave} onSettings={openSettings} onGuide={() => setModal('instructions')} onRestart={restartStage} onHome={returnHome} onReset={() => { if (window.confirm(t.resetConfirm)) { localStorage.removeItem('kiosco-boricua-save-v1'); localStorage.removeItem('kiosco-boricua-session-v1'); setSave({ ...DEFAULT, inventory: INITIAL_SUPPLIES.map((s) => ({ ...s })) }); setModal(null); setScreen('home'); } }} onContinue={() => { setModal(null); setOrder(newOrder(save.level)); setPlaced({}); setTimeLeft(orderTimeForLevel(save.level, save.stage)); setCompletionAwarded(false); }} />}
    {portraitMode && <div className="rotate-overlay" data-testid="rotate-overlay" role="alertdialog" aria-modal="true" aria-live="assertive">
      <div className="rotate-notice">
        <span className="rotate-device-icon"><RotateCw size={30} /></span>
        <h2>{t.rotate}</h2>
        <p>{t.rotateSub}</p>
      </div>
    </div>}
  </main>;
}

function SettingsModal({ save, t, onPatch, onClose, onReset }: { save: Save; t: typeof TEXT.en; onPatch: (patch: Partial<Save>) => void; onClose: () => void; onReset: () => void }) {
  return <div className="modal-scrim" data-testid="settings-modal"><section className="game-modal settings-modal"><button className="modal-close" onClick={onClose} data-testid="close-settings"><X /></button><div className="modal-sticker"><Settings size={24} /></div><p className="modal-eyebrow">SOUL FOOD</p><h2>{t.settings}</h2>
    <button className="setting-row" onClick={() => onPatch({ sound: !save.sound })} data-testid="sound-toggle"><span>{save.sound ? <Volume2 /> : <VolumeX />}{t.sound}</span><b className={save.sound ? 'switch-on' : ''}>{save.sound ? 'ON' : 'OFF'}</b></button>
    <button className="setting-row" onClick={() => onPatch({ music: !save.music })} data-testid="music-toggle"><span>{save.music ? <Volume2 /> : <VolumeX />}{t.music}</span><b className={save.music ? 'switch-on' : ''}>{save.music ? 'ON' : 'OFF'}</b></button>
    <button className="reset-button" onClick={onReset} data-testid="reset-game">{t.reset}</button>
  </section></div>;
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

function GameModal({ modal, save, t, onClose, onPatch, onSettings, onGuide, onRestart, onHome, onReset, onContinue }: { modal: 'settings' | 'instructions' | 'pause' | 'stage' | 'level'; save: Save; t: typeof TEXT.en; onClose: () => void; onPatch: (patch: Partial<Save>) => void; onSettings: () => void; onGuide: () => void; onRestart: () => void; onHome: () => void; onReset: () => void; onContinue: () => void }) {
  if (modal === 'settings') return <SettingsModal save={save} t={t} onPatch={onPatch} onClose={onClose} onReset={onReset} />;
  if (modal === 'instructions') return <GameGuide onClose={onClose} />;
  const completed = modal === 'stage' || modal === 'level';
  return <div className="modal-scrim" data-testid={`${modal}-modal`}><section className={`game-modal ${completed ? 'celebration-modal' : ''} ${modal === 'level' ? 'level-celebration-modal' : ''} ${modal === 'pause' ? 'pause-modal' : ''}`}>
    {completed && <div className="confetti confetti-a">✦　✿　✦</div>}
    <button className="modal-close" onClick={onClose} aria-label="Close" data-testid="modal-close"><X /></button>
    {completed && <div className="modal-host"><img src={character} alt="Soul Food host" /></div>}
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
export default App;
