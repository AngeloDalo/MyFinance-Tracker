import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing Supabase environment variables')
  console.error('VITE_SUPABASE_URL:', supabaseUrl ? 'Set' : 'Missing')
  console.error('VITE_SUPABASE_ANON_KEY:', supabaseAnonKey ? 'Set' : 'Missing')
}

// Add preconnect hint for faster initial connection on mobile
if (supabaseUrl && typeof document !== 'undefined') {
  const link = document.createElement('link')
  link.rel = 'preconnect'
  link.href = supabaseUrl
  link.crossOrigin = 'anonymous'
  document.head.appendChild(link)

  // Also add dns-prefetch as fallback
  const dnsLink = document.createElement('link')
  dnsLink.rel = 'dns-prefetch'
  dnsLink.href = supabaseUrl
  document.head.appendChild(dnsLink)
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      storageKey: 'myfinance-auth',
    },
    global: {
      headers: {
        'x-client-info': 'myfinance-tracker',
      },
    },
  }
)
