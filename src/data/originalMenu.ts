import { MenuItem } from '../types/billing';

/**
 * Immutable original Hotel Aries Pushkar menu catalog preserved verbatim
 * from the uploaded HTML prototype (all 17 categories, all 150 items, exact prices).
 */
export const ORIGINAL_MENU_CATALOG: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  'Paneer Vegetables': {
    'Matar Paneer': 200,
    'Paneer Butter Masala': 200,
    'Palak Paneer': 200,
    'Kadai Paneer': 250,
    'Shahi Paneer': 250,
    'Paneer Korma': 290,
  },
  'Aloo Vegetables': {
    'Jeera Aloo': 130,
    'Aloo Matar': 140,
    'Dum Aloo': 180,
    'Aloo Chhola': 180,
    'Aloo Gobhi': 140,
    'Aloo Began': 200,
  },
  'Hot & Cold Drinks': {
    'Masala Tea': 30,
    'Mint Tea': 30,
    'Black Tea': 30,
    'Lemon Tea': 30,
    'Ginger Lemon Honey Tea': 40,
    'Hot Milk': 40,
    'Hot Chocolate': 60,
    'Cold Coffee': 80,
    'Milk Coffee': 40,
    'Black Coffee': 40,
    'Espresso Coffee': 100,
    'Cappuccino Coffee': 100,
    'Coffee Latte': 100,
    'Cock / Sprite / Soda / Fanta': 60,
    'Mineral Water': 30,
    'Lemon Water': 40,
    'Butter Milk': 40,
  },
  'Shake & Lassi': {
    'Plain Lassi': 80,
    'Mango / Banana Lassi': 150,
    'All Shake': 150,
  },
  'Breakfast': {
    'Continental Breakfast': 200,
    'Spanish Breakfast': 200,
    'Indian Breakfast': 250,
    'Special Breakfast': 250,
    'Poha': 80,
    'Aloo Paratha': 80,
    'Upma': 100,
    'Chhola Bhatura': 180,
    'Paneer Paratha': 200,
    'Cheese Paratha': 120,
    'Puri Bhaji': 160,
    'Bread Pakora': 90,
    'Veg. Cutlet': 150,
    'Cheese Cutlet': 200,
    'Samosa': 80,
    'Butter Tikiya': 70,
  },
  'Soup': {
    'Tomato Soup': 150,
    'Veg. Soup': 150,
    'Mushroom Soup': 180,
    'Creamy Veg. Soup': 180,
    'Hot & Sour Soup': 180,
    'Manchow Soup': 200,
    'Minestrone Soup': 200,
  },
  'Porridge & Pancake': {
    'Plain Porridge': 150,
    'Banana Porridge': 180,
    'Mixed Fruit Porridge': 200,
    'Chocolate Porridge': 200,
    'Plain Pancake': 120,
    'Lemon Pancake': 140,
    'Banana Honey Pancake': 180,
    'Chocolate Pancake': 200,
    'Nutella Pancake': 250,
    'Muesli with Fruit Curd & Honey': 250,
    'Cornflakes with Fruit Milk': 280,
    'Cornflakes with Fruit & Curd': 200,
  },
  'Snacks': {
    'Vegetable Pakoda': 150,
    'Onion & Mushroom Pakoda': 200,
    'Finger chips': 150,
    'French Fry': 150,
    'Paneer Pakoda': 180,
    'Spinach Pakora': 160,
    'Plain Mashed Potato': 150,
    'Peanut Masala': 140,
    'Honey Chilli Potato': 200,
    'Mix Namkin Chaat': 160,
  },
  'Pizza': {
    'Classic Cheese Pizza': 500,
    'Cheese & Garlic Pizza': 500,
    'Margherita Pizza - Cheese & Tomato': 500,
    'Onion Capsicum Pizza': 500,
    'Vegetable Pizza': 500,
    'Al Fanghi Pizza': 500,
  },
  'Chinese Food': {
    'Veg Chowmein': 150,
    'Veg Fried Rice': 140,
    'Mushroom Fried Rice': 180,
    'Chilli Paneer': 200,
    'Veg Manchurian': 200,
    'Maggi': 150,
  },
  'Pasta': {
    'Cheese Tomato Sauce Pasta': 200,
    'Vegetable Pasta': 200,
    'Pasta with Mushroom': 250,
    'White Veg. Pasta': 200,
    'White Pasta': 200,
    'Red Pasta': 200,
  },
  'Desserts': {
    'Rice Pudding': 160,
    'Chocolate Ball': 120,
    'Banana Filter': 120,
    'Gulab Jamun': 160,
    'Chocolate chapati': 80,
    'Nutella Naan': 150,
    'Fruit Custard': 150,
    'Malpua (2 pcs)': 160,
    'Chocolate Ice Cream': 120,
    'Vanilla Ice Cream': 120,
  },
  'Salad': {
    'Green Salad': 80,
    'Russian Salad': 180,
    'Israeli Salad': 180,
    'Greek Salad': 180,
  },
  'Curd & Papad': {
    'Plain Curd': 80,
    'Veg. Raita': 100,
    'Bundi Raita': 100,
    'Roasted Papad': 30,
    'Fried Papad': 50,
    'Masala Papad': 80,
    'Pineapple Raita': 140,
  },
  'Rice': {
    'Plain Rice': 90,
    'Jeera Rice': 100,
    'Veg. Pulao': 150,
    'Veg. Biryani': 180,
    'Curd Fried Rice': 140,
  },
  'Indian Bread': {
    'Plain Chapati': 15,
    'Puri': 15,
    'Butter Chapati': 20,
    'Missi Chapati': 80,
    'Plain Naan': 70,
    'Butter Naan': 80,
    'Garlic Naan': 80,
    'Stuff Naan': 100,
    'Cheese Naan': 120,
    'Plain Paratha': 50,
  },
  'Indian Food': {
    'Dal Fried': 130,
    'Dal Tadka': 150,
    'Dal Makhani': 250,
    'Dal Khichadi': 150,
    'Mix Veg. Curry': 150,
    'Gatta Curry': 180,
    'Sev Tomato': 180,
    'Chana Masala': 200,
    'Bhindi Masala': 200,
    'Stuff Tomato': 200,
    'Stuff Capsicum': 200,
    'Mushroom Matar': 250,
    'Kashmiri Veg.': 250,
    'Malai Kofta': 290,
    'Veg. Kofta': 250,
    'Shahi Kofta': 290,
    'Kaju Curry': 300,
    'Navratan Korma': 250,
    'Bhaji': 160,
  },
};

export const ORIGINAL_CATEGORIES: readonly string[] = Object.keys(ORIGINAL_MENU_CATALOG);

export function makeOriginalItemId(category: string, name: string): string {
  return `orig::${category}::${name}`;
}

export function buildDefaultMenuItems(): MenuItem[] {
  const items: MenuItem[] = [];
  for (const category of ORIGINAL_CATEGORIES) {
    const entries = ORIGINAL_MENU_CATALOG[category];
    for (const [name, price] of Object.entries(entries)) {
      items.push({
        id: makeOriginalItemId(category, name),
        category,
        name,
        price,
        isOriginal: true,
        originalName: name,
        originalPrice: price,
      });
    }
  }
  return items;
}
