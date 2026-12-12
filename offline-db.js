
import Dexie from 'dexie';

// Local database for the Cigar Inventory Tracker.
// This database works without an internet connection.

export const db = new Dexie('StogiesInventoryDB');

db.version(1).stores({
    // Cigar products
    products: 'id, barcode, name, brand, active, updatedAt',

    // Customer sales, owner consumption and adjustments
    transactions: 'id, &clientTransactionId, employeeId, type, occurredAt, syncStatus',

    // Individual products belonging to transactions
    transactionItems: 'id, transactionId, productId',

    // Every change to inventory
    inventoryMovements: 'id, &clientMovementId, productId, transactionId, occurredAt, syncStatus',

    // Changes waiting to be uploaded to Supabase
    syncQueue: '++id, &clientId, type, status, createdAt',

    // Local application settings and sync information
    metadata: 'key'
});

// Check that the local database can be opened.
export async function initializeOfflineDatabase() {
    try {
        await db.open();

        console.log('Offline database initialized successfully!');

        return true;
    } catch (error) {
        console.error('Offline database initialization failed:', error);

        return false;
    }
}
