# ReportSafe — End-to-End Evaluation & Demo Script

This document provides a step-by-step walkthrough of the five evaluation journeys for **ReportSafe** — a privacy-first anonymous crime and safety reporting platform for Lusaka, Zambia.

---

## Synthetic Seed Data

- **Station**: Demo Station (Lusaka Command)
- **Officer A**: `officer.a@demostation.zm` (Role: Officer · Author · Area-level triage only)
- **Supervisor B**: `supervisor.b@demostation.zm` (Role: Supervisor · Approver · Authorized for coordinate release)
- **Officer C**: `officer.c@woodlands.zm` (Role: Officer · Woodlands Station · Cross-station test account)
- **Verification Code**: `123456` `[Demo only — not real design]`

---

## Journey 1: Citizen Submits and Keeps Credentials

### 1. Launch & Welcome
1. Open the citizen mobile application (`apps/mobile`).
2. Observe the **Prototype Notice** at the top:
   > *"This is a demonstration prototype for ReportSafe Lusaka. For life-threatening emergencies or active crimes in progress, call emergency response services immediately."*
3. Review the national toll-free emergency numbers:
   - **991**: Zambia Police Service
   - **993**: Fire Brigade
   - **992**: National Ambulance Service
4. Tap **"Make a report"**.

### 2. Category Selection (Step 1)
1. In the category list, select **"Theft"** (crime categories: *Theft, Assault, Drugs, Vandalism, Suspicious activity, Gender-based violence, Other*).
2. Tap **"Continue to Details"**.

### 3. Incident Details & Photo (Step 2)
1. Enter an incident description (at least 10 characters), e.g.:
   > *"Stolen bicycle outside Matero Market main entrance near the taxi rank."*
2. *(Optional)* Tap **"Attach a photo"** to select an evidence photo.
   - The photo is re-encoded on-device locally to drop metadata.
   - Note: The *"Metadata Stripped"* badge is omitted per security rule until end-to-end verification is certified on both app and API.
3. Tap **"Continue to Location"**.

### 4. Location Privacy (Step 3)
1. Select **"General area (Recommended)"** for highest privacy.
2. Select or enter the area **"Matero"** with *"Area only"* (no device GPS coordinates collected).
3. Tap **"Continue to Review"**.

### 5. Review & Submission (Step 4)
1. Verify the summary:
   - Category: **Theft**
   - Location: **General area: Matero**
   - Description: *"Stolen bicycle outside Matero Market..."*
2. Tap **"Submit report"**.
3. View the generated receipt:
   - Reference: **`RS-7K4M-92QX`**
   - Recovery Secret: **`7K4M-92QX-FNJR-8P3K`** (grouped base32 code, easy to copy by hand from a screenshot).
4. Review the warning:
   > *"Because we do not collect your name, phone number, or device ID, this reference and secret are the ONLY way to check progress or receive officer replies."*
5. Tap **"Copy reference & secret"** to copy both to clipboard.
6. *(Optional)* Tap **"Save on this device (SecureStore)"** behind biometric/keystore protection.

---

## Journey 2: Officer Triage

### 1. Officer Sign-In
1. Navigate to the officer dashboard (`apps/dashboard` at `/login`).
2. Select or enter **Officer A**'s email (`officer.a@demostation.zm`) and password.
3. Advance to the 2FA screen. Notice the explicit notice:
   > *Code 123456 is used for this demonstration environment only. [Demo only — not real design]*
4. Enter `123456` and click **"Verify & Sign in"**.

### 2. Inbox Filtering & Case Selection
1. On the **Case management inbox** (`/inbox`):
   - Filter by Status: **New**
   - Filter by Category: **Theft**
   - Filter by Area: **Matero**
2. Locate the new report **`RS-7K4M-92QX`**.
3. Click **"Open case →"** to enter the case details.

### 3. Status Transition to "In review" & Audit Logging
1. In the **Update case status** form:
   - Select New Status: **In review** (`in_progress`)
   - Enter Mandatory Justification Reason: *"Assigned to Demo Station patrol team for inspection."*
2. Click **"Record status change to 'In review'"**.
3. Navigate to **Audit Trail** (`/audit`) in the top navigation.
4. Confirm that the action is recorded in the append-only log:
   - Actor: `Officer A (Demo Station)`
   - Action: `STATUS_UPDATED`
   - Case Reference: `RS-7K4M-92QX`
   - Detail: `Status transitioned from new -> in_progress ("In review"). Reason: "Assigned to Demo Station patrol team for inspection."`

### 4. Anonymous Officer Inquiry
1. Return to report **`RS-7K4M-92QX`**.
2. Under **Communication Thread with Citizen**, type an inquiry:
   > *"Could you provide additional details on the exact direction the suspects fled or any vehicle details?"*
3. Click **"Send anonymous reply to citizen"**.

---

## Journey 3: Citizen Follows Up

