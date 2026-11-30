"""
predict.py — Inference helper supporting MiniLM + LogisticRegression with Naive Bayes fallback.
"""

import json
from pathlib import Path
from typing import Optional

import joblib
from sentence_transformers import SentenceTransformer

from app.priority import determine_priority

ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "artifacts"

# Paths for MiniLM Model
MINILM_MODEL_PATH = ARTIFACTS_DIR / "model_minilm_v2-minilm.joblib"
MINILM_META_PATH = ARTIFACTS_DIR / "model_minilm_meta.json"

# Paths for Naive Bayes Fallback Model
NB_MODEL_PATH = ARTIFACTS_DIR / "model_pipeline_v1.joblib"
NB_META_PATH = ARTIFACTS_DIR / "model_meta.json"

SUPPORTED_CLASSES = ["bug", "feature", "question"]


class Predictor:
    """
    Wraps model inference with primary (MiniLM) and fallback (Naive Bayes) support.
    """

    def __init__(self):
        self.encoder: Optional[SentenceTransformer] = None
        self.minilm_clf = None
        self.nb_pipeline = None
        self.pipeline = None

        self.active_model_type = "none"
        self.classes: list[str] = SUPPORTED_CLASSES
        self.model_version: str = "unknown"
        self.is_ready: bool = False
        self._meta: dict = {}

    def load(self):
        """
        Attempts to load MiniLM primary model first.
        If it fails, loads the Naive Bayes fallback model.
        """
        # Try loading MiniLM + LogisticRegression
        minilm_loaded = False
        if MINILM_MODEL_PATH.exists():
            try:
                print(f"[predictor] Attempting to load MiniLM artifact: {MINILM_MODEL_PATH}")
                artifact = joblib.load(MINILM_MODEL_PATH)
                self.minilm_clf = artifact["classifier"]
                self.pipeline = self.minilm_clf
                self.classes = list(artifact.get("classes", SUPPORTED_CLASSES))
                model_name = artifact.get("embedding_model_name", "sentence-transformers/all-MiniLM-L6-v2")
                self.encoder = SentenceTransformer(model_name)
                self.model_version = artifact.get("model_version", "v2-minilm")
                self.active_model_type = "minilm_logistic_regression"
                minilm_loaded = True
                print(f"[predictor] Successfully loaded MiniLM pipeline. Version={self.model_version}")
            except Exception as e:
                print(f"[predictor] WARNING: Failed to load MiniLM model: {e}. Falling back to Naive Bayes.")

        # Load Naive Bayes (always load or keep as fallback)
        if NB_MODEL_PATH.exists():
            try:
                self.nb_pipeline = joblib.load(NB_MODEL_PATH)
                if not minilm_loaded:
                    self.pipeline = self.nb_pipeline
                if not minilm_loaded:
                    self.classes = list(self.nb_pipeline.named_steps["clf"].classes_)
                    self.active_model_type = "naive_bayes_baseline"
                    if NB_META_PATH.exists():
                        with open(NB_META_PATH) as f:
                            self._meta = json.load(f)
                        self.model_version = self._meta.get("model_version", "v1")
                    print(f"[predictor] Active model: Naive Bayes. Version={self.model_version}")
            except Exception as e:
                print(f"[predictor] Warning loading Naive Bayes artifact: {e}")

        if minilm_loaded or self.nb_pipeline is not None:
            self.is_ready = True
        else:
            raise FileNotFoundError(
                f"No usable model artifacts found in {ARTIFACTS_DIR}. Please run training."
            )

    def predict(self, text: str, title: str = "", description: str = "") -> dict:
        """
        Runs category inference using the active model (MiniLM or NB fallback)
        and computes rule-based priority.
        """
        if not self.is_ready:
            raise RuntimeError("Predictor is not ready. Call load() first.")

        if not text or not text.strip():
            raise ValueError("Input text is empty after preprocessing.")

        # 1. Determine priority
        priority, priority_reason = determine_priority(title or text, description)

        # 2. Category prediction
        # Try MiniLM first if available
        if self.active_model_type == "minilm_logistic_regression" and self.encoder is not None and self.minilm_clf is not None:
            try:
                emb = self.encoder.encode([text])
                proba = self.minilm_clf.predict_proba(emb)[0]
                classes = list(self.minilm_clf.classes_)
                predicted_idx = int(proba.argmax())
                predicted_category = str(classes[predicted_idx])
                class_scores = {
                    str(cls): round(float(p), 6)
                    for cls, p in zip(classes, proba)
                }

                return {
                    "predicted_category": predicted_category,
                    "class_scores": class_scores,
                    "model_version": self.model_version,
                    "model_type": self.active_model_type,
                    "predicted_priority": priority,
                    "priority_reason": priority_reason,
                }
            except Exception as e:
                print(f"[predictor] MiniLM prediction encountered an error: {e}. Attempting Naive Bayes fallback.")

        # Fallback to Naive Bayes
        if self.nb_pipeline is not None:
            proba = self.nb_pipeline.predict_proba([text])[0]
            classes = list(self.nb_pipeline.named_steps["clf"].classes_)
            predicted_idx = int(proba.argmax())
            predicted_category = str(classes[predicted_idx])
            class_scores = {
                str(cls): round(float(p), 6)
                for cls, p in zip(classes, proba)
            }
            return {
                "predicted_category": predicted_category,
                "class_scores": class_scores,
                "model_version": "v1-fallback-nb",
                "model_type": "naive_bayes_fallback",
                "predicted_priority": priority,
                "priority_reason": priority_reason,
            }

        raise RuntimeError("No model available to execute prediction.")


predictor = Predictor()
