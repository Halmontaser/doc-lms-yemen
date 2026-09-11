# Time-Bounded Lesson Promotion Plan

## Purpose

Promotions should expose a selected lesson only for an approved period, preserve learner privacy, and leave a clear revocation path. The shared lesson must remain served through the same validated course delivery route as enrolled content.

| Promotion step | Required decision | Operational control |
| --- | --- | --- |
| Select content | Choose one course and one eligible lesson, including its current course version. | Confirm HTML, printed pages, questions, and video resources are fit for public viewing. |
| Define audience | Specify the promotion audience and intended campaign channel. | Avoid attaching student-specific data, classroom records, or administrative notes to the public experience. |
| Set access window | Record exact start and expiry timestamps in the configured timezone. | The promotion must expire automatically and be manually revocable. |
| Create landing context | Provide title, concise learning outcome, call to action, and the lesson share URL. | The public page must not disclose raw storage credentials or non-promotional course assets. |
| Monitor activity | Track opens, video starts, video ratings, question actions, and expiry state. | Aggregate interaction signals only; never place learner identities in a public URL. |
| Close or revoke | End the share at expiry or immediately when content changes. | Revalidate access after closure and archive the campaign record. |

## Eligibility Rules

A lesson is suitable for public sharing only when its access state permits promotion, its HTML document and assets resolve through the approved course mapping, and it contains no private classroom material. The initial release should use one short-lived lesson share at a time, with a named campaign owner responsible for revocation.

## Future Implementation Boundary

The application will later require a backend-issued, revocable share token that checks the promotion window and lesson access state before resolving any protected lesson assets. Until that backend capability is delivered, these steps remain an administrative plan rather than a public-link implementation.
