package com.decisionhub.service;

import com.decisionhub.entity.Notification;
import com.decisionhub.entity.NotificationDelivery;
import com.decisionhub.entity.NotificationDeliveryStatus;
import com.decisionhub.entity.UserDeviceToken;
import com.decisionhub.repository.NotificationDeliveryRepository;
import com.decisionhub.repository.NotificationRepository;
import com.decisionhub.repository.UserDeviceTokenRepository;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.MessagingErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.lang.Nullable;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;

@Service
public class NotificationDeliveryService {

    private static final Logger log = LoggerFactory.getLogger(NotificationDeliveryService.class);

    private final NotificationRepository notificationRepository;
    private final NotificationDeliveryRepository notificationDeliveryRepository;
    private final UserDeviceTokenRepository userDeviceTokenRepository;
    @Nullable
    private final JavaMailSender mailSender;
    @Nullable
    private final FirebaseMessaging firebaseMessaging;
    private final boolean mailEnabled;
    private final String mailFrom;
    private final boolean fcmEnabled;
    private final int maxAttempts;
    private final long backoffMs;

    @Autowired
    public NotificationDeliveryService(
            NotificationRepository notificationRepository,
            NotificationDeliveryRepository notificationDeliveryRepository,
            UserDeviceTokenRepository userDeviceTokenRepository,
            ObjectProvider<JavaMailSender> mailSenderProvider,
            ObjectProvider<FirebaseMessaging> firebaseMessagingProvider,
            @Value("${app.notifications.mail.enabled:false}") boolean mailEnabled,
            @Value("${app.notifications.mail.from:no-reply@decisionhub.local}") String mailFrom,
            @Value("${app.notifications.fcm.enabled:false}") boolean fcmEnabled,
            @Value("${app.notifications.retry.max-attempts:3}") int maxAttempts,
            @Value("${app.notifications.retry.backoff-ms:250}") long backoffMs) {
        this(
                notificationRepository,
                notificationDeliveryRepository,
                userDeviceTokenRepository,
                mailSenderProvider != null ? mailSenderProvider.getIfAvailable() : null,
                firebaseMessagingProvider != null ? firebaseMessagingProvider.getIfAvailable() : null,
                mailEnabled,
                mailFrom,
                fcmEnabled,
                maxAttempts,
                backoffMs);
    }

    public NotificationDeliveryService(
            NotificationRepository notificationRepository,
            NotificationDeliveryRepository notificationDeliveryRepository,
            UserDeviceTokenRepository userDeviceTokenRepository,
            @Nullable JavaMailSender mailSender,
            @Nullable FirebaseMessaging firebaseMessaging,
            boolean mailEnabled,
            String mailFrom,
            boolean fcmEnabled,
            int maxAttempts,
            long backoffMs) {
        this.notificationRepository = notificationRepository;
        this.notificationDeliveryRepository = notificationDeliveryRepository;
        this.userDeviceTokenRepository = userDeviceTokenRepository;
        this.mailSender = mailSender;
        this.firebaseMessaging = firebaseMessaging;
        this.mailEnabled = mailEnabled;
        this.mailFrom = mailFrom;
        this.fcmEnabled = fcmEnabled;
        this.maxAttempts = Math.max(1, maxAttempts);
        this.backoffMs = Math.max(0L, backoffMs);
    }

    public void recordPendingDelivery(
            Notification notification,
            String eventType,
            String referenceType,
            Long referenceId) {
        if (notification == null || notification.getNotificationId() == null) {
            return;
        }
        try {
            NotificationDelivery delivery = notificationDeliveryRepository
                    .findByNotification_NotificationId(notification.getNotificationId())
                    .orElseGet(NotificationDelivery::new);
            delivery.setNotification(notification);
            delivery.setEventType((eventType != null && !eventType.isBlank()) ? eventType : "GENERAL");
            delivery.setReferenceType(referenceType);
            delivery.setReferenceId(referenceId);
            delivery.setEmailStatus(NotificationDeliveryStatus.PENDING);
            delivery.setPushStatus(NotificationDeliveryStatus.PENDING);
            if (delivery.getCreatedAt() == null) {
                delivery.setCreatedAt(LocalDateTime.now());
            }
            delivery.setUpdatedAt(LocalDateTime.now());
            notificationDeliveryRepository.save(delivery);
        } catch (DataAccessException ex) {
            log.debug("Notification delivery table unavailable; continuing with in-app notification only: {}",
                    sanitizeError(ex.getMessage()));
        }
    }

    @Async("notificationTaskExecutor")
    public void dispatchAsync(
            Long notificationId,
            String emailSubject,
            String eventType,
            String referenceType,
            Long referenceId) {
        try {
            deliverNotification(notificationId, emailSubject, eventType, referenceType, referenceId);
        } catch (Exception ex) {
            log.warn("Async notification delivery failed for notification {}: {}",
                    notificationId, sanitizeError(ex.getMessage()));
        }
    }

    @Transactional
    public void deliverNotification(Long notificationId, String emailSubject) {
        deliverNotification(notificationId, emailSubject, "GENERAL", null, null);
    }

