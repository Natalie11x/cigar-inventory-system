
import { db } from './offline-db.js';

// Check whether the device currently has internet access.
export function isOnline() {
    return navigator.onLine;
}

// Add a change to the local synchronization queue.
export async function enqueueSyncJob(type, payload) {
    const job = {
        clientId: crypto.randomUUID(),
        type,
        payload,
        status: 'pending',
        attempts: 0,
        createdAt: new Date().toISOString(),
        lastError: null
    };

    await db.syncQueue.add(job);

    console.log('Change added to sync queue:', job.clientId);

    return job.clientId;
}

// Get all changes waiting to synchronize.
export async function getPendingSyncJobs() {
    return db.syncQueue
        .where('status')
        .equals('pending')
        .toArray();
}

// Count changes waiting to synchronize.
export async function getPendingSyncCount() {
    return db.syncQueue
        .where('status')
        .equals('pending')
        .count();
}

// Mark a change as successfully synchronized.
export async function markSyncComplete(jobId) {
    await db.syncQueue.update(jobId, {
        status: 'synced',
        syncedAt: new Date().toISOString(),
        lastError: null
    });
}

// Record a failed synchronization attempt.
export async function markSyncFailed(jobId, error) {
    const job = await db.syncQueue.get(jobId);

    if (!job) return;

    await db.syncQueue.update(jobId, {
        status: 'pending',
        attempts: job.attempts + 1,
        lastError: String(error),
        lastAttemptAt: new Date().toISOString()
    });
}

// Show the current synchronization status.
export async function getSyncStatus() {
    const pending = await getPendingSyncCount();

    return {
        online: isOnline(),
        pending,
        message: !isOnline()
            ? 'Offline - changes saved on this device'
            : pending > 0
                ? `${pending} changes waiting to sync`
                : 'All changes synchronized'
    };
}
