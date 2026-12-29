terraform {
  # >= 1.7 for `removed` blocks (see removed.tf)
  required_version = ">= 1.7.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 4.85.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = "~> 4.85.0"
    }
  }
  # Shared remote state. The bucket is created once by hand (it is not managed
  # by this configuration); see "Remote state" in README.md.
  backend "gcs" {
    bucket = "timerapp-2997d-tfstate"
    prefix = "terraform/state"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}
