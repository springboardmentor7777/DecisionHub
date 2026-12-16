package com.decisionhub.service;
import com.decisionhub.entity.CommunityMembership;
import com.decisionhub.entity.CommunityRole;
import com.decisionhub.entity.Role;
import com.decisionhub.repository.CommunityMembershipRepository;
import com.decisionhub.dto.DiscussionDtos.CommentResponse;
import com.decisionhub.dto.DiscussionDtos.CreateCommentRequest;
import com.decisionhub.entity.DecisionBoard;
import com.decisionhub.entity.DiscussionComment;
import com.decisionhub.entity.User;
import com.decisionhub.exception.ForbiddenException;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.DiscussionCommentRepository;
import com.decisionhub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class DiscussionService {
    private final DiscussionCommentRepository commentRepository;
    private final UserRepository userRepository;
    private final DecisionBoardService boardService;
    private final NotificationService notificationService;
    private final CommunityMembershipRepository membershipRepository;
    @Transactional(readOnly = true)
    public List<CommentResponse> list(String email, Long decisionId) {
        boardService.accessibleBoard(email, decisionId);
        return commentRepository
        .findAllByDecisionIdAndParentIsNullOrderByCreatedAtAsc(decisionId)
                .stream().map(CommentResponse::from).toList();
    }

    @Transactional
    public CommentResponse create(String email, Long decisionId, CreateCommentRequest request) {
        DecisionBoard board = boardService.accessibleBoard(email, decisionId);
        User author = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        DiscussionComment parent = null;
        if (request.parentCommentId() != null) {
            parent = commentRepository.findByIdAndDecisionId(request.parentCommentId(), decisionId)
                    .orElseThrow(() -> new ResourceNotFoundException("Parent comment not found"));
        }

        DiscussionComment comment = new DiscussionComment();
        comment.setDecision(board);
        comment.setAuthor(author);
        comment.setParent(parent);
        comment.setText(request.text().trim());
        DiscussionComment saved = commentRepository.save(comment);

        if (!board.getCreatedBy().getId().equals(author.getId())) {
            notificationService.create(
                    board.getCreatedBy(),
                    "New discussion comment",
                    author.getName() + " commented on " + board.getTitle(),
                    "DISCUSSION");
        }
        if (parent != null
                && !parent.getAuthor().getId().equals(author.getId())
                && !parent.getAuthor().getId().equals(board.getCreatedBy().getId())) {
            notificationService.create(
                    parent.getAuthor(),
                    "New reply",
                    author.getName() + " replied to your comment on " + board.getTitle(),
                    "DISCUSSION");
        }
        return CommentResponse.from(saved);
    }
    @Transactional
public CommentResponse update(
        String email,
        Long decisionId,
        Long commentId,
        CreateCommentRequest request) {

    boardService.accessibleBoard(email, decisionId);

    DiscussionComment comment = commentRepository
            .findByIdAndDecisionId(commentId, decisionId)
            .orElseThrow(() ->
                    new ResourceNotFoundException("Comment not found"));

    if (!comment.getAuthor().getEmail().equals(email)) {
        throw new ForbiddenException(
                "Only the comment author can edit it");
    }

    comment.setText(request.text().trim());

    return CommentResponse.from(commentRepository.save(comment));
}
@Transactional
public CommentResponse updateExpertAdvice(
        String email,
        Long decisionId,
        Long commentId,
        boolean expertAdvice) {

    DecisionBoard board = boardService.accessibleBoard(email, decisionId);

    User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new ResourceNotFoundException("User not found"));

    requireExpertAdvicePermission(user, board);

    DiscussionComment comment = commentRepository
            .findByIdAndDecisionId(commentId, decisionId)
            .orElseThrow(() -> new ResourceNotFoundException("Comment not found"));

    comment.setExpertAdvice(expertAdvice);

    return CommentResponse.from(commentRepository.save(comment));
}

private void requireExpertAdvicePermission(User user, DecisionBoard board) {

    if (user.getRole() == Role.ADMIN) {
        return;
    }

    if (board.getCreatedBy().getId().equals(user.getId())) {
        return;
    }

    if (board.getCommunity() != null) {
        CommunityMembership membership = membershipRepository
                .findByCommunityIdAndUserId(
                        board.getCommunity().getId(), user.getId())
                .orElse(null);

        if (membership != null &&
                (membership.getRole() == CommunityRole.MODERATOR ||
                 membership.getRole() == CommunityRole.OWNER)) {
            return;
        }
    }

    throw new ForbiddenException(
            "Only the decision owner, community moderator or admin can update expert advice");
}
    @Transactional
    public void delete(String email, Long decisionId, Long commentId) {
        DecisionBoard board = boardService.accessibleBoard(email, decisionId);
        DiscussionComment comment = commentRepository.findByIdAndDecisionId(commentId, decisionId)
                .orElseThrow(() -> new ResourceNotFoundException("Comment not found"));
        boolean isAuthor = comment.getAuthor().getEmail().equals(email);
        boolean isBoardOwner = board.getCreatedBy().getEmail().equals(email);
        if (!isAuthor && !isBoardOwner) {
            throw new ForbiddenException("Only the comment author or decision owner can delete it");
        }
        commentRepository.delete(comment);
    }
}
