// Menu extracted from the printed CharKone RestoCafe menu card (4 photos).
// Prices are in rupees. veg:true shows a green dot, veg:false a red dot.
// img: real photo in /public/images. Items without a photo use an emoji tile.
import type { AddonOption, Category, MenuItem, SizeOption } from '@/types/domain'

export const CATEGORIES: Category[] = ['beverages', 'hot', 'shakes', 'momos', 'fried', 'vegstarters', 'starters', 'rice', 'vegcurry', 'nvcurry', 'roti', 'salad', 'dessert']

export const CAT_LABELS: Record<Category, [en: string, bn: string]> = {
  beverages: ['Cold Beverages', 'ঠান্ডা পানীয়'],
  hot: ['Hot Beverages', 'গরম পানীয়'],
  shakes: ['Shakes', 'শেক'],
  momos: ['Momos', 'মোমো'],
  fried: ['Fried', 'ভাজাভুজি'],
  vegstarters: ['Veg Appetizers', 'ভেজ স্টার্টার'],
  starters: ['Non-Veg Appetizers', 'নন-ভেজ স্টার্টার'],
  rice: ['Indian Rice', 'ভাত ও পোলাও'],
  vegcurry: ['Curry (Veg)', 'কারি (ভেজ)'],
  nvcurry: ['Curry (Non-Veg)', 'কারি (নন-ভেজ)'],
  roti: ['Roti & Naan', 'রুটি ও নান'],
  salad: ['Salad', 'সালাদ'],
  dessert: ['Dessert', 'ডেজার্ট'],
}

export const CAT: Record<Category, { emoji: string; veg: boolean; desc: string; addons?: AddonOption[] }> = {
  beverages: { emoji: '🍹', veg: true, desc: 'Cool, fresh and made to order.' },
  hot: { emoji: '☕', veg: true, desc: 'Served piping hot.' },
  shakes: { emoji: '🥤', veg: true, desc: 'Thick, chilled shake. Add extra ice cream for ₹30.', addons: [['Extra Ice Cream', 30]] },
  momos: { emoji: '🥟', veg: false, desc: 'Steamed or fried dumplings with spicy dip.' },
  fried: { emoji: '🍟', veg: false, desc: 'Hot, crisp and golden.' },
  vegstarters: { emoji: '🧆', veg: true, desc: 'Vegetarian appetizer, served dry.' },
  starters: { emoji: '🍗', veg: false, desc: 'Chicken appetizer, full of flavour.' },
  rice: { emoji: '🍚', veg: true, desc: 'Fragrant Indian rice.' },
  vegcurry: { emoji: '🍛', veg: true, desc: 'Rich vegetarian curry. Pair it with naan or rice.' },
  nvcurry: { emoji: '🍖', veg: false, desc: 'Slow-cooked curry. Pair it with naan or rice.' },
  roti: { emoji: '🫓', veg: true, desc: 'Fresh from the tandoor.' },
  salad: { emoji: '🥗', veg: true, desc: 'Fresh side salad.' },
  dessert: { emoji: '🍨', veg: true, desc: 'Something sweet to finish.' },
}

// Drop real dish photos into src/assets/dishes/ named after the item id (for example beverages-lemonade.jpg).
// They are picked up automatically. See src/assets/dishes/README.txt for the full list of ids.
const DROPPED = import.meta.glob<string>('../assets/dishes/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' })
const PHOTO = Object.fromEntries(Object.entries(DROPPED).map(([p, url]) => [(p.split('/').pop() ?? '').replace(/\.[^.]+$/, ''), url]))

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

interface RowOptions { veg?: boolean; img?: string; emoji?: string; sizes?: SizeOption[]; sizeLabel?: string; popular?: boolean; isNew?: boolean; desc?: string; hint?: string }
type Row = [name: string, price: number, options?: RowOptions]

