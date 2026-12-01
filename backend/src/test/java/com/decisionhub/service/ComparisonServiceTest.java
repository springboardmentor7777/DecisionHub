package com.decisionhub.service;

import com.decisionhub.dto.ComparisonSessionRequest;
import com.decisionhub.dto.ComparisonSessionResponse;
import com.decisionhub.dto.ScoreUpdateRequest;
import com.decisionhub.entity.*;
import com.decisionhub.repository.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("ComparisonService tests")
class ComparisonServiceTest {

    @Mock ComparisonSessionRepository sessionRepo;
    @Mock ComparisonItemRepository itemRepo;
    @Mock ComparisonCriterionRepository criterionRepo;
    @Mock ComparisonScoreRepository scoreRepo;
    @Mock UserRepository userRepo;

    @InjectMocks ComparisonService service;

    private User testUser;

    @BeforeEach
    void setUpSecurityContext() {
        testUser = new User();
        testUser.setUserId(1L);
        testUser.setEmail("alice@test.com");

        Authentication auth = mock(Authentication.class);
        when(auth.getName()).thenReturn("alice@test.com");
        SecurityContext ctx = mock(SecurityContext.class);
        when(ctx.getAuthentication()).thenReturn(auth);
        SecurityContextHolder.setContext(ctx);

        when(userRepo.findByEmail("alice@test.com")).thenReturn(Optional.of(testUser));
    }

    // ── Helper builders ───────────────────────────────────────────────────────

    private ComparisonSession stubSession(Long id) {
        ComparisonSession s = new ComparisonSession();
        s.setSessionId(id);
        s.setTitle("Test Comparison");
        s.setCreatedBy(testUser);
        s.setCreatedAt(LocalDateTime.now());
        return s;
    }

    private ComparisonSessionRequest buildRequest(int itemCount, int criteriaCount) {
        ComparisonSessionRequest req = new ComparisonSessionRequest();
        req.setTitle("Test");
        List<ComparisonSessionRequest.ItemRequest> items = new java.util.ArrayList<>();
        for (int i = 0; i < itemCount; i++) {
            ComparisonSessionRequest.ItemRequest ir = new ComparisonSessionRequest.ItemRequest();
            ir.setItemName("Option " + (i + 1));
            ir.setPros("Pro " + i);
            ir.setCons("Con " + i);
            items.add(ir);
        }
        req.setItems(items);
        List<ComparisonSessionRequest.CriterionRequest> criteria = new java.util.ArrayList<>();
        String[] names = {"Cost", "Benefits", "Risk", "Time", "Convenience"};
        for (int i = 0; i < criteriaCount; i++) {
            ComparisonSessionRequest.CriterionRequest cr = new ComparisonSessionRequest.CriterionRequest();
            cr.setCriterionName(names[i % names.length] + (criteriaCount > names.length ? i : ""));
            cr.setWeight(i + 1);
            criteria.add(cr);
        }
        req.setCriteria(criteria);
        return req;
    }

    // ── Tests ─────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("createSession — saves session, items, and criteria")
    void createSession_savesAll() {
        ComparisonSession saved = stubSession(10L);
        when(sessionRepo.save(any())).thenReturn(saved);

        ComparisonItem item1 = new ComparisonItem(); item1.setItemId(1L);
        item1.setItemName("Option 1"); item1.setSession(saved);
        ComparisonItem item2 = new ComparisonItem(); item2.setItemId(2L);
        item2.setItemName("Option 2"); item2.setSession(saved);
        when(itemRepo.save(any())).thenReturn(item1, item2);

        ComparisonCriterion c = new ComparisonCriterion(); c.setCriterionId(1L);
        c.setCriterionName("Cost"); c.setWeight(2); c.setSession(saved);
        when(criterionRepo.save(any())).thenReturn(c);

        ComparisonSessionRequest req = buildRequest(2, 1);
        ComparisonSessionResponse resp = service.createSession(req);

        assertThat(resp.getSessionId()).isEqualTo(10L);
        verify(sessionRepo).save(any());
        verify(itemRepo, times(2)).save(any());
        verify(criterionRepo).save(any());
    }

    @Test
    @DisplayName("createSession — rejects fewer than 2 items")
    void createSession_tooFewItems_throws() {
        ComparisonSessionRequest req = buildRequest(1, 1);
        assertThatThrownBy(() -> service.createSession(req))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("2 items");
    }

