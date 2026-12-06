package com.decisionhub.service;

import com.decisionhub.dto.DeviceTokenRequest;
import com.decisionhub.dto.DeviceTokenResponse;
import com.decisionhub.entity.DevicePlatform;
import com.decisionhub.entity.User;
import com.decisionhub.entity.UserDeviceToken;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.UserDeviceTokenRepository;
import com.decisionhub.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
public class DeviceTokenService {

    private final UserDeviceTokenRepository userDeviceTokenRepository;
    private final UserRepository userRepository;

    public DeviceTokenService(
            UserDeviceTokenRepository userDeviceTokenRepository,
            UserRepository userRepository) {
        this.userDeviceTokenRepository = userDeviceTokenRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public DeviceTokenResponse registerToken(String userEmail, DeviceTokenRequest request) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        String rawToken = request.getFcmToken() != null ? request.getFcmToken().trim() : "";
        if (rawToken.isEmpty()) {
            throw new IllegalArgumentException("FCM token is required");
        }

        DevicePlatform platform = parsePlatform(request.getPlatform());
        String deviceName = request.getDeviceName() != null && !request.getDeviceName().isBlank()
                ? request.getDeviceName().trim()
                : null;

        LocalDateTime now = LocalDateTime.now();

        UserDeviceToken entity = userDeviceTokenRepository.findByFcmToken(rawToken)
                .map(existing -> {
                    if (!existing.getUser().getUserId().equals(user.getUserId())) {
                        throw new AccessDeniedException("Device token belongs to another user");
                    }
                    existing.setPlatform(platform);
                    existing.setDeviceName(deviceName);
                    existing.setActive(true);
                    existing.setUpdatedAt(now);
                    return existing;
                })
                .orElseGet(() -> {
                    UserDeviceToken created = new UserDeviceToken();
                    created.setUser(user);
                    created.setFcmToken(rawToken);
                    created.setPlatform(platform);
                    created.setDeviceName(deviceName);
                    created.setActive(true);
                    created.setCreatedAt(now);
                    return created;
                });

        return toResponse(userDeviceTokenRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<DeviceTokenResponse> listActiveTokens(String userEmail) {
        return userDeviceTokenRepository.findByUser_EmailIgnoreCaseAndIsActiveTrueOrderByCreatedAtDesc(userEmail)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public void removeTokenById(Long tokenId, String userEmail) {
        UserDeviceToken token = userDeviceTokenRepository.findById(tokenId)
                .orElseThrow(() -> new ResourceNotFoundException("Device token not found"));

        if (!token.getUser().getEmail().equalsIgnoreCase(userEmail)) {
            throw new AccessDeniedException("You can only remove your own device tokens");
        }

        token.setActive(false);
        token.setUpdatedAt(LocalDateTime.now());
        userDeviceTokenRepository.save(token);
    }

    @Transactional
    public void removeTokenByValue(String fcmToken, String userEmail) {
        String trimmed = fcmToken != null ? fcmToken.trim() : "";
        if (trimmed.isEmpty()) {
            throw new IllegalArgumentException("FCM token is required");
        }

        UserDeviceToken token = userDeviceTokenRepository.findByFcmToken(trimmed)
                .orElseThrow(() -> new ResourceNotFoundException("Device token not found"));

        if (!token.getUser().getEmail().equalsIgnoreCase(userEmail)) {
            throw new AccessDeniedException("You can only remove your own device tokens");
        }

        token.setActive(false);
        token.setUpdatedAt(LocalDateTime.now());
        userDeviceTokenRepository.save(token);
    }

    public static String maskToken(String token) {
        if (token == null || token.length() <= 8) {
            return "****";
        }
        return token.substring(0, 4) + "..." + token.substring(token.length() - 4);
    }

    private DevicePlatform parsePlatform(String raw) {
        if (raw == null || raw.isBlank()) {
            return DevicePlatform.WEB;
        }
        try {
            return DevicePlatform.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid device platform: " + raw + ". Allowed: WEB, ANDROID, IOS");
        }
    }

    private DeviceTokenResponse toResponse(UserDeviceToken entity) {
        return new DeviceTokenResponse(
                entity.getTokenId(),
                maskToken(entity.getFcmToken()),
                entity.getPlatform() != null ? entity.getPlatform().name() : DevicePlatform.WEB.name(),
                entity.getDeviceName(),
                entity.isActive(),
                entity.getCreatedAt(),
                entity.getLastUsedAt());
    }
}
