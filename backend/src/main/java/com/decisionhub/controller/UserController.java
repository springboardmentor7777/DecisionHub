
package com.decisionhub.controller;

import com.decisionhub.entity.User;
import com.decisionhub.repository.UserRepository;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserRepository userRepository;

    public UserController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/me")
    public Map<String, Object> getCurrentUser(
            @AuthenticationPrincipal User user) {

        return toUserResponse(user);
    }

    @GetMapping("/count")
    public Map<String, Long> getTotalUsers() {

        return Map.of(
                "totalUsers", userRepository.count()
        );
    }

    @GetMapping
    public List<Map<String, Object>> getAllUsers() {

        return userRepository.findAll()
                .stream()
                .map(this::toUserResponse)
                .toList();
    }

    private Map<String, Object> toUserResponse(User user) {

        return Map.of(
                "id", user.getId(),
                "fullName", user.getFullName(),
                "email", user.getEmail(),
                "role", user.getRole().name()
        );
    }
}
