import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import type { NutritionProfile } from '../data/cafeData';

interface NutritionRadarChartProps {
  nutrition: NutritionProfile;
  calories: number;
  servingLabel: string;
}

interface MacroAxis {
  key: keyof NutritionProfile;
  label: string;
  benchmarkG: number;
  dailyValueG: number;
  grams: number;
  normalized: number;
  pctOfBenchmark: number;
  pctDailyValue: number;
}

const DAILY_CALORIE_TARGET = 2000;

const AXIS_CONFIG: {
  key: keyof NutritionProfile;
  label: string;
  benchmarkG: number;
  dailyValueG: number;
}[] = [
  { key: 'carbsG', label: 'Carbs', benchmarkG: 50, dailyValueG: 275 },
  { key: 'proteinG', label: 'Protein', benchmarkG: 25, dailyValueG: 50 },
  { key: 'fatG', label: 'Fats', benchmarkG: 30, dailyValueG: 78 },
  { key: 'fiberG', label: 'Fiber', benchmarkG: 10, dailyValueG: 28 },
  { key: 'sugarG', label: 'Sugar', benchmarkG: 25, dailyValueG: 50 },
];

export function NutritionRadarChart({
  nutrition,
  calories,
  servingLabel,
}: NutritionRadarChartProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredKey, setHoveredKey] = useState<keyof NutritionProfile | null>(null);

  const axes = useMemo<MacroAxis[]>(() => {
    return AXIS_CONFIG.map((cfg) => {
      const grams = nutrition[cfg.key];
      const normalized = Math.min(1, Math.max(0.04, grams / cfg.benchmarkG));
      const pctOfBenchmark = Math.round((grams / cfg.benchmarkG) * 100);
      const pctDailyValue = Math.round((grams / cfg.dailyValueG) * 100);
      return {
        ...cfg,
        grams,
        normalized,
        pctOfBenchmark,
        pctDailyValue,
      };
    });
  }, [nutrition]);

  const calorieDailyPct = Math.round((calories / DAILY_CALORIE_TARGET) * 100);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const width = 260;
    const height = 240;
    const radius = 78;
    const levels = 4;
    const angleSlice = (Math.PI * 2) / axes.length;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'img')
      .attr(
        'aria-label',
        `Macro-nutrient radar chart: ${axes
          .map((a) => `${a.label} ${a.grams} grams (${a.pctDailyValue}% daily value)`)
          .join(', ')}`
      );

    const g = svg
      .append('g')
      .attr('transform', `translate(${width / 2}, ${height / 2 + 4})`);

    const rScale = d3.scaleLinear().domain([0, 1]).range([0, radius]);

    // Concentric polygonal grid rings (matches 5-axis radar geometry cleanly)
    for (let lvl = 1; lvl <= levels; lvl++) {
      const ringRadius = (radius / levels) * lvl;
      const ringPoints = axes.map((_, i) => {
        const angle = angleSlice * i - Math.PI / 2;
        return [ringRadius * Math.cos(angle), ringRadius * Math.sin(angle)] as [number, number];
      });
      g.append('polygon')
        .attr('points', ringPoints.map((p) => p.join(',')).join(' '))
        .attr('fill', lvl % 2 === 0 ? 'rgba(24, 24, 27, 0.025)' : 'none')
        .attr('stroke', 'rgba(24, 24, 27, 0.11)')
        .attr('stroke-width', 1);
    }

    // Radial spokes & axis labels
    axes.forEach((axis, i) => {
      const angle = angleSlice * i - Math.PI / 2;
      const x2 = radius * Math.cos(angle);
      const y2 = radius * Math.sin(angle);

      g.append('line')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', x2)
        .attr('y2', y2)
        .attr('stroke', hoveredKey === axis.key ? '#B80C0C' : 'rgba(24, 24, 27, 0.14)')
        .attr('stroke-width', hoveredKey === axis.key ? 1.5 : 1);

      const labelRadius = radius + 22;
      const lx = labelRadius * Math.cos(angle);
      const ly = labelRadius * Math.sin(angle);
      const anchor = Math.abs(lx) < 8 ? 'middle' : lx > 0 ? 'start' : 'end';

      const labelGroup = g
        .append('g')
        .attr('transform', `translate(${lx}, ${ly})`)
        .style('cursor', 'pointer')
        .on('mouseenter', () => setHoveredKey(axis.key))
        .on('mouseleave', () => setHoveredKey(null));

      labelGroup
        .append('text')
        .attr('text-anchor', anchor)
        .attr('dy', '-0.1em')
        .attr('fill', hoveredKey === axis.key ? '#B80C0C' : '#18181B')
        .attr('font-size', '11px')
        .attr('font-weight', hoveredKey === axis.key ? '700' : '600')
        .text(axis.label);

      labelGroup
        .append('text')
        .attr('text-anchor', anchor)
        .attr('dy', '1.1em')
        .attr('fill', '#52525B')
        .attr('font-size', '10px')
        .attr('font-family', 'JetBrains Mono, monospace')
        .text(`${axis.grams}g`);
    });

    // Radar area polygon using d3.lineRadial
    const radarLine = d3
      .lineRadial<MacroAxis>()
      .radius((d) => rScale(d.normalized))
      .angle((_, i) => i * angleSlice)
      .curve(d3.curveLinearClosed);

    g.append('path')
      .datum(axes)
      .attr('d', radarLine)
      .attr('fill', 'rgba(184, 12, 12, 0.16)')
      .attr('stroke', '#B80C0C')
      .attr('stroke-width', 2)
      .attr('stroke-linejoin', 'round');

    // Data point vertices
    axes.forEach((axis, i) => {
      const angle = angleSlice * i - Math.PI / 2;
      const px = rScale(axis.normalized) * Math.cos(angle);
      const py = rScale(axis.normalized) * Math.sin(angle);
      const isActive = hoveredKey === axis.key;

      g.append('circle')
        .attr('cx', px)
        .attr('cy', py)
        .attr('r', isActive ? 5.5 : 4)
        .attr('fill', isActive ? '#7A0707' : '#B80C0C')
        .attr('stroke', '#FAF9F7')
        .attr('stroke-width', 1.8)
        .style('cursor', 'pointer')
        .on('mouseenter', () => setHoveredKey(axis.key))
        .on('mouseleave', () => setHoveredKey(null));
    });
  }, [axes, hoveredKey]);

  const activeAxis = hoveredKey ? axes.find((a) => a.key === hoveredKey) : null;

  return (
    <div className="mt-6 border-t border-zinc-900/10 pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-zinc-900">Nutritional Breakdown</h4>
          <p className="mt-0.5 text-xs text-zinc-500">
            Macro balance for {servingLabel} ·{' '}
            <span className="font-mono-tabular font-medium text-zinc-700">{calories} kcal</span>
          </p>
        </div>
        <span className="text-xs text-zinc-500">
          {activeAxis
            ? `${activeAxis.label}: ${activeAxis.grams}g (${activeAxis.pctDailyValue}% DV)`
            : 'Hover macro to inspect'}
        </span>
      </div>

      <div className="mt-4 rounded-xl border border-zinc-900/10 bg-white p-4">
        <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
          <div className="flex justify-center sm:col-span-6">
            <svg ref={svgRef} className="h-56 w-full max-w-[260px]" />
          </div>

          <div className="divide-y divide-zinc-900/10 sm:col-span-6">
            {axes.map((axis) => {
              const isHighlighted = hoveredKey === axis.key;
              return (
                <button
                  key={axis.key}
                  type="button"
                  onMouseEnter={() => setHoveredKey(axis.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  onFocus={() => setHoveredKey(axis.key)}
                  onBlur={() => setHoveredKey(null)}
                  className={`flex w-full items-center justify-between gap-3 px-2 py-2.5 text-left transition-colors ${
                    isHighlighted ? 'bg-[#FAF9F7]' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900">{axis.label}</p>
                    <p className="font-mono-tabular text-[11px] text-zinc-500">
                      {axis.pctDailyValue}% DV · {axis.dailyValueG}g daily ref
                    </p>
                  </div>
                  <span className="font-mono-tabular text-sm font-semibold text-[#B80C0C]">
                    {axis.grams}g
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2,000-Calorie Diet % Daily Value Summary Row */}
        <div className="mt-4 border-t border-zinc-900/10 pt-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-900">
              Daily Value Summary (2,000 kcal diet)
            </span>
            <span className="font-mono-tabular text-xs font-medium text-[#B80C0C]">
              {calorieDailyPct}% of daily calories
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
            <div className="rounded-lg border border-zinc-900/10 bg-[#FAF9F7] px-2.5 py-2">
              <p className="text-[11px] text-zinc-500">Calories</p>
              <p className="font-mono-tabular mt-0.5 text-xs font-semibold text-zinc-900">
                {calorieDailyPct}% DV
              </p>
              <p className="font-mono-tabular text-[10px] text-zinc-500">{calories} kcal</p>
            </div>
            {axes.map((axis) => {
              const isHighlighted = hoveredKey === axis.key;
              return (
                <div
                  key={axis.key}
                  className={`rounded-lg border px-2.5 py-2 transition-colors ${
                    isHighlighted
                      ? 'border-[#B80C0C]/40 bg-[#FAF9F7]'
                      : 'border-zinc-900/10 bg-[#FAF9F7]/60'
                  }`}
                >
                  <p className="text-[11px] text-zinc-500">{axis.label}</p>
                  <p className="font-mono-tabular mt-0.5 text-xs font-semibold text-[#B80C0C]">
                    {axis.pctDailyValue}% DV
                  </p>
                  <p className="font-mono-tabular text-[10px] text-zinc-500">
                    {axis.grams}g / {axis.dailyValueG}g
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
