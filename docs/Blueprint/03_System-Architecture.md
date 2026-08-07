# Chapter 03 - System Architecture

# Overview

KUROKO OS is designed as a modular operating system that connects client data, automation, communication, scheduling, file storage, AI, and operational interfaces.

The system separates:

- Data storage
- Automation
- User interface
- File storage
- External services
- AI processing

Each component has a clearly defined responsibility.

---

# Core Architecture

```text
External Services
│
├── L Message / LINE
├── Google Forms
├── Google Calendar
├── Zoom
└── Other Future Services
        ↓
Google Apps Script / Integration Layer
        ↓
Google Spreadsheet
Official Structured Data
        ↓
Google Apps Script / Sync Layer
        ↓
Notion
Operational UI
```

Additional supporting systems:

```text
Google Drive
File Storage

GitHub
Source Code Management

OpenAI
AI Analysis and Assistance
```

---

# System Roles

## Google Spreadsheet

Google Spreadsheet is the primary structured data store for KUROKO OS.

It stores:

- Client information
- Operational status
- Daily records
- Questionnaire data
- Session records
- Integration status
- Processing logs
- System IDs
- Error information

Spreadsheet data is treated as the official structured source unless another system is explicitly designated as the owner of that data.

---

## Google Apps Script

Google Apps Script is the primary automation and integration layer.

Its responsibilities include:

- Reading external data
- Updating Spreadsheet data
- Creating Google Drive resources
- Managing Google Forms
- Managing Google Calendar events
- Synchronizing data with Notion
- Trigger-based processing
- Error handling
- Logging
- Duplicate prevention

GAS performs processing.

Spreadsheet stores the results.

---

## Notion

Notion is the primary operating interface for humans.

Its responsibilities include:

- Operational dashboards
- Client overview
- Session management
- Support history
- Manual review
- Manual correction
- Client-facing pages

Notion is not the primary source of system data.

It displays selected information from the official data sources and allows controlled manual operations.

---

## Google Drive

Google Drive stores unstructured files.

Examples:

- Client documents
- PDFs
- Photos
- Session recordings
- Zoom archives
- Reports
- Materials
- Exported files

Large files should not be stored directly in Spreadsheet or Notion.

Spreadsheet and Notion should store references such as URLs and IDs.

---

## Google Calendar

Google Calendar is responsible for schedule and time-based event management.

Examples:

- Sessions
- Meetings
- Training appointments
- Internal operational schedules

Calendar events may be connected to Session Record data.

---

## Google Forms

Google Forms is used as a structured data collection interface.

Examples:

- Initial interviews
- Daily work
- Metabolism checks
- Body measurements
- Future questionnaires

Form responses are processed and stored in official Spreadsheet data.

---

## Zoom

Zoom is responsible for online session delivery.

Future integration may include:

- Cloud recording detection
- Session completion confirmation
- Recording archive processing
- Recording transfer to Google Drive

Zoom recording existence may be used as one source of session completion evidence.

---

## L Message / LINE

L Message and LINE are communication and reservation channels.

Current operation may depend on L Message.

However, KUROKO OS must not be tightly coupled to L Message-specific architecture.

Future replacement with services such as UTAGE must remain possible.

External communication systems should therefore be treated as replaceable channels.

---

## GitHub

GitHub is the official source control platform.

It stores:

- GAS source code
- Configuration templates
- Documentation
- Blueprint
- Development history

Production code changes should be traceable through GitHub.

---

## OpenAI

OpenAI provides AI capabilities.

Possible responsibilities include:

- Client analysis
- Session summarization
- Support suggestions
- Knowledge assistance
- Operational review
- Draft generation
- Pattern detection

AI should read official KUROKO OS data rather than rely on duplicated manually copied information.

---

# Data Flow Principles

## Inbound Data

External services generate information.

```text
External Service
↓
GAS / Integration Layer
↓
Spreadsheet
```

Examples:

```text
Google Form
↓
GAS
↓
Client Data
```

```text
L Message Reservation
↓
Calendar / GAS
↓
Session Record
```

---

## Operational Display

