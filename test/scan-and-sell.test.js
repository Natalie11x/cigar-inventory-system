const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { pbkdf2Sync, webcrypto } = require("node:crypto");
const { TextEncoder } = require("node:util");

const projectRoot = path.resolve(__dirname, "..");
const storageKey = "stogies_cigar_tracker_v1";
const testHashIterations = 600000;
const testPinCredentials = new Map();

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
            },
            contains(name) {
                return classes.has(name);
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
            return Promise.all((listeners.get(type) || []).map(listener => listener(event)));
        },
        focus() {},
        querySelectorAll() {
            return [];
        },
        reset() {
            this.value = "";
        },
        showModal() {},
        close() {},
        closest() {
            return null;
        }
    };
}

async function createApp({
    quantity = 10,
    perBox = 10,
    low = 2,
    transactions = [],
    products,
    omitTransactions = false,
    employees,
    autoLogin = true,
    loginPin = "1234"
} = {}) {
    const elements = new Map();
    const alerts = [];
    const blobContents = new Map();
    const downloads = [];
    const documentListeners = new Map();
    const timers = new Map();
    let blobId = 0;

    function element(id) {
        if (!elements.has(id)) {
            const initialValues = {
                txProduct: "product-1",
                txQty: "1",
                txType: "sale",
                adjustmentDirection: "add",
                historyType: "all",
                stockFilter: "all",
                reportTrendGrouping: "daily",
                sellQuantity: "1",
                ownerQuantity: "1",
                authPin: "1234"
            };
            elements.set(id, createElement(id, initialValues[id] || ""));
        }
        return elements.get(id);
    }

    const navButtons = ["dashboard", "sell", "owner", "inventory", "transaction", "history", "reports", "employees", "settings"]
        .map(page => {
            const button = createElement(`nav-${page}`);
            button.dataset.page = page;
            return button;
        });
    const pages = ["dashboard", "sell", "owner", "inventory", "transaction", "history", "reports", "employees", "settings"]
        .map(element);
    [
        "firstAdminName", "setupPin", "setupPinConfirm", "employeeName",
        "employeePin", "employeePinConfirm", "employeeFormStatus",
        "employeePermissions", "employeePinFields", "employeePermissionFields",
        "txNotes", "damageKind"
    ].forEach(element);

    const document = {
        getElementById: element,
        createElement(tagName) {
            const link = createElement(tagName);
            link.click = () => downloads.push({
                filename: link.download,
                content: blobContents.get(link.href)
            });
            return link;
        },
        querySelectorAll(selector) {
            if (selector === ".page") {
                return pages;
            }
            if (selector === "#nav button") {
                return navButtons;
            }
            return [];
        },
        addEventListener(type, listener) {
            const listeners = documentListeners.get(type) || [];
            listeners.push(listener);
            documentListeners.set(type, listeners);
        }
    };
    const initialData = {
        products: products || [{
                id: "product-1",
                name: "Test Cigar",
                brand: "Test Brand",
                barcode: "123456789",
                sku: "TEST",
                qty: quantity,
                perBox,
                low
            }]
    };
    if (!omitTransactions) {
        initialData.transactions = transactions;
    }
    initialData.employees = employees || [testEmployee("main-admin", "Test Admin", "1234", {
        isMainAdmin: true,
        allPermissions: true
    })];
    const stored = new Map([[storageKey, JSON.stringify(initialData)]]);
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
        crypto: webcrypto,
        TextEncoder,
        document,
        localStorage,
        alert: message => alerts.push(String(message)),
        confirm: () => true,
        structuredClone,
        Blob: class {
            constructor(parts, options = {}) {
                this.content = parts.join("");
                this.type = options.type;
            }
        },
        URL: {
            createObjectURL(blob) {
                const url = `blob:test-${++blobId}`;
                blobContents.set(url, blob.content);
                return url;
            },
            revokeObjectURL() {}
        },
        setTimeout(callback, delay) {
            const timerId = timers.size + 1;
            timers.set(timerId, { callback, delay });
            return timerId;
        },
        clearTimeout(timerId) {
            timers.delete(timerId);
        }
    });
    context.window.crypto = webcrypto;

    for (const file of ["product.js", "transactions.js", "employee-auth.js", "app.js"]) {
        const source = fs.readFileSync(path.join(projectRoot, file), "utf8");
        vm.runInContext(source, context, { filename: file });
        if (file === "product.js") {
            context.ProductHelpers = context.window.ProductHelpers;
        } else if (file === "transactions.js") {
            context.TransactionHelpers = context.window.TransactionHelpers;
        } else if (file === "employee-auth.js") {
            context.EmployeeAuth = context.window.EmployeeAuth;
        }
    }

    if (autoLogin) {
        element("authPin").value = loginPin;
        await element("loginButton").dispatch("click");
    }

    return {
        elements,
        alerts,
        downloads,
        navButtons,
        transactionHelpers: context.TransactionHelpers,
        employeeAuth: context.EmployeeAuth,
        timers,
        documentListeners,
        async login(pin) {
            element("authPin").value = pin;
            await element("loginButton").dispatch("click");
        },
        logout() {
            return element("logoutButton").dispatch("click");
        },
        expireSession() {
            const timeout = [...timers.values()].find(timer => timer.delay === 60000);
            assert.ok(timeout, "an inactivity timeout should be scheduled");
            timeout.callback();
        },
        getDatabase() {
            return JSON.parse(localStorage.getItem(storageKey));
        }
    };
}

const permissionIds = [
    "makeSales", "lookupProducts", "viewInventory", "recordOwnerUse",
    "addInventory", "removeInventory", "recordDamage", "inventoryCorrections",
    "transferInventory", "addProducts", "editProducts", "deactivateProducts",
    "viewReports", "exportCsv", "viewHistory", "manageEmployees",
    "changeEmployeePins", "changeEmployeePermissions", "accessSettings"
];

