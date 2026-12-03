package com.decisionhub.dto;

import java.util.UUID;

public record CommunityResponse(

        UUID id,
        String name,
        String description,
        String category,
        boolean joined,
        long members,
        UUID createdBy,
        boolean canDelete

) {
}