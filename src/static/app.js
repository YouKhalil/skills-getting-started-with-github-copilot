document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  let latestActivitiesRequest = 0;

  // Function to fetch activities from API
  async function fetchActivities() {
    const request = ++latestActivitiesRequest;
    try {
      const response = await fetch("/activities");
      if (!response.ok) {
        throw new Error(`Activities request failed (${response.status})`);
      }
      const activities = await response.json();

      if (request !== latestActivitiesRequest) {
        return;
      }

      // Clear loading message and reset activity dropdown
      activitiesList.innerHTML = "";
      activitySelect.innerHTML = '<option value="">-- Select an activity --</option>';

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft = details.max_participants - details.participants.length;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
        `;

        const participantsSection = document.createElement("div");
        participantsSection.className = "participants-section";

        const participantsHeader = document.createElement("div");
        participantsHeader.className = "participants-header";

        const participantsTitle = document.createElement("span");
        participantsTitle.className = "participants-title";
        participantsTitle.textContent = "Participants";

        const participantsCount = document.createElement("span");
        participantsCount.className = "participants-count";
        participantsCount.textContent = `${details.participants.length}/${details.max_participants}`;

        participantsHeader.appendChild(participantsTitle);
        participantsHeader.appendChild(participantsCount);
        participantsSection.appendChild(participantsHeader);

        if (details.participants.length > 0) {
          const participantsList = document.createElement("ul");
          participantsList.className = "participants-list";
          participantsList.setAttribute("role", "list");

          const removalError = document.createElement("p");
          removalError.className = "participant-removal-error";
          removalError.setAttribute("role", "alert");

          details.participants.forEach((participant) => {
            const listItem = document.createElement("li");
            const email = document.createElement("span");
            email.textContent = participant;

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.className = "participant-remove";
            const label = `Unregister ${participant} from ${name}`;
            removeButton.setAttribute("aria-label", label);
            removeButton.title = label;
            removeButton.innerHTML = `
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                   stroke="currentColor" stroke-width="2" stroke-linecap="round"
                   stroke-linejoin="round" aria-hidden="true">
                <path d="M3 6h18M9 6V3h6v3M19 6l-1 15H6L5 6m5 4v7m4-7v7"/>
              </svg>
            `;
            removeButton.addEventListener("click", async () => {
              removeButton.disabled = true;
              removalError.textContent = "";

              try {
                const response = await fetch(
                  `/activities/${encodeURIComponent(name)}/participants?${new URLSearchParams({ email: participant })}`,
                  { method: "DELETE" }
                );

                if (!response.ok) {
                  const result = await response.json();
                  removalError.textContent = result.detail || "Failed to unregister participant.";
                  return;
                }

                await fetchActivities();
              } catch (error) {
                removalError.textContent = "Failed to unregister participant. Please try again.";
                console.error("Error unregistering participant:", error);
              } finally {
                removeButton.disabled = false;
              }
            });

            listItem.append(email, removeButton);
            participantsList.appendChild(listItem);
          });

          participantsSection.append(participantsList, removalError);
        } else {
          const emptyMessage = document.createElement("p");
          emptyMessage.className = "no-participants";
          emptyMessage.textContent = "No participants signed up yet.";
          participantsSection.appendChild(emptyMessage);
        }

        activityCard.appendChild(participantsSection);
        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });
    } catch (error) {
      if (request === latestActivitiesRequest) {
        activitiesList.innerHTML = "<p>Failed to load activities. Please try again later.</p>";
      }
      console.error("Error fetching activities:", error);
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "success";
        signupForm.reset();
        fetchActivities();
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to sign up. Please try again.";
      messageDiv.className = "error";
      messageDiv.classList.remove("hidden");
      console.error("Error signing up:", error);
    }
  });

  // Initialize app
  fetchActivities();
});
