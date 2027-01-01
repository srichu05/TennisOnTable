import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';
import test from 'node:test';
import { Request, Response, NextFunction } from 'express';
import { AppRole, OrganizerAccess, OrganizerAccessStatus } from '@prisma/client';
import { createApp } from '../src/app.js';
import {
  MASTER_ORGANIZER_EMAIL,
  isMasterOrganizerEmail,
} from '../src/config/masterOrganizer.js';
import { AuthenticatedRequest } from '../src/middleware/auth.js';
import { getVerifiedPrimaryEmail } from '../src/services/clerkRole.js';
import { resolveOrganizerAccessFromRecord } from '../src/services/organizerAccessService.js';
import type { OrganizerAccessDataClient } from '../src/routes/organizerApprovalRoutes.js';

function createInMemoryApprovalStore(): {
  records: Map<string, OrganizerAccess>;
  dataClient: OrganizerAccessDataClient;
} {
  const records = new Map<string, OrganizerAccess>();
  let seq = 1;

  const dataClient: OrganizerAccessDataClient = {
    async findByUserOrEmail(clerkUserId, email) {
      for (const r of records.values()) {
        if (r.clerkUserId === clerkUserId) return r;
      }
      if (!email) return null;
      const lower = email.trim().toLowerCase();
      for (const r of records.values()) {
        if (r.email === lower) return r;
      }
      return null;
    },
    async findById(id) {
      return records.get(id) ?? null;
    },
    async findByEmail(email) {
      const lower = email.trim().toLowerCase();
      for (const r of records.values()) {
        if (r.email === lower) return r;
      }
      return null;
    },
    async listAll() {
      return Array.from(records.values());
    },
    async submitRequest({ email, clerkUserId, displayName, note, existingId }) {
      const now = new Date();
      if (existingId && records.has(existingId)) {
        const prev = records.get(existingId)!;
        const updated: OrganizerAccess = {
          ...prev,
          email: email.trim().toLowerCase(),
          clerkUserId,
          displayName,
          note,
          status: 'PENDING',
          requestedAt: now,
          reviewedAt: null,
          reviewedByEmail: null,
          updatedAt: now,
        };
        records.set(updated.id, updated);
        return updated;
      }

      const id = `00000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`;
      const created: OrganizerAccess = {
        id,
        email: email.trim().toLowerCase(),
        clerkUserId,
        displayName,
        note,
        status: 'PENDING',
        requestedAt: now,
        reviewedAt: null,
        reviewedByEmail: null,
        updatedAt: now,
      };
      records.set(id, created);
      return created;
    },
    async updateStatus({ id, status, reviewedByEmail }) {
      const prev = records.get(id);
      if (!prev) throw new Error('Record missing');
      const updated: OrganizerAccess = {
        ...prev,
        status,
        reviewedAt: new Date(),
        reviewedByEmail,
        updatedAt: new Date(),
      };
      records.set(id, updated);
      return updated;
    },
    async preapprove({ email, displayName, reviewedByEmail }) {
      const normalized = email.trim().toLowerCase();
      const now = new Date();
      for (const prev of records.values()) {
        if (prev.email === normalized) {
          const updated: OrganizerAccess = {
            ...prev,
            status: 'APPROVED',
            displayName: displayName ?? prev.displayName,
            reviewedAt: now,
            reviewedByEmail,
            updatedAt: now,
          };
          records.set(prev.id, updated);
          return updated;
        }
      }
      const id = `00000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`;
      const created: OrganizerAccess = {
        id,
        email: normalized,
        clerkUserId: null,
        displayName: displayName ?? null,
        note: null,
        status: 'APPROVED',
        requestedAt: now,
        reviewedAt: now,
        reviewedByEmail,
        updatedAt: now,
      };
      records.set(id, created);
      return created;
    },
  };

  return { records, dataClient };
}

test('master organizer email matching is case-insensitive and trimmed', () => {
  assert.equal(MASTER_ORGANIZER_EMAIL, 'rsricharanrao@gmail.com');
  assert.equal(isMasterOrganizerEmail('rsricharanrao@gmail.com'), true);
  assert.equal(isMasterOrganizerEmail('  RSriCharanRao@Gmail.COM  '), true);
  assert.equal(isMasterOrganizerEmail('other@gmail.com'), false);
  assert.equal(isMasterOrganizerEmail(null), false);
});

