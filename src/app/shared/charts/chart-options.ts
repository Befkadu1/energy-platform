import type { EChartsCoreOption } from 'echarts/core';
import { SERIES_DARK, TARGET_COLOR } from '../../config/chart-palette';
import { formatNumber } from '../utils/format.utils';

export type ChartMode = 'light' | 'dark';

interface ChartInk {
  text: string;
  textStrong: string;
  grid: string;
  axis: string;
  surface: string;
  tooltipBg: string;
  tooltipBorder: string;
  highlight: string;
  target: string;
}

const INK: Record<ChartMode, ChartInk> = {
  light: {
    text: '#5a6577',
    textStrong: '#121826',
    grid: '#e9edf2',
    axis: '#c2c9d4',
    surface: '#ffffff',
    tooltipBg: '#ffffff',
    tooltipBorder: '#e3e8ef',
    highlight: 'rgba(31, 111, 224, 0.07)',
    target: TARGET_COLOR,
  },
  dark: {
    text: '#a3aec2',
    textStrong: '#f1f5fb',
    grid: '#223047',
    axis: '#344560',
    surface: '#0b1220',
    tooltipBg: '#131d30',
    tooltipBorder: '#2a3a55',
    highlight: 'rgba(88, 166, 255, 0.10)',
    target: '#c9d4e5',
  },
};

export function seriesColor(color: string, mode: ChartMode): string {
  return mode === 'dark' ? (SERIES_DARK[color] ?? color) : color;
}

function baseOption(mode: ChartMode, fontSize: number): EChartsCoreOption {
  const ink = INK[mode];
  return {
    backgroundColor: 'transparent',
    textStyle: { fontFamily: 'Inter, system-ui, sans-serif', color: ink.text, fontSize },
    animationDuration: 500,
    aria: { enabled: true },
    tooltip: {
      backgroundColor: ink.tooltipBg,
      borderColor: ink.tooltipBorder,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: ink.textStrong, fontSize: 12 },
      extraCssText: 'box-shadow: 0 6px 20px rgba(16,24,40,0.12); border-radius: 8px;',
    },
  };
}

function valueAxis(mode: ChartMode, unit: string, fontSize: number, formatter?: (v: number) => string) {
  const ink = INK[mode];
  return {
    type: 'value',
    name: unit,
    nameTextStyle: { color: ink.text, fontSize, align: 'left', padding: [0, 0, 0, -8] },
    axisLabel: { color: ink.text, fontSize, formatter: formatter ?? ((v: number) => compactAxis(v)) },
    splitLine: { lineStyle: { color: ink.grid } },
    axisLine: { show: false },
    axisTick: { show: false },
  };
}

function compactAxis(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1e6) return `${formatNumber(v / 1e6, abs % 1e6 === 0 ? 0 : 1)}M`;
  if (abs >= 1e3) return `${formatNumber(v / 1e3, abs % 1e3 === 0 ? 0 : 1)}k`;
  return formatNumber(v, abs < 10 && v % 1 !== 0 ? 1 : 0);
}

function tooltipRow(color: string, name: string, value: string): string {
  return `<div style="display:flex;align-items:center;gap:8px;justify-content:space-between;min-width:180px">
    <span><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${color};margin-right:6px"></span>${name}</span>
    <b style="font-variant-numeric:tabular-nums">${value}</b></div>`;
}

// ---------------------------------------------------------------------------
// Time series (bars and/or lines) – one value axis only.
// ---------------------------------------------------------------------------
export interface SeriesSpec {
  name: string;
  data: (number | null)[];
  color: string;
  type?: 'bar' | 'line';
  stack?: string;
  area?: boolean;
  dashed?: boolean;
  smooth?: boolean;
}

export interface TimeSeriesSpec {
  categories: string[];
  series: SeriesSpec[];
  unit: string;
  valueDigits?: number;
  /** Horizontal reference line (e.g. target). */
  target?: { value: number; label: string };
  /** Highlight a category window (e.g. selected period). Inclusive indexes. */
  highlight?: { from: number; to: number; label?: string };
  /** Show a zoom slider when there are many points. */
  zoom?: boolean;
  legend?: boolean;
  mode?: ChartMode;
  fontSize?: number;
  /** Tooltip value suffix (defaults to unit). */
  tooltipUnit?: string;
}

