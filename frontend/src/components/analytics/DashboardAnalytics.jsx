import React, { useEffect, useMemo, useState } from "react";
import analyticsApi from "../../api/analytics";
import {
  categoryBreakdown,
  monthlyTrend,
  topBoardsByVotes,
} from "../../utils/chartData";
import Alert from "../common/Alert";
import Spinner from "../common/Spinner";
import ChartCanvas, { ChartEmpty, paletteFor } from "./ChartCanvas";
import { CategoryBarChart, TrendChart } from "./charts";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

const Panel = ({ title, subtitle, children }) => (
  <section className={panel}>
    <h2 className="text-lg font-bold text-slate-900">{title}</h2>
    {subtitle && <p className="mb-4 text-sm text-slate-500">{subtitle}</p>}
    {children}
  </section>
);

/** Loads GET /api/analytics/dashboard once. */
const useDashboardAnalytics = () => {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  useEffect(() => {
    let active = true;
    analyticsApi
      .dashboard()
      .then((data) => {
        if (active) setState({ data, error: "", loading: false });
      })
      .catch((error) => {
        if (active)
          setState({ data: null, error: error.message, loading: false });
      });
    return () => {
      active = false;
    };
  }, []);
  return state;
};

/** Boards per category across DecisionHub. Also used on the administrator overview. */
export const PopularCategoriesPanel = () => {
  const { data, error, loading } = useDashboardAnalytics();
  if (loading)
    return (
      <Panel title="Popular categories">
        <div className="flex justify-center py-10">
          <Spinner size="lg" className="text-brand-600" />
        </div>
      </Panel>
    );
  if (error)
    return (
      <Panel title="Popular categories">
        <Alert type="error">{error}</Alert>
      </Panel>
    );
  const { labels, values } = categoryBreakdown(data.popularCategories);
  return (
    <Panel
      title="Popular categories"
      subtitle="Decision boards per category across DecisionHub."
    >
      <CategoryBarChart
        labels={labels}
        values={values}
        seriesLabel="Boards"
        emptyMessage="Categories appear once boards are created."
      />
    </Panel>
  );
};

/**
 * Analytics preview for the user dashboard: decision trends, option popularity across the user's
 * boards, and popular categories. `boards` are the user's boards with a `totalVotes` count.
 */
const DashboardAnalytics = ({ boards }) => {
  const { data, error, loading } = useDashboardAnalytics();
  const trend = useMemo(
    () => monthlyTrend(boards, (board) => board.createdAt, 6),
    [boards],
  );
  const popular = useMemo(() => topBoardsByVotes(boards, 5), [boards]);
  const categories = useMemo(
    () => categoryBreakdown(data?.popularCategories),
    [data],
  );

  return (
    <div className="space-y-4">
      {data && (
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ["Votes you cast", data.votesCast],
            ["Communities joined", data.communityMemberships],
            ["Active decisions", data.activeDecisions],
          ].map(([label, value]) => (
            <div key={label} className={panel}>
              <p className="text-sm text-slate-500">{label}</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
                {value}
              </p>
            </div>
          ))}
        </div>
      )}
      {error && <Alert type="error">{error}</Alert>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Decision trends"
          subtitle="Boards you created in the last six months."
        >
          <TrendChart
            labels={trend.labels}
            values={trend.values}
            seriesLabel="Boards created"
            emptyMessage="Create a board to start your trend line."
            color="#1f726b"
          />
        </Panel>
        <Panel
          title="Option popularity"
          subtitle="Your boards ranked by votes received."
        >
          {popular.some((item) => item.value) ? (
            <ChartCanvas
              type="bar"
              label="Votes received per board"
              height={Math.max(200, popular.length * 44 + 40)}
              rows={popular.map((item) => [item.label, item.value])}
              data={{
                labels: popular.map((item) => item.label),
                datasets: [
                  {
                    label: "Votes",
                    data: popular.map((item) => item.value),
                    backgroundColor: paletteFor(popular.length),
                    borderRadius: 6,
                    maxBarThickness: 28,
                  },
                ],
              }}
              options={{
                indexAxis: "y",
                plugins: { legend: { display: false } },
                scales: {
                  x: { beginAtZero: true, ticks: { precision: 0 } },
                  y: { grid: { display: false } },
                },
              }}
            />
          ) : (
            <ChartEmpty>Votes on your boards will be ranked here.</ChartEmpty>
          )}
        </Panel>
      </div>
      <Panel
        title="Popular categories"
        subtitle="Decision boards per category across DecisionHub."
      >
        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner size="lg" className="text-brand-600" />
          </div>
        ) : (
          <CategoryBarChart
            labels={categories.labels}
            values={categories.values}
            seriesLabel="Boards"
            emptyMessage="Categories appear once boards are created."
          />
        )}
      </Panel>
    </div>
  );
};

export default DashboardAnalytics;
