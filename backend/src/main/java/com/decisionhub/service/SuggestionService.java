
package com.decisionhub.service;

import com.decisionhub.dto.SuggestionDtos.*;
import com.decisionhub.entity.*;
import com.decisionhub.exception.BadRequestException;
import com.decisionhub.exception.ForbiddenException;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class SuggestionService {

    private final SuggestionRepository suggestionRepository;
    private final UserRepository userRepository;
    private final CommunityMembershipRepository membershipRepository;
    private final DecisionBoardService boardService;
    private final NotificationService notificationService;
    private final DecisionBoardRepository boardRepository;
    @Transactional
    public SuggestionResponse create(
            String email, Long decisionId, CreateSuggestionRequest request) {

        DecisionBoard board = boardRepository.findById(decisionId)
        .orElseThrow(() ->
                new ResourceNotFoundException("Decision board not found"));

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Suggestion suggestion = new Suggestion();
        suggestion.setDecision(board);
        suggestion.setUser(user);
        suggestion.setTitle(request.title().trim());
        suggestion.setDescription(request.description().trim());
        suggestion.setStatus("PENDING");

        Suggestion saved = suggestionRepository.save(suggestion);

        if (!board.getCreatedBy().getId().equals(user.getId())) {
            notificationService.create(
                    board.getCreatedBy(),
                    "New suggestion received",
                    user.getName() + " submitted a suggestion for " + board.getTitle(),
                    "SUGGESTION"
            );
        }

        return SuggestionResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<SuggestionResponse> list(String email, Long decisionId) {
        boardService.accessibleBoard(email, decisionId);

        return suggestionRepository
                .findAllByDecisionIdOrderByCreatedAtDesc(decisionId)
                .stream()
                .map(SuggestionResponse::from)
                .toList();
    }

    @Transactional
    public SuggestionResponse review(
            String email, Long decisionId, Long suggestionId,
            UpdateSuggestionStatusRequest request) {

        DecisionBoard board = boardRepository.findById(decisionId)
        .orElseThrow(() ->
                new ResourceNotFoundException("Decision board not found"));

        User reviewer = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        requireReviewPermission(reviewer, board);

        String status = request.status().trim().toUpperCase();

        if (!status.equals("ACCEPTED") && !status.equals("REJECTED")) {
            throw new BadRequestException(
                    "Status must be ACCEPTED or REJECTED");
        }

        Suggestion suggestion = suggestionRepository
                .findByIdAndDecisionId(suggestionId, decisionId)
                .orElseThrow(() -> new ResourceNotFoundException("Suggestion not found"));

        if (!suggestion.getStatus().equals("PENDING")) {
            throw new BadRequestException("Suggestion has already been reviewed");
        }

        suggestion.setStatus(status);

        Suggestion saved = suggestionRepository.save(suggestion);

        notificationService.create(
                suggestion.getUser(),
                "Suggestion reviewed",
                "Your suggestion '" + suggestion.getTitle()
                        + "' was " + status.toLowerCase(),
                "SUGGESTION"
        );

        return SuggestionResponse.from(saved);
    }

    private void requireReviewPermission(User reviewer, DecisionBoard board) {

        if (reviewer.getRole() == Role.ADMIN) {
            return;
        }

        if (board.getCreatedBy().getId().equals(reviewer.getId())) {
            return;
        }

        if (board.getCommunity() != null) {
            CommunityMembership membership = membershipRepository
                    .findByCommunityIdAndUserId(
                            board.getCommunity().getId(), reviewer.getId())
                    .orElse(null);

            if (membership != null &&
                    (membership.getRole() == CommunityRole.MODERATOR ||
                     membership.getRole() == CommunityRole.OWNER)) {
                return;
            }
        }

        throw new ForbiddenException(
                "Only the decision owner, community moderator or admin can review suggestions");
    }
}
