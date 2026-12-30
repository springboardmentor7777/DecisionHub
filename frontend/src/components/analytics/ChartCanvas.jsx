import React, { useEffect, useRef } from "react";
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from "chart.js";

// Register only what the preview charts use so the bundle stays small.
Chart.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
);

export const PALETTE = [
  "#1f726b",
  "#e9a014",
  "#49ada3",
  "#c2410c",
  "#0e7490",
  "#7c3aed",
  "#be185d",
  "#65a30d",
];
export const paletteFor = (count) =>
  Array.from({ length: count }, (_, index) => PALETTE[index % PALETTE.length]);

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Thin Chart.js wrapper. `type`, `data` and `options` are standard Chart.js config.
 * `label` describes the chart for screen readers, and `rows` ([name, value] pairs) is exposed
 * as a text table for them, because a canvas cannot be read.
 */
export const ChartCanvas = ({
  type,
  data,
  options,
  label,
  rows = [],
  height = 260,
}) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const signature = JSON.stringify([type, data, options]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    chartRef.current = new Chart(canvas, {
      type,
      data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: prefersReducedMotion() ? false : undefined,
        ...options,
      },
    });
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
    // The signature covers type, data and options by value, so a new object with the same content does not redraw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return (
    <div>
      <div style={{ height }} className="relative">
        <canvas ref={canvasRef} role="img" aria-label={label}>
          {label}
        </canvas>
      </div>
      {rows.length > 0 && (
        <table className="sr-only">
          <caption>{label}</caption>
          <tbody>
            {rows.map(([name, value]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export const ChartEmpty = ({ children }) => (
  <p className="grid h-40 place-items-center rounded-xl border border-dashed border-slate-300 px-4 text-center text-sm text-slate-500">
    {children}
  </p>
);

export default ChartCanvas;
