package com.decisionhub.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.decisionhub.entity.Role;
import com.decisionhub.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.resttestclient.TestRestTemplate;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureTestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureTestRestTemplate
class MilestoneTwoApiIntegrationTest {
    @Autowired
    private TestRestTemplate http;

    @Autowired
    private UserRepository userRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void createsAndScoresDecisionBoardAndOptions() throws Exception {
        String ownerToken = register("board-owner");
        HttpHeaders headers = bearer(ownerToken);

        JsonNode created = post("/api/decisions", Map.of(
                "title", "Choose a laptop",
                "description", "Compare two options",
                "category", "Technology",
                "visibility", "PRIVATE",
                "options", List.of(
                        Map.of("title", "Option A", "pros", "Fast", "cons", "Expensive"),
                        Map.of("title", "Option B", "pros", "Affordable", "cons", "Heavy"))),
                headers, HttpStatus.CREATED);
        long boardId = created.get("id").asLong();
        long firstOptionId = created.get("options").get(0).get("id").asLong();
        long secondOptionId = created.get("options").get(1).get("id").asLong();

        exchange("/api/decisions/" + boardId + "/factors", HttpMethod.PUT,
                List.of(Map.of("name", "Quality", "weight", 3),
                        Map.of("name", "Cost", "weight", 1)),
                headers, HttpStatus.OK);

        exchange("/api/decisions/" + boardId + "/options/" + firstOptionId + "/scores",
                HttpMethod.PUT,
                Map.of("scores", List.of(Map.of("factorId", 1, "score", 90),
                        Map.of("factorId", 2, "score", 50))),
                headers, HttpStatus.NO_CONTENT);
        exchange("/api/decisions/" + boardId + "/options/" + secondOptionId + "/scores",
                HttpMethod.PUT,
                Map.of("scores", List.of(Map.of("factorId", 1, "score", 60),
                        Map.of("factorId", 2, "score", 100))),
                headers, HttpStatus.NO_CONTENT);

        JsonNode comparison = get("/api/decisions/" + boardId + "/comparison",
                headers, HttpStatus.OK);
        assertEquals(firstOptionId, comparison.get("ranking").get(0).get("optionId").asLong());
        assertEquals(80.00, comparison.get("ranking").get(0).get("weightedScore").asDouble(), 0.001);
        assertTrue(comparison.get("ranking").get(0).get("complete").asBoolean());

        exchange("/api/decisions/" + boardId + "/factors", HttpMethod.PUT,
                List.of(Map.of("name", "Durability", "weight", 1)),
                headers, HttpStatus.OK);
        JsonNode updatedComparison = get("/api/decisions/" + boardId + "/comparison",
                headers, HttpStatus.OK);
        assertEquals(0.0, updatedComparison.get("ranking").get(0)
                .get("weightedScore").asDouble(), 0.001);

        String otherToken = register("board-reader");
        get("/api/decisions/" + boardId, bearer(otherToken), HttpStatus.NOT_FOUND);
    }

    @Test
    void createsPollPreventsDuplicateVotesAndReturnsResults() throws Exception {
        String ownerToken = register("poll-owner");
        HttpHeaders ownerHeaders = bearer(ownerToken);
        JsonNode board = post("/api/decisions", Map.of(
                "title", "Pick a team activity",
                "category", "Lifestyle",
                "visibility", "PUBLIC",
                "options", List.of()), ownerHeaders, HttpStatus.CREATED);
        long boardId = board.get("id").asLong();

        JsonNode poll = post("/api/decisions/" + boardId + "/polls", Map.of(
                "question", "Which activity?",
                "type", "SINGLE_CHOICE",
                "anonymous", true,
                "options", List.of("Hiking", "Board games")),
                ownerHeaders, HttpStatus.CREATED);
        long pollId = poll.get("id").asLong();
        long optionId = poll.get("options").get(0).get("id").asLong();

        HttpHeaders voterHeaders = bearer(register("poll-voter"));
        exchange("/api/polls/" + pollId + "/votes", HttpMethod.POST,
                Map.of("optionIds", List.of(optionId)), voterHeaders, HttpStatus.CREATED);
        exchange("/api/polls/" + pollId + "/votes", HttpMethod.POST,
                Map.of("optionIds", List.of(optionId)), voterHeaders, HttpStatus.BAD_REQUEST);

        JsonNode results = get("/api/polls/" + pollId + "/results",
                ownerHeaders, HttpStatus.OK);
        assertEquals(1, results.get("totalVotes").asInt());
        assertEquals(100.00, results.get("options").get(0).get("percentage").asDouble(), 0.001);
        assertFalse(results.has("voters"));

        JsonNode notifications = get("/api/notifications", ownerHeaders, HttpStatus.OK);
        assertEquals(1, notifications.get("unreadCount").asInt());
        assertEquals("New poll vote",
                notifications.get("notifications").get(0).get("title").asText());
        assertFalse(notifications.get("notifications").get(0)
                .get("message").asText().contains("poll-voter"));

        JsonNode report = get("/api/decisions/" + boardId + "/report",
                ownerHeaders, HttpStatus.OK);
        assertEquals(1, report.get("pollCount").asInt());
        assertEquals(1, report.get("totalVotes").asInt());
        assertEquals(1, report.get("polls").get(0).get("options").get(0)
                .get("votes").asInt());
    }

