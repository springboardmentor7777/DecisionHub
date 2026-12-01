package com.decisionhub.repository;

import com.decisionhub.entity.UserNotification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserNotificationRepository extends JpaRepository<UserNotification, Long> {
    List<UserNotification> findAllByRecipient_EmailOrderByCreatedAtDesc(String email);
    List<UserNotification> findAllByRecipient_EmailAndReadFalse(String email);
    Optional<UserNotification> findByIdAndRecipient_Email(Long id, String email);
    long countByRecipient_EmailAndReadFalse(String email);
}
