// With the cloud backend on, the staff PIN and admin password are checked by the database, never by this code.
const cloudOn = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

export const SITE = {
  name: 'RestoCafe',
  fullName: 'CharKone RestoCafe',
  tagline: 'Good Food • Good Mood',
  phone: '+91 89027 27154',
  email: 'info@restocafe.in',
  city: 'Near Barasat, West Bengal, India',
  hours: 'Mon – Sun · 11:00 AM – 11:00 PM',
  openHour: 11,
  closeHour: 23,
  gstRate: 0.05,
  tables: 20,
  // Demo UPI ID. Replace with your real UPI ID (or change it in Admin → Settings).
  upiId: import.meta.env.VITE_UPI_ID || 'charkone@upi',
  upiName: 'CharKone RestoCafe',
  // Local mode only (no Supabase). In cloud mode the database checks the PIN / password, never this code.
  staffPin: cloudOn ? '' : import.meta.env.VITE_STAFF_PIN || '1234',
  adminPass: cloudOn ? '' : import.meta.env.VITE_ADMIN_PASS || 'admin123',
  // Shows the demo PIN / password on the login screens. Set VITE_SHOW_DEMO_HINTS=false before going live.
  showDemoHints: !cloudOn && import.meta.env.VITE_SHOW_DEMO_HINTS !== 'false',
} as const