function testEmployee(id, name, pin, {
    active = true,
    isMainAdmin = false,
    allPermissions = false,
    permissions = []
} = {}) {
    const salt = Buffer.alloc(16, id.length);
    const cacheKey = `${id}:${pin}`;
    if (!testPinCredentials.has(cacheKey)) {
        testPinCredentials.set(
            cacheKey,
            pbkdf2Sync(pin, salt, testHashIterations, 32, "sha256").toString("hex")
        );
    }
    const hash = testPinCredentials.get(cacheKey);
    const granted = new Set(permissions);
    return {
        id,
        name,
        active,
        isMainAdmin,
        pin: {
            algorithm: "PBKDF2-SHA-256",
            iterations: testHashIterations,
            salt: salt.toString("hex"),
            hash
        },
        permissions: Object.fromEntries(permissionIds.map(permission => [
            permission,
            allPermissions || granted.has(permission)
        ])),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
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

function clickEmployeeAction(app, action, id) {
    const button = { dataset: { employeeAction: action, id } };
    return app.elements.get("employeeRows").dispatch("click", {
        target: { closest: () => button }
    });
}

test("AC-S1: known barcode displays product name and available stock", async () => {
    // Arrange
    const app = await createApp({ quantity: 10 });

    // Act
    scan(app, "123456789");

    // Assert
    assert.equal(app.elements.get("sellProductName").textContent, "Test Cigar");
    assert.equal(app.elements.get("sellAvailableStock").textContent, "10");
    assert.equal(app.elements.get("sellButton").disabled, false);
});

test("AC-S2: selling two from ten stores today's sale and leaves eight", async () => {
    // Arrange
    const app = await createApp({ quantity: 10 });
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
    assert.equal(database.transactions[0].user, "Test Admin");
    assert.equal(database.transactions[0].notes, "");
    assert.equal(Number.isNaN(Date.parse(database.transactions[0].at)), false);
    assert.match(app.elements.get("todaySales").innerHTML, /Test Cigar/);
    assert.match(app.elements.get("todaySales").innerHTML, /2 cigars/);
});

test("AC-S3: selling more than available stock is refused without changing inventory", async () => {
    // Arrange
    const app = await createApp({ quantity: 2 });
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

test("AC-S4: zero, negative, and invalid sale quantities are rejected", async () => {
    // Arrange
    const app = await createApp({ quantity: 10 });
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

test("AC-S5: unknown barcode displays Product not found without changing inventory", async () => {
    // Arrange
    const app = await createApp({ quantity: 10 });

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

test("AC-O1: owner use reduces inventory and is recorded separately from sales", async () => {
    // Arrange
    const app = await createApp({ quantity: 10 });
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
    assert.equal(database.transactions[0].user, "Test Admin");
    assert.equal(database.transactions[0].notes, "");
    assert.equal(Number.isNaN(Date.parse(database.transactions[0].at)), false);
});

function applyDirectTransaction(app, type, options = {}) {
    const products = [{
        id: "product-1",
        name: "Test Cigar",
        qty: 10
    }];
    const transactions = [];
    const transaction = app.transactionHelpers.applyTransaction({
        products,
        transactions,
        productId: "product-1",
        type,
        quantity: 1,
        user: "Test Employee",
        ...options
    });

    return { products, transactions, transaction };
}

test("TV-1: customer sale does not require a reason", async () => {
    // Arrange
    const app = await createApp();

    // Act
    const { transaction } = applyDirectTransaction(app, "sale");

    // Assert
    assert.equal(transaction.notes, "");
});

test("TV-2: owner consumption does not require a reason", async () => {
    // Arrange
    const app = await createApp();

    // Act
    const { transaction } = applyDirectTransaction(app, "owner");

    // Assert
    assert.equal(transaction.notes, "");
});

test("TV-3: routine inventory corrections allow an empty reason", async () => {
    // Arrange
    const app = await createApp();

    // Act
    const { transaction } = applyDirectTransaction(app, "adjustment");

    // Assert
    assert.equal(transaction.notes, "");
});

test("TV-4: damaged, lost, or stolen inventory requires a reason", async () => {
    // Arrange
    const app = await createApp();

    // Act / Assert
    assert.throws(
        () => applyDirectTransaction(app, "damage"),
        /A reason is required/
    );
    const { transaction } = applyDirectTransaction(app, "damage", {
        notes: "Cigar damaged",
        damageKind: "damaged"
    });
    assert.equal(transaction.notes, "Cigar damaged");
});

test("TV-5: inventory transfers require a reason", async () => {
    // Arrange
    const app = await createApp();

    // Act / Assert
    assert.throws(
        () => applyDirectTransaction(app, "move"),
        /A reason is required/
    );
    const { transaction } = applyDirectTransaction(app, "move", {
        notes: "Moved to humidor B"
    });
    assert.equal(transaction.notes, "Moved to humidor B");
});

test("TV-6: transactions require an employee or user name", async () => {
    // Arrange
    const app = await createApp();

    // Act / Assert
    assert.throws(
        () => applyDirectTransaction(app, "sale", { user: "  " }),
        /Employee or user name is required/
    );
});

test("TV-7: product quantity changes record the signed-in employee without asking for a name", async () => {
    // Arrange
    const app = await createApp();
    const values = {
        editId: "product-1",
        pName: "Test Cigar",
        pBrand: "Test Brand",
        pBarcode: "123456789",
        pQty: "8",
        pBox: "10",
        pLow: "2",
        pSku: "TEST"
    };
    for (const [id, value] of Object.entries(values)) {
        app.elements.set(id, createElement(id, value));
    }
    app.elements.set("productDialog", createElement("productDialog"));
    app.elements.get("productDialog").close = () => {};

    // Act
    app.elements.get("productForm").dispatch("submit");

    // Assert
    const database = app.getDatabase();
    assert.equal(database.products[0].qty, 8);
    assert.equal(database.transactions[0].user, "Test Admin");
    assert.equal(database.transactions[0].employeeId, "main-admin");
    assert.equal(Number.isNaN(Date.parse(database.transactions[0].at)), false);
});

test("TV-8: every supported transaction records a user and date/time", async () => {
    // Arrange
    const app = await createApp();
    const types = ["sale", "owner", "adjustment", "damage", "restock", "return", "move"];

    // Act
    const recorded = types.map(type => applyDirectTransaction(app, type, {
        notes: ["damage", "move"].includes(type) ? "Recorded reason" : "",
        ...(type === "damage" ? { damageKind: "damaged" } : {})
    }).transaction);

    // Assert
    for (const transaction of recorded) {
        assert.equal(transaction.user, "Test Employee");
        assert.match(transaction.at, /^\d{4}-\d{2}-\d{2}T/);
        assert.equal(Number.isNaN(Date.parse(transaction.at)), false);
    }
});

test("AC-O2: owner use exceeding available inventory is refused", async () => {
    // Arrange
    const app = await createApp({ quantity: 2 });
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

test("AC-O3: stock view displays two boxes and seven singles for 47 cigars", async () => {
    // Arrange
    const app = await createApp({ quantity: 47, perBox: 20 });

    // Act
    const stockRows = app.elements.get("productRows").innerHTML;

    // Assert
    assert.match(stockRows, /<td>20<\/td><td>2<\/td><td>7<\/td>/);
    assert.match(app.elements.get("overview").innerHTML, /2 boxes \+ 7 singles/);
});

test("AC-O4: daily summary separates customer sales from owner consumption", async () => {
    // Arrange
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const app = await createApp({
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

test("AC-O5: stock at or below reorder threshold displays LOW STOCK", async () => {
    // Arrange
    const atThreshold = await createApp({ quantity: 5, low: 5 });
    const aboveThreshold = await createApp({ quantity: 6, low: 5 });

    // Act
    const warningAtThreshold = atThreshold.elements.get("productRows").innerHTML;
    const belowThreshold = await createApp({ quantity: 4, low: 5 });
    const warningBelowThreshold = belowThreshold.elements.get("productRows").innerHTML;
    const noWarningAboveThreshold = aboveThreshold.elements.get("productRows").innerHTML;

    // Assert
    assert.match(warningAtThreshold, /LOW STOCK/);
    assert.match(warningBelowThreshold, /LOW STOCK/);
    assert.doesNotMatch(noWarningAboveThreshold, /LOW STOCK/);
});

function reportTransaction({
    id,
    type,
    qty,
    delta,
    date = "2025-01-02",
    productId = "product-1",
    productName = "Test Cigar",
    damageKind,
    notes = "",
    user = "Report User",
    at
}) {
    return {
        id,
        productId,
        productName,
        type,
        qty,
        delta,
        before: 20,
        after: 20 + delta,
        user,
        notes,
        ...(damageKind ? { damageKind } : {}),
        at: at || new Date(`${date}T12:00:00`).toISOString()
    };
}

test("AC-R1: report dates filter transactions inclusively", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({ id: "before", type: "sale", qty: 4, delta: -4, date: "2025-01-01" }),
            reportTransaction({ id: "on-start", type: "sale", qty: 2, delta: -2, date: "2025-01-02" }),
            reportTransaction({ id: "on-end", type: "sale", qty: 3, delta: -3, date: "2025-01-03" }),
            reportTransaction({ id: "after", type: "sale", qty: 5, delta: -5, date: "2025-01-04" })
        ]
    });

    // Act
    app.elements.get("reportStartDate").value = "2025-01-02";
    app.elements.get("reportEndDate").value = "2025-01-03";
    app.elements.get("reportStartDate").dispatch("input");

    // Assert
    assert.equal(app.elements.get("rSales").textContent, 5);
    assert.match(app.elements.get("reportStatus").textContent, /2 transactions/);
});

test("AC-R2: customer sales show product and overall cigar totals", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({ id: "sale-1", type: "sale", qty: 2, delta: -2 }),
            reportTransaction({
                id: "sale-2",
                type: "sale",
                qty: 4,
                delta: -4,
                productId: "product-2",
                productName: "Second Cigar"
            }),
            reportTransaction({ id: "owner", type: "owner", qty: 3, delta: -3 })
        ]
    });

    // Act
    const total = app.elements.get("rSales").textContent;
    const rows = app.elements.get("reportSalesRows").innerHTML;

    // Assert
    assert.equal(total, 6);
    assert.match(rows, /Test Cigar/);
    assert.match(rows, /Second Cigar/);
    assert.match(rows, /<td>2<\/td>/);
    assert.match(rows, /<td>4<\/td>/);
});

test("AC-R3: owner consumption shows product and overall cigar totals", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({ id: "owner-1", type: "owner", qty: 1, delta: -1 }),
            reportTransaction({
                id: "owner-2",
                type: "owner",
                qty: 2,
                delta: -2,
                productId: "product-2",
                productName: "Second Cigar"
            }),
            reportTransaction({ id: "sale", type: "sale", qty: 8, delta: -8 })
        ]
    });

    // Act
    const total = app.elements.get("rOwner").textContent;
    const rows = app.elements.get("reportOwnerRows").innerHTML;

    // Assert
    assert.equal(total, 3);
    assert.match(rows, /Test Cigar/);
    assert.match(rows, /Second Cigar/);
    assert.match(rows, /<td>1<\/td>/);
    assert.match(rows, /<td>2<\/td>/);
});

test("AC-R4: inventory additions and removals use signed transaction changes", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({ id: "restock", type: "restock", qty: 5, delta: 5 }),
            reportTransaction({ id: "return", type: "return", qty: 2, delta: 2 }),
            reportTransaction({ id: "adjust-in", type: "adjustment", qty: 3, delta: 3 }),
            reportTransaction({ id: "sale", type: "sale", qty: 2, delta: -2 }),
            reportTransaction({ id: "move", type: "move", qty: 1, delta: -1 })
        ]
    });

    // Act
    const additions = app.elements.get("rAdditions").textContent;
    const removals = app.elements.get("rRemovals").textContent;

    // Assert
    assert.equal(additions, 10);
    assert.equal(removals, 3);
    assert.match(app.elements.get("reportAdditionRows").innerHTML, /Restock/);
    assert.match(app.elements.get("reportRemovalRows").innerHTML, /Transfer out/);
});

