import re
import math
from typing import List, Dict, Set, Optional
import numpy as np


# Common English and academic stopwords
STOPWORDS: Set[str] = {
    "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are",
    "aren't", "as", "at", "be", "because", "been", "before", "being", "below", "between", "both",
    "but", "by", "can", "cannot", "could", "couldn't", "did", "didn't", "do", "does", "doesn't",
    "doing", "don't", "down", "during", "each", "few", "for", "from", "further", "had", "hadn't",
    "has", "hasn't", "have", "haven't", "having", "he", "her", "here", "hers", "herself", "him",
    "himself", "his", "how", "i", "if", "in", "into", "is", "isn't", "it", "its", "itself", "let's",
    "me", "more", "most", "mustn't", "my", "myself", "no", "nor", "not", "of", "off", "on", "once",
    "only", "or", "other", "ought", "our", "ours", "ourselves", "out", "over", "own", "same", "she",
    "should", "shouldn't", "so", "some", "such", "than", "that", "the", "their", "theirs", "them",
    "themselves", "then", "there", "these", "they", "this", "those", "through", "to", "too", "under",
    "until", "up", "very", "was", "wasn't", "we", "were", "weren't", "what", "when", "where", "which",
    "while", "who", "whom", "why", "with", "won't", "would", "wouldn't", "you", "your", "yours",
    "yourself", "yourselves", "project", "research", "study", "using", "based", "development", "proposed"
}


class TextEmbedder:
    """
    High-performance semantic embedding and similarity engine.
    Computes dense TF-IDF and n-gram hash vectors with cosine similarity.
    Seamlessly utilizes sentence-transformers if installed in the environment.
    """

    def __init__(self, vector_dim: int = 256):
        self.vector_dim = vector_dim
        self._st_model = None
        self._check_sentence_transformers()

    def _check_sentence_transformers(self):
        try:
            from sentence_transformers import SentenceTransformer
            self._st_model = SentenceTransformer("all-MiniLM-L6-v2")
        except Exception:
            self._st_model = None

    def tokenize(self, text: str) -> List[str]:
        """Normalize, lowercase, and tokenize text into words and 2-grams."""
        if not text:
            return []
        cleaned = re.sub(r'[^a-zA-Z0-9\s\-_]', ' ', text.lower())
        words = [w.strip() for w in cleaned.split() if len(w.strip()) > 2 and w.strip() not in STOPWORDS]
        
        # Add bigrams for domain concepts (e.g., 'machine learning', 'deep learning', 'iot sensor')
        bigrams = [f"{words[i]}_{words[i+1]}" for i in range(len(words) - 1)]
        return words + bigrams

    def embed_text(self, text: str) -> np.ndarray:
        """Embed text into a normalized dense vector."""
        if self._st_model is not None:
            try:
                emb = self._st_model.encode(text, convert_to_numpy=True)
                norm = np.linalg.norm(emb)
                return emb / norm if norm > 0 else emb
            except Exception:
                pass

        # Robust n-gram feature hashing TF-IDF fallback with pure NumPy
        tokens = self.tokenize(text)
        if not tokens:
            return np.zeros(self.vector_dim, dtype=np.float32)

        tf = {}
        for t in tokens:
            tf[t] = tf.get(t, 0) + 1

        vec = np.zeros(self.vector_dim, dtype=np.float32)
        for token, count in tf.items():
            # Hash token into dimension index and sign
            h = hash(token)
            idx = abs(h) % self.vector_dim
            sign = 1.0 if (h >> 31) & 1 == 0 else -1.0
            # Sublinear term frequency scaling: 1 + log(tf)
            weight = 1.0 + math.log(count)
            vec[idx] += sign * weight

        # L2 normalization
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec

    def compute_similarity(self, text_a: str, text_b: str) -> float:
        """
        Compute calibrated semantic similarity between two texts.
        Combines dense vector cosine similarity with keyword and n-gram overlap.
        Returns float in range [0.0, 1.0].
        """
        if not text_a or not text_b:
            return 0.0

        vec_a = self.embed_text(text_a)
        vec_b = self.embed_text(text_b)

        vec_sim = float(np.dot(vec_a, vec_b))
        vec_sim = max(0.0, min(1.0, vec_sim))

        tok_a = set(self.tokenize(text_a))
        tok_b = set(self.tokenize(text_b))
        if not tok_a or not tok_b:
            return round(vec_sim, 4)

        unigrams_a = set(w for w in tok_a if "_" not in w)
        unigrams_b = set(w for w in tok_b if "_" not in w)
        u_overlap = (len(unigrams_a.intersection(unigrams_b)) / min(len(unigrams_a), len(unigrams_b))) if (unigrams_a and unigrams_b) else 0.0

        bigrams_a = set(w for w in tok_a if "_" in w)
        bigrams_b = set(w for w in tok_b if "_" in w)
        b_overlap = (len(bigrams_a.intersection(bigrams_b)) / min(len(bigrams_a), len(bigrams_b))) if (bigrams_a and bigrams_b) else 0.0

        blended = 0.35 * vec_sim + 0.40 * u_overlap + 0.25 * b_overlap
        return round(max(0.0, min(1.0, blended)), 4)


# Global singleton instance
embedder = TextEmbedder()
