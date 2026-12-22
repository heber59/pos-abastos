# Graph Report - AlPos  (2026-12-22)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1796 nodes · 4965 edges · 89 communities (69 shown, 20 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 97 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 40
- Community 41
- Community 42
- Community 43
- Community 44
- Community 45
- Community 46
- Community 47
- Community 48
- Community 49
- Community 50
- Community 51
- Community 52
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60
- Community 61
- Community 62
- Community 63
- Community 64
- Community 65
- Community 66
- Community 67
- Community 68
- Community 69
- Community 70
- Community 71
- Community 72
- Community 73
- Community 74

## God Nodes (most connected - your core abstractions)
1. `validateId()` - 81 edges
2. `cashierSession()` - 76 edges
3. `cashierData()` - 72 edges
4. `requireStaffSession()` - 57 edges
5. `text()` - 42 edges
6. `fields()` - 40 edges
7. `CashierController` - 39 edges
8. `cashierOperation()` - 38 edges
9. `PostgresStaffSessionRepository` - 36 edges
10. `found()` - 31 edges

## Surprising Connections (you probably didn't know these)
- `formatCost()` --calls--> `formatMoneyInput()`  [EXTRACTED]
  apps/web/src/app/caja/preparacion/preparation.jsx → apps/web/src/app/caja/values.js
- `PlatformController` --references--> `PlatformAccessService`  [EXTRACTED]
  apps/api/src/modules/platform/platform.controller.ts → apps/api/src/modules/platform/platform-access-service.ts
- `PlatformController` --references--> `PostgresAccessAudit`  [EXTRACTED]
  apps/api/src/modules/platform/platform.controller.ts → apps/api/src/modules/platform/postgres-access-audit.ts
- `PlatformController` --references--> `PostgresBusinessInvitations`  [EXTRACTED]
  apps/api/src/modules/platform/platform.controller.ts → apps/api/src/modules/platform/postgres-business-invitations.ts
- `PlatformController` --references--> `PostgresPlatformOperator`  [EXTRACTED]
  apps/api/src/modules/platform/platform.controller.ts → apps/api/src/modules/platform/postgres-platform-operator.ts

## Import Cycles
- None detected.

## Communities (89 total, 20 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (27): auditedWrite(), validateId(), CashierController, customerResponse(), saleOperation(), cashierOperation(), lines(), PostgresProductImageRepository (+19 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (31): asHttpError(), CatalogController, isRecord(), readBody(), readConfiguration(), readFormat(), toResponse(), CatalogAccessDeniedError (+23 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (55): DocumentPage(), dynamic, generateMetadata(), DocumentPage(), dynamic, generateMetadata(), DemoCard(), dynamic (+47 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (28): cashDestination, cashIds, cashMethod, CashRegister, CashUnavailableError, matchesMethod(), PaymentUnavailableError, resolvePayment() (+20 more)

### Community 4 - "Community 4"
Cohesion: 0.09
Nodes (34): createOpaqueToken(), hashToken(), Credential, CreatedStaff, CredentialRow, ensureFirstAdministrator(), InitialAdministratorExistsError, insertStaffCredential() (+26 more)

### Community 5 - "Community 5"
Cohesion: 0.08
Nodes (19): BusinessInvitationService, InvitationAuthorizationError, InvitationDelivery, InvitationDeliveryError, invitationEmailPattern, readRecipient(), PlatformAccessService, unavailable() (+11 more)

### Community 6 - "Community 6"
Cohesion: 0.11
Nodes (12): readDate(), loanOperation(), LoansController, LoanConflictError, LoanInput, loanKey(), LoansRepository, LoanSummary (+4 more)

### Community 7 - "Community 7"
Cohesion: 0.09
Nodes (25): signOut(), BusinessSelection(), BusinessSync(), FullscreenButton(), dynamic, metadata, RootLayout(), viewport (+17 more)

### Community 8 - "Community 8"
Cohesion: 0.20
Nodes (19): database, brandingRequest(), readCustomerProfile(), fields(), found(), optionalText(), text(), directoryPage() (+11 more)

### Community 9 - "Community 9"
Cohesion: 0.11
Nodes (17): cop(), dateTime, integer, Receipt, receiptEmail(), receiptRows(), Row, periodSummary (+9 more)

### Community 10 - "Community 10"
Cohesion: 0.12
Nodes (21): logoBox(), merchantHeader(), wrap(), PrintReceipt(), printBluetooth(), ReceiptDelivery(), draw(), encodePdf() (+13 more)

