package com.decisionhub;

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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class VotingApiTest {
    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    // ---------- who can vote ----------

    @Test
    void guestsCannotVote() throws Exception {
        Account owner = register("vote-guest-owner@example.com", "Owner");
        JsonNode board = createBoard(owner.token(), "PUBLIC", "SINGLE_CHOICE", "A", "B");
        long boardId = board.get("id").asLong();

        mockMvc.perform(post("/api/boards/" + boardId + "/votes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"optionId\":" + optionId(board, 0) + ",\"anonymous\":true}"))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(get("/api/boards/" + boardId + "/votes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalVotes").value(0))
                .andExpect(jsonPath("$.totalVoters").value(0));
    }

    @Test
    void onlyTheOwnerCanVoteOnAPrivateBoard() throws Exception {
        Account owner = register("vote-private-owner@example.com", "Owner");
        Account other = register("vote-private-other@example.com", "Other");
        JsonNode board = createBoard(owner.token(), "PRIVATE", "SINGLE_CHOICE", "A", "B");
        long boardId = board.get("id").asLong();

        vote(other.token(), boardId, optionId(board, 0), null, false).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/boards/" + boardId + "/votes")
                        .header("Authorization", "Bearer " + other.token()))
                .andExpect(status().isForbidden());
        vote(owner.token(), boardId, optionId(board, 0), null, false).andExpect(status().isOk());
    }

    // ---------- duplicate protection ----------

    @Test
    void singleChoiceAllowsOneVotePerUser() throws Exception {
        Account owner = register("vote-single-owner@example.com", "Owner");
        Account voter = register("vote-single-voter@example.com", "Voter");
        JsonNode board = createBoard(owner.token(), "PUBLIC", "SINGLE_CHOICE", "A", "B");
        long boardId = board.get("id").asLong();

        vote(voter.token(), boardId, optionId(board, 0), null, false)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalVotes").value(1))
                .andExpect(jsonPath("$.totalVoters").value(1))
                .andExpect(jsonPath("$.options[?(@.name=='A')].percentage").value(100.0))
                .andExpect(jsonPath("$.options[?(@.name=='B')].percentage").value(0.0));

        // same option again, and a different option: both rejected
        vote(voter.token(), boardId, optionId(board, 0), null, false)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("You have already voted on this poll"));
        vote(voter.token(), boardId, optionId(board, 1), null, false)
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/boards/" + boardId + "/votes"))
                .andExpect(jsonPath("$.totalVotes").value(1));
    }

    @Test
    void theAnonymousFlagDoesNotAllowVotingTwice() throws Exception {
        Account owner = register("vote-anon-owner@example.com", "Owner");
        Account voter = register("vote-anon-voter@example.com", "Secret Voter");
        JsonNode board = createBoard(owner.token(), "PUBLIC", "SINGLE_CHOICE", "A", "B");
        long boardId = board.get("id").asLong();

        vote(voter.token(), boardId, optionId(board, 0), null, true).andExpect(status().isOk());
        vote(voter.token(), boardId, optionId(board, 0), null, true).andExpect(status().isConflict());
        vote(voter.token(), boardId, optionId(board, 1), null, true).andExpect(status().isConflict());
        vote(voter.token(), boardId, optionId(board, 1), null, false).andExpect(status().isConflict());

        mockMvc.perform(get("/api/boards/" + boardId + "/votes"))
                .andExpect(jsonPath("$.totalVotes").value(1))
                .andExpect(jsonPath("$.totalVoters").value(1));
    }

    // ---------- tallies and percentages ----------

    @Test
    void percentagesAreBasedOnTheNumberOfVoters() throws Exception {
        Account owner = register("vote-pct-owner@example.com", "Owner");
        Account one = register("vote-pct-one@example.com", "One");
        Account two = register("vote-pct-two@example.com", "Two");
        Account three = register("vote-pct-three@example.com", "Three");
        JsonNode board = createBoard(owner.token(), "PUBLIC", "SINGLE_CHOICE", "A", "B");
        long boardId = board.get("id").asLong();

        vote(one.token(), boardId, optionId(board, 0), null, false).andExpect(status().isOk());
        vote(two.token(), boardId, optionId(board, 0), null, true).andExpect(status().isOk());
        vote(three.token(), boardId, optionId(board, 1), null, false).andExpect(status().isOk());

        mockMvc.perform(get("/api/boards/" + boardId + "/votes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pollType").value("SINGLE_CHOICE"))
                .andExpect(jsonPath("$.totalVotes").value(3))
                .andExpect(jsonPath("$.totalVoters").value(3))
                .andExpect(jsonPath("$.options[?(@.name=='A')].votes").value(2))
                .andExpect(jsonPath("$.options[?(@.name=='A')].percentage").value(66.7))
                .andExpect(jsonPath("$.options[?(@.name=='B')].percentage").value(33.3));
    }

    @Test
    void multipleChoiceLetsAUserPickSeveralOptionsOnce() throws Exception {
        Account owner = register("vote-multi-owner@example.com", "Owner");
        Account voter = register("vote-multi-voter@example.com", "Voter");
        JsonNode board = createBoard(owner.token(), "PUBLIC", "MULTIPLE_CHOICE", "A", "B", "C");
        long boardId = board.get("id").asLong();

        vote(voter.token(), boardId, optionId(board, 0), null, false).andExpect(status().isOk());
        vote(voter.token(), boardId, optionId(board, 1), null, false)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalVotes").value(2))
                .andExpect(jsonPath("$.totalVoters").value(1))
                .andExpect(jsonPath("$.options[?(@.name=='A')].percentage").value(100.0))
                .andExpect(jsonPath("$.options[?(@.name=='B')].percentage").value(100.0))
                .andExpect(jsonPath("$.options[?(@.name=='C')].percentage").value(0.0));

        vote(voter.token(), boardId, optionId(board, 0), null, false)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("You have already selected this option"));
    }

    // ---------- rating polls ----------

    @Test
    void ratingPollsLetUsersRateEveryOptionAndShowAverages() throws Exception {
        Account owner = register("vote-rate-owner@example.com", "Owner");
        Account first = register("vote-rate-first@example.com", "First");
        Account second = register("vote-rate-second@example.com", "Second");
        JsonNode board = createBoard(owner.token(), "PUBLIC", "RATING", "A", "B");
        long boardId = board.get("id").asLong();

        vote(first.token(), boardId, optionId(board, 0), 4, false).andExpect(status().isOk());
        vote(first.token(), boardId, optionId(board, 1), 2, false).andExpect(status().isOk());

        // rating an option again updates the rating instead of adding a vote
        vote(first.token(), boardId, optionId(board, 0), 5, false)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalVotes").value(2))
                .andExpect(jsonPath("$.options[?(@.name=='A')].averageRating").value(5.0));

        vote(second.token(), boardId, optionId(board, 0), 3, true)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalVotes").value(3))
                .andExpect(jsonPath("$.totalVoters").value(2))
                .andExpect(jsonPath("$.options[?(@.name=='A')].votes").value(2))
                .andExpect(jsonPath("$.options[?(@.name=='A')].averageRating").value(4.0))
                .andExpect(jsonPath("$.options[?(@.name=='B')].averageRating").value(2.0))
                .andExpect(jsonPath("$.options[?(@.name=='A')].percentage").value(100.0))
                .andExpect(jsonPath("$.options[?(@.name=='B')].percentage").value(50.0));
    }

    @Test
    void ratingsMustMatchThePollType() throws Exception {
        Account owner = register("vote-rule-owner@example.com", "Owner");
        JsonNode ratingBoard = createBoard(owner.token(), "PUBLIC", "RATING", "A", "B");
        JsonNode singleBoard = createBoard(owner.token(), "PUBLIC", "SINGLE_CHOICE", "A", "B");

        vote(owner.token(), ratingBoard.get("id").asLong(), optionId(ratingBoard, 0), null, false)
                .andExpect(status().isBadRequest());
        vote(owner.token(), ratingBoard.get("id").asLong(), optionId(ratingBoard, 0), 6, false)
                .andExpect(status().isBadRequest());
        vote(owner.token(), singleBoard.get("id").asLong(), optionId(singleBoard, 0), 3, false)
                .andExpect(status().isBadRequest());
        vote(owner.token(), singleBoard.get("id").asLong(), optionId(ratingBoard, 0), null, false)
                .andExpect(status().isBadRequest());
    }

    // ---------- vote tracking ----------

    @Test
    void usersCanSeeTheirOwnVotes() throws Exception {
        Account owner = register("vote-mine-owner@example.com", "Owner");
        Account voter = register("vote-mine-voter@example.com", "Voter");
        JsonNode board = createBoard(owner.token(), "PUBLIC", "SINGLE_CHOICE", "A", "B");
        long boardId = board.get("id").asLong();

        mockMvc.perform(get("/api/boards/" + boardId + "/votes/mine")
                        .header("Authorization", "Bearer " + voter.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasVoted").value(false))
                .andExpect(jsonPath("$.votes.length()").value(0));

        vote(voter.token(), boardId, optionId(board, 1), null, true).andExpect(status().isOk());

        mockMvc.perform(get("/api/boards/" + boardId + "/votes/mine")
                        .header("Authorization", "Bearer " + voter.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasVoted").value(true))
                .andExpect(jsonPath("$.votes[0].optionId").value(optionId(board, 1)))
                .andExpect(jsonPath("$.votes[0].anonymous").value(true));

        mockMvc.perform(get("/api/boards/" + boardId + "/votes/mine"))
                .andExpect(status().is4xxClientError());
    }

    @Test
    void anonymousVotersAreHiddenFromTheVotersList() throws Exception {
        Account owner = register("vote-list-owner@example.com", "Owner");
        Account named = register("vote-list-named@example.com", "Named Voter");
        Account secret = register("vote-list-secret@example.com", "Hidden Person");
        JsonNode board = createBoard(owner.token(), "PUBLIC", "SINGLE_CHOICE", "A", "B");
        long boardId = board.get("id").asLong();

        vote(named.token(), boardId, optionId(board, 0), null, false).andExpect(status().isOk());
        vote(secret.token(), boardId, optionId(board, 1), null, true).andExpect(status().isOk());

        mockMvc.perform(get("/api/boards/" + boardId + "/voters")
                        .header("Authorization", "Bearer " + owner.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[?(@.voterName=='Named Voter')]").isNotEmpty())
                .andExpect(jsonPath("$[?(@.voterName=='Hidden Person')]").isEmpty())
                .andExpect(jsonPath("$[?(@.voterId==" + secret.id() + ")]").isEmpty())
                .andExpect(jsonPath("$[?(@.anonymous==true)]").isNotEmpty());

        mockMvc.perform(get("/api/boards/" + boardId + "/voters"))
                .andExpect(status().is4xxClientError());
    }

    // ---------- helpers ----------

    private record Account(long id, String token) {}

    private Account register(String email, String displayName) throws Exception {
        MvcResult registration = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"password123\",\"displayName\":\""
                                + displayName + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode body = objectMapper.readTree(registration.getResponse().getContentAsString());
        return new Account(body.get("id").asLong(), body.get("token").asText());
    }

    private JsonNode createBoard(String token, String visibility, String pollType, String... optionNames)
            throws Exception {
        StringBuilder options = new StringBuilder();
        for (int i = 0; i < optionNames.length; i++) {
            options.append(i == 0 ? "" : ",").append("{\"name\":\"").append(optionNames[i]).append("\"}");
        }
        MvcResult result = mockMvc.perform(post("/api/boards")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Vote test\",\"category\":\"VoteTest\",\"visibility\":\"" + visibility
                                + "\",\"pollType\":\"" + pollType + "\",\"options\":[" + options + "]}"))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private long optionId(JsonNode board, int index) {
        return board.get("options").get(index).get("id").asLong();
    }

    private ResultActions vote(String token, long boardId, long optionId, Integer rating, boolean anonymous)
            throws Exception {
        String ratingJson = rating == null ? "" : ",\"rating\":" + rating;
        return mockMvc.perform(post("/api/boards/" + boardId + "/votes")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"optionId\":" + optionId + ratingJson + ",\"anonymous\":" + anonymous + "}"));
    }
}
