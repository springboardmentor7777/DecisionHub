package com.decisionhub;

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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class UserStatusAndReportApiTest {
    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository users;

    // ---------- disabling accounts ----------

    @Test
    void adminCanDisableAndEnableAnAccount() throws Exception {
        Account admin = registerWithRole("rs-status-admin@example.com", Role.ADMIN);
        Account target = registerWithRole("rs-status-target@example.com", Role.USER);

        mockMvc.perform(get("/api/admin/users").param("q", "rs-status-target")
                        .header("Authorization", "Bearer " + admin.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].enabled").value(true));

        mockMvc.perform(patch("/api/admin/users/" + target.id() + "/status")
                        .header("Authorization", "Bearer " + admin.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"enabled\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false));

        // cannot log in any more, and the message is only given to someone who knows the password
        login("rs-status-target@example.com", "password123")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("This account has been disabled"));
        login("rs-status-target@example.com", "wrong-password")
                .andExpect(status().isUnauthorized());

        // a token issued before the account was disabled stops working
        mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer " + target.token()))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("This account has been disabled"));

        mockMvc.perform(get("/api/admin/users").param("q", "rs-status-target")
                        .header("Authorization", "Bearer " + admin.token()))
                .andExpect(jsonPath("$[0].enabled").value(false));
        mockMvc.perform(get("/api/admin/audit-logs").header("Authorization", "Bearer " + admin.token()))
                .andExpect(jsonPath("$[?(@.action=='USER_DISABLED' && @.targetId==" + target.id()
                        + " && @.actorEmail=='rs-status-admin@example.com')]").isNotEmpty());

        // enabling restores access, including the old token
        mockMvc.perform(patch("/api/admin/users/" + target.id() + "/status")
                        .header("Authorization", "Bearer " + admin.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"enabled\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(true));
        login("rs-status-target@example.com", "password123").andExpect(status().isOk());
        mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer " + target.token()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/audit-logs").header("Authorization", "Bearer " + admin.token()))
                .andExpect(jsonPath("$[?(@.action=='USER_ENABLED' && @.targetId==" + target.id() + ")]").isNotEmpty());
    }

    @Test
    void statusChangeRulesAreEnforced() throws Exception {
        Account admin = registerWithRole("rs-rules-admin@example.com", Role.ADMIN);
        Account user = registerWithRole("rs-rules-user@example.com", Role.USER);

        mockMvc.perform(patch("/api/admin/users/" + admin.id() + "/status")
                        .header("Authorization", "Bearer " + admin.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"enabled\":false}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("Administrators cannot disable their own account"));

        mockMvc.perform(patch("/api/admin/users/" + user.id() + "/status")
                        .header("Authorization", "Bearer " + user.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"enabled\":false}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/admin/users/" + user.id() + "/status")
                        .header("Authorization", "Bearer " + admin.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/admin/users/999999/status")
                        .header("Authorization", "Bearer " + admin.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"enabled\":false}"))
                .andExpect(status().isNotFound());
    }

    // ---------- reports: submit, review ----------

    @Test
    void userReportsCommentAndModeratorResolvesIt() throws Exception {
        Account owner = registerWithRole("rs-flow-owner@example.com", Role.USER);
        Account reporter = registerWithRole("rs-flow-reporter@example.com", Role.USER);
        Account moderator = registerWithRole("rs-flow-mod@example.com", Role.MODERATOR);
        long boardId = createBoard(owner.token(), "PUBLIC");
        long commentId = addComment(owner.token(), boardId, "Buy cheap pills now");
        long reportId = report(reporter.token(), "COMMENT", commentId, "SPAM");

        mockMvc.perform(get("/api/moderation/reports").param("status", "PENDING")
                        .header("Authorization", "Bearer " + moderator.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id==" + reportId + " && @.reason=='SPAM' && @.status=='PENDING'"
                        + " && @.targetType=='COMMENT' && @.boardId==" + boardId
                        + " && @.targetSummary=='Buy cheap pills now')]").isNotEmpty());

        mockMvc.perform(patch("/api/moderation/reports/" + reportId)
                        .header("Authorization", "Bearer " + moderator.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\",\"note\":\"Warned the author\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"))
                .andExpect(jsonPath("$.reviewedBy").value("rs-flow-mod@example.com"))
                .andExpect(jsonPath("$.reviewNote").value("Warned the author"));

        mockMvc.perform(patch("/api/moderation/reports/" + reportId)
                        .header("Authorization", "Bearer " + moderator.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DISMISSED\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("This report has already been reviewed"));

        mockMvc.perform(get("/api/moderation/reports").param("status", "PENDING")
                        .header("Authorization", "Bearer " + moderator.token()))
                .andExpect(jsonPath("$[?(@.id==" + reportId + ")]").isEmpty());

        mockMvc.perform(get("/api/notifications").header("Authorization", "Bearer " + reporter.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].message").value("A moderator reviewed your report and took action"));
    }

    @Test
    void moderatorCanDismissAndOnlyFinalStatusesAreAccepted() throws Exception {
        Account owner = registerWithRole("rs-dismiss-owner@example.com", Role.USER);
        Account reporter = registerWithRole("rs-dismiss-reporter@example.com", Role.USER);
        Account admin = registerWithRole("rs-dismiss-admin@example.com", Role.ADMIN);
        long boardId = createBoard(owner.token(), "PUBLIC");
        long reportId = report(reporter.token(), "BOARD", boardId, "INAPPROPRIATE");

        mockMvc.perform(patch("/api/moderation/reports/" + reportId)
                        .header("Authorization", "Bearer " + admin.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PENDING\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/moderation/reports/" + reportId)
                        .header("Authorization", "Bearer " + admin.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DISMISSED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISMISSED"));

        mockMvc.perform(get("/api/moderation/reports").param("status", "dismissed")
                        .header("Authorization", "Bearer " + admin.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id==" + reportId + ")]").isNotEmpty());
        mockMvc.perform(get("/api/moderation/reports").param("status", "BOGUS")
                        .header("Authorization", "Bearer " + admin.token()))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/notifications").header("Authorization", "Bearer " + reporter.token()))
                .andExpect(jsonPath("$[0].message").value("A moderator reviewed your report and found no violation"));

        mockMvc.perform(patch("/api/moderation/reports/999999")
                        .header("Authorization", "Bearer " + admin.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void reportRulesAreEnforced() throws Exception {
        Account owner = registerWithRole("rs-rules2-owner@example.com", Role.USER);
        Account reporter = registerWithRole("rs-rules2-reporter@example.com", Role.USER);
        long publicBoard = createBoard(owner.token(), "PUBLIC");
        long privateBoard = createBoard(owner.token(), "PRIVATE");
        long publicComment = addComment(owner.token(), publicBoard, "A public comment");
        long privateComment = addComment(owner.token(), privateBoard, "A private comment");

        // cannot report your own content
        postReport(owner.token(), "COMMENT", publicComment, "SPAM")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("You cannot report your own content"));

        // only one report per user and item
        postReport(reporter.token(), "COMMENT", publicComment, "SPAM").andExpect(status().isCreated());
        postReport(reporter.token(), "COMMENT", publicComment, "HARASSMENT")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("You have already reported this content"));

        // private content and unknown ids look the same as missing content
        postReport(reporter.token(), "BOARD", privateBoard, "SPAM").andExpect(status().isNotFound());
        postReport(reporter.token(), "COMMENT", privateComment, "SPAM").andExpect(status().isNotFound());
        postReport(reporter.token(), "COMMENT", 999999, "SPAM").andExpect(status().isNotFound());

        // reason is required and must be a known value
        mockMvc.perform(post("/api/reports").header("Authorization", "Bearer " + reporter.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"BOARD\",\"targetId\":" + publicBoard + "}"))
                .andExpect(status().isBadRequest());
        postReport(reporter.token(), "BOARD", publicBoard, "ANNOYING").andExpect(status().isBadRequest());

        // ordinary users cannot read or review reports
        mockMvc.perform(get("/api/moderation/reports").header("Authorization", "Bearer " + reporter.token()))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/moderation/reports/1")
                        .header("Authorization", "Bearer " + reporter.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void removingContentClosesOpenReports() throws Exception {
        Account owner = registerWithRole("rs-close-owner@example.com", Role.USER);
        Account reporterA = registerWithRole("rs-close-a@example.com", Role.USER);
        Account reporterB = registerWithRole("rs-close-b@example.com", Role.USER);
        Account moderator = registerWithRole("rs-close-mod@example.com", Role.MODERATOR);
        long boardId = createBoard(owner.token(), "PUBLIC");
        long commentId = addComment(owner.token(), boardId, "Offensive comment");
        long commentReport = report(reporterA.token(), "COMMENT", commentId, "HARASSMENT");
        long boardReport = report(reporterB.token(), "BOARD", boardId, "SPAM");

        // a moderator removes the comment: only the report about it is closed
        mockMvc.perform(delete("/api/moderation/comments/" + commentId)
                        .header("Authorization", "Bearer " + moderator.token()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/moderation/reports").header("Authorization", "Bearer " + moderator.token()))
                .andExpect(jsonPath("$[?(@.id==" + commentReport + " && @.status=='RESOLVED'"
                        + " && @.reviewedBy=='rs-close-mod@example.com' && @.reviewNote=='Content removed')]")
                        .isNotEmpty())
                .andExpect(jsonPath("$[?(@.id==" + boardReport + " && @.status=='PENDING')]").isNotEmpty());
        mockMvc.perform(get("/api/notifications").header("Authorization", "Bearer " + reporterA.token()))
                .andExpect(jsonPath("$[0].message").value("Content you reported has been removed"));

        // the owner deletes their own board: its open report is closed as well
        mockMvc.perform(delete("/api/boards/" + boardId).header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/moderation/reports").header("Authorization", "Bearer " + moderator.token()))
                .andExpect(jsonPath("$[?(@.id==" + boardReport + " && @.status=='RESOLVED'"
                        + " && @.reviewedBy=='rs-close-owner@example.com')]").isNotEmpty());
    }

    // ---------- helpers ----------

    private record Account(long id, String token) {}

    private org.springframework.test.web.servlet.ResultActions login(String email, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"));
    }

    private Account registerWithRole(String email, Role role) throws Exception {
        MvcResult registration = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email
                                + "\",\"password\":\"password123\",\"displayName\":\"Test User\"}"))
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

    private long createBoard(String token, String visibility) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/boards")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title":"Which one?",
                                  "category":"Career",
                                  "visibility":"%s",
                                  "pollType":"SINGLE_CHOICE",
                                  "options":[{"name":"One"},{"name":"Two"}]
                                }
                                """.formatted(visibility)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private long addComment(String token, long boardId, String content) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/boards/" + boardId + "/comments")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"" + content + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private org.springframework.test.web.servlet.ResultActions postReport(String token, String type, long targetId,
                                                                          String reason) throws Exception {
        return mockMvc.perform(post("/api/reports")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"targetType\":\"" + type + "\",\"targetId\":" + targetId
                        + ",\"reason\":\"" + reason + "\",\"details\":\"Looks wrong\"}"));
    }

    private long report(String token, String type, long targetId, String reason) throws Exception {
        MvcResult result = postReport(token, type, targetId, reason).andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }
}
