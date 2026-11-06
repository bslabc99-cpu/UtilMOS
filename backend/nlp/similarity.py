from sentence_transformers import SentenceTransformer, util
import pandas as pd


# Load pretrained model
model = SentenceTransformer("all-MiniLM-L6-v2")


def find_similar_cases(query, csv_file="maintenance_reports.csv", top_k=3):

    # Load maintenance reports
    df = pd.read_csv(csv_file)

    reports = df["report"].astype(str).tolist()

    # Convert reports into embeddings
    report_embeddings = model.encode(
        reports,
        convert_to_tensor=True
    )

    # Convert query into embedding
    query_embedding = model.encode(
        query,
        convert_to_tensor=True
    )

    # Calculate similarity
    similarities = util.cos_sim(
        query_embedding,
        report_embeddings
    )[0]

    # Get top results
    top_results = similarities.argsort(
        descending=True
    )[:top_k]

    results = []

    for index in top_results:
        results.append({
            "report": reports[index],
            "score": float(similarities[index])
        })

    return results