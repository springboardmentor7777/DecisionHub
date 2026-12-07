package com.decisionhub.repository;

import com.decisionhub.entity.ContentReport;
import com.decisionhub.entity.ReportStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ContentReportRepository extends JpaRepository<ContentReport, Long> {
    boolean existsByReportedComment_IdAndReporter_Id(Long commentId, Long reporterId);
    List<ContentReport> findAllByStatusOrderByCreatedAtAsc(ReportStatus status);
    List<ContentReport> findAllByOrderByCreatedAtDesc();
    Optional<ContentReport> findById(Long id);
}
