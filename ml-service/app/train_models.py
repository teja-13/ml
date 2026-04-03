from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

import joblib
import pandas as pd
from datasets import load_dataset
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import accuracy_score, mean_absolute_error, roc_auc_score
from sklearn.model_selection import train_test_split


def _norm_text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=True)
    return str(value).strip()


def _candidate_paths() -> List[Path]:
    root = Path(__file__).resolve().parents[2]
    return [
        root / "archive" / "train.csv",
        root / "archive (1)" / "resumes_dataset.jsonl",
    ]


def _first_present(row: Dict[str, Any], keys: Iterable[str]) -> Any:
    for key in keys:
        if key in row and row[key] not in (None, ""):
            return row[key]
    return None


def _extract_score(row: Dict[str, Any]) -> Optional[float]:
    def _normalize_score(raw: Any) -> Optional[float]:
        try:
            score = float(raw)
        except Exception:
            return None
        if score <= 1:
            return score * 100.0
        if score <= 10:
            return score * 10.0
        return score

    direct = _first_present(
        row,
        [
            "score",
            "overall_score",
            "final_score",
            "aggregated_score",
            "match_score",
        ],
    )
    if direct is not None:
        normalized = _normalize_score(direct)
        if normalized is not None:
            return normalized

    aggregated = row.get("aggregated_scores")
    if isinstance(aggregated, dict):
        candidate = _first_present(
            aggregated,
            [
                "overall",
                "overall_score",
                "weighted_score",
                "final_score",
                "total_score",
            ],
        )
        if candidate is not None:
            normalized = _normalize_score(candidate)
            if normalized is not None:
                return normalized

    output = row.get("output")
    if isinstance(output, dict):
        scores = output.get("scores")
        if isinstance(scores, dict):
            agg = scores.get("aggregated_scores")
            if isinstance(agg, dict):
                macro = _normalize_score(agg.get("macro_scores"))
                micro = _normalize_score(agg.get("micro_scores"))
                if macro is not None and micro is not None:
                    return (macro + micro) / 2.0
                candidate = _first_present(
                    agg,
                    ["overall", "overall_score", "weighted_score", "final_score", "total_score"],
                )
                normalized = _normalize_score(candidate)
                if normalized is not None:
                    return normalized

    return None


def _extract_label(row: Dict[str, Any], fallback_score: Optional[float]) -> int:
    direct = _first_present(
        row,
        [
            "label",
            "match_label",
            "matched",
            "is_match",
            "result",
            "decision",
            "outcome",
        ],
    )
    if direct is not None:
        text = str(direct).strip().lower()
        if text in {"1", "true", "yes", "matched", "invite", "invitation", "positive"}:
            return 1
        if text in {"0", "false", "no", "mismatched", "reject", "rejection", "negative"}:
            return 0

    if fallback_score is not None:
        return 1 if fallback_score >= 60 else 0

    return 0


def load_hf_pair_dataset(dataset_name: str) -> pd.DataFrame:
    try:
        ds = load_dataset(dataset_name, split="train")
    except Exception as exc:
        # Some community datasets contain row-level schema drift that can fail Arrow casting.
        # Streaming avoids strict cast-time materialization and lets us process robustly.
        print(f"Falling back to streaming mode for {dataset_name}: {exc}")
        ds = load_dataset(dataset_name, split="train", streaming=True)
    rows: List[Dict[str, Any]] = []

    for row in ds:
        row = dict(row)
        input_payload = row.get("input") if isinstance(row.get("input"), dict) else {}
        resume_text = _norm_text(
            _first_present(
                {**row, **({"resume": input_payload.get("resume")} if input_payload else {})},
                [
                    "resume_text",
                    "resume",
                    "candidate_resume",
                    "candidate_profile",
                    "cv_text",
                ],
            )
        )
        jd_text = _norm_text(
            _first_present(
                {
                    **row,
                    **(
                        {"job_description": input_payload.get("job_description")}
                        if input_payload
                        else {}
                    ),
                },
                [
                    "job_description",
                    "jd_text",
                    "job_text",
                    "job_posting",
                    "position_description",
                ],
            )
        )

        if not resume_text or not jd_text:
            continue

        score = _extract_score(row)
        label = _extract_label(row, score)

        rows.append(
            {
                "resume_text": resume_text,
                "job_description": jd_text,
                "score": max(0.0, min(100.0, float(score if score is not None else label * 100.0))),
                "label": label,
            }
        )

    return pd.DataFrame(rows)


