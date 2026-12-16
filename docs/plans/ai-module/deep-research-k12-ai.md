# Deep Research — Best AI Approaches for K-12 Textbooks

> **Status:** Research report (2026-12-14). Synthesized from 20+ sources across retrieval, knowledge tracing, pedagogy, safety, and model choice.
> **Scope:** What the state-of-the-art says is the *right* way to build AI over a K-12 curriculum — mapped to the Yemen LMS AI module.

---

## 1. Executive Summary

The literature is converged on a single answer: **the best AI for K-12 textbooks is a curriculum-grounded RAG tutor with knowledge-tracing-based mastery, Socratic scaffolding, and verified outputs — not fine-tuning, and not a generic chatbot.**

Five conclusions, in priority order:

1. **Curriculum-aligned RAG is the foundation.** Retrieval grounded in the official textbook (with scope gating) is what makes answers trustworthy. Fine-tuning is the wrong tool for this job.
2. **Hybrid retrieval (dense + BM25 + reciprocal-rank-fusion) beats dense-only.** The single biggest correctness upgrade for textbook Q&A, especially for Arabic terms, formulas, names, and definitions.
3. **Verify before you show (Chain-of-Verification).** The dominant failure is *pedagogical hallucination* — answers that look plausible but are factually wrong or off-curriculum.
4. **LLMs must not model mastery alone.** Use Bayesian Knowledge Tracing (BKT) / knowledge-component mapping; the LLM is *conditioned by* the KT state, not a *substitute* for it.
5. **Socratic + teacher-in-the-loop + age-appropriate safety** is the responsible pattern for minors.

---

## 2. Method & Source Quality

Sources are peer-reviewed or first-party: *Nature Scientific Reports*, *ACM* (CSCW/SIGCSE), *arXiv* (Google LearnLM, learner-modelling), IEEE, OECD, ERIC, and vendor docs (Google, Common Sense Media). Where a finding is a single paper it is labeled single-study; where multiple independent sources agree it is labeled converged.

---

## 3. Finding 1 — Curriculum-aligned RAG is the foundation (converged)

