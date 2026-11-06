from collections import Counter


def detect_recurring_failure(reports, device):

    device = device.lower()

    count = 0

    for report in reports:

        if device in report.lower():
            count += 1

    recurring = count >= 3

    return {
        "recurring": recurring,
        "occurrences": count
    }