### Community 11 - "Community 11"
Cohesion: 0.09
Nodes (13): PostgresConnection, BusinessAuditController, tipos, types, RECEIPT_EMAIL, TransferPhotoRetention, SendEmail, smtpEmail() (+5 more)

### Community 12 - "Community 12"
Cohesion: 0.07
Nodes (17): assert, { test }, assert, { test }, assert, { Client, Pool }, { join }, { randomUUID } (+9 more)

### Community 13 - "Community 13"
Cohesion: 0.07
Nodes (20): database, migrations, assert, { join }, { Pool }, { randomUUID }, { readFile, readdir }, { test } (+12 more)

### Community 14 - "Community 14"
Cohesion: 0.16
Nodes (27): businessBrand(), createForAdministrator(), field(), inviteBusiness(), linkAccount(), operatorToken(), readRecipient(), resendInvitation() (+19 more)

### Community 15 - "Community 15"
Cohesion: 0.13
Nodes (15): BusinessPrincipal, BusinessRole, BusinessBranding, BusinessBrandingInput, BusinessPalette, createBusinessBranding(), BrandingRepository, BusinessBrandingAccessDeniedError (+7 more)

### Community 16 - "Community 16"
Cohesion: 0.22
Nodes (5): brandingResponse(), noStore(), pageSize(), PlatformController, platformOperation()

### Community 17 - "Community 17"
Cohesion: 0.18
Nodes (24): addProduct(), addPurchase(), confirmSale(), createCustomer(), decimal(), enableCash(), enableTransfer(), findCustomer() (+16 more)

### Community 18 - "Community 18"
Cohesion: 0.18
Nodes (4): unavailable(), readFields(), requirePermissions(), StaffAccessController

### Community 19 - "Community 19"
Cohesion: 0.07
Nodes (20): assert, cash, destination, input, register, { test }, transfer, assert (+12 more)

### Community 20 - "Community 20"
Cohesion: 0.20
Nodes (18): BusinessSwitcher(), getProfile, ProfileLink(), switchBusiness(), AccessPage(), dynamic, metadata, ProfilePage() (+10 more)

### Community 21 - "Community 21"
Cohesion: 0.15
Nodes (18): cop(), money, saleDateTime(), cancelSale(), CancelSale(), sendReceiptEmail(), EmailReceipt(), ReceiptPage() (+10 more)

### Community 22 - "Community 22"
Cohesion: 0.12
Nodes (19): LossFields(), prepareImage(), types, PreparationPage(), formatCost(), Preparation(), Products(), Purchase() (+11 more)

### Community 23 - "Community 23"
Cohesion: 0.20
Nodes (17): Cashier(), sell(), CustomerCreation(), CustomerPicker(), Result(), catalogLayout(), CashierPage(), cashTotal() (+9 more)

### Community 24 - "Community 24"
Cohesion: 0.11
Nodes (18): assert, { Client, Pool }, { join }, { NestFactory }, { NodeAdapter }, { randomUUID }, { readFile, readdir }, { test } (+10 more)

### Community 25 - "Community 25"
Cohesion: 0.13
Nodes (15): access_audit, access_audit_append_only, access_audit_business_cursor, access_audit_confirmation_once, sale_transfer_photos, sale_transfer_photos_expiry_idx, business_audit, business_audit_actor (+7 more)

### Community 26 - "Community 26"
Cohesion: 0.15
Nodes (17): staff_memberships, staff_creation_events, staff_creation_events_append_only, staff_creation_initial_admin_idx, staff_credentials, reserve_staff_login(), staff_accounts, staff_login_registry (+9 more)

### Community 27 - "Community 27"
Cohesion: 0.14
Nodes (14): sales, sales_append_only, inventory_quantities, sale_inventory_movements, sale_inventory_movements_append_only, sale_inventory_movements_product_idx, sales_business_history_idx, inventory_quantities (+6 more)

### Community 28 - "Community 28"
Cohesion: 0.09
Nodes (14): assert, { Client, Pool }, { join }, { randomUUID }, { readFile }, { test }, assert, { Client } (+6 more)

### Community 29 - "Community 29"
Cohesion: 0.10
Nodes (15): args, assert, { Client, Pool }, { createHash, randomUUID }, { join }, { readFile }, { test }, verifyAcceptance() (+7 more)

### Community 30 - "Community 30"
Cohesion: 0.22
Nodes (10): BusinessAlreadyExistsError, hasMembership(), InvitationRecipient, linkMembership(), PostgresBusinessInvitations, registerBusiness(), requireUnclaimedBusiness(), revokeCurrent() (+2 more)

