package com.decisionhub;

import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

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
class ComparisonApiTest {
    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    // ---------- criteria management ----------

    @Test
    void ownerCanAddEditAndRemoveCriteria() throws Exception {
        String owner = register("cmp-crit-owner@example.com");
        long boardId = createBoard(owner, "PUBLIC", "A", "B").get("id").asLong();

        MvcResult created = mockMvc.perform(post("/api/boards/" + boardId + "/criteria")
                        .header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Cost\",\"weight\":8,\"type\":\"COST\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Cost"))
                .andExpect(jsonPath("$.weight").value(8))
                .andExpect(jsonPath("$.type").value("COST"))
                .andReturn();
        long criterionId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        // weight defaults to 5
        mockMvc.perform(post("/api/boards/" + boardId + "/criteria")
                        .header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Fun\",\"type\":\"BENEFIT\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.weight").value(5));

        // criteria are readable on a public board without signing in
        mockMvc.perform(get("/api/boards/" + boardId + "/criteria"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        // duplicate names are rejected, ignoring case
        mockMvc.perform(post("/api/boards/" + boardId + "/criteria")
                        .header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"cost\",\"weight\":2,\"type\":\"COST\"}"))
                .andExpect(status().isConflict());

        mockMvc.perform(put("/api/boards/" + boardId + "/criteria/" + criterionId)
                        .header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Total cost\",\"weight\":3,\"type\":\"COST\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Total cost"))
                .andExpect(jsonPath("$.weight").value(3));

        // validation
        mockMvc.perform(post("/api/boards/" + boardId + "/criteria")
                        .header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Too heavy\",\"weight\":11,\"type\":\"COST\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/boards/" + boardId + "/criteria")
                        .header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"No type\",\"weight\":4}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/boards/" + boardId + "/criteria")
                        .header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"  \",\"weight\":4,\"type\":\"COST\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(delete("/api/boards/" + boardId + "/criteria/" + criterionId)
                        .header("Authorization", "Bearer " + owner))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/boards/" + boardId + "/criteria"))
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void standardFactorsAreAddedOnlyOnce() throws Exception {
        String owner = register("cmp-defaults-owner@example.com");
        long boardId = createBoard(owner, "PUBLIC", "A", "B").get("id").asLong();

        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post("/api/boards/" + boardId + "/criteria/defaults")
                            .header("Authorization", "Bearer " + owner))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(5))
                    .andExpect(jsonPath("$[?(@.name=='Cost')].type").value("COST"))
                    .andExpect(jsonPath("$[?(@.name=='Risk')].type").value("COST"))
                    .andExpect(jsonPath("$[?(@.name=='Time')].type").value("COST"))
                    .andExpect(jsonPath("$[?(@.name=='Benefits')].type").value("BENEFIT"))
                    .andExpect(jsonPath("$[?(@.name=='Convenience')].type").value("BENEFIT"));
        }
    }

    @Test
    void aBoardCanHaveAtMostFifteenCriteria() throws Exception {
        String owner = register("cmp-limit-owner@example.com");
        long boardId = createBoard(owner, "PUBLIC", "A", "B").get("id").asLong();

        for (int i = 1; i <= 15; i++) {
            addCriterion(owner, boardId, "Factor " + i, 5, "BENEFIT");
        }
        mockMvc.perform(post("/api/boards/" + boardId + "/criteria")
                        .header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"One too many\",\"weight\":5,\"type\":\"BENEFIT\"}"))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/boards/" + boardId + "/criteria/defaults")
                        .header("Authorization", "Bearer " + owner))
                .andExpect(status().isConflict());
    }

    // ---------- permissions ----------

    @Test
    void onlyTheOwnerCanChangeTheComparison() throws Exception {
        String owner = register("cmp-perm-owner@example.com");
        String other = register("cmp-perm-other@example.com");
        JsonNode board = createBoard(owner, "PUBLIC", "A", "B");
        long boardId = board.get("id").asLong();
        long criterionId = addCriterion(owner, boardId, "Cost", 5, "COST");

        mockMvc.perform(post("/api/boards/" + boardId + "/criteria")
                        .header("Authorization", "Bearer " + other)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Hijack\",\"weight\":5,\"type\":\"COST\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/boards/" + boardId + "/criteria/defaults")
                        .header("Authorization", "Bearer " + other))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/boards/" + boardId + "/criteria/" + criterionId)
                        .header("Authorization", "Bearer " + other))
                .andExpect(status().isForbidden());
        setRatings(other, boardId, optionId(board, 0), criterionId, 5).andExpect(status().isForbidden());

        // anyone can read the comparison of a public board
        mockMvc.perform(get("/api/boards/" + boardId + "/comparison"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/boards/" + boardId + "/comparison")
                        .header("Authorization", "Bearer " + other))
                .andExpect(status().isOk());
    }

    @Test
    void privateBoardComparisonsStayPrivate() throws Exception {
        String owner = register("cmp-private-owner@example.com");
        String other = register("cmp-private-other@example.com");
        long boardId = createBoard(owner, "PRIVATE", "A", "B").get("id").asLong();
        addCriterion(owner, boardId, "Cost", 5, "COST");

        mockMvc.perform(get("/api/boards/" + boardId + "/comparison")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/boards/" + boardId + "/comparison")
                        .header("Authorization", "Bearer " + other))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/boards/" + boardId + "/criteria")
                        .header("Authorization", "Bearer " + other))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/boards/" + boardId + "/comparison")
                        .header("Authorization", "Bearer " + owner))
                .andExpect(status().isOk());
    }

    // ---------- scoring and ranking ----------

    @Test
    void scoresAreWeightedInvertedForCostsAndRanked() throws Exception {
        String owner = register("cmp-score-owner@example.com");
        JsonNode board = createBoard(owner, "PUBLIC", "A", "B", "C");
        long boardId = board.get("id").asLong();
        long benefits = addCriterion(owner, boardId, "Benefits", 3, "BENEFIT");
        long cost = addCriterion(owner, boardId, "Cost", 1, "COST");

        // A: best benefits, worst cost -> (3*1.0 + 1*0.0) / 4 = 75.0
        setRatings(owner, boardId, optionId(board, 0), benefits, 10, cost, 10).andExpect(status().isOk());
        // B: benefits 4, cheapest -> (3*0.333 + 1*1.0) / 4 = 50.0
        setRatings(owner, boardId, optionId(board, 1), benefits, 4, cost, 1).andExpect(status().isOk());
        // C: middling -> (3*0.667 + 1*0.667) / 4 = 66.7
        setRatings(owner, boardId, optionId(board, 2), benefits, 7, cost, 4)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.complete").value(true));

        mockMvc.perform(get("/api/boards/" + boardId + "/comparison"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.options[0].name").value("A"))
                .andExpect(jsonPath("$.options[0].rank").value(1))
                .andExpect(jsonPath("$.options[0].score").value(75.0))
                .andExpect(jsonPath("$.options[1].name").value("C"))
                .andExpect(jsonPath("$.options[1].rank").value(2))
                .andExpect(jsonPath("$.options[1].score").value(66.7))
                .andExpect(jsonPath("$.options[2].name").value("B"))
                .andExpect(jsonPath("$.options[2].rank").value(3))
                .andExpect(jsonPath("$.options[2].score").value(50.0))
                // the points of each criterion add up to the score
                .andExpect(jsonPath("$.options[0].breakdown[?(@.name=='Benefits')].points").value(75.0))
                .andExpect(jsonPath("$.options[0].breakdown[?(@.name=='Cost')].points").value(0.0))
                .andExpect(jsonPath("$.options[2].breakdown[?(@.name=='Benefits')].points").value(25.0))
                .andExpect(jsonPath("$.options[2].breakdown[?(@.name=='Cost')].points").value(25.0))
                .andExpect(jsonPath("$.options[2].breakdown[?(@.name=='Cost')].rating").value(1));
    }

    @Test
    void optionsWithEqualScoresShareARank() throws Exception {
        String owner = register("cmp-tie-owner@example.com");
        JsonNode board = createBoard(owner, "PUBLIC", "A", "B", "C");
        long boardId = board.get("id").asLong();
        long benefits = addCriterion(owner, boardId, "Benefits", 5, "BENEFIT");

        setRatings(owner, boardId, optionId(board, 0), benefits, 8).andExpect(status().isOk());
        setRatings(owner, boardId, optionId(board, 1), benefits, 8).andExpect(status().isOk());
        setRatings(owner, boardId, optionId(board, 2), benefits, 5).andExpect(status().isOk());

        mockMvc.perform(get("/api/boards/" + boardId + "/comparison"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.options[0].rank").value(1))
                .andExpect(jsonPath("$.options[1].rank").value(1))
                .andExpect(jsonPath("$.options[2].rank").value(3))
                .andExpect(jsonPath("$.options[2].score").value(44.4));
    }

    @Test
    void unratedOptionsAreListedLastWithoutARank() throws Exception {
        String owner = register("cmp-partial-owner@example.com");
        JsonNode board = createBoard(owner, "PUBLIC", "X", "Y", "Z");
        long boardId = board.get("id").asLong();
        long benefits = addCriterion(owner, boardId, "Benefits", 5, "BENEFIT");
        long risk = addCriterion(owner, boardId, "Risk", 5, "COST");

        setRatings(owner, boardId, optionId(board, 0), benefits, 10, risk, 1).andExpect(status().isOk());
        setRatings(owner, boardId, optionId(board, 1), benefits, 10).andExpect(status().isOk());

        mockMvc.perform(get("/api/boards/" + boardId + "/comparison"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.complete").value(false))
                .andExpect(jsonPath("$.options[0].name").value("X"))
                .andExpect(jsonPath("$.options[0].complete").value(true))
                .andExpect(jsonPath("$.options[0].score").value(100.0))
                // a partly rated option is scored on the criteria it has, and flagged as incomplete
                .andExpect(jsonPath("$.options[1].name").value("Y"))
                .andExpect(jsonPath("$.options[1].complete").value(false))
                .andExpect(jsonPath("$.options[1].ratedCriteria").value(1))
                .andExpect(jsonPath("$.options[1].score").value(100.0))
                .andExpect(jsonPath("$.options[2].name").value("Z"))
                .andExpect(jsonPath("$.options[2].score").value(nullValue()))
                .andExpect(jsonPath("$.options[2].rank").value(nullValue()));
    }

    @Test
    void prosAndConsAreReturnedAsLists() throws Exception {
        String owner = register("cmp-lists-owner@example.com");
        MvcResult result = mockMvc.perform(post("/api/boards")
                        .header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Lists\",\"category\":\"Cmp\",\"visibility\":\"PUBLIC\","
                                + "\"pollType\":\"SINGLE_CHOICE\",\"options\":["
                                + "{\"name\":\"A\",\"pros\":\"- Fast\\n* Cheap\\nReliable\\n\\n\",\"cons\":null,\"score\":40},"
                                + "{\"name\":\"B\"}]}"))
                .andExpect(status().isCreated())
                .andReturn();
        long boardId = objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/boards/" + boardId + "/comparison"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.options[0].name").value("A"))
                .andExpect(jsonPath("$.options[0].pros.length()").value(3))
                .andExpect(jsonPath("$.options[0].pros[0]").value("Fast"))
                .andExpect(jsonPath("$.options[0].pros[1]").value("Cheap"))
                .andExpect(jsonPath("$.options[0].pros[2]").value("Reliable"))
                .andExpect(jsonPath("$.options[0].cons.length()").value(0))
                .andExpect(jsonPath("$.options[0].manualScore").value(40));
    }

    // ---------- ratings: validation and clean-up ----------

    @Test
    void ratingsAreValidatedAndCanBeCleared() throws Exception {
        String owner = register("cmp-rate-owner@example.com");
        JsonNode board = createBoard(owner, "PUBLIC", "A", "B");
        long boardId = board.get("id").asLong();
        long optionId = optionId(board, 0);
        long criterionId = addCriterion(owner, boardId, "Cost", 5, "COST");

        setRatings(owner, boardId, optionId, criterionId, 11).andExpect(status().isBadRequest());
        setRatings(owner, boardId, optionId, criterionId, 0).andExpect(status().isBadRequest());
        setRatings(owner, boardId, 999999, criterionId, 5).andExpect(status().isNotFound());
        setRatings(owner, boardId, optionId, 999999, 5).andExpect(status().isNotFound());

        // a criterion that belongs to a different board is not accepted
        long otherBoard = createBoard(owner, "PUBLIC", "A", "B").get("id").asLong();
        long foreignCriterion = addCriterion(owner, otherBoard, "Cost", 5, "COST");
        setRatings(owner, boardId, optionId, foreignCriterion, 5).andExpect(status().isNotFound());

        // the same criterion twice in one request
        mockMvc.perform(put("/api/boards/" + boardId + "/options/" + optionId + "/ratings")
                        .header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ratings\":[{\"criterionId\":" + criterionId + ",\"value\":3},"
                                + "{\"criterionId\":" + criterionId + ",\"value\":4}]}"))
                .andExpect(status().isBadRequest());

        // set, update, then clear
        setRatings(owner, boardId, optionId, criterionId, 7).andExpect(status().isOk())
                .andExpect(jsonPath("$.options[0].ratedCriteria").value(1));
        setRatings(owner, boardId, optionId, criterionId, 2).andExpect(status().isOk())
                .andExpect(jsonPath("$.options[0].breakdown[0].rating").value(2));
        mockMvc.perform(put("/api/boards/" + boardId + "/options/" + optionId + "/ratings")
                        .header("Authorization", "Bearer " + owner)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ratings\":[{\"criterionId\":" + criterionId + ",\"value\":null}]}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/boards/" + boardId + "/comparison"))
                .andExpect(jsonPath("$.options[0].score").value(nullValue()))
                .andExpect(jsonPath("$.options[1].score").value(nullValue()));
    }

    @Test
    void deletingCriteriaOptionsAndBoardsAlsoRemovesTheirRatings() throws Exception {
        String owner = register("cmp-cleanup-owner@example.com");
        JsonNode board = createBoard(owner, "PUBLIC", "A", "B", "C");
        long boardId = board.get("id").asLong();
        long cost = addCriterion(owner, boardId, "Cost", 5, "COST");
        long benefits = addCriterion(owner, boardId, "Benefits", 5, "BENEFIT");
        for (int i = 0; i < 3; i++) {
            setRatings(owner, boardId, optionId(board, i), cost, 3 + i, benefits, 6 + i).andExpect(status().isOk());
        }

        // removing a criterion drops its ratings; the others stay
        mockMvc.perform(delete("/api/boards/" + boardId + "/criteria/" + cost)
                        .header("Authorization", "Bearer " + owner))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/boards/" + boardId + "/comparison"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.criteria.length()").value(1))
                .andExpect(jsonPath("$.options[0].ratedCriteria").value(1));

        // removing a rated option works
        mockMvc.perform(delete("/api/boards/" + boardId + "/options/" + optionId(board, 2))
                        .header("Authorization", "Bearer " + owner))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.options.length()").value(2));

        // removing the whole board works
        mockMvc.perform(delete("/api/boards/" + boardId).header("Authorization", "Bearer " + owner))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/boards/" + boardId)).andExpect(status().isNotFound());
    }

    // ---------- helpers ----------

    private String register(String email) throws Exception {
        MvcResult registration = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email
                                + "\",\"password\":\"password123\",\"displayName\":\"Compare Tester\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(registration.getResponse().getContentAsString()).get("token").asText();
    }

    private JsonNode createBoard(String token, String visibility, String... optionNames) throws Exception {
        StringBuilder options = new StringBuilder();
        for (int i = 0; i < optionNames.length; i++) {
            options.append(i == 0 ? "" : ",").append("{\"name\":\"").append(optionNames[i]).append("\"}");
        }
        MvcResult result = mockMvc.perform(post("/api/boards")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Compare\",\"category\":\"Cmp\",\"visibility\":\"" + visibility
                                + "\",\"pollType\":\"SINGLE_CHOICE\",\"options\":[" + options + "]}"))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private long optionId(JsonNode board, int index) {
        return board.get("options").get(index).get("id").asLong();
    }

    private long addCriterion(String token, long boardId, String name, int weight, String type) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/boards/" + boardId + "/criteria")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\",\"weight\":" + weight + ",\"type\":\"" + type + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    /** pairs: criterionId1, value1, criterionId2, value2 ... */
    private ResultActions setRatings(String token, long boardId, long optionId, long... pairs) throws Exception {
        StringBuilder entries = new StringBuilder();
        for (int i = 0; i < pairs.length; i += 2) {
            entries.append(i == 0 ? "" : ",")
                    .append("{\"criterionId\":").append(pairs[i]).append(",\"value\":").append(pairs[i + 1]).append("}");
        }
        return mockMvc.perform(put("/api/boards/" + boardId + "/options/" + optionId + "/ratings")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"ratings\":[" + entries + "]}"));
    }
}