    @Transactional
    public void deliverNotification(
            Long notificationId,
            String emailSubject,
            String eventType,
            String referenceType,
            Long referenceId) {
        if (notificationId == null) {
            return;
        }
        Notification notification = notificationRepository.findWithUserByNotificationId(notificationId)
                .or(() -> notificationRepository.findById(notificationId))
                .orElse(null);
        if (notification == null || notification.getUser() == null) {
            log.debug("Skipping delivery for missing notification {}", notificationId);
            return;
        }

        String resolvedEventType = (eventType != null && !eventType.isBlank()) ? eventType : "GENERAL";
        String subject = (emailSubject != null && !emailSubject.isBlank())
                ? emailSubject.trim()
                : "DecisionHub Notification";

        int retryCount = 0;
        StringBuilder errorBuilder = new StringBuilder();

        // 1. Email delivery
        NotificationDeliveryStatus emailStatus;
        if (!isMailConfigured() || notification.getUser().getEmail() == null
                || notification.getUser().getEmail().isBlank()) {
            emailStatus = NotificationDeliveryStatus.SKIPPED;
        } else {
            DeliveryAttemptResult emailResult = sendEmailWithRetry(
                    notification.getUser().getEmail(),
                    subject,
                    notification.getMessage());
            emailStatus = emailResult.status;
            retryCount += emailResult.retriesUsed;
            if (emailResult.error != null) {
                errorBuilder.append("email: ").append(emailResult.error);
            }
        }

        // 2. FCM push delivery
        NotificationDeliveryStatus pushStatus;
        if (!isFcmConfigured()) {
            pushStatus = NotificationDeliveryStatus.SKIPPED;
        } else {
            List<UserDeviceToken> activeTokens = loadActiveTokensSafely(notification.getUser().getUserId());
            if (activeTokens.isEmpty()) {
                pushStatus = NotificationDeliveryStatus.SKIPPED;
            } else {
                DeliveryAttemptResult pushResult = sendPushToDevices(
                        notification, resolvedEventType, subject, activeTokens);
                pushStatus = pushResult.status;
                retryCount += pushResult.retriesUsed;
                if (pushResult.error != null) {
                    if (errorBuilder.length() > 0) {
                        errorBuilder.append("; ");
                    }
                    errorBuilder.append("fcm: ").append(pushResult.error);
                }
            }
        }

        persistDeliveryOutcomeSafely(
                notification,
                resolvedEventType,
                referenceType,
                referenceId,
                emailStatus,
                pushStatus,
                retryCount,
                errorBuilder.length() > 0 ? sanitizeError(errorBuilder.toString()) : null);
    }

    private List<UserDeviceToken> loadActiveTokensSafely(Long userId) {
        try {
            return userDeviceTokenRepository.findByUser_UserIdAndIsActiveTrueOrderByCreatedAtDesc(userId);
        } catch (DataAccessException ex) {
            log.debug("Device tokens table unavailable; skipping FCM push: {}", sanitizeError(ex.getMessage()));
            return Collections.emptyList();
        }
    }

    private void persistDeliveryOutcomeSafely(
            Notification notification,
            String eventType,
            String referenceType,
            Long referenceId,
            NotificationDeliveryStatus emailStatus,
            NotificationDeliveryStatus pushStatus,
            int retryCount,
            String lastError) {
        try {
            NotificationDelivery delivery = notificationDeliveryRepository
                    .findByNotification_NotificationId(notification.getNotificationId())
                    .orElseGet(NotificationDelivery::new);
            delivery.setNotification(notification);
            if (delivery.getEventType() == null || "GENERAL".equals(delivery.getEventType())) {
                delivery.setEventType(eventType);
            }
            if (delivery.getReferenceType() == null) {
                delivery.setReferenceType(referenceType);
            }
            if (delivery.getReferenceId() == null) {
                delivery.setReferenceId(referenceId);
            }
            delivery.setEmailStatus(emailStatus);
            delivery.setPushStatus(pushStatus);
            delivery.setRetryCount(delivery.getRetryCount() + retryCount);
            delivery.setLastError(lastError);
            if (emailStatus == NotificationDeliveryStatus.SENT || pushStatus == NotificationDeliveryStatus.SENT) {
                delivery.setDeliveredAt(LocalDateTime.now());
            }
            if (delivery.getCreatedAt() == null) {
                delivery.setCreatedAt(LocalDateTime.now());
            }
            delivery.setUpdatedAt(LocalDateTime.now());
            notificationDeliveryRepository.save(delivery);
        } catch (DataAccessException ex) {
            log.debug("Notification delivery table unavailable when recording outcome: {}",
                    sanitizeError(ex.getMessage()));
        }
    }

    private boolean isMailConfigured() {
        if (!mailEnabled || mailSender == null) {
            return false;
        }
        if (mailSender instanceof JavaMailSenderImpl impl) {
            return impl.getHost() != null && !impl.getHost().isBlank();
        }
        return true;
    }

    private boolean isFcmConfigured() {
        return fcmEnabled && firebaseMessaging != null;
    }

