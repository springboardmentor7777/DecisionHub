package com.decisionhub.service;

import com.decisionhub.entity.DevicePlatform;
import com.decisionhub.entity.Notification;
import com.decisionhub.entity.NotificationDelivery;
import com.decisionhub.entity.NotificationDeliveryStatus;
import com.decisionhub.entity.User;
import com.decisionhub.entity.UserDeviceToken;
import com.decisionhub.repository.NotificationDeliveryRepository;
import com.decisionhub.repository.NotificationRepository;
import com.decisionhub.repository.UserDeviceTokenRepository;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.MessagingErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("NotificationDeliveryService unit tests")
class NotificationDeliveryServiceTest {

    @Mock private NotificationRepository notificationRepository;
    @Mock private NotificationDeliveryRepository notificationDeliveryRepository;
    @Mock private UserDeviceTokenRepository userDeviceTokenRepository;
    @Mock private JavaMailSender mailSender;
    @Mock private FirebaseMessaging firebaseMessaging;

    private User recipient;
    private Notification notification;
    private NotificationDelivery delivery;
    private UserDeviceToken deviceToken;

    @BeforeEach
    void setUp() {
        recipient = new User();
        recipient.setUserId(10L);
        recipient.setFullName("Bob Builder");
        recipient.setEmail("bob@decisionhub.com");

        notification = new Notification();
        notification.setNotificationId(100L);
        notification.setUser(recipient);
        notification.setMessage("Your request was approved");
        notification.setCreatedAt(LocalDateTime.now());

        delivery = new NotificationDelivery();
        delivery.setDeliveryId(1L);
        delivery.setNotification(notification);
        delivery.setEventType("COMMUNITY_APPROVAL");
        delivery.setEmailStatus(NotificationDeliveryStatus.PENDING);
        delivery.setPushStatus(NotificationDeliveryStatus.PENDING);
        delivery.setCreatedAt(LocalDateTime.now());

        deviceToken = new UserDeviceToken();
        deviceToken.setTokenId(55L);
        deviceToken.setUser(recipient);
        deviceToken.setFcmToken("fcm-secret-token-1234567890-wxyz");
        deviceToken.setPlatform(DevicePlatform.WEB);
        deviceToken.setActive(true);
    }

    @Test
    @DisplayName("deliverNotification() sends Email and FCM push on first attempt")
    void deliverNotification_emailAndFcmSuccess() throws Exception {
        NotificationDeliveryService service = new NotificationDeliveryService(
                notificationRepository,
                notificationDeliveryRepository,
                userDeviceTokenRepository,
                mailSender,
                firebaseMessaging,
                true,
                "no-reply@decisionhub.local",
                true,
                3,
                0L);

        when(notificationRepository.findWithUserByNotificationId(100L)).thenReturn(Optional.of(notification));
        when(notificationDeliveryRepository.findByNotification_NotificationId(100L)).thenReturn(Optional.of(delivery));
        when(userDeviceTokenRepository.findByUser_UserIdAndIsActiveTrueOrderByCreatedAtDesc(10L))
                .thenReturn(List.of(deviceToken));
        when(firebaseMessaging.send(any(Message.class))).thenReturn("projects/test/messages/1");
        when(notificationDeliveryRepository.save(any(NotificationDelivery.class))).thenAnswer(inv -> inv.getArgument(0));

        service.deliverNotification(100L, "Community Approved", "COMMUNITY_APPROVAL", "COMMUNITY", 1L);

        ArgumentCaptor<SimpleMailMessage> mailCaptor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender, times(1)).send(mailCaptor.capture());
        assertArrayEquals(new String[]{"bob@decisionhub.com"}, mailCaptor.getValue().getTo());
        assertEquals("Community Approved", mailCaptor.getValue().getSubject());
        assertEquals("Your request was approved", mailCaptor.getValue().getText());

        verify(firebaseMessaging, times(1)).send(any(Message.class));
        assertNotNull(deviceToken.getLastUsedAt());

