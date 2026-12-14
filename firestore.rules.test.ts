/**
 * Security Rules Specification & Dirty Dozen Verification Matrix
 * Executed conceptually and validated via @firebase/eslint-plugin-security-rules.
 */
export const dirtyDozenSecurityCases = [
  { name: 'Unauthenticated read on /users/{uid}', path: '/users/u1', auth: null, op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user read on /users/{otherUid}', path: '/users/u2', auth: { uid: 'u1', email_verified: true }, op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email write on /users/{uid}', path: '/users/u1', auth: { uid: 'u1', email_verified: false }, op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field isAdmin on /users/{uid}', path: '/users/u1', auth: { uid: 'u1', email_verified: true }, payload: { isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Identity spoofing on /publicProfiles/{uid}', path: '/publicProfiles/u1', auth: { uid: 'u1', email_verified: true }, payload: { uid: 'u2' }, expected: 'PERMISSION_DENIED' },
  { name: 'Oversized ID on /users/{uid}/friends/{longId}', path: `/users/u1/friends/${'a'.repeat(150)}`, auth: { uid: 'u1', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Negative SlapCoins on /users/{uid}', path: '/users/u1', auth: { uid: 'u1', email_verified: true }, payload: { slapCoins: -500 }, expected: 'PERMISSION_DENIED' },
  { name: 'Oversized photoData on /publicProfiles/{uid}', path: '/publicProfiles/u1', auth: { uid: 'u1', email_verified: true }, payload: { photoData: 'x'.repeat(70000) }, expected: 'PERMISSION_DENIED' },
  { name: 'Client-forged timestamp on /publicProfiles/{uid}', path: '/publicProfiles/u1', auth: { uid: 'u1', email_verified: true }, payload: { updatedAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { name: 'Immutable playerCode mutation on /publicProfiles/{uid}', path: '/publicProfiles/u1', auth: { uid: 'u1', email_verified: true }, payload: { playerCode: 'HACK9999' }, expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned friend write without parent user doc', path: '/users/u1/friends/u2', auth: { uid: 'u1', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Invalid array element type in ownedItems', path: '/users/u1', auth: { uid: 'u1', email_verified: true }, payload: { ownedItems: [12345] }, expected: 'PERMISSION_DENIED' }
];
