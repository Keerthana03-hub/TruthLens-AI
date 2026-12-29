"""
NLP Preprocessing, Named Entity Recognition, Claim Extraction, and Semantic Embeddings.
Uses spaCy (en_core_web_sm) and SentenceTransformers (all-MiniLM-L6-v2) with TF-IDF fallback.
"""

import re
import unicodedata
from typing import List, Tuple, Optional
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity

from app.config import settings
from app.schemas.analysis import ExtractedClaim, ExtractedEntity

# Global lazy singletons
_SPACY_NLP = None
_EMBEDDING_MODEL = None


def get_spacy_nlp():
    """Lazy loader for spaCy NLP pipeline."""
    global _SPACY_NLP
    if _SPACY_NLP is None:
        import spacy
        try:
            _SPACY_NLP = spacy.load(settings.SPACY_MODEL_NAME)
        except Exception:
            # Fallback to blank model with sentencizer if full model not available
            _SPACY_NLP = spacy.blank("en")
            _SPACY_NLP.add_pipe("sentencizer")
    return _SPACY_NLP


def get_embedding_model():
    """Lazy loader for SentenceTransformer embedding model."""
    global _EMBEDDING_MODEL
    if _EMBEDDING_MODEL is None:
        from sentence_transformers import SentenceTransformer
        try:
            _EMBEDDING_MODEL = SentenceTransformer(settings.EMBEDDING_MODEL_NAME)
        except Exception as exc:
            # Documented warning and fallback mechanism
            print(f"[Warning] Could not load SentenceTransformer '{settings.EMBEDDING_MODEL_NAME}': {exc}")
            _EMBEDDING_MODEL = None
    return _EMBEDDING_MODEL


def clean_text(raw_text: str) -> str:
    """
    Cleans and normalizes input text:
    - Normalizes Unicode to standard NFKC representation.
    - Preserves meaningful quotes, punctuation, numbers, URLs, and dates.
    - Collapses multiple whitespace characters and extraneous carriage returns.
    """
    if not raw_text or not raw_text.strip():
        return ""

    # Unicode normalization
    normalized = unicodedata.normalize("NFKC", raw_text)

    # Normalize special quotes and apostrophes to standard equivalents
    quote_map = {
        "\u2018": "'", "\u2019": "'", "\u201a": "'", "\u201b": "'",
        "\u201c": '"', "\u201d": '"', "\u201e": '"', "\u201f": '"',
        "\u2026": "...", "\u2013": "-", "\u2014": "-",
    }
    # Normalize quotes, dashes, ellipses
    for orig, rep in quote_map.items():
        normalized = normalized.replace(orig, rep)

    # Process line by line: collapse spaces and strip line ends
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in normalized.splitlines()]
    cleaned = "\n".join(lines)
    # Collapse 3 or more newlines to maximum 2
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)

    return cleaned.strip()


