
package com.decisionhub.controller;

import com.decisionhub.dto.DeviceTokenRequest;
import com.decisionhub.service.DeviceTokenService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/device-tokens")
@RequiredArgsConstructor
public class DeviceTokenController {

    private final DeviceTokenService deviceTokenService;

    @PostMapping
    public ResponseEntity<Void> registerToken(
            Authentication authentication,
            @Valid @RequestBody DeviceTokenRequest request) {

        deviceTokenService.registerToken(
                authentication.getName(), request);

        return ResponseEntity.noContent().build();
    }

    @DeleteMapping
    public ResponseEntity<Void> removeToken(
            Authentication authentication,
            @Valid @RequestBody DeviceTokenRequest request) {

        deviceTokenService.removeToken(
                authentication.getName(), request.token());

        return ResponseEntity.noContent().build();
    }
}