    @Test
    void managesCommunityMembershipAndPrivateVisibility() throws Exception {
        String ownerToken = register("community-owner");
        HttpHeaders ownerHeaders = bearer(ownerToken);

        JsonNode community = post("/api/communities", Map.of(
                "name", "Local decisions",
                "description", "A test community",
                "category", "Education",
                "visibility", "PUBLIC"),
                ownerHeaders, HttpStatus.CREATED);
        long communityId = community.get("id").asLong();
        assertEquals("OWNER", community.get("members").get(0).get("role").asText());

        String memberToken = register("community-member");
        exchange("/api/communities/" + communityId + "/join", HttpMethod.POST,
                null, bearer(memberToken), HttpStatus.OK);
        JsonNode members = get("/api/communities/" + communityId + "/members",
                bearer(memberToken), HttpStatus.OK);
        assertEquals(2, members.size());
        JsonNode notifications = get("/api/notifications", ownerHeaders, HttpStatus.OK);
        assertEquals(1, notifications.get("unreadCount").asInt());
        assertEquals("New community member",
                notifications.get("notifications").get(0).get("title").asText());

        JsonNode filtered = get("/api/communities?category=Education",
                bearer(memberToken), HttpStatus.OK);
        assertTrue(filtered.size() >= 1);

        JsonNode privateCommunity = post("/api/communities", Map.of(
                "name", "Private group",
                "category", "Career",
                "visibility", "PRIVATE"),
                ownerHeaders, HttpStatus.CREATED);
        get("/api/communities/" + privateCommunity.get("id").asLong(),
                bearer(memberToken), HttpStatus.NOT_FOUND);
    }

    @Test
    void supportsDiscussionsAnalyticsReportsNotificationsAndProfile() throws Exception {
        String ownerToken = register("dashboard-owner");
        HttpHeaders ownerHeaders = bearer(ownerToken);
        JsonNode board = post("/api/decisions", Map.of(
                "title", "Dashboard feature review",
                "category", "Technology",
                "visibility", "PUBLIC",
                "options", List.of()), ownerHeaders, HttpStatus.CREATED);
        long boardId = board.get("id").asLong();

        String commenterToken = register("dashboard-commenter");
        JsonNode comment = post("/api/decisions/" + boardId + "/comments",
                Map.of("text", "A useful opening comment."),
                bearer(commenterToken), HttpStatus.CREATED);
        post("/api/decisions/" + boardId + "/comments", Map.of(
                "text", "A reply from the board owner.",
                "parentCommentId", comment.get("id").asLong()),
                ownerHeaders, HttpStatus.CREATED);
        post("/api/decisions/" + boardId + "/comments",
                Map.of("text", "Another comment for notification testing."),
                bearer(commenterToken), HttpStatus.CREATED);

        JsonNode comments = get("/api/decisions/" + boardId + "/comments",
                ownerHeaders, HttpStatus.OK);
        assertEquals(2, comments.size());

assertEquals(1, comments.get(0).get("replies").size());

assertEquals(
        comment.get("id").asLong(),
        comments.get(0).get("replies").get(0)
                .get("parentCommentId").asLong()
);
        // Comment author can update their own comment
JsonNode updatedComment = exchange(
        "/api/decisions/" + boardId + "/comments/" + comment.get("id").asLong(),
        HttpMethod.PUT,
        Map.of("text", "Updated discussion comment."),
        bearer(commenterToken),
        HttpStatus.OK);

assertEquals("Updated discussion comment.",
        updatedComment.get("text").asText());

// Another user cannot update the comment
exchange(
        "/api/decisions/" + boardId + "/comments/" + comment.get("id").asLong(),
        HttpMethod.PUT,
        Map.of("text", "Unauthorized update."),
        ownerHeaders,
        HttpStatus.FORBIDDEN);
        JsonNode analytics = get("/api/analytics/summary", ownerHeaders, HttpStatus.OK);
        assertEquals(1, analytics.get("decisionBoards").asInt());
        assertEquals(3, analytics.get("discussionComments").asInt());
        JsonNode trends = get(
        "/api/analytics/monthly-trends",
        ownerHeaders,
        HttpStatus.OK);

assertEquals(1, trends.size());
assertTrue(trends.get(0).hasNonNull("month"));
assertEquals(1, trends.get(0).get("decisionCount").asLong());
        JsonNode report = get("/api/decisions/" + boardId + "/report",
                ownerHeaders, HttpStatus.OK);
        assertEquals("Dashboard feature review", report.get("title").asText());
        assertEquals(3, report.get("discussionComments").asInt());
        assertEquals(0, report.get("pollCount").asInt());

        JsonNode notifications = get("/api/notifications", ownerHeaders, HttpStatus.OK);
        assertEquals(2, notifications.get("unreadCount").asInt());
        long notificationId = notifications.get("notifications").get(0).get("id").asLong();
        JsonNode readNotification = exchange(
                "/api/notifications/" + notificationId + "/read",
                HttpMethod.PATCH, null, ownerHeaders, HttpStatus.OK);
        assertTrue(readNotification.get("read").asBoolean());
        exchange("/api/notifications/read-all", HttpMethod.PATCH,
                null, ownerHeaders, HttpStatus.OK);
        JsonNode updatedNotifications = get("/api/notifications", ownerHeaders, HttpStatus.OK);
        assertEquals(0, updatedNotifications.get("unreadCount").asInt());

        JsonNode profile = exchange("/api/users/me", HttpMethod.PUT, Map.of(
                "name", "Updated Dashboard Owner",
                "bio", "DecisionHub test profile",
                "interests", "Technology"),
                ownerHeaders, HttpStatus.OK);
        assertEquals("Updated Dashboard Owner", profile.get("name").asText());

        exchange("/api/decisions/" + boardId + "/comments/" + comment.get("id").asLong(),
                HttpMethod.DELETE, null, ownerHeaders, HttpStatus.NO_CONTENT);
        assertEquals(1, get("/api/decisions/" + boardId + "/comments",
                ownerHeaders, HttpStatus.OK).size());
    }

