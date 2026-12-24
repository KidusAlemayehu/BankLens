# ADR 002: Human Review Gate and Shared Visibility Rule

- **Status:** Accepted
- **Context:** Automated PDF extraction can misread multi-column statements, notes, or unit scales, and uploaded reports may contain confidential drafts before review.
- **Decision:** Automated extraction and the review agent persist figures strictly as `pending_review`. Only `verified` metrics of `published` reports feed public analytics and guest RAG; guests and viewers are blocked from private uploads across every route, PDF download, search, and chat via one shared `AnnualReport::scopePublic()` / `isPublic()` rule.
- **Consequences:** No unverified or private figure can leak into public dashboards or citations, at the cost of requiring explicit reviewer approval and publication.
