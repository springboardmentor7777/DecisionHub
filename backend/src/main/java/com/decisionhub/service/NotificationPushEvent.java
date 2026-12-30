
package com.decisionhub.service;

public record NotificationPushEvent(
        String email,
        String title,
        String body
) {
}
