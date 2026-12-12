/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  readonly VITE_STAFF_EMAIL?: string
  readonly VITE_ADMIN_EMAIL?: string
  readonly VITE_KITCHEN_EMAIL?: string
  readonly VITE_WAITER_EMAIL?: string
  readonly VITE_UPI_ID?: string
  readonly VITE_STAFF_PIN?: string
  readonly VITE_ADMIN_PASS?: string
  readonly VITE_SHOW_DEMO_HINTS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
