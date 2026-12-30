
package com.decisionhub.service;

import com.decisionhub.dto.NotificationDtos.NotificationListResponse;
import com.decisionhub.dto.NotificationDtos.NotificationResponse;
import com.decisionhub.entity.User;
import com.decisionhub.entity.UserNotification;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.UserNotificationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class NotificationServiceTest {

    private UserNotificationRepository notificationRepository;
    private EmailService emailService;
    private NotificationService service;

    private User recipient;

    @BeforeEach
    void setUp() {
        notificationRepository = mock(UserNotificationRepository.class);
        emailService = mock(EmailService.class);

        service = new NotificationService(
                notificationRepository,
                emailService,
                mock(ApplicationEventPublisher.class)
        );

        recipient = new User();
        recipient.setId(1L);
        recipient.setName("Test User");
        recipient.setEmail("user@example.com");
    }

    @Test
    void createsAndSavesNotificationAndRequestsEmail() {
        service.create(
                recipient,
                "New comment",
                "Someone commented on your decision",
                "DISCUSSION"
        );

        ArgumentCaptor<UserNotification> captor =
                ArgumentCaptor.forClass(UserNotification.class);

        verify(notificationRepository).save(captor.capture());

        UserNotification saved = captor.getValue();

        assertEquals(recipient, saved.getRecipient());
        assertEquals("New comment", saved.getTitle());
        assertEquals("Someone commented on your decision", saved.getMessage());
        assertEquals("DISCUSSION", saved.getType());
        assertFalse(saved.isRead());

        verify(emailService).sendNotification(
                recipient,
                "New comment",
                "Someone commented on your decision"
        );
    }

    @Test
    void listsNotificationsWithUnreadCount() {
        UserNotification notification = notification(
                10L, "New comment", "You received a comment", false
        );

        when(notificationRepository
                .findAllByRecipient_EmailOrderByCreatedAtDesc("user@example.com"))
                .thenReturn(List.of(notification));

        when(notificationRepository
                .countByRecipient_EmailAndReadFalse("user@example.com"))
                .thenReturn(1L);

        NotificationListResponse result =
                service.list("user@example.com");

        assertEquals(1, result.notifications().size());
        assertEquals(1L, result.unreadCount());
        assertEquals("New comment", result.notifications().get(0).title());
        assertFalse(result.notifications().get(0).read());
    }

    @Test
    void marksIndividualNotificationAsRead() {
        UserNotification notification =
                notification(10L, "New comment", "Comment received", false);

        when(notificationRepository
                .findByIdAndRecipient_Email(10L, "user@example.com"))
                .thenReturn(Optional.of(notification));

        when(notificationRepository.save(any(UserNotification.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        NotificationResponse result =
                service.markRead("user@example.com", 10L);

        assertTrue(result.read());
        assertEquals("New comment", result.title());

        verify(notificationRepository).save(notification);
    }

    @Test
    void marksAllUnreadNotificationsAsRead() {
        UserNotification first =
                notification(10L, "First", "First message", false);

        UserNotification second =
                notification(11L, "Second", "Second message", false);

        when(notificationRepository
                .findAllByRecipient_EmailAndReadFalse("user@example.com"))
                .thenReturn(List.of(first, second));

        when(notificationRepository
                .findAllByRecipient_EmailOrderByCreatedAtDesc("user@example.com"))
                .thenReturn(List.of(first, second));

        when(notificationRepository
                .countByRecipient_EmailAndReadFalse("user@example.com"))
                .thenReturn(0L);

        NotificationListResponse result =
                service.markAllRead("user@example.com");

        assertTrue(first.isRead());
        assertTrue(second.isRead());
        assertEquals(0L, result.unreadCount());

        verify(notificationRepository).saveAll(List.of(first, second));
    }

    @Test
    void throwsExceptionWhenNotificationDoesNotExistForUser() {
        when(notificationRepository
                .findByIdAndRecipient_Email(99L, "user@example.com"))
                .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
                service.markRead("user@example.com", 99L)
        );

        verify(notificationRepository, never()).save(any());
    }

    private UserNotification notification(
            Long id,
            String title,
            String message,
            boolean read) {

        UserNotification notification = new UserNotification();
        notification.setId(id);
        notification.setRecipient(recipient);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setType("DISCUSSION");
        notification.setRead(read);

        return notification;
    }
}
