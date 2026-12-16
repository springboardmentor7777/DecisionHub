package com.decisionhub.repository;

import com.decisionhub.entity.DecisionBoard;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;
import java.time.LocalDateTime;
public interface DecisionBoardRepository extends JpaRepository<DecisionBoard, Long> {
    List<DecisionBoard> findAllByOrderByCreatedAtDesc();
    long countByCreatedBy_Email(String email);
    long countByCreatedBy_EmailAndStatusIgnoreCase(String email, String status);
    List<DecisionBoard> findAllByCreatedBy_EmailOrderByCreatedAtDesc(String email);
    Optional<DecisionBoard> findByIdAndCreatedByEmail(Long id, String email);
    @Query(value = """
        SELECT TO_CHAR(d.created_at, 'YYYY-MM'), COUNT(d.id)
        FROM decisions d
        JOIN users u ON u.id = d.created_by
        WHERE u.email = :email
        GROUP BY TO_CHAR(d.created_at, 'YYYY-MM')
        ORDER BY TO_CHAR(d.created_at, 'YYYY-MM')
        """, nativeQuery = true)
List<Object[]> findMonthlyDecisionTrends(@Param("email") String email);
List<DecisionBoard> findAllByDeadlineIsNotNullAndReminderSentFalseAndDeadlineBetween(
        LocalDateTime start,
        LocalDateTime end
);
List<DecisionBoard> findAllByDeadlineIsNotNullAndEmailReminderSentFalseAndDeadlineBetween(
        LocalDateTime start,
        LocalDateTime end
);
}
