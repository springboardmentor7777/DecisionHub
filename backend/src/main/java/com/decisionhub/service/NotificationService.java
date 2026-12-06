
package com.decisionhub.service;

import com.decisionhub.entity.*;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    @Nullable
    private final NotificationDeliveryService notificationDeliveryService;

    public NotificationService(NotificationRepository notificationRepository,
                               UserRepository userRepository) {
        this(notificationRepository, userRepository, null);
    }

    @Autowired
    public NotificationService(NotificationRepository notificationRepository,
                               UserRepository userRepository,
                               @Nullable NotificationDeliveryService notificationDeliveryService) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.notificationDeliveryService = notificationDeliveryService;
    }

    public Notification createNotification(Long userId, String message) {
        return notifyUser(userId, message, "GENERAL", null, null, "DecisionHub Notification");
    }

    public Notification notifyUser(
            Long userId,
            String message,
            String eventType,
            String referenceType,
            Long referenceId,
            String emailSubject) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        String resolvedEventType = (eventType != null && !eventType.isBlank()) ? eventType : "GENERAL";

        Notification notification = new Notification();
        notification.setUser(user);
        notification.setMessage(message);
        notification.setIsRead(false);
        notification.setCreatedAt(LocalDateTime.now());

        Notification saved = notificationRepository.save(notification);
        if (notificationDeliveryService != null) {
            notificationDeliveryService.recordPendingDelivery(saved, resolvedEventType, referenceType, referenceId);
        }
        scheduleAsyncDelivery(saved.getNotificationId(), emailSubject, resolvedEventType, referenceType, referenceId);
        return saved;
    }

    public void notifyUserSafe(
            Long userId,
            String message,
            String eventType,
            String referenceType,
            Long referenceId,
            String emailSubject) {
        if (userId == null || message == null || message.isBlank()) {
            return;
        }
        try {
            notifyUser(userId, message, eventType, referenceType, referenceId, emailSubject);
        } catch (Exception ex) {
            log.warn("Notification trigger failed safely for user {} ({}): {}",
                    userId, eventType, ex.getMessage());
        }
    }

    public List<Notification> getNotifications(Long userId) {
        return notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(userId);
    }

    /**
     * D2 — Marks a notification as read only if the authenticated user owns it.
     *
     * @param notificationId  ID of the notification to mark as read.
     * @param ownerEmail      Email of the authenticated user (from Spring Security principal).
     * @throws ResponseStatusException 403 FORBIDDEN when the notification belongs to a different user.
     * @throws RuntimeException        404 when the notification does not exist.
     */
    public Notification markAsRead(Long notificationId, String ownerEmail) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));

        // D2 — Ownership check: reject if the notification belongs to a different user.
        if (notification.getUser() == null
                || !notification.getUser().getEmail().equals(ownerEmail)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You are not allowed to mark this notification as read");
        }

        notification.setIsRead(true);
        return notificationRepository.save(notification);
    }

    @Transactional
    public int markAllAsRead(String ownerEmail) {
        User user = userRepository.findByEmail(ownerEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        List<Notification> notifications = notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(user.getUserId());
        int updated = 0;
        for (Notification n : notifications) {
            if (!Boolean.TRUE.equals(n.getIsRead())) {
                n.setIsRead(true);
                notificationRepository.save(n);
                updated++;
            }
        }
        return updated;
    }

    private void scheduleAsyncDelivery(
            Long notificationId,
            String emailSubject,
            String eventType,
            String referenceType,
            Long referenceId) {
        if (notificationDeliveryService == null || notificationId == null) {
            return;
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    notificationDeliveryService.dispatchAsync(
                            notificationId, emailSubject, eventType, referenceType, referenceId);
                }
            });
        } else {
            notificationDeliveryService.dispatchAsync(
                    notificationId, emailSubject, eventType, referenceType, referenceId);
        }
    }
}
