# Roles for the CI deployment service account (github-actions@, see workload-identity.tf).
#
# Least privilege: CI can deploy Hosting, RTDB rules and 2nd gen Cloud Functions, and run
# `terraform plan` (read-only) against this configuration. It can NOT change IAM policies,
# service accounts, Workload Identity or enabled APIs. Changes to those resources (including
# this file) must be applied by a project owner from a workstation; see README.md
# ("CI permissions").

data "google_project" "this" {
  project_id = var.project_id
}

locals {
  ci_member = "serviceAccount:${google_service_account.github_actions.email}"

  # Runtime identity of the Cloud Functions (no serviceAccount set in functions/index.js), also
  # used by Cloud Build for 2nd gen builds and by the Cloud Scheduler jobs that call them.
  functions_runtime_sa = "${data.google_project.this.number}-compute@developer.gserviceaccount.com"

  ci_project_roles = toset([
    # firebase deploy --only functions (2nd gen = Cloud Functions v2 + Cloud Run + Cloud Build)
    "roles/cloudfunctions.developer",
    "roles/run.developer",
    "roles/artifactregistry.writer",
    "roles/cloudbuild.builds.editor",
    "roles/cloudscheduler.admin", # onSchedule() creates/updates firebase-schedule-* jobs
    # firebase deploy --only hosting / database
    "roles/firebasehosting.admin",
    "roles/firebasedatabase.admin",
    # Call enabled APIs (does not allow enabling/disabling them)
    "roles/serviceusage.serviceUsageConsumer",
    # terraform plan: read-only refresh of every resource in this configuration
    # (IAM policies, service accounts, WIF pool, APIs, Firebase web app)
    "roles/viewer",
    # terraform plan: read the web app config (API key) for the firebase_* outputs
    "roles/serviceusage.apiKeysViewer",
  ])
}

resource "google_project_iam_member" "github_actions_roles" {
  for_each = local.ci_project_roles

  project = var.project_id
  role    = each.value
  member  = local.ci_member
}

# Act as the functions runtime service account only, instead of every service account in the
# project (was roles/iam.serviceAccountUser at project level).
resource "google_service_account_iam_member" "github_actions_act_as_functions_runtime" {
  service_account_id = "projects/${var.project_id}/serviceAccounts/${local.functions_runtime_sa}"
  role               = "roles/iam.serviceAccountUser"
  member             = local.ci_member
}

# Terraform refreshes the Firebase storage bucket; read access on that bucket only (was
# roles/storage.admin on the whole project). State bucket access is granted at bootstrap.
resource "google_storage_bucket_iam_member" "github_actions_firebase_storage_reader" {
  count = var.enable_firebase ? 1 : 0

  bucket = google_storage_bucket.firebase_storage[0].name
  role   = "roles/storage.legacyBucketReader"
  member = local.ci_member
}

moved {
  from = google_project_iam_member.github_actions_scheduler
  to   = google_project_iam_member.github_actions_roles["roles/cloudscheduler.admin"]
}

# Dedicated runtime identity for the Cloud Functions. The default compute service account
# often has roles/editor; this one can only use the Realtime Database, write logs and be
# invoked by Cloud Scheduler / Eventarc. Functions switch to it when the repository variable
# FUNCTIONS_RUNTIME_SERVICE_ACCOUNT is set (see README.md, "Functions runtime account").
resource "google_service_account" "functions_runtime" {
  account_id   = "timer-functions-runtime"
  display_name = "Timer app Cloud Functions runtime"
  project      = var.project_id
}

locals {
  functions_runtime_member = "serviceAccount:${google_service_account.functions_runtime.email}"

  functions_runtime_roles = toset([
    "roles/firebasedatabase.admin", # Admin SDK access to the Realtime Database
    "roles/logging.logWriter",
    "roles/eventarc.eventReceiver", # onValueCreated / onValueDeleted triggers
    "roles/run.invoker",            # Scheduler jobs and Eventarc triggers call the functions as this account
  ])
}

resource "google_project_iam_member" "functions_runtime_roles" {
  for_each = local.functions_runtime_roles

  project = var.project_id
  role    = each.value
  member  = local.functions_runtime_member
}

# CI deploys functions (and their scheduler jobs) that run as this account.
resource "google_service_account_iam_member" "github_actions_act_as_dedicated_runtime" {
  service_account_id = google_service_account.functions_runtime.name
  role               = "roles/iam.serviceAccountUser"
  member             = local.ci_member
}

output "functions_runtime_service_account_email" {
  description = "Set as the GitHub repository variable FUNCTIONS_RUNTIME_SERVICE_ACCOUNT"
  value       = google_service_account.functions_runtime.email
}
