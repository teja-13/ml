# AI Resume Analyzer and Job Matcher

Full-stack application that analyzes a PDF resume against a target job description and returns:

- Match score
- Missing skills
- Found keywords
- Actionable suggestions

The platform includes JWT-based authentication, historical analysis tracking, score analytics, and downloadable PDF reports.

## 1. System Overview

This project is split into three services:

- frontend: React + Vite SPA for authentication, upload, and dashboards
- backend: Node.js + Express API for auth, persistence, orchestration, report generation
- ml-service: FastAPI microservice for PDF text extraction and NLP scoring

High-level request flow:

1. User signs up/logs in to receive a JWT.
2. Frontend sends `POST /api/analyze` with multipart form data (`resume` file + `jobDescription`) and `Authorization: Bearer <token>`.
3. Backend validates token, validates file/job description, then forwards file and JD to ML service.
4. ML service extracts resume text from PDF, computes TF-IDF cosine similarity, and returns score + insights.
5. Backend stores normalized result in MongoDB and returns response to frontend.
6. User can view history, analytics, and download generated report PDF.

## 2. Tech Stack

Frontend:

- React 18
- Vite 5
- Tailwind CSS
- Framer Motion
- Recharts
- Axios

Backend:

- Node.js (ES modules)
- Express 4
- MongoDB + Mongoose
- JWT (`jsonwebtoken`)
- Password hashing (`bcryptjs`)
- Multipart handling (`multer`)
- PDF generation (`pdfkit`)
- HTTP client (`axios` + `form-data`)

ML Service:

- FastAPI
- Uvicorn
- pdfplumber
- scikit-learn (`TfidfVectorizer`, `cosine_similarity`)
- python-multipart

## 3. Repository Structure

```text
backend/
  src/
    controllers/
    middleware/
    models/
    routes/
    services/
frontend/
  src/
    components/
    context/
    pages/
    services/
ml-service/
  app/
    main.py
    skills.py
```

## 4. Data Model Documentation

### 4.1 User Model (`backend/src/models/User.js`)

Fields:

- `name` (String, required, trimmed)
- `email` (String, required, unique, lowercase, trimmed)
- `password` (String, required, bcrypt hash)
- timestamps (`createdAt`, `updatedAt`)

### 4.2 Analysis Model (`backend/src/models/Analysis.js`)

Fields:

- `user` (ObjectId ref `User`, required)
- `filename` (String, required)
- `jobDescription` (String, required)
- `score` (Number, required)
- `missingSkills` (String[], default `[]`)
- `suggestions` (String[], default `[]`)
- `foundKeywords` (String[], default `[]`)
- timestamps (`createdAt`, `updatedAt`)

Storage notes:

- Uploaded files are temporary and deleted after analysis.
- Analysis outputs are persisted and scoped by authenticated user.

## 5. Authentication and Security

Auth endpoints:

- `POST /api/auth/signup`
- `POST /api/auth/login`

Token behavior:

- JWT payload includes user id and email.
- Token expiry is 7 days.
- Protected endpoints require `Authorization: Bearer <token>`.

Client token handling:

- Frontend normalizes localStorage token values before sending requests.
- Invalid/legacy token values are cleared to avoid repeated invalid-token failures.

Server token handling:

- `authMiddleware` verifies token and attaches `req.user`.
- Auth middleware logs safe debug metadata for malformed/expired tokens.

## 6. ML Pipeline Details

Implementation: `ml-service/app/main.py`

Pipeline steps:

1. Validate upload content type (`application/pdf`).
2. Validate job description length (minimum 20 chars).
3. Extract text from each PDF page using `pdfplumber`.
4. Build corpus `[resume_text, job_description]`.
5. Vectorize with `TfidfVectorizer(stop_words="english")`.
6. Compute cosine similarity between resume and JD vectors.
7. Compute score as percentage rounded to 2 decimals.
8. Derive found/missing skills by intersecting JD terms with configured skills list (`ml-service/app/skills.py`) and resume text.
9. Build suggestions based on score thresholds and missing skills.

Returned payload shape:

```json
{
  "score": 78.55,
  "missing_skills": ["docker", "aws"],
  "found_keywords": ["python", "fastapi", "mongodb"],
  "suggestions": ["..."]
}
```

Known model behavior:

- This is a lexical similarity approach (TF-IDF), not an embedding-based semantic model.
- Skill matching uses a predefined static skill vocabulary.
- Score quality depends on extracted text quality from the PDF.

## 7. API Contract

Base URLs:

- Backend: `https://localhost:5000` (or `http://localhost:5000` when HTTPS is disabled)
- Frontend API target: `VITE_API_URL` (recommended local value: `/api`)
- ML service: `http://127.0.0.1:8000/analyze`