test("AC-R5: damaged, lost, and stolen reports include their reasons", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({
                id: "damaged",
                type: "damage",
                qty: 2,
                delta: -2,
                damageKind: "damaged",
                notes: "Wrapper split"
            }),
            reportTransaction({
                id: "lost",
                type: "damage",
                qty: 3,
                delta: -3,
                damageKind: "lost",
                notes: "Missing from count"
            }),
            reportTransaction({
                id: "stolen",
                type: "damage",
                qty: 1,
                delta: -1,
                damageKind: "stolen",
                notes: "Security incident"
            }),
            reportTransaction({
                id: "legacy-damage",
                type: "damage",
                qty: 4,
                delta: -4,
                notes: "Legacy damage entry"
            })
        ]
    });

    // Act
    const damaged = app.elements.get("rDamaged").textContent;
    const lost = app.elements.get("rLost").textContent;
    const stolen = app.elements.get("rStolen").textContent;
    const unspecified = app.elements.get("rUnspecifiedDamage").textContent;
    const rows = app.elements.get("reportDamageRows").innerHTML;

    // Assert
    assert.equal(damaged, 2);
    assert.equal(lost, 3);
    assert.equal(stolen, 1);
    assert.equal(unspecified, 4);
    assert.match(rows, /Wrapper split/);
    assert.match(rows, /Missing from count/);
    assert.match(rows, /Security incident/);
    assert.match(rows, /Unspecified \(legacy\)/);
});

