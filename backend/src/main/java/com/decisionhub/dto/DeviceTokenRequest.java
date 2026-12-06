package com.decisionhub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class DeviceTokenRequest {

    @NotBlank(message = "FCM token is required")
    @Size(max = 512, message = "FCM token must be at most 512 characters")
    private String fcmToken;

    @NotBlank(message = "Platform is required")
    private String platform = "WEB";

    @Size(max = 100, message = "Device name must be at most 100 characters")
    private String deviceName;

    public String getFcmToken() { return fcmToken; }
    public void setFcmToken(String fcmToken) { this.fcmToken = fcmToken; }

    public String getPlatform() { return platform; }
    public void setPlatform(String platform) { this.platform = platform; }

    public String getDeviceName() { return deviceName; }
    public void setDeviceName(String deviceName) { this.deviceName = deviceName; }
}
