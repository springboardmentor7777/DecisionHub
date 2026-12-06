package com.decisionhub.repository;

import com.decisionhub.entity.Report;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ReportRepository extends JpaRepository<Report, Long> {

    List<Report> findAllByOrderByCreatedAtDesc();

    List<Report> findByCommunity_CommunityIdOrderByCreatedAtDesc(Long communityId);

    List<Report> findByCommunity_CommunityIdInOrderByCreatedAtDesc(Collection<Long> communityIds);

    long countByStatusIgnoreCase(String status);

    long countByCommunity_CommunityIdAndStatusIgnoreCase(Long communityId, String status);
}