def classify_statement_verifiability(sentence: str) -> Tuple[bool, str, Optional[str]]:
    """
    Evaluates whether a sentence is a verifiable empirical factual claim.
    Returns:
        (is_verifiable: bool, claim_type: str, unverifiable_reason: Optional[str])
    Categories:
        - 'question': Direct or rhetorical questions
        - 'command': Imperatives or calls-to-action
        - 'satire': Explicit satire/parody flags
        - 'prediction': Future forecasts and speculations
        - 'opinion': Subjective viewpoints or value judgments
        - 'vague': Under-specified, short, or fragmented text
        - 'factual': Objective verifiable assertion
    """
    s_clean = sentence.strip()
    s_lower = s_clean.lower()

    # 1. Direct or rhetorical questions
    if s_lower.endswith("?") or re.match(r"^(why|what if|what|how could|how|who|where|when|is it true|could it be|can someone|should we|did you know)\b", s_lower):
        return (
            False,
            "question",
            "Rhetorical and interrogative questions do not assert an empirical factual proposition.",
        )

    # 2. Satire / Parody
    if re.search(r"(\bsatire\b|\bparody\b|\b#satire\b|\[satire\]|\bsatirical\b)", s_lower):
        return (
            False,
            "satire",
            "Satirical or parody content is not an empirical factual statement.",
        )

    # 3. Imperative commands / calls to action
    command_patterns = [
        r"^(please\s+)?(share|retweet|forward|subscribe|wake up|don't let|dont let|click here|check this out|watch this|read and share)\b",
        r"\b(share this with everyone|spread the word|pass this along)\b",
    ]
    for pattern in command_patterns:
        if re.search(pattern, s_lower):
            return (
                False,
                "command",
                "Imperative calls-to-action or commands are not empirical factual statements.",
            )

    # 4. Predictions and future speculation
    prediction_patterns = [
        r"\bwill (definitely|likely|surely|certainly)?\s*(happen|destroy|collapse|cause|end|surpass|exceed|occur|arrive|be replaced|solve|fix|cure)\b",
        r"\bis (projected|predicted|forecast|expected) to\b",
        r"\bby (203\d|204\d|205\d|the year \d{4})\b",
        r"\bin the near future\b",
        r"\bfuture prediction\b",
    ]
    for pattern in prediction_patterns:
        if re.search(pattern, s_lower):
            return (
                False,
                "prediction",
                "Future predictions and speculative forecasts cannot be empirically verified against existing records.",
            )

    # 5. Opinions and subjective judgments
    opinion_patterns = [
        r"\bi (personally\s+)?(think|feel|believe|suppose|guess|hope)\b",
        r"\bin my (personal\s+)?(opinion|view|perspective)\b",
        r"\bmy perspective\b", r"\bseems to me\b", r"\barguably\b",
        r"\bshould probably\b", r"\bmight be the best\b", r"\bwould be nice\b",
        r"\bis the (best|worst|greatest|most beautiful|ugliest|funniest)\b",
        r"\bis (awful|wonderful|terrible|disgusting|ridiculous|amazing)\b",
        r"\bfrom my (point of view|standpoint)\b",
    ]
    for pattern in opinion_patterns:
        if re.search(pattern, s_lower):
            return (
                False,
                "opinion",
                "Subjective personal opinions or value judgments cannot be fact-checked against empirical evidence.",
            )

    # 6. Vague / Too short
    words = s_clean.split()
    if len(words) < 4:
        return (
            False,
            "vague",
            "Statement is too short or fragmented to construct a verifiable factual inquiry.",
        )

    # 7. Otherwise verifiable factual assertion
    return (True, "factual", None)


def is_subjective_or_opinion(sentence: str) -> bool:
    """
    Backwards-compatible check. Returns True if statement is subjective, question,
    prediction, command, satire, or vague.
    """
    verifiable, _, _ = classify_statement_verifiability(sentence)
    return not verifiable


def extract_entities_from_doc(doc) -> List[ExtractedEntity]:
    """Extracts named entities from a spaCy Doc."""
    entities = []
    seen = set()
    for ent in doc.ents:
        # Standardize labels of interest
        clean_text_ent = ent.text.strip()
        key = (clean_text_ent.lower(), ent.label_)
        if clean_text_ent and key not in seen and len(clean_text_ent) > 1:
            seen.add(key)
            entities.append(ExtractedEntity(text=clean_text_ent, label=ent.label_))
    return entities


def extract_dates_and_quantities(doc) -> Tuple[List[str], List[str]]:
    """Extracts dates and numerical quantities from a spaCy Doc."""
    dates = []
    quantities = []
    for ent in doc.ents:
        clean_val = ent.text.strip()
        if ent.label_ in ("DATE", "TIME"):
            if clean_val not in dates:
                dates.append(clean_val)
        elif ent.label_ in ("MONEY", "PERCENT", "QUANTITY", "CARDINAL"):
            if clean_val not in quantities:
                quantities.append(clean_val)
    return dates, quantities


