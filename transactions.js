(function (global) {
    "use strict";

    const supportedTypes = new Set([
        "sale",
        "owner",
        "adjustment",
        "damage",
        "restock",
        "return",
        "move"
    ]);
    const reasonRequiredTypes = new Set(["damage", "move"]);
    const damageKinds = new Set(["damaged", "lost", "stolen"]);

    function validateQuantity(quantity) {
        return Number.isInteger(Number(quantity)) && Number(quantity) > 0;
    }

    function recordTransaction({
        products,
        transactions,
        productId,
        type,
        quantity,
        delta,
        user,
        employeeId,
        notes,
        damageKind
    }) {
        const product = products.find(item => item.id === productId);

        if (!product) {
            throw new Error("Product not found.");
        }
        if (product.active === false) {
            throw new Error("This product is inactive.");
        }

        if (!supportedTypes.has(type)) {
            throw new Error("Unsupported transaction type.");
        }

        if (!validateQuantity(quantity)) {
            throw new Error("Quantity must be a positive whole number.");
        }

        const transactionUser = String(user ?? "").trim();
        if (!transactionUser) {
            throw new Error("Employee or user name is required.");
        }

        const transactionNotes = String(notes ?? "");
        if (reasonRequiredTypes.has(type) && !transactionNotes.trim()) {
            throw new Error("A reason is required for this inventory change.");
        }

        if (type === "damage" && !damageKinds.has(damageKind)) {
            throw new Error("Select whether the inventory was damaged, lost, or stolen.");
        }

        const amount = Number(quantity);
        let change = delta;

        if (change === undefined) {
            change = ["restock", "return"].includes(type) ? amount : -amount;
        }

        if (!Number.isInteger(Number(change)) || Number(change) === 0) {
            throw new Error("Inventory change must be a non-zero whole number.");
        }

        change = Number(change);
        const before = Number(product.qty);
        const after = before + change;

        if (after < 0) {
            throw new Error("Not enough inventory.");
        }

        const transaction = {
            id: crypto.randomUUID(),
            productId: product.id,
            productName: product.name,
            type,
            qty: amount,
            delta: change,
            before,
            after,
            user: transactionUser,
            employeeId: typeof employeeId === "string" ? employeeId : undefined,
            notes: transactionNotes,
            damageKind: type === "damage" ? damageKind : undefined,
            at: new Date().toISOString()
        };

        product.qty = after;
        transactions.unshift(transaction);
        return transaction;
    }

    function applyTransaction(options) {
        return recordTransaction(options);
    }

    function getTodaysTransactions(transactions) {
        const today = new Date().toDateString();
        return transactions.filter(
            transaction => new Date(transaction.at).toDateString() === today
        );
    }

    global.TransactionHelpers = Object.freeze({
        validateQuantity,
        applyTransaction,
        recordTransaction,
        getTodaysTransactions
    });
})(window);
