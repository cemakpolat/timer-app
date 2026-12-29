# Resources that left this configuration but must NOT be deleted/disabled in GCP.
# Terraform forgets them (drops them from state) instead of destroying them.
# Requires Terraform >= 1.7. These blocks can be deleted once an apply has run.

# Duplicate of google_project_service.iam (services.tf). Destroying it would
# disable iam.googleapis.com.
removed {
  from = google_project_service.iam_api
  lifecycle {
    destroy = false
  }
}

# Only the old Pub/Sub-triggered cleanup function needed this API, but disabling
# an API project-wide is risky; leave it enabled and unmanaged.
removed {
  from = google_project_service.pubsub
  lifecycle {
    destroy = false
  }
}

# Stale entries in the state migrated from git (no longer in the configuration).
# The 1st gen function shared its name with the current 2nd gen
# `scheduledRoomCleanup`; the extra RTDB instance may hold data. Check and clean
# them up by hand if they still exist.
removed {
  from = google_cloudfunctions_function.cleanup_function
  lifecycle {
    destroy = false
  }
}

removed {
  from = google_firebase_database_instance.default
  lifecycle {
    destroy = false
  }
}