    private DeliveryAttemptResult sendEmailWithRetry(String toEmail, String subject, String body) {
        String lastError = null;
        int retries = 0;

        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                SimpleMailMessage message = new SimpleMailMessage();
                if (mailFrom != null && !mailFrom.isBlank()) {
                    message.setFrom(mailFrom);
                }
                message.setTo(toEmail);
                message.setSubject(subject);
                message.setText(body);
                mailSender.send(message);
                return new DeliveryAttemptResult(NotificationDeliveryStatus.SENT, retries, null);
            } catch (RuntimeException ex) {
                lastError = sanitizeError(ex.getMessage());
                log.warn("Email delivery attempt {}/{} failed for {}: {}", attempt, maxAttempts, toEmail, lastError);
                if (attempt < maxAttempts) {
                    retries++;
                    sleepBackoff(attempt);
                }
            }
        }

        return new DeliveryAttemptResult(NotificationDeliveryStatus.FAILED, retries, lastError);
    }

    private DeliveryAttemptResult sendPushToDevices(
            Notification notification,
            String eventType,
            String title,
            List<UserDeviceToken> tokens) {

        int successCount = 0;
        int retries = 0;
        String lastError = null;

        for (UserDeviceToken deviceToken : tokens) {
            String rawToken = deviceToken.getFcmToken();
            String masked = DeviceTokenService.maskToken(rawToken);
            boolean sentThisToken = false;

            for (int attempt = 1; attempt <= maxAttempts; attempt++) {
                try {
                    Message fcmMessage = Message.builder()
                            .setToken(rawToken)
                            .setNotification(com.google.firebase.messaging.Notification.builder()
                                    .setTitle(title)
                                    .setBody(notification.getMessage())
                                    .build())
                            .putData("notificationId", String.valueOf(notification.getNotificationId()))
                            .putData("eventType", eventType)
                            .build();

                    sendFcm(fcmMessage);
                    deviceToken.setLastUsedAt(LocalDateTime.now());
                    userDeviceTokenRepository.save(deviceToken);
                    successCount++;
                    sentThisToken = true;
                    break;
                } catch (PushDispatchException ex) {
                    MessagingErrorCode errorCode = ex.getErrorCode();
                    lastError = sanitizeError(errorCode != null ? errorCode.name() : ex.getMessage());
                    if (errorCode == MessagingErrorCode.UNREGISTERED
                            || errorCode == MessagingErrorCode.INVALID_ARGUMENT) {
                        log.info("Deactivating invalid FCM device token {}", masked);
                        deviceToken.setActive(false);
                        deviceToken.setUpdatedAt(LocalDateTime.now());
                        userDeviceTokenRepository.save(deviceToken);
                        break;
                    }
                    log.warn("FCM delivery attempt {}/{} failed for token {}: {}", attempt, maxAttempts, masked, lastError);
                    if (attempt < maxAttempts) {
                        retries++;
                        sleepBackoff(attempt);
                    }
                } catch (RuntimeException ex) {
                    lastError = sanitizeError(ex.getMessage());
                    log.warn("FCM unexpected failure on attempt {}/{} for token {}: {}", attempt, maxAttempts, masked, lastError);
                    if (attempt < maxAttempts) {
                        retries++;
                        sleepBackoff(attempt);
                    }
                }
            }

            if (!sentThisToken && lastError == null) {
                lastError = "FCM delivery failed";
            }
        }

        if (successCount > 0) {
            return new DeliveryAttemptResult(NotificationDeliveryStatus.SENT, retries, null);
        }
        return new DeliveryAttemptResult(NotificationDeliveryStatus.FAILED, retries, lastError);
    }

    void sendFcm(Message fcmMessage) throws PushDispatchException {
        try {
            firebaseMessaging.send(fcmMessage);
        } catch (FirebaseMessagingException ex) {
            throw new PushDispatchException(ex.getMessagingErrorCode(), ex.getMessage(), ex);
        }
    }

    private void sleepBackoff(int attempt) {
        if (backoffMs <= 0) {
            return;
        }
        try {
            Thread.sleep(backoffMs * attempt);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
        }
    }

    static String sanitizeError(String error) {
        if (error == null || error.isBlank()) {
            return "Delivery failed";
        }
        String singleLine = error.replace('\r', ' ').replace('\n', ' ').trim();
        return singleLine.length() > 500 ? singleLine.substring(0, 500) : singleLine;
    }

    static class PushDispatchException extends Exception {
        @Nullable
        private final MessagingErrorCode errorCode;

        PushDispatchException(@Nullable MessagingErrorCode errorCode, String message) {
            super(message);
            this.errorCode = errorCode;
        }

        PushDispatchException(@Nullable MessagingErrorCode errorCode, String message, Throwable cause) {
            super(message, cause);
            this.errorCode = errorCode;
        }

        @Nullable
        MessagingErrorCode getErrorCode() {
            return errorCode;
        }
    }

    private record DeliveryAttemptResult(
            NotificationDeliveryStatus status,
            int retriesUsed,
            String error) {
    }
}
