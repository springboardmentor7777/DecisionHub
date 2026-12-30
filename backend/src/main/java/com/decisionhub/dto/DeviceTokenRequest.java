
package com.decisionhub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DeviceTokenRequest(
    @NotBlank(message = "FCM token is required")
    @Size(max = 4096, message = "FCM token is too long")
    String token
) {
}
