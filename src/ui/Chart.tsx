import { useEffect, useRef } from 'react'
import uPlot from 'uplot'
import 'uplot/dist/uPlot.min.css'
import type { Point } from '../domain/progress'

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

/** Line or bar chart of (time, value) points. Colours come from the theme so dark mode just works. */
export function Chart({ points, label, bars = false, format = (v) => String(v) }: {
  points: Point[]; label: string; bars?: boolean; format?: (v: number) => string
}) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = host.current
    if (!el || !points.length) return
    const fg = css('--fg'), line = css('--line'), series = css(bars ? '--blue' : '--red')
    const axis = { stroke: fg, grid: { stroke: line, width: 0.5 }, ticks: { stroke: line, width: 0.5 }, font: '12px system-ui, -apple-system, sans-serif' }
    const single = points.length === 1
    const DAY = 86400
    const plot = new uPlot({
      width: el.clientWidth, height: 220, legend: { show: false }, cursor: { show: false }, select: { show: false, left: 0, top: 0, width: 0, height: 0 },
      scales: {
        x: { time: true, ...(single && !bars ? { range: (_u: uPlot, min: number, max: number): [number, number] => [min - 3 * DAY, max + 3 * DAY] } : {}) },
        y: { range: (_u, min, max) => (single && !bars ? [Math.max(0, min * 0.9), max * 1.1 + 1] : [bars ? 0 : Math.max(0, min - (max - min) * 0.15), max + Math.max(1, (max - min) * 0.15)]) },
      },
      axes: [{ ...axis, space: 80 }, { ...axis, size: 48, values: (_u, vals) => vals.map((v, i) => { const t = format(v); return i > 0 && t === format(vals[i - 1]) ? '' : t }) }],
      series: [
        {},
        bars
          ? { stroke: series, fill: series, width: 0, paths: uPlot.paths.bars!({ size: [0.6, 40] }), points: { show: false } }
          : { stroke: series, width: 2, points: { show: points.length < 40, size: 7, fill: series, stroke: series } },
      ],
    }, [points.map((p) => p.t / 1000), points.map((p) => p.v)], el)
    const ro = new ResizeObserver(() => plot.setSize({ width: el.clientWidth, height: 220 }))
    ro.observe(el)
    return () => { ro.disconnect(); plot.destroy() }
  }, [points, bars, format])

  return <div ref={host} className="chart" role="img" aria-label={label} />
}
