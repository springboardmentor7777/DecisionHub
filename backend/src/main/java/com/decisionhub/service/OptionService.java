package com.decisionhub.service;

import com.decisionhub.entity.Decision;
import com.decisionhub.entity.Option;
import com.decisionhub.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OptionService {

    private final OptionRepository optionRepository;
    private final DecisionRepository decisionRepository;
    private final VoteRepository voteRepository;
    private final BallotRepository ballotRepository;
    private final ComparisonFactorRepository factorRepository;
    private final OptionScoreRepository scoreRepository;
    private final ProsConsRepository prosConsRepository;

    public record OptionResponse(
            UUID id,
            UUID decisionId,
            String optionText) {}

    @Transactional
    public OptionResponse addOption(
            UUID decisionId,
            String optionText,
            UUID userId) {

        Decision decision = findDecision(decisionId);

        checkOwner(decision, userId);
        checkEditable(decision);

        String text = validateText(optionText);

        checkDuplicate(decisionId, text, null);

        Option option = Option.builder()
                .decision(decision)
                .optionText(text)
                .build();

        return toResponse(optionRepository.save(option));
    }

    @Transactional(readOnly = true)
    public List<OptionResponse> getOptions(
            UUID decisionId, UUID userId) {

        Decision decision = findDecision(decisionId);

        checkAccess(decision, userId);

        return optionRepository.findByDecision_Id(decisionId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public OptionResponse getOption(
            UUID optionId, UUID userId) {

        Option option = findOption(optionId);

        checkAccess(option.getDecision(), userId);

        return toResponse(option);
    }

    @Transactional
    public OptionResponse updateOption(
            UUID optionId,
            String optionText,
            UUID userId) {

        Option option = findOption(optionId);
        Decision decision = option.getDecision();

        checkOwner(decision, userId);
        checkEditable(decision);

        String text = validateText(optionText);

        checkDuplicate(decision.getId(), text, optionId);

        option.setOptionText(text);

        return toResponse(optionRepository.save(option));
    }

    @Transactional
    public void deleteOption(
            UUID optionId, UUID userId) {

        Option option = findOption(optionId);
        Decision decision = option.getDecision();

        checkOwner(decision, userId);
        checkEditable(decision);

        if (optionRepository.countByDecision_Id(
                decision.getId()) <= 2) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "At least two options must remain");
        }

        optionRepository.delete(option);
    }

    private Decision findDecision(UUID decisionId) {

        if (decisionId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Decision ID is required");
        }

        return decisionRepository.findById(decisionId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Decision not found"));
    }

    private Option findOption(UUID optionId) {

        return optionRepository.findById(optionId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Option not found"));
    }

    private void checkOwner(
            Decision decision, UUID userId) {

        if (!userId.equals(decision.getCreatedBy())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the decision owner can modify options");
        }
    }

    private void checkAccess(
            Decision decision, UUID userId) {

        if (!"PUBLIC".equals(decision.getVisibility())
                && !userId.equals(decision.getCreatedBy())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied to private decision");
        }
    }

    private void checkEditable(Decision decision) {

        UUID decisionId = decision.getId();

        if (!"OPEN".equals(decision.getStatus())
                || (decision.getClosesAt() != null
                && !decision.getClosesAt()
                .isAfter(LocalDateTime.now()))) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Decision is closed");
        }

        if (voteRepository.countByDecision_Id(decisionId) > 0
                || ballotRepository.countByDecision_Id(decisionId) > 0) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Options cannot be modified after voting starts");
        }

        if (!factorRepository.findByDecision_Id(decisionId).isEmpty()
                || !scoreRepository.findByOption_Decision_Id(decisionId).isEmpty()
                || !prosConsRepository.findByOption_Decision_Id(decisionId).isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Options cannot be modified after comparison is saved");
        }
    }

    private String validateText(String text) {

        if (text == null || text.isBlank()
                || text.length() > 255) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Option text must contain 1 to 255 characters");
        }

        return text.trim();
    }

    private void checkDuplicate(
            UUID decisionId,
            String text,
            UUID excludedId) {

        boolean duplicate =
                optionRepository.findByDecision_Id(decisionId)
                        .stream()
                        .anyMatch(option ->
                                !option.getId().equals(excludedId)
                                && option.getOptionText()
                                .trim().equalsIgnoreCase(text));

        if (duplicate) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Duplicate options are not allowed");
        }
    }

    private OptionResponse toResponse(Option option) {

        return new OptionResponse(
                option.getId(),
                option.getDecision().getId(),
                option.getOptionText());
    }
}