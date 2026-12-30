package com.decisionhub.config;

import com.decisionhub.entity.Role;
import com.decisionhub.entity.User;
import com.decisionhub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class ModeratorBootstrap implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.bootstrap-moderator.email:}")
    private String email;

    @Value("${app.bootstrap-moderator.password:}")
    private String password;

    @Override
    public void run(String... args) {

        if (email.isBlank() || password.isBlank()) {
            return;
        }

        String normalized = email.trim().toLowerCase();

        User moderator = userRepository.findByEmail(normalized)
                .orElse(null);

        if (moderator == null) {
            moderator = User.builder()
                    .name("Moderator")
                    .email(normalized)
                    .password(passwordEncoder.encode(password))
                    .role(Role.COMMUNITY_MODERATOR)
                    .enabled(true)
                    .build();

            userRepository.save(moderator);
            log.info("Bootstrap moderator created: {}", normalized);
            return;
        }

        if (moderator.getRole() != Role.COMMUNITY_MODERATOR) {
            log.error("Moderator bootstrap skipped: account has a different role");
            return;
        }

        if (!passwordEncoder.matches(password, moderator.getPassword())) {
            moderator.setPassword(passwordEncoder.encode(password));
            userRepository.save(moderator);
            log.info("Bootstrap moderator password updated: {}", normalized);
        }
    }
}
