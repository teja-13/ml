from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import joblib


@dataclass
class PairModelBundle:
    vectorizer: object
    regressor: object
    classifier: object


@dataclass
class RoleModelBundle:
    vectorizer: object
    classifier: object


def combine_pair_text(resume_text: str, job_description: str) -> str:
    return f"resume: {resume_text}\njob: {job_description}"


def _safe_prob(classifier, features) -> float:
    if hasattr(classifier, "predict_proba"):
        return float(classifier.predict_proba(features)[0][1])

    if hasattr(classifier, "decision_function"):
        margin = float(classifier.decision_function(features)[0])
        return 1.0 / (1.0 + pow(2.718281828, -margin))

    prediction = int(classifier.predict(features)[0])
    return float(prediction)


def load_pair_model(models_dir: str | Path) -> Optional[PairModelBundle]:
    artifact = Path(models_dir) / "pair_model.joblib"
    if not artifact.exists():
        return None

    data = joblib.load(artifact)
    return PairModelBundle(
        vectorizer=data["vectorizer"],
        regressor=data["regressor"],
        classifier=data["classifier"],
    )


def load_role_model(models_dir: str | Path) -> Optional[RoleModelBundle]:
    artifact = Path(models_dir) / "role_model.joblib"
    if not artifact.exists():
        return None

    data = joblib.load(artifact)
    return RoleModelBundle(
        vectorizer=data["vectorizer"],
        classifier=data["classifier"],
    )


def predict_pair_score(bundle: PairModelBundle, resume_text: str, job_description: str) -> dict:
    text = combine_pair_text(resume_text, job_description)
    features = bundle.vectorizer.transform([text])

    score = float(bundle.regressor.predict(features)[0])
    score = max(0.0, min(100.0, score))

    match_probability = _safe_prob(bundle.classifier, features)
    match_probability = max(0.0, min(1.0, match_probability))

    return {
        "model_score": round(score, 2),
        "model_match_probability": round(match_probability, 4),
    }


def predict_role(bundle: RoleModelBundle, text: str) -> str:
    features = bundle.vectorizer.transform([text])
    return str(bundle.classifier.predict(features)[0])
