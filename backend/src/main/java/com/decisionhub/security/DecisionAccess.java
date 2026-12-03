package com.decisionhub.security;

import com.decisionhub.entity.Decision;
import com.decisionhub.entity.User;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

public final class DecisionAccess {
    private DecisionAccess() {}

    public static boolean canView(Decision decision) {
        String visibility = decision.getVisibility();
        // PUBLIC and ANONYMOUS are always visible to everyone
        if (!"PRIVATE".equalsIgnoreCase(visibility)) return true;
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        User creator = decision.getCreatedBy();
        if (creator != null && email.equalsIgnoreCase(creator.getEmail())) return true;
        return decision.getCommunity() != null
                && decision.getCommunity().getMembers().stream()
                .anyMatch(member -> email.equalsIgnoreCase(member.getEmail()));
    }

    public static void requireView(Decision decision) {
        if (!canView(decision)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You do not have permission to view this decision");
        }
    }
}
