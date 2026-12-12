from unittest import TestCase
from unittest.mock import patch

from fastapi.testclient import TestClient

from src import app as activities_api


class UnregisterTests(TestCase):
    def setUp(self):
        self.email = "student+club@example.com"
        activities = {
            "Chess Club": {"participants": [self.email, "other@example.com"]},
            "Art Club": {"participants": [self.email]},
        }
        self.enterContext(patch.object(activities_api, "activities", activities))
        self.client = self.enterContext(TestClient(activities_api.app))

    def test_removes_only_the_requested_registration(self):
        response = self.client.delete(
            "/activities/Chess Club/participants", params={"email": self.email}
        )
        self.assertEqual(response.status_code, 200)

        activities = self.client.get("/activities").json()
        self.assertEqual(activities["Chess Club"]["participants"], ["other@example.com"])
        self.assertEqual(activities["Art Club"]["participants"], [self.email])

    def test_missing_activity_or_registration_returns_not_found(self):
        for activity, email, detail in (
            ("Unknown Club", self.email, "Activity not found"),
            ("Chess Club", "missing@example.com", "Student is not signed up for this activity"),
        ):
            with self.subTest(activity=activity):
                response = self.client.delete(
                    f"/activities/{activity}/participants", params={"email": email}
                )
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response.json()["detail"], detail)