### 7.1 Health

- `GET /health` -> backend health
- `GET /health` on ML service -> ml-service health

### 7.2 Auth

`POST /api/auth/signup`

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "StrongPassword123"
}
```

`POST /api/auth/login`

```json
{
  "email": "jane@example.com",
  "password": "StrongPassword123"
}
```

Auth response:

```json
{
  "token": "<jwt>",
  "user": {
    "id": "...",
    "name": "Jane Doe",
    "email": "jane@example.com"
  }
}
```

### 7.3 Analyze Resume

`POST /api/analyze`

- Content-Type: `multipart/form-data`
- Fields:
  - `resume`: PDF file (max 5 MB)
  - `jobDescription`: string (min 20 chars)
- Auth required: yes

Example success (`201`):

```json
{
  "id": "69cbec3a0457257f10786cf3",
  "score": 33.59,
  "missing_skills": [],
  "suggestions": [
    "Your resume is currently weakly aligned. Tailor your summary and experience for this specific role.",
    "Use concise bullet points with action verbs and measurable results to improve ATS performance."
  ],
  "found_keywords": ["python", "fastapi", "mongodb", "aws", "docker"],
  "createdAt": "2026-03-31T15:46:02.345Z"
}
```

### 7.4 Historical Data and Reports

- `GET /api/analyses`
- `GET /api/analyses/analytics`
- `GET /api/analyses/:id/report` (PDF stream)

## 8. Validation Rules and Limits

- Resume must be PDF (`application/pdf`).
- Max file size is 5 MB.
- Job description must be at least 20 characters.
- Protected routes require valid JWT.

## 9. Setup and Local Development

Prerequisites:

- Node.js 18+
- Python 3.10+
- MongoDB

### 9.1 Environment Files

## 10. Training With All Datasets

This project now supports optional trained artifacts in `ml-service/models/`.

### 10.1 Get Full Hugging Face Dataset

Your current endpoint (`/first-rows`) only returns a preview. For full data you have two options.

Option A (recommended): use Hugging Face `datasets` library in Python (this is what training script uses).

```bash
cd ml-service
python -c "from datasets import load_dataset; ds=load_dataset('callmeech/resume-score-details', split='train'); print(ds.num_rows)"
```

Option B: paginate the datasets-server `/rows` endpoint.

```powershell
$base = "https://datasets-server.huggingface.co/rows?dataset=callmeech%2Fresume-score-details&config=default&split=train"
$offset = 0
$length = 100
while ($true) {
  $url = "$base&offset=$offset&length=$length"
  $resp = Invoke-RestMethod -Uri $url -Method Get
  if (-not $resp.rows -or $resp.rows.Count -eq 0) { break }
  $resp.rows | ConvertTo-Json -Depth 20 | Out-File -FilePath "hf_rows_$offset.json" -Encoding utf8
  $offset += $length
}
```

### 10.2 Train Models Using All 3 Datasets

The training script consumes:

1. Hugging Face pair dataset (`callmeech/resume-score-details`) for pairwise score/match learning.
2. `archive/train.csv` for resume role classification.
3. `archive (1)/resumes_dataset.jsonl` for resume role classification.

Run:

```bash
cd ml-service
pip install -r requirements.txt
python -m app.train_models
```

Artifacts created:

1. `ml-service/models/pair_model.joblib`
2. `ml-service/models/role_model.joblib`

### 10.3 Use Trained Models In Runtime

Start the ML service as usual:

```bash
cd ml-service
uvicorn app.main:app --reload --port 8000
```

If model artifacts are present, `/analyze` blends:

1. lexical TF-IDF score (existing behavior)
2. supervised pair model score (new)

and also returns role predictions/alignment.

Create files:

- `backend/.env` (copy from `backend/.env.example`)
- `frontend/.env` (copy from `frontend/.env.example`, optional if using default URL)

`backend/.env` example:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/resume_analyzer
JWT_SECRET=change_this_secret
ML_SERVICE_URL=http://127.0.0.1:8000/analyze
CLIENT_URL=https://localhost:5173
ENABLE_HTTPS=false
SSL_KEY_PATH=
SSL_CERT_PATH=
```

To run backend over HTTPS locally, set:

1. `ENABLE_HTTPS=true`
2. `SSL_KEY_PATH` to your `.key` file
3. `SSL_CERT_PATH` to your `.crt`/`.pem` file

Then update frontend API URL to `https://localhost:5000/api` or use a dev proxy.

`frontend/.env` example:

```env
VITE_API_URL=/api
```

### 9.2 Install Dependencies

Backend:

```powershell
cd backend
npm install
```

Frontend:

```powershell
cd ../frontend
npm install
```

ML service:

```powershell
cd ../ml-service
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
```

### 9.3 Run Services

ML service:

```powershell
cd ml-service
.\.venv\Scripts\activate
uvicorn app.main:app --reload --port 8000
```

Backend:

```powershell
cd backend
npm run dev
```

Frontend:

```powershell
cd frontend
npm run dev
```

Open: `https://localhost:5173`

## 10. Troubleshooting

### Invalid token on analyze

Symptoms:

- `POST /api/analyze` returns `401 Invalid token`

Checklist:

1. Ensure request has header `Authorization: Bearer <jwt>`.
2. Re-login if token is expired.
3. Confirm backend `JWT_SECRET` has not changed after token issuance.
4. Check backend auth logs for `reason` (`expired`, `malformed`, `invalid`).

### PDF upload errors

Symptoms and causes:

- `Resume PDF is required`: missing `resume` multipart field
- `Only PDF files are supported`: non-PDF MIME type
- `File too large`: file exceeds 5 MB multer limit
- `Could not extract text from PDF`: scanned/image-only or malformed PDF

### Service connectivity

- Backend health: `http://127.0.0.1:5000/health`
- ML health: `http://127.0.0.1:8000/health`
- Verify `ML_SERVICE_URL` points to running ML service.

## 11. Current Verification Status

Manual runtime verification completed on March 31, 2026:

- Backend health check: pass
- ML health check: pass
- Authenticated PDF analyze request: pass (`201 Created`)
- Frontend dev server: running at `http://localhost:5173`

## 12. Dataset, Training, and Model Provenance (Research-Grade Statement)

This section answers a common research question directly: "What dataset was used to train the resume evaluation model?"

### 12.1 Short answer

- There is no offline supervised training pipeline in the current implementation.
- No labeled benchmark dataset (for example, "good resume" versus "bad resume") is used.
- No persisted learned model artifact is loaded at runtime (such as `.pkl`, `.pt`, or `.onnx`).

### 12.2 What data is used during analysis

For each request, the ML service constructs a two-document runtime corpus:

1. Document A: extracted text from the uploaded resume PDF.
2. Document B: job description text submitted by the user.

These two documents are transformed with `TfidfVectorizer(stop_words="english")` and compared using cosine similarity. Therefore, scoring is query-dependent and computed on demand from request-time inputs.

### 12.3 Skill dataset used in keyword diagnostics

The system includes a curated static lexicon in `ml-service/app/skills.py` (for example: `python`, `react`, `fastapi`, `docker`, `aws`, `machine learning`, and others).

- This list is not a trained model.
- It acts as a controlled vocabulary for deterministic keyword-presence diagnostics.
- Required skills are inferred by intersecting this vocabulary with the job description text.

### 12.4 Implication for scientific claims

The current system should be described as an information-retrieval style lexical matching engine with rule-based post-processing, not a trained ranking model. Suitable claim wording:

- "The prototype performs unsupervised lexical relevance scoring using TF-IDF cosine similarity and dictionary-based skill gap analysis."

Unsuitable claim wording:

- "The model was trained on a large resume dataset."

## 13. Formal Methodology

### 13.1 Notation

- Let $r$ be the resume text extracted from PDF.
- Let $j$ be the job description text.
- Let $\mathcal{C} = [r, j]$ be the runtime corpus.

### 13.2 Vectorization

TF-IDF vectors are computed over the two-document corpus:

$$
\mathbf{v}_r = \text{TFIDF}(r, \mathcal{C}), \quad
\mathbf{v}_j = \text{TFIDF}(j, \mathcal{C})
$$

### 13.3 Similarity and score

Cosine similarity is calculated as:

$$
\operatorname{sim}(r, j) = \frac{\mathbf{v}_r \cdot \mathbf{v}_j}{\|\mathbf{v}_r\|\,\|\mathbf{v}_j\|}
$$

The user-facing score is:

$$
\operatorname{score} = \operatorname{round}(100 \times \operatorname{sim}(r, j), 2)
$$

### 13.4 Skill-gap extraction

Let $S$ be the static skills list from `ml-service/app/skills.py`.

- Required skills: $R = \{s \in S \mid s \in j\}$
- Found skills: $F = \{s \in R \mid s \in r\}$
- Missing skills: $M = R \setminus F$

This is exact substring matching after lowercase normalization.

### 13.5 Suggestion generation

Suggestion text is generated by deterministic thresholds:

- score < 45: low-alignment guidance
- 45 <= score < 70: moderate-alignment guidance
- score >= 70: high-alignment improvement guidance
- if $M \neq \varnothing$: append missing-skills recommendation
- append ATS writing recommendation

## 14. Backend Analysis Workflow (Controller-Level Explanation)