test('getVerifiedPrimaryEmail requires verified status on primary email', () => {
  assert.equal(
    getVerifiedPrimaryEmail({
      primaryEmailAddressId: 'em_1',
      emailAddresses: [
        {
          id: 'em_1',
          emailAddress: '  RSriCharanRao@Gmail.com ',
          verification: { status: 'verified' },
        },
      ],
    }),
    'rsricharanrao@gmail.com'
  );

  // Unverified primary email must NOT be accepted
  assert.equal(
    getVerifiedPrimaryEmail({
      primaryEmailAddressId: 'em_1',
      emailAddresses: [
        {
          id: 'em_1',
          emailAddress: 'rsricharanrao@gmail.com',
          verification: { status: 'unverified' },
        },
      ],
    }),
    null
  );
});

test('resolveOrganizerAccessFromRecord enforces exact priority order', () => {
  // 1. Master Organizer always wins (even mixed case)
  const master = resolveOrganizerAccessFromRecord({
    verifiedEmail: 'RSriCharanRao@Gmail.COM',
    privateMetadata: {},
    record: {
      id: 'rec-1',
      email: 'rsricharanrao@gmail.com',
      clerkUserId: 'user_master',
      status: 'REVOKED' as OrganizerAccessStatus,
      requestedAt: new Date(),
      reviewedAt: new Date(),
      note: null,
    },
  });
  assert.equal(master.role, 'organizer');
  assert.equal(master.isMasterOrganizer, true);
  assert.equal(master.organizerRequestStatus, 'APPROVED');

  // 2. Pre-approved email links clerkUserId lazily
  const preapproved = resolveOrganizerAccessFromRecord({
    verifiedEmail: 'coord@example.com',
    privateMetadata: {},
    record: {
      id: 'rec-2',
      email: 'coord@example.com',
      clerkUserId: null,
      status: 'APPROVED',
      requestedAt: new Date(),
      reviewedAt: new Date(),
      note: null,
    },
  });
  assert.equal(preapproved.role, 'organizer');
  assert.equal(preapproved.isMasterOrganizer, false);
  assert.equal(preapproved.shouldLinkClerkUserId, true);

  // 3. PENDING / REJECTED / REVOKED users remain participants
  for (const status of ['PENDING', 'REJECTED', 'REVOKED'] as const) {
    const resolved = resolveOrganizerAccessFromRecord({
      verifiedEmail: 'user@example.com',
      privateMetadata: { role: 'organizer' },
      record: {
        id: `rec-${status}`,
        email: 'user@example.com',
        clerkUserId: 'user_1',
        status,
        requestedAt: new Date(),
        reviewedAt: null,
        note: null,
      },
    });
    assert.equal(resolved.role, 'participant');
    assert.equal(resolved.isMasterOrganizer, false);
    assert.equal(resolved.organizerRequestStatus, status);
  }

  // 4. Legacy privateMetadata fallback when no DB record exists
  const legacy = resolveOrganizerAccessFromRecord({
    verifiedEmail: 'legacy@example.com',
    privateMetadata: { role: 'organizer' },
    record: null,
  });
  assert.equal(legacy.role, 'organizer');
  assert.equal(legacy.isMasterOrganizer, false);
  assert.equal(legacy.organizerRequestStatus, 'NONE');

  // 5. Default user with no record or metadata is participant
  const plain = resolveOrganizerAccessFromRecord({
    verifiedEmail: 'player@example.com',
    privateMetadata: {},
    record: null,
  });
  assert.equal(plain.role, 'participant');
  assert.equal(plain.isMasterOrganizer, false);
  assert.equal(plain.organizerRequestStatus, 'NONE');
});

