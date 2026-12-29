variable "project_id" {
  description = "GCP project id"
  type        = string
}

variable "region" {
  description = "GCP region"
  type        = string
  default     = "us-central1"
}

variable "github_repo_owner" {
  description = "GitHub repository owner (your GitHub username or organization)"
  type        = string
}

variable "github_repo" {
  description = "GitHub repository name in the format 'owner/repo' (e.g., 'cemakpolat/timer-app')"
  type        = string
}

variable "firebase_region" {
  description = "Region for Firebase Realtime Database and Storage"
  type        = string
  default     = "us-central1"
}

variable "enable_firebase" {
  description = "Enable Firebase provisioning (Realtime Database, Storage, Web App)"
  type        = bool
  default     = true
}
