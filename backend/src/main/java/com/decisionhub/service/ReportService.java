package com.decisionhub.service;

import com.decisionhub.dto.PollDtos.PollResults;
import com.decisionhub.dto.ReportDtos.DecisionReport;
import com.decisionhub.dto.ReportDtos.PollOptionReport;
import com.decisionhub.dto.ReportDtos.PollReport;
import com.decisionhub.entity.DecisionBoard;
import com.decisionhub.entity.Poll;
import com.decisionhub.repository.DiscussionCommentRepository;
import com.decisionhub.repository.PollRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReportService {
    private final DecisionBoardService boardService;
    private final PollRepository pollRepository;
    private final DiscussionCommentRepository commentRepository;
    private final PollService pollService;

    @Transactional(readOnly = true)
    public DecisionReport generate(String email, Long decisionId) {
        DecisionBoard board = boardService.accessibleBoard(email, decisionId);
        List<PollReport> polls = pollRepository.findAllByBoardIdOrderByCreatedAtDesc(decisionId)
                .stream()
                .map(poll -> toPollReport(email, poll))
                .toList();
        long totalVotes = polls.stream().mapToLong(PollReport::totalVotes).sum();

        return new DecisionReport(
                board.getId(),
                board.getTitle(),
                board.getDescription(),
                board.getCategory(),
                board.getVisibility().name(),
                board.getStatus(),
                LocalDateTime.now(),
                board.getOptions().size(),
                polls.size(),
                totalVotes,
                commentRepository.countByDecisionId(decisionId),
                polls);
    }

    private PollReport toPollReport(String email, Poll poll) {
        PollResults results = pollService.results(email, poll.getId());
        List<PollOptionReport> options = results.options().stream()
                .map(option -> new PollOptionReport(
                        option.optionId(), option.label(), option.votes(), option.percentage()))
                .toList();
        return new PollReport(
                poll.getId(),
                poll.getQuestion(),
                poll.getType(),
                poll.isActive(),
                results.totalVotes(),
                results.averageRating(),
                options);
    }
}
