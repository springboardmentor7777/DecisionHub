package com.decisionhub.service;

import com.decisionhub.dto.DecisionRequest;
import com.decisionhub.dto.DecisionResponse;
import com.decisionhub.entity.Decision;
import com.decisionhub.entity.Option;
import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.repository.OptionRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class DecisionService {

    private final DecisionRepository decisionRepository;
    private final OptionRepository optionRepository;
    private final Inbox inbox;

    private static final Set<String> VALID_POLL_TYPES =
            Set.of(
                    "SINGLE_CHOICE",
                    "MULTIPLE_CHOICE",
                    "RATING_BASED"
            );

    // Preserve existing teammate method
    @Transactional
    public Decision createDecision(
            String title,
            String description,
            String pollType,
            UUID userId,
            LocalDateTime closesAt) {

        Decision decision = Decision.builder()
                .title(title)
                .description(description)
                .pollType(resolvePollType(pollType))
                .status("OPEN")
                .visibility("PRIVATE")
                .anonymous(false)
                .createdBy(userId)
                .closesAt(closesAt)
                .build();

        return decisionRepository.save(decision);
    }

    // Create decision with voting settings
    @Transactional
    public DecisionResponse createDecision(
            DecisionRequest request, UUID userId) {

        validateOptions(request.options());

        if (request.communityId() != null && !decisionRepository.isMember(request.communityId(), userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Join this community first");
        }
        Decision decision = Decision.builder()
                .communityId(request.communityId())
                .closesAt(request.closesAt() == null ? null :
                        request.closesAt().withOffsetSameInstant(java.time.ZoneOffset.UTC).toLocalDateTime())
                .title(request.title().trim())
                .visibility(request.visibility())
                .pollType(resolvePollType(request.pollType()))
                .anonymous(Boolean.TRUE.equals(request.anonymous()))
                .status("OPEN")
                .createdBy(userId)
                .build();

        decision = decisionRepository.save(decision);

        saveOptions(decision, request.options());
        inbox.announce(decision, "NEW_POLL", "New community poll");

        return toResponse(decision, userId);
    }

    // Include community boards while the viewer is a member
    @Transactional(readOnly = true)
    public List<DecisionResponse> getDecisions(UUID userId) {

        List<Decision> decisions = decisionRepository.findReadable(userId);

        // Load every option at once instead of one query per decision
        Map<UUID, List<Option>> optionsByDecision =
                optionRepository.findByDecision_IdIn(
                                decisions.stream().map(Decision::getId).toList())
                        .stream()
                        .collect(Collectors.groupingBy(
                                option -> option.getDecision().getId()));

        return decisions.stream()
                .map(decision -> toResponse(decision, userId,
                        optionsByDecision.getOrDefault(decision.getId(), List.of())))
                .toList();
    }

    // View single decision
    @Transactional(readOnly = true)
    public DecisionResponse getDecision(
            UUID decisionId, UUID userId) {

        Decision decision = findDecision(decisionId);

        if (!BoardAccess.canRead(decisionRepository, decision, userId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied");
        }

        return toResponse(decision, userId);
    }

    // Update decision
    @Transactional
    public DecisionResponse updateDecision(
            UUID decisionId,
            DecisionRequest request,
            UUID userId) {

        Decision decision = findDecision(decisionId);

        checkOwner(decision, userId);
        validateOptions(request.options());

        List<String> existingOptions =
                optionRepository.findByDecision_Id(decisionId)
                        .stream()
                        .map(Option::getOptionText)
                        .sorted()
                        .toList();

        List<String> requestedOptions =
                request.options()
                        .stream()
                        .map(String::trim)
                        .sorted()
                        .toList();

        if (!existingOptions.equals(requestedOptions)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Changing existing options is not supported yet");
        }

        // Protect existing voting type
        if (request.pollType() != null
                && !resolvePollType(request.pollType())
                .equals(resolvePollType(decision.getPollType()))) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Voting type cannot be changed after creation");
        }

        // Protect anonymous voting setting
        if (request.anonymous() != null
                && request.anonymous() != decision.isAnonymous()) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Anonymous setting cannot be changed after creation");
        }

        decision.setTitle(request.title().trim());
        decision.setVisibility(request.visibility());
        inbox.announce(decision, "DECISION_UPDATED", "Decision updated");

        decisionRepository.save(decision);

        return toResponse(decision, userId);
    }

    // Delete decision
    @Transactional
    public void deleteDecision(
            UUID decisionId, UUID userId) {

        Decision decision = findDecision(decisionId);

        checkOwner(decision, userId);

        decisionRepository.delete(decision);
    }

    // Find decision
    private Decision findDecision(UUID decisionId) {

        return decisionRepository.findById(decisionId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Decision not found"));
    }

    // Ownership validation
    private void checkOwner(
            Decision decision, UUID userId) {

        if (!userId.equals(decision.getCreatedBy())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the owner can modify this decision");
        }
    }

    // Validate voting type
    private String resolvePollType(String pollType) {

        if (pollType == null) {
            return "SINGLE_CHOICE";
        }

        if (!VALID_POLL_TYPES.contains(pollType)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid voting type");
        }

        return pollType;
    }

    // Validate decision options
    private void validateOptions(List<String> options) {

        if (options == null || options.size() < 2) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "At least two options are required");
        }

        if (options.stream().anyMatch(
                value -> value == null
                        || value.isBlank()
                        || value.length() > 255)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid option text");
        }

        long uniqueCount = options.stream()
                .map(String::trim)
                .map(value -> value.toLowerCase(Locale.ROOT))
                .distinct()
                .count();

        if (uniqueCount != options.size()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Duplicate options are not allowed");
        }
    }

    // Save decision options
    private void saveOptions(
            Decision decision, List<String> options) {

        for (String text : options) {

            Option option = Option.builder()
                    .decision(decision)
                    .optionText(text.trim())
                    .build();

            optionRepository.save(option);
        }
    }

    // Convert entity into API response
    private DecisionResponse toResponse(
            Decision decision, UUID userId) {

        return toResponse(decision, userId,
                optionRepository.findByDecision_Id(decision.getId()));
    }

    private DecisionResponse toResponse(
            Decision decision, UUID userId, List<Option> decisionOptions) {

        List<DecisionResponse.OptionResponse> options =
                decisionOptions
                        .stream()
                        .map(option ->
                                new DecisionResponse.OptionResponse(
                                        option.getId(),
                                        option.getOptionText()))
                        .toList();

        return new DecisionResponse(
                decision.getId(),
                decision.getTitle(),
                decision.getVisibility(),
                options,
                decision.getCreatedBy(),
                userId.equals(decision.getCreatedBy()),
                resolvePollType(decision.getPollType()),
                decision.isAnonymous(),
                decision.getCommunityId(),
                decision.getClosesAt() == null ? null : decision.getClosesAt().atOffset(java.time.ZoneOffset.UTC),
                decision.getStatus()
        );
    }
}