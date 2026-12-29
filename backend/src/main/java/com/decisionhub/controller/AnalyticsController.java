package com.decisionhub.controller;

import com.decisionhub.entity.User;
import com.decisionhub.service.BoardAccess;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
public class AnalyticsController {
    private final BoardAccess access;
    private final JdbcTemplate jdbc;

    @GetMapping("/summary")
    public Map<String,Object> summary(@AuthenticationPrincipal User actor) {
        return jdbc.queryForMap("""
            SELECT count(*) AS "totalDecisions", coalesce(sum(a.total_votes),0) AS "totalVotes",
                   coalesce(sum(a.total_participants),0) AS "totalBallots",
                   count(*) FILTER (WHERE d.status='OPEN' AND (d.closes_at IS NULL OR d.closes_at>now()))
                       AS "activeDecisions",
                   (SELECT count(*) FROM users) AS "totalUsers"
            FROM decision_analytics a JOIN decisions d ON d.id=a.decision_id
            WHERE d.visibility='PUBLIC' OR d.created_by=? OR EXISTS (
              SELECT 1 FROM community_members m WHERE m.community_id=d.community_id AND m.user_id=?)
            """, actor.getId(), actor.getId());
    }

    @GetMapping("/decisions/{id}/votes")
    public Map<String,Long> distribution(@PathVariable UUID id, @AuthenticationPrincipal User actor) {
        access.read(id, actor);
        Map<String,Long> distribution = new LinkedHashMap<>();
        jdbc.query("SELECT option_text,vote_count FROM option_analytics WHERE decision_id=? ORDER BY vote_count DESC",
                rs -> { distribution.merge(rs.getString(1), rs.getLong(2), Long::sum); }, id);
        return distribution;
    }

    @GetMapping("/decisions/{id}")
    public Map<String,Object> details(@PathVariable UUID id, @AuthenticationPrincipal User actor) {
        access.read(id, actor);
        return Map.of("summary", jdbc.queryForMap("SELECT * FROM decision_analytics WHERE decision_id=?", id),
            "options", jdbc.queryForList("""
                SELECT * FROM option_analytics WHERE decision_id=?
                ORDER BY average_rating DESC NULLS LAST, vote_count DESC, option_text
                """, id),
            "trend", jdbc.queryForList("""
                SELECT date(timezone('UTC',submitted_at)) AS day, count(*) AS participants
                FROM ballots WHERE decision_id=? GROUP BY 1 ORDER BY 1
                """, id));
    }
}
