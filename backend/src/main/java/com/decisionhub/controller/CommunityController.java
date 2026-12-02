package com.decisionhub.controller;

import com.decisionhub.dto.ApiDtos.*;
import com.decisionhub.entity.CommunityCategory;
import com.decisionhub.entity.PollType;
import com.decisionhub.service.BoardService;
import com.decisionhub.service.CommunityService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/communities")
public class CommunityController {
    private final CommunityService communities;
    private final BoardService boards;

    public CommunityController(CommunityService communities, BoardService boards) {
        this.communities = communities;
        this.boards = boards;
    }

    /** Optional filters: category (CAREER, EDUCATION, ...) and q (text in name or description). */
    @GetMapping
    public List<CommunityResponse> list(@RequestParam(required = false) String category,
                                        @RequestParam(required = false) String q,
                                        @AuthenticationPrincipal UserDetails user) {
        return communities.list(user == null ? null : user.getUsername(),
                RequestParams.parseEnum(CommunityCategory.class, category, "category"), q);
    }

    @GetMapping("/{id}")
    public CommunityResponse get(@PathVariable Long id, @AuthenticationPrincipal UserDetails user) {
        return communities.get(id, user == null ? null : user.getUsername());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CommunityResponse create(@AuthenticationPrincipal UserDetails user,
                                    @Valid @RequestBody CreateCommunityRequest request) {
        return communities.create(user.getUsername(), request);
    }

    @PutMapping("/{id}")
    public CommunityResponse update(@PathVariable Long id, @AuthenticationPrincipal UserDetails user,
                                    @Valid @RequestBody UpdateCommunityRequest request) {
        return communities.update(id, user.getUsername(), request);
    }

    @PostMapping("/{id}/members")
    public CommunityResponse join(@PathVariable Long id, @AuthenticationPrincipal UserDetails user) {
        return communities.join(id, user.getUsername());
    }

    @DeleteMapping("/{id}/members/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leave(@PathVariable Long id, @AuthenticationPrincipal UserDetails user) {
        communities.leave(id, user.getUsername());
    }

    @GetMapping("/{id}/members")
    public List<CommunityMemberResponse> members(@PathVariable Long id) {
        return communities.members(id);
    }

    @DeleteMapping("/{id}/members/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@PathVariable Long id, @PathVariable Long userId,
                             @AuthenticationPrincipal UserDetails user) {
        communities.removeMember(id, userId, user.getUsername());
    }

    /** Boards shared with this community. Optional filters: category (board category), q, pollType. */
    @GetMapping("/{id}/boards")
    public List<BoardResponse> boards(@PathVariable Long id, @AuthenticationPrincipal UserDetails user,
                                      @RequestParam(required = false) String category,
                                      @RequestParam(required = false) String q,
                                      @RequestParam(required = false) String pollType) {
        return boards.communityBoards(id, user == null ? null : user.getUsername(), category, q,
                RequestParams.parseEnum(PollType.class, pollType, "pollType"));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @AuthenticationPrincipal UserDetails user) {
        communities.delete(id, user.getUsername());
    }
}
