const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const projectRoot = path.resolve(__dirname, "..");
const storageKey = "stogies_cigar_tracker_v1";

function createElement(id, initialValue = "") {
    const listeners = new Map();
    const classes = new Set();

    return {
        id,
        value: initialValue,
        textContent: "",
        innerHTML: "",
        className: "",
        disabled: false,
        dataset: {},
        classList: {
            toggle(name, force) {
                if (force) {
                    classes.add(name);
                } else {
                    classes.delete(name);
                }
            }
        },
        addEventListener(type, listener) {
            if (!listeners.has(type)) {
                listeners.set(type, []);
            }
            listeners.get(type).push(listener);
        },
        dispatch(type, details = {}) {
            const event = {
                target: this,
                preventDefault() {},
                ...details
            };
            for (const listener of listeners.get(type) || []) {
                listener(event);
            }
        },
        focus() {},
        closest() {
            return null;
        }
    };
}

function createApp({ quantity = 10, perBox = 10, low = 2, transactions = [] } = {}) {
    const elements = new Map();
    const alerts = [];
    const navButtons = ["dashboard", "sell", "owner", "inventory", "transaction", "history", "reports", "settings"]
        .map(page => {
            const button = createElement(`nav-${page}`);
            button.dataset.page = page;
            return button;
        });
    const pages = ["dashboard", "sell", "owner", "inventory", "transaction", "history", "reports", "settings"]
        .map(id => createElement(id));

    function element(id) {
        if (!elements.has(id)) {
            const initialValues = {
                txProduct: "product-1",
                txQty: "1",
                txType: "sale",
                adjustmentDirection: "add",
                historyType: "all",
                stockFilter: "all",
                sellQuantity: "1",
                ownerQuantity: "1"
            };
            elements.set(id, createElement(id, initialValues[id] || ""));
        }
        return elements.get(id);
    }

    const document = {
        getElementById: element,
        querySelectorAll(selector) {
            if (selector === ".page") {
                return pages;
            }
            if (selector === "#nav button") {
                return navButtons;
            }
            return [];
        }
    };
    const stored = new Map([
        [storageKey, JSON.stringify({
            products: [{
                id: "product-1",
                name: "Test Cigar",
                brand: "Test Brand",
                barcode: "123456789",
                sku: "TEST",
                qty: quantity,
                perBox,
                low
            }],
            transactions
        })]
    ]);
    const localStorage = {
        getItem(key) {
            return stored.has(key) ? stored.get(key) : null;
        },
        setItem(key, value) {
            stored.set(key, String(value));
        }
    };
    element("sellQuantity");
    element("ownerQuantity");
    let id = 0;
    const context = vm.createContext({
        window: {},
        crypto: { randomUUID: () => `test-${++id}` },
        document,
        localStorage,
        alert: message => alerts.push(String(message)),
        structuredClone
    });

    for (const file of ["product.js", "transactions.js", "app.js"]) {
        const source = fs.readFileSync(path.join(projectRoot, file), "utf8");
        vm.runInContext(source, context, { filename: file });
        if (file === "product.js") {
            context.ProductHelpers = context.window.ProductHelpers;
        } else if (file === "transactions.js") {
            context.TransactionHelpers = context.window.TransactionHelpers;
        }
    }

    return {
        elements,
        alerts,
        getDatabase() {
            return JSON.parse(localStorage.getItem(storageKey));
        }
    };
}

function scan(app, barcode) {
    app.elements.get("sellBarcode").value = barcode;
    app.elements.get("sellBarcode").dispatch("keydown", { key: "Enter" });
}

function scanOwnerUse(app, barcode) {
    app.elements.get("ownerBarcode").value = barcode;
    app.elements.get("ownerBarcode").dispatch("keydown", { key: "Enter" });
}

test("AC-S1: known barcode displays product name and available stock", () => {
    // Arrange
    const app = createApp({ quantity: 10 });

    // Act
    scan(app, "123456789");

    // Assert
    assert.equal(app.elements.get("sellProductName").textContent, "Test Cigar");
    assert.equal(app.elements.get("sellAvailableStock").textContent, "10");
    assert.equal(app.elements.get("sellButton").disabled, false);
});

test("AC-S2: selling two from ten stores today's sale and leaves eight", () => {
    // Arrange
    const app = createApp({ quantity: 10 });
    scan(app, "123456789");
    app.elements.get("sellQuantity").value = "2";

    // Act
    app.elements.get("sellButton").dispatch("click");

    // Assert
    const database = app.getDatabase();
    assert.equal(database.products[0].qty, 8);
    assert.equal(database.transactions.length, 1);
    assert.equal(database.transactions[0].type, "sale");
    assert.equal(database.transactions[0].qty, 2);
    assert.match(app.elements.get("todaySales").innerHTML, /Test Cigar/);
    assert.match(app.elements.get("todaySales").innerHTML, /2 cigars/);
});

