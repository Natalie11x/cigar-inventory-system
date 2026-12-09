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
        if (!data || !Array.isArray(data.products) || !Array.isArray(data.transactions)) {
            throw new Error("Backup must contain products and transactions arrays.");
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
                notes
            });
        } catch (error) {
            alert(error.message);
            return;
        }

        $("txQty").value = 1;
        $("txNotes").value = "";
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
        const sum = type => db.transactions
            .filter(transaction => transaction.type === type)
            .reduce((total, transaction) => total + Number(transaction.qty), 0);
        $("rSales").textContent = sum("sale");
        $("rOwner").textContent = sum("owner");
        $("rRestock").textContent = sum("restock");
        $("rAdjust").textContent = sum("adjustment") + sum("damage") + sum("move");
        $("productReport").innerHTML = db.products.map(product => {
            const transactions = db.transactions.filter(
                transaction => transaction.productId === product.id
            );
            const sales = transactions
                .filter(transaction => transaction.type === "sale")
                .reduce((total, transaction) => total + Number(transaction.qty), 0);
            const ownerUse = transactions
                .filter(transaction => transaction.type === "owner")
                .reduce((total, transaction) => total + Number(transaction.qty), 0);
            return `<p><b>${esc(product.name)}</b><br><small class="muted">${product.qty} on hand · ${sales} sold · ${ownerUse} owner use · ${transactions.length} transactions</small></p>`;
        }).join("") || "<p>No products.</p>";
    }

    $("search").addEventListener("input", renderProducts);
    $("stockFilter").addEventListener("change", renderProducts);
    $("historySearch").addEventListener("input", renderHistory);
    $("historyType").addEventListener("change", renderHistory);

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

    function csv(rows) {
        const text = rows.map(row =>
            row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")
        ).join("\r\n");
        const link = document.createElement("a");
        const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
        link.href = url;
        link.download = `stogies-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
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
