import pandas as pd
import numpy as np
import joblib
import re

from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import MultiLabelBinarizer
from sklearn.multiclass import OneVsRestClassifier
from sklearn.linear_model import LogisticRegression

from sklearn.metrics import (
    hamming_loss,
    accuracy_score,
    precision_score,
    recall_score,
    f1_score
)





dataset_path = r"questions_dataset.csv"

df = pd.read_csv(dataset_path)

print("\n====================================")
print("DATASET LOADED")
print("====================================")
print("Dataset Shape:", df.shape)





df.dropna(inplace=True)
df.drop_duplicates(inplace=True)


def clean_text(text):
    text = str(text).lower()
    text = re.sub(r"[^a-zA-Z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


df["question"] = df["question"].apply(clean_text)





df["target"] = df["target"].apply(
    lambda x: [label.strip() for label in str(x).split(",")]
)





mlb = MultiLabelBinarizer()

Y = mlb.fit_transform(df["target"])
X = df["question"]

print("\n====================================")
print("TOTAL LABELS")
print("====================================")
print(len(mlb.classes_))

print("\nAvailable Labels:\n")
for label in mlb.classes_:
    print(label)





X_train, X_test, y_train, y_test = train_test_split(
    X,
    Y,
    test_size=0.20,
    random_state=42,
    shuffle=True
)





vectorizer = TfidfVectorizer(
    stop_words="english",
    lowercase=True,
    ngram_range=(1, 4),
    max_features=50000,
    sublinear_tf=True,
    min_df=1,
    max_df=0.95
)

X_train_tfidf = vectorizer.fit_transform(X_train)
X_test_tfidf = vectorizer.transform(X_test)

print("\nTF-IDF Vectorization Complete")





model = OneVsRestClassifier(
    LogisticRegression(
        max_iter=10000,
        C=5,
        solver="lbfgs"
    )
)

print("\n====================================")
print("TRAINING MODEL...")
print("====================================\n")

model.fit(X_train_tfidf, y_train)

print("Training Complete")





y_pred = model.predict(X_test_tfidf)

print("\n====================================")
print("MODEL EVALUATION")
print("====================================\n")

print(f"Hamming Loss     : {hamming_loss(y_test, y_pred):.4f}")

print(f"Subset Accuracy  : {accuracy_score(y_test, y_pred):.4f}")

print(
    f"Micro Precision  : "
    f"{precision_score(y_test, y_pred, average='micro', zero_division=0):.4f}"
)

print(
    f"Micro Recall     : "
    f"{recall_score(y_test, y_pred, average='micro', zero_division=0):.4f}"
)

print(
    f"Micro F1 Score   : "
    f"{f1_score(y_test, y_pred, average='micro', zero_division=0):.4f}"
)

print(
    f"Macro F1 Score   : "
    f"{f1_score(y_test, y_pred, average='macro', zero_division=0):.4f}"
)





joblib.dump(vectorizer, "tfidf_vectorizer.pkl")
joblib.dump(model, "topic_classifier.pkl")
joblib.dump(mlb, "label_encoder.pkl")

print("\n====================================")
print("MODEL SAVED")
print("====================================")

print("✓ tfidf_vectorizer.pkl")
print("✓ topic_classifier.pkl")
print("✓ label_encoder.pkl")





def predict_topics(question, threshold=0.25):

    print("\n===================================================")
    print("QUESTION:")
    print(question)
    print("===================================================\n")

    question = clean_text(question)

    vector = vectorizer.transform([question])

    probabilities = model.predict_proba(vector)[0]

    predicted_topics = []

    for idx, prob in enumerate(probabilities):

        if prob >= threshold:

            predicted_topics.append(
                (
                    mlb.classes_[idx],
                    prob
                )
            )

    

    if len(predicted_topics) == 0:

        best_idx = np.argmax(probabilities)

        predicted_topics.append(
            (
                mlb.classes_[best_idx],
                probabilities[best_idx]
            )
        )

    predicted_topics.sort(
        key=lambda x: x[1],
        reverse=True
    )

    print("RELATED TOPICS:\n")

    for topic, score in predicted_topics:

        print(
            f"✓ {topic:<35} {score * 100:.2f}%"
        )

    print("\n===================================================\n")

    return predicted_topics






test_questions = [

    "Differentiate between linear regression and logistic regression",

    "Explain Decision Trees and Random Forest",

    "What is Support Vector Machine?",

    "Explain Gradient Descent algorithm",

    "Explain K-Means clustering",

    "Difference between supervised and unsupervised learning",

    "Explain PCA and dimensionality reduction",

    "Compare CNN and RNN",

    "What causes overfitting in machine learning?",

    "Explain feature engineering and feature selection",

    "Explain neural networks and deep learning",

    "Explain reinforcement learning and Q-learning",

    "Explain CAP theorem",

    "Explain normalization and functional dependency",

    "Differentiate between SQL and NoSQL databases",

    "Explain transactions and concurrency control",

    "Explain primary key foreign key and normalization",

]

print("\n====================================")
print("TESTING MODEL")
print("====================================")

for q in test_questions:
    predict_topics(q)