test("AC-S3: selling more than available stock is refused without changing inventory", () => {
    // Arrange
    const app = createApp({ quantity: 2 });
    scan(app, "123456789");
    app.elements.get("sellQuantity").value = "3";

    // Act
    app.elements.get("sellButton").dispatch("click");

    // Assert
    const database = app.getDatabase();
    assert.equal(database.products[0].qty, 2);
    assert.equal(database.transactions.length, 0);
    assert.equal(app.elements.get("sellMessage").textContent, "Not enough inventory.");
});

test("AC-S4: zero, negative, and invalid sale quantities are rejected", () => {
    // Arrange
    const app = createApp({ quantity: 10 });
    scan(app, "123456789");

    // Act / Assert
    for (const quantity of ["0", "-1", "invalid"]) {
        app.elements.get("sellQuantity").value = quantity;
        app.elements.get("sellButton").dispatch("click");
        assert.equal(
            app.elements.get("sellMessage").textContent,
            "Enter a whole-number quantity greater than zero."
        );
        assert.equal(app.getDatabase().products[0].qty, 10);
        assert.equal(app.getDatabase().transactions.length, 0);
    }
});

test("AC-S5: unknown barcode displays Product not found without changing inventory", () => {
    // Arrange
    const app = createApp({ quantity: 10 });

    // Act
    scan(app, "UNKNOWN");

    // Assert
    const database = app.getDatabase();
    assert.equal(app.elements.get("sellProductName").textContent, "Product not found");
    assert.equal(app.elements.get("sellMessage").textContent, "Product not found");
    assert.equal(app.elements.get("sellButton").disabled, true);
    assert.equal(database.products[0].qty, 10);
    assert.equal(database.transactions.length, 0);
});

test("AC-O1: owner use reduces inventory and is recorded separately from sales", () => {
    // Arrange
    const app = createApp({ quantity: 10 });
    scanOwnerUse(app, "123456789");
    app.elements.get("ownerQuantity").value = "1";

    // Act
    app.elements.get("ownerUseButton").dispatch("click");

    // Assert
    const database = app.getDatabase();
    assert.equal(database.products[0].qty, 9);
    assert.equal(database.transactions.length, 1);
    assert.equal(database.transactions[0].type, "owner");
    assert.equal(app.elements.get("dailySalesTotal").textContent, 0);
    assert.equal(app.elements.get("dailyOwnerTotal").textContent, 1);
});

test("AC-O2: owner use exceeding available inventory is refused", () => {
    // Arrange
    const app = createApp({ quantity: 2 });
    scanOwnerUse(app, "123456789");
    app.elements.get("ownerQuantity").value = "3";

    // Act
    app.elements.get("ownerUseButton").dispatch("click");

    // Assert
    const database = app.getDatabase();
    assert.equal(database.products[0].qty, 2);
    assert.equal(database.transactions.length, 0);
    assert.equal(app.elements.get("ownerUseMessage").textContent, "Not enough inventory.");
});

test("AC-O3: stock view displays two boxes and seven singles for 47 cigars", () => {
    // Arrange
    const app = createApp({ quantity: 47, perBox: 20 });

    // Act
    const stockRows = app.elements.get("productRows").innerHTML;

    // Assert
    assert.match(stockRows, /<td>20<\/td><td>2<\/td><td>7<\/td>/);
    assert.match(app.elements.get("overview").innerHTML, /2 boxes \+ 7 singles/);
});

test("AC-O4: daily summary separates customer sales from owner consumption", () => {
    // Arrange
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const app = createApp({
        transactions: [
            {
                id: "sale-today",
                productId: "product-1",
                productName: "Test Cigar",
                type: "sale",
                qty: 4,
                delta: -4,
                before: 10,
                after: 6,
                at: today.toISOString()
            },
            {
                id: "owner-today",
                productId: "product-1",
                productName: "Test Cigar",
                type: "owner",
                qty: 1,
                delta: -1,
                before: 6,
                after: 5,
                at: today.toISOString()
            },
            {
                id: "sale-yesterday",
                productId: "product-1",
                productName: "Test Cigar",
                type: "sale",
                qty: 20,
                delta: -20,
                before: 30,
                after: 10,
                at: yesterday.toISOString()
            }
        ]
    });

    // Act
    const sales = app.elements.get("dailySalesTotal").textContent;
    const ownerUse = app.elements.get("dailyOwnerTotal").textContent;

    // Assert
    assert.equal(sales, 4);
    assert.equal(ownerUse, 1);
});

test("AC-O5: stock at or below reorder threshold displays LOW STOCK", () => {
    // Arrange
    const atThreshold = createApp({ quantity: 5, low: 5 });
    const aboveThreshold = createApp({ quantity: 6, low: 5 });

    // Act
    const warningAtThreshold = atThreshold.elements.get("productRows").innerHTML;
    const warningBelowThreshold = createApp({ quantity: 4, low: 5 })
        .elements.get("productRows").innerHTML;
    const noWarningAboveThreshold = aboveThreshold.elements.get("productRows").innerHTML;

    // Assert
    assert.match(warningAtThreshold, /LOW STOCK/);
    assert.match(warningBelowThreshold, /LOW STOCK/);
    assert.doesNotMatch(noWarningAboveThreshold, /LOW STOCK/);
});
