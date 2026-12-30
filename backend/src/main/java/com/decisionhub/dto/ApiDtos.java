package com.decisionhub.dto;

import com.decisionhub.entity.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class ApiDtos {
    private ApiDtos() {}

    public record RegisterRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 8, max = 72) String password,
            @NotBlank @Size(max = 80) String displayName) {}

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}
    public record AuthResponse(String token, Long id, String email, String displayName, Role role) {}
    public record ProfileUpdateRequest(@NotBlank @Size(max = 80) String displayName,
                                       @Size(max = 1000) String bio,
                                       @Size(max = 500) String interests) {}
    public record PasswordChangeRequest(@NotBlank String currentPassword,
                                        @NotBlank @Size(min = 8, max = 72) String newPassword) {}
    public record ProfileResponse(Long id, String email, String displayName, Role role,
                                  String bio, String interests, Instant createdAt) {}
    public record UserRoleUpdateRequest(@NotNull Role role) {}
    public record UserRoleResponse(Long id, String email, Role role) {}
    public record AdminUserResponse(Long id, String email, String displayName, Role role, boolean enabled,
                                    Instant createdAt) {}
    public record UserStatusRequest(@NotNull Boolean enabled) {}
    public record UserStatusResponse(Long id, String email, boolean enabled) {}
    public record AuditLogResponse(Long id, String actorEmail, String action, String targetType,
                                   Long targetId, String details, Instant createdAt,
                                   String severity, String module, String ipAddress) {}
    public record ModerationCommentResponse(Long id, Long boardId, String boardTitle, Long parentId,
                                            Long authorId, String authorName, String content, Instant createdAt) {}

    public record OptionRequest(@NotBlank @Size(max = 160) String name,
                                @Size(max = 2000) String description,
                                @Size(max = 3000) String pros,
                                @Size(max = 3000) String cons,
                                @Min(0) @Max(100) Integer score) {}

    public record CreateBoardRequest(
            @NotBlank @Size(max = 160) String title,
            @Size(max = 3000) String description,
            @NotBlank @Size(max = 80) String category,
            @NotNull BoardVisibility visibility,
            @NotNull PollType pollType,
            @NotEmpty @Size(min = 2, max = 20) List<@Valid OptionRequest> options,
            Long communityId) {}

    public record UpdateBoardRequest(
            @NotBlank @Size(max = 160) String title,
            @Size(max = 3000) String description,
            @NotBlank @Size(max = 80) String category,
            @NotNull BoardVisibility visibility,
            @NotNull PollType pollType) {}

    public record OptionResponse(Long id, String name, String description, String pros, String cons, Integer score) {}
    public record BoardResponse(Long id, String title, String description, String category,
                                BoardVisibility visibility, PollType pollType, Long ownerId,
                                String ownerName, Instant createdAt, List<OptionResponse> options,
                                Long communityId, String communityName) {}

    public record VoteRequest(@NotNull Long optionId, @Min(1) @Max(5) Integer rating, boolean anonymous) {}
    /** Per-option result. averageRating is only set for RATING polls. */
    public record OptionResult(Long optionId, String name, long votes, double percentage, Double averageRating) {}
    public record VoteResponse(Long boardId, PollType pollType, long totalVotes, long totalVoters,
                               Map<Long, Long> votesByOption, List<OptionResult> options) {}
    public record MyVoteResponse(Long optionId, Integer rating, boolean anonymous, Instant createdAt) {}
    public record MyVotesResponse(Long boardId, boolean hasVoted, List<MyVoteResponse> votes) {}
    /** voterId and voterName are null when the vote was cast anonymously. */
    public record VoterResponse(Long optionId, String optionName, Integer rating, boolean anonymous,
                                Long voterId, String voterName, Instant votedAt) {}
    public record CommentRequest(@NotBlank @Size(max = 3000) String content, Long parentId) {}
    public record CommentResponse(Long id, Long boardId, Long parentId, Long authorId,
                                  String authorName, String content, Instant createdAt,
                                  List<CommentResponse> replies) {}

    public record CreateCommunityRequest(@NotBlank @Size(max = 100) String name,
                                         @Size(max = 2000) String description,
                                         @NotNull CommunityCategory category) {}
    public record CommunityResponse(Long id, String name, String description, CommunityCategory category,
                                    Long ownerId, String ownerName, long memberCount, Instant createdAt,
                                    boolean member) {}
    public record CommunityMemberResponse(Long userId, String displayName, Role role, Instant joinedAt) {}
    public record UpdateCommunityRequest(@NotBlank @Size(max = 100) String name,
                                         @Size(max = 2000) String description,
                                         @NotNull CommunityCategory category) {}
    public record AssignCommunityRequest(@NotNull Long communityId) {}

    // ---- comparison and scoring ----
    /** weight is 1-10 (importance) and defaults to 5 when omitted. */
    public record CriterionRequest(
            @NotBlank @Size(max = 80) String name,
            @Min(1) @Max(10) Integer weight,
            @NotNull CriterionType type) {}
    public record CriterionResponse(Long id, String name, int weight, CriterionType type) {}
    /** value is 1-10; send null to clear an existing rating. */
    public record RatingEntry(@NotNull Long criterionId, @Min(1) @Max(10) Integer value) {}
    public record RatingsRequest(@NotNull @Size(max = 50) List<@Valid RatingEntry> ratings) {}
    public record CriterionScore(Long criterionId, String name, CriterionType type, int weight,
                                 Integer rating, Double points) {}
    public record OptionComparison(Long optionId, String name, Integer rank, Double score, int ratedCriteria,
                                   boolean complete, List<String> pros, List<String> cons, Integer manualScore,
                                   List<CriterionScore> breakdown) {}
    public record ComparisonResponse(Long boardId, boolean complete, List<CriterionResponse> criteria,
                                     List<OptionComparison> options) {}
    // ---- content reports ----
    public record CreateReportRequest(@NotNull ReportTargetType targetType, @NotNull Long targetId,
                                      @NotNull ReportReason reason, @Size(max = 1000) String details) {}
    /** status must be RESOLVED or DISMISSED. */
    public record ReportDecisionRequest(@NotNull ReportStatus status, @Size(max = 500) String note) {}
    /** boardId is the board the content is on (or the board itself); targetSummary is a snapshot kept after removal. */
    public record ReportResponse(Long id, ReportTargetType targetType, Long targetId, Long boardId,
                                 String targetSummary, ReportReason reason, String details,
                                 ReportStatus status, Long reporterId, String reporterName,
                                 Instant createdAt, String reviewedBy, Instant reviewedAt, String reviewNote) {}
    public record NotificationResponse(Long id, String message, String link, boolean read, Instant createdAt) {}

    public record DashboardResponse(long activeDecisions, long votesCast, long communityMemberships,
                                    Map<String, Long> popularCategories) {}
}