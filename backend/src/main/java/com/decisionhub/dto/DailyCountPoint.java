package com.decisionhub.dto;

import java.time.LocalDate;

public class DailyCountPoint {

    private LocalDate date;
    private long count;

    public DailyCountPoint(LocalDate date, long count) {
        this.date = date;
        this.count = count;
    }

    public LocalDate getDate() { return date; }
    public long getCount() { return count; }
}
