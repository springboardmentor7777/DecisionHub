
package com.decisionhub.service;

import com.decisionhub.dto.DeviceTokenRequest;
import com.decisionhub.entity.DeviceToken;
import com.decisionhub.entity.User;
import com.decisionhub.repository.DeviceTokenRepository;
import com.decisionhub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class DeviceTokenService {

    private final DeviceTokenRepository deviceTokenRepository;
    private final UserRepository userRepository;

    @Transactional
    public void registerToken(String email, DeviceTokenRequest request) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        DeviceToken deviceToken = deviceTokenRepository
                .findByToken(request.token())
                .orElseGet(DeviceToken::new);

        deviceToken.setUser(user);
        deviceToken.setToken(request.token());

        deviceTokenRepository.save(deviceToken);
    }

    @Transactional
    public void removeToken(String email, String token) {

        deviceTokenRepository.deleteByTokenAndUser_Email(token, email);
    }
}
