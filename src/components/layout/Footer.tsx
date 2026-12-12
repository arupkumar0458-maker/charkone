import { Link } from 'react-router'
import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import { SITE } from '@/constants/site'
import { useT } from '@/hooks/useT'
import type { TextKey } from '@/constants/i18n'
import { Logo } from '@/components/layout/Header'

export default function Footer() {
  const t = useT()
  const h = 'mb-2 text-sm font-bold text-saffron-400'
  const a = 'block py-1 text-sm text-white/85 hover:text-saffron-300'
  return (
    <footer className="mt-8 bg-ink-900 pb-20 text-white md:pb-0">
      <div className="alpona" aria-hidden />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo light />
          <p className="mt-3 max-w-xs text-sm text-white/75">Good food, good mood and beautiful memories under the string lights.</p>
        </div>
        <nav aria-label="Footer">
          <h2 className={h}>Quick links</h2>
          {([['/', 'home'], ['/menu', 'menu'], ['/about', 'about'], ['/reviews', 'reviews'], ['/contact', 'contact'], ['/account', 'account']] as [string, TextKey][]).map(([to, k]) => <Link key={to} className={a} to={to}>{t(k)}</Link>)}
        </nav>
        <div>
          <h2 className={h}>Contact</h2>
          <p className="flex items-center gap-2 py-1 text-sm text-white/85"><Phone className="h-4 w-4 text-saffron-400" aria-hidden />{SITE.phone}</p>
          <p className="flex items-center gap-2 py-1 text-sm text-white/85"><Mail className="h-4 w-4 text-saffron-400" aria-hidden />{SITE.email}</p>
          <p className="flex items-center gap-2 py-1 text-sm text-white/85"><MapPin className="h-4 w-4 text-saffron-400" aria-hidden />{SITE.city}</p>
        </div>
        <div>
          <h2 className={h}>Opening hours</h2>
          <p className="flex items-center gap-2 py-1 text-sm text-white/85"><Clock className="h-4 w-4 text-saffron-400" aria-hidden />{SITE.hours}</p>
          <h2 className={h + ' mt-4'}>Team</h2>
          <Link className={a} to="/staff">Staff login</Link>
          <Link className={a} to="/admin">Admin login</Link>
        </div>
      </div>
      <p className="border-t border-white/10 py-3 text-center font-script text-sm text-saffron-200">Good Food • Good Mood • Beautiful Memories</p>
    </footer>
  )
}
