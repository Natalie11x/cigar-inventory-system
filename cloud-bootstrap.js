import { supabase } from './supabase.js';
import { db, initializeOfflineDatabase } from './offline-db.js';
import {
    enqueueSyncJob,
    getPendingSyncJobs,
    getSyncStatus
} from './sync-manager.js';
async function testCloudConnection() {
    console.log('Checking Supabase connection...');

    try {
        const { error } = await supabase
            .from('products')
            .select('id')
            .limit(1);

        if (error) {
            console.error('Supabase connection error:', error.message);
            return;
        }

        console.log('Supabase cloud database connected successfully!');
    } catch (error) {
        console.error('Cloud connection failed:', error);
    }
}

initializeOfflineDatabase();

async function testOfflineStorage() {
    const testProduct = {
        id: 'offline-test-001',
        name: 'Offline Test Cigar',
        barcode: '999999999999',
        brand: 'Test Brand',
        active: true,
        updatedAt: new Date().toISOString()
    };

    try {
        await db.products.put(testProduct);

        const savedProduct = await db.products.get(
            'offline-test-001'
        );

        console.log('Offline product saved:', savedProduct);

        await db.products.delete('offline-test-001');

        console.log('Offline storage test passed!');
    } catch (error) {
        console.error('Offline storage test failed:', error);
    }
}

async function startCloudServices() {
    const initialized = await initializeOfflineDatabase();

    if (initialized) {
    await testOfflineStorage();
    await testSyncQueue();
}

    testCloudConnection();
}

async function testSyncQueue() {
    try {
        // Add a temporary test transaction.
        const jobId = await enqueueSyncJob('test', {
            description: 'Offline synchronization test'
        });

        // Retrieve pending changes.
        const jobs = await getPendingSyncJobs();

        console.log('Pending sync jobs:', jobs);

        // Check the current synchronization status.
        const status = await getSyncStatus();

        console.log('Synchronization status:', status);

        // Remove the temporary test entry.
// Remove only temporary test entries.
await db.syncQueue
    .where('type')
    .equals('test')
    .delete();

console.log(
    'Remaining pending jobs:',
    await getPendingSyncJobs()
);
        console.log('Sync queue test passed!');
    } catch (error) {
        console.error('Sync queue test failed:', error);
    }
}

startCloudServices();