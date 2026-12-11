import apiClient from "./client";
import { unwrap } from "./request";

export const votesApi = {
  results: (boardId) =>
    unwrap(() => apiClient.get(`/api/boards/${boardId}/votes`)),
  /** GET /api/boards/{id}/voters -> board owner only; votedAt is used for the votes-over-time trend */
  voters: (boardId) =>
    unwrap(() => apiClient.get(`/api/boards/${boardId}/voters`)),
  mine: (boardId) =>
    unwrap(() => apiClient.get(`/api/boards/${boardId}/votes/mine`)),
  cast: (boardId, { optionId, rating, anonymous }) =>
    unwrap(() =>
      apiClient.post(`/api/boards/${boardId}/votes`, {
        optionId,
        ...(rating === undefined ? {} : { rating }),
        anonymous,
      }),
    ),
};

export default votesApi;