### Community 31 - "Community 31"
Cohesion: 0.19
Nodes (12): Reset(), Password(), changePassword(), saveProfile(), sendLink(), ProfileEditor(), choose(), thumbnail() (+4 more)

### Community 32 - "Community 32"
Cohesion: 0.15
Nodes (14): recordConfirmation(), BalanceRow, insertPurchase(), InventoryMovement, InventoryMovementType, MovementFilters, PreparePurchase, ProductBalance (+6 more)

### Community 33 - "Community 33"
Cohesion: 0.10
Nodes (11): assert, { Client, Pool }, { join }, { randomUUID }, { readFile, readdir }, { test }, administrator, assert (+3 more)

### Community 34 - "Community 34"
Cohesion: 0.19
Nodes (12): saveProduct(), CatalogEditor(), submit(), emptyProduct(), newFormat(), normalizeSearch(), unitLabels, CatalogPage() (+4 more)

### Community 35 - "Community 35"
Cohesion: 0.17
Nodes (10): purchases, purchases_append_only, inventory_movements, inventory_movements_append_only, inventory_movements_product_idx, inventory_quantities, loan_state, purchase_cancellations (+2 more)

### Community 36 - "Community 36"
Cohesion: 0.14
Nodes (16): FormatConversion, MovementConversion, MovementInput, MovementSnapshot, Operation, ProductFormat, capturePaidSale(), captureSale() (+8 more)

### Community 37 - "Community 37"
Cohesion: 0.16
Nodes (14): assert, { test }, assert, { Client, Pool }, { join }, movementTrace(), { randomUUID }, { readFile, readdir } (+6 more)

### Community 38 - "Community 38"
Cohesion: 0.24
Nodes (11): SupplierLoans(), CreditLoss(), CreditPayment(), closeLoss(), CreditSales(), pay(), LoanDetail(), calendarLabel() (+3 more)

### Community 39 - "Community 39"
Cohesion: 0.15
Nodes (11): catalog_products, catalog_product_images, inventory_quantities, manual_stock_movements, manual_stock_movements_actor_idx, manual_stock_movements_append_only, manual_stock_movements_product_idx, catalog_name_write_guards (+3 more)

### Community 40 - "Community 40"
Cohesion: 0.21
Nodes (12): addDecimals(), combineDecimals(), Decimal, readNonNegativeDecimal(), subtractDecimals(), capturePurchase(), ConfirmPurchaseInput, ConfirmPurchaseLine (+4 more)

### Community 41 - "Community 41"
Cohesion: 0.27
Nodes (11): createSeller(), readText(), signIn(), AccessForm(), submitLogin(), submitSeller(), Result(), sellerPasswordHint (+3 more)

### Community 43 - "Community 43"
Cohesion: 0.13
Nodes (8): assert, { Client, Pool }, { join }, { randomUUID }, { readFile }, { test }, manifest(), assets

### Community 44 - "Community 44"
Cohesion: 0.14
Nodes (12): assert, { Client, Pool }, examplePurchase(), { join }, { randomUUID }, { readFile }, { test }, verifyPurchases() (+4 more)

### Community 45 - "Community 45"
Cohesion: 0.14
Nodes (12): assert, cash(), { Client, Pool }, firstSale, { join }, product, { randomUUID }, { readFile, readdir } (+4 more)

### Community 46 - "Community 46"
Cohesion: 0.22
Nodes (9): BusinessLayout(), BusinessNavigation(), CashierLayout(), dynamic, CustomersLayout(), dynamic, BusinessArea(), dynamic (+1 more)

### Community 47 - "Community 47"
Cohesion: 0.25
Nodes (9): saveProductFormat(), formatAmount(), scaleDecimal(), FormatForm(), ProductFormats(), messages, requiredFields, SupplierForm() (+1 more)

### Community 48 - "Community 48"
Cohesion: 0.22
Nodes (5): SuppliersPage(), SellersPage(), CreateSeller(), DirectoryPages(), pageNumber()

### Community 49 - "Community 49"
Cohesion: 0.20
Nodes (8): multiplyDecimals(), readPositiveDecimal(), writeDecimal(), decimal(), PostgresSaleRepaymentRepository, SaleRepaymentConflictError, SaleRepaymentInput, StoredSaleRepayment

### Community 50 - "Community 50"
Cohesion: 0.23
Nodes (10): BaseUnit, CorrectionInput, Entry, EntryInput, findOperation(), ManualStockService, Movement, publicEntry() (+2 more)

### Community 51 - "Community 51"
Cohesion: 0.17
Nodes (13): assert, { Client, Pool }, { join }, kilos, makeProduct(), purchaseInput, { randomUUID }, { readFile, readdir } (+5 more)