Selected data is displayed in Notion.

```text
Spreadsheet
↓
GAS
↓
Notion
```

Notion should display only the information necessary for operation.

System-only data should remain hidden from normal operational views.

---

## Manual Operations

Notion may also be used for controlled manual input.

Example:

```text
Notion
↓
Manual Status Change
↓
GAS
↓
Spreadsheet
↓
Downstream Automation
```

Manual operations are exceptions, not the default workflow.

---

# Client Data Model

The core client-related structure is:

```text
Program DB
    ↓
Clients DB
    ↓
Session Record DB
    ↑
Session Master DB
    ↓
Support Log DB
```

Responsibilities:

- Program DB: Program master data
- Clients DB: Client master data
- Session Master DB: Session template data
- Session Record DB: Actual session records
- Support Log DB: All support history

---

# Notion Interface Structure

KUROKO OS uses three main interface layers.

```text
1. KUROKO Operational Dashboard
        ↓
2. Internal Client Page
        ↓
3. Client Portal
```

## Operational Dashboard

Used by KUROKO staff.

Purpose:

- Daily actions
- Alerts
- Sessions
- Operational status
- Client overview

---

## Internal Client Page

Used only by KUROKO staff.

Purpose:

- Client status
- Session history
- Support history
- Health and progress data
- Operational notes
- AI assistance
- Internal tasks

---

## Client Portal

Used by the client.

Purpose:

- Progress
- Selected health data
- Weight history
- Metabolism score
- Blood test summaries
- Session archives
- Materials
- Client-facing support information

Internal operational information must not be exposed.

---

# Session Architecture

Session flow:

```text
Reservation
↓
Session Record Created
↓
Reserved
↓
Scheduled Time Passes
↓
Cancellation Check
↓
Zoom Recording Check
```

If recording exists:

```text
Completed
```

If recording does not exist:

```text
Needs Review
```

If the session was completed but recording was forgotten:

```text
Manual Confirmation
↓
Completed
```

Core Session Record statuses:

- Reserved
- Completed
- Needs Review
- Cancelled
- No Show

Status values should remain minimal.

---

# File Architecture

Files are stored separately from structured data.

Example:

```text
Client Folder
│
├── Documents
├── Reports
├── Materials
└── Session Archive
        ├── Session 1
        ├── Session 2
        └── Session 3
```

Session recordings may later be automatically transferred from Zoom Cloud Recording to Google Drive.

The transfer mechanism will be selected during implementation after technical validation.

---

# Automation Philosophy

Automation should follow this priority:

```text
1. Automatic
2. Automatic with human confirmation
3. Manual only when unavoidable
```

Humans should not perform repetitive data movement.

Manual work should focus on:

- Judgment
- Client communication
- Coaching
- Exception handling

---

# External Service Independence

KUROKO OS must avoid unnecessary dependency on a specific external service.

Examples:

```text
L Message
↓
Replaceable Reservation / Communication Channel
```

```text
Zoom
↓
Replaceable Session Platform
```

External systems should connect through stable internal IDs and standardized data structures.

---

# Internal Identification

Human-readable names must not be used as the primary system key.

Core records should use stable IDs.

Examples:

- Client ID
- Session Record ID
- Session Master ID
- Support Log ID
- External Reservation ID
- Google Calendar Event ID
- Zoom Meeting UUID
- Notion Page ID
- Google Drive File ID

IDs are used for system processing.

Names are used for human readability.

---

# Architecture Priority

When architecture decisions conflict, prioritize in the following order:

1. Client value
2. Data integrity
3. Reliability
4. Maintainability
5. Automation
6. Usability
7. Development speed
8. Convenience

Development speed is important, but must never compromise data integrity or long-term stability.

---

# Target Architecture

The final KUROKO OS should allow the KUROKO team to operate mainly from Notion while structured data, automation, files, external services, and AI operate behind the interface.

The ideal operating experience is:

```text
Human
↓
Notion
↓
KUROKO OS
↓
Spreadsheet / GAS / Drive / Calendar / Zoom / LINE / AI
```

The complexity of the underlying system should remain invisible to the operator.