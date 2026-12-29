package com.decisionhub.service;

import com.decisionhub.entity.*;
import com.decisionhub.repository.DecisionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;
import static org.springframework.http.HttpStatus.*;

@Service
@RequiredArgsConstructor
public class BoardAccess {
    private final DecisionRepository boards;
    private final JdbcTemplate jdbc;

    public static boolean canRead(DecisionRepository repository, Decision decision, UUID userId) {
        return userId.equals(decision.getCreatedBy())
                || "PUBLIC".equals(decision.getVisibility())
                || (decision.getCommunityId() != null && repository.isMember(decision.getCommunityId(), userId));
    }

    public Decision read(UUID id, User actor) {
        Decision board = boards.findById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Decision not found"));
        if (!canRead(boards, board, actor.getId())) {
            throw new ResponseStatusException(FORBIDDEN, "This decision is private");
        }
        return board;
    }

    public void requireOwner(Decision board, User actor) {
        if (!actor.getId().equals(board.getCreatedBy())) {
            throw new ResponseStatusException(FORBIDDEN, "Only the board owner can edit comparisons");
        }
    }

    public void requireModerator(User actor, UUID community) {
        if (!mayModerate(actor, community)) {
            throw new ResponseStatusException(FORBIDDEN, "You do not moderate this community");
        }
    }

    public boolean mayModerate(User actor, UUID community) {
        if (actor.getRole() == Role.ADMINISTRATOR) return true;
        return actor.getRole() == Role.COMMUNITY_MODERATOR && community != null
                && Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS (SELECT 1 FROM communities c
                        LEFT JOIN community_members m ON c.id=m.community_id AND m.user_id=?
                        WHERE c.id=? AND (c.created_by=? OR m.role IN ('ADMIN','MODERATOR')))
                    """, Boolean.class, actor.getId(), community, actor.getId()));
    }
}
