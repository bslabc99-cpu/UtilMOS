import os

os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
os.environ["TRANSFORMERS_VERBOSITY"] = "error"
os.environ["HF_HUB_VERBOSITY"] = "error"
from datetime import datetime

import pandas as pd

from backend.nlp.knowledge_base import AUTHORITY_MAP
from backend.nlp.nlp_extractor import extract_information
from backend.nlp.similarity import find_similar_cases
from backend.nlp.recurrence import detect_recurring_failure


# Load dataset once
df = pd.read_csv("maintenance_reports.csv")

reports = df["report"].astype(str).tolist()


print("=" * 50)
print("          FIXTRACK NLP SYSTEM")
print("=" * 50)
print("Enter a maintenance report.")
print("Type 'exit' to close the program.")
print("=" * 50)


while True:

    # --------------------------------
    # User Input
    # --------------------------------

    report = input("\nEnter maintenance report: ").strip()

    # Exit command
    if report.lower() == "exit":
        print("\nFixTrack NLP System closed.")
        break

    # Ignore empty input
    if not report:
        print("Please enter a maintenance report.")
        continue

    print("\nProcessing...\n")


    # --------------------------------
    # Information Extraction
    # --------------------------------

    info = extract_information(report)

    device = info["device"]
    category = info["category"]
    location = info["location"]
    issue = info["issue"]


    # --------------------------------
    # Authority Mapping
    # --------------------------------

    assigned_to = None

    if category in AUTHORITY_MAP:
        assigned_to = AUTHORITY_MAP[category]


    # --------------------------------
    # Recurrence Detection
    # --------------------------------

    recurrence = detect_recurring_failure(
        reports,
        device if device else ""
    )


    # --------------------------------
    # Similar Case Search
    # --------------------------------

    similar_cases = find_similar_cases(report)


    # --------------------------------
    # Date & Time
    # --------------------------------

    now = datetime.now()

    date = now.strftime("%Y-%m-%d")
    time = now.strftime("%H:%M")


    # --------------------------------
    # Final Report
    # --------------------------------

    print("=" * 50)
    print("             FIXTRACK REPORT")
    print("=" * 50)

    print(f"Issue:       {issue}")
    print(f"Device:      {device}")
    print(f"Category:    {category}")
    print(f"Assigned To: {assigned_to}")
    print(f"Location:    {location}")
    print(f"Date:        {date}")
    print(f"Time:        {time}")

    print(
        f"Recurrence:  "
        f"{'Yes' if recurrence['recurring'] else 'No'}"
    )

    print(f"Occurrences: {recurrence['occurrences']}")


    # --------------------------------
    # Similar Cases
    # --------------------------------

    print("\nSimilar Cases:")
    print("-" * 50)

    for i, case in enumerate(similar_cases, start=1):

        print(
            f"Case {i}: "
            f"{case['score']:.2f} "
            f"- {case['report']}"
        )

    print("=" * 50)