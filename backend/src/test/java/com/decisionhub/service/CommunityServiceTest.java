package com.decisionhub.service;

import com.decisionhub.entity.Community;
import com.decisionhub.entity.CommunityMember;
import com.decisionhub.entity.CommunityRole;
import com.decisionhub.entity.MembershipStatus;
import com.decisionhub.entity.Role;
import com.decisionhub.entity.User;
import com.decisionhub.dto.CommunityMembershipStatusResponse;
import com.decisionhub.repository.CommunityMemberRepository;
import com.decisionhub.repository.CommunityRepository;
import com.decisionhub.repository.UserRepository;
import com.decisionhub.security.CommunitySecurity;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("CommunityService unit tests")
class CommunityServiceTest {

    @Mock private CommunityRepository communityRepository;
    @Mock private UserRepository userRepository;
    @Mock private CommunityMemberRepository communityMemberRepository;
    @Mock private CommunitySecurity communitySecurity;

    @InjectMocks
    private CommunityService communityService;

    private static final String EMAIL = "alice@decisionhub.com";
    private static final String COMM_NAME = "Tech Enthusiasts";
    private static final String DESCRIPTION = "A community for tech lovers";

    private User creator;
    private User applicant;
    private Community publicCommunity;
    private Community privateCommunity;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();

        Role userRole = new Role();
        userRole.setRoleId(1L);
        userRole.setRoleName("USER");

        creator = new User();
        creator.setUserId(1L);
        creator.setFullName("Alice Smith");
        creator.setEmail(EMAIL);
        creator.setRole(userRole);
        creator.setCreatedAt(LocalDateTime.of(2025, 1, 1, 12, 0));

        applicant = new User();
        applicant.setUserId(2L);
        applicant.setFullName("Bob Jones");
        applicant.setEmail("bob@decisionhub.com");
        applicant.setRole(userRole);

        publicCommunity = new Community();
        publicCommunity.setCommunityId(10L);
        publicCommunity.setCommunityName(COMM_NAME);
        publicCommunity.setDescription(DESCRIPTION);
        publicCommunity.setRequiresApproval(false);
        publicCommunity.setCreatedBy(creator);
        publicCommunity.setCreatedAt(LocalDateTime.now());

