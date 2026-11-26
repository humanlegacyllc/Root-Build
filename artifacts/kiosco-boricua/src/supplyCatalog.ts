export type SupplySection = 'proteins' | 'produce' | 'sauces' | 'baking' | 'drinks' | 'cooking';

export type SupplyCatalogItem = {
  id: string;
  en: string;
  section: SupplySection;
};

const SUPPLY_NAMES: Record<SupplySection, readonly string[]> = {
  proteins: [
    'Whole Chicken', 'Chicken Wings', 'Chicken Breasts', 'Turkey Wings', 'Turkey Legs',
    'Turkey Chops', 'Pork Chops', 'Pork Spare Ribs', 'Pig Feet', 'Chitterlings',
    'Smoked Ham Hocks', 'Smoked Ham', 'Bacon', 'Salt Pork', 'Beef Ribs', 'Beef Oxtails',
    'Beef Chuck Roast', 'Ground Beef', 'Beef Liver', 'Beef Cube Steak', 'Catfish Fillets',
    'Whiting Fish', 'Croaker Fish', 'Tilapia Fillets', 'Canned Salmon', 'Raw Shrimp',
    'Smoked Sausage',
  ],
  produce: [
    'Fresh Collard Greens', 'Mustard Greens', 'Turnip Greens', 'Green Cabbage',
    'Fresh Green Beans', 'Fresh Okra', 'Fresh Corn', 'Yellow Squash', 'White Potatoes',
    'Sweet Potatoes / Yams', 'White Onions', 'Red Onions', 'Green Bell Peppers',
    'Red Bell Peppers', 'Celery', 'Fresh Garlic', 'Green Tomatoes', 'Black-Eyed Peas',
    'Lima Beans', 'Pinto Beans', 'Red Kidney Beans', 'Long-Grain White Rice',
    'Yellow Cornmeal', 'Stone-Ground Grits', 'Elbow Macaroni', 'Cheddar Cheese',
    'American Cheese', 'Butter', 'Sour Cream', 'Vegetable Broth', 'Biscuit Flour / Baking Mix',
    'Cornbread Mix', 'Bread Crumbs',
  ],
  sauces: [
    'Beef Broth', 'Chicken Stock', 'Vegetable Stock', 'Brown Gravy Mix', 'White Gravy Mix',
    'All-Purpose Flour', 'Worcestershire Sauce', 'Tomato Ketchup', 'Yellow Mustard',
    'Dijon Mustard', 'Hot Sauce', 'Apple Cider Vinegar', 'White Vinegar', 'BBQ Sauce Base',
    'Tomato Paste', 'Honey', 'Molasses', 'Mayonnaise', 'Pickle Relish', 'Pickled Peppers',
    'Cayenne Pepper', 'Paprika', 'Garlic Powder', 'Onion Powder', 'Black Pepper',
    'Cajun Seasoning', 'Creole Seasoning', 'Lemon Juice',
  ],
  baking: [
    'All-Purpose Flour', 'Granulated Sugar', 'Brown Sugar', 'Powdered Sugar', 'Eggs',
    'Butter', 'Vegetable Shortening', 'Whole Milk', 'Evaporated Milk',
    'Sweetened Condensed Milk', 'Heavy Whipping Cream', 'Cream Cheese', 'Buttermilk',
    'Vanilla Extract', 'Baking Powder', 'Baking Soda', 'Ground Cinnamon', 'Ground Nutmeg',
    'Cocoa Powder', 'Chocolate Chips', 'Fresh Peaches', 'Canned Peaches', 'Fresh Apples',
    'Fresh Bananas', 'Blackberries', 'Strawberries', 'Sweet Potatoes', 'Pecans',
    'Vanilla Wafers', 'Graham Crackers', 'Shredded Coconut', 'Canned Pineapple',
    'Fresh Lemons', 'Pie Crusts', 'Red Food Coloring', 'Corn Syrup',
  ],
  drinks: [
    'Black Tea Bags', 'Sweet Tea Concentrate', 'Fresh Lemons', 'Lemonade Concentrate',
    'Granulated Sugar', 'Strawberry Syrup', 'Peach Syrup', 'Watermelon Syrup',
    'Fruit Punch Concentrate', 'Cherry Drink Mix', 'Grape Drink Mix', 'Hibiscus Tea',
    'Orange Soda', 'Grape Soda', 'Strawberry Soda', 'Root Beer', 'Cream Soda', 'Ginger Ale',
    'Cola', 'Ground Coffee', 'Coffee Creamer', 'Bottled Water', 'Filtered Water', 'Ice',
  ],
  cooking: [
    'Vegetable Cooking Oil', 'Peanut Frying Oil', 'Canola Oil', 'Bacon Drippings',
    'All-Purpose Flour', 'Cornstarch', 'Kosher Salt', 'Black Pepper', 'Garlic Powder',
    'Onion Powder', 'Seasoned Salt', 'Smoked Paprika', 'Cayenne Pepper', 'Dried Thyme',
    'Dried Oregano', 'Bay Leaves', 'Poultry Seasoning', 'Bouillon Cubes', 'Butter', 'Eggs',
  ],
};

export function supplyId(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const catalogById = new Map<string, SupplyCatalogItem>();
for (const [section, names] of Object.entries(SUPPLY_NAMES) as [SupplySection, readonly string[]][]) {
  for (const en of names) {
    const id = supplyId(en);
    if (!catalogById.has(id)) catalogById.set(id, { id, en, section });
  }
}

export const SUPPLY_CATALOG = [...catalogById.values()];

export function suppliesForSection(section: SupplySection): SupplyCatalogItem[] {
  return SUPPLY_NAMES[section]
    .map((en) => catalogById.get(supplyId(en))!)
    .filter((item, index, all) => all.findIndex((other) => other.id === item.id) === index);
}
