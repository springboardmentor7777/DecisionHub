
package com.decisionhub.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationPushListener {

    private final FirebasePushService firebasePushService;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handleNotificationPush(NotificationPushEvent event) {
        try {
            firebasePushService.sendPushNotification(
                    event.email(),
                    event.title(),
                    event.body()
            );
        } catch (Exception ex) {
            log.warn(
                    "Firebase push notification failed for {}",
                    event.email(),
                    ex
            );
        }
    }
}
