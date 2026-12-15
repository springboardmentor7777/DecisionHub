package com.decisionhub.repository;

import com.decisionhub.entity.CommunityMember;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CommunityMemberRepository extends JpaRepository<CommunityMember, CommunityMember.CommunityMemberId> {
    List<CommunityMember> findByCommunityId(UUID communityId);
    Optional<CommunityMember> findByCommunityIdAndUserId(UUID communityId, UUID userId);
    void deleteByCommunityIdAndUserId(UUID communityId, UUID userId);
}