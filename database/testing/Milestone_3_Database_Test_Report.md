\# DecisionHub - Milestone 3 Database Test Report



\## Project Details



\- Project: DecisionHub

\- Team: Team 4

\- Responsibility: Database Integration Testing

\- Database: Neon PostgreSQL

\- Testing Branch: milestone-3-testing

\- Test Date: December 6, 2026



\## Database Migrations



\- V4\_\_milestone\_3\_schema.sql

\- V5\_\_milestone\_3\_analytics.sql



\## Schema Verification



\- Existing database tables: 13

\- New columns: 10

\- Additional indexes: 11

\- Analytics views: 2



\## Test Results



| ID | Test Case | Result |

|---|---|---|

| TC01 | Parent comment creation | PASS |

| TC02 | Reply comment creation | PASS |

| TC03 | Parent-child relationship | PASS |

| TC04 | Notification creation | PASS |

| TC05 | Notification read status update | PASS |

| TC06 | Report creation | PASS |

| TC07 | Report resolution | PASS |

| TC08 | Invalid notification channel rejection | PASS |

| TC09 | Self-referencing comment rejection | PASS |

| TC10 | Cross-decision reply rejection | PASS |

| TC11 | Invalid report status rejection | PASS |

| TC12 | Decision analytics retrieval | PASS |

| TC13 | Option analytics retrieval | PASS |

| TC14 | Analytics comment count accuracy | PASS |

| TC15 | Cascade comment deletion | PASS |

| TC16 | Test data cleanup | PASS |



\## Community Roles Verified



\- MEMBER

\- MODERATOR

\- ADMIN



Database role constraints verified.

Backend authorization testing is pending.



\## Analytics Results



\- Total decisions retrieved: 12

\- Total options retrieved: 32

\- Participant counts and voting responses retrieved.

\- Average ratings successfully retrieved.



\## Pending Integration



\- Full V4 and V5 migration execution on a clean branch

\- Backend API compatibility verification

\- Spring Boot testing database connection

\- Backend and database integration testing

\- Automatic notification generation

\- Email and push notification delivery testing

\- Moderator and Admin authorization testing

\- Multi-level comment cycle prevention

\- Production migration after team approval



\## Conclusion



Database schema preparation and independent SQL

functional testing were completed successfully

on the milestone-3-testing branch.



All 16 documented SQL test cases passed.

Full backend integration testing is pending.



The production database was not modified.

