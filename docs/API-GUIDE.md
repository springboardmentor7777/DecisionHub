# DecisionHub API guide

This guide walks through a typical API workflow: create an account, create a decision board, vote, and comment. It also explains the request format and common response fields.

For local development, the API base URL is `http://localhost:8080`. All routes in this guide are relative to that URL and use JSON unless noted otherwise.

## Before you start

Start the backend using the instructions in the [project README](../README.md) or the [backend setup guide](../backend/README.md).

Protected requests require the JWT returned by register or login. Add it as a bearer token:

```http
Authorization: Bearer <token>
```

In the examples, replace `<token>`, `<board-id>`, and `<option-id>` with the values from your actual responses. IDs are assigned by the server.

## 1. Register an account

`POST /api/auth/register` is public and creates an account. Passwords must be between 8 and 72 characters; the email must be valid.

```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "alex@example.com",
  "password": "correct-horse-battery",
  "displayName": "Alex"
}
```

Successful response (`201 Created`):

```json
{
  "token": "<jwt>",
  "id": 12,
  "email": "alex@example.com",
  "displayName": "Alex",
  "role": "USER"
}
```

Save the token securely and use it in later protected requests. To sign in to an existing account instead, send the same `email` and `password` fields to `POST /api/auth/login` (`200 OK`).

## 2. Create a decision board

`POST /api/boards` requires authentication. A new board needs between 2 and 20 options.

```http
POST /api/boards
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "Where should we hold the team offsite?",
  "description": "Choose a location for our next team gathering.",
  "category": "WORK",
  "visibility": "PUBLIC",
  "pollType": "SINGLE_CHOICE",
  "options": [
    {
      "name": "Mountains",
      "description": "A quiet lodge outside the city",
      "pros": "Scenic and relaxing",
      "cons": "Longer travel time",
      "score": 80
    },
    {
      "name": "Beach",
      "description": "A seaside venue",
      "pros": "Warm weather and outdoor activities",
      "cons": "Can be crowded",
      "score": 70
    }
  ]
}
```

The response (`201 Created`) contains the board and server-assigned IDs:

```json
{
  "id": 34,
  "title": "Where should we hold the team offsite?",
  "description": "Choose a location for our next team gathering.",
  "category": "WORK",
  "visibility": "PUBLIC",
  "pollType": "SINGLE_CHOICE",
  "ownerId": 12,
  "ownerName": "Alex",
  "createdAt": "2026-11-10T03:40:00Z",
  "options": [
    {
      "id": 71,
      "name": "Mountains",
      "description": "A quiet lodge outside the city",
      "pros": "Scenic and relaxing",
      "cons": "Longer travel time",
      "score": 80
    },
    {
      "id": 72,
      "name": "Beach",
      "description": "A seaside venue",
      "pros": "Warm weather and outdoor activities",
      "cons": "Can be crowded",
      "score": 70
    }
  ]
}
```

Use the returned board ID to open the board. Public boards can be read without signing in:

```http
GET /api/boards/34
```

Other useful board endpoints:

| Method | Route | Authentication | Purpose |
|---|---|---|---|
| `GET` | `/api/boards/public` | No | List public boards (supports filters, see below) |
| `GET` | `/api/boards/mine` | Yes | List your boards (supports filters, see below) |
| `GET` | `/api/boards/{id}` | No for public boards | Read a board; private boards are owner-only |
| `PUT` | `/api/boards/{id}` | Yes, owner only | Update board details |
| `DELETE` | `/api/boards/{id}` | Yes, owner only | Delete a board (`204 No Content`) |
| `GET` | `/api/boards/{id}/options` | No for public boards | List a board's options |
| `POST` | `/api/boards/{id}/options` | Yes, owner only | Add an option (maximum 20) |
| `PUT` | `/api/boards/{id}/options/{optionId}` | Yes, owner only | Replace an option's details; returns the board |
| `DELETE` | `/api/boards/{id}/options/{optionId}` | Yes, owner only | Remove an option; returns the board |

**Rules for options and poll types**
- A board always keeps at least 2 options. Deleting one below that returns `409 Conflict`.
- An option that already has votes cannot be deleted (`409 Conflict`).
- `PUT` on an option replaces all of its fields, so send the values you want to keep.
- The `pollType` of a board cannot be changed once it has received a vote (`409 Conflict`). You can still edit other board details.

**Filtering boards**

`GET /api/boards/public` and `GET /api/boards/mine` accept optional query parameters, which can be combined:

