package com.decisionhub;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.decisionhub.entity.AppUser;
import com.decisionhub.entity.Role;
import com.decisionhub.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CommunityApiTest {
    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository users;

    // ---------- browsing ----------

    @Test
    void communitiesCanBeFilteredByCategoryAndText() throws Exception {
        Account owner = register("comm-filter-owner@example.com", "Owner", Role.USER);
        createCommunity(owner.token(), "Career Hub Zq1", "CAREER");
        createCommunity(owner.token(), "Travel Club Zq1", "TRAVEL");

        // category filter is case-insensitive
        mockMvc.perform(get("/api/communities").param("category", "career"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.name=='Career Hub Zq1')]").isNotEmpty())
                .andExpect(jsonPath("$[?(@.name=='Travel Club Zq1')]").isEmpty());

        mockMvc.perform(get("/api/communities").param("q", "travel club zq1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].category").value("TRAVEL"));

        mockMvc.perform(get("/api/communities").param("category", "BOGUS"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").isNotEmpty());
    }

    @Test
    void theMembershipFlagFollowsTheCaller() throws Exception {
        Account owner = register("comm-flag-owner@example.com", "Owner", Role.USER);
        Account stranger = register("comm-flag-stranger@example.com", "Stranger", Role.USER);
        JsonNode community = createCommunity(owner.token(), "Flag Club Zq2", "FINANCE");
        long id = community.get("id").asLong();

        mockMvc.perform(get("/api/communities").param("q", "flag club zq2"))
                .andExpect(jsonPath("$[0].member").value(false))
                .andExpect(jsonPath("$[0].memberCount").value(1));
        mockMvc.perform(get("/api/communities").param("q", "flag club zq2")
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(jsonPath("$[0].member").value(true));
        mockMvc.perform(get("/api/communities").param("q", "flag club zq2")
                        .header("Authorization", "Bearer " + stranger.token()))
                .andExpect(jsonPath("$[0].member").value(false));

        mockMvc.perform(post("/api/communities/" + id + "/members")
                        .header("Authorization", "Bearer " + stranger.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.member").value(true));

        mockMvc.perform(get("/api/communities/" + id).header("Authorization", "Bearer " + stranger.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Flag Club Zq2"))
                .andExpect(jsonPath("$.member").value(true))
                .andExpect(jsonPath("$.memberCount").value(2));
        mockMvc.perform(get("/api/communities/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.member").value(false));
        mockMvc.perform(get("/api/communities/999999")).andExpect(status().isNotFound());
    }

    // ---------- joining, leaving, editing ----------

    @Test
    void joiningTwiceDoesNothingAndMembersCanLeave() throws Exception {
        Account owner = register("comm-join-owner@example.com", "Owner", Role.USER);
        Account member = register("comm-join-member@example.com", "Member", Role.USER);
        long id = createCommunity(owner.token(), "Join Club Zq3", "EDUCATION").get("id").asLong();

        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post("/api/communities/" + id + "/members")
                            .header("Authorization", "Bearer " + member.token()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.memberCount").value(2));
        }
        mockMvc.perform(delete("/api/communities/" + id + "/members/me")
                        .header("Authorization", "Bearer " + member.token()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/communities/" + id))
                .andExpect(jsonPath("$.memberCount").value(1));

        // the owner cannot leave
        mockMvc.perform(delete("/api/communities/" + id + "/members/me")
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void theOwnerOrAnAdministratorCanEditACommunity() throws Exception {
        Account owner = register("comm-edit-owner@example.com", "Owner", Role.USER);
        Account other = register("comm-edit-other@example.com", "Other", Role.USER);
        Account admin = register("comm-edit-admin@example.com", "Admin", Role.ADMIN);
        long id = createCommunity(owner.token(), "Edit Club Zq4", "LIFESTYLE").get("id").asLong();
        createCommunity(owner.token(), "Taken Name Zq4", "LIFESTYLE");

        mockMvc.perform(put("/api/communities/" + id)
                        .header("Authorization", "Bearer " + owner.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Edited Club Zq4\",\"description\":\"New text\",\"category\":\"TECHNOLOGY\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Edited Club Zq4"))
                .andExpect(jsonPath("$.category").value("TECHNOLOGY"))
                .andExpect(jsonPath("$.description").value("New text"));

        // keeping the same name while editing other fields is fine
        mockMvc.perform(put("/api/communities/" + id)
                        .header("Authorization", "Bearer " + owner.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"edited club zq4\",\"category\":\"TECHNOLOGY\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/communities/" + id)
                        .header("Authorization", "Bearer " + owner.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Taken Name Zq4\",\"category\":\"TECHNOLOGY\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/communities/" + id)
                        .header("Authorization", "Bearer " + other.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Hijacked\",\"category\":\"TECHNOLOGY\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/communities/" + id)
                        .header("Authorization", "Bearer " + admin.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Admin Edited Zq4\",\"category\":\"TECHNOLOGY\"}"))
                .andExpect(status().isOk());
    }

    // ---------- removing members ----------

    @Test
    void ownersAndModeratorsCanRemoveMembers() throws Exception {
        Account owner = register("comm-remove-owner@example.com", "Owner", Role.USER);
        Account first = register("comm-remove-first@example.com", "First", Role.USER);
        Account second = register("comm-remove-second@example.com", "Second", Role.USER);
        Account moderator = register("comm-remove-mod@example.com", "Moderator", Role.MODERATOR);
        long id = createCommunity(owner.token(), "Remove Club Zq5", "CAREER").get("id").asLong();
        join(first.token(), id);
        join(second.token(), id);

        // a regular member cannot remove anyone
        mockMvc.perform(delete("/api/communities/" + id + "/members/" + second.id())
                        .header("Authorization", "Bearer " + first.token()))
                .andExpect(status().isForbidden());

        // the owner can, and the removed user is told
        mockMvc.perform(delete("/api/communities/" + id + "/members/" + first.id())
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/communities/" + id + "/members")
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.userId==" + first.id() + ")]").isEmpty())
                .andExpect(jsonPath("$.length()").value(2));
        mockMvc.perform(get("/api/notifications").header("Authorization", "Bearer " + first.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].message").value(containsString("Remove Club Zq5")));

        // the owner can never be removed; a non-member cannot be removed
        mockMvc.perform(delete("/api/communities/" + id + "/members/" + owner.id())
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isConflict());
        mockMvc.perform(delete("/api/communities/" + id + "/members/" + first.id())
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isNotFound());

        // a platform moderator can remove members of any community
        mockMvc.perform(delete("/api/communities/" + id + "/members/" + second.id())
                        .header("Authorization", "Bearer " + moderator.token()))
                .andExpect(status().isNoContent());
    }

    // ---------- boards in communities ----------

    @Test
    void boardsCanBeSharedWithACommunityAndPrivateOnesStayWithMembers() throws Exception {
        Account owner = register("comm-board-owner@example.com", "Owner", Role.USER);
        Account member = register("comm-board-member@example.com", "Member", Role.USER);
        Account stranger = register("comm-board-stranger@example.com", "Stranger", Role.USER);
        long communityId = createCommunity(owner.token(), "Board Club Zq6", "TRAVEL").get("id").asLong();
        join(member.token(), communityId);

        JsonNode publicBoard = createBoard(member.token(), "Zq6 public trip", "PUBLIC", communityId);
        JsonNode privateBoard = createBoard(member.token(), "Zq6 private plan", "PRIVATE", communityId);
        long publicId = publicBoard.get("id").asLong();
        long privateId = privateBoard.get("id").asLong();

        mockMvc.perform(get("/api/boards/" + publicId))
                .andExpect(jsonPath("$.communityId").value((int) communityId))
                .andExpect(jsonPath("$.communityName").value("Board Club Zq6"));

        // a non-member cannot add a board to the community
        postBoard(stranger.token(), "Zq6 sneaky", "PUBLIC", communityId).andExpect(status().isForbidden());
        postBoard(stranger.token(), "Zq6 missing", "PUBLIC", 999999L).andExpect(status().isNotFound());

        // guests and strangers only see the public board in the community list
        mockMvc.perform(get("/api/communities/" + communityId + "/boards"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Zq6 public trip"));
        mockMvc.perform(get("/api/communities/" + communityId + "/boards")
                        .header("Authorization", "Bearer " + stranger.token()))
                .andExpect(jsonPath("$.length()").value(1));
        // the owner of the community is a member, so sees both
        mockMvc.perform(get("/api/communities/" + communityId + "/boards")
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(jsonPath("$.length()").value(2));
        mockMvc.perform(get("/api/communities/" + communityId + "/boards")
                        .param("q", "private plan")
                        .header("Authorization", "Bearer " + member.token()))
                .andExpect(jsonPath("$.length()").value(1));
        mockMvc.perform(get("/api/communities/999999/boards")).andExpect(status().isNotFound());

        // the private board is open to community members, closed to everyone else
        mockMvc.perform(get("/api/boards/" + privateId).header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/boards/" + privateId)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/boards/" + privateId).header("Authorization", "Bearer " + stranger.token()))
                .andExpect(status().isForbidden());

        // members can vote on it; outsiders cannot
        long optionId = privateBoard.get("options").get(0).get("id").asLong();
        mockMvc.perform(post("/api/boards/" + privateId + "/votes")
                        .header("Authorization", "Bearer " + owner.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"optionId\":" + optionId + ",\"anonymous\":false}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/boards/" + privateId + "/votes")
                        .header("Authorization", "Bearer " + stranger.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"optionId\":" + optionId + ",\"anonymous\":false}"))
                .andExpect(status().isForbidden());

        // after leaving the community, access is gone again
        mockMvc.perform(delete("/api/communities/" + communityId + "/members/me")
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isBadRequest()); // owners cannot leave
        Account later = register("comm-board-later@example.com", "Later", Role.USER);
        join(later.token(), communityId);
        mockMvc.perform(get("/api/boards/" + privateId).header("Authorization", "Bearer " + later.token()))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/communities/" + communityId + "/members/me")
                        .header("Authorization", "Bearer " + later.token()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/boards/" + privateId).header("Authorization", "Bearer " + later.token()))
                .andExpect(status().isForbidden());
    }

    @Test
    void existingBoardsCanBeSharedAndUnshared() throws Exception {
        Account owner = register("comm-share-owner@example.com", "Owner", Role.USER);
        Account other = register("comm-share-other@example.com", "Other", Role.USER);
        long communityId = createCommunity(owner.token(), "Share Club Zq7", "CAREER").get("id").asLong();
        join(other.token(), communityId);
        long boardId = createBoard(owner.token(), "Zq7 board", "PUBLIC", null).get("id").asLong();

        // only the board owner can share it
        assign(other.token(), boardId, communityId).andExpect(status().isForbidden());

        assign(owner.token(), boardId, communityId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.communityId").value((int) communityId));

        // the owner must belong to the community
        Account outsider = register("comm-share-outsider@example.com", "Outsider", Role.USER);
        long outsiderBoard = createBoard(outsider.token(), "Zq7 outsider board", "PUBLIC", null).get("id").asLong();
        assign(outsider.token(), outsiderBoard, communityId).andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/boards/" + boardId + "/community")
                        .header("Authorization", "Bearer " + other.token()))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/boards/" + boardId + "/community")
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.communityId").value(nullValue()));
        mockMvc.perform(get("/api/communities/" + communityId + "/boards"))
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void deletingACommunityKeepsItsBoardsButUnshares() throws Exception {
        Account owner = register("comm-delete-owner@example.com", "Owner", Role.USER);
        Account member = register("comm-delete-member@example.com", "Member", Role.USER);
        long communityId = createCommunity(owner.token(), "Delete Club Zq8", "FINANCE").get("id").asLong();
        join(member.token(), communityId);
        long publicId = createBoard(owner.token(), "Zq8 public", "PUBLIC", communityId).get("id").asLong();
        long privateId = createBoard(owner.token(), "Zq8 private", "PRIVATE", communityId).get("id").asLong();

        // only the owner or an administrator can delete
        mockMvc.perform(delete("/api/communities/" + communityId)
                        .header("Authorization", "Bearer " + member.token()))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/communities/" + communityId)
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/communities/" + communityId)).andExpect(status().isNotFound());

        mockMvc.perform(get("/api/boards/" + publicId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.communityId").value(nullValue()));
        // the private board is back to owner-only
        mockMvc.perform(get("/api/boards/" + privateId).header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/boards/" + privateId).header("Authorization", "Bearer " + member.token()))
                .andExpect(status().isForbidden());
    }

    // ---------- helpers ----------

    private record Account(long id, String token) {}

    private Account register(String email, String displayName, Role role) throws Exception {
        MvcResult registration = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"password123\",\"displayName\":\""
                                + displayName + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode body = objectMapper.readTree(registration.getResponse().getContentAsString());
        if (role != Role.USER) {
            AppUser user = users.findByEmailIgnoreCase(email).orElseThrow();
            user.setRole(role);
            users.saveAndFlush(user);
        }
        return new Account(body.get("id").asLong(), body.get("token").asText());
    }

    private JsonNode createCommunity(String token, String name, String category) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/communities")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\",\"description\":\"A test community\",\"category\":\""
                                + category + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private void join(String token, long communityId) throws Exception {
        mockMvc.perform(post("/api/communities/" + communityId + "/members")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    private ResultActions postBoard(String token, String title, String visibility, Long communityId) throws Exception {
        String community = communityId == null ? "" : ",\"communityId\":" + communityId;
        return mockMvc.perform(post("/api/boards")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"" + title + "\",\"category\":\"Career\",\"visibility\":\"" + visibility
                        + "\",\"pollType\":\"SINGLE_CHOICE\",\"options\":[{\"name\":\"A\"},{\"name\":\"B\"}]"
                        + community + "}"));
    }

    private JsonNode createBoard(String token, String title, String visibility, Long communityId) throws Exception {
        MvcResult result = postBoard(token, title, visibility, communityId)
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private ResultActions assign(String token, long boardId, long communityId) throws Exception {
        return mockMvc.perform(put("/api/boards/" + boardId + "/community")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"communityId\":" + communityId + "}"));
    }
}
