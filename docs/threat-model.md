# Report Safe: Threat Model & Security Boundaries

**Status:** Draft / Active Baseline  
**Target:** Academic Prototype Demonstration (Lusaka Urban Case Study)  
**Classification:** Academic / Research Specification

---

## 1. Adversary Analysis

| Adversary Profile | Motivations & Attack Vectors | In-Scope Defenses | Out-of-Scope / Residual Risks |
| :--- | :--- | :--- | :--- |
| **Curious or Compromised Officer** | Tries to deanonymize a whistleblower or browse unassigned reports out of personal or corrupt interest. | • Strict role-based access control (RBAC).<br>• Station-scoping on reports.<br>• Exact coordinates restricted to Supervisor/Admin roles.<br>• Tamper-evident, append-only audit log of all report access and status changes. | Out-of-band collusion or supervisory override abuse. |
| **Database Intruder / Backup Leak** | Attains a SQL dump or snapshot of the PostgreSQL database. | • Citizens possess no user account or stored phone/email.<br>• Recovery secrets stored exclusively as `HMAC-SHA256(secret, pepper)`.<br>• No device IDs stored.<br>• Exact location separated from main reports table.<br>• EXIF/metadata stripped from evidence. | If the pepper key is also compromised, brute-force against low-entropy fields; however, recovery secret is ~100-bit entropy. |
| **Device Snatcher / Local Inspector** | Gains physical possession of the citizen's mobile phone after submission. | • Citizen app does not maintain a persistent session or local identifier linking multiple reports.<br>• Recovery secrets are retained only if explicitly recorded by user.<br>• No continuous background geolocation tracking. | Physical observation, screenshots taken by user, or clipboard snooping if the user copied their secret. |
| **Credential Guesser / Enumerator** | Attempts to brute-force public references or test recovery secrets against the API. | • Grouped base32 high-entropy secrets (~100 bits of crypto randomness).<br>• Strict Redis-backed IP and reference rate limiting.<br>• Uniform error response and constant-time comparison for invalid reference vs. wrong secret. | Distributed botnets attempting very low frequency probes across massive reference spaces. |

---

## 2. Core Security & Privacy Principles

1. **Zero Citizen Identifiers:** Citizens are never asked for username, password, phone number, email, or device hardware IDs (IMEI, Android ID).
2. **Report-Scoped Ephemeral Sessions:** Accessing status or follow-up messaging requires presenting `(public_reference, recovery_secret)`. A successful exchange issues an ephemeral Redis token valid for 15–30 minutes, strictly scoped to that single report ID.
3. **Location Privacy by Default:** Approximate area codes (e.g., Lusaka ward/suburb) are stored with the report. Exact geographic coordinates (`geography(Point)`) are optional and kept in a separate restricted table `report_locations_exact` accessible only to elevated roles.
4. **Append-Only Auditing:** High-risk actions (viewing exact location, viewing evidence, modifying report status, assigning officers, approving alerts) record an audit event with actor, timestamp, resource, and outcome.
5. **Dual Control on Public Alerts:** Drafting an alert and publishing an alert require two distinct officer actors (`created_by != approved_by`).

---

## 3. Explicit Academic Limitations

This prototype:
- Does **not** guarantee network-level anonymity (ISP logs, TLS client fingerprints, cellular tower triangulation).
- Does **not** protect against semantic deanonymization (e.g., if a citizen discloses identifying details in their text description).
- Is intended solely for controlled academic evaluation using synthetic test data.