| Parameter | Applies to | Meaning |
|---|---|---|
| `category` | both | Exact category, not case-sensitive (`?category=career`) |
| `q` | both | Text search in the title, description, and option names |
| `pollType` | both | `SINGLE_CHOICE`, `MULTIPLE_CHOICE`, or `RATING` |
| `visibility` | `/mine` only | `PUBLIC` or `PRIVATE` |

An unknown `pollType` or `visibility` value returns `400 Bad Request`.

## 3. Vote on an option

Voting requires a signed-in user, so the same person can never vote twice. `POST /api/boards/{boardId}/votes` needs an `Authorization` header.

```http
POST /api/boards/34/votes
Authorization: Bearer <token>
Content-Type: application/json

{
  "optionId": 71,
  "anonymous": false
}
```

| Field | Required | Meaning |
|---|---|---|
| `optionId` | Yes | The option to vote for; it must belong to the board |
| `rating` | Rating polls only | A whole number from 1 to 5. Do not send it for other poll types |
| `anonymous` | No (default `false`) | Hides your name in the voters list. See below |

The response contains the current results:

```json
{
  "boardId": 34,
  "pollType": "SINGLE_CHOICE",
  "totalVotes": 3,
  "totalVoters": 3,
  "votesByOption": { "71": 2, "72": 1 },
  "options": [
    { "optionId": 71, "name": "MBA", "votes": 2, "percentage": 66.7, "averageRating": null },
    { "optionId": 72, "name": "Job", "votes": 1, "percentage": 33.3, "averageRating": null }
  ]
}
```

- `totalVotes` counts every vote row. `totalVoters` counts distinct people.
- `percentage` is the share of voters who chose that option, rounded to one decimal place. For `MULTIPLE_CHOICE` polls the percentages can add up to more than 100.
- `averageRating` is only set for `RATING` polls (average of the 1 to 5 ratings, one decimal place).

**Rules by poll type**

| Poll type | Rule |
|---|---|
| `SINGLE_CHOICE` | One vote per user. A second attempt returns `409 Conflict`. |
| `MULTIPLE_CHOICE` | A user can select several options, but each option only once (`409 Conflict` otherwise). |
| `RATING` | A user rates each option from 1 to 5. Rating an option again updates the rating instead of adding a vote. |

**Anonymous voting.** `"anonymous": true` hides your name and id from everyone, including the board owner and administrators. The server still remembers who voted internally, only so the duplicate rules above cannot be bypassed.

**Other voting endpoints**

| Method | Route | Authentication | Purpose |
|---|---|---|---|
| `GET` | `/api/boards/{boardId}/votes` | No for public boards | Current results (same shape as above) |
| `GET` | `/api/boards/{boardId}/votes/mine` | Yes | Your own votes on the board: `{ "hasVoted": true, "votes": [{ "optionId", "rating", "anonymous", "createdAt" }] }` |
| `GET` | `/api/boards/{boardId}/voters` | Yes | Who voted for what. Anonymous votes appear with `"anonymous": true` and no `voterId` or `voterName` |

Private boards are only accessible to their owner, so only the owner can vote on or read the results of a private board.

## 4. Read and add comments

Comments can be read on a public board without signing in. Adding a comment requires authentication.

```http
GET /api/boards/34/comments
```

To add a top-level comment:

```http
POST /api/boards/34/comments
Authorization: Bearer <token>
Content-Type: application/json

{
  "content": "The mountain option would be great for hiking.",
  "parentId": null
}
```

To reply, set `parentId` to the ID of an existing comment on the same board. The response includes the comment ID, author, timestamp, and any replies.

## 5. Compare options with criteria

The board owner can rate every option on weighted criteria. The server calculates a score for each option and ranks them.

**Criteria** are the factors to compare on. Each has a name, a `weight` from 1 to 10 (how important it is, default 5), and a `type`:

| Type | Meaning | Examples |
|---|---|---|
| `BENEFIT` | A higher rating is better | Benefits, Convenience |
| `COST` | A lower rating is better, so it is inverted when scoring | Cost, Risk, Time |

**Endpoints** (a board can have at most 15 criteria; names are unique per board, ignoring case)

