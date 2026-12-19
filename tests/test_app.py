import copy

import pytest
from fastapi.testclient import TestClient

from src import app as activities_api

INITIAL_ACTIVITIES = copy.deepcopy(activities_api.activities)


@pytest.fixture
def client(monkeypatch):
    # Reset the in-memory activities dict before each test so tests cannot leak state.
    monkeypatch.setattr(
        activities_api, "activities", copy.deepcopy(INITIAL_ACTIVITIES)
    )
    with TestClient(activities_api.app) as test_client:
        yield test_client


def test_root_redirects_to_static_index(client):
    response = client.get("/", follow_redirects=False)

    assert response.status_code == 307
    assert response.headers["location"] == "/static/index.html"


def test_get_activities_returns_expected_structure(client):
    response = client.get("/activities")

    assert response.status_code == 200
    data = response.json()
    assert "Chess Club" in data
    for details in data.values():
        assert {"description", "schedule", "max_participants", "participants"} <= details.keys()
        assert isinstance(details["participants"], list)


def test_signup_adds_student_only_to_target_activity(client):
    email = "new.student+chess@mergington.edu"

    response = client.post(
        "/activities/Chess Club/signup", params={"email": email}
    )

    assert response.status_code == 200
    assert response.json() == {"message": f"Signed up {email} for Chess Club"}

    activities = client.get("/activities").json()
    assert email in activities["Chess Club"]["participants"]
    assert email not in activities["Art Club"]["participants"]


def test_signup_duplicate_student_returns_bad_request(client):
    existing_email = "michael@mergington.edu"
    before_count = len(client.get("/activities").json()["Chess Club"]["participants"])

    response = client.post(
        "/activities/Chess Club/signup", params={"email": existing_email}
    )

    assert response.status_code == 400
    assert response.json() == {"detail": "Student already signed up for this activity"}

    after_participants = client.get("/activities").json()["Chess Club"]["participants"]
    assert len(after_participants) == before_count


def test_signup_unknown_activity_returns_not_found(client):
    response = client.post(
        "/activities/Unknown Club/signup",
        params={"email": "student@mergington.edu"},
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Activity not found"}


def test_signup_missing_email_returns_unprocessable_entity(client):
    response = client.post("/activities/Chess Club/signup")

    assert response.status_code == 422


def test_unregister_removes_only_requested_registration(client):
    email = "student+club@example.com"
    client.post("/activities/Chess Club/signup", params={"email": email})
    client.post("/activities/Art Club/signup", params={"email": email})

    response = client.delete(
        "/activities/Chess Club/participants", params={"email": email}
    )

    assert response.status_code == 200
    assert response.json() == {"message": f"Unregistered {email} from Chess Club"}

    activities = client.get("/activities").json()
    assert email not in activities["Chess Club"]["participants"]
    assert "michael@mergington.edu" in activities["Chess Club"]["participants"]
    assert email in activities["Art Club"]["participants"]


@pytest.mark.parametrize(
    ("activity", "email", "expected_detail"),
    [
        ("Unknown Club", "student@mergington.edu", "Activity not found"),
        (
            "Chess Club",
            "missing@mergington.edu",
            "Student is not signed up for this activity",
        ),
    ],
)
def test_unregister_missing_activity_or_registration_returns_not_found(
    client, activity, email, expected_detail
):
    response = client.delete(
        f"/activities/{activity}/participants", params={"email": email}
    )

    assert response.status_code == 404
    assert response.json() == {"detail": expected_detail}


def test_unregister_missing_email_returns_unprocessable_entity(client):
    response = client.delete("/activities/Chess Club/participants")

    assert response.status_code == 422
