import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, ChevronDown, MessageSquareHeart, Star } from 'lucide-react'
import Button, { buttonClass } from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import Reveal from '@/components/ui/Reveal'
import Skeleton from '@/components/ui/Skeleton'
import Stars from '@/components/ui/Stars'
import { CLOUD, useCloudStatus } from '@/services/supabase/client'
import { useStore } from '@/context/StoreProvider'
import { Gallery } from '@/pages/customer/About'
import { cn } from '@/utils/cn'
import { dateTimeOf } from '@/utils/format'
import type { Review } from '@/types/domain'

const moments = [
  { src: '/images/crowd.jpg', alt: 'Friends dining at RestoCafe', cap: 'Good company' },
  { src: '/images/coffee.jpg', alt: 'Two takeaway coffee cups', cap: 'Coffee time' },
  { src: '/images/icedcoffee.jpg', alt: 'Iced coffee and black tea', cap: 'Cool drinks' },
  { src: '/images/fries.jpg', alt: 'Fries', cap: 'Snack time' },
  { src: '/images/mojito.jpg', alt: 'Blue mojitos', cap: 'Mojito' },
  { src: '/images/pizza.jpg', alt: 'Pizza', cap: 'Pizza night' },
  { src: '/images/tea.jpg', alt: 'Chai', cap: 'Chai time' },
  { src: '/images/dining.jpg', alt: 'Dining hall', cap: 'Lunch crowd' },
  { src: '/images/polao.jpg', alt: 'Polao', cap: 'Polao' },
  { src: '/images/platter.jpg', alt: 'Pizza and wings', cap: 'Pizza & wings' },
]

const PAGE_SIZE = 6

/**
 * Fictional samples for layout preview ONLY. They fill unused first-page slots when fewer
 * than 6 real reviews exist, are labelled "Sample" on every card, and are never saved,
 * never counted in the average/count, and never presented as real customer feedback.
 */
const DEMO_REVIEWS: StoredReview[] = [
  { name: 'Ananya Das', stars: 5, at: 0, text: 'The food was absolutely delicious! Everything was fresh, perfectly prepared, and beautifully presented. The service was friendly and the overall experience was wonderful. Definitely coming back again!' },
  { name: 'Rahul Sen', stars: 5, at: 0, text: 'I had a really great experience here. The atmosphere was lovely, the food tasted amazing, and the staff were very welcoming. A perfect place to enjoy quality food with friends and family.' },
  { name: 'Priya Roy', stars: 4, at: 0, text: 'Really enjoyed the food! The taste was excellent, portions were satisfying, and everything arrived nicely presented. The overall experience was great. Highly recommended!' },
  { name: 'Sayan Ghosh', stars: 5, at: 0, text: 'Such a lovely place to spend time! The ambience feels warm and comfortable, and the food was equally impressive. Everything made our visit special. Looking forward to visiting again.' },
  { name: 'Sneha Dutta', stars: 5, at: 0, text: "One of the best dining experiences I've had recently. The flavours were wonderful, the presentation was beautiful, and the service was smooth. Every dish was enjoyable!" },
  { name: 'Arijit Mukherjee', stars: 4, at: 0, text: 'Had a wonderful time here. The menu has some really interesting options, the food was tasty, and the atmosphere was relaxing. A great place for a casual meal!' },
]
const RATING_WORDS = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'] as const
type SortKey = 'recent' | 'highest' | 'lowest'
/** Reviews as stored always carry their timestamp (server id = time in ms; local mode sets it too). */
type StoredReview = Omit<Review, 'at'> & { at: number }