| Method | Route | Who | Purpose |
|---|---|---|---|
| `GET` | `/api/boards/{boardId}/criteria` | Anyone who can view the board | List the criteria |
| `POST` | `/api/boards/{boardId}/criteria` | Owner | Add a criterion: `{"name":"Cost","weight":8,"type":"COST"}` |
| `POST` | `/api/boards/{boardId}/criteria/defaults` | Owner | Add the standard factors Cost, Benefits, Risk, Time and Convenience (weight 5). Existing ones are skipped. |
| `PUT` | `/api/boards/{boardId}/criteria/{criterionId}` | Owner | Change a criterion's name, weight or type |
| `DELETE` | `/api/boards/{boardId}/criteria/{criterionId}` | Owner | Remove a criterion and its ratings (`204 No Content`) |
| `PUT` | `/api/boards/{boardId}/options/{optionId}/ratings` | Owner | Rate one option on one or more criteria. Returns the updated comparison. |
| `GET` | `/api/boards/{boardId}/comparison` | Anyone who can view the board | Scores and ranking |

**Rating an option**

```http
PUT /api/boards/34/options/71/ratings
Authorization: Bearer <token>
Content-Type: application/json

{
  "ratings": [
    { "criterionId": 5, "value": 8 },
    { "criterionId": 6, "value": 3 },
    { "criterionId": 7, "value": null }
  ]
}
```

`value` is a whole number from 1 to 10. Send `null` to clear a rating. Each criterion can appear only once per request. Deleting a criterion or an option also deletes its ratings.

**How scores are calculated**

1. A rating becomes a value from 0 to 1: `(rating - 1) / 9` for `BENEFIT`, `(10 - rating) / 9` for `COST`.
2. An option's score is the weighted average of its rated criteria, scaled to 0 to 100.
3. Each criterion's `points` are its share of the score, so an option's points add up to its score.
4. Options are ranked by score. Options with equal scores share a rank (1, 1, 3). All numbers are rounded to one decimal place.

An option that is only partly rated is scored on the criteria it has, and is marked `"complete": false`. An option with no ratings has `score` and `rank` set to `null` and is listed last. The board-level `complete` is `true` only when every option is rated on every criterion, so ranking is most meaningful when it is `true`.

**Example response** (`GET /api/boards/34/comparison`)

```json
{
  "boardId": 34,
  "complete": true,
  "criteria": [
    { "id": 5, "name": "Benefits", "weight": 3, "type": "BENEFIT" },
    { "id": 6, "name": "Cost", "weight": 1, "type": "COST" }
  ],
  "options": [
    {
      "optionId": 71,
      "name": "MBA",
      "rank": 1,
      "score": 75.0,
      "ratedCriteria": 2,
      "complete": true,
      "pros": ["Network", "Higher salary"],
      "cons": ["Expensive"],
      "manualScore": null,
      "breakdown": [
        { "criterionId": 5, "name": "Benefits", "type": "BENEFIT", "weight": 3, "rating": 10, "points": 75.0 },
        { "criterionId": 6, "name": "Cost", "type": "COST", "weight": 1, "rating": 10, "points": 0.0 }
      ]
    }
  ]
}
```

`pros` and `cons` are the option's pros and cons text split into one entry per line (blank lines and leading `-`, `*` or bullet marks are removed). `manualScore` is the hand-entered 0 to 100 score from the option itself, kept for compatibility. It plays no part in the calculated score or ranking.

## 6. Communities

Communities are groups built around a category: `CAREER`, `EDUCATION`, `TECHNOLOGY`, `TRAVEL`, `FINANCE`, `LIFESTYLE`, or `OTHER`. Anyone can browse them; signing in is needed to create, join, or manage one.

| Method | Route | Who | Purpose |
|---|---|---|---|
| `GET` | `/api/communities` | Anyone | List communities, newest first. Filters: `?category=CAREER` (not case-sensitive) and `?q=` (matches name or description). |
| `GET` | `/api/communities/{id}` | Anyone | One community |
| `POST` | `/api/communities` | Signed in | Create one: `{"name":"...","description":"...","category":"CAREER"}`. The creator becomes owner and first member. |
| `PUT` | `/api/communities/{id}` | Owner or administrator | Edit name, description, or category |
| `POST` | `/api/communities/{id}/members` | Signed in | Join (joining twice does nothing) |
| `DELETE` | `/api/communities/{id}/members/me` | Member | Leave. Owners cannot leave. |
| `GET` | `/api/communities/{id}/members` | Signed in | List members |
| `DELETE` | `/api/communities/{id}/members/{userId}` | Owner, moderator, or administrator | Remove a member (`204`). The owner cannot be removed (`409`). The removed user gets a notification. |
| `GET` | `/api/communities/{id}/boards` | Anyone | Boards shared with the community. Filters: `category`, `q`, `pollType`. |
| `DELETE` | `/api/communities/{id}` | Owner or administrator | Delete the community (`204`) |

