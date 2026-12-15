// English / Bengali texts used across the customer pages.
export const DICT = {
  en: { home: 'Home', menu: 'Menu', about: 'About Us', gallery: 'Gallery', reviews: 'Reviews', contact: 'Contact', account: 'Profile', bill: 'Bill', cart: 'Cart',
    welcome: 'Welcome to', blurb: 'Experience the perfect blend of taste, tradition and togetherness at our café.', viewMenu: 'View Menu',
    f1: 'Delicious Food', f2: 'Top Rated', f3: 'Fast Service', f4: 'Happy Customers', ourMenu: 'Our Delicious Menu', all: 'All Items',
    coffee: 'Coffee', tea: 'Tea', snacks: 'Snacks', meals: 'Meals', desserts: 'Desserts', beverages: 'Beverages', search: 'Search dishes, drinks and more...',
    add: 'Add', viewCart: 'View Cart', total: 'Total', yourCart: 'Your Cart', subtotal: 'Subtotal', gst: 'GST (5%)', grand: 'Grand Total',
    proceed: 'Continue to payment', cont: 'Continue Shopping', checkout: 'Checkout', payMethod: 'Payment Method', items: 'items', qty: 'qty',
    payNow: 'Pay now', placeOrder: 'Send to kitchen', addToCart: 'Add to Cart', size: 'Choose size', addons: 'Add-ons', instr: 'Special instructions',
    orderOK: 'Order sent to the kitchen!', thanks: 'Thank you for choosing CharKone RestoCafe', prep: 'Your delicious food is being prepared with love.',
    track: 'Order Tracking', orderDet: 'Order Details', payInfo: 'Payment', backMenu: 'Back to Menu', emptyCart: 'Your cart is empty', table: 'Table',
    cartWaiting: 'Your Cart is Waiting', cartWaitingSub: 'Discover something delicious from our menu.', exploreMenu: 'Explore Menu' },
  bn: { home: 'হোম', menu: 'মেনু', about: 'আমাদের কথা', gallery: 'গ্যালারি', reviews: 'রিভিউ', contact: 'যোগাযোগ', account: 'প্রোফাইল', bill: 'বিল', cart: 'কার্ট',
    welcome: 'স্বাগতম', blurb: 'স্বাদ, ঐতিহ্য আর একসাথে থাকার আনন্দ। সব মিলিয়ে আপনার জন্য আমাদের ক্যাফে।', viewMenu: 'মেনু দেখুন',
    f1: 'সুস্বাদু খাবার', f2: 'সেরা রেটিং', f3: 'দ্রুত পরিষেবা', f4: 'খুশি গ্রাহক', ourMenu: 'আমাদের সুস্বাদু মেনু', all: 'সব আইটেম',
    coffee: 'কফি', tea: 'চা', snacks: 'স্ন্যাক্স', meals: 'মিল', desserts: 'ডেজার্ট', beverages: 'পানীয়', search: 'খাবার খুঁজুন…',
    add: 'যোগ করুন', viewCart: 'কার্ট দেখুন', total: 'মোট', yourCart: 'আপনার কার্ট', subtotal: 'সাবটোটাল', gst: 'জিএসটি (৫%)', grand: 'সর্বমোট',
    proceed: 'পেমেন্টে যান', cont: 'আরও অর্ডার করুন', checkout: 'চেকআউট', payMethod: 'পেমেন্টের মাধ্যম', items: 'আইটেম', qty: 'পরিমাণ',
    payNow: 'এখনই পে করুন', placeOrder: 'রান্নাঘরে পাঠান', addToCart: 'কার্টে যোগ করুন', size: 'সাইজ বেছে নিন', addons: 'অ্যাড-অন', instr: 'বিশেষ নির্দেশ',
    orderOK: 'অর্ডার সফল হয়েছে!', thanks: 'RestoCafe বেছে নেওয়ার জন্য ধন্যবাদ', prep: 'আপনার খাবার ভালোবেসে তৈরি হচ্ছে।',
    track: 'অর্ডার ট্র্যাকিং', orderDet: 'অর্ডারের বিবরণ', payInfo: 'পেমেন্ট', backMenu: 'মেনুতে ফিরুন', emptyCart: 'আপনার কার্ট খালি', table: 'টেবিল',
    cartWaiting: 'আপনার কার্ট অপেক্ষা করছে', cartWaitingSub: 'আমাদের মেনু থেকে সুস্বাদু কিছু খুঁজুন।', exploreMenu: 'মেনু দেখুন' },
} as const

export type TextKey = keyof typeof DICT.en
