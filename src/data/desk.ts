import { DemoDesk } from './demo.ts'
import type { Desk } from './types.ts'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = import.meta.env
export const desk: Desk = url && key ? new (await import('./supabase.ts')).SupabaseDesk(url, key) : new DemoDesk()
