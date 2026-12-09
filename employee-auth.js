(function (global) {
    "use strict";

    const PIN_LENGTH = 4;
    const DEFAULT_ITERATIONS = 600000;
    const PERMISSIONS = Object.freeze([
        { id: "makeSales", label: "Make customer sales", group: "Sales" },
        { id: "lookupProducts", label: "Scan barcodes and look up products", group: "Sales" },
        { id: "viewInventory", label: "View inventory", group: "Sales" },
        { id: "recordOwnerUse", label: "Record owner consumption", group: "Owner consumption" },
        { id: "addInventory", label: "Add inventory", group: "Inventory" },
        { id: "removeInventory", label: "Remove inventory", group: "Inventory" },
        { id: "recordDamage", label: "Record damaged, lost, or stolen cigars", group: "Inventory" },
        { id: "inventoryCorrections", label: "Make inventory corrections", group: "Inventory" },
        { id: "transferInventory", label: "Transfer inventory", group: "Inventory" },
        { id: "addProducts", label: "Add products", group: "Products" },
        { id: "editProducts", label: "Edit products", group: "Products" },
        { id: "deactivateProducts", label: "Deactivate products", group: "Products" },
        { id: "viewReports", label: "View reports and analytics", group: "Reports" },
        { id: "exportCsv", label: "Export CSV reports", group: "Reports" },
        { id: "viewHistory", label: "View transaction history", group: "History" },
        { id: "manageEmployees", label: "Manage employees", group: "Employee management" },
        { id: "changeEmployeePins", label: "Change employee PINs", group: "Employee management" },
        { id: "changeEmployeePermissions", label: "Change employee permissions", group: "Employee management" },
        { id: "accessSettings", label: "Access application settings", group: "Administration" }
    ]);
    const permissionIds = PERMISSIONS.map(permission => permission.id);
    const hexPattern = /^[0-9a-f]+$/i;

    function validatePin(pin) {
        return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(String(pin ?? ""));
    }

    function bytesToHex(bytes) {
        return [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
    }

    function hexToBytes(value) {
        if (typeof value !== "string" || value.length % 2 !== 0 || !hexPattern.test(value)) {
            throw new Error("PIN credential data is invalid.");
        }

        return Uint8Array.from(value.match(/.{2}/g), pair => parseInt(pair, 16));
    }

    function cryptoProvider() {
        if (!global.crypto || !global.crypto.subtle ||
            typeof global.crypto.getRandomValues !== "function") {
            throw new Error("Secure PIN hashing is unavailable. Open the app through localhost or HTTPS.");
        }

        return global.crypto;
    }

    async function derivePinHash(pin, salt, iterations) {
        const provider = cryptoProvider();
        const encoder = new TextEncoder();
        const key = await provider.subtle.importKey(
            "raw",
            encoder.encode(pin),
            "PBKDF2",
            false,
            ["deriveBits"]
        );
        const derived = await provider.subtle.deriveBits({
            name: "PBKDF2",
            salt,
            iterations,
            hash: "SHA-256"
        }, key, 256);
        return new Uint8Array(derived);
    }

    async function createPinCredential(pin) {
        if (!validatePin(pin)) {
            throw new Error(`PIN must contain exactly ${PIN_LENGTH} digits.`);
        }

        const salt = cryptoProvider().getRandomValues(new Uint8Array(16));
        const hash = await derivePinHash(pin, salt, DEFAULT_ITERATIONS);
        return {
            algorithm: "PBKDF2-SHA-256",
            iterations: DEFAULT_ITERATIONS,
            salt: bytesToHex(salt),
            hash: bytesToHex(hash)
        };
    }

    async function verifyPin(pin, credential) {
        if (!validatePin(pin) || !credential ||
            credential.algorithm !== "PBKDF2-SHA-256" ||
            credential.iterations !== DEFAULT_ITERATIONS ||
            typeof credential.salt !== "string" ||
            typeof credential.hash !== "string") {
            return false;
        }

        const expected = hexToBytes(credential.hash);
        const actual = await derivePinHash(
            pin,
            hexToBytes(credential.salt),
            credential.iterations
        );
        if (actual.length !== expected.length) {
            return false;
        }

        let difference = 0;
        for (let index = 0; index < actual.length; index += 1) {
            difference |= actual[index] ^ expected[index];
        }
        return difference === 0;
    }

    function emptyPermissions() {
        return Object.fromEntries(permissionIds.map(id => [id, false]));
    }

    function validateEmployee(employee) {
        if (!employee || typeof employee.id !== "string" || !employee.id ||
            typeof employee.name !== "string" || !employee.name.trim() ||
            typeof employee.active !== "boolean" ||
            typeof employee.isMainAdmin !== "boolean" ||
            !employee.pin || employee.pin.algorithm !== "PBKDF2-SHA-256" ||
            employee.pin.iterations !== DEFAULT_ITERATIONS ||
            typeof employee.pin.salt !== "string" ||
            employee.pin.salt.length !== 32 ||
            !hexPattern.test(employee.pin.salt) ||
            typeof employee.pin.hash !== "string" ||
            employee.pin.hash.length !== 64 ||
            !hexPattern.test(employee.pin.hash) ||
            !employee.permissions || typeof employee.permissions !== "object") {
            throw new Error("An employee record is invalid.");
        }

        if (permissionIds.some(id => typeof employee.permissions[id] !== "boolean")) {
            throw new Error("An employee permission record is invalid.");
        }
        return true;
    }

    function hasPermission(employee, permission) {
        return Boolean(employee && (
            employee.isMainAdmin === true ||
            employee.permissions[permission] === true
        ));
    }

    global.EmployeeAuth = Object.freeze({
        PIN_LENGTH,
        DEFAULT_ITERATIONS,
        PERMISSIONS,
        emptyPermissions,
        validatePin,
        createPinCredential,
        verifyPin,
        validateEmployee,
        hasPermission
    });
})(window);
