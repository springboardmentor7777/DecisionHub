package com.decisionhub.service;

import com.decisionhub.dto.UserDtos.UpdateProfileRequest;
import com.decisionhub.dto.UserDtos.UserResponse;
import com.decisionhub.entity.Role;
import com.decisionhub.entity.User;
import com.decisionhub.exception.BadRequestException;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {
    private final UserRepository userRepository;
    private final AuditLogService auditLogService;

    @Transactional(readOnly = true)
    public UserResponse getProfile(String email) {
        return UserResponse.from(findByEmail(email));
    }

    @Transactional
    public UserResponse updateProfile(String email, UpdateProfileRequest req) {
        User user = findByEmail(email);
        user.setName(req.name().trim());
        user.setBio(req.bio());
        user.setInterests(req.interests());
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listUsers() {
        return userRepository.findAll().stream().map(UserResponse::from).toList();
    }

    @Transactional
    public UserResponse changeRole(String actingAdminEmail, Long userId, Role newRole) {
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (target.getEmail().equals(actingAdminEmail)) {
            throw new BadRequestException("You cannot change your own role");
        }
        Role previousRole = target.getRole();
        target.setRole(newRole);
        User updated = userRepository.save(target);
        auditLogService.record(
                actingAdminEmail,
                "USER_ROLE_CHANGED",
                "USER_MANAGEMENT",
                userId,
                "Changed account role from " + previousRole + " to " + newRole + ".",
                "WARN"
        );
        return UserResponse.from(updated);
    }
    @Transactional
public UserResponse changeAccountStatus(
        String actingAdminEmail,
        Long userId,
        boolean enabled
) {
    User target = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found"));

    if (target.getEmail().equals(actingAdminEmail)) {
        throw new BadRequestException("You cannot disable your own account");
    }

    boolean previousStatus = target.isEnabled();
    target.setEnabled(enabled);

    User updated = userRepository.save(target);
    auditLogService.record(
            actingAdminEmail,
            enabled ? "USER_ACCOUNT_ENABLED" : "USER_ACCOUNT_DISABLED",
            "USER_MANAGEMENT",
            userId,
            "Changed account status from "
                    + (previousStatus ? "enabled" : "disabled")
                    + " to " + (enabled ? "enabled" : "disabled") + ".",
            "WARN"
    );
    return UserResponse.from(updated);
}
    private User findByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }
}