/** Privacy-safe display name: first name plus the initial of any family name ("Ananya D."). Never a phone number. */
export function displayName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'Guest'
  if (parts.length === 1) return parts[0]
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`
}

function ReviewCard({ r, i, sample = false }: { r: StoredReview; i: number; sample?: boolean }) {
  const reduced = useReducedMotion()
  const shown = displayName(r.name)
  return (
    <Reveal as="article" delay={(i % 2) * 0.06} className="group flex w-full flex-col rounded-[18px] border border-saffron-200 bg-white p-[18px] shadow-soft transition duration-300 hover:-translate-y-1 hover:border-gold hover:shadow-lift motion-reduce:hover:translate-y-0 sm:p-5">
      <header className="flex shrink-0 items-start gap-3">
        <motion.span
          initial={reduced ? false : { opacity: 0, scale: 0.7 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-ink-900 font-display text-base font-bold text-saffron-400 sm:h-[42px] sm:w-[42px]"
          aria-hidden
        >
          {(r.name.trim()[0] ?? '?').toUpperCase()}
        </motion.span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold text-ink-900 sm:text-base">{shown}</p>
          <Stars value={r.stars} size="h-[14px] w-[14px]" />
        </div>
        {sample ? (
          <span className="shrink-0 rounded-full bg-saffron-100 px-2 py-0.5 pt-0.5 text-[10px] font-bold uppercase tracking-wide text-saffron-600">Sample</span>
        ) : (
          <time className="shrink-0 pt-0.5 text-[11px] font-semibold text-chai-500" dateTime={new Date(r.at).toISOString()}>{dateTimeOf(new Date(r.at).toISOString())}</time>
        )}
      </header>
      <p className="mt-3 whitespace-pre-wrap text-[13px] leading-relaxed text-ink-700 sm:text-sm">{r.text}</p>
    </Reveal>
  )
}

export default function Reviews() {
  const { reviews, addReview, toast, user, accounts, myAccount } = useStore()
  const list = (reviews as StoredReview[]).filter((r) => !r.hidden)
  const { mode } = useCloudStatus()
  const reduced = useReducedMotion()
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [stars, setStars] = useState(0)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const lock = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)

  const [filter, setFilter] = useState(0) // 0 = all, otherwise 1..5 stars
  const [sort, setSort] = useState<SortKey>('recent')
  const [shownCount, setShownCount] = useState(PAGE_SIZE)

  // Reviews arrive from the cloud sync; show skeletons briefly instead of flashing an empty state.
  const [settling, setSettling] = useState(CLOUD)
  useEffect(() => {
    if (!CLOUD || reviews.length > 0) { setSettling(false); return }
    const t = setTimeout(() => setSettling(false), 1200)
    return () => clearTimeout(t)
  }, [reviews.length])

  // Page title/meta, restored on the way out.
  useEffect(() => {
    const prevTitle = document.title
    document.title = 'Reviews & Ratings · CharKone RestoCafe'
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    const prevDesc = meta?.content
    if (meta) meta.content = 'Read real guest reviews of CharKone RestoCafe near Barasat — food, service and garden dining — and share your own experience.'
    return () => {
      document.title = prevTitle
      if (meta && prevDesc !== undefined) meta.content = prevDesc
    }
  }, [])

  // Prefill the display name only from the signed-in profile — never from a phone number.
  const profileName = (user && accounts[user]?.name) || (myAccount && myAccount.name !== 'Guest' ? myAccount.name : '')
  useEffect(() => {
    if (profileName) setName((prev) => prev || profileName)
  }, [profileName])

  const stats = useMemo(() => {
    const total = list.length
    const avg = total ? list.reduce((a, r) => a + r.stars, 0) / total : 0
    return { total, avg }
  }, [list])

  const visible = useMemo(() => {
    const filtered = filter === 0 ? [...list] : list.filter((r) => r.stars === filter)
    filtered.sort((a, b) =>
      sort === 'recent' ? b.at - a.at
      : sort === 'highest' ? b.stars - a.stars || b.at - a.at
      : a.stars - b.stars || b.at - a.at,
    )
    return filtered
  }, [list, filter, sort])
  const shown = visible.slice(0, shownCount)
  // Sample reviews only fill unused first-page slots in the default view — never counted, never saved.
  const demoFill = !settling && filter === 0 && sort === 'recent' ? DEMO_REVIEWS.slice(0, Math.max(0, PAGE_SIZE - shown.length)) : []
  const gridItems = [...shown.map((r) => ({ r, sample: false })), ...demoFill.map((r) => ({ r, sample: true }))]

  const scrollToForm = (e: { preventDefault: () => void }) => {
    e.preventDefault()
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    formRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
    formRef.current?.querySelector<HTMLTextAreaElement>('textarea')?.focus({ preventScroll: true })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (lock.current || busy) return
    const er: Record<string, string> = {}
    if (stars < 1 || stars > 5) er.stars = 'Please choose a star rating'
    if (!name.trim()) er.name = 'Please add your name'
    if (!text.trim()) er.text = 'Please write a few words about your experience'
    setErrs(er)
    setFormError(null)
    if (Object.keys(er).length) return
    lock.current = true
    setBusy(true)
    const r = await addReview({ name: name.trim(), stars, text: text.trim() })
    lock.current = false
    setBusy(false)
    if (!r.ok) {
      setFormError(r.error || 'Your review could not be saved. Please try again.')
      return
    }
    // Reset only after the database accepted the review.
    setText('')
    setStars(0)
    setName(profileName)
    setDone(true)
    setShownCount(PAGE_SIZE)
    toast('Thank you for your review')
  }

  const pickFilter = (v: number) => { setFilter(v); setShownCount(PAGE_SIZE) }

  return (
    <div className="mx-auto w-full max-w-[1100px] pt-8 pb-8 md:pt-4 md:pb-4">
      {/* Review section header — every number computed from the synced review records */}
      <motion.header initial={reduced ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: 'easeOut' }} className="text-center">
        <h1 className="font-display text-[32px] font-bold leading-tight text-ink-900 md:text-4xl">Customer Reviews</h1>
        <p className="mt-2 text-sm text-chai-500 sm:text-base">Read what our customers say about us.</p>
      </motion.header>

      {/* Side by side on desktop: Share form (left 38%) + Customer Reviews (right 62%); stacked below lg */}
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[38fr_62fr]">
      {/* Left column: Share your experience */}
      <motion.form
        id="write-review"
        ref={formRef}
        onSubmit={submit}
        noValidate
        initial={reduced ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12, duration: 0.5, ease: 'easeOut' }}
        className="min-h-[220px] scroll-mt-24 rounded-[20px] border border-saffron-200 bg-cream-50 p-6 shadow-soft sm:p-7 lg:sticky lg:top-24"
        aria-label="Share your experience"
      >
        <h2 className="font-display text-[22px] font-bold text-ink-900 sm:text-2xl">Share Your Experience</h2>
        <p className="mt-1 text-sm text-chai-500 sm:text-[15px]">Tell us how we made your visit special.</p>

        <AnimatePresence initial={false}>
          {done && (
            <motion.p
              key="done"
              role="status"
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              className="mt-4 flex items-center gap-2 rounded-2xl border border-leaf-600/30 bg-leaf-50 p-3 text-sm font-semibold text-leaf-700"
            >
              <motion.span
                initial={reduced ? false : { scale: 0.4 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 16 }}
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-leaf-600 text-white"
                aria-hidden
              >
                <Check className="h-4 w-4" strokeWidth={3} />
              </motion.span>
              Thank you! Your review is now shown with the others.
            </motion.p>
          )}
        </AnimatePresence>

        <div className="mt-5 space-y-4">
          <div>
            <span className="mb-1 flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold" id="rating-label">Your rating</span>
              {stars > 0 && <span className="text-sm font-bold text-saffron-600">{stars} – {RATING_WORDS[stars]}</span>}
            </span>
            <motion.div whileTap={reduced ? undefined : { scale: 0.97 }} className="flex">
              <Stars value={stars} onChange={(v) => { setStars(v); setErrs((e) => ({ ...e, stars: '' })); setDone(false) }} size="h-8 w-8" />
            </motion.div>
            {errs.stars && <p role="alert" className="mt-1 text-xs font-semibold text-chili-600">{errs.stars}</p>}
          </div>
          <Field
            className="w-full"
            label="Your name"
            value={name}
            onChange={(e) => { setName(e.target.value); setDone(false) }}
            maxLength={60}
            error={errs.name}
            autoComplete="name"
            placeholder="How should we show your name?"
            hint="Shown as your first name and initial — never your phone number."
          />
        </div>

        <Field
          className="mt-4 [&>textarea]:h-[100px] [&>textarea]:resize-none"
          as="textarea"
          rows={4}
          label="Your Review"
          value={text}
          onChange={(e) => { setText(e.target.value); setDone(false) }}
          maxLength={600}
          error={errs.text}
          placeholder="Tell us about your experience at RestoCafe..."
          hint={`${text.length} / 600 characters`}
        />
        {formError && (
          <p role="alert" className="mt-3 rounded-2xl border border-chili-600/40 bg-chili-50 p-3 text-sm font-semibold text-chili-600">{formError}</p>
        )}
        <div className="mt-5 space-y-3">
          <Button type="submit" variant="navy" className="min-h-[46px] w-full" loading={busy}>
            Submit Review
          </Button>
          <p className="text-center text-xs text-chai-500">Reviews appear here right away. Please share only your own experience.</p>
        </div>
      </motion.form>

      {/* Right column: Customer Reviews — cream card containing summary, filters and review cards */}
      <section aria-label="Customer reviews" className="rounded-[20px] border border-saffron-200 bg-cream-50 p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-2xl font-bold text-ink-900 sm:text-[28px]">Customer Reviews</h2>
          <Field
            as="select"
            label="Sort by"
            value={sort}
            onChange={(e) => { setSort(e.target.value as SortKey); setShownCount(PAGE_SIZE) }}
            className="w-full sm:w-48 [&>label]:sr-only"
          >
            <option value="recent">Most Recent</option>
            <option value="highest">Highest Rated</option>
            <option value="lowest">Lowest Rated</option>
          </Field>
        </div>

        {stats.total > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-saffron-200 bg-white px-4 py-3">
            <span className="font-display text-[32px] font-bold leading-none text-ink-900">{stats.avg.toFixed(1)}</span>
            <Stars value={Math.round(stats.avg)} size="h-[18px] w-[18px]" />
            <span aria-hidden className="text-saffron-500">•</span>
            <span className="text-sm font-semibold text-chai-500">{stats.total} {stats.total === 1 ? 'review' : 'reviews'}</span>
          </div>
        ) : (
          <p className="mt-4 flex items-center gap-2 rounded-2xl border border-saffron-200 bg-white px-4 py-3 text-sm font-semibold text-chai-500">
            <MessageSquareHeart className="h-5 w-5 shrink-0 text-saffron-500" aria-hidden />
            No ratings yet — be the first to share your experience.
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter reviews by star rating">
          {[0, 5, 4, 3, 2, 1].map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={filter === v}
              onClick={() => pickFilter(v)}
              className={cn(
                'inline-flex min-h-11 items-center gap-1 rounded-full border-2 px-3.5 text-sm font-bold transition',
                filter === v ? 'border-gold bg-ink-900 text-saffron-300' : 'border-saffron-200 bg-white/70 text-ink-800 hover:border-saffron-400 hover:bg-saffron-100',
              )}
            >
              {v === 0 ? 'All Reviews' : (<>{v}<Star className="h-4 w-4 fill-current" aria-hidden /></>)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[13px] text-chai-500" aria-live="polite">
          {settling ? 'Loading reviews…' : `${visible.length} ${visible.length === 1 ? 'review' : 'reviews'}${filter !== 0 ? ` with ${filter} star${filter === 1 ? '' : 's'}` : ''}`}
        </p>

        <div className="mt-5">
          {settling ? (
            <div className="grid items-start gap-[18px] sm:grid-cols-2 sm:gap-5" aria-busy="true" aria-label="Loading reviews">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex min-h-[190px] flex-col rounded-[18px] border border-saffron-200 bg-white p-[18px] sm:p-5">
                  <div className="flex items-center gap-3"><Skeleton className="h-[42px] w-[42px] !rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div></div>
                  <Skeleton className="mt-4 h-4 w-full" /><Skeleton className="mt-2 h-4 w-5/6" /><Skeleton className="mt-2 h-4 w-2/3" />
                </div>
              ))}
            </div>
          ) : gridItems.length === 0 && list.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-saffron-400 bg-white p-8 text-center shadow-soft sm:p-10">
              <MessageSquareHeart className="mx-auto h-14 w-14 text-saffron-500" aria-hidden />
              <h3 className="mt-3 font-display text-2xl font-bold md:text-3xl">Be the first to share your RestoCafe experience.</h3>
              <p className="mx-auto mt-2 max-w-md text-chai-500">
                {CLOUD && mode === 'error'
                  ? 'We could not reach the café’s server just now, so reviews may not have loaded. Please check your connection and refresh.'
                  : 'No guest has reviewed us yet. Your words help the next guest choose — and help us serve you better.'}
              </p>
              <a href="#write-review" onClick={scrollToForm} className={cn(buttonClass('primary'), 'mt-5')}>
                Write a Review
              </a>
            </div>
          ) : gridItems.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-saffron-400 bg-white p-8 text-center shadow-soft">
              <Star className="mx-auto h-10 w-10 fill-saffron-200 text-saffron-300" aria-hidden />
              <h3 className="mt-3 font-display text-2xl font-bold">No {filter}-star reviews yet</h3>
              <p className="mt-1 text-chai-500">Try another filter, or be the first to leave one.</p>
              <button type="button" onClick={() => pickFilter(0)} className={cn(buttonClass('outline'), 'mt-4')}>Show All Reviews</button>
            </div>
          ) : (
            <>
              {demoFill.length > 0 && (
                <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-chai-500">
                  <Star className="h-3.5 w-3.5 shrink-0 fill-saffron-400 text-saffron-400" aria-hidden />
                  Sample reviews are fictional previews — not real customer feedback.
                </p>
              )}
              <div className="grid items-start gap-[18px] sm:grid-cols-2 sm:gap-5">
                {gridItems.map(({ r, sample }, i) => <ReviewCard key={sample ? `demo-${r.name}` : `${r.at}-${i}`} r={r} i={i} sample={sample} />)}
              </div>
              {shownCount < visible.length ? (
                <div className="mt-8 text-center">
                  <motion.button
                    type="button"
                    whileTap={reduced ? undefined : { scale: 0.97 }}
                    onClick={() => setShownCount((n) => n + PAGE_SIZE)}
                    className="inline-flex h-[46px] min-w-[190px] items-center justify-center gap-2 rounded-full bg-gold px-7 text-sm font-bold uppercase tracking-wide text-navy shadow-soft transition duration-300 hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy active:scale-[0.98] motion-reduce:hover:translate-y-0"
                  >
                    View More Reviews <ChevronDown className="h-4 w-4" aria-hidden />
                  </motion.button>
                </div>
              ) : visible.length > PAGE_SIZE && (
                <p className="mt-8 text-center text-sm font-semibold text-chai-500">You've seen all reviews</p>
              )}
            </>
          )}
        </div>
      </section>
      </div>

      <h2 className="mb-4 mt-14 font-display text-3xl font-bold">Moments at RestoCafe</h2>
      <Gallery items={moments} />
    </div>
  )
}
