(function () {
    "use strict";

    const KEY = "stogies_cigar_tracker_v1";
    const seed = {
        products: [
            { id: "a1", name: "Liga Privada No. 9", brand: "Drew Estate", barcode: "810123456001", sku: "LP9", qty: 46, perBox: 10, low: 8 },
            { id: "a2", name: "Oliva Serie V", brand: "Oliva", barcode: "810123456002", sku: "OSV", qty: 53, perBox: 20, low: 10 },
            { id: "a3", name: "Arturo Fuente Hemingway", brand: "Arturo Fuente", barcode: "810123456003", sku: "AFH", qty: 35, perBox: 25, low: 8 },
            { id: "a4", name: "My Father Le Bijou", brand: "My Father", barcode: "810123456004", sku: "MFLB", qty: 24, perBox: 20, low: 8 }
        ],
        transactions: []
    };
    const typeName = {
        sale: "Customer sale",
        owner: "Owner consumption",
        adjustment: "Inventory adjustment",
        damage: "Damaged / lost / stolen",
        restock: "Restock",
        return: "Customer return",
        move: "Transfer out"
    };
    const $ = id => document.getElementById(id);
    const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[character]));

    function cloneSeed() {
        return structuredClone(seed);
    }

    function validateDatabase(data) {
        if (!data || !Array.isArray(data.products) ||
            (data.transactions !== undefined && data.transactions !== null &&
                !Array.isArray(data.transactions))) {
            throw new Error("Backup must contain a products array and a valid transactions array.");
        }

        if (!Array.isArray(data.transactions)) {
            data.transactions = [];
        }

        data.products.forEach(product => {
            ProductHelpers.validateProduct(product);
            if (!product.id) {
                throw new Error("Every product must have an ID.");
            }
        });

        data.transactions.forEach(transaction => {
            if (!transaction || !typeName[transaction.type] ||
                !Number.isInteger(Number(transaction.delta)) ||
                !Number.isInteger(Number(transaction.after))) {
                throw new Error("A transaction record is invalid.");
            }
        });

        return data;
    }

    function loadDatabase() {
        const stored = localStorage.getItem(KEY);
        if (!stored) {
            return cloneSeed();
        }

        try {
            return validateDatabase(JSON.parse(stored));
        } catch (error) {
            console.error("Could not load saved inventory data:", error);
            alert("Saved inventory data could not be read. The demo catalog was loaded instead.");
            return cloneSeed();
        }
    }

    let db = loadDatabase();
    let selectedSellProductId = null;
    let selectedOwnerProductId = null;

    function save() {
        try {
            localStorage.setItem(KEY, JSON.stringify(db));
        } catch (error) {
            console.error("Could not save inventory data:", error);
            alert("Your changes could not be saved in this browser.");
            return false;
        }

        render();
        return true;
    }

    function boxes(product) {
        const result = ProductHelpers.boxBreakdown(product.qty, product.perBox);
        return [result.boxes, result.singles];
    }

    function go(page) {
        document.querySelectorAll(".page").forEach(section => {
            section.classList.toggle("active", section.id === page);
        });
        document.querySelectorAll("#nav button").forEach(button => {
            button.classList.toggle("active", button.dataset.page === page);
        });
        if (page === "transaction") {
            fillSelect();
        }
    }

    document.querySelectorAll("#nav button").forEach(button => {
        button.addEventListener("click", () => go(button.dataset.page));
    });
    $("today").textContent = new Date().toLocaleDateString();

    function render() {
        const total = db.products.reduce((sum, product) => sum + product.qty, 0);
        const boxTotal = db.products.reduce(
            (sum, product) => sum + Math.floor(product.qty / product.perBox),
            0
        );
        const low = db.products.filter(product => product.qty <= product.low);

        $("sTotal").textContent = total.toLocaleString();
        $("sProducts").textContent = db.products.length;
        $("sBoxes").textContent = boxTotal;
        $("sLow").textContent = low.length;
        $("lowList").innerHTML = low.length
            ? low.map(product =>
                `<p>${esc(product.name)} <span class="pill ${product.qty === 0 ? "red" : "warn"}">LOW STOCK · ${product.qty} left</span></p>`
            ).join("")
            : '<p class="muted">No low-stock products.</p>';
        $("recentList").innerHTML = db.transactions.slice(0, 5).map(transaction =>
            `<p><b>${esc(transaction.productName)}</b><br><small class="muted">${esc(typeName[transaction.type] || transaction.type)} · ${signed(transaction)} · ${new Date(transaction.at).toLocaleString()}</small></p>`
        ).join("") || '<p class="muted">No activity recorded.</p>';
        $("overview").innerHTML = db.products.map(product => {
            const [fullBoxes, singles] = boxes(product);
            const width = Math.min(100, product.qty / Math.max(product.perBox * 5, 1) * 100);
            return `<div style="margin:12px 0"><div class="row"><b>${esc(product.name)}</b><span style="text-align:right">${product.qty} cigars · ${fullBoxes} boxes + ${singles} singles</span></div><div class="bar"><span style="width:${width}%"></span></div></div>`;
        }).join("") || '<p class="empty">No products added yet.</p>';

        renderProducts();
        renderHistory();
        renderReports();
        renderTodaySales();
        renderDailySummary();
        if (selectedSellProductId) {
            const selectedProduct = db.products.find(
                product => product.id === selectedSellProductId
            );
            if (selectedProduct) {
                displaySellProduct(selectedProduct);
            } else {
                displaySellProduct(null);
            }
        }
        if (selectedOwnerProductId) {
            const selectedProduct = db.products.find(
                product => product.id === selectedOwnerProductId
            );
            if (selectedProduct) {
                displayOwnerProduct(selectedProduct);
            } else {
                displayOwnerProduct(null);
            }
        }
        fillSelect();
    }

    function setSellMessage(message, success) {
        $("sellMessage").textContent = message;
        $("sellMessage").className = success ? "notice success" : "notice";
    }

    function displaySellProduct(product) {
        selectedSellProductId = product ? product.id : null;
        $("sellProductName").textContent = product ? product.name : "No product selected.";
        $("sellAvailableStock").textContent = product ? String(product.qty) : "—";
        $("sellButton").disabled = !product;
    }

    function displayOwnerProduct(product, notFound) {
        selectedOwnerProductId = product ? product.id : null;
        $("ownerProductName").textContent = product
            ? product.name
            : (notFound ? "Product not found" : "No product selected.");
        $("ownerAvailableStock").textContent = product ? String(product.qty) : "—";
        $("ownerUseButton").disabled = !product;
    }

    function findProductByBarcode(barcode) {
        return ProductHelpers.findByBarcode(db.products, barcode);
    }

    function applyInventoryReduction(product, quantity, type, user) {
        if (!TransactionHelpers.validateQuantity(quantity)) {
            throw new Error("Enter a whole-number quantity greater than zero.");
        }

        return TransactionHelpers.applyTransaction({
            products: db.products,
            transactions: db.transactions,
            productId: product.id,
            type,
            quantity,
            user
        });
    }

    function lookupSellBarcode() {
        const barcode = $("sellBarcode").value.trim();
        if (!barcode) {
            displaySellProduct(null);
            setSellMessage("Enter a barcode.", false);
            return;
        }

        const product = findProductByBarcode(barcode);
        if (!product) {
            displaySellProduct(null);
            $("sellProductName").textContent = "Product not found";
            setSellMessage("Product not found", false);
            return;
        }

        displaySellProduct(product);
        setSellMessage("Product found. Enter the quantity to sell.", true);
    }

    function setOwnerUseMessage(message, success) {
        $("ownerUseMessage").textContent = message;
        $("ownerUseMessage").className = success ? "notice success" : "notice";
    }

    function lookupOwnerBarcode() {
        const barcode = $("ownerBarcode").value.trim();
        if (!barcode) {
            displayOwnerProduct(null);
            setOwnerUseMessage("Enter a barcode.", false);
            return;
        }

        const product = findProductByBarcode(barcode);
        if (!product) {
            displayOwnerProduct(null, true);
            setOwnerUseMessage("Product not found", false);
            return;
        }

        displayOwnerProduct(product);
        setOwnerUseMessage("Product found. Enter the quantity taken.", true);
    }

    function renderTodaySales() {
        const sales = TransactionHelpers.getTodaysTransactions(db.transactions)
            .filter(transaction => transaction.type === "sale");

        $("todaySales").innerHTML = sales.map(transaction =>
            `<p><b>${esc(transaction.productName)}</b> · ${transaction.qty} cigar${transaction.qty === 1 ? "" : "s"} · ${new Date(transaction.at).toLocaleTimeString()}</p>`
        ).join("") || '<p class="muted">No customer sales recorded today.</p>';
    }

    function renderDailySummary() {
        const todaysTransactions = TransactionHelpers.getTodaysTransactions(db.transactions);
        const totalForType = type => todaysTransactions
            .filter(transaction => transaction.type === type)
            .reduce((total, transaction) => total + Number(transaction.qty), 0);

        $("dailySalesTotal").textContent = totalForType("sale");
        $("dailyOwnerTotal").textContent = totalForType("owner");
    }

    function signed(transaction) {
        return transaction.delta > 0 ? `+${transaction.delta}` : String(transaction.delta);
    }

    function renderProducts() {
        const query = $("search").value.toLowerCase();
        const filter = $("stockFilter").value;
        const products = db.products.filter(product => {
            const searchText = [
                product.name,
                product.brand,
                product.barcode,
                product.sku
            ].join(" ").toLowerCase();
            return searchText.includes(query) &&
                (filter === "all" ||
                    (filter === "low" && product.qty <= product.low) ||
                    (filter === "zero" && product.qty === 0));
        });

        $("productRows").innerHTML = products.map(product => {
            const [fullBoxes, singles] = boxes(product);
            return `<tr><td><b>${esc(product.name)}</b><br><small class="muted">${esc(product.brand)}</small></td><td>${esc(product.barcode || "—")}<br>${esc(product.sku || "")}</td><td><b>${product.qty}</b> ${product.qty <= product.low ? '<span class="pill warn">LOW STOCK</span>' : ""}</td><td>${product.perBox}</td><td>${fullBoxes}</td><td>${singles}</td><td><div class="actions"><button class="secondary" data-action="edit" data-id="${esc(product.id)}">Edit</button><button class="secondary" data-action="record" data-id="${esc(product.id)}">Record</button></div></td></tr>`;
        }).join("") || '<tr><td colspan="7" class="empty">No matching products.</td></tr>';
    }

    function fillSelect() {
        const previousId = $("txProduct").value;
        $("txProduct").innerHTML = db.products.map(product =>
            `<option value="${esc(product.id)}">${esc(product.name)} (${product.qty})</option>`
        ).join("");

        if (db.products.some(product => product.id === previousId)) {
            $("txProduct").value = previousId;
        }
        preview();
    }

    function preview() {
        const type = $("txType").value;
        const adjustment = type === "adjustment";
        $("adjustmentDirectionField").classList.toggle("hidden", !adjustment);
        $("damageKindField").classList.toggle("hidden", type !== "damage");

        const product = db.products.find(item => item.id === $("txProduct").value);
        if (!product) {
            $("txPreview").textContent = "Add a product before recording transactions.";
            return;
        }

        const quantity = Number($("txQty").value) || 0;
        const delta = adjustment
            ? ($("adjustmentDirection").value === "add" ? quantity : -quantity)
            : (["restock", "return"].includes(type) ? quantity : -quantity);
        const after = product.qty + delta;
        const { boxes: fullBoxes, singles } = ProductHelpers.boxBreakdown(
            Math.max(0, after),
            product.perBox
        );
        const warning = after < 0 ? " Not enough inventory." : "";
        $("txPreview").textContent = `${product.name}: currently ${product.qty}. After this transaction: ${after}. Full boxes: ${fullBoxes}, singles: ${singles}.${warning}`;
    }

    ["txProduct", "txQty", "txType", "adjustmentDirection"].forEach(id => {
        $(id).addEventListener("input", preview);
        $(id).addEventListener("change", preview);
    });

    $("scanInput").addEventListener("keydown", event => {
        if (event.key !== "Enter") {
            return;
        }

        event.preventDefault();
        const value = $("scanInput").value.trim().toLowerCase();
        if (!value) {
            return;
        }

        const product = ProductHelpers.findByBarcode(db.products, value) ||
            db.products.find(item =>
                String(item.sku ?? "").toLowerCase() === value ||
                item.name.toLowerCase().includes(value)
            );
        if (!product) {
            alert("No matching product. Add it to the catalog first.");
            return;
        }

        $("txProduct").value = product.id;
        preview();
        $("txQty").focus();
    });

    $("saveTx").addEventListener("click", () => {
        const product = db.products.find(item => item.id === $("txProduct").value);
        const type = $("txType").value;
        const quantity = Number($("txQty").value);
        const user = $("txUser").value.trim();
        const notes = $("txNotes").value.trim();
        const damageKind = $("damageKind").value;

        if (!product) {
            alert("Select a product.");
            return;
        }
        if (!TransactionHelpers.validateQuantity(quantity)) {
            alert("Enter a whole-number quantity greater than zero.");
            return;
        }
        if (!user) {
            alert("Enter the employee or manager name.");
            return;
        }
        const requiresReason = ["damage", "move"].includes(type);
        if (requiresReason && !notes) {
            alert("A reason is required for this inventory change.");
            return;
        }
        if (type === "damage" && !damageKind) {
            alert("Select whether the inventory was damaged, lost, or stolen.");
            return;
        }

        let delta;
        if (type === "adjustment") {
            delta = $("adjustmentDirection").value === "add" ? quantity : -quantity;
        }

        const inventoryChange = delta === undefined
            ? (["restock", "return"].includes(type) ? quantity : -quantity)
            : delta;
        const confirmation = `${typeName[type]}: ${product.name}\\n` +
            `Change: ${inventoryChange > 0 ? "+" : ""}${inventoryChange} cigars\\n` +
            `New balance: ${product.qty + inventoryChange}\\n` +
            `Recorded by: ${user}`;
        if (["adjustment", "damage", "move"].includes(type) &&
            !confirm(`${confirmation}\\n\\nConfirm this inventory change?`)) {
            return;
        }

        try {
            TransactionHelpers.applyTransaction({
                products: db.products,
                transactions: db.transactions,
                productId: product.id,
                type,
                quantity,
                delta,
                user,
                notes,
                damageKind
            });
        } catch (error) {
            alert(error.message);
            return;
        }

        $("txQty").value = 1;
        $("txNotes").value = "";
        $("damageKind").value = "";
        if (save()) {
            $("txPreview").textContent = "Saved successfully.";
            alert(`Transaction saved. New quantity: ${product.qty}`);
        }
    });

    $("sellBarcode").addEventListener("input", () => {
        displaySellProduct(null);
        setSellMessage("Press Enter to look up the barcode.", false);
    });
    $("sellBarcode").addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            lookupSellBarcode();
        }
    });
    $("sellButton").addEventListener("click", () => {
        const product = db.products.find(
            item => item.id === selectedSellProductId
        );
        if (!product) {
            displaySellProduct(null);
            setSellMessage("Product not found", false);
            return;
        }

        const quantity = Number($("sellQuantity").value);
        const user = $("sellUser").value.trim();
        try {
            applyInventoryReduction(product, quantity, "sale", user);
        } catch (error) {
            setSellMessage(error.message, false);
            return;
        }

        $("sellQuantity").value = 1;
        if (save()) {
            setSellMessage(`Sale recorded. ${product.qty} cigars remain.`, true);
        }
    });

    $("ownerBarcode").addEventListener("input", () => {
        displayOwnerProduct(null);
        setOwnerUseMessage("Press Enter to look up the barcode.", false);
    });
    $("ownerBarcode").addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            lookupOwnerBarcode();
        }
    });
    $("ownerUseButton").addEventListener("click", () => {
        const product = db.products.find(
            item => item.id === selectedOwnerProductId
        );
        if (!product) {
            displayOwnerProduct(null, true);
            setOwnerUseMessage("Product not found", false);
            return;
        }

        const quantity = Number($("ownerQuantity").value);
        const user = $("ownerUser").value.trim();
        try {
            applyInventoryReduction(product, quantity, "owner", user);
        } catch (error) {
            setOwnerUseMessage(error.message, false);
            return;
        }

        $("ownerQuantity").value = 1;
        if (save()) {
            setOwnerUseMessage(`Owner use recorded. ${product.qty} cigars remain.`, true);
        }
    });

    function renderHistory() {
        const query = $("historySearch").value.toLowerCase();
        const filter = $("historyType").value;
        const transactions = db.transactions.filter(transaction => {
            const text = [
                transaction.productName,
                transaction.user,
                transaction.type,
                transaction.notes
            ].map(value => String(value ?? "")).join(" ").toLowerCase();
            return (filter === "all" || transaction.type === filter) &&
                text.includes(query);
        });

        $("historyRows").innerHTML = transactions.map(transaction =>
            `<tr><td>${new Date(transaction.at).toLocaleString()}</td><td>${esc(transaction.productName)}</td><td>${esc(typeName[transaction.type] || transaction.type)}</td><td><b>${signed(transaction)}</b></td><td>${transaction.after}</td><td>${esc(transaction.user)}</td><td>${esc(transaction.notes)}</td></tr>`
        ).join("") || '<tr><td colspan="7" class="empty">No transactions found.</td></tr>';
    }

    function renderReports() {
        const allTransactions = Array.isArray(db.transactions) ? db.transactions : [];
        const startValue = $("reportStartDate").value;
        const endValue = $("reportEndDate").value;
        const start = startValue ? new Date(`${startValue}T00:00:00`) : null;
        const end = endValue ? new Date(`${endValue}T23:59:59.999`) : null;
        const invalidRange = (start && Number.isNaN(start.getTime())) ||
            (end && Number.isNaN(end.getTime())) ||
            (start && end && start > end);
        const transactions = invalidRange
            ? []
            : allTransactions.filter(transaction => {
                const at = new Date(transaction.at);
                return !Number.isNaN(at.getTime()) &&
                    (!start || at >= start) &&
                    (!end || at <= end);
            });
        const quantity = transaction => {
            const value = Number(transaction.qty);
            if (Number.isFinite(value) && value >= 0) {
                return value;
            }
            const delta = Number(transaction.delta);
            return Number.isFinite(delta) ? Math.abs(delta) : 0;
        };
        const productName = transaction => transaction.productName ||
            db.products.find(product => product.id === transaction.productId)?.name ||
            "Unknown product";
        const groupTransactions = (items, amountFor, includeType) => {
            const groups = new Map();
            items.forEach(transaction => {
                const identity = transaction.productId || productName(transaction);
                const type = includeType ? transaction.type : "";
                const key = `${identity}\u0000${type}`;
                const current = groups.get(key) || {
                    product: productName(transaction),
                    type,
                    quantity: 0
                };
                current.quantity += amountFor(transaction);
                groups.set(key, current);
            });
            return [...groups.values()].sort((left, right) =>
                left.product.localeCompare(right.product) ||
                left.type.localeCompare(right.type)
            );
        };
        const total = items => items.reduce((sum, transaction) =>
            sum + quantity(transaction), 0);
        const sales = transactions.filter(transaction => transaction.type === "sale");
        const ownerUse = transactions.filter(transaction => transaction.type === "owner");
        const salesWithUnusableDate = allTransactions.filter(transaction =>
            transaction.type === "sale" && Number.isNaN(new Date(transaction.at).getTime())
        ).length;
        const localDateKey = date => [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");
        const dateFromKey = key => {
            const [year, month, day] = key.split("-").map(Number);
            return new Date(year, month - 1, day);
        };
        const formatDateKey = key => dateFromKey(key).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric"
        });
        const reportGrouping = ["daily", "weekly", "monthly"].includes(
            $("reportTrendGrouping").value
        ) ? $("reportTrendGrouping").value : "daily";
        const trendBucketsByKey = new Map();
        transactions.forEach(transaction => {
            if (!["sale", "owner"].includes(transaction.type)) {
                return;
            }

            const at = new Date(transaction.at);
            let key = localDateKey(at);
            if (reportGrouping === "weekly") {
                const weekStart = new Date(at.getFullYear(), at.getMonth(), at.getDate());
                weekStart.setDate(weekStart.getDate() - (weekStart.getDay() + 6) % 7);
                key = localDateKey(weekStart);
            } else if (reportGrouping === "monthly") {
                key = key.slice(0, 7);
            }

            const bucket = trendBucketsByKey.get(key) || { sales: 0, owner: 0 };
            bucket[transaction.type === "sale" ? "sales" : "owner"] += quantity(transaction);
            trendBucketsByKey.set(key, bucket);
        });
        const trendBuckets = [...trendBucketsByKey.entries()]
            .sort(([left], [right]) => left.localeCompare(right))
            .map(([key, bucket]) => {
                const date = dateFromKey(reportGrouping === "monthly" ? `${key}-01` : key);
                const label = reportGrouping === "monthly"
                    ? date.toLocaleDateString(undefined, {
                        month: "short",
                        year: "numeric"
                    })
                    : `${reportGrouping === "weekly" ? "Wk " : ""}${date.toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric"
                    })}`;
                const description = reportGrouping === "weekly"
                    ? `Week of ${formatDateKey(key)}`
                    : reportGrouping === "daily"
                        ? formatDateKey(key)
                        : label;
                return { key, label, description, ...bucket };
            });
        const restocks = transactions.filter(transaction => transaction.type === "restock");
        const adjustmentLoss = transactions.filter(transaction =>
            ["adjustment", "damage", "move"].includes(transaction.type)
        );
        const additions = transactions.filter(transaction => Number(transaction.delta) > 0);
        const removals = transactions.filter(transaction => Number(transaction.delta) < 0);
        const damage = transactions.filter(transaction => transaction.type === "damage");
        const salesByProduct = groupTransactions(sales, quantity, false);
        const ownerByProduct = groupTransactions(ownerUse, quantity, false);
        const popularProducts = [...salesByProduct]
            .filter(group => group.quantity > 0)
            .sort((left, right) =>
                right.quantity - left.quantity ||
                left.product.localeCompare(right.product)
            );
        const dailySalesByProduct = new Map();
        sales.forEach(transaction => {
            const key = localDateKey(new Date(transaction.at));
            const productKey = transaction.productId || productName(transaction);
            const products = dailySalesByProduct.get(key) || new Map();
            const current = products.get(productKey) || {
                product: productName(transaction),
                quantity: 0
            };
            current.quantity += quantity(transaction);
            products.set(productKey, current);
            dailySalesByProduct.set(key, products);
        });
        const leadingProducts = groups => {
            const highestQuantity = groups.reduce(
                (highest, group) => Math.max(highest, group.quantity),
                0
            );
            return highestQuantity
                ? groups.filter(group => group.quantity === highestQuantity)
                    .map(group => group.product)
                    .sort((left, right) => left.localeCompare(right))
                : [];
        };
        const dailyBestSellers = [...dailySalesByProduct.entries()]
            .sort(([left], [right]) => left.localeCompare(right))
            .map(([date, products]) => {
                const groups = [...products.values()];
                const highestQuantity = groups.reduce(
                    (highest, group) => Math.max(highest, group.quantity),
                    0
                );
                return {
                    date,
                    products: leadingProducts(groups),
                    quantity: highestQuantity
                };
            });
        const dayParts = [
            { id: "morning", label: "Morning (12:00 a.m.–11:59 a.m.)" },
            { id: "afternoon", label: "Afternoon (12:00–5:59 p.m.)" },
            { id: "evening", label: "Evening (6:00–11:59 p.m.)" }
        ];
        const dayPartProducts = new Map(dayParts.map(period => [period.id, new Map()]));
        let salesWithoutTime = 0;
        let salesWithTime = 0;
        sales.forEach(transaction => {
            const timestamp = typeof transaction.at === "string" ? transaction.at : "";
            const at = new Date(transaction.at);
            if (!/[T ]\d{2}:\d{2}/.test(timestamp) || Number.isNaN(at.getTime())) {
                salesWithoutTime += 1;
                return;
            }

            salesWithTime += 1;
            const period = at.getHours() < 12
                ? "morning"
                : at.getHours() < 18
                    ? "afternoon"
                    : "evening";
            const products = dayPartProducts.get(period);
            const productKey = transaction.productId || productName(transaction);
            const current = products.get(productKey) || {
                product: productName(transaction),
                quantity: 0
            };
            current.quantity += quantity(transaction);
            products.set(productKey, current);
        });
        const dayPartLeaders = dayParts.map(period => {
            const products = [...dayPartProducts.get(period.id).values()];
            return {
                ...period,
                products: leadingProducts(products),
                quantity: products.reduce(
                    (highest, group) => Math.max(highest, group.quantity),
                    0
                )
            };
        });
        const additionsByProduct = groupTransactions(
            additions,
            transaction => Math.abs(Number(transaction.delta)) || 0,
            true
        );
        const removalsByProduct = groupTransactions(
            removals,
            transaction => Math.abs(Number(transaction.delta)) || 0,
            true
        );
        const normalizedDamageKind = transaction =>
            ["damaged", "lost", "stolen"].includes(transaction.damageKind)
                ? transaction.damageKind
                : "unspecified";
        const damageTotal = kind => damage
            .filter(transaction => normalizedDamageKind(transaction) === kind)
            .reduce((sum, transaction) => sum + quantity(transaction), 0);
        const damageTotals = {
            damaged: damageTotal("damaged"),
            lost: damageTotal("lost"),
            stolen: damageTotal("stolen"),
            unspecified: damageTotal("unspecified")
        };
        const typeLabel = type => typeName[type] || type || "Unknown";
        const renderProductRows = groups => groups.map(group =>
            `<tr><td>${esc(group.product)}</td><td>${group.quantity}</td></tr>`
        ).join("") || '<tr><td colspan="2" class="empty">No transactions found.</td></tr>';
        const renderChangeRows = groups => groups.map(group =>
            `<tr><td>${esc(group.product)}</td><td>${esc(typeLabel(group.type))}</td><td>${group.quantity}</td></tr>`
        ).join("") || '<tr><td colspan="3" class="empty">No inventory changes found.</td></tr>';
        const renderTrendChart = () => {
            if (!trendBuckets.length) {
                return '<p class="empty">No customer sales or owner consumption found in this date range.</p>';
            }

            const width = 760;
            const height = 280;
            const left = 48;
            const right = 18;
            const top = 20;
            const bottom = 48;
            const plotWidth = width - left - right;
            const plotHeight = height - top - bottom;
            const maxQuantity = trendBuckets.reduce(
                (highest, bucket) => Math.max(highest, bucket.sales, bucket.owner),
                1
            );
            const points = trendBuckets.map((bucket, index) => {
                const x = trendBuckets.length === 1
                    ? left + plotWidth / 2
                    : left + index * plotWidth / (trendBuckets.length - 1);
                const salesY = top + plotHeight - bucket.sales / maxQuantity * plotHeight;
                const ownerY = top + plotHeight - bucket.owner / maxQuantity * plotHeight;
                return { ...bucket, x, salesY, ownerY };
            });
            const pathFor = key => points.map((point, index) =>
                `${index ? "L" : "M"}${point.x.toFixed(1)},${point[`${key}Y`].toFixed(1)}`
            ).join(" ");
            const labelCount = Math.min(8, points.length);
            const labelIndexes = new Set(Array.from({ length: labelCount }, (_, index) =>
                labelCount === 1
                    ? 0
                    : Math.round(index * (points.length - 1) / (labelCount - 1))
            ));
            const trendDescription = `Customer sales and owner consumption, in individual cigars, grouped ${reportGrouping}.`;
            return `<svg class="analytics-line-chart" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="reportTrendTitle reportTrendDescription" preserveAspectRatio="xMidYMid meet">
                <title id="reportTrendTitle">Customer sales versus owner consumption</title>
                <desc id="reportTrendDescription">${esc(trendDescription)}</desc>
                <line class="chart-axis" x1="${left}" y1="${top + plotHeight}" x2="${width - right}" y2="${top + plotHeight}"></line>
                <line class="chart-grid" x1="${left}" y1="${top}" x2="${width - right}" y2="${top}"></line>
                <text class="chart-label" x="${left - 8}" y="${top + 4}" text-anchor="end">${maxQuantity}</text>
                <text class="chart-label" x="${left - 8}" y="${top + plotHeight + 4}" text-anchor="end">0</text>
                <path class="sales-line" d="${pathFor("sales")}"></path>
                <path class="owner-line" d="${pathFor("owner")}"></path>
                ${points.map(point => `<circle class="sales-point" cx="${point.x.toFixed(1)}" cy="${point.salesY.toFixed(1)}" r="4" data-period="${esc(point.key)}" data-quantity="${point.sales}"><title>${esc(point.description)}: customer sales ${point.sales} cigars</title></circle><circle class="owner-point" cx="${point.x.toFixed(1)}" cy="${point.ownerY.toFixed(1)}" r="4" data-period="${esc(point.key)}" data-quantity="${point.owner}"><title>${esc(point.description)}: owner consumption ${point.owner} cigars</title></circle>`).join("")}
                ${points.filter((_, index) => labelIndexes.has(index)).map(point =>
                    `<text class="chart-label" x="${point.x.toFixed(1)}" y="${height - 12}" text-anchor="middle">${esc(point.label)}</text>`
                ).join("")}
            </svg>`;
        };
        const damageKindLabel = kind => ({
            damaged: "Damaged",
            lost: "Lost",
            stolen: "Stolen",
            unspecified: "Unspecified (legacy)"
        }[kind] || "Unspecified (legacy)");

        $("rSales").textContent = total(sales);
        $("rOwner").textContent = total(ownerUse);
        $("rRestock").textContent = total(restocks);
        $("rAdjust").textContent = total(adjustmentLoss);
        $("rAdditions").textContent = additions.reduce(
            (sum, transaction) => sum + Number(transaction.delta), 0
        );
        $("rRemovals").textContent = removals.reduce(
            (sum, transaction) => sum + Math.abs(Number(transaction.delta)), 0
        );
        $("reportSalesRows").innerHTML = renderProductRows(salesByProduct);
        $("reportOwnerRows").innerHTML = renderProductRows(ownerByProduct);
        $("reportAdditionRows").innerHTML = renderChangeRows(additionsByProduct);
        $("reportRemovalRows").innerHTML = renderChangeRows(removalsByProduct);
        $("reportTrendChart").innerHTML = renderTrendChart();
        const maxPopularQuantity = popularProducts.reduce(
            (highest, group) => Math.max(highest, group.quantity),
            1
        );
        $("reportPopularRows").innerHTML = popularProducts.map(group =>
            `<div class="analytics-bar-row" role="listitem" data-product="${esc(group.product)}" data-quantity="${group.quantity}"><span class="analytics-bar-name">${esc(group.product)}</span><span class="analytics-bar-track"><span class="analytics-bar-fill" style="width:${(group.quantity / maxPopularQuantity * 100).toFixed(2)}%"></span></span><strong>${group.quantity}</strong></div>`
        ).join("") || '<div class="empty" role="listitem">No customer sales found in this date range.</div>';
        const mostPopularProduct = popularProducts[0];
        $("reportPopularProduct").textContent = mostPopularProduct
            ? mostPopularProduct.product
            : "—";
        $("reportPopularQuantity").textContent = mostPopularProduct
            ? `${mostPopularProduct.quantity} individual cigars sold`
            : "No customer sales in this date range.";
        const dailyBestRows = dailyBestSellers.map(day => {
            const names = day.products.map(esc).join(", ");
            return `<tr data-date="${esc(day.date)}" data-quantity="${day.quantity}" data-products="${esc(day.products.join("|"))}" data-kind="date"><td>Date</td><td>${esc(formatDateKey(day.date))}</td><td>${names}${day.products.length > 1 ? " (tie)" : ""}</td><td>${day.quantity}</td></tr>`;
        }).join("") || '<tr><td colspan="4" class="empty">No customer sales found by date in this range.</td></tr>';
        const dayPartRows = dayPartLeaders.map(period =>
            `<tr data-period="${period.id}" data-quantity="${period.quantity}" data-products="${esc(period.products.join("|"))}" data-kind="time-of-day"><td>Time of day</td><td>${esc(period.label)}</td><td>${period.products.length
                ? `${period.products.map(esc).join(", ")}${period.products.length > 1 ? " (tie)" : ""}`
                : "No customer sales"}</td><td>${period.quantity || "—"}</td></tr>`
        ).join("");
        $("reportBestSellerRows").innerHTML = `${dailyBestRows}${dayPartRows}`;
        $("reportDayPartStatus").textContent = salesWithTime === 0
            ? sales.length
                ? `No usable time-of-day data for customer sales in this date range. Date-only or invalid-time sales are excluded; no time periods were inferred.${salesWithUnusableDate
                    ? ` ${salesWithUnusableDate} sale${salesWithUnusableDate === 1 ? "" : "s"} with missing or invalid timestamps could not be placed in this date range.`
                    : ""}`
                : salesWithUnusableDate
                    ? `${salesWithUnusableDate} customer sale${salesWithUnusableDate === 1 ? " has" : "s have"} missing or invalid timestamps and could not be placed in this date range or a daypart. No time periods were inferred.`
                    : "No customer sales found in this date range."
            : `Time periods use local transaction time.${salesWithoutTime
                ? ` ${salesWithoutTime} sale${salesWithoutTime === 1 ? "" : "s"} without a valid time of day excluded.`
                : ""}${salesWithUnusableDate
                    ? ` ${salesWithUnusableDate} sale${salesWithUnusableDate === 1 ? "" : "s"} with missing or invalid timestamps could not be placed in this date range.`
                    : ""}`;
        $("rDamaged").textContent = damageTotals.damaged;
        $("rLost").textContent = damageTotals.lost;
        $("rStolen").textContent = damageTotals.stolen;
        $("rUnspecifiedDamage").textContent = damageTotals.unspecified;
        $("reportDamageRows").innerHTML = damage.map(transaction => {
            const kind = normalizedDamageKind(transaction);
            const at = new Date(transaction.at);
            const date = Number.isNaN(at.getTime()) ? "Unknown date" : at.toLocaleString();
            const notes = String(transaction.notes ?? "").trim() || "No reason recorded";
            return `<tr><td>${damageKindLabel(kind)}</td><td>${esc(productName(transaction))}</td><td>${quantity(transaction)}</td><td>${esc(notes)}</td><td>${esc(transaction.user)}</td><td>${esc(date)}</td></tr>`;
        }).join("") || '<tr><td colspan="6" class="empty">No damaged, lost, or stolen inventory found.</td></tr>';
        $("productReport").innerHTML = db.products.map(product => {
            const productTransactions = transactions.filter(
                transaction => transaction.productId === product.id
            );
            const productSales = total(productTransactions.filter(
                transaction => transaction.type === "sale"
            ));
            const productOwnerUse = total(productTransactions.filter(
                transaction => transaction.type === "owner"
            ));
            return `<tr><td>${esc(product.name)}</td><td>${product.qty}</td><td>${productSales}</td><td>${productOwnerUse}</td><td>${productTransactions.length}</td></tr>`;
        }).join("") || '<tr><td colspan="5" class="empty">No products.</td></tr>';

        const exportButton = $("exportReport");
        exportButton.disabled = Boolean(invalidRange);
        $("reportStatus").textContent = invalidRange
            ? "Start date must be on or before end date."
            : transactions.length
                ? `${transactions.length} transaction${transactions.length === 1 ? "" : "s"} in this date range.`
                : allTransactions.length
                    ? "No transactions found in this date range."
                    : "No transaction history is available.";
        return {
            invalidRange: Boolean(invalidRange),
            transactions,
            salesByProduct,
            ownerByProduct,
            additionsByProduct,
            removalsByProduct,
            damageTotals,
            salesTotal: total(sales),
            ownerTotal: total(ownerUse),
            restockTotal: total(restocks),
            adjustmentTotal: total(adjustmentLoss),
            additionsTotal: additions.reduce(
                (sum, transaction) => sum + Number(transaction.delta), 0
            ),
            removalsTotal: removals.reduce(
                (sum, transaction) => sum + Math.abs(Number(transaction.delta)), 0
            ),
            damageKindLabel
        };
    }

    $("search").addEventListener("input", renderProducts);
    $("stockFilter").addEventListener("change", renderProducts);
    $("historySearch").addEventListener("input", renderHistory);
    $("historyType").addEventListener("change", renderHistory);
    $("reportStartDate").addEventListener("input", renderReports);
    $("reportEndDate").addEventListener("input", renderReports);
    $("reportStartDate").addEventListener("change", renderReports);
    $("reportEndDate").addEventListener("change", renderReports);
    $("reportTrendGrouping").addEventListener("change", renderReports);

    function openProduct(product) {
        $("productForm").reset();
        $("editId").value = product ? product.id : "";
        $("dialogTitle").textContent = product ? "Edit product" : "Add product";
        $("pName").value = product ? product.name : "";
        $("pBrand").value = product ? product.brand : "";
        $("pBarcode").value = product ? product.barcode : "";
        $("pQty").value = product ? product.qty : 0;
        $("pBox").value = product ? product.perBox : 20;
        $("pLow").value = product ? product.low : 5;
        $("pSku").value = product ? product.sku : "";
        $("pUser").value = "";
        $("productDialog").showModal();
    }

    function quickTx(id) {
        go("transaction");
        $("txProduct").value = id;
        preview();
    }

    $("productRows").addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");
        if (!button) {
            return;
        }
        const product = db.products.find(item => item.id === button.dataset.id);
        if (!product) {
            return;
        }
        if (button.dataset.action === "edit") {
            openProduct(product);
        } else if (button.dataset.action === "record") {
            quickTx(product.id);
        }
    });
    $("addProductBtn").addEventListener("click", () => openProduct());
    $("cancelProduct").addEventListener("click", () => $("productDialog").close());

    $("productForm").addEventListener("submit", event => {
        event.preventDefault();
        const id = $("editId").value;
        let product;
        try {
            product = ProductHelpers.createProduct({
                id,
                name: $("pName").value,
                brand: $("pBrand").value,
                barcode: $("pBarcode").value,
                qty: $("pQty").value,
                perBox: $("pBox").value,
                low: $("pLow").value,
                sku: $("pSku").value
            });
        } catch (error) {
            alert(error.message);
            return;
        }

        const duplicate = ProductHelpers.hasDuplicateIdentifier(
            db.products,
            product,
            id
        );
        if (duplicate) {
            alert("That barcode or SKU is already assigned.");
            return;
        }

        if (id) {
            const existing = db.products.find(item => item.id === id);
            if (!existing) {
                alert("The product being edited could not be found.");
                return;
            }
            const difference = product.qty - existing.qty;
            if (difference !== 0) {
                const user = $("pUser").value.trim();
                if (!user) {
                    alert("Enter the employee or manager name for the quantity change.");
                    return;
                }
                try {
                    TransactionHelpers.applyTransaction({
                        products: db.products,
                        transactions: db.transactions,
                        productId: id,
                        type: "adjustment",
                        quantity: Math.abs(difference),
                        delta: difference,
                        user,
                        notes: "Quantity changed while editing product"
                    });
                } catch (error) {
                    alert(error.message);
                    return;
                }
            }
            db.products = db.products.map(item => item.id === id ? product : item);
        } else {
            db.products.push(product);
        }

        $("productDialog").close();
        save();
    });

    function csv(rows, filenamePrefix = "stogies-inventory") {
        const text = rows.map(row =>
            row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")
        ).join("\r\n");
        const link = document.createElement("a");
        const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
        link.href = url;
        link.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
    }

    $("exportProducts").addEventListener("click", () => {
        csv([
            ["Product", "Brand", "Barcode", "SKU", "Quantity", "Cigars per box", "Full boxes", "Singles", "Low stock"],
            ...db.products.map(product => [
                product.name,
                product.brand,
                product.barcode,
                product.sku,
                product.qty,
                product.perBox,
                ...boxes(product),
                product.low
            ])
        ]);
    });
    $("exportHistory").addEventListener("click", () => {
        csv([
            ["Date", "Product", "Type", "Change", "Balance", "User", "Notes"],
            ...db.transactions.map(transaction => [
                transaction.at,
                transaction.productName,
                typeName[transaction.type] || transaction.type,
                transaction.delta,
                transaction.after,
                transaction.user,
                transaction.notes
            ])
        ]);
    });
    $("exportReport").addEventListener("click", () => {
        const report = renderReports();
        if (report.invalidRange) {
            return;
        }

        const rows = [[
            "Report section",
            "Date / time",
            "Product",
            "Transaction type",
            "Damage subtype",
            "Quantity (cigars)",
            "Inventory change (cigars)",
            "User",
            "Reason"
        ], [
            "Customer sales total", "", "", "", "", report.salesTotal, "", "", ""
        ], ...report.salesByProduct.map(group => [
            "Customer sales by product", "", group.product, "Customer sale",
            "", group.quantity, "", "", ""
        ]), [
            "Owner consumption total", "", "", "", "", report.ownerTotal, "", "", ""
        ], ...report.ownerByProduct.map(group => [
            "Owner consumption by product", "", group.product, "Owner consumption",
            "", group.quantity, "", "", ""
        ]), [
            "Inventory additions total", "", "", "", "", report.additionsTotal, "", "", ""
        ], ...report.additionsByProduct.map(group => [
            "Inventory additions by product and type", "", group.product,
            typeName[group.type] || group.type, "", group.quantity, group.quantity, "", ""
        ]), [
            "Inventory removals total", "", "", "", "", report.removalsTotal, "", "", ""
        ], ...report.removalsByProduct.map(group => [
            "Inventory removals by product and type", "", group.product,
            typeName[group.type] || group.type, "", group.quantity, -group.quantity, "", ""
        ]), [
            "Damaged inventory total", "", "", "", "Damaged",
            report.damageTotals.damaged, "", "", ""
        ], [
            "Lost inventory total", "", "", "", "Lost",
            report.damageTotals.lost, "", "", ""
        ], [
            "Stolen inventory total", "", "", "", "Stolen",
            report.damageTotals.stolen, "", "", ""
        ], [
            "Unspecified legacy damage total", "", "", "", "Unspecified (legacy)",
            report.damageTotals.unspecified, "", "", ""
        ], ...report.transactions.map(transaction => [
            "Filtered transaction",
            transaction.at,
            transaction.productName || "Unknown product",
            typeName[transaction.type] || transaction.type,
            transaction.type === "damage"
                ? report.damageKindLabel(transaction.damageKind || "unspecified")
                : "",
            Number(transaction.qty) || Math.abs(Number(transaction.delta)) || 0,
            Number(transaction.delta) || 0,
            transaction.user || "",
            transaction.notes || ""
        ])];

        csv(rows, "stogies-report");
    });
    $("backup").addEventListener("click", () => {
        const link = document.createElement("a");
        const url = URL.createObjectURL(new Blob(
            [JSON.stringify(db, null, 2)],
            { type: "application/json" }
        ));
        link.href = url;
        link.download = `stogies-backup-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
    });
    $("restoreBtn").addEventListener("click", () => $("restoreFile").click());
    $("restoreFile").addEventListener("change", async event => {
        const file = event.target.files[0];
        if (!file) {
            return;
        }

        let restored;
        try {
            restored = validateDatabase(JSON.parse(await file.text()));
        } catch (error) {
            console.error("Could not restore backup:", error);
            alert(`Invalid backup file: ${error.message}`);
            event.target.value = "";
            return;
        }

        db = restored;
        if (save()) {
            alert("Backup restored.");
        }
        event.target.value = "";
    });
    $("reset").addEventListener("click", () => {
        if (confirm("Reset all demo products and transactions? Export a backup first if needed.")) {
            db = cloneSeed();
            save();
        }
    });

    render();
})();
