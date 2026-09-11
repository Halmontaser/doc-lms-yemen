# DeepTutor Backend Repair — Future Work

## Status

DeepTutor backend repair is intentionally deferred. The current delivery work keeps the course lesson renderer independent of DeepTutor so HTML lessons, printed pages, questions, videos, and classrooms do not regress while the tutor service is repaired.

## Required Backend Contract

| Contract area | Future requirement |
| --- | --- |
| Course context | Accept validated course, unit, lesson, subject, and source-version identifiers. |
| Lesson access | Enforce the same lesson access state used by the course delivery service before returning any tutoring context. |
| Content scope | Provide typed, approved lesson content and question context; do not forward arbitrary HTML documents or raw bucket paths to the model. |
| Learner signals | Consume only authenticated and privacy-safe activity summaries such as question completion, video rating, and lesson progress. |
| Response safety | Return structured responses with citations to the supplied lesson context and a clear unavailable state when the context is incomplete. |
| Observability | Record request ID, lesson version, response status, latency, and non-sensitive error information for support. |

## Implementation Sequence

The future implementation should first stabilize the DeepTutor request and response types, then build a backend context resolver that shares the course delivery access checks. It should add contract tests for missing context, locked lessons, expired promotions, malformed activity signals, and successful tutor responses. Only after those checks pass should the mobile or web clients enable the repaired tutoring surface.