test('organizer approval workflow enforces master-only access and transitions cleanly', async () => {
  const { dataClient } = createInMemoryApprovalStore();
  const syncedRoles: Array<{ clerkUserId: string | null | undefined; role: AppRole }> = [];

  const mockAuth = async (req: Request, _res: Response, next: NextFunction) => {
    const authReq = req as AuthenticatedRequest;
    const identity = String(req.headers['x-test-user'] || 'participant');

    if (identity === 'master') {
      authReq.userId = 'user_master';
      authReq.userRole = 'organizer';
      authReq.user = {
        userId: 'user_master',
        email: 'RSriCharanRao@Gmail.com',
        verifiedEmail: 'rsricharanrao@gmail.com',
        name: 'Sri Charan',
        role: 'organizer',
        isMasterOrganizer: true,
        organizerRequestStatus: 'APPROVED',
      };
    } else if (identity === 'approved-org') {
      authReq.userId = 'user_org2';
      authReq.userRole = 'organizer';
      authReq.user = {
        userId: 'user_org2',
        email: 'org2@example.com',
        verifiedEmail: 'org2@example.com',
        name: 'Org Two',
        role: 'organizer',
        isMasterOrganizer: false,
        organizerRequestStatus: 'APPROVED',
      };
    } else {
      const record = await dataClient.findByUserOrEmail('user_player', 'player@example.com');
      const resolved = resolveOrganizerAccessFromRecord({
        verifiedEmail: 'player@example.com',
        privateMetadata: {},
        record,
      });
      authReq.userId = 'user_player';
      authReq.userRole = resolved.role;
      authReq.user = {
        userId: 'user_player',
        email: 'player@example.com',
        verifiedEmail: 'player@example.com',
        name: 'Rahul',
        role: resolved.role,
        isMasterOrganizer: resolved.isMasterOrganizer,
        organizerRequestStatus: resolved.organizerRequestStatus,
      };
    }
    next();
  };

  const app = createApp({
    organizerApprovalDeps: {
      dataClient,
      authMiddlewares: [mockAuth],
      syncClerkRole: async (clerkUserId, role) => {
        syncedRoles.push({ clerkUserId, role });
      },
    },
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));

  try {
    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    // 1. Regular participant starts with NONE and gets 403 on admin approvals list
    const meInitial = await fetch(`${baseUrl}/api/organizer-approvals/me`, {
      headers: { 'x-test-user': 'participant' },
    });
    assert.equal(meInitial.status, 200);
    assert.equal((await meInitial.json()).organizerRequestStatus, 'NONE');

    const forbiddenParticipant = await fetch(`${baseUrl}/api/organizer-approvals`, {
      headers: { 'x-test-user': 'participant' },
    });
    assert.equal(forbiddenParticipant.status, 403);

    // 2. Non-master approved organizer ALSO gets 403 on admin approvals list
    const forbiddenOrg = await fetch(`${baseUrl}/api/organizer-approvals`, {
      headers: { 'x-test-user': 'approved-org' },
    });
    assert.equal(forbiddenOrg.status, 403);

    // 3. Participant submits PENDING request
    const reqRes = await fetch(`${baseUrl}/api/organizer-approvals/request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-test-user': 'participant',
      },
      body: JSON.stringify({ note: 'Block B coordinator' }),
    });
    assert.equal(reqRes.status, 201);
    const createdRequest = await reqRes.json();
    assert.equal(createdRequest.status, 'PENDING');
    assert.equal(createdRequest.note, 'Block B coordinator');

    // Duplicate PENDING request rejected with 400
    const dupRes = await fetch(`${baseUrl}/api/organizer-approvals/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'participant' },
      body: JSON.stringify({ note: 'Again' }),
    });
    assert.equal(dupRes.status, 400);

    // While PENDING, user is still a participant and blocked from admin endpoints
    const mePending = await fetch(`${baseUrl}/api/organizer-approvals/me`, {
      headers: { 'x-test-user': 'participant' },
    });
    const mePendingBody = await mePending.json();
    assert.equal(mePendingBody.role, 'participant');
    assert.equal(mePendingBody.organizerRequestStatus, 'PENDING');

    const pendingAdminAttempt = await fetch(`${baseUrl}/api/organizer-approvals`, {
      headers: { 'x-test-user': 'participant' },
    });
    assert.equal(pendingAdminAttempt.status, 403);

    // 4. Master Organizer lists pending requests
    const listRes = await fetch(`${baseUrl}/api/organizer-approvals`, {
      headers: { 'x-test-user': 'master' },
    });
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.pendingCount, 1);
    assert.equal(listBody.masterOrganizerEmail, 'rsricharanrao@gmail.com');

    // 5. Master Organizer rejects -> user can re-request -> Master approves
    const rejectRes = await fetch(
      `${baseUrl}/api/organizer-approvals/${createdRequest.id}/reject`,
      { method: 'POST', headers: { 'x-test-user': 'master' } }
    );
    assert.equal(rejectRes.status, 200);
    assert.equal((await rejectRes.json()).status, 'REJECTED');

    const resubmitRes = await fetch(`${baseUrl}/api/organizer-approvals/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'participant' },
      body: JSON.stringify({ note: 'Helping with finals' }),
    });
    assert.equal(resubmitRes.status, 201);
    assert.equal((await resubmitRes.json()).status, 'PENDING');

    const approveRes = await fetch(
      `${baseUrl}/api/organizer-approvals/${createdRequest.id}/approve`,
      { method: 'POST', headers: { 'x-test-user': 'master' } }
    );
    assert.equal(approveRes.status, 200);
    assert.equal((await approveRes.json()).status, 'APPROVED');

    // Verify user now resolves as organizer (non-master)
    const meApproved = await fetch(`${baseUrl}/api/organizer-approvals/me`, {
      headers: { 'x-test-user': 'participant' },
    });
    const meApprovedBody = await meApproved.json();
    assert.equal(meApprovedBody.role, 'organizer');
    assert.equal(meApprovedBody.isMasterOrganizer, false);

    // 6. Master Organizer revokes approved organizer
    const revokeRes = await fetch(
      `${baseUrl}/api/organizer-approvals/${createdRequest.id}/revoke`,
      { method: 'POST', headers: { 'x-test-user': 'master' } }
    );
    assert.equal(revokeRes.status, 200);
    assert.equal((await revokeRes.json()).status, 'REVOKED');

    const meRevoked = await fetch(`${baseUrl}/api/organizer-approvals/me`, {
      headers: { 'x-test-user': 'participant' },
    });
    assert.equal((await meRevoked.json()).role, 'participant');

    // 7. Master Organizer pre-approves a new email, and cannot pre-approve self
    const selfPreapprove = await fetch(`${baseUrl}/api/organizer-approvals/preapprove`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'master' },
      body: JSON.stringify({ email: 'RSriCharanRao@Gmail.com' }),
    });
    assert.equal(selfPreapprove.status, 400);

    const preapproveRes = await fetch(`${baseUrl}/api/organizer-approvals/preapprove`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'master' },
      body: JSON.stringify({ email: 'Future.Coord@Example.COM', displayName: 'Priya' }),
    });
    assert.equal(preapproveRes.status, 201);
    const preapproveBody = await preapproveRes.json();
    assert.equal(preapproveBody.email, 'future.coord@example.com');
    assert.equal(preapproveBody.status, 'APPROVED');
    assert.equal(preapproveBody.clerkUserId, null);

    // 8. Master Organizer cannot revoke themselves even if a DB row exists
    const masterRow = await dataClient.submitRequest({
      email: 'rsricharanrao@gmail.com',
      clerkUserId: 'user_master',
      displayName: 'Sri Charan',
      note: null,
    });
    await dataClient.updateStatus({
      id: masterRow.id,
      status: 'APPROVED',
      reviewedByEmail: 'rsricharanrao@gmail.com',
    });
    const revokeMasterRes = await fetch(
      `${baseUrl}/api/organizer-approvals/${masterRow.id}/revoke`,
      { method: 'POST', headers: { 'x-test-user': 'master' } }
    );
    assert.equal(revokeMasterRes.status, 400);

    // Best-effort Clerk metadata sync was called on approve & revoke
    assert.deepEqual(syncedRoles.slice(0, 2), [
      { clerkUserId: 'user_player', role: 'organizer' },
      { clerkUserId: 'user_player', role: 'participant' },
    ]);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
});