        privateCommunity = new Community();
        privateCommunity.setCommunityId(20L);
        privateCommunity.setCommunityName("Private Board");
        privateCommunity.setRequiresApproval(true);
        privateCommunity.setCreatedBy(creator);
        privateCommunity.setCreatedAt(LocalDateTime.now());
    }

    private void authenticateAs(String email) {
        Authentication auth = new UsernamePasswordAuthenticationToken(
                email, null, Collections.emptyList());
        SecurityContext ctx = SecurityContextHolder.createEmptyContext();
        ctx.setAuthentication(auth);
        SecurityContextHolder.setContext(ctx);
    }

    @Test
    @DisplayName("createCommunity() saves Community and registers creator as approved MODERATOR without changing global User role")
    void createCommunity_authenticatedUser_createsCreatorModeratorMembership() {
        authenticateAs(EMAIL);

        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(creator));
        when(communityRepository.save(any(Community.class))).thenReturn(publicCommunity);
        when(communityMemberRepository.save(any(CommunityMember.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        Community result = communityService.createCommunity(COMM_NAME, DESCRIPTION);

        assertNotNull(result);
        assertEquals(10L, result.getCommunityId());
        assertEquals("USER", creator.getRole().getRoleName());

        ArgumentCaptor<CommunityMember> memberCaptor = ArgumentCaptor.forClass(CommunityMember.class);
        verify(communityMemberRepository).save(memberCaptor.capture());

        CommunityMember membership = memberCaptor.getValue();
        assertEquals(creator, membership.getUser());
        assertEquals(CommunityRole.MODERATOR, membership.getRole());
        assertEquals(MembershipStatus.APPROVED, membership.getStatus());
        assertEquals(creator, membership.getReviewedBy());
    }

    @Test
    @DisplayName("createCommunity() sets name, description, createdBy and createdAt on the persisted entity")
    void createCommunity_fieldsMappedCorrectly() {
        authenticateAs(EMAIL);

        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(creator));
        when(communityRepository.save(any(Community.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        communityService.createCommunity(COMM_NAME, DESCRIPTION);

        ArgumentCaptor<Community> captor = ArgumentCaptor.forClass(Community.class);
        verify(communityRepository).save(captor.capture());

        Community captured = captor.getValue();
        assertEquals(COMM_NAME, captured.getCommunityName());
        assertEquals(DESCRIPTION, captured.getDescription());
        assertEquals(creator, captured.getCreatedBy());
        assertNotNull(captured.getCreatedAt());
    }

    @Test
    @DisplayName("createCommunity() throws IllegalStateException when SecurityContext has no authentication")
    void createCommunity_nullAuthentication_throwsIllegalStateException() {
        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> communityService.createCommunity(COMM_NAME, DESCRIPTION));

        assertEquals("User is not authenticated", ex.getMessage());
        verify(communityRepository, never()).save(any());
    }

    @Test
    @DisplayName("createCommunity() throws IllegalStateException when authenticated email is absent in DB")
    void createCommunity_userNotFound_throwsIllegalStateException() {
        authenticateAs(EMAIL);
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.empty());

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> communityService.createCommunity(COMM_NAME, DESCRIPTION));

        assertEquals("User not found", ex.getMessage());
        verify(communityRepository, never()).save(any());
    }

    @Test
    @DisplayName("joinCommunity() creates APPROVED membership on public communities and PENDING when requiresApproval=true")
    void joinCommunity_respectsRequiresApproval() {
        authenticateAs("bob@decisionhub.com");
        when(userRepository.findByEmail("bob@decisionhub.com")).thenReturn(Optional.of(applicant));
        when(communityRepository.findById(10L)).thenReturn(Optional.of(publicCommunity));
        when(communityRepository.findById(20L)).thenReturn(Optional.of(privateCommunity));
        when(communityMemberRepository.findByCommunity_CommunityIdAndUser_UserId(anyLong(), eq(2L)))
                .thenReturn(Optional.empty());
        when(communityMemberRepository.save(any(CommunityMember.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        CommunityMember publicJoin = communityService.joinCommunity(10L);
        assertEquals(MembershipStatus.APPROVED, publicJoin.getStatus());
        assertEquals(CommunityRole.MEMBER, publicJoin.getRole());

        CommunityMember privateRequest = communityService.joinCommunity(20L);
        assertEquals(MembershipStatus.PENDING, privateRequest.getStatus());
        assertEquals(CommunityRole.MEMBER, privateRequest.getRole());
    }

    @Test
    @DisplayName("getMyMembershipStatus() reports pending membership and NOT_MEMBER accurately")
    void getMyMembershipStatus_reportsCurrentUserState() {
        authenticateAs("bob@decisionhub.com");
        when(communityRepository.findById(20L)).thenReturn(Optional.of(privateCommunity));
        when(userRepository.findByEmail("bob@decisionhub.com")).thenReturn(Optional.of(applicant));
        CommunityMember pending = new CommunityMember(
                privateCommunity, applicant, CommunityRole.MEMBER, MembershipStatus.PENDING);
        when(communityMemberRepository.findByCommunity_CommunityIdAndUser_UserId(20L, 2L))
                .thenReturn(Optional.of(pending), Optional.empty());

        CommunityMembershipStatusResponse pendingStatus = communityService.getMyMembershipStatus(20L);
        CommunityMembershipStatusResponse notMemberStatus = communityService.getMyMembershipStatus(20L);

        assertEquals("PENDING", pendingStatus.status());
        assertEquals("MEMBER", pendingStatus.role());
        assertEquals("NOT_MEMBER", notMemberStatus.status());
        assertNull(notMemberStatus.role());
    }

    @Test
    @DisplayName("approveMember() and rejectMember() enforce moderator authorization and update membership status")
    void approveAndRejectMember_updatesStatusWithAuditFields() {
        authenticateAs(EMAIL);
        CommunityMember pending = new CommunityMember(
                privateCommunity, applicant, CommunityRole.MEMBER, MembershipStatus.PENDING);

        when(communityRepository.findById(20L)).thenReturn(Optional.of(privateCommunity));
        when(communityMemberRepository.findByCommunity_CommunityIdAndUser_UserId(20L, 2L))
                .thenReturn(Optional.of(pending));
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(creator));
        when(communityMemberRepository.save(any(CommunityMember.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        CommunityMember rejected = communityService.rejectMember(20L, 2L);
        assertEquals(MembershipStatus.REJECTED, rejected.getStatus());
        assertEquals(creator, rejected.getReviewedBy());
        assertNotNull(rejected.getReviewedAt());

        pending.setStatus(MembershipStatus.PENDING);
        CommunityMember approved = communityService.approveMember(20L, 2L);
        assertEquals(MembershipStatus.APPROVED, approved.getStatus());
        verify(communitySecurity, times(2)).requireModeratorOrAdmin(20L);
    }

    @Test
    @DisplayName("removeMember() marks member as REMOVED and blocks removing the community creator")
    void removeMember_marksRemovedAndProtectsCreator() {
        authenticateAs(EMAIL);
        CommunityMember member = new CommunityMember(
                publicCommunity, applicant, CommunityRole.MODERATOR, MembershipStatus.APPROVED);

        when(communityRepository.findById(10L)).thenReturn(Optional.of(publicCommunity));
        when(communityMemberRepository.findByCommunity_CommunityIdAndUser_UserId(10L, 2L))
                .thenReturn(Optional.of(member));
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(creator));
        when(communityMemberRepository.save(any(CommunityMember.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        CommunityMember removed = communityService.removeMember(10L, 2L);
        assertEquals(MembershipStatus.REMOVED, removed.getStatus());
        assertEquals(CommunityRole.MEMBER, removed.getRole());

        assertThrows(IllegalArgumentException.class,
                () -> communityService.removeMember(10L, 1L));
    }

    @Test
    @DisplayName("updateMemberRole() enforces creator/admin guard and prevents cross-community unauthorized access")
    void updateMemberRole_enforcesAuthorization() {
        authenticateAs("stranger@decisionhub.com");
        when(communityRepository.findById(10L)).thenReturn(Optional.of(publicCommunity));
        doThrow(new AccessDeniedException("Forbidden"))
                .when(communitySecurity).requireCreatorOrAdmin(10L);

        assertThrows(AccessDeniedException.class,
                () -> communityService.updateMemberRole(10L, 2L, "MODERATOR"));
    }
}
