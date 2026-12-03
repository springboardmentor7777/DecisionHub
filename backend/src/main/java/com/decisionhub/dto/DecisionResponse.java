package com.decisionhub.dto;

import java.util.List;
import java.util.UUID;

public record DecisionResponse(

        UUID id,
        String title,
        String visibility,
        List<OptionResponse> options,
        UUID createdBy,
        boolean canEdit,
        String pollType,
        boolean anonymous

) {

    public DecisionResponse(
            UUID id,
            String title,
            String visibility,
            List<OptionResponse> options,
            UUID createdBy,
            boolean canEdit
    ) {
        this(
                id,
                title,
                visibility,
                options,
                createdBy,
                canEdit,
                "SINGLE_CHOICE",
                false
        );
    }

    public record OptionResponse(
            UUID id,
            String optionText
    ) {
    }
}