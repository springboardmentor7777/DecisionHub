# DecisionHub - Database Documentation

## 1. Overview

DecisionHub is a collaborative decision-making and community polling platform.

The database is designed using PostgreSQL (hosted on Neon) to manage roles, users, communities, decisions, options, voting, comments, notifications, and reports.

## 2. Database Details

- **Database Management System:** PostgreSQL
- **Schema:** `public`
- **Migration Tool:** Flyway (`backend/src/main/resources/db/migration/`)
- **Total Tables:** 18 (V1 baseline plus V3–V9 additions)

## 3. Database Tables

| S.No | Table Name | Description |
|------|------------|-------------|
| 1 | `roles` | Stores system and user role definitions (e.g., ADMIN, MEMBER) |
| 2 | `users` | Stores user account details linked to roles |
| 3 | `communities` | Stores community details and metadata |
| 4 | `decisions` | Stores polls/decisions (`SINGLE_CHOICE`, `MULTIPLE_CHOICE`, `RATING`) |
| 5 | `options` | Stores available choices or rating options for each decision |
| 6 | `votes` | Stores users' voting records and ratings |
| 7 | `comments` | Stores comments and nested replies on decisions |
| 8 | `notifications` | Stores user notifications |
| 9 | `reports` | Stores moderation reports submitted by users |
| 10 | `comparison_sessions` | Stores top-level option comparison sessions |
| 11 | `comparison_items` | Stores options included in a comparison |
| 12 | `comparison_criteria` | Stores weighted comparison criteria |
| 13 | `comparison_scores` | Stores item scores for comparison criteria |
| 14 | `community_members` | Stores community-scoped MEMBER/MODERATOR roles and PENDING/APPROVED/REJECTED/REMOVED membership state |
| 15 | `discussions` | Stores community discussions and moderation state |
| 16 | `discussion_comments` | Stores threaded discussion replies, highlights, and advice state |
| 17 | `user_device_tokens` | Stores device tokens used for push notifications |
| 18 | `notification_deliveries` | Tracks outbound notification delivery status |

## 4. Relationships

- A role can be assigned to multiple users.
- A user can create multiple communities.
- A community can contain multiple decisions.
- A user can create multiple decisions.
- A decision can have multiple options.
- Users can submit votes/ratings on decision options.
- A decision can have multiple comments, and comments can have replies.
- A user can receive multiple notifications.
- Users can submit multiple reports.
- Communities have membership records that may be pending approval and may grant a community-scoped moderator role.
- Discussions belong to communities and may have threaded comments.
- Comparison sessions contain compared items and weighted criteria; scores connect items to criteria.
- Device tokens belong to users; delivery records track notification delivery.

## 5. Constraints

- **Primary Keys:** Unique identification (`BIGSERIAL` / `BIGINT`) for all records.
- **Foreign Keys:** Enforce referential integrity across the schema (`ON DELETE CASCADE` / `ON DELETE SET NULL` where defined in migrations).
- **UNIQUE Constraints:** Prevent duplicate emails/role names and enforce voting uniqueness rules per decision/option.
- **CHECK Constraints:** Validate poll types (`SINGLE_CHOICE`, `MULTIPLE_CHOICE`, `RATING`), decision status, visibility, and report status.

## 6. Schema & Backend Source Files

| Location / File | Purpose |
|-----------------|---------|
| `backend/src/main/resources/db/migration/` | Flyway SQL migration scripts defining the schema and constraints |
| `backend/src/main/java/com/decisionhub/entity/` | Spring Data JPA entity classes mapped to database tables |

### Migration additions

- V1 creates the original nine tables.
- V3 adds four comparison tables.
- V4 adds community categories and `community_members`.
- V5 adds `discussions`.
- V6 adds community membership roles and approval workflow columns/constraints.
- V7 adds community scope and moderation review fields to reports.
- V8 adds `discussion_comments` and discussion lock/highlight/advice fields.
- V9 adds `user_device_tokens` and `notification_deliveries`.
| `backend/src/main/java/com/decisionhub/dto/` | Request/Response DTOs (`PollRequest`, `PollResponse`, etc.) |
| `DATABASE.md` | Project database structure documentation |

## 7. Poll & Voting Rules

- **Supported Poll Types:** `SINGLE_CHOICE`, `MULTIPLE_CHOICE`, and `RATING`.
- **Single-Choice Polls:** Each user can select only one option per decision.
- **Multiple-Choice Polls:** Users can select multiple options within the same decision without duplicate votes on the same option.
- **Rating Polls:** Users submit numeric ratings for options/decisions.
- **Moderation:** The `reports` table uses `target_type` and `target_id` to identify reported decisions or comments.

## 8. Status

- The migration files define an 18-table PostgreSQL schema. Whether all migrations have run on a particular Neon database must be confirmed from that database's `flyway_schema_history`; this document does not claim live Neon verification.
- JPA entities, repositories, and poll DTOs (`PollRequest`, `PollResponse`) synced on `team-one`.
- REST API endpoints verified via Postman.