        assertEquals(NotificationDeliveryStatus.SENT, delivery.getEmailStatus());
        assertEquals(NotificationDeliveryStatus.SENT, delivery.getPushStatus());
        assertEquals(0, delivery.getRetryCount());
        assertNull(delivery.getLastError());
        assertNotNull(delivery.getDeliveredAt());
    }

    @Test
    @DisplayName("deliverNotification() retries transient email failure and succeeds")
    void deliverNotification_emailTransientFailureThenSuccess() {
        NotificationDeliveryService service = new NotificationDeliveryService(
                notificationRepository,
                notificationDeliveryRepository,
                userDeviceTokenRepository,
                mailSender,
                firebaseMessaging,
                true,
                "no-reply@decisionhub.local",
                false,
                3,
                0L);

        when(notificationRepository.findWithUserByNotificationId(100L)).thenReturn(Optional.of(notification));
        when(notificationDeliveryRepository.findByNotification_NotificationId(100L)).thenReturn(Optional.of(delivery));
        doThrow(new MailSendException("Temporary SMTP timeout"))
                .doNothing()
                .when(mailSender).send(any(SimpleMailMessage.class));
        when(notificationDeliveryRepository.save(any(NotificationDelivery.class))).thenAnswer(inv -> inv.getArgument(0));

        service.deliverNotification(100L, "Retry Test", "GENERAL", null, null);

        verify(mailSender, times(2)).send(any(SimpleMailMessage.class));
        assertEquals(NotificationDeliveryStatus.SENT, delivery.getEmailStatus());
        assertEquals(NotificationDeliveryStatus.SKIPPED, delivery.getPushStatus());
        assertEquals(1, delivery.getRetryCount());
        assertNull(delivery.getLastError());
        assertNotNull(delivery.getDeliveredAt());
    }

    @Test
    @DisplayName("deliverNotification() records FAILED after retries exhausted without throwing")
    void deliverNotification_emailRetriesExhausted_marksFailed() {
        NotificationDeliveryService service = new NotificationDeliveryService(
                notificationRepository,
                notificationDeliveryRepository,
                userDeviceTokenRepository,
                mailSender,
                null,
                true,
                "no-reply@decisionhub.local",
                false,
                3,
                0L);

        when(notificationRepository.findWithUserByNotificationId(100L)).thenReturn(Optional.of(notification));
        when(notificationDeliveryRepository.findByNotification_NotificationId(100L)).thenReturn(Optional.of(delivery));
        doThrow(new MailSendException("SMTP unreachable")).when(mailSender).send(any(SimpleMailMessage.class));
        when(notificationDeliveryRepository.save(any(NotificationDelivery.class))).thenAnswer(inv -> inv.getArgument(0));

        assertDoesNotThrow(() -> service.deliverNotification(100L, "Failure Test"));

        verify(mailSender, times(3)).send(any(SimpleMailMessage.class));
        assertEquals(NotificationDeliveryStatus.FAILED, delivery.getEmailStatus());
        assertEquals(NotificationDeliveryStatus.SKIPPED, delivery.getPushStatus());
        assertEquals(2, delivery.getRetryCount());
        assertNotNull(delivery.getLastError());
        assertTrue(delivery.getLastError().contains("SMTP unreachable"));
        assertNull(delivery.getDeliveredAt());
    }

    @Test
    @DisplayName("deliverNotification() deactivates UNREGISTERED FCM token without retrying")
    void deliverNotification_fcmUnregisteredToken_deactivated() throws Exception {
        NotificationDeliveryService service = spy(new NotificationDeliveryService(
                notificationRepository,
                notificationDeliveryRepository,
                userDeviceTokenRepository,
                null,
                firebaseMessaging,
                false,
                "no-reply@decisionhub.local",
                true,
                3,
                0L));

        when(notificationRepository.findWithUserByNotificationId(100L)).thenReturn(Optional.of(notification));
        when(notificationDeliveryRepository.findByNotification_NotificationId(100L)).thenReturn(Optional.of(delivery));
        when(userDeviceTokenRepository.findByUser_UserIdAndIsActiveTrueOrderByCreatedAtDesc(10L))
                .thenReturn(List.of(deviceToken));
        doThrow(new NotificationDeliveryService.PushDispatchException(
                MessagingErrorCode.UNREGISTERED, "Requested entity was not found"))
                .when(service).sendFcm(any(Message.class));
        when(notificationDeliveryRepository.save(any(NotificationDelivery.class))).thenAnswer(inv -> inv.getArgument(0));

        service.deliverNotification(100L, "Push Test");

        verify(service, times(1)).sendFcm(any(Message.class));
        assertFalse(deviceToken.isActive());
        verify(userDeviceTokenRepository).save(deviceToken);
        assertEquals(NotificationDeliveryStatus.FAILED, delivery.getPushStatus());
        assertEquals(NotificationDeliveryStatus.SKIPPED, delivery.getEmailStatus());
    }

    @Test
    @DisplayName("deliverNotification() retries transient FCM failure and succeeds")
    void deliverNotification_fcmTransientFailureThenSuccess() throws Exception {
        NotificationDeliveryService service = spy(new NotificationDeliveryService(
                notificationRepository,
                notificationDeliveryRepository,
                userDeviceTokenRepository,
                null,
                firebaseMessaging,
                false,
                "no-reply@decisionhub.local",
                true,
                3,
                0L));

        when(notificationRepository.findWithUserByNotificationId(100L)).thenReturn(Optional.of(notification));
        when(notificationDeliveryRepository.findByNotification_NotificationId(100L)).thenReturn(Optional.of(delivery));
        when(userDeviceTokenRepository.findByUser_UserIdAndIsActiveTrueOrderByCreatedAtDesc(10L))
                .thenReturn(List.of(deviceToken));
        doThrow(new NotificationDeliveryService.PushDispatchException(
                MessagingErrorCode.UNAVAILABLE, "Transient FCM error"))
                .doNothing()
                .when(service).sendFcm(any(Message.class));
        when(notificationDeliveryRepository.save(any(NotificationDelivery.class))).thenAnswer(inv -> inv.getArgument(0));

        service.deliverNotification(100L, "Push Retry");

        verify(service, times(2)).sendFcm(any(Message.class));
        assertTrue(deviceToken.isActive());
        assertEquals(NotificationDeliveryStatus.SENT, delivery.getPushStatus());
        assertEquals(1, delivery.getRetryCount());
        assertNull(delivery.getLastError());
    }

    @Test
    @DisplayName("deliverNotification() skips cleanly when mail host blank and FCM missing")
    void deliverNotification_missingConfiguration_marksSkippedSafely() {
        JavaMailSenderImpl unconfiguredMail = new JavaMailSenderImpl();
        unconfiguredMail.setHost("");

        NotificationDeliveryService service = new NotificationDeliveryService(
                notificationRepository,
                notificationDeliveryRepository,
                userDeviceTokenRepository,
                unconfiguredMail,
                null,
                true,
                "no-reply@decisionhub.local",
                true,
                3,
                0L);

        when(notificationRepository.findWithUserByNotificationId(100L)).thenReturn(Optional.of(notification));
        when(notificationDeliveryRepository.findByNotification_NotificationId(100L)).thenReturn(Optional.of(delivery));
        when(notificationDeliveryRepository.save(any(NotificationDelivery.class))).thenAnswer(inv -> inv.getArgument(0));

        assertDoesNotThrow(() -> service.deliverNotification(100L, "No Config Test"));

        assertEquals(NotificationDeliveryStatus.SKIPPED, delivery.getEmailStatus());
        assertEquals(NotificationDeliveryStatus.SKIPPED, delivery.getPushStatus());
        assertNull(delivery.getLastError());
    }

    @Test
    @DisplayName("deliverNotification() marks push SKIPPED when user has no active tokens")
    void deliverNotification_noDeviceTokens_pushSkipped() {
        NotificationDeliveryService service = new NotificationDeliveryService(
                notificationRepository,
                notificationDeliveryRepository,
                userDeviceTokenRepository,
                null,
                firebaseMessaging,
                false,
                "no-reply@decisionhub.local",
                true,
                3,
                0L);

        when(notificationRepository.findWithUserByNotificationId(100L)).thenReturn(Optional.of(notification));
        when(notificationDeliveryRepository.findByNotification_NotificationId(100L)).thenReturn(Optional.of(delivery));
        when(userDeviceTokenRepository.findByUser_UserIdAndIsActiveTrueOrderByCreatedAtDesc(10L))
                .thenReturn(Collections.emptyList());
        when(notificationDeliveryRepository.save(any(NotificationDelivery.class))).thenAnswer(inv -> inv.getArgument(0));

        service.deliverNotification(100L, "No Tokens");

        verifyNoInteractions(firebaseMessaging);
        assertEquals(NotificationDeliveryStatus.SKIPPED, delivery.getPushStatus());
    }
}