export function timeSeriesChart(spec: TimeSeriesSpec): EChartsCoreOption {
  const mode = spec.mode ?? 'light';
  const ink = INK[mode];
  const fontSize = spec.fontSize ?? 11;
  const digits = spec.valueDigits ?? 0;
  const showLegend = spec.legend ?? spec.series.length > 1;
  const many = spec.categories.length > 62;
  const zoom = spec.zoom ?? many;

  const series = spec.series.map((s, index) => {
    const color = seriesColor(s.color, mode);
    const isBar = (s.type ?? 'bar') === 'bar';
    const base: Record<string, unknown> = {
      name: s.name,
      type: s.type ?? 'bar',
      data: s.data,
      stack: s.stack,
      color,
      emphasis: { focus: 'series' },
    };
    if (isBar) {
      Object.assign(base, {
        barMaxWidth: 26,
        barCategoryGap: many ? '20%' : '35%',
        itemStyle: {
          color,
          borderRadius: s.stack ? 0 : [4, 4, 0, 0],
          borderColor: s.stack ? ink.surface : undefined,
          borderWidth: s.stack ? 1 : 0,
        },
      });
    } else {
      Object.assign(base, {
        smooth: s.smooth ?? false,
        showSymbol: spec.categories.length <= 16,
        symbolSize: 8,
        lineStyle: { width: 2, type: s.dashed ? 'dashed' : 'solid', color },
        areaStyle: s.area ? { color, opacity: 0.12 } : undefined,
        connectNulls: false,
      });
    }
    if (index === 0 && (spec.target || spec.highlight)) {
      if (spec.target) {
        base['markLine'] = {
          silent: true,
          symbol: 'none',
          lineStyle: { color: ink.target, type: 'dashed', width: 1.5 },
          label: {
            formatter: spec.target.label,
            position: 'insideEndTop',
            color: ink.textStrong,
            fontSize,
            fontWeight: 600,
          },
          data: [{ yAxis: spec.target.value }],
        };
      }
      if (spec.highlight) {
        base['markArea'] = {
          silent: true,
          itemStyle: { color: ink.highlight },
          label: { show: !!spec.highlight.label, formatter: spec.highlight.label, color: ink.text, fontSize: 10 },
          data: [
            [{ xAxis: spec.categories[spec.highlight.from] }, { xAxis: spec.categories[spec.highlight.to] }],
          ],
        };
      }
    }
    return base;
  });

  const unit = spec.tooltipUnit ?? spec.unit;
  return {
    ...baseOption(mode, fontSize),
    grid: { left: 8, right: 16, top: showLegend ? 44 : 28, bottom: zoom ? 56 : 8, containLabel: true },
    legend: showLegend
      ? { top: 0, left: 0, icon: 'roundRect', itemWidth: 10, itemHeight: 10, textStyle: { color: ink.text, fontSize } }
      : undefined,
    tooltip: {
      ...(baseOption(mode, fontSize)['tooltip'] as object),
      trigger: 'axis',
      axisPointer: { type: spec.series.some((s) => s.type === 'line') ? 'line' : 'shadow' },
      formatter: (params: { axisValueLabel: string; color: string; seriesName: string; value: number | null }[]) => {
        const rows = params
          .filter((p) => p.value !== null && p.value !== undefined)
          .map((p) => tooltipRow(p.color, p.seriesName, `${formatNumber(p.value, digits)} ${unit}`))
          .join('');
        return `<div style="font-weight:600;margin-bottom:4px">${params[0]?.axisValueLabel ?? ''}</div>${rows}`;
      },
    },
    xAxis: {
      type: 'category',
      data: spec.categories,
      axisLine: { lineStyle: { color: ink.axis } },
      axisTick: { show: false },
      axisLabel: { color: ink.text, fontSize, hideOverlap: true },
    },
    yAxis: valueAxis(mode, spec.unit, fontSize),
    dataZoom: zoom
      ? [
          { type: 'inside', start: 0, end: 100 },
          {
            type: 'slider',
            height: 18,
            bottom: 8,
            borderColor: 'transparent',
            backgroundColor: mode === 'dark' ? '#131d30' : '#f3f5f9',
            fillerColor: mode === 'dark' ? 'rgba(88,166,255,0.15)' : 'rgba(31,111,224,0.12)',
            handleStyle: { color: ink.surface, borderColor: ink.axis },
            moveHandleSize: 0,
            textStyle: { color: ink.text, fontSize: 10 },
            dataBackground: { lineStyle: { color: ink.axis }, areaStyle: { color: ink.grid } },
          },
        ]
      : undefined,
    series,
  };
}

// ---------------------------------------------------------------------------
// Ranked horizontal bars (part-to-whole / comparisons).
// ---------------------------------------------------------------------------
export interface RankedBarSpec {
  items: { label: string; value: number; color: string; display: string }[];
  unit: string;
  mode?: ChartMode;
  fontSize?: number;
  /** Optional reference band per item (e.g. benchmark range) drawn as a marker line. */
  reference?: { label: string; values: (number | null)[] };
}

