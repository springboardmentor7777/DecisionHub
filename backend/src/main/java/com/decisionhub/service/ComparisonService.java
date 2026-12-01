package com.decisionhub.service;

import com.decisionhub.dto.ComparisonSessionRequest;
import com.decisionhub.dto.ComparisonSessionResponse;
import com.decisionhub.dto.ScoreUpdateRequest;
import com.decisionhub.entity.*;
import com.decisionhub.repository.*;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ComparisonService {

    private static final List<String> PREDEFINED_FACTORS =
            List.of("Cost", "Benefits", "Risk", "Time", "Convenience");

    private final ComparisonSessionRepository sessionRepo;
    private final ComparisonItemRepository itemRepo;
    private final ComparisonCriterionRepository criterionRepo;
    private final ComparisonScoreRepository scoreRepo;
    private final UserRepository userRepo;

    public ComparisonService(
            ComparisonSessionRepository sessionRepo,
            ComparisonItemRepository itemRepo,
            ComparisonCriterionRepository criterionRepo,
            ComparisonScoreRepository scoreRepo,
            UserRepository userRepo) {
        this.sessionRepo = sessionRepo;
        this.itemRepo = itemRepo;
        this.criterionRepo = criterionRepo;
        this.scoreRepo = scoreRepo;
        this.userRepo = userRepo;
    }

    /** Create a new comparison session with items and criteria. */
    @Transactional
    public ComparisonSessionResponse createSession(ComparisonSessionRequest request) {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepo.findByEmail(email)
                .orElseThrow(() -> new IllegalStateException("User not found"));

        // Validate: at least 2 items
        List<ComparisonSessionRequest.ItemRequest> itemReqs = request.getItems();
        if (itemReqs == null || itemReqs.size() < 2) {
            throw new IllegalArgumentException("At least 2 items are required for comparison");
        }

        // Validate: at least 1 criterion
        List<ComparisonSessionRequest.CriterionRequest> criteriaReqs = request.getCriteria();
        if (criteriaReqs == null || criteriaReqs.isEmpty()) {
            throw new IllegalArgumentException("At least 1 criterion is required");
        }

        // Check no duplicate criterion names
        long uniqueNames = criteriaReqs.stream()
                .map(c -> c.getCriterionName().trim().toLowerCase())
                .distinct().count();
        if (uniqueNames != criteriaReqs.size()) {
            throw new IllegalArgumentException("Duplicate criterion names are not allowed");
        }

        ComparisonSession session = new ComparisonSession();
        session.setCreatedBy(user);
        session.setTitle(request.getTitle().trim());
        session.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);
        session.setCreatedAt(LocalDateTime.now());
        session = sessionRepo.save(session);

        // Save items
        List<ComparisonItem> savedItems = new ArrayList<>();
        for (int i = 0; i < itemReqs.size(); i++) {
            ComparisonSessionRequest.ItemRequest ir = itemReqs.get(i);
            ComparisonItem item = new ComparisonItem();
            item.setSession(session);
            item.setItemName(ir.getItemName().trim());
            item.setPros(ir.getPros() != null ? ir.getPros().trim() : null);
            item.setCons(ir.getCons() != null ? ir.getCons().trim() : null);
            item.setSortOrder(ir.getSortOrder() != null ? ir.getSortOrder() : i);
            item.setCreatedAt(LocalDateTime.now());
            savedItems.add(itemRepo.save(item));
        }

        // Save criteria
        List<ComparisonCriterion> savedCriteria = new ArrayList<>();
        for (int i = 0; i < criteriaReqs.size(); i++) {
            ComparisonSessionRequest.CriterionRequest cr = criteriaReqs.get(i);
            ComparisonCriterion criterion = new ComparisonCriterion();
            criterion.setSession(session);
            criterion.setCriterionName(cr.getCriterionName().trim());
            criterion.setWeight(cr.getWeight() != null ? cr.getWeight() : 1);
            boolean isPredefined = PREDEFINED_FACTORS.stream()
                    .anyMatch(f -> f.equalsIgnoreCase(cr.getCriterionName().trim()));
            criterion.setIsPredefined(isPredefined || Boolean.TRUE.equals(cr.getIsPredefined()));
            criterion.setSortOrder(cr.getSortOrder() != null ? cr.getSortOrder() : i);
            savedCriteria.add(criterionRepo.save(criterion));
        }

        return toResponse(session, savedItems, savedCriteria, Collections.emptyList());
    }

    /** Get all comparison sessions for the current user. */
    public List<ComparisonSessionResponse> getMySessions() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepo.findByEmail(email)
                .orElseThrow(() -> new IllegalStateException("User not found"));

        return sessionRepo.findByCreatedBy_UserIdOrderByCreatedAtDesc(user.getUserId())
                .stream()
                .map(session -> {
                    List<ComparisonItem> items = itemRepo
                            .findBySession_SessionIdOrderBySortOrderAscCreatedAtAsc(session.getSessionId());
                    List<ComparisonCriterion> criteria = criterionRepo
                            .findBySession_SessionIdOrderBySortOrderAscCriterionNameAsc(session.getSessionId());
                    List<ComparisonScore> scores = scoreRepo
                            .findBySession_SessionId(session.getSessionId());
                    return toResponse(session, items, criteria, scores);
                })
                .collect(Collectors.toList());
    }

    /** Get a single comparison session (must be owner). */
    public ComparisonSessionResponse getSession(Long sessionId) {
        ComparisonSession session = sessionRepo.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Comparison not found"));
        requireOwner(session);

        List<ComparisonItem> items = itemRepo
                .findBySession_SessionIdOrderBySortOrderAscCreatedAtAsc(sessionId);
        List<ComparisonCriterion> criteria = criterionRepo
                .findBySession_SessionIdOrderBySortOrderAscCriterionNameAsc(sessionId);
        List<ComparisonScore> scores = scoreRepo.findBySession_SessionId(sessionId);

        return toResponse(session, items, criteria, scores);
    }

    /** Upsert a score for item × criterion. */
    @Transactional
    public ComparisonSessionResponse updateScore(Long sessionId, ScoreUpdateRequest request) {
        ComparisonSession session = sessionRepo.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Comparison not found"));
        requireOwner(session);

        ComparisonItem item = itemRepo.findById(request.getItemId())
                .orElseThrow(() -> new IllegalArgumentException("Item not found"));
        if (!item.getSession().getSessionId().equals(sessionId)) {
            throw new IllegalArgumentException("Item does not belong to this comparison");
        }

        ComparisonCriterion criterion = criterionRepo.findById(request.getCriterionId())
                .orElseThrow(() -> new IllegalArgumentException("Criterion not found"));
        if (!criterion.getSession().getSessionId().equals(sessionId)) {
            throw new IllegalArgumentException("Criterion does not belong to this comparison");
        }

        // Validate score range
        int score = request.getScore();
        if (score < 0 || score > 5) {
            throw new IllegalArgumentException("Score must be between 0 and 5");
        }

        ComparisonScore cs = scoreRepo
                .findByItem_ItemIdAndCriterion_CriterionId(item.getItemId(), criterion.getCriterionId())
                .orElse(new ComparisonScore());

        cs.setSession(session);
        cs.setItem(item);
        cs.setCriterion(criterion);
        cs.setScore(score);
        cs.setUpdatedAt(LocalDateTime.now());
        scoreRepo.save(cs);

        return getSession(sessionId);
    }

    /** Delete a comparison session (owner only). */
    @Transactional
    public void deleteSession(Long sessionId) {
        ComparisonSession session = sessionRepo.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Comparison not found"));
        requireOwner(session);
        scoreRepo.deleteBySession_SessionId(sessionId);
        criterionRepo.deleteBySession_SessionId(sessionId);
        itemRepo.deleteBySession_SessionId(sessionId);
        sessionRepo.delete(session);
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private void requireOwner(ComparisonSession session) {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        if (!session.getCreatedBy().getEmail().equals(email)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN,
                    "You are not the owner of this comparison");
        }
    }

    private ComparisonSessionResponse toResponse(
            ComparisonSession session,
            List<ComparisonItem> items,
            List<ComparisonCriterion> criteria,
            List<ComparisonScore> scores) {

        // Build score lookup: itemId → criterionId → score
        Map<Long, Map<Long, Integer>> scoreLookup = new HashMap<>();
        for (ComparisonScore s : scores) {
            scoreLookup
                    .computeIfAbsent(s.getItem().getItemId(), k -> new HashMap<>())
                    .put(s.getCriterion().getCriterionId(), s.getScore());
        }

        // Calculate weighted totals per item
        Map<Long, Integer> totals = new HashMap<>();
        for (ComparisonItem item : items) {
            int total = 0;
            for (ComparisonCriterion criterion : criteria) {
                int score = scoreLookup
                        .getOrDefault(item.getItemId(), Collections.emptyMap())
                        .getOrDefault(criterion.getCriterionId(), 0);
                total += score * criterion.getWeight();
            }
            totals.put(item.getItemId(), total);
        }

        // Rank items by weighted total (highest = rank 1). Ties: same rank.
        List<ComparisonItem> sorted = items.stream()
                .sorted(Comparator.comparingInt((ComparisonItem i) -> totals.getOrDefault(i.getItemId(), 0)).reversed())
                .collect(Collectors.toList());

        Map<Long, Integer> ranks = new HashMap<>();
        int rank = 1;
        int prev = Integer.MAX_VALUE;
        int sameCount = 0;
        for (int i = 0; i < sorted.size(); i++) {
            int t = totals.getOrDefault(sorted.get(i).getItemId(), 0);
            if (t < prev) {
                rank += sameCount;
                sameCount = 1;
                prev = t;
            } else {
                sameCount++;
            }
            ranks.put(sorted.get(i).getItemId(), rank);
        }

        // Map items
        List<ComparisonSessionResponse.ItemResponse> itemResponses = items.stream()
                .map(item -> {
                    ComparisonSessionResponse.ItemResponse ir = new ComparisonSessionResponse.ItemResponse();
                    ir.setItemId(item.getItemId());
                    ir.setItemName(item.getItemName());
                    ir.setPros(item.getPros());
                    ir.setCons(item.getCons());
                    ir.setSortOrder(item.getSortOrder());
                    ir.setWeightedTotal(totals.getOrDefault(item.getItemId(), 0));
                    ir.setRank(ranks.getOrDefault(item.getItemId(), 0));
                    return ir;
                })
                .collect(Collectors.toList());

        // Map criteria
        List<ComparisonSessionResponse.CriterionResponse> criterionResponses = criteria.stream()
                .map(c -> {
                    ComparisonSessionResponse.CriterionResponse cr = new ComparisonSessionResponse.CriterionResponse();
                    cr.setCriterionId(c.getCriterionId());
                    cr.setCriterionName(c.getCriterionName());
                    cr.setWeight(c.getWeight());
                    cr.setIsPredefined(c.getIsPredefined());
                    cr.setSortOrder(c.getSortOrder());
                    return cr;
                })
                .collect(Collectors.toList());

        // Map scores
        List<ComparisonSessionResponse.ScoreResponse> scoreResponses = scores.stream()
                .map(s -> {
                    ComparisonSessionResponse.ScoreResponse sr = new ComparisonSessionResponse.ScoreResponse();
                    sr.setScoreId(s.getScoreId());
                    sr.setItemId(s.getItem().getItemId());
                    sr.setCriterionId(s.getCriterion().getCriterionId());
                    sr.setScore(s.getScore());
                    return sr;
                })
                .collect(Collectors.toList());

        ComparisonSessionResponse response = new ComparisonSessionResponse();
        response.setSessionId(session.getSessionId());
        response.setTitle(session.getTitle());
        response.setDescription(session.getDescription());
        response.setCreatedByEmail(session.getCreatedBy().getEmail());
        response.setCreatedAt(session.getCreatedAt());
        response.setItems(itemResponses);
        response.setCriteria(criterionResponses);
        response.setScores(scoreResponses);
        return response;
    }
}