    @Test
    void reportsCommentsAndAllowsModeratorsToDismissOrRemoveContent() throws Exception {
        String ownerToken = register("moderation-owner");
        HttpHeaders ownerHeaders = bearer(ownerToken);
        JsonNode board = post("/api/decisions", Map.of(
                "title", "Community discussion",
                "category", "Education",
                "visibility", "PUBLIC",
                "options", List.of()), ownerHeaders, HttpStatus.CREATED);
        long boardId = board.get("id").asLong();

        JsonNode comment = post("/api/decisions/" + boardId + "/comments",
                Map.of("text", "Please review this comment."),
                ownerHeaders, HttpStatus.CREATED);
        String reporterEmail = "moderation-reporter-" + UUID.randomUUID() + "@example.com";
        String reporterToken = register("moderation-reporter", reporterEmail);
        HttpHeaders reporterHeaders = bearer(reporterToken);

        JsonNode report = post("/api/reports/comments/" + comment.get("id").asLong(),
                Map.of("reason", "SPAM", "details", "This appears to be unrelated."),
                reporterHeaders, HttpStatus.CREATED);
        assertEquals("OPEN", report.get("status").asText());
        assertEquals("Please review this comment.", report.get("commentText").asText());
        post("/api/reports/comments/" + comment.get("id").asLong(),
                Map.of("reason", "SPAM"), reporterHeaders, HttpStatus.CONFLICT);
        get("/api/moderator/reports", reporterHeaders, HttpStatus.FORBIDDEN);

        String moderatorEmail = "moderation-reviewer-" + UUID.randomUUID() + "@example.com";
        String moderatorToken = register("moderation-reviewer", moderatorEmail);
        var moderator = userRepository.findByEmail(moderatorEmail).orElseThrow();
        moderator.setRole(Role.COMMUNITY_MODERATOR);
        userRepository.save(moderator);
        HttpHeaders moderatorHeaders = bearer(moderatorToken);

        JsonNode openReports = get("/api/moderator/reports?status=OPEN",
                moderatorHeaders, HttpStatus.OK);
        assertEquals(1, openReports.size());
        assertEquals("moderation-reporter", openReports.get(0).get("reporterName").asText());

        JsonNode dismissed = exchange(
                "/api/moderator/reports/" + report.get("id").asLong() + "/review",
                HttpMethod.PATCH, Map.of("action", "DISMISS"),
                moderatorHeaders, HttpStatus.OK);
        assertEquals("DISMISSED", dismissed.get("status").asText());

        JsonNode removableComment = post("/api/decisions/" + boardId + "/comments",
                Map.of("text", "Remove this comment and its reply."),
                ownerHeaders, HttpStatus.CREATED);
        post("/api/decisions/" + boardId + "/comments", Map.of(
                "text", "A reply that should also be removed.",
                "parentCommentId", removableComment.get("id").asLong()),
                reporterHeaders, HttpStatus.CREATED);
        JsonNode removalReport = post(
                "/api/reports/comments/" + removableComment.get("id").asLong(),
                Map.of("reason", "INAPPROPRIATE_CONTENT"),
                reporterHeaders, HttpStatus.CREATED);

        JsonNode removed = exchange(
                "/api/moderator/reports/" + removalReport.get("id").asLong() + "/review",
                HttpMethod.PATCH, Map.of("action", "REMOVE_CONTENT"),
                moderatorHeaders, HttpStatus.OK);
        assertEquals("REMOVED", removed.get("status").asText());
        assertEquals("Remove this comment and its reply.", removed.get("commentText").asText());
        JsonNode remainingComments = get("/api/decisions/" + boardId + "/comments",
                ownerHeaders, HttpStatus.OK);
        assertEquals(1, remainingComments.size());
        assertEquals(comment.get("id").asLong(), remainingComments.get(0).get("id").asLong());
    }

