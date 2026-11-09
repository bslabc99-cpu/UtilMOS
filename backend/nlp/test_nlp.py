
from backend.nlp.nlp_extractor import extract_information
from backend.nlp.knowledge_base import AUTHORITY_MAP


test_cases = [
    # 1. IT Equipment
    "The mouse is not working in Lab 1",
    "The printer is not printing in Office 2",
    "The projector has a black screen in Room 205",
    "The computer is not turning on in Room 101",

    # 2. Air Conditioning and HVAC
    "The AC in Room 302 is not cooling",
    "The AC remote is not working in Room 301",
    "The AC stopped cooling again after yesterday's repair",

    # 3. Electrical
    "The lights on the 3rd floor are flickering",
    "There is a power outage in Building A",
    "The ceiling fan is not working in Room 103",

    # 4. Internet and Network
    "The internet connection is down in Lab 1",
    "The WiFi signal is very weak in Lab 5",
    "The network is disconnected in Office 3",
    "net not working, r-402, b-2",
    "AC problem b2205",
    "there is an mouse problem in building 2 room 205",

    # 5. Plumbing
    "Water is leaking from the tap in Room 202",
    "The washroom tap is leaking in Room 202",
    "The drain is blocked in the washroom",

    # 6. Furniture
    "The chair in Office 2 is broken",
    "The desk is damaged in Room 201",

    # 7. Doors and Locks
    "The door lock is broken in Room 203",
    "The door cannot be locked in Lab 4",

    # 8. Washroom and General Facilities
    "The washroom is dirty on the 3rd floor",
    "The toilet is blocked in the washroom",

    # 9. Unknown or ambiguous complaints
    "Something is broken in Room 101",
    "There is a problem in Building A",
]


print("=" * 70)
print("       UNIVERSITY UTILITY MANAGEMENT SYSTEM")
print("                    NLP TEST REPORT")
print("=" * 70)

for number, report in enumerate(test_cases, start=1):
    info = extract_information(report)

    category = info["category"]
    department = AUTHORITY_MAP.get(category, "Manual Review")

    print(f"\nTest {number}: {report}")
    print("-" * 70)
    print(f"Device:      {info['device']}")
    print(f"Category:    {category}")
    print(f"Issue:       {info['issue']}")
    print(f"Location:    {info['location']}")
    print(f"Recurrence:  {'Yes' if info['recurrence_clue'] else 'No'}")
    print(f"Time:        {info['time_reference']}")
    print(f"Department:  {department}")

print("\n" + "=" * 70)
print("All test cases completed.")
print("=" * 70)