test("AC-R6: empty date ranges and missing transaction history render safely", async () => {
    // Arrange
    const emptyRange = await createApp({
        transactions: [
            reportTransaction({ id: "outside", type: "sale", qty: 4, delta: -4, date: "2025-01-01" })
        ]
    });
    const missingHistory = await createApp({ omitTransactions: true });

    // Act
    emptyRange.elements.get("reportStartDate").value = "2025-01-02";
    emptyRange.elements.get("reportEndDate").value = "2025-01-02";
    emptyRange.elements.get("reportEndDate").dispatch("change");

    // Assert
    assert.equal(emptyRange.elements.get("rSales").textContent, 0);
    assert.match(emptyRange.elements.get("reportStatus").textContent, /No transactions found/);
    assert.match(emptyRange.elements.get("reportSalesRows").innerHTML, /No transactions found/);
    assert.equal(missingHistory.elements.get("rSales").textContent, 0);
    assert.match(missingHistory.elements.get("reportStatus").textContent, /No transaction history/);
    assert.match(missingHistory.elements.get("reportDamageRows").innerHTML, /No damaged/);
});

test("AC-R7: report CSV exports only the currently filtered report", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({
                id: "included-sale",
                type: "sale",
                qty: 2,
                delta: -2,
                date: "2025-01-02",
                notes: "Counter sale"
            }),
            reportTransaction({
                id: "included-damage",
                type: "damage",
                qty: 1,
                delta: -1,
                date: "2025-01-02",
                damageKind: "stolen",
                notes: "Recorded theft reason"
            }),
            reportTransaction({
                id: "excluded-sale",
                type: "sale",
                qty: 7,
                delta: -7,
                date: "2025-01-04",
                productName: "Outside Range Cigar"
            })
        ]
    });
    app.elements.get("reportStartDate").value = "2025-01-02";
    app.elements.get("reportEndDate").value = "2025-01-02";

    // Act
    app.elements.get("exportReport").dispatch("click");

    // Assert
    assert.equal(app.downloads.length, 1);
    assert.match(app.downloads[0].content, /Customer sales total/);
    assert.match(app.downloads[0].content, /Stolen inventory total/);
    assert.match(app.downloads[0].content, /Recorded theft reason/);
    assert.match(app.downloads[0].content, /Report User/);
    assert.doesNotMatch(app.downloads[0].content, /Outside Range Cigar/);
    assert.match(app.downloads[0].filename, /report/);
});

test("AC-R8: reversed report dates show an error and disable export", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({ id: "sale", type: "sale", qty: 1, delta: -1 })
        ]
    });
    app.elements.get("reportStartDate").value = "2025-01-04";
    app.elements.get("reportEndDate").value = "2025-01-02";

    // Act
    app.elements.get("reportStartDate").dispatch("change");
    app.elements.get("exportReport").dispatch("click");

    // Assert
    assert.match(app.elements.get("reportStatus").textContent, /Start date must be on or before end date/);
    assert.equal(app.elements.get("exportReport").disabled, true);
    assert.equal(app.downloads.length, 0);
});

test("AC-R9: damage entries require and retain a reportable subtype", async () => {
    // Arrange
    const app = await createApp();
    app.elements.get("txType").value = "damage";
    app.elements.get("txQty").value = "2";
    app.elements.set("txUser", createElement("txUser", "Inventory Manager"));
    app.elements.set("txNotes", createElement("txNotes", "Missing from the humidor"));

    // Act / Assert
    app.elements.get("saveTx").dispatch("click");
    assert.equal(app.getDatabase().transactions.length, 0);
    assert.equal(app.getDatabase().products[0].qty, 10);
    assert.match(app.alerts[0], /Select whether.*damaged, lost, or stolen/);

    app.elements.get("damageKind").value = "lost";
    app.elements.get("saveTx").dispatch("click");

    // Assert
    const database = app.getDatabase();
    assert.equal(database.transactions[0].type, "damage");
    assert.equal(database.transactions[0].damageKind, "lost");
    assert.equal(database.transactions[0].notes, "Missing from the humidor");
    assert.equal(database.products[0].qty, 8);
    assert.equal(app.elements.get("rLost").textContent, 2);
});