Each community in a response includes `memberCount` and `member`, which is `true` when the signed-in caller has joined. This means one list request is enough to show Join or Leave buttons. For guests, `member` is always `false`.

**Sharing boards with a community**

- Create a board with an optional `"communityId": 12` in the body, or share an existing board with `PUT /api/boards/{id}/community` and `{"communityId": 12}`. Remove it again with `DELETE /api/boards/{id}/community`. Both return the board.
- Only the board's owner can do this, and only for a community they have joined (`403` otherwise).
- Board responses include `communityId` and `communityName` (both `null` when the board is not shared).
- A **public** board shared with a community is visible to everyone and is also listed under the community.
- A **private** board shared with a community is visible to the board owner and the community's members. They can read it, vote on it, comment on it, and see its comparison. Everyone else gets `403`. If someone leaves the community or is removed from it, they lose that access.
- Deleting a community does not delete its boards. They are unshared, and private ones go back to being visible only to their owner.

## Other API areas

- **Profile:** `GET` and `PUT /api/users/me`; update the password with `PUT /api/users/me/password`.
- **Administration** (administrators only):
  - `GET /api/admin/users` lists accounts, including an `enabled` flag. Optional filters: `?role=USER|MODERATOR|ADMIN` and `?q=` (matches name or email).
  - `PATCH /api/admin/users/{id}/status` with `{"enabled":false}` disables an account and `{"enabled":true}` enables it again. A disabled user cannot log in (`403`, "This account has been disabled") and any token issued earlier stops working (`401`). An administrator cannot disable their own account (`409`), and the last active administrator can never be disabled. The change is audited as `USER_DISABLED` or `USER_ENABLED`.
  - `PATCH /api/admin/users/{id}/role` with `{"role":"USER"}`, `{"role":"MODERATOR"}`, or `{"role":"ADMIN"}` changes an account's role. An administrator cannot change their own role (`409`), and the last administrator can never be demoted. The user is notified of the change.
  - `GET /api/admin/audit-logs` returns the 100 most recent audited actions (role changes, account status changes, content removals and report decisions).
- **Moderation** (moderators and administrators; only content on public boards is visible to moderators):
  - `GET /api/moderation/comments` lists the 50 most recent comments on public boards.
  - `DELETE /api/moderation/comments/{id}` removes a comment (and its replies). The author is notified.
  - `DELETE /api/moderation/boards/{id}` removes a public board with its votes and comments. The owner is notified.
  - `GET /api/moderation/reports` lists user reports, newest first, at most 100. Optional filter: `?status=PENDING|RESOLVED|DISMISSED`.
  - `PATCH /api/moderation/reports/{id}` with `{"status":"RESOLVED"}` or `{"status":"DISMISSED"}` (and an optional `"note"`) records the decision. A report can only be reviewed once (`409`). The reporter is notified.
  - Removing a comment or board with the endpoints above, or the owner deleting their own board, automatically closes the open reports about it as `RESOLVED`.
- **Reports** (any signed-in user): `POST /api/reports` with `{"targetType":"COMMENT"|"BOARD","targetId":12,"reason":"SPAM|HARASSMENT|INAPPROPRIATE|MISINFORMATION|OTHER","details":"optional text"}` reports a comment or a board. Only content on public boards can be reported (anything else returns `404`). You cannot report your own content (`400`) and can report each item only once (`409`). Moderators see the report in `GET /api/moderation/reports`.
- **Communities:** see [section 6](#6-communities).
- **Notifications:** `GET /api/notifications` and `PATCH /api/notifications/{id}/read` require authentication.
- **Dashboard:** `GET /api/analytics/dashboard` requires authentication.

## Common errors

Errors are JSON objects with an `error` message. For example:

```json
{
  "error": "Only the board owner can modify this board"
}
```

| Status | Meaning |
|---|---|
| `400 Bad Request` | Invalid field, malformed request, or operation not allowed for the poll |
| `401 Unauthorized` | Missing/invalid authentication or incorrect login credentials |
| `403 Forbidden` | Signed-in user is not allowed to perform this operation |
| `404 Not Found` | Requested board, profile, or other resource does not exist |
| `409 Conflict` | Request conflicts with existing data or a rule, such as a duplicate account, voting twice, or an administrator changing their own role |

Validation errors return an `error` message naming the first invalid field. Make sure required fields are present and that enum values use the exact uppercase spelling shown in the examples.

## Related documentation

- [Project overview and quick start](../README.md)
- [Backend configuration and complete route overview](../backend/README.md)
