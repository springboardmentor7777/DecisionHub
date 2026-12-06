package com.decisionhub.dto;

import java.time.LocalDateTime;

public class DeviceTokenResponse {

    private Long tokenId;
    private String maskedToken;
    private String platform;
    private String deviceName;
    private boolean active;
    private LocalDateTime createdAt;
    private LocalDateTime lastUsedAt;

    public DeviceTokenResponse(
            Long tokenId,
            String maskedToken,
            String platform,
            String deviceName,
            boolean active,
            LocalDateTime createdAt,
            LocalDateTime lastUsedAt) {
        this.tokenId = tokenId;
        this.maskedToken = maskedToken;
        this.platform = platform;
        this.deviceName = deviceName;
        this.active = active;
        this.createdAt = createdAt;
        this.lastUsedAt = lastUsedAt;
    }

    public Long getTokenId() { return tokenId; }
    public String getMaskedToken() { return maskedToken; }
    public String getPlatform() { return platform; }
    public String getDeviceName() { return deviceName; }
    public boolean isActive() { return active; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getLastUsedAt() { return lastUsedAt; }
}
