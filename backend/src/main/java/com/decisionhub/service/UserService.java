
package com.decisionhub.service;

import com.decisionhub.dto.AdminUserResponse;
import com.decisionhub.dto.MentionResponse;
import com.decisionhub.dto.UserResponse;
import com.decisionhub.dto.RegisterRequest;
import com.decisionhub.entity.Community;
import com.decisionhub.entity.Discussion;
import com.decisionhub.entity.User;
import com.decisionhub.entity.Role;
import com.decisionhub.exception.EmailAlreadyExistsException;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.DiscussionRepository;
import com.decisionhub.repository.UserRepository;
import com.decisionhub.repository.RoleRepository;
import com.decisionhub.security.CommunitySecurity;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.lang.Nullable;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class UserService {

        private final UserRepository userRepository;
        private final RoleRepository roleRepository;
        private final PasswordEncoder passwordEncoder;
        @Nullable
        private final DiscussionRepository discussionRepository;
        @Nullable
        private final CommunitySecurity communitySecurity;

        public UserService(
                        UserRepository userRepository,
                        RoleRepository roleRepository,
                        PasswordEncoder passwordEncoder) {
                this(userRepository, roleRepository, passwordEncoder, null, null);
        }

        @Autowired
        public UserService(
                        UserRepository userRepository,
                        RoleRepository roleRepository,
                        PasswordEncoder passwordEncoder,
                        @Nullable DiscussionRepository discussionRepository,
                        @Nullable CommunitySecurity communitySecurity) {

                this.userRepository = userRepository;
                this.roleRepository = roleRepository;
                this.passwordEncoder = passwordEncoder;
                this.discussionRepository = discussionRepository;
                this.communitySecurity = communitySecurity;
        }

        /**
         * @deprecated Registration is handled exclusively by
         *             AuthService#register(RegisterRequest).
         */
        @Deprecated(since = "2026-11-16", forRemoval = true)
        public UserResponse registerUser(RegisterRequest request) {

                String email = request.getEmail().trim().toLowerCase();

                if (userRepository.existsByEmail(email)) {
                        throw new EmailAlreadyExistsException(
                                        "Email already registered");
                }

                Role defaultRole = roleRepository.findByRoleName("USER")
                                .orElseThrow(() -> new IllegalStateException(
                                                "USER role not found in database"));

                User user = new User();

                user.setFullName(request.getFullName().trim());
                user.setEmail(email);
                user.setPasswordHash(
                                passwordEncoder.encode(request.getPassword()));
                user.setRole(defaultRole);
                user.setCreatedAt(LocalDateTime.now());

                User savedUser = userRepository.save(user);

                return new UserResponse(
                                savedUser.getUserId(),
                                savedUser.getFullName(),
                                savedUser.getEmail(),
                                savedUser.getRole().getRoleName(),
                                savedUser.getCreatedAt());
        }

        // Get all users for Admin Dashboard
        public List<AdminUserResponse> getAllUsers() {
                return userRepository.findAll()
                                .stream()
                                .map(user -> new AdminUserResponse(
                                                user.getUserId(),
                                                user.getFullName(),
                                                user.getEmail(),
                                                user.getRole().getRoleName().toUpperCase(),
                                                user.getCreatedAt()))
                                .collect(Collectors.toList());
        }

        public UserResponse getUserById(Long id) {
                User user = userRepository.findById(id)
                                .orElseThrow(() -> new IllegalArgumentException("User not found"));

                return new UserResponse(
                                user.getUserId(),
                                user.getFullName(),
                                user.getEmail(),
                                user.getRole().getRoleName(),
                                user.getCreatedAt());
        }

        public UserResponse updateUser(Long id, String fullName) {
                User user = userRepository.findById(id)
                                .orElseThrow(() -> new IllegalArgumentException("User not found"));

                if (fullName != null && !fullName.isBlank()) {
                        user.setFullName(fullName.trim());
                }

                User saved = userRepository.save(user);

                return new UserResponse(
                                saved.getUserId(),
                                saved.getFullName(),
                                saved.getEmail(),
                                saved.getRole().getRoleName(),
                                saved.getCreatedAt());
        }

        @Transactional(readOnly = true)
        public List<MentionResponse> searchUsersForMentions(String query, Long discussionId) {
                String trimmed = query != null ? query.trim() : "";
                if (trimmed.isEmpty()) {
                        throw new IllegalArgumentException("Search query is required");
                }
                if (trimmed.length() > 100) {
                        throw new IllegalArgumentException("Search query must be at most 100 characters");
                }

                PageRequest limitTen = PageRequest.of(0, 10);
                if (discussionId != null && discussionRepository != null) {
                        Discussion discussion = discussionRepository.findById(discussionId)
                                        .orElseThrow(() -> new ResourceNotFoundException("Discussion not found"));

                        if (communitySecurity != null) {
                                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                                if (discussion.isHidden()
                                                && !communitySecurity.isModeratorOrAdminForCommunity(
                                                                discussion.getCommunity(), auth)) {
                                        throw new ResourceNotFoundException("Discussion not found");
                                }
                                communitySecurity.requireCommunityMemberAccess(discussion.getCommunity());
                        }
                }

                return userRepository.searchUsersForMention(trimmed, limitTen);
        }

        public UserResponse getUserByEmail(String email) {
                User user = userRepository.findByEmail(email)
                                .orElseThrow(() -> new IllegalArgumentException("User not found"));

                return new UserResponse(
                                user.getUserId(),
                                user.getFullName(),
                                user.getEmail(),
                                user.getRole().getRoleName(),
                                user.getCreatedAt());
        }
}
