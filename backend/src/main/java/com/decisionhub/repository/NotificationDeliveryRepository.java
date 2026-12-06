package com.decisionhub.repository;

import com.decisionhub.entity.NotificationDelivery;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface NotificationDeliveryRepository extends JpaRepository<NotificationDelivery, Long> {

    Optional<NotificationDelivery> findByNotification_NotificationId(Long notificationId);

    List<NotificationDelivery> findByNotification_NotificationIdIn(Collection<Long> notificationIds);
}
