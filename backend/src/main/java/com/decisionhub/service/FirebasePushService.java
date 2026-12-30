
package com.decisionhub.service;

import com.decisionhub.entity.DeviceToken;
import com.decisionhub.repository.DeviceTokenRepository;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.Message;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class FirebasePushService {

    private final FirebaseMessaging firebaseMessaging;
    private final DeviceTokenRepository deviceTokenRepository;

    public void sendPushNotification(
            String email, String title, String body) {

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