    //new helper methods for integration tests

@Test
void enforcesModeratorAndAdminEndpointRoles() throws Exception {
    String userToken = register("access-user");

    String moderatorEmail =
            "access-moderator-" + UUID.randomUUID() + "@example.com";
    String moderatorToken = register("access-moderator", moderatorEmail);

    var moderator = userRepository.findByEmail(moderatorEmail).orElseThrow();
    moderator.setRole(Role.COMMUNITY_MODERATOR);
    userRepository.save(moderator);

    String adminEmail =
            "access-admin-" + UUID.randomUUID() + "@example.com";
    String adminToken = register("access-admin", adminEmail);

    var admin = userRepository.findByEmail(adminEmail).orElseThrow();
    admin.setRole(Role.ADMIN);
    userRepository.save(admin);

    HttpHeaders userHeaders = bearer(userToken);
    HttpHeaders moderatorHeaders = bearer(moderatorToken);
    HttpHeaders adminHeaders = bearer(adminToken);

    get("/api/admin/ping", userHeaders, HttpStatus.FORBIDDEN);
    get("/api/admin/ping", moderatorHeaders, HttpStatus.FORBIDDEN);
    get("/api/admin/ping", adminHeaders, HttpStatus.OK);

    get("/api/moderator/ping", userHeaders, HttpStatus.FORBIDDEN);
    get("/api/moderator/ping", moderatorHeaders, HttpStatus.OK);
    get("/api/moderator/ping", adminHeaders, HttpStatus.OK);

    get("/api/moderator/reports", moderatorHeaders, HttpStatus.OK);
    get("/api/moderator/reports", adminHeaders, HttpStatus.OK);
}


    private String register(String prefix) throws Exception {
        return register(prefix, prefix + "-" + UUID.randomUUID() + "@example.com");
    }

    private String register(String prefix, String email) throws Exception {
        JsonNode response = post("/api/auth/register", Map.of(
                "name", prefix,
                "email", email,
                "password", "TestPassword123!"),
                new HttpHeaders(), HttpStatus.CREATED);
        String token = response.get("token").asText();
        assertNotNull(token);
        return token;
    }

    private JsonNode get(String path, HttpHeaders headers, HttpStatus expected) throws Exception {
        return exchange(path, HttpMethod.GET, null, headers, expected);
    }

    private JsonNode post(String path, Object body, HttpHeaders headers,
                          HttpStatus expected) throws Exception {
        return exchange(path, HttpMethod.POST, body, headers, expected);
    }

    private JsonNode exchange(String path, HttpMethod method, Object body, HttpHeaders headers,
                              HttpStatus expected) throws Exception {
        HttpHeaders requestHeaders = new HttpHeaders();
        requestHeaders.putAll(headers);
        requestHeaders.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<String> request = new HttpEntity<>(
                body == null ? null : objectMapper.writeValueAsString(body), requestHeaders);
        ResponseEntity<String> response = http.exchange(path, method, request, String.class);
        assertEquals(expected, response.getStatusCode(),
                () -> method + " " + path + " returned " + response.getStatusCode()
                        + ": " + response.getBody());
        if (response.getBody() == null || response.getBody().isBlank()) {
            return objectMapper.createObjectNode();
        }
        return objectMapper.readTree(response.getBody());
    }

    private static HttpHeaders bearer(String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return headers;
    }
}
