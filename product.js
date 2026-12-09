(function (global) {
    "use strict";

    function findByBarcode(products, barcode) {
        const value = String(barcode ?? "").trim().toLowerCase();
        return products.find(
            product => product.active !== false &&
                String(product.barcode ?? "").trim().toLowerCase() === value
        );
    }

    function boxBreakdown(quantity, boxSize) {
        const count = Number(quantity);
        const size = Number(boxSize);

        if (!Number.isInteger(count) || count < 0 ||
            !Number.isInteger(size) || size <= 0) {
            throw new Error("Quantity must be non-negative and box size must be positive.");
        }

        return {
            boxes: Math.floor(count / size),
            singles: count % size
        };
    }

    function hasDuplicateIdentifier(products, candidate, currentId = "") {
        const barcode = String(candidate.barcode ?? "").trim().toLowerCase();
        const sku = String(candidate.sku ?? "").trim().toLowerCase();

        return products.some(existing => {
            if (existing.id === currentId) {
                return false;
            }

            const existingBarcode = String(existing.barcode ?? "").trim().toLowerCase();
            const existingSku = String(existing.sku ?? "").trim().toLowerCase();
            return (barcode && existingBarcode === barcode) ||
                (sku && existingSku === sku);
        });
    }

    function createProduct(fields) {
        const product = {
            id: fields.id || crypto.randomUUID(),
            name: String(fields.name ?? "").trim(),
            brand: String(fields.brand ?? "").trim(),
            barcode: String(fields.barcode ?? "").trim(),
            sku: String(fields.sku ?? "").trim(),
            qty: Number(fields.qty),
            perBox: Number(fields.perBox),
            low: Number(fields.low ?? 5),
            active: fields.active !== false
        };

        validateProduct(product);
        return product;
    }

    function validateProduct(product) {
        if (!product.name) {
            throw new Error("Product name is required.");
        }

        if (!Number.isInteger(Number(product.qty)) || Number(product.qty) < 0) {
            throw new Error("Inventory quantity must be a non-negative whole number.");
        }

        if (!Number.isInteger(Number(product.perBox)) || Number(product.perBox) <= 0) {
            throw new Error("Cigars per box must be a positive whole number.");
        }

        if (!Number.isInteger(Number(product.low)) || Number(product.low) < 0) {
            throw new Error("Low-stock threshold must be a non-negative whole number.");
        }

        return true;
    }

    global.ProductHelpers = Object.freeze({
        findByBarcode,
        boxBreakdown,
        createProduct,
        validateProduct,
        hasDuplicateIdentifier
    });
})(window);
