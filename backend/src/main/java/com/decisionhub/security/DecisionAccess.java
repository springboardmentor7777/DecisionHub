package com.decisionhub.security;

import com.decisionhub.entity.CommunityRole;
import com.decisionhub.entity.Decision;
import com.decisionhub.entity.MembershipStatus;
import com.decisionhub.entity.User;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

public final class DecisionAccess {
    private DecisionAccess() {}

    public static boolean canView(Decision decision) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        boolean isAdmin = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        if (isAdmin) return true;

        String email = authentication != null ? authentication.getName() : null;
        User creator = decision.getCreatedBy();
        boolean isCreator = creator != null && email != null && email.equalsIgnoreCase(creator.getEmail());
        boolean isCommunityModerator = email != null && decision.getCommunity() != null
                && decision.getCommunity().getMemberships().stream()
                .anyMatch(m -> m.getUser() != null
                        && email.equalsIgnoreCase(m.getUser().getEmail())
                        && m.getRole() == CommunityRole.MODERATOR
                        && m.getStatus() == MembershipStatus.APPROVED);

        if (decision.isHidden() && !isCreator && !isCommunityModerator) {
            return false;
        }

        String visibility = decision.getVisibility();
        // PUBLIC and ANONYMOUS are visible (when not hidden)
        if (!"PRIVATE".equalsIgnoreCase(visibility)) return true;
        if (authentication == null) return false;
        if (isCreator || isCommunityModerator) return true;
        return decision.getCommunity() != null
                && decision.getCommunity().getMembers().stream()
                .anyMatch(member -> email != null && email.equalsIgnoreCase(member.getEmail()));
    }

    public static void requireView(Decision decision) {
        if (!canView(decision)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You do not have permission to view this decision");
        }
    }
}
