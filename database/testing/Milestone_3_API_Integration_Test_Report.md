# Milestone 3 - Database Integration Testing Report

## Project
DecisionHub - Collaborative Decision-Making Platform
Team: Team Four
Date: 11 December 2026
Database: Neon PostgreSQL
Branch: milestone-3-testing

## Database Verification

- V4 and V5 migrations: PASS
- SQL functional tests: 16/16 PASS
- Backend database connection: PASS
- Hibernate schema validation: PASS
- Existing backend unit tests: 24/24 PASS after local comparison restoration

## API Integration Testing

| Test Case | Result |
|---|---|
| Login API | PASS |
| JWT authentication | PASS |
| Unauthenticated access restriction | PASS - 401 |
| Analytics summary API | PASS |
| User profile API | PASS |
| Decision retrieval API | PASS |
| Comment creation | PASS |
| Reply creation | PASS |
| Parent-child relationship | PASS |
| Database persistence | PASS |
| Regular user moderation restriction | PASS - 403 |
| Administrator comment deletion | PASS |
| Moderator comment deletion | PASS |
| Database deletion verification | PASS |
| Test data cleanup | PASS |

## Analytics Verification

- Total users: 10
- Total decisions: 12
- Total votes: 19
- Testing branch user count matched API response.

## Cleanup Verification

- Remaining temporary test accounts: 0
- Remaining test comments: 0

## Issues Identified

- Comparison service regression in the latest backend code.
- Duplicate security configuration caused startup failure.
- Local fixes applied; team review and merge pending.
- Database connection interruptions during API testing.
- Notification API endpoints not found in inspected controllers.
- Discussion ownership and private access checks require verification.

## Pending Work

- Notification API integration testing.
- Discussion security edge-case testing.
- Postman collection created with 9 API requests. JSON verification passed. Postman execution pending.
- Final frontend integration verification.
- Backend fixes review and merge.

## Conclusion

Database migrations, connection, discussion persistence,
analytics summary and basic moderation permissions were
successfully verified on the testing branch.

Full Milestone 3 integration testing remains partially complete.


## Latest Backend Integration Update - 11 December 2026

- Latest backend unit tests: 18/18 PASS.
- Neon PostgreSQL connection: PASS.
- Identified missing comment_type column in comments table.
- Added V6 migration for comment type compatibility.
- Hibernate schema validation after V6: PASS.
- Latest backend startup: PASS.

| Comment Type | API Result | Database Result |
|---|---|---|
| STANDARD | PASS | PASS |
| SUGGESTION | PASS | PASS |
| EXPERT_ADVICE | PASS | PASS |

- All three test comments deleted successfully.
- Remaining test comments: 0.

### Pending Issues

- Notification APIs require integration testing.
- Notification filtering and ownership issues reported to backend teammate.
- Invalid comment type validation and reply defaults require verification.
- Postman execution remains pending.
- Production database migration has not been performed.
- V6 independent clean-branch migration testing remains pending.


## Final Milestone 3 Integration Testing - 15 December 2026

Tested backend version: dcd8fea
Database: Neon PostgreSQL milestone-3-testing
Tested by: Mounika Kondabathula

### Final Test Results

| Test Case | Result |
|---|---|
| Backend compilation | PASS |
| Backend startup | PASS |
| PostgreSQL connectivity | PASS |
| Hibernate schema validation | PASS |
| JWT login and user profile | PASS |
| Notification creation | PASS |
| Notification retrieval | PASS |
| Notification mark-as-read | PASS |
| Notification database persistence | PASS |
| User-specific notification filtering | PASS |
| Unauthorized notification update | PASS - HTTP 403 |
| Notification status after unauthorized update | PASS - Unchanged |
| Parent comment creation | PASS |
| Default comment type | PASS - STANDARD |
| Reply creation and parent relationship | PASS |
| Invalid comment type rejection | FAIL |
| Reply comment type | NULL - Requirement confirmation pending |
| Report creation by USER | FAIL - HTTP 403 |
| Report persistence | No record created |
| V6 schema verification | PASS |
| V6 isolated migration execution | PASS |
| Newman selected API assertions | PASS - 5/5 |
| Test data cleanup | PASS - Zero remaining test records |

### Outstanding Findings

- INVALID_TYPE is accepted and persisted.
- Reply commentType remains NULL.
- Normal USER cannot create a report.
- Backend report status OPEN conflicts with the database
  allowed statuses: PENDING, REVIEWED, RESOLVED, REJECTED.
  This mismatch was confirmed through code and schema inspection.
- Notification read_at remains NULL after marking as read.

Backend findings were communicated to Samhitha.
Backend fixes and subsequent retesting remain pending.

### Newman Verification

Newman version: 6.2.3

- Get User Profile: HTTP 200
- Get Decisions: HTTP 200
- Analytics Summary: HTTP 200
- Unauthorized Analytics: HTTP 401
- Get Comments: HTTP 200

Total requests: 5
Passed assertions: 5
Failed assertions: 0

Selected read-only requests were executed.
The complete nine-request collection was not executed.

### Migration Verification

V6 comment_type column verified as VARCHAR(255),
nullable, with default STANDARD.

Isolated temporary-table migration executed twice successfully.
Two records were retrieved and rollback completed.
Individual default values were not displayed in the output.
Full fresh-database migration execution remains pending.

### Conclusion

Planned database integration tests were executed and
results documented. Core database functionality was verified.
Outstanding backend defects require correction and retesting.

Testing was performed on the isolated Neon testing branch.
Production migration was not performed.


## Final Regression Verification - 16 December 2026

Backend version: 976acca
Database: Neon PostgreSQL milestone-3-testing
Tested by: Mounika Kondabathula

### Database Migration V7

- Added decisions.locked BOOLEAN NOT NULL DEFAULT FALSE.
- Verified column type, nullability and default.
- Verified community_members columns.
- Backend database connectivity: PASS.
- Hibernate schema validation: PASS.
- Backend startup: PASS.

### Regression Test Results

| Test | Result |
|---|---|
| USER login | PASS |
| Invalid comment type rejection | PASS - HTTP 400 |
| Parent comment creation | PASS - SUGGESTION |
| Reply default comment type | PASS - STANDARD |
| Parent-child database persistence | PASS |
| USER report creation at /api/reports | PASS |
| Report status | PASS - PENDING |
| Locked decision comment restriction | PASS - HTTP 403 |
| Locked decision reply restriction | FAIL - Reply accepted |
| Test data cleanup | PASS |
| Original decision lock state restoration | PASS |
| Frontend production build | PASS |
| Frontend login and decision retrieval | PASS |

### Outstanding Findings

- Reply creation still accepts replies on a locked decision.
- Notification read_at update is absent in inspected controller.
  This finding was not retested in this regression session.
- Discussion, reporting and thread-locking UI controls were
  not visible on the inspected Decision Board.
- Frontend notifications remain in React Context demo mode.
- Email delivery and complete frontend integration were not verified.

### Conclusion

V7 database migration and backend schema compatibility verified.
Previously failing comment validation, reply default type and
regular user report creation tests now pass.

All temporary regression test comments and reports were removed.
The test decision was restored to its original unlocked state.

Testing was performed on the isolated testing branch.
Production migration was not performed.
Full milestone integration requires remaining backend fixes
and frontend integration.

