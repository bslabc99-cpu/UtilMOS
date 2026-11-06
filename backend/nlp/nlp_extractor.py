
# nlp_extractor.py

import re
from .knowledge_base import ASSET_MAP


def format_location(location):
    """Format extracted locations consistently."""
    location = location.strip().title()

    # Correct formatting such as "3Rd Floor" -> "3rd Floor"
    location = re.sub(
        r"\b(\d+)(St|Nd|Rd|Th)\b",
        lambda match: match.group(1) + match.group(2).lower(),
        location,
        flags=re.IGNORECASE,
    )

    return location


def extract_information(report):
    text = report.lower().strip()

    # --------------------------------
    # 1. Device / Asset Detection
    # --------------------------------
    device = None
    category = None

    # Check longer keywords first.
    for asset in sorted(ASSET_MAP.keys(), key=len, reverse=True):
        pattern = r"\b" + re.escape(asset.lower()) + r"\b"

        if re.search(pattern, text):
            device = asset
            category = ASSET_MAP[asset]
            break

    # Context-aware Toilet Detection
    # A toilet complaint belongs to the Washroom category.
    if re.search(r"\btoilet\b", text):
        device = "toilet"
        category = "Washroom"
    elif re.search(r"\burinal\b", text):
        device = "urinal"
        category = "Washroom"
    # Context-aware Plumbing Detection
    # Plumbing fixtures take priority over general locations
    # such as washrooms.
    plumbing_patterns = [
        (r"\b(?:water\s+)?tap\b", "Tap"),
        (r"\bfaucet\b", "Faucet"),
        (r"\bwater\s+pipe\b|\bpipe\b", "Pipe"),
        (r"\bdrainage\b|\bdrain\b", "Drain"),
    ]

    for pattern, plumbing_device in plumbing_patterns:
        if re.search(pattern, text):
            device = plumbing_device
            category = "Plumbing"
            break


    # --------------------------------
    # 2. Location Detection
    # --------------------------------
    building = None
    floor = None
    room_number = None

    # Building detection: Building A, Block B
    building_match = re.search(
        r"\b(?:building|block)\b\s*(?:no\.?\s*)?[a-z0-9]+\b",
        text,
        re.IGNORECASE
    )

    if building_match:
        building = format_location(building_match.group())

    # Floor detection: 3rd floor, floor 3
    floor_patterns = [
        r"\b\d+(?:st|nd|rd|th)\s+floor\b",
        r"\bfloor\s+\d+\b",
    ]

    for pattern in floor_patterns:
        floor_match = re.search(pattern, text, re.IGNORECASE)

        if floor_match:
            floor = format_location(floor_match.group())
            break

    # Room detection:
    # Room 302, Room number 302, Lab 1, Office 2, or 806 room
    room_match = re.search(
        r"\b(?:room|lab|office|washroom|restroom)"
        r"\s+(?:number\s+)?([a-z]?\d+)\b",
        text,
        re.IGNORECASE
    )

    if room_match:
        room_number = room_match.group(1).upper()
    else:
        # Wording like "806 room"
        reverse_match = re.search(
            r"\b([a-z]?\d+)\s+room\b", text, re.IGNORECASE
        )

        if reverse_match:
            candidate = reverse_match.group(1).upper()

            # Ignore "building 2 room ..." where 2 is the building.
            if not building or building.split()[-1].upper() != candidate:
                room_number = candidate
    
    # Compact university location code: 2806
    # First digit = Building
    # Second digit = Floor
    # Last three digits = Room number
    compact_code = re.search(
        r"(?<!\d)(\d)(\d)(\d{2})(?!\d)",
        text
    )
    
    if compact_code:
        code = compact_code.group()

        if not building:
            building = f"Building {code[0]}"

        if not floor:
            floor = f"{code[1]}th Floor"

        if not room_number:
            room_number = code[1:]


    # Combined location for display
    location_parts = [
        part for part in [building, floor, room_number]
        if part
    ]

    location = ", ".join(location_parts) if location_parts else None

    # --------------------------------
    # 3. Issue Detection
    # --------------------------------
    issue = "Unknown"

    issue_patterns = [
        # Air conditioning and temperature
        (
            r"\b(?:not cooling|stopped cooling|isn't cooling)\b",
            "Not Cooling",
        ),
        (
            r"\b(?:too hot|not heating|not warming)\b",
            "Temperature Problem",
        ),

        # Water and plumbing
        (
            r"\b(?:water leakage|water leak|leaking|leakage)\b",
            "Leakage",
        ),
        (
            r"\b(?:no water|water supply stopped)\b",
            "No Water Supply",
        ),
        (
             r"\b(?:blocked drain|drain blocked|"
            r"drain is blocked|clogged drain|"
            r"drain is clogged)\b",
            "Blocked Drain",
        ),

        # Electrical
        (
            r"\b(?:light flickering|flickering light)\b",
            "Flickering Light",
        ),
        (
            r"\b(?:power outage|no electricity|power failure)\b",
            "Power Problem",
        ),

        # Printing and display
        (
            r"\b(?:paper jam|paper is jammed)\b",
            "Paper Jam",
        ),
        (
            r"\b(?:not printing|cannot print|can't print)\b",
            "Not Printing",
        ),
        (
            r"\b(?:no display|blank screen|black screen)\b",
            "No Display",
        ),

        # Internet and connectivity
        (
            r"\b(?:no internet|internet unavailable|wifi unavailable|"
            r"wi-fi unavailable|no wifi|no wi-fi)\b",
            "No Internet Connection",
        ),
        (
            r"\b(?:weak signal|poor signal|"
            r"signal is weak|signal is very weak|"
            r"signal is poor|signal is very poor|"
            r"slow internet|internet is slow|connection is slow)\b",
            "Network Performance Problem",
),
        (
            r"\b(?:connection is down|connection down|"
            r"internet is down|network is down|"
            r"internet connection lost)\b",
            "Connection Down",
        ),

        # Lights flickering, including plural wording
        (
            r"\blights?\b.{0,35}\b(?:are\s+)?flickering\b",
            "Flickering Light",
        ),

        # Furniture, doors and general damage
        (
            r"\b(?:broken|damaged|cracked|bent)\b",
            "Broken or Damaged",
        ),
        (
            r"\b(?:loose handle|difficult to open|"
            r"cannot be locked|can't lock|won't lock)\b",
            "Door or Lock Problem",
        ),

        # Washroom
        (
            r"\b(?:dirty|unclean|bad smell|foul smell)\b",
            "Cleaning or Hygiene Problem",
        ),
        (
            r"\b(?:overflowing toilet|toilet blocked|"
            r"toilet is blocked|blocked toilet|"
            r"toilet is clogged|clogged toilet|"
            r"flush not working)\b",
            "Toilet Problem",
),

        # General equipment issues
        (
            r"\b(?:not responding|unresponsive)\b",
            "Not Responding",
        ),
        (
            r"\b(?:not turning on|won't turn on|doesn't turn on)\b",
            "Not Turning On",
        ),
        (
            r"\b(?:offline|disconnected)\b",
            "Offline",
        ),
        (
            r"\b(?:very slow|running slowly|slow)\b",
            "Slow",
        ),
        (
            r"\b(?:not working|stopped working|doesn't work|"
            r"does not work|isn't working)\b",
            "Not Working",
        ),
    ]

    for pattern, issue_name in issue_patterns:
        if re.search(pattern, text, re.IGNORECASE):
            issue = issue_name
            break

    # --------------------------------
    # 4. Recurrence Clue
    # --------------------------------
    recurrence_clue = bool(
        re.search(
            r"\b(?:again|repeatedly|recurring|keeps happening|"
            r"happens frequently|still not working|"
            r"after (?:the )?(?:last|previous|yesterday's) repair)\b",
            text,
            re.IGNORECASE,
        )
    )

    # --------------------------------
    # 5. Relative Time Reference
    # --------------------------------
    time_reference = None

    time_patterns = [
        r"\byesterday\b",
        r"\btoday\b",
        r"\blast night\b",
        r"\bthis morning\b",
        r"\blast week\b",
        r"\bthis afternoon\b",
        r"\blast month\b",
    ]

    for pattern in time_patterns:
        match = re.search(pattern, text, re.IGNORECASE)

        if match:
            time_reference = match.group().lower()
            break

    # --------------------------------
    # 6. Return Extracted Information
    # --------------------------------
    return {
        "device": device.title() if device else None,
        "category": category,
        "location": location,
        "building": building,
        "floor": floor,
        "room_number": room_number,
        "issue": issue,
        "recurrence_clue": recurrence_clue,
        "time_reference": time_reference,
    }