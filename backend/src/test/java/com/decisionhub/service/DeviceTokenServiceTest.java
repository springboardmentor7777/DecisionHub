package com.decisionhub.service;

import com.decisionhub.dto.DeviceTokenRequest;
import com.decisionhub.dto.DeviceTokenResponse;
import com.decisionhub.entity.DevicePlatform;
import com.decisionhub.entity.User;
import com.decisionhub.entity.UserDeviceToken;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.UserDeviceTokenRepository;
import com.decisionhub.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("DeviceTokenService unit tests")
class DeviceTokenServiceTest {

    @Mock private UserDeviceTokenRepository userDeviceTokenRepository;
    @Mock private UserRepository userRepository;

    @InjectMocks private DeviceTokenService deviceTokenService;

    private User alice;
    private User bob;

    @BeforeEach
    void setUp() {
        alice = new User();
        alice.setUserId(1L);
        alice.setEmail("alice@decisionhub.com");
        alice.setFullName("Alice");

        bob = new User();
        bob.setUserId(2L);
        bob.setEmail("bob@decisionhub.com");
        bob.setFullName("Bob");
    }

    @Test
    @DisplayName("registerToken() saves new token and returns masked response")
    void registerToken_newToken_returnsMasked() {
        DeviceTokenRequest req = new DeviceTokenRequest();
        req.setFcmToken("abcd1234567890wxyz");
        req.setPlatform("android");
        req.setDeviceName("Pixel 9");

        when(userRepository.findByEmail("alice@decisionhub.com")).thenReturn(Optional.of(alice));
        when(userDeviceTokenRepository.findByFcmToken("abcd1234567890wxyz")).thenReturn(Optional.empty());
        when(userDeviceTokenRepository.save(any(UserDeviceToken.class))).thenAnswer(inv -> {
            UserDeviceToken saved = inv.getArgument(0);
            saved.setTokenId(42L);
            return saved;
        });

        DeviceTokenResponse res = deviceTokenService.registerToken("alice@decisionhub.com", req);

        assertEquals(42L, res.getTokenId());
        assertEquals("abcd...wxyz", res.getMaskedToken());
        assertEquals("ANDROID", res.getPlatform());
        assertEquals("Pixel 9", res.getDeviceName());
        assertTrue(res.isActive());
    }

    @Test
    @DisplayName("registerToken() rejects token registered to another user with AccessDeniedException")
    void registerToken_ownedByAnotherUser_throws403() {
        DeviceTokenRequest req = new DeviceTokenRequest();
        req.setFcmToken("shared-token-123456");
        req.setPlatform("WEB");

        UserDeviceToken existing = new UserDeviceToken();
        existing.setTokenId(9L);
        existing.setUser(bob);
        existing.setFcmToken("shared-token-123456");

        when(userRepository.findByEmail("alice@decisionhub.com")).thenReturn(Optional.of(alice));
        when(userDeviceTokenRepository.findByFcmToken("shared-token-123456")).thenReturn(Optional.of(existing));

        assertThrows(AccessDeniedException.class,
                () -> deviceTokenService.registerToken("alice@decisionhub.com", req));
        verify(userDeviceTokenRepository, never()).save(any());
    }

    @Test
    @DisplayName("registerToken() throws IllegalArgumentException on unsupported platform")
    void registerToken_invalidPlatform_throwsBadRequest() {
        DeviceTokenRequest req = new DeviceTokenRequest();
        req.setFcmToken("token-abc-123456789");
        req.setPlatform("DESKTOP_WINDOWS");

        when(userRepository.findByEmail("alice@decisionhub.com")).thenReturn(Optional.of(alice));

        assertThrows(IllegalArgumentException.class,
                () -> deviceTokenService.registerToken("alice@decisionhub.com", req));
    }

    @Test
    @DisplayName("removeTokenById() deactivates own token")
    void removeTokenById_owner_deactivates() {
        UserDeviceToken token = new UserDeviceToken();
        token.setTokenId(7L);
        token.setUser(alice);
        token.setFcmToken("token-1234-5678-9012");
        token.setPlatform(DevicePlatform.WEB);
        token.setActive(true);
        token.setCreatedAt(LocalDateTime.now());

        when(userDeviceTokenRepository.findById(7L)).thenReturn(Optional.of(token));

        deviceTokenService.removeTokenById(7L, "alice@decisionhub.com");

        assertFalse(token.isActive());
        verify(userDeviceTokenRepository).save(token);
    }

    @Test
    @DisplayName("removeTokenById() rejects another user's token with AccessDeniedException")
    void removeTokenById_nonOwner_throws403() {
        UserDeviceToken token = new UserDeviceToken();
        token.setTokenId(7L);
        token.setUser(bob);
        token.setFcmToken("bob-token-12345678");
        token.setActive(true);

        when(userDeviceTokenRepository.findById(7L)).thenReturn(Optional.of(token));

        assertThrows(AccessDeniedException.class,
                () -> deviceTokenService.removeTokenById(7L, "alice@decisionhub.com"));
        assertTrue(token.isActive());
    }

    @Test
    @DisplayName("removeTokenByValue() throws ResourceNotFoundException when absent")
    void removeTokenByValue_notFound_throws404() {
        when(userDeviceTokenRepository.findByFcmToken("missing-token")).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> deviceTokenService.removeTokenByValue("missing-token", "alice@decisionhub.com"));
    }

    @Test
    @DisplayName("listActiveTokens() returns masked active tokens for user")
    void listActiveTokens_returnsMasked() {
        UserDeviceToken token = new UserDeviceToken();
        token.setTokenId(15L);
        token.setUser(alice);
        token.setFcmToken("aaaa11112222bbbb");
        token.setPlatform(DevicePlatform.IOS);
        token.setActive(true);
        token.setCreatedAt(LocalDateTime.now());

        when(userDeviceTokenRepository.findByUser_EmailIgnoreCaseAndIsActiveTrueOrderByCreatedAtDesc("alice@decisionhub.com"))
                .thenReturn(List.of(token));

        List<DeviceTokenResponse> list = deviceTokenService.listActiveTokens("alice@decisionhub.com");

        assertEquals(1, list.size());
        assertEquals("aaaa...bbbb", list.get(0).getMaskedToken());
    }
}
