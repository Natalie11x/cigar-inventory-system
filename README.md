# Stogies of Sikeston – Cigar Inventory Tracker

## Project Overview

The Stogies of Sikeston Cigar Inventory Tracker is a software development project created for CS445. Its purpose is to improve inventory tracking and management for a cigar shop.

The application helps track cigar inventory, customer sales, owner consumption, and stock levels. It is designed as a companion application for the shop's Clover Station POS system.

**Project Status:** Development Prototype

## Problem Statement

Traditional inventory tracking can make it difficult to determine how many cigars are available, how many have been sold, and how many have been consumed by the owner.

This project provides a centralized inventory tracking application to improve accuracy and visibility.

## Features Implemented

### Slice 1 – Scan and Sell
- Search for products using barcodes.
- Display product names and available inventory.
- Record customer sales.
- Validate sale quantities.
- Prevent sales exceeding available inventory.
- Display today's customer sales.

### Slice 2 – Owner Use
- Record cigars consumed by the owner.
- Keep owner consumption separate from customer sales.
- Update inventory after owner consumption.
- Display separate daily totals.
- Display full boxes and individual cigars.
- Show low-stock warnings.

### Slice 4 – Inventory Reports
- Filter reports by inclusive start and end dates.
- Show customer sales and owner consumption by product and overall.
- Show inventory additions and removals from transaction changes.
- Report damaged, lost, and stolen cigars with reasons; older entries without a subtype are marked unspecified.
- Export the currently filtered report as CSV.
- Report cigar quantities only; product sales prices are not tracked.

## Technology Used

- HTML
- CSS
- JavaScript
- Visual Studio Code
- Git and GitHub
- Browser localStorage
- Node.js built-in test runner

## Project Structure

- `index.html` – Application interface and layout.
- `app.js` – Application logic and user interface behavior.
- `product.js` – Product validation, barcode lookup, and box calculations.
- `transactions.js` – Inventory transactions and quantity validation.
- `.github/copilot-instructions.md` – AI development instructions.
- `test/scan-and-sell.test.js` – Automated acceptance tests.

## Running the Application

1. Download or clone this repository.
2. Open the project folder.
3. Open `index.html` in a web browser.
4. Use the sample inventory to explore the application.

## Testing

The project includes automated acceptance tests for the implemented slices and transaction validation rules.

- Slice 1: AC-S1 through AC-S5.
- Slice 2: AC-O1 through AC-O5.
- Slice 4 reports: AC-R1 through AC-R9.
- Transaction validation: TV-1 through TV-8.

To run the tests, open a terminal in the project directory and execute:

`node --test`

## Current Limitations

This is a standalone development prototype.

- Inventory is stored in the browser's localStorage.
- Data is not automatically synchronized between devices.
- Clover POS integration has not been implemented.
- Secure authentication and centralized backend storage are future requirements.

The application is not yet approved for use as the shop's official inventory system.

## Future Development

- Clover Station POS integration.
- Secure user authentication.
- Centralized database storage.
- Inventory synchronization across devices.
- Additional reporting and inventory management features.

## Project Purpose

This project demonstrates the application of software engineering principles, requirements analysis, system design, implementation, and software testing for CS445.
