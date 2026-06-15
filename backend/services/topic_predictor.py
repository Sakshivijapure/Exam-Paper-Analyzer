import os
import joblib
import numpy as np

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
ML_DIR = os.path.join(os.path.dirname(CURRENT_DIR), "ml")

model_path = os.path.join(ML_DIR, "topic_classifier.pkl")
vectorizer_path = os.path.join(ML_DIR, "tfidf_vectorizer.pkl")
label_encoder_path = os.path.join(ML_DIR, "label_encoder.pkl")

model = None
vectorizer = None
label_encoder = None

def load_ml_model():
    global model, vectorizer, label_encoder
    if model is None or vectorizer is None:
        if not os.path.exists(model_path) or not os.path.exists(vectorizer_path):
            raise FileNotFoundError(
                f"ML model files not found in {ML_DIR}. "
                f"Ensure 'topic_classifier.pkl' and 'tfidf_vectorizer.pkl' are placed in the 'backend/ml' folder."
            )
        model = joblib.load(model_path)
        vectorizer = joblib.load(vectorizer_path)
        if os.path.exists(label_encoder_path):
            label_encoder = joblib.load(label_encoder_path)
        else:
            label_encoder = None
    return model, vectorizer, label_encoder

def predict_question_topic(question_text: str) -> dict:
    try:
        clf, vect, mlb = load_ml_model()
        vectorized_text = vect.transform([question_text])
        if mlb is not None:
            binary_preds = clf.predict(vectorized_text)
            predicted_classes = mlb.inverse_transform(binary_preds)[0]
            probabilities = clf.predict_proba(vectorized_text)[0]
            classes = mlb.classes_
            if not predicted_classes:
                max_idx = np.argmax(probabilities)
                predicted_classes = (classes[max_idx],)
                confidence = float(probabilities[max_idx])
            else:
                confidence = max(float(probabilities[np.where(classes == c)[0][0]]) for c in predicted_classes)
            predicted_topic = ", ".join(predicted_classes)
        else:
            probabilities = clf.predict_proba(vectorized_text)[0]
            classes = clf.classes_
            max_idx = np.argmax(probabilities)
            predicted_topic = classes[max_idx]
            confidence = float(probabilities[max_idx])
        return {
            "predicted_topic": predicted_topic,
            "confidence": confidence
        }
    except Exception as e:
        print(f"Error predicting topic for question: {str(e)}")
        return {
            "predicted_topic": "General / Unclassified",
            "confidence": 1.0
        }