// row = [name, price, options?]. options: veg, img, emoji, sizes, sizeLabel, popular, isNew, desc, hint
const section = (cat: Category, rows: Row[]): MenuItem[] => rows.map(([name, price, o = {}]) => ({
  id: `${cat}-${slug(name)}`,
  name,
  cat,
  price,
  img: o.img || PHOTO[`${cat}-${slug(name)}`],
  emoji: o.emoji || CAT[cat].emoji,
  desc: o.desc || CAT[cat].desc,
  veg: o.veg ?? CAT[cat].veg,
  sizes: o.sizes,
  sizeLabel: o.sizeLabel,
  addons: CAT[cat].addons || [],
  hint: o.hint ?? 'Less spicy, no onion…',
  popular: o.popular,
  isNew: o.isNew,
}))

export const MENU: MenuItem[] = [
  ...section('beverages', [
    ['Mineral Water', 10, { sizes: [{ n: 'Regular ₹10', d: 0 }, { n: 'Large ₹20', d: 10 }], emoji: '💧', hint: 'Chilled…' }],
    ['Soft Drinks', 40, { emoji: '🥤' }],
    ['Masala Cold Drinks', 50, { emoji: '🥤' }],
    ['Flavoured Lemonade', 100, { sizes: ['Mango', 'Litchi', 'Pineapple', 'Strawberry', 'Blueberry'].map((n) => ({ n, d: 0 })), sizeLabel: 'Choose flavour', emoji: '🍋', hint: 'Less sweet…' }],
    ['Lemonade', 80, { emoji: '🍋' }],
    ['Soda Sikanji', 90, { emoji: '🧃' }],
    ['Blue Lagoon', 100, { img: '/images/mojito.jpg', popular: true }],
    ['Virgin Mojito', 100, { emoji: '🍃' }],
    ['Mango Mojito', 100, { emoji: '🥭' }],
    ['Pineapple Mojito', 100, { emoji: '🍍' }],
    ['Kala Khatta', 100],
    ['Spicy Mango', 100, { emoji: '🥭' }],
    ['Green Apple Mojito', 100, { emoji: '🍏' }],
    ['Sex on the Beach', 120],
  ]),
  ...section('hot', [
    ['Milk Tea', 15, { img: '/images/tea.jpg', hint: 'Less sugar…' }],
    ['Black Tea', 25, { emoji: '🍵' }],
    ['Milk Coffee', 30, { img: '/images/coffee.jpg', hint: 'Less sugar…' }],
    ['Black Coffee', 35],
    ['Lemon Tea', 25, { emoji: '🍋' }],
    ['Darjeeling Tea', 30, { emoji: '🍵' }],
    ['Green Tea', 35, { emoji: '🍵' }],
    ['Earl Gray Tea', 40, { emoji: '🍵' }],
    ['Oolong Tea', 50, { emoji: '🍵' }],
  ]),
  ...section('shakes', [
    ['Cold Coffee', 150, { img: '/images/icedcoffee.jpg', popular: true }],
    ['Oreo Shake', 160],
    ['KitKat Shake', 160],
    ['Mango Shake', 170, { emoji: '🥭' }],
    ['Chocolate Shake', 160, { emoji: '🍫' }],
    ['Strawberry Shake', 170, { emoji: '🍓' }],
    ['Red Velvet Shake', 170],
    ['Blue Berry Shake', 170, { emoji: '🫐' }],
    ['Bubblegum Shake', 170],
    ['CK Special Shake', 190, { isNew: true }],
  ]),
  ...section('momos', [
    ['Chicken Fried Momo', 120, { popular: true }],
    ['Chicken Pan Fried Momo', 160],
    ['Chilli Garlic Momo', 180],
    ['Schezwan Momo', 170],
    ['Momo 65', 180],
  ]),
  ...section('fried', [
    ['Salted French Fries', 90, { img: '/images/fries.jpg', veg: true, popular: true }],
    ['Peri Peri French Fries', 100, { img: '/images/fries.jpg', veg: true }],
    ['Cheesy French Fries', 120, { img: '/images/fries.jpg', veg: true }],
    ['Chicken Nuggets', 100],
    ['Fish Fry (1p)', 100, { emoji: '🐟' }],
    ['Paneer Pakora (5p)', 120, { veg: true, emoji: '🧀' }],
    ['Chicken Pakora (5p)', 120],
    ['Fish Finger (4p)', 140, { emoji: '🐟' }],
    ['Crispy Fried Chicken (5p)', 190, { emoji: '🍗' }],
    ['Chicken Cutlet', 100],
  ]),
  ...section('vegstarters', [
    ['Chilli Paneer Dry', 160, { emoji: '🧀' }],
    ['Schezwan Paneer Dry', 170, { emoji: '🧀' }],
    ['Crispy Chilli Babycorn', 180, { emoji: '🌽' }],
    ['Manchurian Paneer Dry', 180, { emoji: '🧀' }],
    ['Crispy Corn Chatpata', 180, { emoji: '🌽' }],
    ['Chilli Mushroom Dry', 200, { emoji: '🍄' }],
  ]),
  ...section('starters', [
    ['Chilli Chicken Dry', 160],
    ['Chicken Manchurian Dry', 170],
    ['Schezwan Chicken Dry', 170],
    ['Crispy Chicken', 180],
    ['Drums of Heaven', 170],
    ['Hot Garlic Chicken Dry', 190],
    ['Garlic Chicken Dry', 190],
    ['Chicken 65', 200, { popular: true }],
    ['Butter Garlic Chicken Dry', 200],
    ['Chicken Satay', 180, { sizes: [{ n: 'Toss ₹180', d: 0 }, { n: 'Dry ₹200', d: 20 }], sizeLabel: 'Choose style' }],
    ['Honey Garlic Chicken', 190],
  ]),
  ...section('rice', [
    ['Steam Rice', 100],
    ['Jeera Rice', 120],
    ['Veg Polao', 200],
    ['Basanti Polao', 230, { img: '/images/polao.jpg' }],
    ['Kashmiri Polao', 260],
    ['Peas Polao', 200],
    ['Chingri Polao', 270, { veg: false, emoji: '🍤' }],
  ]),
  ...section('vegcurry', [
    ['Veg Mix', 230],
    ['Matar Paneer', 240],
    ['Kadhai Paneer', 250],
    ['Paneer Butter Masala', 270, { popular: true }],
    ['Mushroom Masala', 250],
  ]),
  ...section('nvcurry', [
    ['Chicken Bharta', 280],
    ['Chicken Kasha', 230],
    ['Chicken Do Pyaza', 260],
    ['Kadhai Chicken', 260],
    ['Chicken Butter Masala', 310, { popular: true }],
    ['Chicken Tikka Masala', 310],
    ['Mutton Kasha (4p)', 340],
    ['Mutton Dopyaza (4p)', 350],
    ['Matka Chicken (4p)', 340],
    ['Chicken Lababdar (4p)', 340],
    ['Chicken Handi (6p)', 390],
    ['Tandoori Chicken Masala', 290],
    ['Matka Mutton', 400],
  ]),
  ...section('roti', [
    ['Tandoori Roti', 40],
    ['Butter Tandoori Roti', 50],
    ['Plain Naan', 60],
    ['Butter Naan', 70],
    ['Garlic Naan', 80],
    ['Masala Kulcha', 100],
    ['Cheese Naan', 100],
    ['Onion Kulcha', 80],
  ]),
  ...section('salad', [
    ['Chicken Salad', 160, { veg: false }],
    ['Onion Salad', 60],
    ['Green Salad', 80],
  ]),
  ...section('dessert', [
    ['Hot Brownie with Ice Cream', 220, { emoji: '🍫', isNew: true }],
    ['Oreo KitKat Fantasy', 200],
    ['Vanilla Ice Cream', 100],
    ['Kulfi (2p)', 150, { emoji: '🍡' }],
  ]),
]

export const MENU_CARD_PHOTOS = ['/images/menucard-1.jpg', '/images/menucard-2.jpg', '/images/menucard-3.jpg']

export const STEPS = ['Order Placed', 'Order Confirmed', 'Preparing Your Food', 'Food Ready', 'Served at Your Table']
export const STEPS_BN = ['অর্ডার হয়েছে', 'অর্ডার নিশ্চিত', 'খাবার তৈরি হচ্ছে', 'খাবার তৈরি', 'টেবিলে পরিবেশিত']
