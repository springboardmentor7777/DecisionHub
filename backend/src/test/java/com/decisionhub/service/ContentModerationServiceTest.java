
package com.decisionhub.service;

import com.decisionhub.dto.ModerationDtos.ContentReportResponse;
import com.decisionhub.dto.ModerationDtos.CreateContentReportRequest;
import com.decisionhub.dto.ModerationDtos.ModerationAction;
import com.decisionhub.dto.ModerationDtos.ReviewContentReportRequest;
import com.decisionhub.entity.ContentReport;
import com.decisionhub.entity.DecisionBoard;
import com.decisionhub.entity.DiscussionComment;
import com.decisionhub.entity.ReportReason;
import com.decisionhub.entity.ReportStatus;
import com.decisionhub.entity.User;
import com.decisionhub.exception.BadRequestException;
import com.decisionhub.exception.DuplicateResourceException;
import com.decisionhub.exception.ForbiddenException;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.ContentReportRepository;
import com.decisionhub.repository.DiscussionCommentRepository;
import com.decisionhub.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ContentModerationServiceTest {

    @Mock
    private ContentReportRepository reportRepository;

    @Mock
    private DiscussionCommentRepository commentRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private DecisionBoardService boardService;

    @Mock
    private AuditLogService auditLogService;

    @InjectMocks
    private ContentModerationService moderationService;

    private User author;
    private User reporter;
    private User moderator;
    private DecisionBoard board;
    private DiscussionComment comment;

    @BeforeEach
    void setUp() {
        author = User.builder()
                .id(1L)
                .name("Comment Author")
                .email("author@example.com")
                .password("password")
                .build();

        reporter = User.builder()
                .id(2L)
                .name("Reporter")
                .email("reporter@example.com")
                .password("password")
                .build();

        moderator = User.builder()
                .id(3L)
                .name("Moderator")
                .email("moderator@example.com")
                .password("password")
                .build();

        board = new DecisionBoard();
        board.setId(10L);
        board.setTitle("Career Decision");

        comment = new DiscussionComment();
        comment.setId(20L);
        comment.setAuthor(author);
        comment.setDecision(board);
        comment.setText("Sample discussion comment");
    }

    @Test
    void reportCommentSuccessfully() {
        when(commentRepository.findById(20L)).thenReturn(Optional.of(comment));
        when(userRepository.findByEmail("reporter@example.com"))
                .thenReturn(Optional.of(reporter));
        when(reportRepository.existsByReportedComment_IdAndReporter_Id(20L, 2L))
                .thenReturn(false);
        when(reportRepository.save(any(ContentReport.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        CreateContentReportRequest request =
                new CreateContentReportRequest(ReportReason.SPAM, "  Suspicious content  ");

        ContentReportResponse response =
                moderationService.reportComment("reporter@example.com", 20L, request);

        assertNotNull(response);
        assertEquals(20L, response.commentId());
        assertEquals("Career Decision", response.decisionTitle());
        assertEquals("Comment Author", response.commentAuthorName());
        assertEquals("Reporter", response.reporterName());
        assertEquals(ReportReason.SPAM, response.reason());
        assertEquals("Suspicious content", response.details());

        verify(reportRepository).save(any(ContentReport.class));
    }

    @Test
    void reportCommentRejectsOwnComment() {
        when(commentRepository.findById(20L)).thenReturn(Optional.of(comment));

        assertThrows(ForbiddenException.class,
                () -> moderationService.reportComment(
                        "author@example.com",
                        20L,
                        new CreateContentReportRequest(ReportReason.SPAM, null)));

        verify(reportRepository, never()).save(any(ContentReport.class));
    }

    @Test
    void reportCommentRejectsDuplicateReport() {
        when(commentRepository.findById(20L)).thenReturn(Optional.of(comment));
        when(userRepository.findByEmail("reporter@example.com"))
                .thenReturn(Optional.of(reporter));
        when(reportRepository.existsByReportedComment_IdAndReporter_Id(20L, 2L))
                .thenReturn(true);

        assertThrows(DuplicateResourceException.class,
                () -> moderationService.reportComment(
                        "reporter@example.com",
                        20L,
                        new CreateContentReportRequest(ReportReason.SPAM, null)));

        verify(reportRepository, never()).save(any(ContentReport.class));
    }

    @Test
    void reportCommentThrowsWhenCommentDoesNotExist() {
        when(commentRepository.findById(20L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> moderationService.reportComment(
                        "reporter@example.com",
                        20L,
                        new CreateContentReportRequest(ReportReason.SPAM, null)));
    }

    @Test
    void reportCommentThrowsWhenReporterDoesNotExist() {
        when(commentRepository.findById(20L)).thenReturn(Optional.of(comment));
        when(userRepository.findByEmail("reporter@example.com"))
                .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> moderationService.reportComment(
                        "reporter@example.com",
                        20L,
                        new CreateContentReportRequest(ReportReason.SPAM, null)));
    }

    @Test
    void listReportsReturnsAllReportsWhenStatusIsNull() {
        ContentReport report = createReport();

        when(reportRepository.findAllByOrderByCreatedAtDesc())
                .thenReturn(List.of(report));

        List<ContentReportResponse> responses =
                moderationService.listReports(null);

        assertEquals(1, responses.size());
        assertEquals(ReportReason.SPAM, responses.get(0).reason());

        verify(reportRepository).findAllByOrderByCreatedAtDesc();
        verify(reportRepository, never())
                .findAllByStatusOrderByCreatedAtAsc(any());
    }

    @Test
    void listReportsFiltersByStatus() {
        ContentReport report = createReport();

        when(reportRepository.findAllByStatusOrderByCreatedAtAsc(ReportStatus.OPEN))
                .thenReturn(List.of(report));

        List<ContentReportResponse> responses =
                moderationService.listReports(ReportStatus.OPEN);

        assertEquals(1, responses.size());
        assertEquals(ReportStatus.OPEN, responses.get(0).status());

        verify(reportRepository)
                .findAllByStatusOrderByCreatedAtAsc(ReportStatus.OPEN);
    }

    @Test
    void reviewReportSuccessfullyDismissesReport() {
        ContentReport report = createReport();

        when(reportRepository.findById(30L)).thenReturn(Optional.of(report));
        when(userRepository.findByEmail("moderator@example.com"))
                .thenReturn(Optional.of(moderator));
        when(reportRepository.save(any(ContentReport.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        ReviewContentReportRequest request =
                new ReviewContentReportRequest(ModerationAction.DISMISS);

        ContentReportResponse response =
                moderationService.reviewReport("moderator@example.com", 30L, request);

        assertEquals(ReportStatus.DISMISSED, response.status());
        assertEquals("Moderator", response.reviewerName());
        assertNotNull(response.reviewedAt());

        verify(commentRepository, never()).delete(any(DiscussionComment.class));
        verify(reportRepository).save(report);
    }

    @Test
    void reviewReportSuccessfullyRemovesContent() {
        ContentReport report = createReport();

        when(reportRepository.findById(30L)).thenReturn(Optional.of(report));
        when(userRepository.findByEmail("moderator@example.com"))
                .thenReturn(Optional.of(moderator));
        when(reportRepository.save(any(ContentReport.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        ReviewContentReportRequest request =
                new ReviewContentReportRequest(ModerationAction.REMOVE_CONTENT);

        ContentReportResponse response =
                moderationService.reviewReport("moderator@example.com", 30L, request);

        assertEquals(ReportStatus.REMOVED, response.status());
        assertNull(response.commentId());
        assertEquals("Moderator", response.reviewerName());

        verify(commentRepository).delete(comment);
        assertNull(report.getReportedComment());
        verify(reportRepository).save(report);
    }

    @Test
    void reviewReportRejectsAlreadyReviewedReport() {
        ContentReport report = createReport();
        report.setStatus(ReportStatus.DISMISSED);

        when(reportRepository.findById(30L)).thenReturn(Optional.of(report));

        assertThrows(BadRequestException.class,
                () -> moderationService.reviewReport(
                        "moderator@example.com",
                        30L,
                        new ReviewContentReportRequest(ModerationAction.DISMISS)));

        verify(reportRepository, never()).save(any(ContentReport.class));
    }

    @Test
    void reviewReportThrowsWhenReportDoesNotExist() {
        when(reportRepository.findById(30L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> moderationService.reviewReport(
                        "moderator@example.com",
                        30L,
                        new ReviewContentReportRequest(ModerationAction.DISMISS)));
    }

    private ContentReport createReport() {
        ContentReport report = new ContentReport();
        report.setId(30L);
        report.setReportedComment(comment);
        report.setReporter(reporter);
        report.setDecisionTitle("Career Decision");
        report.setCommentAuthorName("Comment Author");
        report.setCommentText("Sample discussion comment");
        report.setReason(ReportReason.SPAM);
        report.setDetails("Suspicious content");
        report.setStatus(ReportStatus.OPEN);
        return report;
    }
}
