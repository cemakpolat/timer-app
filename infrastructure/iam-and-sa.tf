# Roles for the CI deployment service account (github-actions@, see workload-identity.tf).
#
# CI is the only place Terraform is applied (push to main), so it keeps the admin roles needed
# to manage the IAM bindings, service accounts, Workload Identity and APIs in this
# configuration (local.ci_terraform_roles). See README.md ("CI permissions").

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

  # Needed by `terraform apply` itself. Granted before the roadmap 2.6 split and kept, because
  # dropping them in the same CI apply that still has to change IAM would lock CI out mid-run.
  ci_terraform_roles = toset([
    "roles/resourcemanager.projectIamAdmin", # project IAM bindings
    "roles/iam.securityAdmin",               # IAM on service accounts, buckets, Cloud Run
    "roles/iam.serviceAccountAdmin",         # create/delete service accounts
    "roles/iam.serviceAccountUser",          # act as any runtime service account
    "roles/iam.workloadIdentityPoolAdmin",   # GitHub Workload Identity pool/provider
    "roles/serviceusage.serviceUsageAdmin",  # enable APIs (google_project_service)
    "roles/firebase.admin",                  # Firebase project, web app, RTDB instance
    "roles/cloudfunctions.admin",
    "roles/storage.admin", # Firebase storage bucket and state bucket bootstrap
    "roles/pubsub.admin",  # remove the legacy cleanup topic
  ])
}

resource "google_project_iam_member" "github_actions_terraform_roles" {
  for_each = local.ci_terraform_roles

  project = var.project_id
  role    = each.value
  member  = local.ci_member
}

moved {
  from = google_project_iam_member.github_actions_project_iam_admin
  to   = google_project_iam_member.github_actions_terraform_roles["roles/resourcemanager.projectIamAdmin"]
}

moved {
  from = google_project_iam_member.github_actions_wif
  to   = google_project_iam_member.github_actions_terraform_roles["roles/iam.securityAdmin"]
}

moved {
  from = google_project_iam_member.github_actions_iam_serviceAccountUser
  to   = google_project_iam_member.github_actions_terraform_roles["roles/iam.serviceAccountUser"]
}

moved {
  from = google_project_iam_member.github_actions_wif_admin
  to   = google_project_iam_member.github_actions_terraform_roles["roles/iam.workloadIdentityPoolAdmin"]
}

moved {
  from = google_project_iam_member.github_actions_firebase_admin
  to   = google_project_iam_member.github_actions_terraform_roles["roles/firebase.admin"]
}

moved {
  from = google_project_iam_member.github_actions_cloud_functions
  to   = google_project_iam_member.github_actions_terraform_roles["roles/cloudfunctions.admin"]
}

moved {
  from = google_project_iam_member.github_actions_storage
  to   = google_project_iam_member.github_actions_terraform_roles["roles/storage.admin"]
}

moved {
  from = google_project_iam_member.github_actions_pubsub
  to   = google_project_iam_member.github_actions_terraform_roles["roles/pubsub.admin"]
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

  depends_on = [google_project_iam_member.github_actions_terraform_roles]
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

# Bindings `firebase deploy --only functions` checks for before deploying scheduled and RTDB
# triggered 2nd gen functions. Granting them here keeps the CLI from trying (and failing) to
# modify the project IAM policy itself.
locals {
  functions_deploy_bindings = {
    pubsub_agent_token_creator = {
      member = "serviceAccount:service-${data.google_project.this.number}@gcp-sa-pubsub.iam.gserviceaccount.com"
      role   = "roles/iam.serviceAccountTokenCreator"
    }
    default_runtime_run_invoker = {
      member = "serviceAccount:${local.functions_runtime_sa}"
      role   = "roles/run.invoker"
    }
    default_runtime_event_receiver = {
      member = "serviceAccount:${local.functions_runtime_sa}"
      role   = "roles/eventarc.eventReceiver"
    }
    # RTDB-triggered functions create Eventarc triggers; the agent only gets this role
    # automatically some minutes after Eventarc is first used.
    eventarc_agent = {
      member = "serviceAccount:service-${data.google_project.this.number}@gcp-sa-eventarc.iam.gserviceaccount.com"
      role   = "roles/eventarc.serviceAgent"
    }
  }
}

resource "google_project_iam_member" "functions_deploy_bindings" {
  for_each = local.functions_deploy_bindings

  project = var.project_id
  role    = each.value.role
  member  = each.value.member
}
