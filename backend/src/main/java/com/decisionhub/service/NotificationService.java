
package com.decisionhub.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.mail.MailException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.decisionhub.dto.NotificationDtos.NotificationListResponse;
import com.decisionhub.dto.NotificationDtos.NotificationResponse;
import com.decisionhub.entity.User;
import com.decisionhub.entity.UserNotification;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.UserNotificationRepository;

import lombok.RequiredArgsConstructor;

@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationService {

    private final UserNotificationRepository notificationRepository;
    private final EmailService emailService;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public void create(
            User recipient,
            String title,
            String message,
            String type) {

        UserNotification notification = new UserNotification();
        notification.setRecipient(recipient);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setType(type);

        notificationRepository.save(notification);

        eventPublisher.publishEvent(
                new NotificationPushEvent(
                        recipient.getEmail(), title, message));

        try {
            emailService.sendNotification(recipient, title, message);
        } catch (MailException | IllegalStateException ex) {
            log.warn(
                    "Email notification failed for {}. In-app notification saved.",
                    recipient.getEmail(), ex);
        }
    }

    @Transactional
    public void createInApp(
            User recipient,
            String title,
            String message,
            String type) {

        UserNotification notification = new UserNotification();
        notification.setRecipient(recipient);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setType(type);

        notificationRepository.save(notification);

        eventPublisher.publishEvent(
                new NotificationPushEvent(
                        recipient.getEmail(), title, message));
    }

    public void sendEmail(
            User recipient,
            String title,
            String message) {

        emailService.sendNotification(recipient, title, message);
    }

    @Transactional(readOnly = true)
    public NotificationListResponse list(String email) {
        return new NotificationListResponse(
                notificationRepository
                        .findAllByRecipient_EmailOrderByCreatedAtDesc(email)
                        .stream()
                        .map(NotificationResponse::from)
                        .toList(),
                notificationRepository
                        .countByRecipient_EmailAndReadFalse(email));
    }

    @Transactional
    public NotificationResponse markRead(
            String email, Long notificationId) {

        UserNotification notification = notificationRepository
                .findByIdAndRecipient_Email(notificationId, email)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Notification not found"));

        notification.setRead(true);

        return NotificationResponse.from(
                notificationRepository.save(notification));
    }

    @Transactional
    public NotificationListResponse markAllRead(String email) {
        var unread = notificationRepository
                .findAllByRecipient_EmailAndReadFalse(email);

        unread.forEach(notification ->
                notification.setRead(true));

        notificationRepository.saveAll(unread);

        return list(email);
    }
}
