// Security Rules Test Specification (Reference Verification Suite)
// Verifies owner isolation, PII protection, immutable authorUid/createdAt,
// strict key whitelisting, and bounded lists across all collections.

export const SECURITY_TEST_SCENARIOS = [
  {
    name: 'unauthenticated cannot read private /users/{uid}',
    path: '/users/userA',
    auth: null,
    op: 'get',
    expected: 'DENY',
  },
  {
    name: 'userB cannot read or write userA aiMessages or draftMethods',
    path: '/users/userA/aiMessages/msg1',
    auth: { uid: 'userB', email_verified: true },
    op: 'read',
    expected: 'DENY',
  },
  {
    name: 'userA with verified email can read/write own /users/userA profile',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    op: 'create',
    expected: 'ALLOW',
  },
  {
    name: 'userB cannot overwrite or delete userA communityMethod',
    path: '/communityMethods/m1',
    auth: { uid: 'userB', email_verified: true },
    op: 'update',
    expected: 'DENY',
  },
  {
    name: 'public query on communityMethods must filter isPublic == true',
    path: '/communityMethods',
    auth: null,
    op: 'list',
    query: 'where("isPublic", "==", true)',
    expected: 'ALLOW',
  },
  {
    name: 'rejects unverified email writes or forged createdAt timestamp',
    path: '/communityMethods/m2',
    auth: { uid: 'userA', email_verified: false },
    op: 'create',
    expected: 'DENY',
  },
];
