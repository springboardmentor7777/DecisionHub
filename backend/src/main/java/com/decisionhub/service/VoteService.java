package com.decisionhub.service;

import com.decisionhub.dto.ApiDtos.MyVoteResponse;
import com.decisionhub.dto.ApiDtos.MyVotesResponse;
import com.decisionhub.dto.ApiDtos.OptionResult;
import com.decisionhub.dto.ApiDtos.VoteRequest;
import com.decisionhub.dto.ApiDtos.VoteResponse;
import com.decisionhub.dto.ApiDtos.VoterResponse;
import com.decisionhub.entity.*;
import com.decisionhub.repository.BoardVoteRepository;
import com.decisionhub.repository.DecisionOptionRepository;
import com.decisionhub.repository.UserRepository;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Voting rules:
 * - Only signed-in users can vote, so duplicates can always be detected.
 * - The "anonymous" flag hides the voter's identity in API responses. The voter is still
 *   stored internally so the same person cannot vote twice.
 * - SINGLE_CHOICE: one vote per user per poll. MULTIPLE_CHOICE: each option at most once.
 * - RATING: one rating (1-5) per option per user; rating an option again updates the rating.
 */
@Service
public class VoteService {
    private final BoardService boardService;
    private final BoardVoteRepository votes;
    private final DecisionOptionRepository options;
    private final UserRepository users;

    public VoteService(BoardService boardService, BoardVoteRepository votes,
                       DecisionOptionRepository options, UserRepository users) {
        this.boardService = boardService;
        this.votes = votes;
        this.options = options;
        this.users = users;
    }

    @Transactional
    public VoteResponse vote(Long boardId, String email, VoteRequest request) {
        if (email == null) {
            throw new ForbiddenException("Sign in to vote");
        }
        // Lock the voter's row so two simultaneous requests from one person cannot both pass the checks below.
        AppUser user = users.findForUpdateByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        DecisionBoard board = boardService.accessibleBoard(boardId, email);
        DecisionOption option = options.findByIdAndBoard_Id(request.optionId(), boardId)
                .orElseThrow(() -> new IllegalArgumentException("The selected option does not belong to this board"));

        PollType type = board.getPollType();
        if (type == PollType.RATING) {
            if (request.rating() == null) {
                throw new IllegalArgumentException("Rating polls require a rating from 1 to 5");
            }
        } else if (request.rating() != null) {
            throw new IllegalArgumentException("Ratings can only be submitted to rating polls");
        }

        Long userId = user.getId();
        if (type == PollType.SINGLE_CHOICE) {
            if (votes.existsByBoard_IdAndUser_Id(boardId, userId)) {
                throw new ConflictException("You have already voted on this poll");
            }
        } else if (type == PollType.MULTIPLE_CHOICE) {
            if (votes.existsByBoard_IdAndUser_IdAndOption_Id(boardId, userId, option.getId())) {
                throw new ConflictException("You have already selected this option");
            }
        } else {
            Optional<BoardVote> existing = votes.findByBoard_IdAndUser_IdAndOption_Id(boardId, userId, option.getId());
            if (existing.isPresent()) {
                BoardVote previous = existing.get();
                previous.setRating(request.rating());
                previous.setAnonymous(request.anonymous());
                return results(board);
            }
        }

        try {
            votes.saveAndFlush(new BoardVote(board, option, user, request.anonymous(), request.rating()));
        } catch (DataIntegrityViolationException exception) {
            throw new ConflictException("You have already voted on this option");
        }
        return results(board);
    }

    @Transactional(readOnly = true)
    public VoteResponse results(Long boardId, String email) {
        return results(boardService.accessibleBoard(boardId, email));
    }

    /** The caller's own votes on a board (never affected by the anonymous flag). */
    @Transactional(readOnly = true)
    public MyVotesResponse myVotes(Long boardId, String email) {
        boardService.accessibleBoard(boardId, email);
        AppUser user = users.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        List<MyVoteResponse> mine = votes.findAllByBoard_IdAndUser_Id(boardId, user.getId()).stream()
                .map(vote -> new MyVoteResponse(vote.getOption().getId(), vote.getRating(),
                        vote.isAnonymous(), vote.getCreatedAt()))
                .toList();
        return new MyVotesResponse(boardId, !mine.isEmpty(), mine);
    }

    /** Who voted for what. Anonymous voters appear without a name or id. */
    @Transactional(readOnly = true)
    public List<VoterResponse> voters(Long boardId, String email) {
        boardService.accessibleBoard(boardId, email);
        return votes.findAllByBoard_IdOrderByCreatedAtAsc(boardId).stream()
                .map(vote -> {
                    boolean hidden = vote.isAnonymous() || vote.getUser() == null;
                    return new VoterResponse(vote.getOption().getId(), vote.getOption().getName(),
                            vote.getRating(), hidden,
                            hidden ? null : vote.getUser().getId(),
                            hidden ? null : vote.getUser().getDisplayName(),
                            vote.getCreatedAt());
                })
                .toList();
    }

    private VoteResponse results(DecisionBoard board) {
        Long boardId = board.getId();

        Map<Long, Long> counts = new LinkedHashMap<>();
        for (Object[] row : votes.countVotesByOption(boardId)) {
            counts.put((Long) row[0], (Long) row[1]);
        }
        board.getOptions().forEach(option -> counts.putIfAbsent(option.getId(), 0L));

        Map<Long, Double> averages = new HashMap<>();
        if (board.getPollType() == PollType.RATING) {
            for (Object[] row : votes.averageRatingByOption(boardId)) {
                averages.put((Long) row[0], (Double) row[1]);
            }
        }

        long totalVotes = votes.countByBoard_Id(boardId);
        // Votes saved before accounts were required have no user; each counts as its own voter.
        long totalVoters = votes.countDistinctVoters(boardId) + votes.countByBoard_IdAndUserIsNull(boardId);

        List<OptionResult> optionResults = board.getOptions().stream()
                .map(option -> {
                    long count = counts.getOrDefault(option.getId(), 0L);
                    Double average = averages.get(option.getId());
                    return new OptionResult(option.getId(), option.getName(), count,
                            percentage(count, totalVoters), average == null ? null : round1(average));
                })
                .toList();
        return new VoteResponse(boardId, board.getPollType(), totalVotes, totalVoters, counts, optionResults);
    }

    private static double percentage(long part, long whole) {
        return whole == 0 ? 0.0 : round1(part * 100.0 / whole);
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
