import apiClient from "./client";
import { unwrap } from "./request";

export const CRITERION_TYPES = {
  BENEFIT: "Higher is better",
  COST: "Lower is better",
};

/**
 * Weighted option comparison endpoints (see ComparisonController).
 * Reading is open to anyone who can see the board; changes are board-owner only.
 */
export const comparisonApi = {
  get: (boardId) =>
    unwrap(() => apiClient.get(`/api/boards/${boardId}/comparison`)),
  /** criterion: { name, weight (1-10), type: 'BENEFIT' | 'COST' } */
  addCriterion: (boardId, criterion) =>
    unwrap(() => apiClient.post(`/api/boards/${boardId}/criteria`, criterion)),
  /** Adds Cost, Benefits, Risk, Time and Convenience (skips ones that already exist). */
  addStandardCriteria: (boardId) =>
    unwrap(() => apiClient.post(`/api/boards/${boardId}/criteria/defaults`)),
  updateCriterion: (boardId, criterionId, criterion) =>
    unwrap(() =>
      apiClient.put(
        `/api/boards/${boardId}/criteria/${criterionId}`,
        criterion,
      ),
    ),
  removeCriterion: (boardId, criterionId) =>
    unwrap(() =>
      apiClient.delete(`/api/boards/${boardId}/criteria/${criterionId}`),
    ),
  /** ratings: [{ criterionId, value (1-10 or null to clear) }]. Returns the updated comparison. */
  setRatings: (boardId, optionId, ratings) =>
    unwrap(() =>
      apiClient.put(`/api/boards/${boardId}/options/${optionId}/ratings`, {
        ratings,
      }),
    ),
};

export default comparisonApi;
