"""
train_minilm.py — Train Logistic Regression classifier on SentenceTransformer (all-MiniLM-L6-v2) embeddings.
Also evaluates on test.csv and compares performance against the Naive Bayes model.
"""

import json
import sys
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sentence_transformers import SentenceTransformer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score, precision_score, recall_score

ROOT = Path(__file__).resolve().parent.parent.parent
DATA_DIR = ROOT / "data"
ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

MODEL_VERSION = "v2-minilm"
MODEL_PATH = ARTIFACTS_DIR / f"model_minilm_{MODEL_VERSION}.joblib"
META_PATH = ARTIFACTS_DIR / "model_minilm_meta.json"
COMPARISON_PATH = ARTIFACTS_DIR / "model_comparison.json"
NB_MODEL_PATH = ARTIFACTS_DIR / "model_pipeline_v1.joblib"

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.preprocess import preprocess_dataframe, SUPPORTED_CLASSES


def main():
    print("=" * 60)
    print("DevAssist MiniLM + Logistic Regression Training")
    print("=" * 60)

    # 1. Load data
    train_path = DATA_DIR / "train.csv"
    test_path = DATA_DIR / "test.csv"

    print(f"[train] Loading {train_path}...")
    train_raw = pd.read_csv(train_path)
    train_df = preprocess_dataframe(train_raw)

    print(f"[train] Loading {test_path}...")
    test_raw = pd.read_csv(test_path)
    test_df = preprocess_dataframe(test_raw)

    X_train_text = train_df["text"].tolist()
    y_train = train_df["label"].tolist()

    X_test_text = test_df["text"].tolist()
    y_test = test_df["label"].tolist()

    # 2. Extract MiniLM embeddings
    model_name = "sentence-transformers/all-MiniLM-L6-v2"
    print(f"\n[train] Loading SentenceTransformer: {model_name}...")
    encoder = SentenceTransformer(model_name)

    print("[train] Encoding training set...")
    X_train_emb = encoder.encode(X_train_text, show_progress_bar=True, batch_size=32)

    print("[train] Encoding test set...")
    X_test_emb = encoder.encode(X_test_text, show_progress_bar=True, batch_size=32)

    # 3. Fit Logistic Regression
    print("\n[train] Fitting LogisticRegression classifier...")
    clf = LogisticRegression(C=1.0, max_iter=1000, random_state=42)
    clf.fit(X_train_emb, y_train)

    train_acc = clf.score(X_train_emb, y_train)
    print(f"[train] Training accuracy: {train_acc:.4f}")

    # 4. Evaluate MiniLM on test set
    y_pred_minilm = clf.predict(X_test_emb)
    minilm_acc = accuracy_score(y_test, y_pred_minilm)
    minilm_prec = precision_score(y_test, y_pred_minilm, average="weighted", zero_division=0)
    minilm_rec = recall_score(y_test, y_pred_minilm, average="weighted", zero_division=0)
    minilm_f1 = f1_score(y_test, y_pred_minilm, average="weighted", zero_division=0)

    print(f"\n[eval - MiniLM] Test Accuracy:  {minilm_acc:.4f}")
    print(f"[eval - MiniLM] Test Weighted F1: {minilm_f1:.4f}")
    print("\nClassification Report (MiniLM):")
    print(classification_report(y_test, y_pred_minilm, target_names=clf.classes_))

    # 5. Evaluate Naive Bayes (baseline) for direct comparison
    nb_acc, nb_f1, nb_prec, nb_rec = None, None, None, None
    if NB_MODEL_PATH.exists():
        nb_pipeline = joblib.load(NB_MODEL_PATH)
        y_pred_nb = nb_pipeline.predict(X_test_text)
        nb_acc = accuracy_score(y_test, y_pred_nb)
        nb_prec = precision_score(y_test, y_pred_nb, average="weighted", zero_division=0)
        nb_rec = recall_score(y_test, y_pred_nb, average="weighted", zero_division=0)
        nb_f1 = f1_score(y_test, y_pred_nb, average="weighted", zero_division=0)
        print(f"[eval - Naive Bayes baseline] Test Accuracy:  {nb_acc:.4f}")
        print(f"[eval - Naive Bayes baseline] Test Weighted F1: {nb_f1:.4f}")

    # 6. Save MiniLM artifact (store classifier, model name, and classes)
    artifact = {
        "classifier": clf,
        "classes": list(clf.classes_),
        "embedding_model_name": model_name,
        "model_version": MODEL_VERSION,
    }
    joblib.dump(artifact, MODEL_PATH)
    print(f"\n[train] Saved MiniLM model artifact to: {MODEL_PATH}")

    # 7. Save metadata and comparison report
    meta = {
        "model_version": MODEL_VERSION,
        "model_type": "SentenceTransformer(all-MiniLM-L6-v2) + LogisticRegression",
        "embedding_model": model_name,
        "classes": list(clf.classes_),
        "train_samples": len(X_train_text),
        "test_samples": len(X_test_text),
        "train_accuracy": round(float(train_acc), 4),
        "test_accuracy": round(float(minilm_acc), 4),
        "test_f1_weighted": round(float(minilm_f1), 4),
        "test_precision_weighted": round(float(minilm_prec), 4),
        "test_recall_weighted": round(float(minilm_rec), 4),
    }
    with open(META_PATH, "w") as f:
        json.dump(meta, f, indent=2)

    comparison = {
        "minilm_logistic_regression": {
            "accuracy": round(float(minilm_acc), 4),
            "f1_weighted": round(float(minilm_f1), 4),
            "precision_weighted": round(float(minilm_prec), 4),
            "recall_weighted": round(float(minilm_rec), 4),
        },
        "naive_bayes_baseline": {
            "accuracy": round(float(nb_acc), 4) if nb_acc is not None else None,
            "f1_weighted": round(float(nb_f1), 4) if nb_f1 is not None else None,
            "precision_weighted": round(float(nb_prec), 4) if nb_prec is not None else None,
            "recall_weighted": round(float(nb_rec), 4) if nb_rec is not None else None,
        },
        "improvement_accuracy": round(float(minilm_acc - nb_acc), 4) if nb_acc is not None else None,
        "improvement_f1": round(float(minilm_f1 - nb_f1), 4) if nb_f1 is not None else None,
    }
    with open(COMPARISON_PATH, "w") as f:
        json.dump(comparison, f, indent=2)

    print(f"[train] Saved comparison report to: {COMPARISON_PATH}")
    print("\nComparison summary:")
    print(json.dumps(comparison, indent=2))


if __name__ == "__main__":
    main()
