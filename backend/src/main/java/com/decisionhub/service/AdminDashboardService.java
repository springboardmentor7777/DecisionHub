package com.decisionhub.service;

import com.decisionhub.dto.AdminDtos.AdminDashboardSummary;
import com.decisionhub.entity.Role;
import com.decisionhub.repository.CommunityRepository;
import com.decisionhub.repository.DecisionBoardRepository;
import com.decisionhub.repository.PollRepository;
import com.decisionhub.repository.PollVoteRepository;
import com.decisionhub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminDashboardService {

    private final UserRepository userRepository;
    private final DecisionBoardRepository decisionBoardRepository;
    private final CommunityRepository communityRepository;
    private final PollRepository pollRepository;
    private final PollVoteRepository pollVoteRepository;

    @Transactional(readOnly = true)
    public AdminDashboardSummary getSummary() {
        return new AdminDashboardSummary(
                userRepository.count(),
                userRepository.countByRole(Role.ADMIN),
                userRepository.countByRole(Role.COMMUNITY_MODERATOR),
                decisionBoardRepository.count(),
                communityRepository.count(),
                pollRepository.count(),
                pollVoteRepository.count()
        );
    }
}