### Community 52 - "Community 52"
Cohesion: 0.24
Nodes (9): registerCustomer(), removeCustomer(), saveCustomer(), updateCustomer(), Contact(), CustomersPage(), CustomerDirectory(), CustomerForm() (+1 more)

### Community 53 - "Community 53"
Cohesion: 0.14
Nodes (7): [businessId, login, ...extra], assert, { Client, Pool }, { join }, { randomUUID }, { readFile }, { test }

### Community 54 - "Community 54"
Cohesion: 0.15
Nodes (10): assert, { Client }, { join }, { NestFactory }, { NodeAdapter }, { randomUUID }, { readdir, readFile }, { test } (+2 more)

### Community 55 - "Community 55"
Cohesion: 0.14
Nodes (8): assert, { Client, Pool }, { join }, { randomUUID }, { readFile, readdir }, { test }, assert, { test }

### Community 56 - "Community 56"
Cohesion: 0.20
Nodes (7): acceptInvitation(), InvitationForm(), accept(), dynamic, InvitationPage(), metadata, dynamic

### Community 57 - "Community 57"
Cohesion: 0.27
Nodes (10): customers, customers_by_business_and_document, business_loan_repayments, business_loan_repayments_append_only, business_loans, business_loans_append_only, business_loans_list_idx, loan_adjustments (+2 more)

### Community 59 - "Community 59"
Cohesion: 0.25
Nodes (5): AppModule, DemoController, DemoModule, OperationalAppModule, { Module }

### Community 60 - "Community 60"
Cohesion: 0.33
Nodes (9): audit_credit_loss(), credit_losses, credit_losses_append_only, credit_losses_audit, inventory_quantities, sale_net_totals, sale_returns, sale_returns_append_only (+1 more)

### Community 61 - "Community 61"
Cohesion: 0.18
Nodes (7): assert, { Client, Pool }, input, { join }, { randomUUID }, { readFile }, { test }

### Community 62 - "Community 62"
Cohesion: 0.20
Nodes (9): assert, { Client, Pool }, { createHash, randomUUID }, { join }, { readFile }, { setTimeout: pause }, { test }, verifySessions() (+1 more)

### Community 63 - "Community 63"
Cohesion: 0.24
Nodes (9): assert, { Client, Pool }, clockEpoch(), exampleSale(), { join }, { randomUUID }, { readFile }, { test } (+1 more)

### Community 64 - "Community 64"
Cohesion: 0.42
Nodes (7): saveStock(), AddStock(), CorrectStock(), StockForm(), cursor(), href(), StockPage()

### Community 65 - "Community 65"
Cohesion: 0.31
Nodes (4): Returns(), Activity(), ActivityLog(), Filters()

### Community 66 - "Community 66"
Cohesion: 0.36
Nodes (7): revoke_staff_sessions_on_deactivation(), staff_membership_revokes_sessions, staff_sessions, staff_sessions_membership_idx, log_session_end, log_session_open, log_staff_session()

### Community 67 - "Community 67"
Cohesion: 0.25
Nodes (7): database, insertable, readable, roles, runtimeUpdates, triggerFunctions, views

### Community 69 - "Community 69"
Cohesion: 0.48
Nodes (5): platform_operator, platform_operator_sessions, business_invitations, business_invitations_current, platform_businesses

### Community 71 - "Community 71"
Cohesion: 0.47
Nodes (4): TransferPhoto(), openCamera(), stopCamera(), takePhoto()

### Community 72 - "Community 72"
Cohesion: 0.60
Nodes (3): sale_repayments, sale_repayments_append_only, sale_repayments_by_sale

## Knowledge Gaps
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `validateId()` connect `Community 0` to `Community 1`, `Community 3`, `Community 4`, `Community 5`, `Community 6`, `Community 8`, `Community 9`, `Community 15`, `Community 30`, `Community 32`, `Community 36`, `Community 42`, `Community 49`, `Community 50`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.06711550599621292 - nodes in this community are weakly interconnected._
- **Why does `cashierSession()` connect `Community 17` to `Community 20`, `Community 21`, `Community 22`, `Community 23`, `Community 38`, `Community 46`, `Community 47`, `Community 48`, `Community 52`, `Community 64`, `Community 65`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.0559244126659857 - nodes in this community are weakly interconnected._
- **Why does `requireStaffSession()` connect `Community 0` to `Community 1`, `Community 3`, `Community 4`, `Community 6`, `Community 8`, `Community 11`, `Community 18`, `Community 42`, `Community 58`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.058941058941058944 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.06386946386946386 - nodes in this community are weakly interconnected._