package com.decisionhub.controller;

import com.decisionhub.dto.DeviceTokenRequest;
import com.decisionhub.dto.DeviceTokenResponse;
import com.decisionhub.service.DeviceTokenService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notifications/devices")
public class DeviceTokenController {

    private final DeviceTokenService deviceTokenService;

    public DeviceTokenController(DeviceTokenService deviceTokenService) {
        this.deviceTokenService = deviceTokenService;
    }

    @PostMapping
    public ResponseEntity<DeviceTokenResponse> registerToken(
            @Valid @RequestBody DeviceTokenRequest request,
            @AuthenticationPrincipal UserDetails userDetails) {
        DeviceTokenResponse response = deviceTokenService.registerToken(userDetails.getUsername(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<DeviceTokenResponse>> listOwnTokens(
            @AuthenticationPrincipal UserDetails userDetails) {
        return ResponseEntity.ok(deviceTokenService.listActiveTokens(userDetails.getUsername()));
    }

    @DeleteMapping("/{tokenId}")
    public ResponseEntity<Void> removeById(
            @PathVariable Long tokenId,
            @AuthenticationPrincipal UserDetails userDetails) {
        deviceTokenService.removeTokenById(tokenId, userDetails.getUsername());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping
    public ResponseEntity<Void> removeByToken(
            @RequestParam("token") String fcmToken,
            @AuthenticationPrincipal UserDetails userDetails) {
        deviceTokenService.removeTokenByValue(fcmToken, userDetails.getUsername());
        return ResponseEntity.noContent().build();
    }
}
