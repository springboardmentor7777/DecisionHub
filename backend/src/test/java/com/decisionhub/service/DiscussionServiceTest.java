
package com.decisionhub.service;
import com.decisionhub.repository.CommunityMembershipRepository;
import com.decisionhub.dto.DiscussionDtos.CommentResponse;
import com.decisionhub.dto.DiscussionDtos.CreateCommentRequest;
import com.decisionhub.entity.DecisionBoard;
import com.decisionhub.entity.DiscussionComment;
import com.decisionhub.entity.User;
import com.decisionhub.exception.ForbiddenException;
import com.decisionhub.repository.DiscussionCommentRepository;
import com.decisionhub.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import com.decisionhub.entity.Role;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DiscussionServiceTest {

    private DiscussionCommentRepository commentRepository;
    private UserRepository userRepository;
    private DecisionBoardService boardService;
    private NotificationService notificationService;
    private DiscussionService service;
    private CommunityMembershipRepository membershipRepository;
    private User owner;
    private User author;
    private User parentAuthor;
    private DecisionBoard board;

    @BeforeEach
    void setUp() {
        commentRepository = mock(DiscussionCommentRepository.class);
        userRepository = mock(UserRepository.class);
        boardService = mock(DecisionBoardService.class);
        notificationService = mock(NotificationService.class);
        membershipRepository = mock(CommunityMembershipRepository.class);
        service = new DiscussionService(
        commentRepository,
        userRepository,
        boardService,
        notificationService,
        membershipRepository
);

        owner = user(1L, "Owner", "owner@example.com");
        author = user(2L, "Author", "author@example.com");
        parentAuthor = user(3L, "Parent Author", "parent@example.com");

        board = new DecisionBoard();
        board.setId(10L);
        board.setTitle("Laptop Decision");
        board.setCreatedBy(owner);

        when(boardService.accessibleBoard("author@example.com", 10L))
                .thenReturn(board);
    }

    @Test
    void listsTopLevelCommentsWithNestedReplies() {
        DiscussionComment parent = comment(100L, board, author, null, "Parent");
        DiscussionComment reply = comment(101L, board, parentAuthor, parent, "Reply");

        parent.getReplies().add(reply);

        when(commentRepository
                .findAllByDecisionIdAndParentIsNullOrderByCreatedAtAsc(10L))
                .thenReturn(List.of(parent));

        List<CommentResponse> result =
                service.list("author@example.com", 10L);

        assertEquals(1, result.size());
        assertEquals("Parent", result.get(0).text());
        assertEquals(1, result.get(0).replies().size());
        assertEquals("Reply", result.get(0).replies().get(0).text());
    }

    @Test
    void createsCommentAndNotifiesDecisionOwner() {
        when(userRepository.findByEmail("author@example.com"))
                .thenReturn(Optional.of(author));

        when(commentRepository.save(any(DiscussionComment.class)))
                .thenAnswer(invocation -> {
                    DiscussionComment saved = invocation.getArgument(0);
                    saved.setId(200L);
                    return saved;
                });

        CommentResponse result = service.create(
                "author@example.com",
                10L,
                new CreateCommentRequest("  Good decision  ", null)
        );

        assertEquals("Good decision", result.text());
        assertEquals(10L, result.decisionId());

        verify(notificationService).create(
                eq(owner),
                eq("New discussion comment"),
                contains("Author commented"),
                eq("DISCUSSION")
        );
    }

    @Test
    void createsReplyAndNotifiesParentAuthorAndBoardOwner() {
        DiscussionComment parent =
                comment(100L, board, parentAuthor, null, "Original comment");

        when(userRepository.findByEmail("author@example.com"))
                .thenReturn(Optional.of(author));

        when(commentRepository.findByIdAndDecisionId(100L, 10L))
                .thenReturn(Optional.of(parent));

        when(commentRepository.save(any(DiscussionComment.class)))
                .thenAnswer(invocation -> {
                    DiscussionComment saved = invocation.getArgument(0);
                    saved.setId(201L);
                    return saved;
                });

        CommentResponse result = service.create(
                "author@example.com",
                10L,
                new CreateCommentRequest("My reply", 100L)
        );

        assertEquals("My reply", result.text());
        assertEquals(100L, result.parentCommentId());

        verify(notificationService).create(
                eq(owner),
                eq("New discussion comment"),
                anyString(),
                eq("DISCUSSION")
        );

        verify(notificationService).create(
                eq(parentAuthor),
                eq("New reply"),
                anyString(),
                eq("DISCUSSION")
        );
    }

    @Test
    void doesNotNotifyWhenBoardOwnerCommentsOnOwnBoard() {
        when(boardService.accessibleBoard("owner@example.com", 10L))
                .thenReturn(board);

        when(userRepository.findByEmail("owner@example.com"))
                .thenReturn(Optional.of(owner));

        when(commentRepository.save(any(DiscussionComment.class)))
                .thenAnswer(invocation -> {
                    DiscussionComment saved = invocation.getArgument(0);
                    saved.setId(202L);
                    return saved;
                });

        service.create(
                "owner@example.com",
                10L,
                new CreateCommentRequest("My own comment", null)
        );

        verify(notificationService, never())
                .create(any(), anyString(), anyString(), anyString());
    }

    @Test
    void rejectsEditingAnotherUsersComment() {
        DiscussionComment comment =
                comment(100L, board, parentAuthor, null, "Original");

        when(commentRepository.findByIdAndDecisionId(100L, 10L))
                .thenReturn(Optional.of(comment));

        assertThrows(ForbiddenException.class, () ->
                service.update(
                        "author@example.com",
                        10L,
                        100L,
                        new CreateCommentRequest("Updated", null)
                ));

        verify(commentRepository, never()).save(any());
    }

    @Test
    void rejectsDeletingAnotherUsersCommentWhenNotBoardOwner() {
        DiscussionComment comment =
                comment(100L, board, parentAuthor, null, "Original");

        when(commentRepository.findByIdAndDecisionId(100L, 10L))
                .thenReturn(Optional.of(comment));

        assertThrows(ForbiddenException.class, () ->
                service.delete(
                        "author@example.com",
                        10L,
                        100L
                ));

        verify(commentRepository, never()).delete(any());
    }
    @Test
void adminCanMarkCommentAsExpertAdvice() {
    User admin = user(4L, "Admin", "admin@example.com");
    admin.setRole(Role.ADMIN);

    DiscussionComment comment =
            comment(100L, board, author, null, "Helpful advice");

    when(userRepository.findByEmail("admin@example.com"))
            .thenReturn(Optional.of(admin));
    when(commentRepository.findByIdAndDecisionId(100L, 10L))
            .thenReturn(Optional.of(comment));
    when(commentRepository.save(any(DiscussionComment.class)))
            .thenAnswer(invocation -> invocation.getArgument(0));

    CommentResponse result = service.updateExpertAdvice(
            "admin@example.com", 10L, 100L, true);

    assertTrue(result.expertAdvice());
}

@Test
void boardOwnerCanMarkCommentAsExpertAdvice() {
    owner.setRole(Role.USER);

    DiscussionComment comment =
            comment(100L, board, author, null, "Helpful advice");

    when(boardService.accessibleBoard("owner@example.com", 10L))
            .thenReturn(board);
    when(userRepository.findByEmail("owner@example.com"))
            .thenReturn(Optional.of(owner));
    when(commentRepository.findByIdAndDecisionId(100L, 10L))
            .thenReturn(Optional.of(comment));
    when(commentRepository.save(any(DiscussionComment.class)))
            .thenAnswer(invocation -> invocation.getArgument(0));

    CommentResponse result = service.updateExpertAdvice(
            "owner@example.com", 10L, 100L, true);

    assertTrue(result.expertAdvice());
}

@Test
void normalUserCannotMarkCommentAsExpertAdvice() {
    author.setRole(Role.USER);

    when(userRepository.findByEmail("author@example.com"))
            .thenReturn(Optional.of(author));

    assertThrows(ForbiddenException.class, () ->
            service.updateExpertAdvice(
                    "author@example.com", 10L, 100L, true));

    verify(commentRepository, never()).save(any());
}
    private static User user(Long id, String name, String email) {
        User user = new User();
        user.setId(id);
        user.setName(name);
        user.setEmail(email);
        return user;
    }

    private static DiscussionComment comment(
            Long id,
            DecisionBoard board,
            User author,
            DiscussionComment parent,
            String text) {

        DiscussionComment comment = new DiscussionComment();
        comment.setId(id);
        comment.setDecision(board);
        comment.setAuthor(author);
        comment.setParent(parent);
        comment.setText(text);

        return comment;
    }
}