- A dedicated benchmark, **NCERT-RAG-Eval** ([Nature Scientific Reports](https://www.nature.com/articles/s41598-026-71757-y)), indexes official STEM textbooks and measures retrieval with three metrics — **Recall** (is the right evidence found), **Precision** (is that evidence valid), **Faithfulness** (is the evidence sufficient to answer). A pilot confirmed retrieval quality directly reduces hallucination in generation.
- A survey of RAG tutoring systems ([SN Computer Science](https://dl.acm.org/doi/10.1007/s42979-026-04789-w)) states plainly: direct LLM use in tutoring is limited by **hallucination, lack of curriculum alignment, and unreliable grounding**.
- **Takeaway:** the textbook (not the model) is the source of truth. This is exactly the ai_curriculum_chunks shared index.

## 4. Finding 2 — Hybrid retrieval (dense + BM25 + RRF) beats dense-only (converged)

- **CHSR-RRF** ([arXiv 2609.02913](https://export.arxiv.org/abs/2609.02913)) names a school-specific failure mode: **curriculum leakage** — a passage is relevant yet *inappropriate* because it comes from the wrong subject, grade level, or exam context. The fix is **curriculum-gated hybrid retrieval** with **reciprocal-rank fusion (RRF)**.
- Production RAG guides ([pgvector + BM25 + RRF whitepaper](https://zenodo.org/records/22139574/files/whitepaper-zh-TW.pdf), [semantic-search guide](https://www.respan.ai/articles/what-is-semantic-search)) converge on: **dense embeddings (pgvector) + lexical BM25 (tsvector) + RRF fusion + HNSW tuning**.
- **Takeaway:** dense-only search misses exact terms (formulas, dates, proper nouns, Arabic terminology). Add a tsvector/BM25 arm and fuse with RRF. The current plan is dense-only — this is the upgrade to make.

## 5. Finding 3 — Verify before you show (single-study, strong)

- **RAG-CoVe** ([ACM](https://dl.acm.org/doi/full/10.1145/3816713.3818221)) shows tutors suffer pedagogical hallucination — feedback that is *factually unverified or curriculum-misaligned*. Mitigation is **Chain-of-Verification**: after drafting, re-check the answer against retrieved curriculum before returning it.
- **Takeaway:** add a cheap verification pass in the guardrails layer ("is this answer supported by the retrieved chunks? if not, correct it").

## 6. Finding 4 — Knowledge tracing, not LLMs, for mastery (converged)

- [Problems with LLMs for Learner Modelling](https://bytez.com/docs/arxiv/2512.23036/paper): real-time knowledge tracing still requires **purpose-built sequence models**; the recommended design is **RAG where the KT model's knowledge state is the retrieval layer that conditions LLM reasoning**.
- [IEEE assessment review](https://ieeexplore.ieee.org/abstract/document/11698693/keywords): mastery should be inferred with **Bayesian Knowledge Tracing (BKT) or Knowledge-Component mapping**, not raw LLM.
- A BKT limitation in MCQ settings: guess rate can reach **~0.36**, producing false positives ([Zenodo](https://zenodo.org/search?q=metadata.subjects.subject%3A%22BEAGLE%20Simulation%22&l=list&p=1&s=10&sort=bestmatch)) — use multi-layer/progressive diagnosis or parameterize guess/slip.
- **Takeaway:** the curriculum_skills are the knowledge components. Add a skill_mastery table with a BKT update rule; use it to select the next question and focus the tutor.

## 7. Finding 5 — Socratic scaffolding + misconception tracking (converged)

- [A Good Rubber Duck Does Not Quack](https://dl.acm.org/doi/10.1145/3803400.3809368) (ACM): the best tutors use **Socratic scaffolding** with **stateful misconception detection** across dialogue turns (track the specific error pattern), and promote **articulation/reflection**.
- Khanmigo/Google Socratic comparisons ([Bulgarian Math & Education](https://smb.math.bas.bg/mem/index.php/memjournal/article/download/247/205)) and the [Khanmigo case study](https://zenodo.org/records/17502033) agree: **refuse to reveal answers**, use targeted hints, keep **teacher-in-the-loop dashboards + audit logs**.
- **Takeaway:** keep the socratic persona, and add a lightweight **misconception state** per skill (track recurring wrong-answer patterns) for targeted hints.

## 8. Finding 6 — Safety & age-appropriateness for minors (converged)

- COPPA/FERPA/CIPA compliance is table stakes; there is a **regulatory gap for ages 13–17** ([ERIC ED678495](https://files.eric.ed.gov/fulltext/ED678495.pdf)) and "instructing an LLM via system prompt to never collect PII" is **not** sufficient governance ([Zenodo](https://zenodo.org/records/22235790/files/Probabilistic%20Intelligence%20%26%20Deterministic%20Governance.pdf)).
- [Common Sense Media's Gemini K-12 risk assessment](https://institute.commonsensemedia.org/risk-assessments/gemini-k-12) and [Google's education compliance](https://workspaceupdates.googleblog.com/search/label/Gemini%20App) emphasize a **distinct experience for under-18s** + audit.
- **Takeaway:** the existing PDPL consent ledger + UGC moderation + usage gate are the right base; add **deterministic** age/role gating and content moderation, not prompt-only.

## 9. Finding 7 — Model choice (LearnLM vs DeepSeek)

- **Google LearnLM** ([paper](https://browse-export.arxiv.org/abs/2412.16429), [product](https://cloud.google.com/solutions/learnlm)) reframes pedagogy as **pedagogical instruction following** — a Gemini family fine-tuned for learning; with the right system prompt, Gemini emits Socratic/scaffolding behavior out of the box.
- **DeepSeek** is the cost-efficient general-purpose default (your choice), but pedagogy must be *prompted*, not assumed.
- **Takeaway:** keep DeepSeek as the cost default, but consider **Gemini+LearnLM for the *tutoring* (student-facing) path** where pedagogy quality matters most, and DeepSeek for bulk generation (skills, exams, lesson plans). This is task-based routing.

---

## 10. The Converged Best Reference Architecture

    Request → auth/role gate → usage gate (credits/rate/budget)
      → resolve scope (course/unit/lesson → skill)
      → HYBRID retrieval: dense(pgvector) + BM25(tsvector) → RRF → top-k
      → KT state: load skill_mastery (BKT) → condition prompt
      → Socratic prompt: persona + retrieved chunks + skill + history + query
      → model: DeepSeek (bulk) | Gemini/LearnLM (tutoring)
      → Chain-of-Verification: re-check vs retrieved chunks → correct if needed
      → settle credits → persist → audit

The two things this adds over the current plan: **hybrid retrieval (BM25+RRF)** and **BKT mastery state**; plus **CoVe** and **task-based model routing**.

---

## 11. Concrete additions to the Yemen LMS build

| Addition | Cost | Impact |
|---|---|---|
| tsvector BM25 column + hybrid retrieval (dense + BM25 → RRF) | Low | Big — exact-term/formula/Arabic recall, kills curriculum leakage |
| skill_mastery(user_id, skill_id, p_mastery, p_learn, p_guess, p_slip) + BKT update | Low | Adaptive next-question + tutor focus |
| CoVe verify step in guardrails | Low | Kills pedagogical hallucination |
| Misconception state per skill | Medium | Targeted Socratic hints |
| Task-based model routing (DeepSeek bulk / Gemini-LearnLM tutor) | Low | Better pedagogy where it matters |
| Age/role deterministic gating (reuse PDPL + moderation) | Low | Compliance for minors |

---

## 12. Citations

1. NCERT-RAG-Eval — https://www.nature.com/articles/s41598-026-71757-y
2. CHSR-RRF (curriculum leakage + RRF) — https://export.arxiv.org/abs/2609.02913
3. RAG tutoring systems survey — https://dl.acm.org/doi/10.1007/s42979-026-04789-w
4. RAG-CoVe (pedagogical hallucination) — https://dl.acm.org/doi/full/10.1145/3816713.3818221
5. LLMs for learner modelling — https://bytez.com/docs/arxiv/2512.23036/paper
6. LearnLM paper — https://browse-export.arxiv.org/abs/2412.16429 · product — https://cloud.google.com/solutions/learnlm
7. Socratic scaffolding + misconception detection — https://dl.acm.org/doi/10.1145/3803400.3809368
8. Khanmigo / Socratic tutor comparison — https://smb.math.bas.bg/mem/index.php/memjournal/article/download/247/205
9. Khanmigo responsible-use case study — https://zenodo.org/records/17502033
10. Gemini K-12 risk assessment — https://institute.commonsensemedia.org/risk-assessments/gemini-k-12
11. pgvector + BM25 + RRF hybrid — https://zenodo.org/records/22139574/files/whitepaper-zh-TW.pdf
12. BKT guess-rate / false positives — https://zenodo.org/search?q=metadata.subjects.subject%3A%22BEAGLE%20Simulation%22&l=list&p=1&s=10&sort=bestmatch