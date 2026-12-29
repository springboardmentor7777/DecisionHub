package com.decisionhub.service;

import com.decisionhub.entity.Decision;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class Inbox {
    private final JdbcTemplate jdbc;

    public UUID send(UUID recipient, String type, String message, UUID related) {
        return jdbc.queryForObject("""
            INSERT INTO notifications(user_id,type,message,related_entity_id,delivery_status,sent_at)
            VALUES (?,?,?,?,'SENT',NOW()) RETURNING id
            """, UUID.class, recipient, type, message, related);
    }

    public void announce(Decision board, String type, String event) {
        jdbc.update("""
            INSERT INTO notifications(user_id,type,message,related_entity_id,delivery_status,sent_at)
            SELECT DISTINCT audience.user_id, ?, ?, ?, 'SENT', NOW()
            FROM (SELECT user_id FROM community_members WHERE community_id=?
                  UNION SELECT user_id FROM ballots WHERE decision_id=? AND ?
                  UNION SELECT user_id FROM comments WHERE decision_id=? AND ?) audience
            WHERE audience.user_id <> ?
            """, type, event + " · " + board.getTitle(), board.getId(), board.getCommunityId(),
                board.getId(), "PUBLIC".equals(board.getVisibility()),
                board.getId(), "PUBLIC".equals(board.getVisibility()), board.getCreatedBy());
    }

    // Lock the closing polls so another instance cannot send the same completion twice.
    @Scheduled(fixedDelayString = "${decisionhub.poll-check-ms:60000}")
    @Transactional
    public void checkDeadlines() {
        jdbc.update("""
            WITH upcoming AS (
                SELECT id, community_id, title FROM decisions WHERE status='OPEN'
                AND closes_at > NOW() AND closes_at <= NOW() + interval '24 hours'
                FOR UPDATE SKIP LOCKED
            )
            INSERT INTO notifications(user_id,type,message,related_entity_id,delivery_status,sent_at)
            SELECT m.user_id, 'REMINDER', 'Voting closes soon · ' || d.title, d.id, 'SENT', NOW()
            FROM upcoming d JOIN community_members m ON d.community_id=m.community_id
            WHERE NOT EXISTS (SELECT FROM ballots b WHERE b.decision_id=d.id AND b.user_id=m.user_id)
              AND NOT EXISTS (SELECT FROM notifications n WHERE n.related_entity_id=d.id
                                AND n.user_id=m.user_id AND n.type='REMINDER')
            """);
        jdbc.update("""
            WITH closed AS (
                UPDATE decisions SET status='CLOSED',updated_at=NOW()
                WHERE status='OPEN' AND closes_at <= NOW()
                RETURNING id,created_by,title,community_id,visibility
            )
            INSERT INTO notifications(user_id,type,message,related_entity_id,delivery_status,sent_at)
            SELECT audience.user_id, 'COMPLETED', 'Poll closed · ' || d.title, d.id, 'SENT', NOW()
            FROM closed d CROSS JOIN LATERAL (
                SELECT d.created_by AS user_id
                UNION SELECT user_id FROM community_members WHERE community_id=d.community_id
                UNION SELECT user_id FROM ballots WHERE decision_id=d.id AND d.visibility='PUBLIC'
            ) audience
            """);
    }
}
