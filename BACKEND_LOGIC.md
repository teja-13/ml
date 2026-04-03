# BACKEND_LOGIC: ML Modeling Specification (Publication-Level)

## Abstract
This document formalizes the machine-learning and algorithmic core used by the resume analysis platform. It focuses exclusively on model formulation, data representation, inference workflow, and methodological limits. The deployed system is an interpretable hybrid pipeline that combines statistical information retrieval with deterministic rule-based reasoning. It does not currently perform supervised end-to-end training on a labeled historical dataset.

## 1. Model Scope and Scientific Positioning
The production analyzer should be classified as a hybrid ATS-style scoring engine composed of:

1. A vector-space text similarity model: TF-IDF + cosine similarity.
2. A symbolic skill-coverage model: lexicon-constrained exact substring matching.
3. A heuristic recommendation model: threshold-conditioned policy rules.

This is not a fine-tuned transformer, not a regression model trained on recruiter labels, and not a learned ranking model. Any scientific reporting must clearly state that scores are similarity-derived, not learned preference predictions.

## 2. Dataset and Training Provenance
### 2.1 What dataset is used today
No persistent supervised training dataset is used in the current implementation.

At inference time, each request constructs a transient 2-document corpus:

1. Resume text extracted from uploaded PDF.
2. User-provided job description text.

The TF-IDF vocabulary and inverse-document-frequency weights are fit on this transient pair only.

### 2.2 What is learned vs not learned
Learned per request:

1. Vocabulary terms present in the two documents.
2. IDF weights computed over the pair.

Not learned globally:

1. No cross-user model parameters.
2. No checkpoint file persisted between runs.
3. No labeled fit function mapping text pairs to recruiter-grounded scores.

### 2.3 Skills knowledge source
The skills detector uses a static curated lexicon declared in the codebase. This lexicon is a rule base, not a trained ontology.

## 3. Formal Data Model
Let:

- $r$ be the resume text sequence.
- $j$ be the job description text sequence.
- $\mathcal{D}=\{r,j\}$ be the request corpus.

After normalization, the vectorizer builds vocabulary $V$ and returns:

$$
X \in \mathbb{R}^{2 \times |V|}
$$

where row $X_1$ corresponds to $r$ and row $X_2$ corresponds to $j$.

## 4. Text Extraction and Normalization Layer
### 4.1 PDF parsing
The pipeline parses each PDF page and concatenates extracted text. If text extraction yields an empty string, inference aborts with validation failure.

### 4.2 Normalization
Normalization used for keyword/skill checks is lightweight:

1. Lowercasing.
2. Newline-to-space replacement.

No stemming, lemmatization, OCR correction, de-duplication, or semantic expansion is applied in the current version.

## 5. Statistical Similarity Model
### 5.1 TF-IDF feature construction
The deployed vectorizer uses English stop-word filtering and standard TF-IDF weighting.

For term $t$ in document $d$:

$$
\text{tfidf}(t,d)=\text{tf}(t,d)\cdot\text{idf}(t)
$$

with:

$$
\text{idf}(t)=\log\left(\frac{N+1}{\text{df}(t)+1}\right)+1, \quad N=2
$$

Note: because $N=2$, IDF is highly local and request-specific.

### 5.2 Cosine scoring
The alignment score is cosine similarity between resume and JD vectors:

$$
s=\cos(X_1,X_2)=\frac{X_1\cdot X_2}{\|X_1\|\,\|X_2\|}
$$

Returned application score:

$$
\text{score}=\text{round}(100\cdot s, 2)
$$

### 5.3 Interpretation
Higher scores indicate stronger lexical overlap under bag-of-words assumptions. Score is not calibrated to interview probability or hiring probability.

## 6. Symbolic Skill-Coverage Model
Let $S$ be the static skill lexicon. Required skills are those skills whose exact substring appears in the job description:

$$
R=\{k\in S\mid k\subset j\}
$$

Found skills in resume:

$$
F=\{k\in R\mid k\subset r\}
$$

Missing skills:

$$
M=R\setminus F
$$

Properties:

1. Deterministic.
2. Explainable.
3. Sensitive to wording variation and synonym mismatch.