test("AC-R10: sales and owner trends group filtered cigar quantities by day, week, and month", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({ id: "outside", type: "sale", qty: 20, delta: -20, date: "2024-12-30" }),
            reportTransaction({ id: "sale-1", type: "sale", qty: 2, delta: -2, date: "2025-01-06" }),
            reportTransaction({ id: "owner-1", type: "owner", qty: 3, delta: -3, date: "2025-01-06" }),
            reportTransaction({ id: "sale-2", type: "sale", qty: 4, delta: -4, date: "2025-01-07" }),
            reportTransaction({ id: "owner-2", type: "owner", qty: 2, delta: -2, date: "2025-01-08" }),
            reportTransaction({ id: "adjustment", type: "adjustment", qty: 50, delta: -50, date: "2025-01-07" }),
            reportTransaction({ id: "damage", type: "damage", qty: 60, delta: -60, date: "2025-01-07" }),
            reportTransaction({ id: "move", type: "move", qty: 70, delta: -70, date: "2025-01-07" })
        ]
    });
    app.elements.get("reportStartDate").value = "2025-01-06";
    app.elements.get("reportEndDate").value = "2025-01-08";
    app.elements.get("reportTrendGrouping").value = "daily";

    // Act
    app.elements.get("reportStartDate").dispatch("input");
    const daily = app.elements.get("reportTrendChart").innerHTML;
    app.elements.get("reportTrendGrouping").value = "weekly";
    app.elements.get("reportTrendGrouping").dispatch("change");
    const weekly = app.elements.get("reportTrendChart").innerHTML;
    app.elements.get("reportTrendGrouping").value = "monthly";
    app.elements.get("reportTrendGrouping").dispatch("change");
    const monthly = app.elements.get("reportTrendChart").innerHTML;

    // Assert
    assert.match(daily, /class="sales-point"[^>]*data-period="2025-01-06"[^>]*data-quantity="2"/);
    assert.match(daily, /class="owner-point"[^>]*data-period="2025-01-06"[^>]*data-quantity="3"/);
    assert.match(daily, /class="owner-point"[^>]*data-period="2025-01-07"[^>]*data-quantity="0"/);
    assert.doesNotMatch(daily, /data-period="2024-12-30"/);
    assert.match(weekly, /class="sales-point"[^>]*data-period="2025-01-06"[^>]*data-quantity="6"/);
    assert.match(weekly, /class="owner-point"[^>]*data-period="2025-01-06"[^>]*data-quantity="5"/);
    assert.match(monthly, /class="sales-point"[^>]*data-period="2025-01"[^>]*data-quantity="6"/);
    assert.match(monthly, /class="owner-point"[^>]*data-period="2025-01"[^>]*data-quantity="5"/);
});

test("AC-R11: product popularity ranks filtered customer cigar quantities only", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({ id: "a-1", type: "sale", qty: 2, delta: -2, date: "2025-01-02" }),
            reportTransaction({ id: "a-2", type: "sale", qty: 3, delta: -3, date: "2025-01-02" }),
            reportTransaction({
                id: "b-sale",
                type: "sale",
                qty: 6,
                delta: -6,
                date: "2025-01-02",
                productId: "product-2",
                productName: "Second Cigar"
            }),
            reportTransaction({
                id: "owner",
                type: "owner",
                qty: 100,
                delta: -100,
                date: "2025-01-02",
                productId: "product-2",
                productName: "Second Cigar"
            }),
            reportTransaction({ id: "damage", type: "damage", qty: 80, delta: -80, date: "2025-01-02" }),
            reportTransaction({ id: "adjustment", type: "adjustment", qty: 70, delta: -70, date: "2025-01-02" }),
            reportTransaction({ id: "move", type: "move", qty: 60, delta: -60, date: "2025-01-02" }),
            reportTransaction({ id: "restock", type: "restock", qty: 50, delta: 50, date: "2025-01-02" }),
            reportTransaction({ id: "return", type: "return", qty: 40, delta: 40, date: "2025-01-02" }),
            reportTransaction({ id: "outside", type: "sale", qty: 200, delta: -200, date: "2025-01-04" })
        ]
    });
    app.elements.get("reportStartDate").value = "2025-01-02";
    app.elements.get("reportEndDate").value = "2025-01-02";

    // Act
    app.elements.get("reportEndDate").dispatch("change");
    const rows = app.elements.get("reportPopularRows").innerHTML;

    // Assert
    assert.ok(rows.indexOf('data-product="Second Cigar"') < rows.indexOf('data-product="Test Cigar"'));
    assert.match(rows, /data-product="Second Cigar" data-quantity="6"/);
    assert.match(rows, /data-product="Test Cigar" data-quantity="5"/);
    assert.doesNotMatch(rows, /Outside Range Cigar|Owner consumption/);
});

test("AC-R12: best-selling cigar by date uses customer quantities and retains ties", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({ id: "first", type: "sale", qty: 2, delta: -2, date: "2025-01-02" }),
            reportTransaction({ id: "second", type: "sale", qty: 1, delta: -1, date: "2025-01-02" }),
            reportTransaction({
                id: "tie",
                type: "sale",
                qty: 3,
                delta: -3,
                date: "2025-01-02",
                productId: "product-2",
                productName: "Second Cigar"
            }),
            reportTransaction({
                id: "next-date",
                type: "sale",
                qty: 5,
                delta: -5,
                date: "2025-01-03",
                productId: "product-2",
                productName: "Second Cigar"
            }),
            reportTransaction({ id: "outside", type: "sale", qty: 100, delta: -100, date: "2025-01-04" }),
            reportTransaction({ id: "owner", type: "owner", qty: 90, delta: -90, date: "2025-01-02" })
        ]
    });
    app.elements.get("reportStartDate").value = "2025-01-02";
    app.elements.get("reportEndDate").value = "2025-01-03";

    // Act
    app.elements.get("reportEndDate").dispatch("change");
    const rows = app.elements.get("reportBestSellerRows").innerHTML;

    // Assert
    assert.match(rows, /data-date="2025-01-02" data-quantity="3" data-products="Second Cigar\|Test Cigar"/);
    assert.match(rows, /Second Cigar, Test Cigar \(tie\)/);
    assert.match(rows, /data-date="2025-01-03" data-quantity="5" data-products="Second Cigar"/);
    assert.doesNotMatch(rows, /2025-01-04/);
});

