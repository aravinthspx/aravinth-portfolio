import { motion } from 'motion/react'
import type { Project } from '../content/projects'
import { spring } from '../lib/motion'

/** Segmented control that switches a project preview between the 3D UI view and its architecture. */
export function ViewToggle({ view, onChange, name, label }: { view: 'ui' | 'arch'; onChange: (v: 'ui' | 'arch') => void; name: string; label: string }) {
  return (
    <div role="group" aria-label={`${label} preview: interface or architecture`} className="glass relative inline-flex rounded-full p-1 font-mono text-[10px] uppercase tracking-wider">
      {(['ui', 'arch'] as const).map((v) => {
        const on = v === view
        return (
          <button
            key={v}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(v)}
            className={`relative min-h-8 rounded-full px-3 py-1.5 shadow-none transition-colors hover:shadow-none cursor-pointer ${on ? 'text-ink' : 'text-cream-2 hover:text-cream'}`}
          >
            {on && <motion.span layoutId={`view-${name}`} className="absolute inset-0 rounded-full bg-accent" transition={spring} aria-hidden="true" />}
            <span className="relative">{v === 'ui' ? 'UI' : 'Architecture'}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Architecture view: the user flow, then each layer of the system stacked with connectors. */
export function ArchitectureView({ project }: { project: Project }) {
  const green = project.accent === 'green'
  const layers = project.architecture ?? []
  return (
    <div className="relative flex aspect-[4/3] w-full flex-col overflow-y-auto rounded-[1.5rem] bg-[radial-gradient(120%_90%_at_50%_0%,#fafafa_0%,#ededed_72%)] p-4 sm:p-5">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(0,0,0,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.015)_1px,transparent_1px)] bg-[size:24px_24px]" aria-hidden="true" />
      <div className="relative rounded-xl border border-line bg-ink/80 px-3 py-2 font-mono text-[11px] leading-relaxed text-cream-2">
        <span className={green ? 'text-leaf' : 'text-accent'}>Flow:</span> {project.journey.join(' → ')}
      </div>
      <ol className="relative mt-3 flex flex-1 flex-col justify-center gap-1.5">
        {layers.map((l, i) => (
          <motion.li key={l.layer} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 * i }}>
            <div className="rounded-xl border border-line bg-ink-2/85 px-3 py-2">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className={`font-display text-sm font-bold ${green ? 'text-leaf' : 'text-accent'}`}>{l.layer}</span>
                <span className="font-mono text-[10px] text-muted">{l.detail}</span>
              </p>
              <p className="mt-0.5 truncate text-[11px] text-cream-2">{l.items.join(' · ')}</p>
            </div>
            {i < layers.length - 1 && <span className={`mx-auto block h-2 w-px ${green ? 'bg-leaf/50' : 'bg-accent/50'}`} aria-hidden="true" />}
          </motion.li>
        ))}
      </ol>
    </div>
  )
}
