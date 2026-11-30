import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  KEY_SIZE,
  VIEW,
  keyByChar,
  keys,
  neighbours,
  pctH,
  pctW,
  pctX,
  pctY,
  sprouts,
  type Key,
  type Sprout,
} from '../data/keyboard'

const keyById = new Map(keys.map((k) => [k.id, k]))

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A moss-covered keyboard. Highlighted keys are real links to page sections;
 * every other key is decorative but still presses (and rustles the moss
 * around it) when clicked or typed on.
 */
export function GardenKeyboard() {
  const [pressed, setPressed] = useState<ReadonlySet<string>>(new Set())
  const stageRef = useRef<HTMLDivElement>(null)

  /** Briefly sway the moss around a key. Uses the DOM directly so a keypress never re-renders hundreds of cushions. */
  function rustle(stage: Element | null, key: Key) {
    if (!stage || reducedMotion()) return
    const sways = stage.querySelectorAll('.sprout__sway')
    for (const i of neighbours.get(key.id) ?? []) {
      const dir = sprouts[i].x < key.x + key.w / 2 ? -1 : 1
      sways[i]?.animate(
        [
          { rotate: '0deg' },
          { rotate: `${dir * 9}deg` },
          { rotate: `${dir * -4}deg` },
          { rotate: `${dir * 1.5}deg` },
          { rotate: '0deg' },
        ],
        { duration: 700, easing: 'ease-out' },
      )
    }
  }

  function press(stage: Element | null, key: Key) {
    setPressed((prev) => new Set(prev).add(key.id))
    rustle(stage, key)
  }

  function release(key: Key) {
    setPressed((prev) => {
      const next = new Set(prev)
      next.delete(key.id)
      return next
    })
  }

  // One delegated handler for all keys.
  const keyFrom = (target: EventTarget) =>
    target instanceof Element ? keyById.get(target.closest<HTMLElement>('[data-key]')?.dataset.key ?? '') : undefined

  // Mirror the physical keyboard. Visual only — no shortcuts, so screen
  // reader and browser keys are never hijacked.
  useEffect(() => {
    const isTyping = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return
      const key = keyByChar.get(e.key.toLowerCase())
      if (key) press(stageRef.current, key)
    }
    const up = (e: KeyboardEvent) => {
      const key = keyByChar.get(e.key.toLowerCase())
      if (key) release(key)
    }
    const clear = () => setPressed(new Set())

    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  })

  return (
    <div className="garden">
      <div
        ref={stageRef}
        className="garden__stage"
        style={{ '--view-ratio': `${VIEW.w} / ${VIEW.h}` } as CSSProperties}
        onPointerDown={(e) => {
          const key = keyFrom(e.target)
          if (key) press(e.currentTarget, key)
        }}
        onPointerUp={(e) => {
          const key = keyFrom(e.target)
          if (key) release(key)
        }}
        onPointerOut={(e) => {
          const key = keyFrom(e.target)
          // Ignore moves between a key's own children.
          if (key && (!e.relatedTarget || keyFrom(e.relatedTarget) !== key)) release(key)
        }}
      >
        {keys.map((key) => {
          const content = (
            <>
              {key.shift && <span className="keycap__shift">{key.shift}</span>}
              <span className="keycap__label">{key.label}</span>
              {key.hint && <span className="keycap__hint">{key.hint}</span>}
            </>
          )
          const common = {
            className: `keycap${key.label.length > 1 ? ' keycap--mod' : ''}`,
            style: { left: pctX(key.x), top: pctY(key.y), width: pctW(key.w), height: pctH(KEY_SIZE) },
            'data-key': key.id,
            'data-pressed': pressed.has(key.id) || undefined,
          }

          return key.href ? (
            <a key={key.id} href={key.href} {...common} className={`${common.className} keycap--link`}>
              <span className="visually-hidden">{key.hint}</span>
              <span aria-hidden="true">{content}</span>
            </a>
          ) : (
            <span key={key.id} {...common} aria-hidden="true">
              {content}
            </span>
          )
        })}

        <svg
          className="garden__plants"
          viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          {sprouts.map((s, i) => (
            <g key={i} transform={`translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`}>
              <g className="sprout" style={{ animationDelay: `${s.delay}ms` }}>
                <g className="sprout__sway">
                  {s.stalk && <Stalk sprout={s} />}
                  {s.dots.map((d, j) => (
                    <ellipse
                      key={j}
                      className={`moss moss--${d.tone}`}
                      cx={d.cx.toFixed(1)}
                      cy={d.cy.toFixed(1)}
                      rx={d.r.toFixed(1)}
                      ry={(d.r * 0.9).toFixed(1)}
                    />
                  ))}
                </g>
              </g>
            </g>
          ))}
        </svg>
      </div>
    </div>
  )
}

/** A thin stalk topped with a tiny capsule. */
function Stalk({ sprout: s }: { sprout: Sprout }) {
  const tipX = (s.top[0] - s.x).toFixed(1)
  const tipY = (s.top[1] - s.y).toFixed(1)
  return (
    <>
      <path className="moss__stalk" d={s.stalk} />
      <ellipse
        className="moss moss--4"
        cx={tipX}
        cy={tipY}
        rx="1.4"
        ry="2.6"
        transform={`rotate(${s.capsuleAngle.toFixed(1)} ${tipX} ${tipY})`}
      />
    </>
  )
}