test("AC-R13: daypart leaders use explicit local sale times and cigar quantities", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({ id: "morning-1", type: "sale", qty: 2, delta: -2, at: "2025-01-02T08:30:00" }),
            reportTransaction({
                id: "morning-2",
                type: "sale",
                qty: 2,
                delta: -2,
                productId: "product-2",
                productName: "Second Cigar",
                at: "2025-01-02T09:00:00"
            }),
            reportTransaction({
                id: "afternoon",
                type: "sale",
                qty: 5,
                delta: -5,
                productId: "product-2",
                productName: "Second Cigar",
                at: "2025-01-02T13:15:00"
            }),
            reportTransaction({ id: "evening", type: "sale", qty: 4, delta: -4, at: "2025-01-02T19:45:00" }),
            reportTransaction({ id: "date-only", type: "sale", qty: 80, delta: -80, at: "2025-01-02" }),
            reportTransaction({ id: "owner", type: "owner", qty: 100, delta: -100, at: "2025-01-02T13:30:00" })
        ]
    });

    // Act
    const rows = app.elements.get("reportBestSellerRows").innerHTML;
    const status = app.elements.get("reportDayPartStatus").textContent;

    // Assert
    assert.match(rows, /data-period="morning" data-quantity="2" data-products="Second Cigar\|Test Cigar"/);
    assert.match(rows, /data-period="afternoon" data-quantity="5" data-products="Second Cigar"/);
    assert.match(rows, /data-period="evening" data-quantity="4" data-products="Test Cigar"/);
    assert.match(status, /1 sale without a valid time of day excluded/);
    assert.match(rows, /data-quantity="80"[^>]*data-kind="date"/);
    assert.doesNotMatch(rows, /data-period="[^"]+" data-quantity="80"[^>]*data-kind="time-of-day"/);
});

test("AC-R14: date-only sale timestamps show a daypart data limitation", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({ id: "date-only", type: "sale", qty: 4, delta: -4, at: "2025-01-02" }),
            reportTransaction({ id: "invalid-time", type: "sale", qty: 3, delta: -3, at: "not a timestamp" })
        ]
    });
    const invalidTimestampOnly = await createApp({
        transactions: [
            reportTransaction({ id: "invalid-only", type: "sale", qty: 3, delta: -3, at: "not a timestamp" })
        ]
    });

    // Act
    const status = app.elements.get("reportDayPartStatus").textContent;
    const rows = app.elements.get("reportBestSellerRows").innerHTML;
    const invalidStatus = invalidTimestampOnly.elements.get("reportDayPartStatus").textContent;

    // Assert
    assert.match(status, /No usable time-of-day data/);
    assert.match(status, /no time periods were inferred/);
    assert.match(status, /1 sale with missing or invalid timestamps could not be placed/);
    assert.match(invalidStatus, /1 customer sale has missing or invalid timestamps/);
    assert.match(invalidStatus, /No time periods were inferred/);
    assert.match(rows, /No customer sales/);
});

test("AC-R15: report analytics render empty states when no sales history exists", async () => {
    // Arrange
    const app = await createApp();

    // Act
    const trend = app.elements.get("reportTrendChart").innerHTML;
    const popular = app.elements.get("reportPopularRows").innerHTML;
    const bestSellers = app.elements.get("reportBestSellerRows").innerHTML;

    // Assert
    assert.match(trend, /No customer sales or owner consumption/);
    assert.match(popular, /No customer sales found/);
    assert.match(bestSellers, /No customer sales found by date/);
    assert.match(bestSellers, /No customer sales/);
    assert.equal(app.elements.get("reportPopularProduct").textContent, "—");
    assert.match(app.elements.get("reportPopularQuantity").textContent, /No customer sales/);
    assert.match(app.elements.get("reportDayPartStatus").textContent, /No customer sales found/);
});

test("AC-R16: unified analytics summary highlights the top customer-sales product", async () => {
    // Arrange
    const app = await createApp({
        transactions: [
            reportTransaction({ id: "sale-1", type: "sale", qty: 4, delta: -4 }),
            reportTransaction({ id: "sale-2", type: "sale", qty: 3, delta: -3 }),
            reportTransaction({
                id: "owner",
                type: "owner",
                qty: 20,
                delta: -20,
                productId: "product-2",
                productName: "Second Cigar"
            }),
            reportTransaction({
                id: "damage",
                type: "damage",
                qty: 50,
                delta: -50,
                productId: "product-2",
                productName: "Second Cigar"
            })
        ]
    });

    // Act
    const sales = app.elements.get("rSales").textContent;
    const owner = app.elements.get("rOwner").textContent;
    const product = app.elements.get("reportPopularProduct").textContent;
    const quantity = app.elements.get("reportPopularQuantity").textContent;

    // Assert
    assert.equal(sales, 7);
    assert.equal(owner, 20);
    assert.equal(product, "Test Cigar");
    assert.equal(quantity, "7 individual cigars sold");
});

test("AC-E1: first-run setup creates a salted hashed main administrator", async () => {
    // Arrange
    const app = await createApp({ employees: [], autoLogin: false });
    app.elements.get("firstAdminName").value = "Shop Owner";
    app.elements.get("setupPin").value = "9876";
    app.elements.get("setupPinConfirm").value = "9876";

    // Act
    await app.elements.get("firstAdminForm").dispatch("submit");

    // Assert
    const database = app.getDatabase();
    assert.equal(database.employees.length, 1);
    assert.equal(database.employees[0].name, "Shop Owner");
    assert.equal(database.employees[0].isMainAdmin, true);
    assert.notEqual(database.employees[0].pin, "9876");
    assert.notEqual(database.employees[0].pin.hash, "9876");
    assert.doesNotMatch(JSON.stringify(database), /"9876"/);
    assert.equal(await app.employeeAuth.verifyPin("9876", database.employees[0].pin), true);
    assert.equal(app.elements.get("currentEmployeeName").textContent, "Shop Owner");
    assert.equal(app.elements.get("setupPin").value, "");
    assert.equal(app.elements.get("setupPinConfirm").value, "");
});

