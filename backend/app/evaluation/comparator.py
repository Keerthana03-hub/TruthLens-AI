"""
Run Comparison and Regression Detection Engine (Step 9).
Provides side-by-side comparative analysis between two evaluation runs,
tracking metric deltas, item-level transitions (improvements vs regressions),
and per-class stability.
"""

from typing import Dict, Any, List
from app.schemas.evaluation import (
    EvaluationRunDetail,
    MetricDelta,
    RunComparisonReport,
)


def compare_evaluation_runs(
    run_a: EvaluationRunDetail,
    run_b: EvaluationRunDetail,
) -> RunComparisonReport:
    """
    Compares two evaluation runs.
    Calculates numerical metric deltas and item-level transition lists.
    """
    # 1. Summary Metric Deltas
    metrics_to_compare = [
        ("Accuracy", run_a.accuracy, run_b.accuracy, True),  # Higher is better
        ("Macro F1", run_a.macro_f1, run_b.macro_f1, True),
        ("Macro Precision", run_a.macro_precision, run_b.macro_precision, True),
        ("Macro Recall", run_a.macro_recall, run_b.macro_recall, True),
        ("Coverage", run_a.coverage, run_b.coverage, True),
        ("Abstention Rate", run_a.abstention_rate, run_b.abstention_rate, None),  # Neutral
        ("High-Confidence Error Rate", run_a.high_confidence_error_rate, run_b.high_confidence_error_rate, False),  # Lower is better
        ("Brier Score", run_a.brier_score, run_b.brier_score, False),  # Lower is better
    ]

    deltas: List[MetricDelta] = []
    for m_name, val_a, val_b, higher_better in metrics_to_compare:
        if val_a is not None and val_b is not None:
            diff = round(val_b - val_a, 4)
            if higher_better is True:
                improved = diff > 0
            elif higher_better is False:
                improved = diff < 0
            else:
                improved = None
            deltas.append(
                MetricDelta(
                    metric_name=m_name,
                    run_a_value=val_a,
                    run_b_value=val_b,
                    delta=diff,
                    improved=improved,
                )
            )
        else:
            deltas.append(
                MetricDelta(
                    metric_name=m_name,
                    run_a_value=val_a,
                    run_b_value=val_b,
                    delta=None,
                    improved=None,
                )
            )

    # 2. Item-Level Transitions (Improvements vs Regressions)
    results_map_a = {r.item_id: r for r in run_a.results}
    results_map_b = {r.item_id: r for r in run_b.results}

    regressions: List[Dict[str, Any]] = []
    improvements: List[Dict[str, Any]] = []

    common_keys = set(results_map_a.keys()).intersection(set(results_map_b.keys()))

    for k in sorted(common_keys):
        item_a = results_map_a[k]
        item_b = results_map_b[k]

        if item_a.is_correct and not item_b.is_correct:
            regressions.append({
                "item_id": k,
                "claim": item_b.claim,
                "reference_label": item_b.reference_label,
                "run_a_predicted": item_a.predicted_verdict,
                "run_b_predicted": item_b.predicted_verdict,
                "run_a_confidence": item_a.confidence_score,
                "run_b_confidence": item_b.confidence_score,
            })
        elif not item_a.is_correct and item_b.is_correct:
            improvements.append({
                "item_id": k,
                "claim": item_b.claim,
                "reference_label": item_b.reference_label,
                "run_a_predicted": item_a.predicted_verdict,
                "run_b_predicted": item_b.predicted_verdict,
                "run_a_confidence": item_a.confidence_score,
                "run_b_confidence": item_b.confidence_score,
            })

    # 3. Per-Class F1 Deltas
    class_deltas: Dict[str, float] = {}
    classes = set(run_a.per_class_metrics.keys()).union(set(run_b.per_class_metrics.keys()))
    for c in sorted(classes):
        f1_a = run_a.per_class_metrics.get(c).f1_score if c in run_a.per_class_metrics else 0.0
        f1_b = run_b.per_class_metrics.get(c).f1_score if c in run_b.per_class_metrics else 0.0
        class_deltas[c] = round(f1_b - f1_a, 4)

    # 4. Summary Formulation
    acc_diff = (run_b.accuracy or 0.0) - (run_a.accuracy or 0.0)
    direction = "improved" if acc_diff > 0 else "decreased" if acc_diff < 0 else "remained identical"
    verdict_text = (
        f"Overall accuracy {direction} by {abs(round(acc_diff * 100, 2))}% "
        f"({len(improvements)} improvement{'s' if len(improvements) != 1 else ''}, "
        f"{len(regressions)} regression{'s' if len(regressions) != 1 else ''})."
    )

    return RunComparisonReport(
        run_a_id=run_a.id,
        run_b_id=run_b.id,
        run_a_date=run_a.created_at,
        run_b_date=run_b.created_at,
        run_a_mode=run_a.mode,
        run_b_mode=run_b.mode,
        dataset_name=run_b.dataset_name,
        sample_count=len(common_keys),
        metrics_deltas=deltas,
        regressions_count=len(regressions),
        improvements_count=len(improvements),
        regression_items=regressions,
        improved_items=improvements,
        per_class_f1_deltas=class_deltas,
        summary_verdict=verdict_text,
    )
