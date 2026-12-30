
package com.decisionhub.service;

import com.decisionhub.entity.DeviceToken;
import com.decisionhub.repository.DeviceTokenRepository;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.Message;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class FirebasePushService {

    private final ObjectProvider<FirebaseMessaging> firebaseMessagingProvider;
    private final DeviceTokenRepository deviceTokenRepository;

    public void sendPushNotification(
            String email, String title, String body) {

        FirebaseMessaging firebaseMessaging = firebaseMessagingProvider.getIfAvailable();
        if (firebaseMessaging == null) {
            log.debug("Firebase is not configured; skipping push notification for {}", email);
            return;
        }

        List<DeviceToken> devices =
                deviceTokenRepository.findAllByUser_Email(email);

        for (DeviceToken device : devices) {
            try {
                Message message = Message.builder()
                        .setToken(device.getToken())
                        .putData("title", title)
                        .putData("body", body)
                        .putData("url", "/notifications")
                        .build();

                firebaseMessaging.send(message);

                log.info("Push notification sent to user {}", email);

            } catch (Exception ex) {
                log.warn(
                        "Failed to send push notification to user {}",
                        email, ex);
            }
        }
    }
}