## 7. Heuristic Recommendation Policy
Recommendations are produced by threshold policy on score:

1. $\text{score}<45$: low-alignment guidance.
2. $45\le\text{score}<70$: medium-alignment guidance.
3. $\text{score}\ge70$: high-alignment refinement guidance.

If $|M|>0$, an additional targeted message is appended listing top missing skills. A generic ATS-writing suggestion is appended in all cases.

This is a rule policy, not a generative language model.

## 8. End-to-End ML Workflow
### 8.1 Operational flow diagram
```mermaid
flowchart TD
    A[Input: Resume PDF + Job Description] --> B[PDF Text Extraction]
    B --> C{Resume text non-empty?}
    C -- No --> X[Return validation error]
    C -- Yes --> D[Build corpus: resume + JD]
    D --> E[TF-IDF vectorization]
    E --> F[Cosine similarity]
    F --> G[Score normalization to percent]
    G --> H[Skill lexicon matching]
    H --> I[Missing and found skill sets]
    I --> J[Threshold-based suggestions]
    J --> K[Output: score, found_keywords, missing_skills, suggestions]
```

### 8.2 Sequence diagram
```mermaid
sequenceDiagram
    participant U as User Client
    participant B as Backend API
    participant M as ML Service

    U->>B: POST analyze (PDF, JD, JWT)
    B->>M: Multipart request (file, job_description)
    M->>M: Extract PDF text
    M->>M: TF-IDF fit_transform([resume, jd])
    M->>M: cosine_similarity(resume, jd)
    M->>M: Skill set detection and suggestions
    M-->>B: score + skills + suggestions
    B-->>U: Persisted normalized analysis response
```

## 9. Complexity and Runtime Behavior
Let:

- $L_r$ be resume token count.
- $L_j$ be JD token count.
- $|V|$ be unique vocabulary size in the pair.
- $|S|$ be static skills list size.

Approximate costs:

1. Text extraction: $O(\text{PDF pages} + \text{text length})$.
2. TF-IDF build on 2 docs: linear in combined tokenized length.
3. Cosine on two vectors: $O(|V|)$ sparse-effective.
4. Skill scan: $O(|S|\cdot (|r|+|j|))$ substring dependent.

Practical latency is dominated by PDF parsing and string processing, not by model arithmetic.

## 10. Failure Modes and Validity Threats
1. OCR limitation: image-only PDFs produce low or empty extractable text.
2. Lexical brittleness: synonyms and paraphrases may be undercounted.
3. Keyword stuffing risk: lexical overlap can be artificially inflated.
4. Local IDF instability: with $N=2$, term discrimination is highly pair-dependent.
5. Domain drift: static skills list may omit role-specific emerging tools.

## 11. Reproducibility and Determinism
The current inference path is near-deterministic for fixed inputs:

1. No stochastic decoding.
2. No random model sampling.
3. Deterministic vectorization and similarity operations.

Observed minor variability sources are primarily PDF extraction artifacts due to document encoding/layout.

## 12. Scientific Claims You Can Safely Make
You can claim:

1. The system computes interpretable lexical alignment between resume and JD.
2. The skill gap output is deterministic with explicit lexical rules.
3. The pipeline is transparent and auditable end-to-end.

You should not claim:

1. Human-like semantic understanding.
2. Recruiter-calibrated hiring probability prediction.
3. Performance on a labeled benchmark unless you introduce one.

## 13. Publication-Grade Upgrade Path
To transition from baseline IR pipeline to publishable predictive modeling:

1. Build labeled datasets of resume-JD pairs with expert-fit labels.
2. Introduce semantic encoders (for example sentence transformers).
3. Train regression/ranking heads and calibrate scores.
4. Evaluate with MAE/RMSE, ranking metrics, and fairness audits.
5. Add ablations comparing lexical-only vs semantic-only vs hybrid models.

## 14. Concise Model Inventory
Current deployment uses:

1. Statistical model: TF-IDF vector space representation.
2. Geometric model: cosine similarity.
3. Rule-based model: static skill lexicon matching.
4. Heuristic policy model: threshold-based recommendation rules.

No supervised global training checkpoint is used in the current production logic.