test("AC-E2: valid PIN login identifies an employee and invalid or inactive PINs are rejected", async () => {
    // Arrange
    const admin = testEmployee("main-admin", "Test Admin", "1234", {
        isMainAdmin: true,
        allPermissions: true
    });
    const employee = testEmployee("employee-1", "Cigar Clerk", "2468", {
        permissions: ["lookupProducts", "viewInventory"]
    });
    const inactive = testEmployee("employee-2", "Inactive Clerk", "1357", {
        active: false,
        permissions: ["makeSales"]
    });
    const app = await createApp({
        employees: [admin, employee, inactive],
        autoLogin: false
    });

    // Act / Assert
    await app.login("9999");
    assert.equal(app.elements.get("currentEmployeeName").textContent, "");
    assert.match(app.elements.get("authStatus").textContent, /Invalid PIN or inactive employee/);
    await app.login("1357");
    assert.equal(app.elements.get("currentEmployeeName").textContent, "");
    assert.match(app.elements.get("authStatus").textContent, /Invalid PIN or inactive employee/);

    await app.login("2468");
    assert.equal(app.elements.get("currentEmployeeName").textContent, "Cigar Clerk");
    assert.equal(app.elements.get("appShell").classList.contains("hidden"), false);
});

test("AC-E3: employees can log out, switch users, and are logged out after one minute idle", async () => {
    // Arrange
    const admin = testEmployee("main-admin", "Test Admin", "1234", {
        isMainAdmin: true,
        allPermissions: true
    });
    const employee = testEmployee("employee-1", "Cigar Clerk", "2468");
    const app = await createApp({ employees: [admin, employee] });

    // Act: switching returns to PIN login and a different employee signs in.
    await app.elements.get("switchEmployeeButton").dispatch("click");
    assert.equal(app.elements.get("appShell").classList.contains("hidden"), true);
    await app.login("2468");
    assert.equal(app.elements.get("currentEmployeeName").textContent, "Cigar Clerk");

    // Assert: logout and inactivity both clear the in-memory session.
    app.expireSession();
    assert.equal(app.elements.get("appShell").classList.contains("hidden"), true);
    assert.equal(app.elements.get("authScreen").classList.contains("hidden"), false);
    await app.login("1234");
    await app.logout();
    assert.equal(app.elements.get("currentEmployeeName").textContent, "");
});

test("AC-E4: duplicate PINs are refused and administrators can reset an employee PIN", async () => {
    // Arrange
    const admin = testEmployee("main-admin", "Test Admin", "1234", {
        isMainAdmin: true,
        allPermissions: true
    });
    const employee = testEmployee("employee-1", "Cigar Clerk", "2468");
    const app = await createApp({ employees: [admin, employee] });
    await app.elements.get("addEmployeeButton").dispatch("click");
    app.elements.get("employeeName").value = "Second Clerk";
    app.elements.get("employeePin").value = "2468";
    app.elements.get("employeePinConfirm").value = "2468";

    // Act / Assert: duplicate PIN cannot create another account.
    await app.elements.get("employeeForm").dispatch("submit");
    assert.equal(app.getDatabase().employees.length, 2);
    assert.match(app.elements.get("employeeFormStatus").textContent, /already assigned/);

    // Act: reset the existing employee PIN to a unique value.
    await clickEmployeeAction(app, "pin", "employee-1");
    app.elements.get("employeePin").value = "3691";
    app.elements.get("employeePinConfirm").value = "3691";
    await app.elements.get("employeeForm").dispatch("submit");

    // Assert
    const updated = app.getDatabase().employees.find(item => item.id === "employee-1");
    assert.equal(await app.employeeAuth.verifyPin("3691", updated.pin), true);
    assert.equal(await app.employeeAuth.verifyPin("2468", updated.pin), false);
    assert.equal(app.elements.get("employeePin").value, "");
    assert.equal(app.elements.get("employeePinConfirm").value, "");

    await clickEmployeeAction(app, "pin", "employee-1");
    app.elements.get("employeePin").value = "1234";
    app.elements.get("employeePinConfirm").value = "1234";
    await app.elements.get("employeeForm").dispatch("submit");
    assert.match(app.elements.get("employeeFormStatus").textContent, /already assigned/);
    assert.equal(
        await app.employeeAuth.verifyPin(
            "3691",
            app.getDatabase().employees.find(item => item.id === "employee-1").pin
        ),
        true
    );
});

test("AC-E5: an administrator can change each employee permission independently", async () => {
    // Arrange
    const admin = testEmployee("main-admin", "Test Admin", "1234", {
        isMainAdmin: true,
        allPermissions: true
    });
    const employee = testEmployee("employee-1", "Cigar Clerk", "2468", {
        permissions: ["lookupProducts"]
    });
    const app = await createApp({ employees: [admin, employee] });
    app.navButtons.find(button => button.dataset.page === "employees").dispatch("click");
    await clickEmployeeAction(app, "edit", "employee-1");
    const checkboxes = [
        { dataset: { permission: "makeSales" }, checked: true },
        { dataset: { permission: "lookupProducts" }, checked: false }
    ];
    app.elements.get("employeePermissions").querySelectorAll = () => checkboxes;

    // Act
    await app.elements.get("employeeForm").dispatch("submit");

    // Assert
    const updated = app.getDatabase().employees.find(item => item.id === "employee-1");
    assert.equal(updated.permissions.makeSales, true);
    assert.equal(updated.permissions.lookupProducts, false);
    assert.equal(updated.permissions.viewReports, false);
});

