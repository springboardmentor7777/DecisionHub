
package com.decisionhub.service;

import com.decisionhub.dto.AnalyticsDtos.AnalyticsSummary;
import com.decisionhub.dto.AnalyticsDtos.DecisionTrend;
import com.decisionhub.repository.CommunityMembershipRepository;
import com.decisionhub.repository.CommunityRepository;
import com.decisionhub.repository.DecisionBoardRepository;
import com.decisionhub.repository.DiscussionCommentRepository;
import com.decisionhub.repository.PollRepository;
import com.decisionhub.repository.PollVoteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.YearMonth;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AnalyticsService {
    private final DecisionBoardRepository boardRepository;
    private final PollRepository pollRepository;
    private final PollVoteRepository voteRepository;
    private final DiscussionCommentRepository commentRepository;
    private final CommunityRepository communityRepository;
    private final CommunityMembershipRepository membershipRepository;

    @Transactional(readOnly = true)
    public AnalyticsSummary summary(String email) {
        return new AnalyticsSummary(
                boardRepository.countByCreatedBy_Email(email),
                boardRepository.countByCreatedBy_EmailAndStatusIgnoreCase(email, "ACTIVE"),
                pollRepository.countByCreatedBy_Email(email),
                pollRepository.countByCreatedBy_EmailAndActiveTrue(email),
                voteRepository.countByPollCreatorEmail(email),
                commentRepository.countByDecision_CreatedBy_Email(email),
                communityRepository.countByCreatedBy_Email(email),
                membershipRepository.countByUser_Email(email));
    }

    @Transactional(readOnly = true)
    public List<DecisionTrend> monthlyDecisionTrends(String email) {
        return boardRepository.findMonthlyDecisionTrends(email)
                .stream()
                .map(row -> new DecisionTrend(
                        YearMonth.parse((String) row[0]),
                        ((Number) row[1]).longValue()))
                .toList();
    }
}