### 1. Status Lookup
1. In the Citizen mobile application, navigate to **"Check a report status"** (`/status`).
2. Enter:
   - Report Reference: **`RS-7K4M-92QX`**
   - Recovery Secret: **`7K4M-92QX-FNJR-8P3K`**
3. Tap **"View report timeline"**.

### 2. Inspecting Progress & Officer Reply
1. Verify the status chip displays **"In review"**.
2. Notice the official reason banner: *"Under active review by Demo Station investigation team."*
3. In the message thread, view the inquiry sent by **Officer A**:
   > *"Could you provide additional details on the exact direction the suspects fled or any vehicle details?"*

### 3. Anonymous Citizen Reply
1. In the reply box, enter:
   > *"The suspects were two men in dark hoodies heading south towards Commonwealth Road on foot."*
2. Tap **"Send message"**. The message appends to the encrypted thread without revealing device identifiers.

### 4. Wrong-Secret Rejection & Rate Limiting (Throttle Demonstration)
1. Go back to `/status`.
2. Enter reference `RS-7K4M-92QX` with an invalid secret (`WRONG-SECRET-0000`).
3. Tap **"View report timeline"** → Access is denied: *"Invalid reference or recovery secret. Please check your receipt."*
4. Repeat 3 times → Notice the 429 throttle lockout:
   > *"Too many failed lookup attempts. Requests are throttled for 15 minutes to prevent brute-force attacks."*

---

## Journey 4: Map and Alerts

### 1. Area-Level Incident Map
1. In the Officer Dashboard, click **"Incident Map"** (`/map`).
2. Notice the badge: **"🛡️ Strict Area Aggregation Enabled (No Exact Pins)"**.
3. Inspect the Lusaka area clusters (**Matero**, **Kalingalinga**, **Woodlands**, **Chawama**, **Chelstone**).
   - Centroids and incident density counts are displayed.
   - Individual citizen addresses and exact pins are completely withheld.

### 2. Dual-Control Alert Workflow (Drafting by Officer A)
1. Click **"Area Notices"** (`/alerts`).
2. Click **"+ Draft New Area Notice"**:
   - Title: *"Increased Night Patrols near Main Market"*
   - Lusaka Area: **Matero**
   - Severity: **Info / Notice**
   - Details: *"Demo Station officers have stepped up foot patrols around Matero Market following recent theft reports."*
3. Click **"Submit for Supervisor Approval"**.
4. The draft appears with status **"Pending Supervisor Approval"**.
5. Observe dual-control enforcement:
   - The action button is disabled with: **"Self-Approval Blocked — Requires Supervisor B"**.
   - Officer A cannot self-approve their own alert.

### 3. Approval by Supervisor B
1. Click **"Switch / Sign out"** in the top navigation.
2. Log in as **Supervisor B** (`supervisor.b@demostation.zm` / `123456`).
3. Navigate to **Area Notices** (`/alerts`).
4. Find the pending notice drafted by Officer A.
5. The button is now enabled: **"Approve & Broadcast"**.
6. Click **"Approve & Broadcast"**.
   - Status updates to **"✓ Published to Citizen App"**.
   - Approved By: `Supervisor B (Dual Control Verified)`.
   - The action is recorded in the append-only audit trail.

### 4. Verification on Citizen App
1. Open the Citizen mobile app and go to the **"Alerts"** tab (`/(tabs)/alerts`).
2. Select the **Matero** pill.
3. Verify that the notice *"Increased Night Patrols near Main Market"* is immediately visible to the public.

---

## Journey 5: Permission Checks

### 1. Coordinate Visibility: Officer A vs. Supervisor B
1. While logged in as **Officer A** (`officer.a@demostation.zm`):
   - Open case `RS-7K4M-92QX`.
   - Under Geographic Coordinates Access, observe:
     > **🔒 Exact coordinates withheld — Supervisor access required.**
     > *Officer accounts are restricted to area-level triage (Matero) to protect citizen anonymity.*
2. Switch account to **Supervisor B** (`supervisor.b@demostation.zm`):
   - Open the same case `RS-7K4M-92QX`.
   - Under Geographic Coordinates Access, observe the privileged view:
     > **Latitude: -15.3852, Longitude: 28.2711**
     > *Full GPS coordinates released under Supervisor Warrant authorization.*

### 2. Cross-Station Boundary Restriction (Zero Access)
1. Switch account to **Officer C** (`officer.c@woodlands.zm`), assigned to **Woodlands Station**.
2. In the inbox, attempt to open case `RS-7K4M-92QX` (assigned to Demo Station).
3. The dashboard enforces a strict station access barrier:
   > **🚫 Access Denied (Station Boundary Enforcement)**
   > *Case RS-7K4M-92QX is under the jurisdiction of Demo Station. Your account (Officer C) is assigned to Woodlands Station. Officers at another station receive "no access" under section 4.2 data segregation rules.*
