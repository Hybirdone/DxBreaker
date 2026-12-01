# Firestore Security Specification

## 1. Data Invariants
1. A `UserSave` document at `/userSaves/{userId}` can only be read, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. `UserSave` documents never contain PII (`email`, `phone`, `address`) and strictly enforce bounded primitive types, enum allowlists for `equippedSkin`, bounded arrays (`unlockedSkins.size() <= 10`, `unlockedAchievements.size() <= 20`), validated `settings` map keys, immutable `userId` and `createdAt`, and server-enforced `request.time` timestamps.
3. A `LeaderboardEntry` document at `/leaderboard/{userId}` can only be created, updated, or deleted by `request.auth.uid == userId` with verified email, `isPublic == true`, integer `score >= 0 && score <= 10000000`, `levelReached >= 1 && levelReached <= 100`, and valid `difficulty`. Public `list` queries explicitly require `resource.data.isPublic == true`.

## 2. Adversarial "Dirty Dozen" Payloads (Must All Be Rejected)
1. **Identity Spoofing on Create**: User A attempts to write `/userSaves/userB` with `userId: "userA"` -> Rejected by `isOwner(userId)`.
2. **Body UID Mismatch**: User A writes `/userSaves/userA` with `userId: "userB"` -> Rejected by `data.userId == request.auth.uid`.
3. **Ghost Shadow Field**: User A includes `"isAdmin": true` in `/userSaves/userA` -> Rejected by `keys().hasOnly(...)`.
4. **Timestamp Forgery**: Client sends a past `createdAt` or `updatedAt` instead of `serverTimestamp()` -> Rejected by `data.createdAt == request.time && data.updatedAt == request.time`.
5. **Immutable Field Tampering**: On update, client tries to alter `createdAt` or `userId` -> Rejected by `incoming().createdAt == existing().createdAt` and `affectedKeys().hasOnly(...)`.
6. **Unbounded Array Injection**: Client sends 50 strings in `unlockedAchievements` -> Rejected by `data.unlockedAchievements.size() <= 20`.
7. **ID Poisoning**: Client writes to `/userSaves/${'a'.repeat(500)}` -> Rejected by `isValidId(userId)`.
8. **Invalid Enum Injection**: Client sets `equippedSkin: "hacked_skin"` -> Rejected by `in ['classic', 'plasma', 'inferno', 'emerald']`.
9. **Negative / Overflow Score**: Client sends `score: -999` or `score: 999999999` to `/leaderboard/userA` -> Rejected by `score >= 0 && score <= 10000000`.
10. **Unverified Email Write**: Auth token has `email_verified: false` -> Rejected by `isVerifiedUser()`.
11. **Private Leaderboard Scraping**: Attempt to `list` a leaderboard document with `isPublic: false` -> Rejected by `resource.data.isPublic == true`.
12. **Blanket UserSave Listing**: Attempt to `list` `/userSaves` -> Rejected because `allow list: if false;`.
