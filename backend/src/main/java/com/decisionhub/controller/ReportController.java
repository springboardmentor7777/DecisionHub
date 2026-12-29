package com.decisionhub.controller;

import com.decisionhub.entity.*;
import com.decisionhub.repository.*;
import com.decisionhub.service.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDateTime;
import java.util.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping({"/api/moderation/reports", "/api/reports"})
@RequiredArgsConstructor
@Transactional
public class ReportController {
    private final ReportRepository reports;
    private final CommentRepository comments;
    private final CommunityRepository groups;
    private final UserRepository users;
    private final DecisionRepository boards;
    private final BoardAccess access;
    private final Inbox inbox;

    public record Complaint(@NotNull UUID targetId, @NotNull @Pattern(regexp="COMMENT|DECISION|COMMUNITY|USER")
                            String targetType, @NotBlank @Size(max=2000) String reason) {}
    public record Review(@Size(max=1000) String notes, boolean removeComment) {}

    @PostMapping
    public Report submit(@Valid @RequestBody Complaint body, @AuthenticationPrincipal User actor) {
        UUID id = body.targetId();
        switch (body.targetType()) {
            case "COMMENT" -> access.read(comments.findById(id).orElseThrow(
                    () -> new ResponseStatusException(NOT_FOUND)).getDecision().getId(), actor);
            case "DECISION" -> access.read(id, actor);
            case "COMMUNITY" -> { if (!groups.existsById(id)) throw new ResponseStatusException(NOT_FOUND); }
            case "USER" -> { if (!users.existsById(id)) throw new ResponseStatusException(NOT_FOUND); }
        }
        return reports.save(Report.builder().reporterId(actor.getId()).targetType(body.targetType())
                .targetId(id).reason(body.reason().trim()).status("PENDING").createdAt(LocalDateTime.now()).build());
    }

    private boolean allowed(Report r, User actor) {
        if (actor.getRole() == Role.ADMINISTRATOR) return true;
        UUID id = r.getTargetId();
        UUID community = switch (r.getTargetType()) {
            case "COMMENT" -> comments.findById(id).map(c -> c.getDecision().getCommunityId()).orElse(null);
            case "DECISION" -> boards.findById(id).map(Decision::getCommunityId).orElse(null);
            case "COMMUNITY" -> id;
            default -> null;
        };
        return access.mayModerate(actor, community);
    }

    @GetMapping
    @Transactional(readOnly=true)
    public List<Report> list(@AuthenticationPrincipal User actor) {
        var visible = reports.findAll().stream().filter(r -> allowed(r, actor)).toList();
        for (Report r : visible) {
            UUID id = r.getTargetId();
            r.setTargetPreview(switch (r.getTargetType()) {
                case "COMMENT" -> comments.findById(id).map(Comment::getContent).orElse(null);
                case "DECISION" -> boards.findById(id).map(Decision::getTitle).orElse(null);
                case "COMMUNITY" -> groups.findById(id).map(Community::getName).orElse(null);
                case "USER" -> users.findById(id).map(User::getFullName).orElse(null);
                default -> null;
            });
        }
        return visible;
    }

    @PostMapping("/{id}/{action:resolve|reject}")
    public Report review(@PathVariable UUID id, @PathVariable String action,
                         @Valid @RequestBody(required=false) Review body, @AuthenticationPrincipal User actor) {
        Report r = reports.lockById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        if (!allowed(r, actor)) throw new ResponseStatusException(FORBIDDEN);
        if (!Set.of("PENDING", "REVIEWED").contains(r.getStatus())) {
            throw new ResponseStatusException(CONFLICT, "This report has already been closed");
        }
        if (body != null && body.removeComment()) {
            if (!"COMMENT".equals(r.getTargetType()) || !"resolve".equals(action)) {
                throw new ResponseStatusException(BAD_REQUEST, "Only a comment report can remove a comment");
            }
            comments.findById(r.getTargetId()).orElseThrow(() -> new ResponseStatusException(NOT_FOUND)).redact();
        }
        r.setStatus("resolve".equals(action) ? "RESOLVED" : "REJECTED");
        r.setResolvedAt(LocalDateTime.now());
        r.setResolvedBy(actor.getId());
        r.setResolutionNotes(body == null ? null : body.notes());
        inbox.send(r.getReporterId(), "REPORT", "Your report was " + r.getStatus().toLowerCase(Locale.ROOT), id);
        return r;
    }
}