test("AC-E6: unauthorized employee actions are blocked by application logic", async () => {
    // Arrange
    const admin = testEmployee("main-admin", "Test Admin", "1234", {
        isMainAdmin: true,
        allPermissions: true
    });
    const employee = testEmployee("employee-1", "Cigar Clerk", "2468", {
        permissions: ["lookupProducts", "viewInventory"]
    });
    const app = await createApp({
        employees: [admin, employee],
        loginPin: "2468"
    });
    scan(app, "123456789");

    // Act
    await app.elements.get("sellButton").dispatch("click");

    // Assert
    assert.equal(app.elements.get("sellButton").disabled, true);
    assert.equal(app.getDatabase().products[0].qty, 10);
    assert.equal(app.getDatabase().transactions.length, 0);
    assert.match(app.elements.get("sellMessage").textContent, /not authorized/i);
    assert.equal(
        app.navButtons.find(button => button.dataset.page === "reports").classList.contains("hidden"),
        true
    );
    await app.elements.get("exportReport").dispatch("click");
    assert.equal(app.downloads.length, 0);
    assert.match(app.elements.get("appStatus").textContent, /not authorized/i);
});

test("AC-E7: employee managers cannot modify themselves or remove main administrator access", async () => {
    // Arrange
    const admin = testEmployee("main-admin", "Test Admin", "1234", {
        isMainAdmin: true,
        allPermissions: true
    });
    const manager = testEmployee("manager-1", "Shift Manager", "2468", {
        permissions: ["manageEmployees", "changeEmployeePermissions", "changeEmployeePins"]
    });
    const employee = testEmployee("employee-1", "Cigar Clerk", "1357");
    const app = await createApp({
        employees: [admin, manager, employee],
        loginPin: "2468"
    });
    app.navButtons.find(button => button.dataset.page === "employees").dispatch("click");

    // Act / Assert: self-management and administrator changes are rejected.
    await clickEmployeeAction(app, "edit", "manager-1");
    assert.equal(app.getDatabase().employees.find(item => item.id === "manager-1")
        .permissions.changeEmployeePermissions, true);
    await clickEmployeeAction(app, "edit", "employee-1");
    app.elements.get("employeePermissions").querySelectorAll = () => [{
        dataset: { permission: "accessSettings" },
        checked: true
    }];
    await app.elements.get("employeeForm").dispatch("submit");
    assert.equal(app.getDatabase().employees.find(item => item.id === "employee-1")
        .permissions.accessSettings, false);
    assert.match(app.elements.get("employeeFormStatus").textContent, /permission you do not have/i);
    await clickEmployeeAction(app, "edit", "employee-1");
    app.elements.get("employeePermissions").querySelectorAll = () => [{
        dataset: { permission: "manageEmployees" },
        checked: true
    }];
    await app.elements.get("employeeForm").dispatch("submit");
    assert.equal(app.getDatabase().employees.find(item => item.id === "employee-1")
        .permissions.manageEmployees, true);
    await clickEmployeeAction(app, "toggle-active", "main-admin");
    await clickEmployeeAction(app, "edit", "main-admin");
    const savedAdmin = app.getDatabase().employees.find(item => item.isMainAdmin);
    assert.equal(savedAdmin.active, true);
    assert.equal(savedAdmin.permissions.accessSettings, true);
    assert.match(app.elements.get("appStatus").textContent, /cannot change|cannot be deactivated/i);
});

test("AC-E8: all transaction types automatically record the signed-in employee", async () => {
    // Arrange
    const app = await createApp();
    const types = ["sale", "owner", "adjustment", "damage", "restock", "return", "move"];

    // Act
    for (const type of types) {
        app.elements.get("txType").value = type;
        app.elements.get("adjustmentDirection").value = "add";
        app.elements.get("damageKind").value = "lost";
        app.elements.get("txNotes").value = ["damage", "move"].includes(type)
            ? "Verified inventory reason"
            : "";
        await app.elements.get("saveTx").dispatch("click");
    }

    // Assert
    const transactions = app.getDatabase().transactions;
    assert.deepEqual(transactions.map(item => item.type).sort(), [...types].sort());
    for (const transaction of transactions) {
        assert.equal(transaction.user, "Test Admin");
        assert.equal(transaction.employeeId, "main-admin");
        assert.match(transaction.at, /^\d{4}-\d{2}-\d{2}T/);
        assert.equal(Object.prototype.hasOwnProperty.call(transaction, "pin"), false);
    }
});

test("AC-E9: deactivation preserves original transaction identity and exports never include PIN credentials", async () => {
    // Arrange
    const at = new Date().toISOString();
    const admin = testEmployee("main-admin", "Test Admin", "1234", {
        isMainAdmin: true,
        allPermissions: true
    });
    const employee = testEmployee("employee-1", "Cigar Clerk", "2468", {
        permissions: ["viewHistory"]
    });
    const app = await createApp({
        employees: [admin, employee],
        transactions: [{
            id: "history-1",
            productId: "product-1",
            productName: "Test Cigar",
            type: "sale",
            qty: 1,
            delta: -1,
            before: 10,
            after: 9,
            user: "Cigar Clerk",
            employeeId: "employee-1",
            notes: "",
            at
        }]
    });

    // Act
    await clickEmployeeAction(app, "toggle-active", "employee-1");
    await app.elements.get("exportHistory").dispatch("click");
    await app.elements.get("exportReport").dispatch("click");

    // Assert
    const transaction = app.getDatabase().transactions[0];
    assert.equal(transaction.user, "Cigar Clerk");
    assert.equal(transaction.employeeId, "employee-1");
    assert.equal(app.getDatabase().employees.find(item => item.id === "employee-1").active, false);
    assert.equal(app.downloads.length, 2);
    assert.match(app.downloads[0].content, /Cigar Clerk/);
    assert.doesNotMatch(app.downloads[0].content, /PBKDF2|2468|1234/);
    assert.match(app.downloads[1].content, /Cigar Clerk/);
    assert.doesNotMatch(app.downloads[1].content, /PBKDF2|2468|1234/);
    await clickEmployeeAction(app, "toggle-active", "employee-1");
    assert.equal(app.getDatabase().employees.find(item => item.id === "employee-1").active, true);
});
