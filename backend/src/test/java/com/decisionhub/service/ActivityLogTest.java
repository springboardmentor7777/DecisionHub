package com.decisionhub.service;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ActivityLogTest {

    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final ActivityLog activity = new ActivityLog(jdbc);

    @Test
    void severityFollowsTheResponseStatus() {
        assertEquals("INFO", ActivityLog.severity(201));
        assertEquals("WARN", ActivityLog.severity(403));
        assertEquals("ERROR", ActivityLog.severity(500));
    }

    @Test
    void recordsChangesWithoutTheQueryString() throws Exception {
        var request = new MockHttpServletRequest("POST", "/api/votes");
        request.setQueryString("token=secret");
        activity.record(request, 200);
        activity.close();
        verify(jdbc).update(anyString(), any(), isNull(), isNull(), any(),
                eq("POST /api/votes returned 200"), any(), any(), eq("INFO"), any());
    }

    @Test
    void skipsSuccessfulReadsAndRequestsAlreadyAudited() throws Exception {
        activity.record(new MockHttpServletRequest("GET", "/api/decisions"), 200);
        var audited = new MockHttpServletRequest("PUT", "/api/moderation/users/1/ban");
        audited.setAttribute(ActivityLog.ALREADY_LOGGED, true);
        activity.record(audited, 200);
        activity.close();
        verifyNoInteractions(jdbc);
    }
}