def train_pair_model(df: pd.DataFrame, models_dir: Path) -> None:
    text = "resume: " + df["resume_text"] + "\njob: " + df["job_description"]
    y_score = df["score"].astype(float)
    y_label = df["label"].astype(int)

    X_train, X_test, ys_train, ys_test, yl_train, yl_test = train_test_split(
        text,
        y_score,
        y_label,
        test_size=0.2,
        random_state=42,
        stratify=y_label,
    )

    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), max_features=60000)
    X_train_vec = vectorizer.fit_transform(X_train)
    X_test_vec = vectorizer.transform(X_test)

    regressor = Ridge(alpha=1.0)
    regressor.fit(X_train_vec, ys_train)
    pred_score = regressor.predict(X_test_vec)

    classifier = LogisticRegression(max_iter=2000, class_weight="balanced")
    classifier.fit(X_train_vec, yl_train)
    pred_label = classifier.predict(X_test_vec)
    pred_prob = classifier.predict_proba(X_test_vec)[:, 1]

    mae = mean_absolute_error(ys_test, pred_score)
    acc = accuracy_score(yl_test, pred_label)
    auc = roc_auc_score(yl_test, pred_prob)
    print(f"pair_model -> mae={mae:.3f} acc={acc:.3f} auc={auc:.3f}")

    joblib.dump(
        {
            "vectorizer": vectorizer,
            "regressor": regressor,
            "classifier": classifier,
            "metrics": {"mae": float(mae), "accuracy": float(acc), "auc": float(auc)},
        },
        models_dir / "pair_model.joblib",
    )


def _find_text_column(df: pd.DataFrame) -> str:
    for col in ["Text", "text", "resume_text", "Resume", "resume", "Summary"]:
        if col in df.columns:
            return col
    return df.columns[0]


def _find_label_column(df: pd.DataFrame) -> Optional[str]:
    for col in ["Category", "category", "label", "Role", "job_title"]:
        if col in df.columns:
            return col
    return None


def load_role_dataset(csv_path: Path, jsonl_path: Path) -> pd.DataFrame:
    frames = []

    if csv_path.exists():
        try:
            csv_df = pd.read_csv(csv_path)
        except Exception as exc:
            print(f"role_model -> retrying CSV parse with tolerant settings: {exc}")
            csv_df = pd.read_csv(csv_path, engine="python", on_bad_lines="skip")
        text_col = _find_text_column(csv_df)
        label_col = _find_label_column(csv_df)
        if label_col is not None:
            frames.append(
                pd.DataFrame(
                    {
                        "text": csv_df[text_col].astype(str),
                        "label": csv_df[label_col].astype(str),
                    }
                )
            )

    if jsonl_path.exists():
        jsonl_df = pd.read_json(jsonl_path, lines=True)
        text_col = _find_text_column(jsonl_df)
        label_col = _find_label_column(jsonl_df)
        if label_col is not None:
            frames.append(
                pd.DataFrame(
                    {
                        "text": jsonl_df[text_col].astype(str),
                        "label": jsonl_df[label_col].astype(str),
                    }
                )
            )

    if not frames:
        return pd.DataFrame(columns=["text", "label"])

    merged = pd.concat(frames, ignore_index=True)
    merged = merged.dropna().drop_duplicates().reset_index(drop=True)
    return merged


def train_role_model(df: pd.DataFrame, models_dir: Path) -> None:
    if df.empty:
        print("role_model -> skipped (no labeled local role data found)")
        return

    X_train, X_test, y_train, y_test = train_test_split(
        df["text"],
        df["label"],
        test_size=0.2,
        random_state=42,
        stratify=df["label"],
    )

    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), max_features=80000)
    X_train_vec = vectorizer.fit_transform(X_train)
    X_test_vec = vectorizer.transform(X_test)

    classifier = LogisticRegression(max_iter=2000, class_weight="balanced", multi_class="auto")
    classifier.fit(X_train_vec, y_train)

    preds = classifier.predict(X_test_vec)
    acc = accuracy_score(y_test, preds)
    print(f"role_model -> accuracy={acc:.3f}, classes={len(classifier.classes_)}")

    joblib.dump(
        {
            "vectorizer": vectorizer,
            "classifier": classifier,
            "metrics": {"accuracy": float(acc)},
        },
        models_dir / "role_model.joblib",
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Train models for resume analysis service")
    parser.add_argument(
        "--hf-dataset",
        default="callmeech/resume-score-details",
        help="Hugging Face dataset name for pairwise training",
    )
    parser.add_argument(
        "--models-dir",
        default=str(Path(__file__).resolve().parents[1] / "models"),
        help="Directory to save model artifacts",
    )
    args = parser.parse_args()

    models_dir = Path(args.models_dir)
    models_dir.mkdir(parents=True, exist_ok=True)

    print(f"Loading pairwise dataset: {args.hf_dataset}")
    pair_df = load_hf_pair_dataset(args.hf_dataset)
    if pair_df.empty:
        raise RuntimeError("No usable rows were found in the Hugging Face pair dataset.")
    print(f"Pairwise rows: {len(pair_df)}")
    train_pair_model(pair_df, models_dir)

    csv_path, jsonl_path = _candidate_paths()
    print(f"Loading local role datasets from: {csv_path} and {jsonl_path}")
    role_df = load_role_dataset(csv_path=csv_path, jsonl_path=jsonl_path)
    print(f"Role rows: {len(role_df)}")
    train_role_model(role_df, models_dir)

    print(f"Saved artifacts to: {models_dir}")


if __name__ == "__main__":
    main()