    @Test
    @DisplayName("createSession — rejects duplicate criterion names")
    void createSession_duplicateCriteria_throws() {
        ComparisonSessionRequest req = buildRequest(2, 1);
        // Add duplicate
        ComparisonSessionRequest.CriterionRequest dup = new ComparisonSessionRequest.CriterionRequest();
        dup.setCriterionName("Cost");
        req.getCriteria().add(dup);

        // We need 2 items and duplicate criteria - save won't be called
        ComparisonSession saved = stubSession(1L);
        when(sessionRepo.save(any())).thenReturn(saved);

        assertThatThrownBy(() -> service.createSession(req))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Duplicate");
    }

    @Test
    @DisplayName("createSession — predefined factors (Cost, Benefits, Risk, Time, Convenience) set isPredefined=true")
    void createSession_predefinedFactors_flagged() {
        ComparisonSession saved = stubSession(1L);
        when(sessionRepo.save(any())).thenReturn(saved);

        ComparisonItem i1 = new ComparisonItem(); i1.setItemId(1L); i1.setSession(saved);
        ComparisonItem i2 = new ComparisonItem(); i2.setItemId(2L); i2.setSession(saved);
        when(itemRepo.save(any())).thenReturn(i1, i2);

        // Capture saved criterion to verify isPredefined
        when(criterionRepo.save(argThat(c -> "Cost".equals(c.getCriterionName())))).thenAnswer(inv -> {
            ComparisonCriterion c = inv.getArgument(0);
            assertThat(c.getIsPredefined()).isTrue();
            c.setCriterionId(99L);
            c.setSession(saved);
            return c;
        });

        ComparisonSessionRequest req = buildRequest(2, 0);
        req.getCriteria().clear();
        ComparisonSessionRequest.CriterionRequest cr = new ComparisonSessionRequest.CriterionRequest();
        cr.setCriterionName("Cost");
        cr.setWeight(1);
        req.getCriteria().add(cr);

        service.createSession(req);
        verify(criterionRepo).save(argThat(c -> c.getIsPredefined()));
    }

