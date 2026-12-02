package com.decisionhub.service;

import com.decisionhub.entity.Decision;
import com.decisionhub.entity.Option;
import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.repository.OptionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OptionService {
    private final OptionRepository optionRepository;
    private final DecisionRepository decisionRepository;

    public Option addOption(UUID decisionId, String optionText) {
        Decision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new RuntimeException("Decision not found"));
        
        Option option = Option.builder()
                .decision(decision)
                .optionText(optionText)
                .build();
        return optionRepository.save(option);
    }
}