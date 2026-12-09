# Stogies of Sikeston – Cigar Inventory Tracker

**CS445 Software Engineering Project**  
**Project Status:** Development Prototype  
**Repository:** [Natalie11x/cigar-inventory-system](https://github.com/Natalie11x/cigar-inventory-system)

---

## 1. Project Overview

The Stogies of Sikeston Cigar Inventory Tracker is a software engineering project developed to improve inventory tracking and management for a cigar shop.

The application is designed as a companion to the shop's Clover Station point-of-sale (POS) system. Its purpose is to provide a clear record of cigar inventory, customer sales, owner consumption, and inventory adjustments.

The system tracks inventory at both the individual cigar and full-box levels. It also maintains transaction history so inventory changes can be reviewed.

**Important:** This is currently a standalone development prototype. It is not connected to Clover and is not approved for use as the shop's official inventory system.

## 2. Problem Statement

Traditional inventory tracking can make it difficult to determine:

- How many individual cigars are currently available.
- How many complete boxes can be sold.
- Which cigars have been sold to customers.
- Which cigars have been consumed by the owner.
- Whether inventory has been damaged, lost, stolen, or manually adjusted.
- Who made an inventory change and why.

This project addresses these problems by providing a centralized interface for recording inventory activity and calculating available stock.

## 3. Project Objectives

The primary objectives are to:

1. Track cigar products and available quantities.
2. Support barcode-based product lookup.
3. Record customer sales separately from owner consumption.
4. Calculate complete boxes and remaining individual cigars.
5. Allow products to be added and edited.
6. Record inventory adjustments with appropriate explanations.
7. Prevent inventory quantities from becoming negative.
8. Maintain a searchable transaction history.
9. Provide inventory summaries and low-stock warnings.
10. Prepare the application for future Clover POS integration.

## 4. Implemented Features

### Slice 1 – Barcode Lookup and Customer Sales

- Search for products using a barcode.
- Display product names and available inventory.
- Record customer sales.
- Validate sale quantities.
- Prevent sales that exceed available inventory.
- Display daily customer sales.
- Record the employee responsible for a sale.

### Slice 2 – Owner Consumption and Inventory Overview

- Record cigars consumed by the owner.
- Keep owner consumption separate from customer sales.
- Deduct owner consumption from available inventory.
- Display separate customer sales and owner consumption totals.
- Calculate complete boxes and remaining individual cigars.
- Display low-stock warnings.

### Slice 3 – Product Management and Inventory Adjustments

- Add new cigar products.
- Edit existing product information.
- Store product names, brands, barcodes, SKUs, quantities, and box sizes.
- Record inventory adjustments.
- Record damaged, lost, or stolen inventory.
- Support inventory transfers.
- Require reasons for damaged, lost, stolen, and transfer transactions.
- Allow routine inventory corrections without requiring a reason.
- Require an employee or user name for transactions.
- Record transaction dates and times.
- Preserve transaction history.
- Confirm inventory changes before saving.
- Prevent inventory from becoming negative.

### Slice 4 – Inventory Reports

- Filter transaction reports using inclusive start and end dates.
- Summarize customer sales by product and overall.
- Summarize owner consumption by product and overall.
- Show inventory additions and removals.
- Report damaged, lost, and stolen inventory quantities with their recorded reasons.
- Export the currently filtered report, including transaction details, to CSV.

### Slice 5: Reports Analytics and Sales Trends

- Present the analytics together in one Cigar Sales Analytics dashboard using the shared date range.
- Use the existing inclusive date filters and actual transaction history for all analytics; no sample or estimated transactions are added.
- Show customer cigars sold and owner cigars consumed as separate lines, grouped daily, weekly, or monthly.
- Rank popular products by individual cigars sold using customer sales only; owner use and non-sale inventory transactions are excluded.
- Show the best-selling cigar and quantity for each date in the selected period.
- Show the best-selling products by time of day using local transaction timestamps:
  - Morning: 12:00 a.m.–11:59 a.m.
  - Afternoon: 12:00 p.m.–5:59 p.m.
  - Evening: 6:00 p.m.–11:59 p.m.
- Show tied leaders and clear empty states when the selected period has no matching sales.
- Do not infer a daypart from date-only timestamps. Explain when missing or invalid timestamps cannot be placed in the selected period or when there is insufficient time-of-day data.
- Report cigar quantities, not sales dollars.

### Transaction Reason Rules

| Transaction type | Reason required |
|---|---|
| Customer sale | No |
| Owner consumption | No |
| Routine inventory correction | Optional |
| Damaged inventory | Yes |
| Lost or stolen inventory | Yes |
| Inventory transfer | Yes |

Employee/user identification and transaction date/time are recorded for every transaction.

## 5. Inventory Calculations

The system tracks inventory as individual cigars and calculates complete boxes.

**Calculation:**

- Complete boxes = Total cigars divided by cigars per box, rounded down.
- Remaining singles = Total cigars modulo cigars per box.

**Example:**

If a product has 53 cigars and 20 cigars per box:

| Inventory measurement | Result |
|---|---:|
| Total cigars | 53 |
| Cigars per box | 20 |
| Complete boxes | 2 |
| Remaining singles | 13 |

The system uses these calculations to show how much inventory is available as complete boxes and individual cigars.

## 6. Technology and Tools

| Technology | Purpose |
|---|---|
| HTML | Application structure |
| CSS | User interface and responsive styling |
| JavaScript | Application functionality |
| Node.js | Automated testing environment |
| Node.js built-in test runner | Automated tests |
| Visual Studio Code | Development environment |
| Git | Version control |
| GitHub | Source code repository |
| GitHub Copilot | AI-assisted development |

**Data storage:** Browser localStorage.

## 7. Project Structure

```text
cigar-inventory-system/
│
├── .github/
│   └── copilot-instructions.md
│
├── test/
│   └── scan-and-sell.test.js
│
├── index.html
├── app.js
├── product.js
├── transactions.js
└── README.md
```

### Main Files

- `index.html` – Application interface and layout.
- `app.js` – Application logic and user interface behavior.
- `product.js` – Product lookup, barcode handling, and box calculations.
- `transactions.js` – Transaction processing, quantity validation, and inventory updates.
- `test/scan-and-sell.test.js` – Automated application tests.
- `.github/copilot-instructions.md` – Project requirements and development instructions.

## 8. Installation and Running the Application

### Requirements

- A computer with a modern web browser.
- Git, if cloning the repository.
- Node.js, if running automated tests.

### Run the Application

1. Clone or download the GitHub repository.
2. Extract the project if downloaded as a ZIP file.
3. Open the project folder.
4. Open `index.html` in a web browser.
5. Use the sample inventory to explore the application.

### Clone Using Git

```bash
git clone https://github.com/Natalie11x/cigar-inventory-system.git
```

### Run Automated Tests

Open a terminal in the project directory and execute:

```bash
node --test
```

## 9. Testing and Validation

Automated tests are used to verify inventory rules and application behavior.

**Latest reported automated test result: 33 passed, 0 failed.**

### Testing Coverage

- Barcode lookup.
- Customer sales.
- Quantity validation.
- Prevention of negative inventory.
- Owner consumption.
- Inventory calculations.
- Product and inventory operations.
- Transaction validation.
- Employee/user name requirements.
- Transaction reason requirements.
- Inclusive report date filtering and empty report ranges.
- Daily, weekly, and monthly sales-versus-owner-consumption trend totals.
- Customer-sales-only product popularity rankings and best-selling products by date.
- Time-of-day leaders, including ties and missing or insufficient timestamp information.

### Manual Browser Testing

The following behaviors were also checked in the browser:

- Adding a product.
- Editing a product without losing its inventory quantity.
- Calculating full boxes and remaining singles.
- Recording customer sales without a reason.
- Requiring an employee name for customer sales.
- Recording owner consumption without a reason.
- Requiring an employee name for owner consumption.
- Recording routine inventory adjustments without a reason.
- Blocking damaged-inventory transactions without a reason.
- Saving transaction details in inventory history.
- Rejecting sales that exceed available inventory.

The automated tests passed, and the listed manual checks were performed during development. Physical barcode-scanner testing has not yet been completed.

## 10. Current Limitations

This application is a development prototype and has several limitations:

- Inventory is stored in browser localStorage.
- Data does not automatically synchronize between devices.
- There is no centralized database.
- Clover POS integration has not been implemented.
- Secure user authentication and role-based access control are not yet implemented.
- Data backups must be managed by the user.
- The application is not approved for official shop inventory operations.

Because localStorage is browser- and device-specific, using the application on another device does not automatically provide the same inventory data.

## 11. Future Development

Planned improvements include:

1. Clover Station POS integration.
2. Secure employee and manager authentication.
3. Role-based permissions.
4. Centralized database storage.
5. Synchronization across computers and iPads.
6. Further inventory-reporting enhancements beyond the implemented reports.
7. Additional sales and owner-consumption insights beyond the implemented date-range, trend, and time-of-day reports.
8. Barcode-scanner testing with shop hardware.
9. Automated backups and recovery.
10. Additional usability and security testing.

Clover integration will require authorized access from the shop owner and appropriate development and security testing before deployment.

## 12. Software Engineering Process

This project uses an incremental development approach.

Features are divided into smaller development slices. Each slice adds functionality while preserving previously implemented behavior.

Git and GitHub are used for version control. GitHub Copilot assists with implementation, while automated tests and manual browser checks help validate changes.

Project requirements are documented in the repository's Copilot instructions and supporting Software Requirements Specification (SRS).

## 13. Project Purpose

This project demonstrates the application of software engineering principles, including:

- Requirements analysis.
- System modeling and design.
- Incremental software development.
- Implementation and integration.
- Automated and manual testing.
- Version control.
- AI-assisted development and code review.

The long-term goal is to develop a reliable cigar inventory management application that can eventually work alongside the shop's Clover POS system.
