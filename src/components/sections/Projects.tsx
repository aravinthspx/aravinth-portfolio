import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react'
import { projects, type Project } from '../../content/projects'
import { Heading } from '../Heading'
import { ProjectCard } from '../ProjectCard'
import { ArrowIcon } from '../ui'
import { ReposStrip } from './Repos'
import { spring, useMotionPref } from '../../lib/motion'

type Filter = 'All' | Project['filters'][number]
type Shot = NonNullable<Project['screens'][number]['image']> & { title: string; caption: string }

const EASE = [0.22, 1, 0.36, 1] as const

/** Real screenshots of a project, in order (mockup-only screens are left out). */
const shotsOf = (p: Project): Shot[] => p.screens.flatMap((s) => (s.image ? [{ ...s.image, title: s.title, caption: s.caption }] : []))

export function ProjectsSection() {
  const { reduced } = useMotionPref()
  const [filter, setFilter] = useState<Filter>('All')
  const filters = useMemo<Filter[]>(() => ['All', ...Array.from(new Set(projects.flatMap((p) => p.filters)))], [])
  const shown = projects.filter((p) => filter === 'All' || p.filters.includes(filter))

  // which project is on stage, and which way we moved (1 = down the list, -1 = up) for the transition
  const [[selected, pdir], setSel] = useState<[string, number]>([projects[0].slug, 1])
  const rank = (slug: string) => projects.findIndex((p) => p.slug === slug)
  const setSelected = (slug: string) => setSel(([cur, d]) => (slug === cur ? [cur, d] : [slug, rank(slug) > rank(cur) ? 1 : -1]))
  const active = shown.find((p) => p.slug === selected) ?? shown[0]

  const onListKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
    if (!step || !active) return
    e.preventDefault()
    const i = shown.findIndex((p) => p.slug === active.slug)
    const next = shown[(i + step + shown.length) % shown.length]
    setSelected(next.slug)
    document.getElementById(`tab-${next.slug}`)?.focus()
  }

  return (
    <section id="projects" aria-labelledby="projects-title" className="relative overflow-x-clip py-24 md:py-32">
      <div className="container-x">
        <Heading pill="Projects showcase" title="Projects" id="projects-title">
          Team prototypes where I explored how data, interfaces and backend services come together.
        </Heading>

        <div role="group" aria-label="Filter projects" className="mb-10 flex flex-wrap justify-center gap-2">
          {filters.map((f) => {
            const count = f === 'All' ? projects.length : projects.filter((p) => p.filters.includes(f)).length
            const on = f === filter
            return (
              <motion.button
                key={f}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(f)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.95 }}
                transition={spring}
                className={`relative rounded-full border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${on ? 'border-accent/60 text-ink' : 'border-line text-cream-2 hover:border-cream-2/40 hover:text-cream'}`}
              >
                {on && <motion.span layoutId="project-filter" className="absolute inset-0 rounded-full bg-accent" transition={spring} aria-hidden="true" />}
                <span className="relative">
                  {f} <span className={on ? 'text-ink/70' : 'text-muted'}>· {count}</span>
                </span>
              </motion.button>
            )
          })}
        </div>

        <div className="grid gap-5 lg:grid-cols-12 lg:gap-8">
          {/* project picker: a column of big rows on desktop, three tabs on phones */}
          <div className="lg:col-span-4">
            <p className="mb-3 hidden font-mono text-[11px] uppercase tracking-wider text-muted lg:block">Pick a project</p>
            <div
              role="tablist"
              aria-label="Projects"
              aria-orientation="vertical"
              onKeyDown={onListKey}
              className="grid grid-cols-3 gap-2 lg:grid-cols-1 lg:gap-3"
            >
              <AnimatePresence initial={false} mode="popLayout">
                {shown.map((p) => {
                  const on = p.slug === active?.slug
                  const n = projects.indexOf(p) + 1
                  return (
                    <motion.button
                      key={p.slug}
                      layout={!reduced}
                      type="button"
                      role="tab"
                      id={`tab-${p.slug}`}
                      aria-selected={on}
                      aria-controls="project-stage"
                      tabIndex={on ? 0 : -1}
                      onClick={() => setSelected(p.slug)}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -12 }}
                      whileHover={reduced || on ? undefined : { x: 6 }}
                      whileTap={{ scale: 0.97 }}
                      transition={spring}
                      className={`group relative cursor-pointer overflow-hidden rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream lg:p-5 ${
                        on ? 'border-accent text-ink' : 'border-line text-cream hover:border-cream-2/40'
                      }`}
                    >
                      {on && <motion.span layoutId="project-pick" className="absolute inset-0 bg-accent" transition={reduced ? { duration: 0 } : spring} aria-hidden="true" />}
                      <span className="relative flex items-center gap-3 lg:gap-4">
                        <span
                          className={`hidden font-display text-4xl font-bold leading-none tracking-tight lg:block ${on ? 'text-ink/40' : 'text-cream/15 group-hover:text-cream/30'}`}
                          aria-hidden="true"
                        >
                          0{n}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block font-mono text-[10px] uppercase tracking-wider lg:hidden ${on ? 'text-ink/60' : 'text-muted'}`}>0{n}</span>
                          <span className="block font-display text-sm font-bold leading-tight tracking-tight sm:text-base lg:text-xl">{p.name}</span>
                          <span className={`mt-0.5 hidden text-sm leading-snug lg:line-clamp-2 ${on ? 'text-ink/70' : 'text-muted'}`}>{p.type}</span>
                        </span>
                        <motion.span
                          aria-hidden="true"
                          className="hidden lg:block"
                          animate={{ x: on ? 0 : -6, opacity: on ? 1 : 0 }}
                          transition={reduced ? { duration: 0 } : spring}
                        >
                          <ArrowIcon />
                        </motion.span>
                      </span>
                    </motion.button>
                  )
                })}
              </AnimatePresence>
            </div>
            <p className="mt-4 hidden text-sm text-muted lg:block">
              Use <kbd className="rounded border border-line px-1.5 font-mono text-xs">↑</kbd> <kbd className="rounded border border-line px-1.5 font-mono text-xs">↓</kbd> to switch
              projects, and <kbd className="rounded border border-line px-1.5 font-mono text-xs">←</kbd>{' '}
              <kbd className="rounded border border-line px-1.5 font-mono text-xs">→</kbd> on the screen to browse.
            </p>
          </div>

          {/* the stage: a browser window that shows the selected project's real screens */}
          <div id="project-stage" role="tabpanel" aria-labelledby={active ? `tab-${active.slug}` : undefined} className="min-w-0 lg:col-span-8">
            <AnimatePresence mode="wait" custom={pdir} initial={false}>
              {active && <Stage key={active.slug} project={active} reduced={reduced} enterDir={pdir} />}
            </AnimatePresence>
          </div>
        </div>

        {/* full details for the selected project */}
        <div id="project-feature" className="mt-16 scroll-mt-24">
          <AnimatePresence mode="wait" initial={false}>
            {active && (
              <motion.div
                key={active.slug}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -16 }}
                transition={{ duration: reduced ? 0.15 : 0.35, ease: EASE }}
              >
                <ProjectCard project={active} index={projects.indexOf(active)} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <p className="mt-8 text-center text-sm text-muted" aria-live="polite">
          Showing {shown.length} of {projects.length} projects{filter !== 'All' ? ` · ${filter}` : ''}. More projects will be added here as they’re completed.
        </p>
        <ReposStrip />
      </div>
    </section>
  )
}

function Stage({ project: p, reduced, enterDir }: { project: Project; reduced: boolean; enterDir: number }) {
  const shots = shotsOf(p)
  const [[i, dir], setPage] = useState<[number, number]>([0, 0])
  const shot = shots[i]
  const [peek, setPeek] = useState<number | null>(null)
  const go = (step: number) => shots.length > 1 && setPage(([n]) => [(n + step + shots.length) % shots.length, step])
  const jump = (n: number) => n !== i && setPage([n, n > i ? 1 : -1])

  // the window leans gently toward the pointer
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const rotateX = useSpring(rx, { stiffness: 150, damping: 20 })
  const rotateY = useSpring(ry, { stiffness: 150, damping: 20 })
  const lean = (e: PointerEvent<HTMLDivElement>) => {
    if (reduced || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    rx.set(((e.clientY - r.top) / r.height - 0.5) * -5)
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 6)
  }
  const rest = () => {
    rx.set(0)
    ry.set(0)
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(1)
    else if (e.key === 'ArrowLeft') go(-1)
    else return
    e.preventDefault()
  }

  return (
    <motion.div
      // project change: the old window swings away in 3D and the new one swings in from the other side
      custom={enterDir}
      variants={{
        enter: (d: number) => (reduced ? { opacity: 0 } : { opacity: 0, x: d * 90, rotateY: d * -18, scale: 0.92, filter: 'blur(10px)' }),
        center: { opacity: 1, x: 0, rotateY: 0, scale: 1, filter: 'blur(0px)', transition: { duration: reduced ? 0.15 : 0.65, ease: EASE } },
        leave: (d: number) =>
          reduced
            ? { opacity: 0, transition: { duration: 0.1 } }
            : { opacity: 0, x: d * -90, rotateY: d * 18, scale: 0.92, filter: 'blur(10px)', transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } },
      }}
      initial="enter"
      animate="center"
      exit="leave"
      style={{ transformPerspective: 1400 }}
    >
      <motion.div
        onPointerMove={lean}
        onPointerLeave={rest}
        style={{ rotateX, rotateY, transformPerspective: 1200 }}
        className="overflow-hidden rounded-2xl border border-line bg-ink-2 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.45)]"
      >
        {/* window bar */}
        <div className="relative flex items-center gap-3 border-b border-line px-4 py-2.5">
          {/* a loading line sweeps across as the new project opens */}
          {!reduced && (
            <motion.span
              aria-hidden="true"
              className="absolute inset-x-0 -bottom-px h-[2px] origin-left bg-cream"
              initial={{ scaleX: 0, opacity: 1 }}
              animate={{ scaleX: 1, opacity: 0 }}
              transition={{ scaleX: { duration: 0.8, ease: EASE, delay: 0.15 }, opacity: { duration: 0.3, delay: 0.9 } }}
            />
          )}
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-cream/25" />
            <span className="size-2.5 rounded-full bg-cream/15" />
            <span className="size-2.5 rounded-full bg-cream/10" />
          </span>
          <span className="min-w-0 flex-1 truncate rounded-full bg-ink px-3 py-1 text-center font-mono text-[11px] text-muted">
            <motion.span
              className="inline-block"
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.4, ease: EASE }}
            >
              {p.name} <span className="text-cream-2/50">/</span> <span className="text-cream-2">{shot?.title ?? 'Preview'}</span>
            </motion.span>
          </span>
          {shots.length > 0 && (
            <span className="font-mono text-[11px] tabular-nums text-muted" aria-hidden="true">
              {i + 1}/{shots.length}
            </span>
          )}
        </div>

        {/* screen */}
        <div
          tabIndex={0}
          role="group"
          aria-roledescription="carousel"
          aria-label={`${p.name} screenshots`}
          onKeyDown={onKey}
          className="group/screen relative aspect-[16/10] overflow-hidden bg-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cream"
        >
          {/* soft blurred copy of the screen fills the letterbox around it */}
          {shot && (
            <img
              src={shot.small}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-25 blur-2xl transition-opacity duration-500"
            />
          )}
          {shot ? (
            <motion.div
              // the first screen wipes up into view each time a project opens
              className="absolute inset-0"
              initial={reduced ? false : { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.08 }}
              animate={{ clipPath: 'inset(0% 0% 0% 0%)', scale: 1 }}
              transition={{ delay: 0.22, duration: 0.75, ease: EASE }}
            >
            <AnimatePresence initial={false} custom={dir} mode="popLayout">
              <motion.img
                key={shot.src}
                src={shot.src}
                srcSet={`${shot.small} 800w, ${shot.src} ${shot.width}w`}
                sizes="(min-width: 1024px) 60vw, 100vw"
                alt={shot.alt}
                width={shot.width}
                height={shot.height}
                draggable={false}
                custom={dir}
                variants={{
                  enter: (d: number) => (reduced ? { opacity: 0 } : { opacity: 0, x: d * 60, scale: 0.98 }),
                  center: { opacity: 1, x: 0, scale: 1 },
                  leave: (d: number) => (reduced ? { opacity: 0 } : { opacity: 0, x: d * -60, scale: 0.98 }),
                }}
                initial="enter"
                animate="center"
                exit="leave"
                transition={{ duration: reduced ? 0.15 : 0.4, ease: EASE }}
                drag={shots.length > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.35}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60 || info.velocity.x < -400) go(1)
                  else if (info.offset.x > 60 || info.velocity.x > 400) go(-1)
                }}
                className="absolute inset-0 size-full cursor-grab touch-pan-y object-contain active:cursor-grabbing"
              />
            </AnimatePresence>
            </motion.div>
          ) : (
            <div className="grid size-full place-items-center text-sm text-muted">Screens coming soon</div>
          )}

          {shots.length > 1 && (
            <>
              <StageArrow side="left" onClick={() => go(-1)} label="Previous screen" />
              <StageArrow side="right" onClick={() => go(1)} label="Next screen" />
            </>
          )}
        </div>

        {/* caption */}
        {shot && (
          <div className="border-t border-line px-4 py-3" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={shot.src}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: reduced ? 0 : 0.2 }}
                className="text-sm text-cream-2"
              >
                <span className="font-semibold text-cream">{shot.title}.</span> {shot.caption}
              </motion.p>
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      {/* screen tour: a segmented progress line, then every screen as a labelled chip */}
      {shots.length > 1 && (
        <div className="mt-4">
          <div className="flex gap-1" aria-hidden="true">
            {shots.map((s, n) => (
              <span key={s.src} className="h-1 flex-1 overflow-hidden rounded-full bg-line">
                <motion.span
                  className="block h-full origin-left rounded-full bg-cream"
                  initial={false}
                  animate={{ scaleX: n <= i ? 1 : 0, opacity: n === i ? 1 : 0.45 }}
                  transition={{ duration: reduced ? 0 : 0.35, ease: EASE, delay: reduced ? 0 : Math.abs(n - i) * 0.03 }}
                />
              </span>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Choose a screen">
            {shots.map((s, n) => {
              const on = n === i
              return (
                <motion.span
                  key={s.src}
                  className="relative"
                  onMouseEnter={() => setPeek(n)}
                  onMouseLeave={() => setPeek(null)}
                  initial={reduced ? false : { opacity: 0, y: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: 0.35 + n * 0.04, type: 'spring', stiffness: 380, damping: 24 }}
                >
                <motion.button
                  type="button"
                  onClick={() => jump(n)}
                  aria-current={on}
                  whileHover={reduced ? undefined : { y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  transition={spring}
                  className={`relative inline-flex cursor-pointer items-center gap-2 rounded-full border py-1.5 pr-3.5 pl-1.5 text-xs font-medium transition-colors ${
                    on ? 'border-accent text-ink' : 'border-line text-cream-2 hover:text-cream max-sm:pr-1.5'
                  }`}
                >
                  {on && <motion.span layoutId={reduced ? undefined : 'screen-chip'} className="absolute inset-0 rounded-full bg-accent" transition={spring} aria-hidden="true" />}
                  <span
                    className={`relative grid size-5 place-items-center rounded-full font-mono text-[10px] tabular-nums ${on ? 'bg-ink/20 text-ink' : 'bg-cream/10 text-muted'}`}
                    aria-hidden="true"
                  >
                    {n + 1}
                  </span>
                  <span className={`relative ${on ? '' : 'max-sm:sr-only'}`}>{s.title}</span>

                </motion.button>
                  {/* hover peek of the screen, for mouse users */}
                  <AnimatePresence>
                    {peek === n && !on && (
                      <motion.span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-44 overflow-hidden rounded-lg border border-line bg-ink shadow-xl [@media(hover:hover)]:block"
                        initial={{ opacity: 0, y: 6, x: '-50%', scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, x: '-50%', scale: 1 }}
                        exit={{ opacity: 0, y: 4, x: '-50%', scale: 0.97 }}
                        transition={{ duration: reduced ? 0 : 0.18 }}
                      >
                        <img src={s.small} alt="" className="aspect-video w-full object-cover object-top" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.span>
              )
            })}
          </div>
        </div>
      )}

      {/* quick actions */}
      <motion.div
        className="mt-4 flex flex-wrap items-center gap-3"
        initial={reduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, duration: 0.4, ease: EASE }}
      >
        <motion.span className="inline-flex" whileHover={{ x: 4 }} whileTap={{ scale: 0.96 }} transition={spring}>
          <Link to={`/work/${p.slug}`} className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-ink hover:bg-accent-2">
            Read the case study <span className="sr-only">: {p.name}</span>
            <ArrowIcon />
          </Link>
        </motion.span>
        <button
          type="button"
          onClick={() => document.getElementById('project-feature')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-medium text-cream-2 hover:text-cream"
        >
          Features, stack & links ↓
        </button>
      </motion.div>
    </motion.div>
  )
}

function StageArrow({ side, onClick, label }: { side: 'left' | 'right'; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`absolute top-1/2 ${side === 'left' ? 'left-3' : 'right-3'} grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-line bg-ink/85 text-cream shadow-lg backdrop-blur transition hover:scale-110 sm:opacity-0 sm:group-hover/screen:opacity-100 sm:focus-visible:opacity-100`}
    >
      <span aria-hidden="true" className="text-lg leading-none">
        {side === 'left' ? '←' : '→'}
      </span>
    </button>
  )
}
