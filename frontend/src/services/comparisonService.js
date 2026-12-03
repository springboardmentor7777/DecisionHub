import api from "./api";

export const getComparison = async (decisionId) => {
    const response = await api.get(
        `/decisions/${decisionId}/comparison`
    );
    return response.data;
};

export const saveComparison = async (decisionId, comparisonData) => {
    const response = await api.put(
        `/decisions/${decisionId}/comparison`,
        comparisonData
    );
    return response.data;
};