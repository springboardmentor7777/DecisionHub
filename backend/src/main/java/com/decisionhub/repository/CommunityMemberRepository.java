package com.decisionhub.repository;

import com.decisionhub.entity.CommunityMember;
import com.decisionhub.entity.CommunityMemberId;
import com.decisionhub.entity.CommunityRole;
import com.decisionhub.entity.MembershipStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface CommunityMemberRepository extends JpaRepository<CommunityMember, CommunityMemberId> {

    Optional<CommunityMember> findByCommunity_CommunityIdAndUser_UserId(Long communityId, Long userId);

    Optional<CommunityMember> findByCommunity_CommunityIdAndUser_EmailIgnoreCase(Long communityId, String email);

    List<CommunityMember> findByCommunity_CommunityIdOrderByJoinedAtAsc(Long communityId);

    List<CommunityMember> findByCommunity_CommunityIdAndStatusOrderByJoinedAtAsc(
            Long communityId, MembershipStatus status);

    List<CommunityMember> findByCommunity_CommunityIdAndRoleAndStatusOrderByJoinedAtAsc(
            Long communityId, CommunityRole role, MembershipStatus status);

    boolean existsByCommunity_CommunityIdAndUser_EmailIgnoreCaseAndRoleAndStatus(
            Long communityId, String email, CommunityRole role, MembershipStatus status);

    boolean existsByCommunity_CommunityIdAndUser_EmailIgnoreCaseAndStatus(
            Long communityId, String email, MembershipStatus status);

    long countByCommunity_CommunityIdAndStatus(Long communityId, MembershipStatus status);

    long countByCommunity_CommunityIdAndRoleAndStatus(
            Long communityId, CommunityRole role, MembershipStatus status);

    List<CommunityMember> findByUser_EmailIgnoreCaseAndRoleAndStatus(
            String email, CommunityRole role, MembershipStatus status);

    @Query("SELECT m.community.communityId FROM CommunityMember m " +
           "WHERE LOWER(m.user.email) = LOWER(:email) AND m.status = :status")
    List<Long> findCommunityIdsByUserEmailAndStatus(
            @Param("email") String email,
            @Param("status") MembershipStatus status);

    @Query("SELECT m.community.communityId, m.status, COUNT(m) " +
           "FROM CommunityMember m " +
           "WHERE m.community.communityId IN :communityIds " +
           "GROUP BY m.community.communityId, m.status")
    List<Object[]> countMembershipsByCommunityIds(@Param("communityIds") Collection<Long> communityIds);
}
