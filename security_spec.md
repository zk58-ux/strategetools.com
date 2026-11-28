# Security Specification — Stratège

## Access Matrix

| Collection Path | Unauthenticated Read | Authenticated Read | Create | Update | Delete |
|---|---|---|---|---|---|
| `/users/{userId}` | Deny | `uid == userId` | `uid == userId` + `email_verified` + `uid` matches + valid schema + `createdAt == request.time` | `uid == userId` + `email_verified` + `uid`/`createdAt` immutable + valid schema | `uid == userId` |
| `/users/{userId}/aiMessages/{messageId}` | Deny | `uid == userId` | `uid == userId` + `email_verified` + `data.uid == userId` + valid schema | `uid == userId` + `email_verified` + `uid`/`createdAt` immutable | `uid == userId` |
| `/users/{userId}/newsHistory/{entryId}` | Deny | `uid == userId` | `uid == userId` + `email_verified` + `data.uid == userId` + valid schema | `uid == userId` + `email_verified` + `uid`/`createdAt` immutable | `uid == userId` |
| `/users/{userId}/draftMethods/{methodId}` | Deny | `uid == userId` | `uid == userId` + `email_verified` + `data.authorUid == userId` + `isPublic == false` + valid schema | `uid == userId` + `email_verified` + `authorUid`/`createdAt` immutable | `uid == userId` |
| `/users/{userId}/personalAdvice/{adviceId}` | Deny | `uid == userId` | `uid == userId` + `email_verified` + `data.authorUid == userId` + `isPublic == false` + valid schema | `uid == userId` + `email_verified` + `authorUid`/`createdAt` immutable | `uid == userId` |
| `/users/{userId}/customPatterns/{patternId}` | Deny | `uid == userId` | `uid == userId` + `email_verified` + `data.uid == userId` + valid schema | `uid == userId` + `email_verified` + `uid`/`createdAt` immutable | `uid == userId` |
| `/users/{userId}/algorithms/{algoId}` | Deny | `uid == userId` | `uid == userId` + `email_verified` + `data.authorUid == userId` + `isPublic == false` + valid schema | `uid == userId` + `email_verified` + `authorUid`/`createdAt` immutable | `uid == userId` |
| `/communityMethods/{methodId}` | `resource.data.isPublic == true` | `resource.data.isPublic == true` | `email_verified` + `data.authorUid == auth.uid` + `isPublic == true` + valid schema | `email_verified` + `resource.data.authorUid == auth.uid` + `authorUid`/`createdAt` immutable | `email_verified` + `resource.data.authorUid == auth.uid` |
| `/communityMethods/{methodId}/likes/{userId}` | `resource.data.isPublic == true` | `resource.data.isPublic == true` | `uid == userId` + `email_verified` + `data.uid == userId` + `isPublic == true` | Deny | `uid == userId` + `email_verified` |
| `/communityAdvice/{adviceId}` | `resource.data.isPublic == true` | `resource.data.isPublic == true` | `email_verified` + `data.authorUid == auth.uid` + `isPublic == true` + valid schema | `email_verified` + `resource.data.authorUid == auth.uid` + `authorUid`/`createdAt` immutable | `email_verified` + `resource.data.authorUid == auth.uid` |
| `/communityAdvice/{adviceId}/likes/{userId}` | `resource.data.isPublic == true` | `resource.data.isPublic == true` | `uid == userId` + `email_verified` + `data.uid == userId` + `isPublic == true` | Deny | `uid == userId` + `email_verified` |
| `/communityAlgorithms/{algoId}` | `resource.data.isPublic == true` | `resource.data.isPublic == true` | `email_verified` + `data.authorUid == auth.uid` + `isPublic == true` + valid schema | `email_verified` + `resource.data.authorUid == auth.uid` + `authorUid`/`createdAt` immutable | `email_verified` + `resource.data.authorUid == auth.uid` |

## Hardening Guarantees
1. Default-deny catch-all rule (`allow read, write: if false;`) prevents accidental exposure of unlisted paths.
2. User PII (`email`, private preferences, AI conversations, private notes) is strictly isolated inside `/users/{userId}` (`isOwner(userId)`).
3. Community documents store `authorUid` + public pseudonym `author`, never `email` or account credentials.
4. All creates/updates validate every field name (`hasOnly` / `hasAll`), data types, enum values, string lengths, list sizes, and immutable ownership/timestamps (`request.time`).
