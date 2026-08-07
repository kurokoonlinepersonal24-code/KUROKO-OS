# Chapter 01 - Development Rules

## Purpose

KUROKO OS is the integrated operating system for KUROKO.

The purpose of KUROKO OS is to:

- Maximize client value
- Standardize operational quality
- Minimize manual work
- Build an AI-first and automation-first operating system
- Ensure scalability and maintainability for long-term development

---

# Development Principles

## Rule 1 — Client Value First

Every design decision, implementation, and automation must prioritize client value.

Operational efficiency is important, but it is always a means to improve the client experience.

When in doubt, choose the option that provides the greatest value to the client.

---

## Rule 2 — Design Before Implementation

Follow the workflow:

Design → Approval → Implementation

Implementation begins only after the design has been finalized.

---

## Rule 3 — Blueprint is the Single Source of Truth

The Blueprint is the official specification.

Chat conversations are discussions.

The Blueprint contains the final decisions.

---

## Rule 4 — Single Source of Truth

Each piece of information must have only one official source.

Avoid duplicate management.

---

## Rule 5 — Clear Data Ownership

Every database and every field must have a clearly defined owner.

Responsibilities must never overlap.

---

## Rule 6 — Automation First

Automate everything that can reasonably be automated.

Human intervention should only be required for judgment and exception handling.

---

## Rule 7 — Human in the Loop

AI supports decision making.

Final approval always belongs to a human.

---

## Rule 8 — Exception First

Design exception handling before implementation.

Failures are expected.

Recovery must be planned.

---

## Rule 9 — Keep It Simple

Keep databases, workflows, status values, and UI as simple as possible.

Complexity must always be justified.

---

## Rule 10 — Future Ready

Design every module assuming future expansion.

Changing external services should not require rebuilding the system.

---

## Rule 11 — Modular Design

Every module should be independent.

Changes to one module should have minimal impact on others.

---

# Development Roles

## ChatGPT

Responsible for:

- Requirement definition
- System design
- Blueprint creation
- Review
- Architecture improvement

---

## Codex

Responsible for:

- Notion implementation
- Google Apps Script implementation
- GitHub updates
- Testing
- Refactoring

---

## Human

Responsible for:

- Business decisions
- Final approval
- Operational review
- Continuous improvement

---

# Core Technologies

| Area | Official Platform |
|-------|-------------------|
| Database | Google Spreadsheet |
| Operating UI | Notion |
| Automation | Google Apps Script |
| File Storage | Google Drive |
| Source Control | GitHub |
| AI | OpenAI |
| Scheduling | Google Calendar |
| Communication | L Message / LINE |

---

# Standard Development Workflow

Blueprint

↓

Review

↓

Approval

↓

Codex Implementation

↓

Testing

↓

Release

↓

Operation

↓

Continuous Improvement