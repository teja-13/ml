import os
import tempfile
from typing import List
import re
from pathlib import Path

import pdfplumber
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.model_inference import (
    load_pair_model,
    load_role_model,
    predict_pair_score,
    predict_role,
)
from app.skills import SKILLS

app = FastAPI(title="Resume Analyzer ML Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODELS_DIR = Path(__file__).resolve().parents[1] / "models"
PAIR_MODEL = load_pair_model(MODELS_DIR)
ROLE_MODEL = load_role_model(MODELS_DIR)


def extract_pdf_text(pdf_path: str) -> str:
    text_chunks: List[str] = []
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text() or ""
            text_chunks.append(page_text)
    return "\n".join(text_chunks).strip()


def normalize(text: str) -> str:
    return text.lower().replace("\n", " ")


def normalize_for_matching(text: str) -> str:
    # Normalize punctuation so aliases like node.js/nodejs and ci/cd are matched consistently.
    normalized = normalize(text)
    normalized = re.sub(r"[^a-z0-9]+", " ", normalized)
    return re.sub(r"\s+", " ", normalized).strip()


def get_keyword_presence(resume_text: str, job_text: str):
    resume_text = normalize_for_matching(resume_text)
    job_text = normalize_for_matching(job_text)

    required = [skill for skill in SKILLS if normalize_for_matching(skill) in job_text]
    found = [skill for skill in required if normalize_for_matching(skill) in resume_text]
    missing = [skill for skill in required if normalize_for_matching(skill) not in resume_text]

    return found, missing


def build_suggestions(score: float, missing_skills: List[str]) -> List[str]:
    suggestions: List[str] = []

    if score < 45:
        suggestions.append(
            "Your resume is currently weakly aligned. Tailor your summary and experience for this specific role."
        )
    elif score < 70:
        suggestions.append(
            "Your profile is moderately aligned. Add role-specific achievements with measurable impact."
        )
    else:
        suggestions.append(
            "Strong alignment detected. Improve by adding quantified business outcomes and project links."
        )

    if missing_skills:
        suggestions.append(
            "Address missing skills by adding relevant projects, certifications, or work examples: "
            + ", ".join(missing_skills[:8])
        )

    suggestions.append(
        "Use concise bullet points with action verbs and measurable results to improve ATS performance."
    )

    return suggestions


def blend_scores(lexical_score: float, model_score: float | None) -> float:
    if model_score is None:
        return lexical_score
    # Blend deterministic lexical alignment with learned supervision.
    return round((0.55 * lexical_score) + (0.45 * model_score), 2)


@app.get("/health")
def health():
    return {"ok": True, "service": "ml-service"}


@app.post("/analyze")
async def analyze_resume(file: UploadFile = File(...), job_description: str = Form(...)):
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    if len(job_description.strip()) < 20:
        raise HTTPException(status_code=400, detail="Job description must be at least 20 characters")

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_path = temp_file.name

        resume_text = extract_pdf_text(temp_path)
        if not resume_text:
            raise HTTPException(status_code=400, detail="Could not extract text from PDF")

        corpus = [resume_text, job_description]
        vectorizer = TfidfVectorizer(stop_words="english")
        tfidf_matrix = vectorizer.fit_transform(corpus)

        similarity = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0]
        lexical_score = round(float(similarity) * 100, 2)

        found_keywords, missing_skills = get_keyword_presence(resume_text, job_description)
        model_score = None
        model_probability = None

        if PAIR_MODEL is not None:
            pair_prediction = predict_pair_score(PAIR_MODEL, resume_text, job_description)
            model_score = pair_prediction["model_score"]
            model_probability = pair_prediction["model_match_probability"]

        score = blend_scores(lexical_score, model_score)
        suggestions = build_suggestions(score, missing_skills)

        predicted_resume_role = None
        predicted_job_role = None
        role_alignment = None
        if ROLE_MODEL is not None:
            predicted_resume_role = predict_role(ROLE_MODEL, resume_text)
            predicted_job_role = predict_role(ROLE_MODEL, job_description)
            role_alignment = predicted_resume_role == predicted_job_role

        return {
            "score": score,
            "lexical_score": lexical_score,
            "model_score": model_score,
            "model_match_probability": model_probability,
            "predicted_resume_role": predicted_resume_role,
            "predicted_job_role": predicted_job_role,
            "role_alignment": role_alignment,
            "missing_skills": missing_skills,
            "found_keywords": found_keywords,
            "suggestions": suggestions,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"ML processing failed: {str(exc)}")
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
