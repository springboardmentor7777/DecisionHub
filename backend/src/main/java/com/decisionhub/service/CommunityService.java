
package com.decisionhub.service;

import com.decisionhub.entity.Community;
import com.decisionhub.entity.User;
import com.decisionhub.repository.CommunityRepository;
import com.decisionhub.repository.UserRepository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class CommunityService {

    private final CommunityRepository communityRepository;
    private final UserRepository userRepository;

    public CommunityService(
            CommunityRepository communityRepository,
            UserRepository userRepository) {
        this.communityRepository = communityRepository;
        this.userRepository = userRepository;
    }

    public Community createCommunity(String name, String description) {
        return createCommunity(name, description, "General");
    }

    public Community createCommunity(String name, String description, String category) {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null || !authentication.isAuthenticated()) {
            throw new IllegalStateException("User is not authenticated");
        }

        User creator = userRepository.findByEmail(
                authentication.getName()
        ).orElseThrow(() -> new IllegalStateException(
                "User not found"));

        Community community = new Community();
        community.setCommunityName(name);
        community.setDescription(description);
        community.setCategory(category == null || category.isBlank() ? "General" : category.trim());
        community.setCreatedBy(creator);
        community.setCreatedAt(LocalDateTime.now());

        return communityRepository.save(community);
    }

    // B10 — Pageable overload for scalable list retrieval
    public Page<Community> getAllCommunities(Pageable pageable) {
        return communityRepository.findAll(pageable);
    }

    public List<Community> getAllCommunities() {
        return communityRepository.findAll();
    }

    public List<Community> getCommunitiesByCategory(String category) {
        if (category == null || category.isBlank()) return getAllCommunities();
        return communityRepository.findByCategoryIgnoreCase(category.trim());
    }

    public Community getCommunityById(Long id) {
        return communityRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Community not found"));
    }

    @Transactional
    public Community updateCommunity(Long id, String name, String description, String category) {
        Community community = getCommunityById(id);
        requireOwner(community);
        if (name != null && !name.isBlank()) community.setCommunityName(name.trim());
        if (description != null) community.setDescription(description);
        if (category != null && !category.isBlank()) community.setCategory(category.trim());
        return communityRepository.save(community);
    }

    @Transactional
    public void deleteCommunity(Long id) {
        Community community = getCommunityById(id);
        requireOwner(community);
        communityRepository.delete(community);
    }

    @Transactional
    public Community joinCommunity(Long id) {
        Community community = getCommunityById(id);
        User user = currentUser();
        community.getMembers().add(user);
        return communityRepository.save(community);
    }

    @Transactional
    public Community leaveCommunity(Long id) {
        Community community = getCommunityById(id);
        Long userId = currentUser().getUserId();
        community.getMembers().removeIf(member -> member.getUserId().equals(userId));
        return communityRepository.save(community);
    }

    @Transactional(readOnly = true)
    public List<User> getCommunityMembers(Long id) {
        return List.copyOf(getCommunityById(id).getMembers());
    }

    private User currentUser() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    private void requireOwner(Community community) {
        User current = currentUser();
        if (community.getCreatedBy() == null || !community.getCreatedBy().getUserId().equals(current.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the community creator can manage it");
        }
    }
}
