<!--
Sync Impact Report
- Version change: template (unversioned) -> 1.0.0
- Modified principles:
  - PRINCIPLE_1_NAME -> I. API-First Contract Discipline
  - PRINCIPLE_2_NAME -> II. Secure-by-Default Access Control
  - PRINCIPLE_3_NAME -> III. Validation and Error Consistency
  - PRINCIPLE_4_NAME -> IV. Test-Backed Change Delivery
  - PRINCIPLE_5_NAME -> V. Observability and Operational Readiness
- Added sections:
  - Technical Standards
  - Delivery Workflow and Quality Gates
- Removed sections:
  - None
- Templates requiring updates:
  - ✅ updated: .specify/templates/plan-template.md
  - ✅ updated: .specify/templates/spec-template.md
  - ✅ updated: .specify/templates/tasks-template.md
  - ⚠ pending: .specify/templates/commands/*.md (directory not present in this repository)
- Deferred TODOs:
  - None
-->

# Backend Core Constitution

## Core Principles

### I. API-First Contract Discipline
All externally visible behavior MUST be defined at the API contract level before
implementation changes are merged. Route changes MUST include request/response
shape, status codes, error semantics, and authorization expectations. Breaking
contract changes MUST be explicitly declared and versioned.
Rationale: This project is API-centric and consumed by scripts and clients that
depend on predictable interfaces.

### II. Secure-by-Default Access Control
Every endpoint and service operation MUST enforce least-privilege access using
the established auth and role/team permission middleware chain. Sensitive data
MUST NOT be logged in plaintext. Any new privileged action MUST document who
can perform it and how unauthorized requests fail.
Rationale: The system processes identity, team membership, and notification
events where unauthorized access has high impact.

### III. Validation and Error Consistency
Inputs MUST be validated at the boundary (request validation and model/service
guards), and errors MUST return a consistent structure through shared handlers.
Feature code MUST avoid ad-hoc response formats and MUST use centralized
response/error utilities where defined.
Rationale: Consistent validation and error contracts reduce regressions and
speed integration with frontend and automated workflows.

### IV. Test-Backed Change Delivery
Behavioral changes MUST be accompanied by automated verification at the
appropriate layer (unit, integration, or end-to-end script). Bug fixes MUST
include a regression test whenever feasible. Code that cannot be reasonably
tested MUST document risk and rollback strategy in the implementation plan.
Rationale: Reliable delivery in a multi-module backend requires objective proof
that critical behaviors are preserved.

### V. Observability and Operational Readiness
New flows MUST emit actionable operational signals (structured logs and clear
failure messages) and MUST be operable through documented environment settings.
Changes touching persistence or async processing MUST include migration/rollback
or recovery notes.
Rationale: Production support depends on diagnosability, safe deployments, and
reversible change management.

## Technical Standards

- Runtime baseline MUST remain compatible with the repository's supported Node.js
	and PostgreSQL setup documented in `README_ENV_SETUP.md`.
- Architecture MUST preserve separation of concerns across route/controller/
	service/repository layers; cross-layer shortcuts require explicit justification.
- Database schema changes MUST be migration-driven and include compatibility and
	data-safety considerations.
- Environment-driven configuration MUST be used for secrets and deployment
	settings; hardcoded credentials are prohibited.

## Delivery Workflow and Quality Gates

Every feature proposal MUST pass through spec -> plan -> tasks artifacts. Before
implementation starts, the plan MUST enumerate constitution gates, especially
contract impact, security impact, validation strategy, testing strategy, and
operational considerations. Pull requests MUST include:

- Scope summary and affected modules/routes.
- Evidence of tests executed (or explicit risk acceptance if tests are deferred).
- Notes for migrations, rollback, and environment/configuration changes when
	relevant.
- Review acknowledgment that constitutional principles were checked.

## Governance
This constitution is the authoritative engineering policy for planning and
implementation work in this repository. Amendments require:

1. A documented proposal describing the change, rationale, and impact.
2. Approval by maintainers responsible for backend architecture and operations.
3. Synchronization updates to impacted templates and guidance docs.

Versioning policy for this constitution follows semantic versioning:

1. MAJOR for incompatible governance changes or principle removals/redefinitions.
2. MINOR for added principle/section or materially expanded obligations.
3. PATCH for clarifications, wording improvements, and non-semantic edits.

Compliance review expectations:

1. Each implementation plan MUST include a Constitution Check.
2. Each task list MUST reflect validation, security, and operational obligations.
3. Each pull request review MUST verify constitutional compliance explicitly.

**Version**: 1.0.0 | **Ratified**: 2026-03-17 | **Last Amended**: 2026-03-17
