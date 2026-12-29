# Timer App – Infrastructure

Terraform configuration for the GCP/Firebase project behind the Timer App.

- **GCP project**: `timerapp-2997d` (number `341637730794`)
- **Repository**: `cemakpolat/timer-app`
- **Region**: `us-central1`

Application code is **not** deployed by Terraform. CI (`.github/workflows/deploy.yml`) deploys
it with the Firebase CLI:

| What | How |
|------|-----|
| Realtime Database rules (`database-rules.json`) | `firebase deploy --only database` |
| Cloud Functions (2nd gen, `functions/`) | `firebase deploy --only functions` |
| Web app (`build/`) | `firebase deploy --only hosting` |

Terraform manages the supporting project setup: enabled APIs, the Firebase web app and its
config outputs, the Firebase storage bucket, Workload Identity Federation for GitHub Actions and
the CI service account with its IAM roles.

## Files

| File | Contents |
|------|----------|
| `providers.tf` | Providers and the remote state backend (GCS) |
| `services.tf` | Enabled Google APIs |
| `firebase.tf` | Firebase web app, storage bucket, web config outputs |
| `workload-identity.tf` | WIF pool/provider for GitHub Actions, `github-actions` service account |
| `variables.tf`, `terraform.tfvars` | Inputs (non-secret project settings only) |
| `outputs.tf` | Misc outputs |
| `.terraform.lock.hcl` | Provider lock file (tracked) |

`.terraform/`, `*.tfstate*` and plan files are generated and ignored by git.

## Remote state

State lives in the GCS bucket **`gs://timerapp-2997d-tfstate`** under the prefix
`terraform/state` (see the `backend "gcs"` block in `providers.tf`). The GCS backend locks the
state during plan/apply, so CI runs and local runs cannot overwrite each other.

The bucket is deliberately **not** managed by this Terraform configuration (it has to exist
before `terraform init`).

### One-time bootstrap (project owner)

Run once, as a project owner, **before merging** the change that introduced the backend (until
the bucket exists, `terraform init` fails in CI):

```bash
PROJECT=timerapp-2997d
BUCKET=gs://timerapp-2997d-tfstate
CI_SA=github-actions@timerapp-2997d.iam.gserviceaccount.com

# 1. Create a private, versioned state bucket
gcloud storage buckets create "$BUCKET" --project="$PROJECT" --location=us-central1 \
  --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets update "$BUCKET" --versioning

# 2. Let CI read/write/lock the state (bucket-level only, not project-wide)
gcloud storage buckets add-iam-policy-binding "$BUCKET" \
  --member="serviceAccount:$CI_SA" --role=roles/storage.objectAdmin

# 3. Migrate the old local state into the bucket.
#    terraform.tfstate is no longer tracked; restore the last committed copy if it is not on disk:
#    git show "$(git log -1 --format=%H --diff-filter=D -- infrastructure/terraform.tfstate)^:infrastructure/terraform.tfstate" \
#      > infrastructure/terraform.tfstate
gcloud auth application-default login
cd infrastructure
terraform init -migrate-state        # answer "yes" to copy the local state to GCS
terraform state list                 # sanity check

# 4. Reconcile: the committed state dates from Nov 2025 and CI never wrote its changes back.
terraform plan -refresh-only -var-file=terraform.tfvars
terraform apply -refresh-only -var-file=terraform.tfvars

# 5. Remove the local copies (keep an offline backup if you like; they are no longer used)
rm terraform.tfstate terraform.tfstate.backup
```

> **Stale entries in the old state.** The committed state still tracks two resources that are
> no longer in the configuration: `google_cloudfunctions_function.cleanup_function` (a 1st gen
> function named `scheduledRoomCleanup` – the same name as the current 2nd gen function) and
> `google_firebase_database_instance.default` (an extra RTDB instance
> `timerapp-2997d-terraform-rtdb`). A normal `apply` would try to **delete** them. Unless you
> really want that, drop them from state first and clean them up by hand if they still exist:
>
> ```bash
> terraform state rm google_cloudfunctions_function.cleanup_function \
>                    google_firebase_database_instance.default
> ```

## Local usage

```bash
gcloud auth application-default login
cd infrastructure
terraform init
terraform plan -var-file=terraform.tfvars
```

`terraform.tfvars` only holds non-secret settings (project id, region, GitHub repo) and is
tracked on purpose.
