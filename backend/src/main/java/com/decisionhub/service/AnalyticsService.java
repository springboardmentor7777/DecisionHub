package com.decisionhub.service;

import com.decisionhub.dto.*;
import com.decisionhub.entity.*;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.*;
import com.decisionhub.security.CommunitySecurity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class AnalyticsService {

    private static final int DEFAULT_WINDOW_DAYS = 30;
    private static final int MAX_RANGE_DAYS = 366;

    private final UserRepository userRepository;
    private final CommunityRepository communityRepository;
    private final CommunityMemberRepository communityMemberRepository;
    private final DecisionRepository decisionRepository;
    private final VoteRepository voteRepository;
    private final CommentRepository commentRepository;
    private final DiscussionRepository discussionRepository;
    private final DiscussionCommentRepository discussionCommentRepository;
    private final ReportRepository reportRepository;
    private final CommunitySecurity communitySecurity;

    public AnalyticsService(
            UserRepository userRepository,
            CommunityRepository communityRepository,
            CommunityMemberRepository communityMemberRepository,
            DecisionRepository decisionRepository,
            VoteRepository voteRepository,
            CommentRepository commentRepository,
            DiscussionRepository discussionRepository,
            DiscussionCommentRepository discussionCommentRepository,
            ReportRepository reportRepository,
            CommunitySecurity communitySecurity) {
        this.userRepository = userRepository;
        this.communityRepository = communityRepository;
        this.communityMemberRepository = communityMemberRepository;
        this.decisionRepository = decisionRepository;
        this.voteRepository = voteRepository;
        this.commentRepository = commentRepository;
        this.discussionRepository = discussionRepository;
        this.discussionCommentRepository = discussionCommentRepository;
        this.reportRepository = reportRepository;
        this.communitySecurity = communitySecurity;
    }

    @Transactional(readOnly = true)
    public PlatformAnalyticsResponse getPlatformAnalytics(
            LocalDate startDate, LocalDate endDate, Integer days) {
        DateRange range = resolveDateRange(startDate, endDate, days);
        LocalDateTime startTs = range.startTs();
        LocalDateTime endTs = range.endExclusiveTs();

        long totalUsers = userRepository.count();
        long activeUsers = totalUsers == 0 ? 0L : userRepository.countActiveUsersBetween(startTs, endTs);
        long totalCommunities = communityRepository.count();
        long totalDecisions = decisionRepository.countByIsHiddenFalse();
        long openDecisions = decisionRepository.countByIsHiddenFalseAndStatus("OPEN");
        long totalDiscussions = discussionRepository.countByIsHiddenFalse();
        long totalVotes = voteRepository.count();
        long totalDecisionComments = commentRepository.countByIsHiddenFalse();
        long totalDiscussionComments = discussionCommentRepository.countAllVisible();
        long totalComments = totalDecisionComments + totalDiscussionComments;
        long pendingReports = reportRepository.countByStatusIgnoreCase("PENDING");

        long inRangeRegistrations = userRepository.countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(startTs, endTs);
        long inRangeDecisions = decisionRepository.countByIsHiddenFalseAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(startTs, endTs);
        long inRangeDiscussions = discussionRepository.countByIsHiddenFalseAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(startTs, endTs);
        long inRangeVotes = voteRepository.countByVotedAtGreaterThanEqualAndVotedAtLessThan(startTs, endTs);
        long inRangeComments = commentRepository.countByIsHiddenFalseAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(startTs, endTs)
                + discussionCommentRepository.countAllVisibleBetween(startTs, endTs);

        Map<String, Long> usersByRole = new LinkedHashMap<>();
        for (Object[] row : userRepository.countUsersGroupedByRole()) {
            String roleName = row[0] != null ? String.valueOf(row[0]) : "UNKNOWN";
            usersByRole.put(roleName, toLong(row[1]));
        }

        Map<LocalDate, Long> regMap = toDateCountMap(userRepository.countDailyRegistrations(startTs, endTs));
        List<DailyCountPoint> regTrends = buildDailyCountSeries(range, regMap);

        Map<LocalDate, Long> decisionTrendMap = toDateCountMap(decisionRepository.countDailyDecisions(startTs, endTs));
        Map<LocalDate, Long> discussionTrendMap = toDateCountMap(discussionRepository.countDailyDiscussions(startTs, endTs));
        Map<LocalDate, Long> voteTrendMap = toDateCountMap(voteRepository.countDailyVotes(startTs, endTs));
        Map<LocalDate, Long> commentTrendMap = mergeDateCounts(
                toDateCountMap(commentRepository.countDailyComments(startTs, endTs)),
                toDateCountMap(discussionCommentRepository.countDailyDiscussionComments(startTs, endTs)));
        List<EngagementTrendPoint> engagementTrends = buildEngagementSeries(
                range, decisionTrendMap, discussionTrendMap, voteTrendMap, commentTrendMap);

        DiscussionAnalyticsResponse discussionAnalytics =
                buildDiscussionSummary(null, range, null, true, Collections.emptySet());

        return new PlatformAnalyticsResponse(
                range.start(),
                range.end(),
                totalUsers,
                activeUsers,
                totalCommunities,
                totalDecisions,
                openDecisions,
                totalDiscussions,
                totalVotes,
                totalComments,
                pendingReports,
                inRangeRegistrations,
                inRangeDecisions,
                inRangeDiscussions,
                inRangeVotes,
                inRangeComments,
                usersByRole,
                regTrends,
                engagementTrends,
                discussionAnalytics);
    }

    @Transactional(readOnly = true)
    public Page<CommunitySummaryMetric> getPlatformCommunityMetrics(Pageable pageable) {
        Page<Community> page = communityRepository.findAll(pageable);
        if (page.isEmpty()) {
            return new PageImpl<>(Collections.emptyList(), pageable, page.getTotalElements());
        }

        List<Long> communityIds = page.getContent().stream()
                .map(Community::getCommunityId)
                .toList();

        Map<Long, Long> approvedMembers = new HashMap<>();
        Map<Long, Long> pendingRequests = new HashMap<>();
        for (Object[] row : communityMemberRepository.countMembershipsByCommunityIds(communityIds)) {
            Long cid = toLong(row[0]);
            MembershipStatus status = row[1] instanceof MembershipStatus ms
                    ? ms
                    : MembershipStatus.valueOf(String.valueOf(row[1]));
            long count = toLong(row[2]);
            if (status == MembershipStatus.APPROVED) {
                approvedMembers.put(cid, count);
            } else if (status == MembershipStatus.PENDING) {
                pendingRequests.put(cid, count);
            }
        }

        Map<Long, Long> decisionsByCommunity = toIdCountMap(decisionRepository.countDecisionsByCommunityIds(communityIds));
        Map<Long, Long> discussionsByCommunity = toIdCountMap(discussionRepository.countDiscussionsByCommunityIds(communityIds));
        Map<Long, Long> votesByCommunity = toIdCountMap(voteRepository.countVotesByCommunityIds(communityIds));

        List<CommunitySummaryMetric> metrics = page.getContent().stream()
                .map(c -> {
                    Long cid = c.getCommunityId();
                    return new CommunitySummaryMetric(
                            cid,
                            c.getCommunityName(),
                            approvedMembers.getOrDefault(cid, 0L),
                            pendingRequests.getOrDefault(cid, 0L),
                            decisionsByCommunity.getOrDefault(cid, 0L),
                            discussionsByCommunity.getOrDefault(cid, 0L),
                            votesByCommunity.getOrDefault(cid, 0L));
                })
                .toList();

        return new PageImpl<>(metrics, pageable, page.getTotalElements());
    }

    @Transactional(readOnly = true)
    public CommunityAnalyticsResponse getCommunityAnalytics(
            Long communityId, LocalDate startDate, LocalDate endDate, Integer days) {
        Community community = communityRepository.findById(communityId)
                .orElseThrow(() -> new ResourceNotFoundException("Community not found"));
        communitySecurity.requireModeratorOrAdmin(communityId);

        DateRange range = resolveDateRange(startDate, endDate, days);
        LocalDateTime startTs = range.startTs();
        LocalDateTime endTs = range.endExclusiveTs();

        long memberCount = communityMemberRepository.countByCommunity_CommunityIdAndStatus(
                communityId, MembershipStatus.APPROVED);
        long pendingJoinRequests = communityMemberRepository.countByCommunity_CommunityIdAndStatus(
                communityId, MembershipStatus.PENDING);
        long moderatorCount = communityMemberRepository.countByCommunity_CommunityIdAndRoleAndStatus(
                communityId, CommunityRole.MODERATOR, MembershipStatus.APPROVED);

        long decisionCount = decisionRepository.countByCommunity_CommunityIdAndIsHiddenFalse(communityId);
        long openDecisionCount = decisionRepository.countByCommunity_CommunityIdAndIsHiddenFalseAndStatus(
                communityId, "OPEN");

        DiscussionAnalyticsResponse discussionAnalytics =
                buildDiscussionSummary(communityId, range, null, true, Collections.emptySet());
        long discussionCount = discussionAnalytics.getTotalDiscussions();

        long decisionComments = commentRepository.countVisibleByCommunityId(communityId);
        long discussionComments = discussionAnalytics.getTotalReplies();
        long commentCount = decisionComments + discussionComments;

        long voteCount = voteRepository.countByCommunityId(communityId);
        long pendingReportCount = reportRepository.countByCommunity_CommunityIdAndStatusIgnoreCase(
                communityId, "PENDING");

        long inRangeDecisions = decisionRepository
                .countByCommunity_CommunityIdAndIsHiddenFalseAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
                        communityId, startTs, endTs);
        long inRangeDiscussions = discussionRepository
                .countByCommunity_CommunityIdAndIsHiddenFalseAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
                        communityId, startTs, endTs);
        long inRangeVotes = voteRepository.countByCommunityIdBetween(communityId, startTs, endTs);
        long inRangeComments = commentRepository.countVisibleByCommunityIdBetween(communityId, startTs, endTs)
                + discussionCommentRepository.countVisibleByCommunityIdBetween(communityId, startTs, endTs);

        Map<LocalDate, Long> decisionTrendMap = toDateCountMap(
                decisionRepository.countDailyDecisionsByCommunity(communityId, startTs, endTs));
        Map<LocalDate, Long> discussionTrendMap = toDateCountMap(
                discussionRepository.countDailyDiscussionsByCommunity(communityId, startTs, endTs));
        Map<LocalDate, Long> voteTrendMap = toDateCountMap(
                voteRepository.countDailyVotesByCommunity(communityId, startTs, endTs));
        Map<LocalDate, Long> commentTrendMap = mergeDateCounts(
                toDateCountMap(commentRepository.countDailyCommentsByCommunity(communityId, startTs, endTs)),
                toDateCountMap(discussionCommentRepository.countDailyDiscussionCommentsByCommunity(
                        communityId, startTs, endTs)));
        List<EngagementTrendPoint> engagementTrends = buildEngagementSeries(
                range, decisionTrendMap, discussionTrendMap, voteTrendMap, commentTrendMap);

        return new CommunityAnalyticsResponse(
                community.getCommunityId(),
                community.getCommunityName(),
                range.start(),
                range.end(),
                memberCount,
                pendingJoinRequests,
                moderatorCount,
                decisionCount,
                openDecisionCount,
                discussionCount,
                commentCount,
                voteCount,
                pendingReportCount,
                inRangeDecisions,
                inRangeDiscussions,
                inRangeVotes,
                inRangeComments,
                discussionAnalytics,
                engagementTrends);
    }

    @Transactional(readOnly = true)
    public DiscussionAnalyticsResponse getDiscussionAnalytics(
            Long communityId, LocalDate startDate, LocalDate endDate, Integer days) {
        boolean hasExplicitDateFilter = startDate != null || endDate != null;
        DateRange range = hasExplicitDateFilter
                ? resolveDateRange(startDate, endDate, days)
                : resolveDateRange(null, null, days);

        DateRange filterRange = (hasExplicitDateFilter || days != null) ? range : null;

        if (communityId != null) {
            Community community = communityRepository.findById(communityId)
                    .orElseThrow(() -> new ResourceNotFoundException("Community not found"));
            communitySecurity.requireCommunityMemberAccess(community);
            return buildDiscussionSummary(communityId, range, filterRange, true, Collections.emptySet());
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean isAdmin = communitySecurity.isAdmin(auth);
        if (isAdmin) {
            return buildDiscussionSummary(null, range, filterRange, true, Collections.emptySet());
        }

        Set<Long> accessibleCommunityIds = new LinkedHashSet<>();
        if (auth != null && auth.getName() != null) {
            accessibleCommunityIds.addAll(
                    communityRepository.findPublicOrCreatedCommunityIds(auth.getName()));
            accessibleCommunityIds.addAll(
                    communityMemberRepository.findCommunityIdsByUserEmailAndStatus(
                            auth.getName(), MembershipStatus.APPROVED));
        }
        return buildDiscussionSummary(null, range, filterRange, false, accessibleCommunityIds);
    }

    private DiscussionAnalyticsResponse buildDiscussionSummary(
            Long communityId,
            DateRange displayRange,
            DateRange filterRange,
            boolean unrestrictedScope,
            Set<Long> accessibleCommunityIds) {

        List<Object[]> typeRows;
        Object[] discSummaryRaw;
        Object[] commentSummaryRaw;

        if (communityId != null) {
            if (filterRange != null) {
                typeRows = discussionRepository.countCommunityVisibleByTypeBetween(
                        communityId, filterRange.startTs(), filterRange.endExclusiveTs());
                discSummaryRaw = discussionRepository.summarizeCommunityVisibleBetween(
                        communityId, filterRange.startTs(), filterRange.endExclusiveTs());
                commentSummaryRaw = discussionCommentRepository.summarizeCommunityVisibleBetween(
                        communityId, filterRange.startTs(), filterRange.endExclusiveTs());
            } else {
                typeRows = discussionRepository.countCommunityVisibleByType(communityId);
                discSummaryRaw = discussionRepository.summarizeCommunityVisible(communityId);
                commentSummaryRaw = discussionCommentRepository.summarizeCommunityVisible(communityId);
            }
        } else if (unrestrictedScope) {
            if (filterRange != null) {
                typeRows = discussionRepository.countAllVisibleByTypeBetween(
                        filterRange.startTs(), filterRange.endExclusiveTs());
                discSummaryRaw = discussionRepository.summarizeAllVisibleBetween(
                        filterRange.startTs(), filterRange.endExclusiveTs());
                commentSummaryRaw = discussionCommentRepository.summarizeAllVisibleBetween(
                        filterRange.startTs(), filterRange.endExclusiveTs());
            } else {
                typeRows = discussionRepository.countAllVisibleByType();
                discSummaryRaw = discussionRepository.summarizeAllVisible();
                commentSummaryRaw = discussionCommentRepository.summarizeAllVisible();
            }
        } else if (accessibleCommunityIds.isEmpty()) {
            if (filterRange != null) {
                typeRows = discussionRepository.countStandaloneVisibleByTypeBetween(
                        filterRange.startTs(), filterRange.endExclusiveTs());
                discSummaryRaw = discussionRepository.summarizeStandaloneVisibleBetween(
                        filterRange.startTs(), filterRange.endExclusiveTs());
                commentSummaryRaw = discussionCommentRepository.summarizeStandaloneVisibleBetween(
                        filterRange.startTs(), filterRange.endExclusiveTs());
            } else {
                typeRows = discussionRepository.countStandaloneVisibleByType();
                discSummaryRaw = discussionRepository.summarizeStandaloneVisible();
                commentSummaryRaw = discussionCommentRepository.summarizeStandaloneVisible();
            }
        } else {
            if (filterRange != null) {
                typeRows = discussionRepository.countAccessibleVisibleByTypeBetween(
                        accessibleCommunityIds, filterRange.startTs(), filterRange.endExclusiveTs());
                discSummaryRaw = discussionRepository.summarizeAccessibleVisibleBetween(
                        accessibleCommunityIds, filterRange.startTs(), filterRange.endExclusiveTs());
                commentSummaryRaw = discussionCommentRepository.summarizeAccessibleVisibleBetween(
                        accessibleCommunityIds, filterRange.startTs(), filterRange.endExclusiveTs());
            } else {
                typeRows = discussionRepository.countAccessibleVisibleByType(accessibleCommunityIds);
                discSummaryRaw = discussionRepository.summarizeAccessibleVisible(accessibleCommunityIds);
                commentSummaryRaw = discussionCommentRepository.summarizeAccessibleVisible(accessibleCommunityIds);
            }
        }

        Map<String, Long> countByType = new LinkedHashMap<>();
        for (DiscussionType dt : DiscussionType.values()) {
            countByType.put(dt.name(), 0L);
        }
        for (Object[] row : typeRows) {
            if (row[0] != null) {
                countByType.put(String.valueOf(row[0]), toLong(row[1]));
            }
        }

        Object[] discSummary = unwrapAggregateRow(discSummaryRaw);
        long totalDiscussions = toLong(discSummary, 0);
        long highlightedDiscussions = toLong(discSummary, 1);
        long expertAdviceDiscussions = toLong(discSummary, 2);
        long lockedDiscussions = toLong(discSummary, 3);

        Object[] commentSummary = unwrapAggregateRow(commentSummaryRaw);
        long totalReplies = toLong(commentSummary, 0);
        long suggestionComments = toLong(commentSummary, 1);
        long expertAdviceComments = toLong(commentSummary, 2);
        long highlightedComments = toLong(commentSummary, 3);

        double avgReplies = totalDiscussions == 0
                ? 0.0
                : Math.round(((double) totalReplies / totalDiscussions) * 100.0) / 100.0;

        return new DiscussionAnalyticsResponse(
                communityId,
                displayRange.start(),
                displayRange.end(),
                totalDiscussions,
                countByType,
                totalReplies,
                suggestionComments,
                expertAdviceDiscussions,
                expertAdviceComments,
                highlightedDiscussions,
                highlightedComments,
                lockedDiscussions,
                avgReplies);
    }

    private DateRange resolveDateRange(LocalDate startDate, LocalDate endDate, Integer days) {
        LocalDate end = endDate != null ? endDate : LocalDate.now();
        LocalDate start;
        if (startDate != null) {
            start = startDate;
        } else {
            int window = (days != null) ? days : DEFAULT_WINDOW_DAYS;
            if (window < 1 || window > MAX_RANGE_DAYS) {
                throw new IllegalArgumentException("days must be between 1 and " + MAX_RANGE_DAYS);
            }
            start = end.minusDays(window - 1L);
        }

        if (start.isAfter(end)) {
            throw new IllegalArgumentException("startDate must be on or before endDate");
        }
        if (ChronoUnit.DAYS.between(start, end) > MAX_RANGE_DAYS) {
            throw new IllegalArgumentException("Date range cannot exceed " + MAX_RANGE_DAYS + " days");
        }
        return new DateRange(start, end);
    }

    private List<DailyCountPoint> buildDailyCountSeries(DateRange range, Map<LocalDate, Long> counts) {
        List<DailyCountPoint> series = new ArrayList<>();
        LocalDate current = range.start();
        while (!current.isAfter(range.end())) {
            series.add(new DailyCountPoint(current, counts.getOrDefault(current, 0L)));
            current = current.plusDays(1);
        }
        return series;
    }

    private List<EngagementTrendPoint> buildEngagementSeries(
            DateRange range,
            Map<LocalDate, Long> decisions,
            Map<LocalDate, Long> discussions,
            Map<LocalDate, Long> votes,
            Map<LocalDate, Long> comments) {
        List<EngagementTrendPoint> series = new ArrayList<>();
        LocalDate current = range.start();
        while (!current.isAfter(range.end())) {
            series.add(new EngagementTrendPoint(
                    current,
                    decisions.getOrDefault(current, 0L),
                    discussions.getOrDefault(current, 0L),
                    votes.getOrDefault(current, 0L),
                    comments.getOrDefault(current, 0L)));
            current = current.plusDays(1);
        }
        return series;
    }

    private Map<LocalDate, Long> toDateCountMap(List<Object[]> rows) {
        Map<LocalDate, Long> map = new HashMap<>();
        if (rows == null) {
            return map;
        }
        for (Object[] row : rows) {
            if (row == null || row.length < 2 || row[0] == null) {
                continue;
            }
            LocalDate date = toLocalDate(row[0]);
            if (date != null) {
                map.merge(date, toLong(row[1]), Long::sum);
            }
        }
        return map;
    }

    private Map<LocalDate, Long> mergeDateCounts(Map<LocalDate, Long> a, Map<LocalDate, Long> b) {
        Map<LocalDate, Long> merged = new HashMap<>(a);
        b.forEach((k, v) -> merged.merge(k, v, Long::sum));
        return merged;
    }

    private Map<Long, Long> toIdCountMap(List<Object[]> rows) {
        Map<Long, Long> map = new HashMap<>();
        if (rows == null) {
            return map;
        }
        for (Object[] row : rows) {
            if (row != null && row.length >= 2 && row[0] != null) {
                map.put(toLong(row[0]), toLong(row[1]));
            }
        }
        return map;
    }

    private LocalDate toLocalDate(Object value) {
        if (value instanceof LocalDate ld) {
            return ld;
        }
        if (value instanceof Date sqlDate) {
            return sqlDate.toLocalDate();
        }
        if (value instanceof Timestamp ts) {
            return ts.toLocalDateTime().toLocalDate();
        }
        if (value instanceof LocalDateTime ldt) {
            return ldt.toLocalDate();
        }
        return LocalDate.parse(String.valueOf(value));
    }

    private Object[] unwrapAggregateRow(Object[] raw) {
        if (raw == null || raw.length == 0) {
            return new Object[0];
        }
        if (raw.length == 1 && raw[0] instanceof Object[] nested) {
            return nested;
        }
        return raw;
    }

    private long toLong(Object[] row, int index) {
        if (row == null || index >= row.length) {
            return 0L;
        }
        return toLong(row[index]);
    }

    private long toLong(Object value) {
        if (value == null) {
            return 0L;
        }
        if (value instanceof Number num) {
            return num.longValue();
        }
        return Long.parseLong(String.valueOf(value));
    }

    private record DateRange(LocalDate start, LocalDate end) {
        LocalDateTime startTs() {
            return start.atStartOfDay();
        }

        LocalDateTime endExclusiveTs() {
            return end.plusDays(1).atStartOfDay();
        }
    }
}