Primary endpoint: `POST /api/analyze`.

Execution path:

1. `analysisRoutes.js` applies `authMiddleware` and `upload.single("resume")`.
2. `analysisController.analyzeResume` validates:
  - resume file exists
  - job description length >= 20 characters
3. Backend calls `analyzeWithML(uploadedPath, jobDescription)`.
4. `backend/src/services/mlService.js` sends multipart request to ML service URL (`ML_SERVICE_URL`).
5. ML response fields (`score`, `missing_skills`, `found_keywords`, `suggestions`) are mapped into MongoDB schema fields.
6. `Analysis` document is created and returned as normalized JSON response.
7. Temporary uploaded file is deleted in `finally` block.

Error propagation policy:

- If ML service returns FastAPI `detail`, backend maps it to `502` with readable message.
- Unhandled backend exceptions flow through Express error middleware.

Data persistence policy:

- Persisted: filename, JD text, score, found/missing lists, suggestions, timestamps.
- Not persisted: raw resume full text extracted by ML service.

## 15. Model Inventory and Classification

The project currently uses the following model classes:

1. Statistical text feature model:
  - `scikit-learn` `TfidfVectorizer`
  - Fit scope: current two-document request corpus only
2. Geometric similarity metric:
  - cosine similarity on TF-IDF vectors
3. Rule-based decision modules:
  - static skills lexicon matching
  - threshold-based suggestion policy

What is not currently used:

- No transformer embeddings (BERT, RoBERTa, SBERT, etc.)
- No fine-tuning loop
- No cross-encoder reranker
- No LLM scoring prompt
- No active learning or feedback retraining

## 16. End-to-End Sequence (Operational Workflow)

1. User authenticates via `POST /api/auth/login` or `POST /api/auth/signup`.
2. Frontend stores JWT and includes it as Bearer token in protected API requests.
3. User submits PDF + JD from Analyzer page.
4. Backend verifies JWT in `authMiddleware`.
5. Multer stores uploaded PDF in backend temporary uploads directory.
6. Backend forwards data to FastAPI ML endpoint.
7. ML service:
  - validates request
  - writes temp PDF
  - extracts text with `pdfplumber`
  - computes TF-IDF/cosine score
  - computes found/missing skills
  - generates suggestions
  - deletes temp PDF
8. Backend stores result in MongoDB.
9. Frontend renders score ring, keyword diagnostics, and suggestions.
10. User can open history, analytics trend, or download generated PDF report.

## 17. Threats to Validity and Known Limitations

1. Lexical mismatch sensitivity:
  - TF-IDF rewards token overlap and may under-score semantically similar but differently worded content.
2. PDF extraction quality dependence:
  - image-only or poorly encoded PDFs reduce recovered text quality.
3. Vocabulary boundary effects:
  - missing-skills output is limited to static `SKILLS` entries.
4. No supervised calibration:
  - score is similarity-derived, not trained against recruiter judgments.
5. Domain adaptation gap:
  - no industry-specific tuning (for example healthcare, finance, legal).

## 18. Reproducibility Notes

To reproduce a score exactly, keep all of the following fixed:

1. Same resume PDF bytes.
2. Same job description text.
3. Same `SKILLS` lexicon content/order.
4. Same dependency versions in `ml-service/requirements.txt`.
5. Same preprocessing assumptions (lowercasing and newline normalization).

Given these constraints, the algorithm is deterministic for a given request input pair.

## 19. Research-Grade Expansion Roadmap (If You Want a Trainable Model)

1. Build or adopt a labeled dataset:
  - tuples `(resume, JD, relevance_label)` from expert annotations.
2. Split protocol:
  - train/validation/test with leakage controls by candidate and company.
3. Baselines:
  - TF-IDF cosine baseline (current), BM25, sentence-embedding bi-encoder.
4. Supervised models:
  - gradient boosting or transformer cross-encoder for relevance prediction.
5. Metrics:
  - Pearson/Spearman with human ratings, nDCG, precision@k, calibration error.
6. Fairness and compliance:
  - audit disparate impact and sensitive-attribute leakage.
7. Deployment controls:
  - model versioning, drift monitoring, rollback strategy, and evaluation registry.

## 20. Citation-Ready Summary

This system is a production-oriented full-stack prototype for resume-job matching that combines:

- secure authenticated workflow (JWT + protected API routes),
- microservice orchestration (Express <-> FastAPI),
- deterministic lexical scoring (TF-IDF cosine), and
- interpretable skill-gap diagnostics (static lexicon matching).

At present, the analyzer is an unsupervised, request-time relevance estimator rather than a model trained on a historical annotated dataset. This architecture prioritizes simplicity, explainability, and ease of deployment while providing a clear pathway to future supervised learning research.
