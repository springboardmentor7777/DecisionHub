import React from 'react';
import ChartCanvas, { ChartEmpty, paletteFor } from './ChartCanvas';

const AXIS_FONT = { family: '"Hanken Grotesk", system-ui, sans-serif', size: 12 };
const GRID = { color: 'rgba(20, 35, 33, 0.08)' };

/** Share of votes per option (doughnut). `options` is VoteResponse.options. */
export const VoteDistributionChart = ({ options = [] }) => {
  const total = options.reduce((sum, option) => sum + option.votes, 0);
  if (!total) return <ChartEmpty>No votes yet. The distribution appears after the first vote.</ChartEmpty>;
  return (
    <ChartCanvas
      type="doughnut"
      label="Vote distribution by option"
      rows={options.map((option) => [option.name, `${option.votes} votes (${Math.round(option.percentage)}%)`])}
      data={{
        labels: options.map((option) => option.name),
        datasets: [{ data: options.map((option) => option.votes), backgroundColor: paletteFor(options.length), borderWidth: 2, borderColor: '#fff' }],
      }}
      options={{
        cutout: '58%',
        plugins: {
          legend: { position: 'bottom', labels: { font: AXIS_FONT, boxWidth: 12, padding: 14 } },
          tooltip: { callbacks: { label: (item) => ` ${item.raw} ${item.raw === 1 ? 'vote' : 'votes'} (${Math.round((item.raw / total) * 100)}%)` } },
        },
      }}
    />
  );
};

/** Horizontal bars ranking options. Rating polls rank by average rating, others by votes. */
export const OptionPopularityChart = ({ options = [], pollType }) => {
  const isRating = pollType === 'RATING';
  const ranked = [...options].sort((a, b) => (isRating ? (b.averageRating || 0) - (a.averageRating || 0) : b.votes - a.votes));
  const hasData = ranked.some((option) => (isRating ? option.averageRating : option.votes));
  if (!hasData) return <ChartEmpty>Option popularity appears once people start voting.</ChartEmpty>;
  const values = ranked.map((option) => (isRating ? Number((option.averageRating || 0).toFixed(2)) : option.votes));
  return (
    <ChartCanvas
      type="bar"
      label={isRating ? 'Average rating per option' : 'Votes per option'}
      height={Math.max(200, ranked.length * 44 + 40)}
      rows={ranked.map((option, index) => [option.name, values[index]])}
      data={{
        labels: ranked.map((option) => option.name),
        datasets: [{
          label: isRating ? 'Average rating (out of 5)' : 'Votes',
          data: values,
          backgroundColor: ranked.map((_, index) => (index === 0 ? '#e9a014' : '#1f726b')),
          borderRadius: 6,
          maxBarThickness: 28,
        }],
      }}
      options={{
        indexAxis: 'y',
        plugins: { legend: { display: false } },
        scales: {
          x: isRating
            ? { min: 0, max: 5, grid: GRID, ticks: { font: AXIS_FONT } }
            : { beginAtZero: true, grid: GRID, ticks: { precision: 0, font: AXIS_FONT } },
          y: { grid: { display: false }, ticks: { font: AXIS_FONT } },
        },
      }}
    />
  );
};

/** A single series over time (line). `values` and `labels` come from the helpers in utils/chartData. */
export const TrendChart = ({ labels, values, seriesLabel, emptyMessage, color = '#1f726b' }) => {
  if (!values.some(Boolean)) return <ChartEmpty>{emptyMessage}</ChartEmpty>;
  return (
    <ChartCanvas
      type="line"
      label={`${seriesLabel} over time`}
      rows={labels.map((label, index) => [label, values[index]])}
      data={{
        labels,
        datasets: [{
          label: seriesLabel,
          data: values,
          borderColor: color,
          backgroundColor: `${color}22`,
          fill: true,
          cubicInterpolationMode: 'monotone',
          pointRadius: 3,
          pointBackgroundColor: color,
        }],
      }}
      options={{
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { font: AXIS_FONT, maxRotation: 0, autoSkip: true } },
          y: { beginAtZero: true, grid: GRID, ticks: { precision: 0, font: AXIS_FONT } },
        },
      }}
    />
  );
};

/** Plain vertical bars for a label/value list, e.g. boards per category. */
export const CategoryBarChart = ({ labels, values, seriesLabel, emptyMessage }) => {
  if (!values.length) return <ChartEmpty>{emptyMessage}</ChartEmpty>;
  return (
    <ChartCanvas
      type="bar"
      label={seriesLabel}
      rows={labels.map((label, index) => [label, values[index]])}
      data={{ labels, datasets: [{ label: seriesLabel, data: values, backgroundColor: paletteFor(values.length), borderRadius: 6, maxBarThickness: 40 }] }}
      options={{
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { font: AXIS_FONT } },
          y: { beginAtZero: true, grid: GRID, ticks: { precision: 0, font: AXIS_FONT } },
        },
      }}
    />
  );
};
