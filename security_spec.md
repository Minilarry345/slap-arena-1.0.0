# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **PII Isolation**: Email addresses live exclusively in `/users/{uid}` and are readable/writable only when `request.auth.uid == uid` and `email_verified == true`. `/publicProfiles/{uid}` never stores emails or PII.
2. **Identity Integrity**: Every document write validates that `uid` or `ownerUid` equals `request.auth.uid`.
3. **Immutability**: `uid`, `ownerUid`, `playerCode`, `email`, and `createdAt` cannot be modified after creation.
4. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` via `serverTimestamp()`.
5. **Wallet & Array Bounds**: `slapCoins` is bounded `>= 0 && <= 10000000`; `ownedItems` is bounded `1..100` with string element verification; `photoData` is bounded `<= 65000` characters.
6. **Master Gate**: Subcollections `/users/{uid}/friends`, `/users/{uid}/purchases`, and `/users/{uid}/matchLogs` verify parent `/users/{uid}` exists and belongs to `request.auth.uid`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/{uid}`.
2. Cross-user read on `/users/{otherUid}` (PII & wallet leak).
3. Unverified email write on `/users/{uid}` (`email_verified: false`).
4. Shadow field injection (`isAdmin: true`) on `/users/{uid}` create/update.
5. Identity spoofing (`uid: "other_user"`) on `/publicProfiles/{uid}`.
6. Oversized document ID (`1500` chars) on `/users/{uid}/friends/{longId}`.
7. Negative SlapCoins (`slapCoins: -500`) on `/users/{uid}`.
8. Oversized avatar payload (`photoData` > 65,000 chars) on `/publicProfiles/{uid}`.
9. Client-forged timestamp (`updatedAt: "2020-01-01T00:00:00Z"`) instead of `request.time`.
10. Immutable field mutation (`playerCode` changed) on `/publicProfiles/{uid}` update.
11. Orphaned friend write when parent `/users/{uid}` does not exist.
12. Unbounded or invalid type array (`ownedItems: [12345]`) on `/users/{uid}`.
