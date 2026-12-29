# Infrastructure

The app runs in the Google Cloud / Firebase project `timerapp-2997d` (region `us-central1`).
Detailed Terraform notes (state bootstrap, CI roles, removed leftovers) are in
[infrastructure/README.md](../infrastructure/README.md); this page is the overview.

## What runs where

| Component | Service | Managed by |
|-----------|---------|-----------|
| Web app (`build/`) | Firebase Hosting | Firebase CLI in CI |
| Realtime data | Firebase Realtime Database (default instance) | not Terraform; rules deployed by the Firebase CLI in CI |
| Sign-in | Firebase Anonymous Authentication | Firebase console |
| Scheduled jobs | Cloud Functions 2nd gen (Cloud Run) + Cloud Scheduler `firebase-schedule-*` jobs | Firebase CLI in CI |
| APIs, Firebase web app, storage bucket, CI identity | Google Cloud | Terraform (`infrastructure/`) |
| Terraform state | GCS bucket `gs://timerapp-2997d-tfstate` (prefix `terraform/state`) | created once by hand |

## Terraform

| File | Contents |
|------|----------|
| `providers.tf` | `google` / `google-beta` providers (~> 4.85) and the GCS backend |
| `services.tf` | Enabled APIs (Cloud Functions, Cloud Scheduler, Cloud Run, Cloud Build, Firebase, Realtime Database, Firebase Storage, Firestore, IAM, Identity Toolkit, ...) |
| `firebase.tf` | Firebase web app, the `timerapp-2997d-firebase-storage` bucket, and the web config outputs (`firebase_api_key`, `firebase_auth_domain`, ...) used by CI |
| `workload-identity.tf` | Workload Identity pool `github-pool` and provider `github-provider` (limited to the `cemakpolat` owner, bound to the `cemakpolat/timer-app` repository) and the `github-actions` service account |
| `iam-and-sa.tf` | Roles of the CI service account |
| `removed.tf` | Resources Terraform forgets without destroying them |
| `variables.tf`, `terraform.tfvars` | `project_id`, `region`, `firebase_region`, `enable_firebase`, `github_repo_owner`, `github_repo` (non-secret, tracked) |
| `database-rules.json` | Realtime Database rules (deployed by the Firebase CLI, not Terraform) |

Terraform state is stored only in GCS and is locked during plan/apply; no state files are kept in
git.

## Running Terraform locally

```bash
gcloud auth application-default login
cd infrastructure
terraform init
terraform plan -var-file=terraform.tfvars
terraform apply -var-file=terraform.tfvars   # project owner, for changes CI may not make
```

CI runs `plan` on every pull request and `apply` on pushes to `main`; see [CICD.md](CICD.md).
CI's service account cannot change IAM, service accounts, Workload Identity or enabled APIs, so
such changes must be applied locally by a project owner.

## Web config values

The Firebase web config (API key, auth domain, database URL, ...) is read from the Terraform
outputs in CI and injected into the build. For local development, copy `.env.example` to
`.env.local` and fill in the values from the Firebase console:

```bash
REACT_APP_FIREBASE_API_KEY=<your-web-api-key>
REACT_APP_FIREBASE_AUTH_DOMAIN=<project-id>.firebaseapp.com
REACT_APP_FIREBASE_DATABASE_URL=https://<project-id>-default-rtdb.firebaseio.com
REACT_APP_FIREBASE_PROJECT_ID=<project-id>
REACT_APP_FIREBASE_STORAGE_BUCKET=<project-id>-firebase-storage
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=<sender-id>
REACT_APP_FIREBASE_APP_ID=<app-id>
```

The web API key ends up in the public bundle; access is controlled by the database rules, and the
key should additionally be restricted to the app's domains (roadmap 1.16).

## Monitoring

There is no alerting yet (roadmap 4.2). Check:

- Firebase console: Realtime Database usage, Hosting releases, Functions logs
- Google Cloud console: Cloud Scheduler job runs, Cloud Run / Functions logs, billing
- GitHub Actions: deployment runs
