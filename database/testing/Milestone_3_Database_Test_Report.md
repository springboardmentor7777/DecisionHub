\# DecisionHub - Milestone 3 Database Test Report



\## 1. Project Details



\- Project: DecisionHub

\- Project Description: Collaborative Decision-Making \& Community Polling Platform

\- Team: Team 4

\- Responsibility: Database Integration Testing

\- Database: Neon PostgreSQL

\- GitHub Branch: team-four

\- Functional Testing Branch: milestone-3-testing

\- Migration Testing Branch: milestone-3-migration-test

\- Test Date: December 6, 2026



\## 2. Milestone 3 Objectives



\- Threaded Discussions and Replies

\- Notifications Integration

\- Decision and Voting Analytics

\- Community Roles and Moderation

\- Database Schema Migration

\- Database Integration Testing



\## 3. Database Migration Files



\- V4\_\_milestone\_3\_schema.sql

\- V5\_\_milestone\_3\_analytics.sql



\### V4 Schema Migration



\- Added parent comment relationship.

\- Added threaded discussion constraints.

\- Added notification type and delivery channel.

\- Added notification delivery status.

\- Added notification read and sent timestamps.

\- Added report resolution details.

\- Added database performance indexes.



\### V5 Analytics Migration



\- Created decision\_analytics view.

\- Created option\_analytics view.

\- Added analytics performance indexes.

\- Supported participant and vote counts.

\- Supported comment and option counts.

\- Supported average rating calculations.



\## 4. Database Schema Verification



| Component | Verified Count | Status |

|---|---|---|

| Existing database tables | 13 | PASS |

| New columns | 10 | PASS |

| Additional indexes | 11 | PASS |

| Analytics views | 2 | PASS |

| Discussion constraints | 3 | PASS |



\## 5. Database Functional Test Results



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



\### Test Summary



\- Total documented SQL test cases: 16

\- Passed: 16

\- Failed: 0

\- Pass percentage: 100%



The pass percentage applies only to the documented

independent SQL test cases.



\## 6. Database Constraint Verification



The following invalid operations were successfully

rejected by PostgreSQL:



| Validation | SQLSTATE | Result |

|---|---|---|

| Invalid notification channel | 23514 | PASS |

| Self-referencing comment | 23514 | PASS |

| Cross-decision comment reply | 23503 | PASS |

| Invalid report status | 23514 | PASS |



Database integrity constraints are functioning

correctly for the tested scenarios.



\## 7. Community Roles Verification



Supported community roles:



\- MEMBER

\- MODERATOR

\- ADMIN



Supported report target types:



\- USER

\- COMMUNITY

\- DECISION

\- COMMENT



Supported report statuses:



\- PENDING

\- REVIEWED

\- RESOLVED

\- REJECTED



Database role and report constraints were verified.



Backend authorization and role-based permission

testing remain pending.



\## 8. Analytics Verification



\- Total decisions retrieved: 12

\- Total options retrieved: 32

\- Participant counts retrieved successfully.

\- Voting response counts retrieved successfully.

\- Comment counts verified.

\- Option counts retrieved successfully.

\- Average ratings retrieved successfully.

\- Options with zero votes were included.



\### Rating-Based Analytics Example



| Option | Responses | Average Rating |

|---|---|---|

| IntelliJ IDEA | 2 | 5.00 |

| VS Code | 2 | 4.00 |

| Eclipse | 2 | 3.00 |



\## 9. Full Migration Execution Verification



A separate temporary database branch was created

from the production branch to verify the complete

V4 and V5 migration scripts.



\- Testing branch: milestone-3-migration-test

\- Database: Neon PostgreSQL

\- Testing language: Python 3.10.11

\- Database driver: psycopg2-binary 2.9.13



| Verification | Result |

|---|---|

| Database connection | PASS |

| Clean database baseline | PASS |

| Complete V4 migration execution | PASS |

| Complete V5 migration execution | PASS |

| New columns | 10/10 |

| Additional indexes | 11/11 |

| Analytics views | 2/2 |

| Discussion constraints | 3/3 |

| Decisions retrieved | 12 |

| Options retrieved | 32 |

| Final migration verification | PASS |



Both complete migration scripts were executed

successfully on the temporary testing branch.



\## 10. Test Data Cleanup



The following temporary test records were removed:



\- Sample parent comment

\- Sample reply comment

\- Sample notification

\- Sample moderation report



Remaining test comments: 0



Cascade deletion functionality was verified.



\## 11. Security and Database Safety



\- Separate database branches were used for testing.

\- Production database was not modified.

\- Database credentials were not hardcoded in

&#x20; the migration files.

\- Temporary database connection credentials

&#x20; were entered securely at runtime.

\- Invalid database operations were rejected

&#x20; by constraints.

\- Test records were cleaned up after testing.



\## 12. Completed Work



\- Existing database schema analysis.

\- Neon testing branch creation.

\- Threaded discussions schema preparation.

\- Notification schema preparation.

\- Moderation schema preparation.

\- Community role constraint verification.

\- Decision analytics view creation.

\- Option analytics view creation.

\- Database constraints and indexes verification.

\- Independent SQL functional testing.

\- Invalid data prevention testing.

\- Test data cleanup.

\- Complete V4 migration execution testing.

\- Complete V5 migration execution testing.

\- Database testing documentation.

\- Database migration files pushed to GitHub.



\## 13. Pending Backend Integration



The following tasks will be completed after the

Milestone 3 backend APIs are available:



\- Backend entity and database schema compatibility.

\- Spring Boot testing branch connection.

\- Comments and replies API integration testing.

\- Notifications API integration testing.

\- Analytics API integration testing.

\- Moderation API integration testing.

\- Automatic notification generation testing.

\- Email and push notification delivery testing.

\- Moderator and Admin authorization testing.

\- Private decision analytics access control.

\- Multi-level comment cycle prevention.

\- Confirmation of comment deletion behavior.

\- Final frontend, backend and database integration.

\- Production migration after team approval.

\- Final integration test report.



\## 14. Current Status



| Task | Status |

|---|---|

| Database schema preparation | COMPLETED |

| Independent SQL functional testing | COMPLETED |

| Database constraints verification | COMPLETED |

| Database indexes verification | COMPLETED |

| V4 migration execution | PASSED |

| V5 migration execution | PASSED |

| Analytics verification | COMPLETED |

| Test data cleanup | COMPLETED |

| Database testing documentation | COMPLETED |

| Backend integration testing | PENDING |

| Production migration | PENDING |



\## 15. Conclusion



The Milestone 3 database schema preparation,

independent SQL functional testing, and full

migration script verification were successfully

completed.



All 16 documented SQL functional test cases passed.



The complete V4 and V5 migration scripts were

successfully executed and verified on a separate

temporary database branch.



All 10 new columns, 11 additional indexes,

2 analytics views, and 3 discussion constraints

were verified.



The database schema is ready for backend

compatibility verification and integration testing.



Backend integration testing remains pending

until the Milestone 3 backend APIs are available.



The production database was not modified.



Independent Database Testing Status: COMPLETED



Overall Milestone 3 Integration Status: IN PROGRESS