    @Test
    @DisplayName("updateScore — upserts score and returns updated session")
    void updateScore_upserts() {
        ComparisonSession session = stubSession(5L);
        when(sessionRepo.findById(5L)).thenReturn(Optional.of(session));

        ComparisonItem item = new ComparisonItem(); item.setItemId(10L); item.setSession(session);
        when(itemRepo.findById(10L)).thenReturn(Optional.of(item));

        ComparisonCriterion criterion = new ComparisonCriterion(); criterion.setCriterionId(20L); criterion.setSession(session);
        when(criterionRepo.findById(20L)).thenReturn(Optional.of(criterion));

        when(scoreRepo.findByItem_ItemIdAndCriterion_CriterionId(10L, 20L)).thenReturn(Optional.empty());
        when(scoreRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // Stub re-fetch for getSession
        when(itemRepo.findBySession_SessionIdOrderBySortOrderAscCreatedAtAsc(5L)).thenReturn(List.of(item));
        when(criterionRepo.findBySession_SessionIdOrderBySortOrderAscCriterionNameAsc(5L)).thenReturn(List.of(criterion));
        when(scoreRepo.findBySession_SessionId(5L)).thenReturn(Collections.emptyList());

        ScoreUpdateRequest req = new ScoreUpdateRequest();
        req.setItemId(10L); req.setCriterionId(20L); req.setScore(4);

        ComparisonSessionResponse resp = service.updateScore(5L, req);
        assertThat(resp.getSessionId()).isEqualTo(5L);
        verify(scoreRepo).save(any());
    }

    @Test
    @DisplayName("updateScore — rejects score > 5")
    void updateScore_outOfRange_throws() {
        ComparisonSession session = stubSession(5L);
        when(sessionRepo.findById(5L)).thenReturn(Optional.of(session));

        ComparisonItem item = new ComparisonItem(); item.setItemId(10L); item.setSession(session);
        when(itemRepo.findById(10L)).thenReturn(Optional.of(item));

        ComparisonCriterion criterion = new ComparisonCriterion(); criterion.setCriterionId(20L); criterion.setSession(session);
        when(criterionRepo.findById(20L)).thenReturn(Optional.of(criterion));

        ScoreUpdateRequest req = new ScoreUpdateRequest();
        req.setItemId(10L); req.setCriterionId(20L); req.setScore(6);

        assertThatThrownBy(() -> service.updateScore(5L, req))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("0 and 5");
    }

    @Test
    @DisplayName("updateScore — forbidden for non-owner")
    void updateScore_nonOwner_throws() {
        User other = new User(); other.setEmail("bob@test.com");
        ComparisonSession session = stubSession(5L);
        session.setCreatedBy(other);
        when(sessionRepo.findById(5L)).thenReturn(Optional.of(session));

        ScoreUpdateRequest req = new ScoreUpdateRequest();
        req.setItemId(1L); req.setCriterionId(1L); req.setScore(3);

        assertThatThrownBy(() -> service.updateScore(5L, req))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
    }

    @Test
    @DisplayName("getMySessions — returns only sessions for current user")
    void getMySessions_returnsUserSessions() {
        ComparisonSession s = stubSession(1L);
        when(sessionRepo.findByCreatedBy_UserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(s));
        when(itemRepo.findBySession_SessionIdOrderBySortOrderAscCreatedAtAsc(1L)).thenReturn(Collections.emptyList());
        when(criterionRepo.findBySession_SessionIdOrderBySortOrderAscCriterionNameAsc(1L)).thenReturn(Collections.emptyList());
        when(scoreRepo.findBySession_SessionId(1L)).thenReturn(Collections.emptyList());

        List<ComparisonSessionResponse> result = service.getMySessions();
        assertThat(result).hasSize(1);
        assertThat(result.get(0).getSessionId()).isEqualTo(1L);
    }

    @Test
    @DisplayName("ranking — calculates weighted totals and assigns ranks correctly")
    void ranking_calculatedCorrectly() {
        ComparisonSession session = stubSession(1L);
        when(sessionRepo.findById(1L)).thenReturn(Optional.of(session));

        ComparisonItem item1 = new ComparisonItem(); item1.setItemId(1L); item1.setSession(session); item1.setItemName("A");
        ComparisonItem item2 = new ComparisonItem(); item2.setItemId(2L); item2.setSession(session); item2.setItemName("B");
        ComparisonCriterion c = new ComparisonCriterion(); c.setCriterionId(1L); c.setSession(session); c.setWeight(2);

        // Item1 score=4 → weighted=8; Item2 score=2 → weighted=4
        ComparisonScore s1 = new ComparisonScore(); s1.setItem(item1); s1.setCriterion(c); s1.setScore(4);
        ComparisonScore s2 = new ComparisonScore(); s2.setItem(item2); s2.setCriterion(c); s2.setScore(2);

        when(itemRepo.findBySession_SessionIdOrderBySortOrderAscCreatedAtAsc(1L)).thenReturn(List.of(item1, item2));
        when(criterionRepo.findBySession_SessionIdOrderBySortOrderAscCriterionNameAsc(1L)).thenReturn(List.of(c));
        when(scoreRepo.findBySession_SessionId(1L)).thenReturn(List.of(s1, s2));

        ComparisonSessionResponse resp = service.getSession(1L);
        ComparisonSessionResponse.ItemResponse respA = resp.getItems().stream().filter(i -> i.getItemId().equals(1L)).findFirst().orElseThrow();
        ComparisonSessionResponse.ItemResponse respB = resp.getItems().stream().filter(i -> i.getItemId().equals(2L)).findFirst().orElseThrow();

        assertThat(respA.getWeightedTotal()).isEqualTo(8);
        assertThat(respB.getWeightedTotal()).isEqualTo(4);
        assertThat(respA.getRank()).isEqualTo(1);
        assertThat(respB.getRank()).isEqualTo(2);
    }

    @Test
    @DisplayName("ranking — tie handling assigns same rank")
    void ranking_tiesGetSameRank() {
        ComparisonSession session = stubSession(2L);
        when(sessionRepo.findById(2L)).thenReturn(Optional.of(session));

        ComparisonItem item1 = new ComparisonItem(); item1.setItemId(1L); item1.setSession(session);
        ComparisonItem item2 = new ComparisonItem(); item2.setItemId(2L); item2.setSession(session);
        ComparisonCriterion c = new ComparisonCriterion(); c.setCriterionId(1L); c.setSession(session); c.setWeight(1);

        // Both score 3 → tie
        ComparisonScore s1 = new ComparisonScore(); s1.setItem(item1); s1.setCriterion(c); s1.setScore(3);
        ComparisonScore s2 = new ComparisonScore(); s2.setItem(item2); s2.setCriterion(c); s2.setScore(3);

        when(itemRepo.findBySession_SessionIdOrderBySortOrderAscCreatedAtAsc(2L)).thenReturn(List.of(item1, item2));
        when(criterionRepo.findBySession_SessionIdOrderBySortOrderAscCriterionNameAsc(2L)).thenReturn(List.of(c));
        when(scoreRepo.findBySession_SessionId(2L)).thenReturn(List.of(s1, s2));

        ComparisonSessionResponse resp = service.getSession(2L);
        // Both should have rank 1 (tied)
        assertThat(resp.getItems()).allMatch(i -> i.getRank() == 1);
    }
}
