
# Stogies of Sikeston Cigar Inventory Tracker

## Project Purpose
Build an inventory tracking application for Stogies of Sikeston.
The system tracks cigar products, customer sales, owner consumption,
inventory quantities, and daily reports.

## Stack
- Node.js
- CommonJS modules
- HTML, CSS, and JavaScript interface
- Existing browser prototype uses localStorage
- Node.js built-in test runner: node --test
- Do not introduce a new framework or database without approval.

## Existing Files
- index.html: Main application interface.
- app.js: Application functionality.
- product.js: Product lookup and box calculations.
- transactions.js: Inventory transactions.

Inspect existing code before making changes.
Do not create duplicate functions or overwrite working features.

## Inventory Rules
- Every stock change must go through applyTransaction.
- Reuse validateQuantity.
- Inventory must never become negative.
- Invalid quantities must display an error.
- Owner consumption must be separate from customer sales.
- Preserve existing inventory functionality.

## Slice 1: Scan and Sell
Requirements: FR-2, FR-7

Create a Sell screen containing:
- Barcode input.
- Product name.
- Available stock.
- Quantity field.
- Sell button.
- Today's sales list.

Acceptance Criteria:

AC-S1: A known barcode displays the product name and stock.

AC-S2: Selling 2 from 10 leaves 8 and records the sale
in today's sales.

AC-S3: Selling 3 with only 2 in stock is refused.
Inventory remains 2.

AC-S4: Zero, negative, and invalid quantities are refused
with an error message.

AC-S5: Unknown barcodes display "Product not found".
Inventory must not change.

## Slice 2: Owner Use and Stock View
Requirements: FR-10, FR-12, FR-15, FR-16

Create:
- Owner Use form.
- Stock page.
- Daily summary.

Acceptance Criteria:

AC-O1: Owner taking 1 cigar reduces inventory by 1
and records it under owner use, not sales.

AC-O2: Owner cannot take more than available stock.

AC-O3: 47 cigars with 20 per box displays
2 full boxes and 7 singles.

AC-O4: Daily summary shows customer sales and owner
consumption as separate totals.

AC-O5: Products at or below their reorder threshold
display a LOW STOCK warning.

## Product Requirements
- Products must have names and unique barcodes.
- Track total individual cigars.
- Track box size.
- Calculate full boxes and remaining singles.
- Support product lookup by barcode.

## Interface Requirements
- Professional Stogies of Sikeston appearance.
- Easy-to-use navigation.
- Responsive computer and iPad layout.
- Large buttons and readable text.
- Preserve existing dashboard and screens.

## Testing Requirements
- Use node --test.
- Preserve all existing tests.
- Name new tests using their acceptance criteria IDs.
- Use Arrange, Act, Assert.
- Never delete or weaken tests to make them pass.
- Run all tests after changes.
- Identify manual tests that cannot be automated.

## Development Instructions
- Read this file before every change.
- Examine existing code before editing.
- Plan each development slice before coding.
- Do not rewrite working inventory functions unnecessarily.
- Ask before making changes when requirements are unclear.
- Explain changes and identify files modified.

## Future Clover Integration
Clover POS is the intended shop POS platform.
Do not claim the application is connected to Clover.
Wait for authorized access and API information before
implementing Clover integration.
