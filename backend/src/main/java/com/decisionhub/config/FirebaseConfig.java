package com.decisionhub.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.ByteArrayInputStream;
import java.io.FileInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * Configures FirebaseMessaging only when FCM is explicitly enabled and credentials exist.
 * Missing or invalid credentials log a warning without blocking application startup.
 */
@Configuration
public class FirebaseConfig {

    private static final Logger log = LoggerFactory.getLogger(FirebaseConfig.class);

    @Bean
    @ConditionalOnProperty(name = "app.notifications.fcm.enabled", havingValue = "true")
    public FirebaseMessaging firebaseMessaging(
            @Value("${app.notifications.fcm.credentials-path:}") String credentialsPath,
            @Value("${app.notifications.fcm.credentials-json:}") String credentialsJson) {

        try {
            if (!FirebaseApp.getApps().isEmpty()) {
                return FirebaseMessaging.getInstance(FirebaseApp.getApps().get(0));
            }

            InputStream stream = openCredentialsStream(credentialsPath, credentialsJson);
            if (stream == null) {
                log.warn("FCM is enabled but no Firebase credentials path or JSON is configured; push delivery disabled.");
                return null;
            }

            try (InputStream is = stream) {
                FirebaseOptions options = FirebaseOptions.builder()
                        .setCredentials(GoogleCredentials.fromStream(is))
                        .build();
                FirebaseApp app = FirebaseApp.initializeApp(options);
                log.info("FirebaseApp initialized for FCM push notifications.");
                return FirebaseMessaging.getInstance(app);
            }
        } catch (Exception ex) {
            log.warn("Failed to initialize FirebaseApp ({}); push delivery disabled.", ex.getClass().getSimpleName());
            return null;
        }
    }

    private InputStream openCredentialsStream(String path, String json) throws Exception {
        if (json != null && !json.isBlank()) {
            return new ByteArrayInputStream(json.getBytes(StandardCharsets.UTF_8));
        }
        if (path != null && !path.isBlank()) {
            return new FileInputStream(path.trim());
        }
        return null;
    }
}
