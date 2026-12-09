package com.decisionhub.repository;

import com.decisionhub.entity.ContentReport;
import com.decisionhub.entity.ReportStatus;
import com.decisionhub.entity.ReportTargetType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContentReportRepository extends JpaRepository<ContentReport, Long> {
    boolean existsByReporter_IdAndTargetTypeAndTargetId(Long reporterId, ReportTargetType type, Long targetId);

    @EntityGraph(attributePaths = "reporter")
    List<ContentReport> findTop100ByOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = "reporter")
    List<ContentReport> findTop100ByStatusOrderByCreatedAtDesc(ReportStatus status);

    @EntityGraph(attributePaths = "reporter")
    Optional<ContentReport> findWithReporterById(Long id);

    List<ContentReport> findAllByTargetTypeAndTargetIdInAndStatus(ReportTargetType type, Collection<Long> targetIds,
                                                                  ReportStatus status);

    /** Open reports about a board and about any comment on it (both carry the board's id). */
    List<ContentReport> findAllByBoardIdAndStatus(Long boardId, ReportStatus status);
}
