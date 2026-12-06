package com.decisionhub.dto;

import java.time.LocalDate;

public class EngagementTrendPoint {

    private LocalDate date;
    private long decisions;
    private long discussions;
    private long votes;
    private long comments;

    public EngagementTrendPoint(LocalDate date, long decisions, long discussions, long votes, long comments) {
        this.date = date;
        this.decisions = decisions;
        this.discussions = discussions;
        this.votes = votes;
        this.comments = comments;
    }

    public LocalDate getDate() { return date; }
    public long getDecisions() { return decisions; }
    public long getDiscussions() { return discussions; }
    public long getVotes() { return votes; }
    public long getComments() { return comments; }
}
