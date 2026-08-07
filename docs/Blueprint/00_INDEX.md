# KUROKO OS Blueprint

## Purpose

This directory is the official design specification for KUROKO OS.

The Blueprint is currently being migrated into the Single Source of Truth for future KUROKO OS development.

Until all required chapters are approved, existing production code and current operational documentation remain authoritative for already implemented Phase 1 functionality.

No existing production behavior should be changed solely because a Draft Blueprint contains a different future design.

---

# Document Status

Each Blueprint document must use one of the following statuses.

## Draft

Design is still under discussion.

Codex must not implement based solely on Draft specifications.

## Approved

Design has been reviewed and approved.

Codex may use the specification for implementation.

## Implemented

The approved specification has been implemented and verified against the current system.

## Deprecated

The specification is no longer valid and must not be used for new implementation.

---

# Specification Classification

Individual specifications may also be classified as:

- Current — already implemented and currently in production
- Approved Target — approved future implementation
- Idea — not yet approved
- Out of Scope — intentionally excluded from the current phase

Codex must never treat an Idea as an implementation requirement.

---

# Source Priority

When documentation conflicts, use the following priority.

1. Approved Blueprint specification
2. Current production behavior for functionality not yet migrated to Blueprint
3. Existing operational documentation
4. README / reference documentation
5. Historical documentation
6. Chat discussions

Chat discussions are never the final specification.

Final decisions must be written into the Blueprint.

---

# Architecture Hierarchy

Lower-level documents must follow higher-level design principles.

```text
Development Rules
        ↓
System Philosophy
        ↓
System Architecture
        ↓
Database / Notion / Google / AI Architecture
        ↓
Client / Knowledge / Business / Marketing OS