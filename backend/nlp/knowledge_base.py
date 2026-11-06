# knowledge_base.py

# Maps university assets and utility-related keywords to categories.
# Longer keywords are checked first by nlp_extractor.py.

ASSET_MAP = {
    # IT equipment
    "computer mouse": "IT Equipment",
    "mouse": "IT Equipment",
    "keyboard": "IT Equipment",
    "printer": "IT Equipment",
    "computer": "IT Equipment",
    "monitor": "IT Equipment",
    "projector": "IT Equipment",
    "laptop": "IT Equipment",
    "desktop": "IT Equipment",
    "toner": "IT Equipment",

    # Air conditioning and ventilation
    "air conditioner": "HVAC",
    "air conditioning": "HVAC",
    "air conditioning unit": "HVAC",
    "ac remote": "HVAC",
    "ac": "HVAC",
    "ceiling fan": "Electrical",
    "fan": "Electrical",

    # Electrical utilities
    "light bulb": "Electrical",
    "light switch": "Electrical",
    "electric socket": "Electrical",
    "power socket": "Electrical",
    "power outlet": "Electrical",
    "wiring": "Electrical",
    "electricity": "Electrical",
    "light": "Electrical",
    "lights": "Electrical",

    # Internet and networking
    "internet connection": "Network",
    "network cable": "Network",
    "wifi": "Network",
    "wi-fi": "Network",
    "internet": "Network",
    "network": "Network",
    "router": "Network",

    # Plumbing and water
    "water leakage": "Plumbing",
    "water leak": "Plumbing",
    "water pipe": "Plumbing",
    "drainage": "Plumbing",
    "water tap": "Plumbing",
    "faucet": "Plumbing",
    "pipe": "Plumbing",
    "tap": "Plumbing",
    "water": "Plumbing",

    # Furniture
    "office chair": "Furniture",
    "broken chair": "Furniture",
    "chair": "Furniture",
    "desk": "Furniture",
    "table": "Furniture",
    "bench": "Furniture",

    # Doors and locks
    "door lock": "Doors and Locks",
    "door handle": "Doors and Locks",
    "door": "Doors and Locks",
    "lock": "Doors and Locks",

    # Washroom facilities
    "washroom": "Washroom",
    "restroom": "Washroom",
    "toilet": "Washroom",
    "urinal": "Washroom",

    # General electrical infrastructure
    "power outage": "Electrical",
    "power failure": "Electrical",
    "electrical fault": "Electrical",
    "electricity": "Electrical",
    "power supply": "Electrical",
}

# Suggested responsible departments.
# Change these names to match your university's actual departments.

AUTHORITY_MAP = {
    "IT Equipment": "IT Support Department",
    "HVAC": "Maintenance Department",
    "Electrical": "Electrical Department",
    "Network": "IT / Network Department",
    "Plumbing": "Plumbing Department",
    "Furniture": "Furniture and Facilities Department",
    "Doors and Locks": "Maintenance Department",
    "Washroom": "Cleaning and Sanitation Department",
    "General Facilities": "General Administration",
}