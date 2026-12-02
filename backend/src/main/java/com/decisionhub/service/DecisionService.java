package com.decisionhub.service;

import com.decisionhub.entity.Decision;
import com.decisionhub.entity.Option;
import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.repository.OptionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class DecisionService {

    private final DecisionRepository decisionRepository;
    private final OptionRepository optionRepository;

    @Transactional
    public Decision createDecision(String title, String description, String pollType, UUID userId, LocalDateTime closesAt) {
        Decision decision = Decision.builder()
                .title(title)
                .description(description)
                .pollType(pollType)
                .status("OPEN")
                .createdBy(userId)
                .closesAt(closesAt)
                .build();
        return decisionRepository.save(decision);
    }
}