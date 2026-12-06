
package com.decisionhub.repository;

import com.decisionhub.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findByUser_UserIdOrderByCreatedAtDesc(Long userId);

    @Query("SELECT n FROM Notification n JOIN FETCH n.user WHERE n.notificationId = :notificationId")
    Optional<Notification> findWithUserByNotificationId(@Param("notificationId") Long notificationId);
}
