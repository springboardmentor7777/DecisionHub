package com.decisionhub.service;

import com.decisionhub.entity.AppUser;
import com.decisionhub.repository.UserRepository;
import java.time.Duration;
import java.time.Instant;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LoginAttemptService {
    private static final int MAX_FAILED_ATTEMPTS = 3;
    private static final Duration LOCK_DURATION = Duration.ofMinutes(15);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    public LoginAttemptService(UserRepository users, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public LoginResult verifyPassword(String email, String password) {
        AppUser user = users.findForUpdateByEmail(email).orElse(null);
        if (user == null) {
            return new LoginResult(LoginStatus.INVALID_CREDENTIALS, null);
        }

        Instant now = Instant.now();
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(now)) {
            return new LoginResult(LoginStatus.LOCKED, null);
        }

        if (user.getLockedUntil() != null) {
            user.setLockedUntil(null);
            user.setFailedLoginAttempts(0);
        }

        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            int failedAttempts = user.getFailedLoginAttempts() + 1;
            user.setFailedLoginAttempts(failedAttempts);
            if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
                user.setLockedUntil(now.plus(LOCK_DURATION));
                return new LoginResult(LoginStatus.LOCKED, null);
            }
            return new LoginResult(LoginStatus.INVALID_CREDENTIALS, null);
        }

        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        return new LoginResult(LoginStatus.AUTHENTICATED, user);
    }

    public enum LoginStatus {
        AUTHENTICATED,
        INVALID_CREDENTIALS,
        LOCKED
    }

    public record LoginResult(LoginStatus status, AppUser user) {}
}
