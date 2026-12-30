import React, { useEffect, useState } from "react";
import votesApi from "../../api/votes";
import { dailyTrend } from "../../utils/chartData";
import Card from "../common/Card";
import {
  OptionPopularityChart,
  TrendChart,
  VoteDistributionChart,
} from "./charts";

const Stat = ({ label, value }) => (
  <div className="rounded-xl bg-brand-50/70 px-4 py-3">
    <p className="text-xs font-semibold text-ink/55">{label}</p>
    <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
      {value}
    </p>
  </div>
);

/**
 * Chart.js preview for one board: vote distribution, option popularity and, for the board owner,
 * how votes arrived over the last two weeks. `results` is the VoteResponse already loaded by the page.
 */
const BoardAnalytics = ({ boardId, results, pollType, isOwner }) => {
  const [voters, setVoters] = useState(null);
  const totalVotes = results?.totalVotes || 0;

  useEffect(() => {
    if (!isOwner) return undefined;
    let active = true;
    votesApi
      .voters(boardId)
      .then((data) => {
        if (active) setVoters(data);
      })
      .catch(() => {
        if (active) setVoters(null);
      });
    return () => {
      active = false;
    };
    // Reload when the vote count changes so the trend stays current after voting.
  }, [boardId, isOwner, totalVotes]);

  if (!results) return null;
  const options = results.options || [];
  const leader = [...options].sort((a, b) => b.votes - a.votes)[0];
  const trend = voters ? dailyTrend(voters, (vote) => vote.votedAt, 14) : null;

  return (
    <Card className="w-full" padding="p-5 sm:p-6">
      <section aria-labelledby="analytics-heading">
        <h2 id="analytics-heading" className="font-display text-xl font-bold">
          Vote analytics
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Stat label="Total votes" value={totalVotes} />
          <Stat label="Participants" value={results.totalVoters ?? 0} />
          <Stat
            label="Leading option"
            value={totalVotes && leader ? leader.name : "—"}
          />
        </div>
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-sm font-semibold text-ink/70">
              Vote distribution
            </h3>
            <VoteDistributionChart options={options} />
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold text-ink/70">
              {pollType === "RATING"
                ? "Option popularity (average rating)"
                : "Option popularity (votes)"}
            </h3>
            <OptionPopularityChart options={options} pollType={pollType} />
          </div>
        </div>
        {trend && (
          <div className="mt-8">
            <h3 className="mb-3 text-sm font-semibold text-ink/70">
              Votes over the last 14 days
            </h3>
            <TrendChart
              labels={trend.labels}
              values={trend.values}
              seriesLabel="Votes"
              emptyMessage="No votes in the last 14 days."
              color="#1f726b"
            />
          </div>
        )}
      </section>
    </Card>
  );
};

export default BoardAnalytics;