def extract_claims(
    raw_text: str,
    source_type: str = "text",
    location_label: Optional[str] = None,
) -> List[ExtractedClaim]:
    """
    Segments input into checkable claims with preserved source locations.
    Extracts entities, temporal references, and numerical metrics for each candidate claim.
    Distinguishes verifiable factual assertions from opinions, predictions, satire, and commands.
    """
    cleaned = clean_text(raw_text)
    if not cleaned:
        return []

    nlp = get_spacy_nlp()
    claims: List[ExtractedClaim] = []
    claim_counter = 1

    # Split by paragraphs to preserve paragraph and sentence location indices
    raw_paragraphs = [p.strip() for p in cleaned.split("\n") if p.strip()]
    if not raw_paragraphs:
        raw_paragraphs = [cleaned]

    for p_idx, para_text in enumerate(raw_paragraphs, start=1):
        doc = nlp(para_text)
        sentences = [sent.text.strip() for sent in doc.sents if len(sent.text.strip()) > 5]
        if not sentences:
            sentences = [para_text]

        for s_idx, sent_text in enumerate(sentences, start=1):
            sent_doc = nlp(sent_text)
            entities = extract_entities_from_doc(sent_doc)
            dates, quantities = extract_dates_and_quantities(sent_doc)

            is_verifiable, claim_type, unverifiable_reason = classify_statement_verifiability(sent_text)

            # Determine human-readable source location
            if location_label:
                source_loc = f"{location_label} (Item #{claim_counter})"
            elif source_type == "url":
                source_loc = f"Article Paragraph {p_idx}, Sentence {s_idx}"
            else:
                source_loc = f"Paragraph {p_idx}, Sentence {s_idx}"

            claims.append(
                ExtractedClaim(
                    claim_id=f"claim-{claim_counter}",
                    claim_text=sent_text,
                    original_sentence=sent_text,
                    entities=entities,
                    dates=dates,
                    quantities=quantities,
                    is_vague_or_subjective=not is_verifiable,
                    verifiable=is_verifiable,
                    source_location=source_loc,
                    paragraph_index=p_idx,
                    sentence_index=s_idx,
                    claim_type=claim_type,
                    unverifiable_reason=unverifiable_reason,
                )
            )
            claim_counter += 1

    return claims


def compute_embeddings(texts: List[str]) -> np.ndarray:
    """
    Generates semantic dense vectors using Sentence Transformers.
    Falls back to TF-IDF vectorization if model is unavailable.
    """
    if not texts:
        return np.empty((0, 384))

    model = get_embedding_model()
    if model is not None:
        try:
            return model.encode(texts, convert_to_numpy=True, show_progress_bar=False)
        except Exception as e:
            print(f"[Warning] SentenceTransformer encoding error: {e}")

    # Fallback: TF-IDF vectorization
    from sklearn.feature_extraction.text import TfidfVectorizer
    vectorizer = TfidfVectorizer(max_features=384, stop_words="english")
    try:
        tfidf = vectorizer.fit_transform(texts).toarray()
        return tfidf
    except Exception:
        # If vocabulary is empty or single word
        return np.ones((len(texts), 384)) * 0.1


def rank_passages_by_similarity(query: str, passages: List[str]) -> List[Tuple[int, float]]:
    """
    Ranks a list of candidate passages against a query using cosine similarity.
    Returns sorted list of (passage_index, similarity_score) in descending order.
    """
    if not passages:
        return []

    all_texts = [query] + passages
    embeddings = compute_embeddings(all_texts)

    query_emb = embeddings[0:1]
    passage_embs = embeddings[1:]

    sims = cosine_similarity(query_emb, passage_embs)[0]

    # Pair indices with similarity scores
    ranked = sorted(enumerate(sims), key=lambda x: x[1], reverse=True)
    return [(int(idx), float(score)) for idx, score in ranked]