export function rankedBarChart(spec: RankedBarSpec): EChartsCoreOption {
  const mode = spec.mode ?? 'light';
  const ink = INK[mode];
  const fontSize = spec.fontSize ?? 11;
  const items = [...spec.items].reverse();
  const reference = spec.reference ? [...spec.reference.values].reverse() : null;
  return {
    ...baseOption(mode, fontSize),
    grid: { left: 8, right: 150, top: reference ? 30 : 8, bottom: 8, containLabel: true },
    legend: reference
      ? {
          top: 0,
          left: 0,
          data: [{ name: spec.reference!.label, icon: 'path://M0,4 L12,4 L12,6 L0,6 Z' }],
          textStyle: { color: ink.text, fontSize },
        }
      : undefined,
    tooltip: {
      ...(baseOption(mode, fontSize)['tooltip'] as object),
      trigger: 'item',
      formatter: (p: { dataIndex: number; seriesType: string; value: number }) => {
        if (p.seriesType === 'scatter') {
          return `${spec.reference?.label}: <b>${formatNumber(p.value as unknown as number, 1)} ${spec.unit}</b>`;
        }
        const item = items[p.dataIndex];
        return tooltipRow(seriesColor(item.color, mode), item.label, item.display);
      },
    },
    xAxis: { ...valueAxis(mode, '', fontSize), name: undefined, splitNumber: 4, axisLabel: { show: false } },
    yAxis: {
      type: 'category',
      data: items.map((i) => i.label),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: ink.textStrong, fontSize: fontSize + 1 },
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 22,
        data: items.map((i) => ({ value: i.value, itemStyle: { color: seriesColor(i.color, mode), borderRadius: [0, 4, 4, 0] } })),
        label: {
          show: true,
          position: 'right',
          color: ink.textStrong,
          fontSize,
          fontWeight: 600,
          formatter: (p: { dataIndex: number }) => items[p.dataIndex].display,
        },
      },
      ...(reference
        ? [
            {
              type: 'scatter',
              name: spec.reference!.label,
              symbol: 'rect',
              symbolSize: [3, 22],
              itemStyle: { color: ink.target },
              data: reference,
              z: 5,
            },
          ]
        : []),
    ],
  };
}

// ---------------------------------------------------------------------------
// Scatter: energy vs output with a target-intensity line.
// ---------------------------------------------------------------------------
export interface ScatterSpec {
  points: { x: number; y: number; label: string }[];
  xUnit: string;
  yUnit: string;
  color: string;
  seriesName: string;
  /** Draws y = slope * x (e.g. target kWh per tonne). */
  slope?: { value: number; label: string };
  mode?: ChartMode;
}

export function scatterChart(spec: ScatterSpec): EChartsCoreOption {
  const mode = spec.mode ?? 'light';
  const ink = INK[mode];
  const maxX = Math.max(1, ...spec.points.map((p) => p.x)) * 1.05;
  const color = seriesColor(spec.color, mode);
  return {
    ...baseOption(mode, 11),
    grid: { left: 8, right: 24, top: 60, bottom: 28, containLabel: true },
    legend: { top: 0, left: 0, textStyle: { color: ink.text, fontSize: 11 } },
    tooltip: {
      ...(baseOption(mode, 11)['tooltip'] as object),
      trigger: 'item',
      formatter: (p: { seriesType: string; dataIndex: number }) => {
        if (p.seriesType !== 'scatter') return spec.slope?.label ?? '';
        const pt = spec.points[p.dataIndex];
        const ratio = pt.x > 0 ? pt.y / pt.x : null;
        return `<div style="font-weight:600;margin-bottom:4px">${pt.label}</div>
          ${tooltipRow(color, 'Production', `${formatNumber(pt.x)} ${spec.xUnit}`)}
          ${tooltipRow(color, 'Electricity', `${formatNumber(pt.y)} ${spec.yUnit}`)}
          ${tooltipRow(color, 'Intensity', ratio ? `${formatNumber(ratio, 1)} ${spec.yUnit}/${spec.xUnit}` : '–')}`;
      },
    },
    xAxis: {
      ...valueAxis(mode, spec.xUnit, 11),
      nameLocation: 'end',
      nameTextStyle: { color: ink.text, fontSize: 11, padding: [8, 0, 0, 0], verticalAlign: 'top' },
      max: Math.ceil(maxX / 500) * 500,
    },
    yAxis: valueAxis(mode, spec.yUnit, 11),
    series: [
      {
        name: spec.seriesName,
        type: 'scatter',
        symbolSize: 9,
        itemStyle: { color, opacity: 0.75, borderColor: ink.surface, borderWidth: 1 },
        data: spec.points.map((p) => [p.x, p.y]),
      },
      ...(spec.slope
        ? [
            {
              name: spec.slope.label,
              type: 'line',
              symbol: 'none',
              silent: true,
              lineStyle: { color: ink.target, type: 'dashed', width: 1.5 },
              itemStyle: { color: ink.target },
              data: [
                [0, 0],
                [Math.ceil(maxX / 500) * 500, Math.ceil(maxX / 500) * 500 * spec.slope.value],
              ],
            },
          ]
        : []),
    ],
  };
}

// ---------------------------------------------------------------------------
// Sparkline – trend only, no axes.
// ---------------------------------------------------------------------------
export function sparklineChart(values: number[], color: string, mode: ChartMode = 'light'): EChartsCoreOption {
  const c = seriesColor(color, mode);
  return {
    animation: false,
    grid: { left: 0, right: 0, top: 4, bottom: 2 },
    xAxis: { type: 'category', show: false, data: values.map((_, i) => i) },
    yAxis: { type: 'value', show: false, min: 0 },
    series: [
      {
        type: 'line',
        data: values,
        symbol: 'none',
        lineStyle: { width: 1.5, color: c },
        areaStyle: { color: c, opacity: 0.1 },
        silent: true,
      },
    ],
  };
}
